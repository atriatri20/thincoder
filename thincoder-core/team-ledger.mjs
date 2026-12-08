/**
 * team-ledger.mjs — 团队台账核工具 `team_ledger`（端侧面单源；`docs/core/design/TEAM-LEDGER.md` §2——三端同 import，
 * 2026-10-13 team-ledger 批）。
 *
 * 面：① 工具声明（六 action——depth-0 全量 ∥ 子代理只读变体；两变体同名单对象、schema 窄化；写三 action 与
 * `sync` 于只读变体 schema 级不可达——D-TL5）；② 仓标记派生（会话项目根 ⇒ `git rev-parse --show-toplevel` ⇒
 * `git config --get remote.origin.url` ⇒ **原文**上送 ⇒ 服务端归一——KD-SV-144/D-TL3；端侧零归一实现）；
 * ③ 登录态门（`teamStatus().loggedIn` 判据单源——D-TL4；未登录 ⇒ 明示 + **零网络调用**）；④ 传输（直接
 * `fetch` + Bearer `team.token` + 超时——沿 `team.mjs` 现形；零第三方 ∥ 零持久化 ∥ 零缓存回读——需求 ③④）。
 *
 * **`sync` action（2026-12-08 用户裁定——两账同步）**：跑一轮**双向对账**——推（本机账较新或团队端
 * 没有该 `uid` 的行上送团队账；`uid` = 两账行关联键，同形 UUIDv7，团队无此 uid ⇒ create、有 ⇒ update）
 * ＋ 拉（团队端较新或本机没有该 uid 的行落回本机账，实现面 = `team-ledger-pull.mjs`）。冲突按
 * `updated_at` 较新者胜、相等则两侧都不动。为此本档静态零 sqlite：本机台账链（`ledger.mjs`）与拉取面
 * 一律**动态 import**，且两者都只经 `runSync` 抵达——`query`/`count`/写三动作的路径零跨账代码
 * （KD-SV-145 的口径）。自动触发面（写后 / 定时）归 `team-sync-auto.mjs`，本档只提供 `runSync`。
 *
 * 接线（`agent/family-tools.mjs` 动态 import——沿 `ledgerTool`/`ledgerReadTool` 同位；`W8 契约②` 同律）。
 */
import { execFileSync } from "node:child_process"
import { contentHashOf, contentHashOfItemRow } from "./ledger-content-hash.mjs"
import { loadConfig } from "./config.mjs"
import { teamStatus } from "./team.mjs"
import { DESC } from "./tools/shared.mjs"

/** 请求超时（同 `team.mjs` `TEAM_FETCH_TIMEOUT_MS` 现值——该常量未导出（`team.mjs` ±0 面），两处同值即口径）。 */
const TEAM_FETCH_TIMEOUT_MS = 15_000

/** action 枚举（全量 / 只读两变体；顺序 = 文档与按钮序）。 */
const FULL_ACTIONS = ["query", "count", "add", "update", "close", "sync"]
const READ_ACTIONS = ["query", "count"]

/** 六态（服务端 CHECK 同集——ledger/LEDGER.md §3）。 */
const STATUSES = ["待讨论", "待设计", "在途", "待核销", "已核销", "已废弃"]

/** 工具 cwd 供值面（零进程缺省：`ctx.agent.cwd` > `ctx.cwd`；两者皆无 ⇒ 当场失败，不落 `process.cwd()`）。 */
const cwdOf = (ctx) => ctx?.agent?.cwd ?? ctx?.cwd

// ── 仓标记派生（§2.2） ───────────────────────────────────────────────────────

/** git 读取面（缺省 = 真 git；失败 ⇒ `null`——allowFail 口径）。 */
function realGitRun(cwd, args) {
  try {
    return String(execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 5000 })).trim()
  } catch {
    return null
  }
}

let gitRun = realGitRun

/** 测试注入：假 git 面（缺省 / 传非函数 ⇒ 复位真 git）。 */
export function _setGitRunnerForTest(fn) {
  gitRun = typeof fn === "function" ? fn : realGitRun
}

/** 仓标记派生（§2.2 三步）：会话项目根 ⇒ `rev-parse --show-toplevel` ⇒ `config --get remote.origin.url`；
 *  无 git 仓 ∥ 无 origin ⇒ `null`（**原文**返回——归一在服务端）。出 = origin 原文 ∥ null。 */
export function deriveRepo(cwd) {
  const root = gitRun(cwd, ["rev-parse", "--show-toplevel"])
  if (root === null || root === "") return null
  const url = gitRun(root, ["config", "--get", "remote.origin.url"])
  if (url === null || url === "") return null
  return url
}

/** 派生出词（无仓 / 无 origin ⇒ 明示失败——判于网络前，零请求零写库）。 */
function deriveRepoOrFail(cwd) {
  const repo = deriveRepo(cwd)
  if (repo === null) throw new Error("未检出 git 源（origin）——团队账按 git 源记账")
  return repo
}

// ── 传输（§2.4——沿 teamVerify 现形） ────────────────────────────────────────

/** 请求：`<server>/api/client/ledger*` + `Authorization: Bearer <team.token>` + 超时。出 = JSON 体。
 *  401 ⇒ 「登录已失效」（端侧零清盘——沿 `teamVerify` 三值口径）∥ 网络失败 ⇒ 「服务器不可达」（零缓存回读）
 *  ∥ 其余非 2xx ⇒ 服务端人话透传（400/403/404——错误形零新码）。 */
async function request(server, token, method, path, body = null) {
  let res
  try {
    res = await fetch(`${server}${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, ...(body === null ? {} : { "content-type": "application/json" }) },
      ...(body === null ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(TEAM_FETCH_TIMEOUT_MS),
    })
  } catch {
    const err = new Error("服务器不可达——团队账不可用（零离线缓存）")
    // 网络不可达对本轮每一行都成立：标 `fatal` 让推送循环立即中止，而不是每行各吃一次超时。
    err.fatal = true
    throw err
  }
  const text = await res.text().catch(() => "")
  if (res.status === 401) {
    const err = new Error("登录已失效——请重新登录")
    err.fatal = true
    throw err
  }
  let payload = null
  try {
    payload = JSON.parse(text)
  } catch {
    payload = null
  }
  if (!res.ok) {
    const message = payload?.error?.message
    const err = new Error(typeof message === "string" && message !== "" ? message : `团队账请求失败（HTTP ${res.status}）`)
    // 状态码留给调用面判「整仓级 ∥ 行级」（`isRepoLevelError`）——文案会变，状态码不会。
    err.status = res.status
    throw err
  }
  if (payload === null || typeof payload !== "object") throw new Error("团队账响应形非法（非 JSON 对象）——服务不符合预期面")
  return payload
}

// ── 工具层参数守卫（沿 `ledger` 工具面先例——声明派生；判于网络前，非法 ⇒ 零请求） ──

/** 值预览（文案的 `<预览>`）：`JSON.stringify`，超 80 字符截断加 `…`。 */
const argPreview = (v) => {
  const s = JSON.stringify(v) ?? String(v)
  return s.length > 80 ? `${s.slice(0, 80)}…` : s
}

/** 枚举取值域文本。 */
const enumText = (values) => `{${values.join(", ")}}`

/** 参数守卫（P1–P5：入参形 → 未知键 → 缺失（必填）→ 枚举 / 类型——只判不改）。 */
function assertArgs(name, decl, args) {
  const props = decl?.properties ?? {}
  const fields = Object.keys(props)
  if (args == null) args = {}
  else if (typeof args !== "object" || Array.isArray(args)) throw new Error(`${name}：参数须为对象（收到 ${argPreview(args)}）`)
  const unknown = Object.keys(args).filter((key) => !Object.hasOwn(props, key))
  if (unknown.length > 0) throw new Error(`${name}：未知参数：${unknown.join(" / ")}（可用参数 = ${fields.join(" / ")}）`)
  for (const field of fields) {
    const spec = props[field]
    const value = args[field]
    if (value === undefined || value === null) {
      if ((decl.required ?? []).includes(field)) {
        const suffix = spec.enum ? `；取值 ∈ ${enumText(spec.enum)}` : spec.type === "string" ? "；非空字符串" : ""
        throw new Error(`${name}：${field} 缺失（必填${suffix}）`)
      }
      continue
    }
    if (spec.enum) {
      if (!spec.enum.includes(value)) throw new Error(`${name}：${field} 非法：${argPreview(value)}（取值 ∈ ${enumText(spec.enum)}）`)
    } else if (spec.type === "string" && typeof value !== "string") {
      throw new Error(`${name}：${field} 非法：${argPreview(value)}（应为字符串）`)
    } else if (spec.type === "number" && typeof value !== "number") {
      throw new Error(`${name}：${field} 非法：${argPreview(value)}（应为数字）`)
    }
  }
  return args
}

/** 各 action 声明条目（= 参数并集按 action 收窄的单源；schema 与守卫同源）。 */
const SCOPE_DESC = `"repo" (default — this repo, derived automatically) or "team" (every repo in the team)`
const ACTION_SPECS = {
  query: {
    type: "object",
    properties: {
      scope: { type: "string", enum: ["repo", "team"], description: SCOPE_DESC },
      status: { type: "string", enum: STATUSES, description: "Filter by state — one of the six; omitted ⇒ no filter." },
      owner: { type: "string", description: "Filter by owner (exact username)." },
    },
    additionalProperties: false,
  },
  count: {
    type: "object",
    properties: {
      scope: { type: "string", enum: ["repo", "team"], description: SCOPE_DESC },
      status: { type: "string", enum: STATUSES, description: "Filter by state — one of the six; omitted ⇒ no filter." },
      owner: { type: "string", description: "Filter by owner (exact username)." },
    },
    additionalProperties: false,
  },
  add: {
    type: "object",
    required: ["title"],
    properties: {
      title: { type: "string", description: "Title — required; trimmed non-empty and at most 200 characters." },
      detail: { type: "string", description: "Body — optional, at most 4000 characters." },
      owner: { type: "string", description: "Owner; omitted ⇒ you." },
    },
    additionalProperties: false,
  },
  update: {
    type: "object",
    required: ["uid"],
    properties: {
      uid: { type: "string", description: "Row identity (UUIDv7) — globally unique across machines." },
      title: { type: "string", description: "Title; omitted ⇒ unchanged." },
      detail: { type: "string", description: "Body; omitted ⇒ unchanged." },
      owner: { type: "string", description: "Owner — set it to hand the row over; omitted ⇒ unchanged." },
      status: { type: "string", enum: STATUSES, description: "Target state — must be a legal successor in the migration table; anything else is refused by the server with 400." },
    },
    additionalProperties: false,
  },
  close: {
    type: "object",
    required: ["uid", "status"],
    properties: {
      uid: { type: "string", description: "Row identity (UUIDv7) — globally unique across machines." },
      status: { type: "string", enum: ["已核销", "已废弃"], description: "Target state: settle or withdraw." },
    },
    additionalProperties: false,
  },
  sync: {
    type: "object",
    properties: {
      includeArchived: { type: "boolean", description: "Also push archived rows (已核销 · 已废弃). Default false ⇒ the four live states only." },
    },
    additionalProperties: false,
  },
}

/** 并集 schema（`action` 枚举 + 各 action 参数并集；per-action 必填 / 收窄由运行时守卫裁）。 */
const UNION_PARAMETERS = {
  type: "object",
  required: ["action"],
  properties: {
    action: { type: "string", enum: FULL_ACTIONS, description: "" }, // 变体构造时填描述
    scope: { type: "string", enum: ["repo", "team"], description: SCOPE_DESC },
    status: { type: "string", enum: STATUSES, description: "Status — one of the six. On query and count it filters; on update it is the target state and must be a legal successor in the migration table. On close it is `已核销` or `已废弃`." },
    owner: { type: "string", description: "Owner: on query and count it filters (exact username); on add and update it sets the value." },
    title: { type: "string", description: "Title: required on add, changeable on update — trimmed non-empty and at most 200 characters." },
    detail: { type: "string", description: "Body: on add and update, optional, at most 4000 characters." },
    uid: { type: "string", description: "Row identity: required on update and close; the identity is a UUIDv7, globally unique across machines." },
    includeArchived: { type: "boolean", description: "sync only: also push archived rows (已核销 · 已废弃). Default false ⇒ the four live states only." },
  },
  additionalProperties: false,
}

/** 变体构造（同名单对象、schema 窄化、两形永不同装配——先例 = `ledger` 工具 depth 面变体）。
 *  只读变体的参数面 = 本变体各 action 的 `ACTION_SPECS` 并集（B6：它拿不到 `title` / `detail` 这类只有
 *  写动作消费的参数与说明），描述取自己的档 `team_ledger-read.md`。 */
function makeTeamLedgerTool(actions, { readonly = false, writeFace = false } = {}) {
  const readProps = {}
  if (readonly) for (const a of actions) Object.assign(readProps, ACTION_SPECS[a].properties)
  const properties = readonly
    ? { action: { type: "string", enum: actions, description: "Which operation to run — read-only: `query` or `count`." }, ...readProps }
    : {
        ...UNION_PARAMETERS.properties,
        action: {
          ...UNION_PARAMETERS.properties.action,
          enum: actions,
          description: writeFace ? "Which operation to run. The four write actions are assembled for the main agent only." : "Which operation to run — read-only: `query` or `count`.",
        },
      }
  return {
    name: "team_ledger",
    description: readonly ? DESC("team_ledger-read") : DESC("team_ledger"), // 文本单点 = tool-docs/{team_ledger,team_ledger-read}.md
    parameters: { type: "object", required: ["action"], properties, additionalProperties: false },
    readonly,
    isReadonlyAction(args) { return READ_ACTIONS.includes(args?.action) },
    async execute(args, ctx) {
      if (args == null) args = {}
      else if (typeof args !== "object" || Array.isArray(args)) throw new Error(`team_ledger：参数须为对象（收到 ${argPreview(args)}）`)
      const { action, ...rest0 } = args
      assertArgs("team_ledger", { properties: { action: { type: "string", enum: actions } }, required: ["action"] }, { action })
      const rest = assertArgs(`team_ledger(${action})`, ACTION_SPECS[action], rest0)
      // 登录态门（D-TL4——判据单源 = teamStatus().loggedIn；未登录 ⇒ 明示 + 零网络调用）
      const status = teamStatus()
      if (!status.loggedIn || status.server === null) throw new Error("未登录——团队账不可用（本机台账照常）；请先登录")
      const token = loadConfig().team?.token // token 取值面（状态读面不下发 token——TEAM.md §2.1）
      const server = status.server
      const cwd = cwdOf(ctx)
      switch (action) {
        case "query": {
          const payload = await request(server, token, "GET", `/api/client/ledger${queryOf(rest, cwd)}`)
          return JSON.stringify(payload, null, 2)
        }
        case "count": {
          const payload = await request(server, token, "GET", `/api/client/ledger${queryOf(rest, cwd)}`)
          return JSON.stringify({ count: payload.total })
        }
        case "add": {
          const repo = deriveRepoOrFail(cwd)
          const payload = await request(server, token, "POST", "/api/client/ledger", { repo, title: rest.title, detail: rest.detail, owner: rest.owner })
          return JSON.stringify(payload, null, 2)
        }
        case "update": {
          const payload = await request(server, token, "PATCH", `/api/client/ledger/${encodeURIComponent(String(rest.uid))}`, { title: rest.title, detail: rest.detail, owner: rest.owner, status: rest.status })
          return JSON.stringify(payload, null, 2)
        }
        case "close": {
          const payload = await request(server, token, "POST", `/api/client/ledger/${encodeURIComponent(String(rest.uid))}/close`, { status: rest.status })
          return JSON.stringify(payload, null, 2)
        }
        case "sync": {
          const result = await runSync(server, token, cwd, { includeArchived: rest.includeArchived === true })
          // 显式 sync 一轮跑通 ⇒ 清掉该仓熔断：用户补登记 / 补权限之后主动跑的这一次，成功后自动面
          // 不该还被冷却挡着（动态 import——静态互引会成环，本档已被自动面动态 import）。
          if (result?.aborted == null) {
            try {
              const { clearRepoCooldown } = await import("./team-sync-auto.mjs")
              clearRepoCooldown(result.repo)
            } catch {
              /* 清表失败不影响同步结果 */
            }
          }
          return JSON.stringify(result, null, 2)
        }
        default:
          // 不可达（入口枚举守门已先拒）——fail-loud 兜底（防未来变体增量 drift）
          throw new Error(`team_ledger：action 非法：${argPreview(action)}（取值 ∈ ${enumText(actions)}）`)
      }
    },
  }
}

/** 查询串装配（§2.1）：`scope = "repo"`（缺省）⇒ 派生当前仓（无源 ⇒ 明示失败）∥ `"team"` ⇒ 不带 `repo`。 */
function queryOf(rest, cwd) {
  const params = new URLSearchParams()
  if ((rest.scope ?? "repo") === "repo") params.set("repo", deriveRepoOrFail(cwd))
  if (rest.status != null) params.set("status", rest.status)
  if (rest.owner != null) params.set("owner", rest.owner)
  const text = params.toString()
  return text === "" ? "" : `?${text}`
}

// ── 同步（2026-12-08 用户裁定——两账同步；TEAM-LEDGER.md §4）────────────────────

/** 整仓级拒绝：对仓内每一行都成立，逐行重试没有信息价值。
 *  - `fatal`：网络不可达 ∥ 401 登录失效——本轮所有行必然同败（否则每行各吃一次超时）。
 *  - `403`：服务端 `requireWrite`——无 `can.write`。
 *  - `404`：`pushRow` 只发建面 POST，建面 404 只可能是**仓不可见**（服务端 `createItem` 的 `!can.view`
 *    分支；行不存在是 `updateItem`/`closeItem` 的面，不在推送路径上）。
 *  - `400`：只有「该仓未登记」是整仓级；其余 400（非法状态迁移、正文超长、uid 形非法）是**行级**，继续试下一行。
 *  判据优先用状态码；「未登记」这一支只能靠文案（服务端两类 400 同 `error.type`）——
 *  文案若改，最坏退化成逐行试（即本条优化之前的行为），不会错判成中止。 */
function isRepoLevelError(e) {
  if (e?.fatal === true) return true
  const status = e?.status
  if (status === 403 || status === 404) return true
  return status === 400 && String(e?.message ?? "").includes("该仓未登记")
}

/** 单行上送：**本机账为源**——团队账行是本机账行的投影，两账以 `uid` 关联（同形 UUIDv7）。
 *  携本机 `uid` 上送（服务端 `createItem` 接受客户端 `uid`——团队账主键 = 本机 uid，这正是行身份同形的用途）；
 *  服务端按 uid 走既有行的状态机（终态门 + 迁移表）——非法迁移 ⇒ 该行抛，由 `runSync` 收为 `failed`，其余行照推。
 *  字段映射：本机 `title`→团队 `title`、本机 `status`→团队 `status`、本机 `uid`→团队 `uid`、
 *  本机 `evidence`→团队 `detail`（见 `docs/core/design/TEAM-LEDGER.md` §1）。
 *  **`owner` 不上送**：本机 `executor`（会话/执行者）与团队 `owner`（统一用户名键）语义不同，不投影；
 *  服务端既有行对省略的 `owner` 保留行现值、新建行取缺省（同步执行者）——故本档一律不传 `owner`。 */
async function pushRow(server, token, repo, row) {
  const uid = row.uid
  if (typeof uid !== "string" || uid.trim() === "") {
    // 老库写面未开过的行 uid 可为 NULL（读面零回填——`ledger-db.mjs` `openReadOnly`）；同步按 uid 关联，缺则拒。
    return { uid: null, action: "failed", why: "本机行缺 uid（老库未经写面开库回填）——先对本机台账做一次写操作令其回填，再同步" }
  }
  const title = String(row.title ?? "").trim()
  if (title === "") return { uid, action: "failed", why: "本机行标题为空——团队账标题必填" }
  let payload
  try {
    payload = await request(server, token, "POST", "/api/client/ledger", {
      uid,
      repo,
      title,
      detail: row.evidence ?? null,
      status: row.status,
      // 投影直写（2026-12-08 用户裁定）：同步是镜像，团队账只存数据、不套状态机。
      // 本机账该行已经走完自己的状态门；团队账若还停在旧状态（如本机一次收口跨了两步），直写即可。
      projection: true,
      // 本机 `closed_at` 原值随投影落库——两侧指纹一轮即相等，省掉一次「对齐 closed_at」的往返。
      closedAt: row.closed_at ?? null,
    })
  } catch (e) {
    // 长度类失败（本机 evidence 无写上限、团队 detail ≤4000）就地点名原因，不埋进通用 400。
    const why = String(e?.message ?? e)
    const repoLevel = isRepoLevelError(e)
    // `fatal` 与本轮网络/登录态相关（不是某个仓的问题）：调用面据此决定「熔断这个仓」还是「整轮不作数」。
    const fatal = e?.fatal === true
    if (row.evidence != null && String(row.evidence).length > DETAIL_MAX_HINT) {
      return { uid, action: "failed", why: `${why}（本机 evidence ${String(row.evidence).length} 字，超团队 detail 上限 ${DETAIL_MAX_HINT}）`, repoLevel, fatal }
    }
    return { uid, action: "failed", why, repoLevel, fatal }
  }
  return { uid, action: payload?.created === true ? "created" : "updated", serverUid: payload?.item?.uid ?? uid }
}

/** 团队账 `detail` 上限（只用于回执点名超长原因——服务端 `DETAIL_MAX` 是判据本体，此处仅提示）。 */
const DETAIL_MAX_HINT = 4000

/** 未决四态（本机与团队同集——归档行是否入同步由 `includeArchived` 决定）。 */
const LIVE_STATUSES = ["待讨论", "待设计", "在途", "待核销"]

/** 时间戳→毫秒（缺 / 不可解析 ⇒ 0：0 让「没有时间戳的一侧」永远算旧，不会凭空值抢胜）。 */
const timeOf = (stamp) => {
  const ms = Date.parse(String(stamp ?? ""))
  return Number.isFinite(ms) ? ms : 0
}

/** 团队侧行集（按归一仓取——服务端 `listItems` 三筛之一；端侧只读这一面的 `items`）。 */
async function fetchTeamRows(server, token, repo) {
  const params = new URLSearchParams({ repo })
  const payload = await request(server, token, "GET", `/api/client/ledger?${params.toString()}`)
  return Array.isArray(payload?.items) ? payload.items : []
}

/** 本机行指纹（列有值用列值，旧行当场算——`ledger-content-hash.mjs` 为两侧同源口径的单源）。 */
const localHashOf = (row) => (typeof row?.content_hash === "string" && row.content_hash !== "" ? row.content_hash : contentHashOfItemRow(row))

/** 团队行指纹（服务端 `itemView` 出 `contentHash`；旧服务端没这一列时当场按同口径算）。 */
const teamHashOf = (row) => (typeof row?.contentHash === "string" && row.contentHash !== "" ? row.contentHash : contentHashOf({ status: row?.status, title: row?.title, detail: row?.detail, closedAt: row?.closedAt ?? row?.closed_at }))

/** 同步动作本体（`sync` 与自动同步共用）——**双向对账**：
 *  ① 推：本机账较新（或团队端还没有这一 uid）的行，逐行上送（服务端按 uid upsert）；
 *  ② 拉：团队端较新（或本机还没有这一 uid）的行，落回本机账（`team-ledger-pull.mjs`）。
 *  **冲突口径**：同 uid 两侧都在时比 `updated_at`，较新者胜、相等则两侧都不动（幂等）。两侧时间戳
 *  同为 ISO 串（本机 `nowIso()`、服务端 `new Date(now).toISOString()`），可直比。拉取的主判据是**内容指纹**：
 *  两侧 `content_hash` 相等就不拉（`localHashOf` / `teamHashOf`），指纹含 `closed_at` 参与——首次收敛时
 *  本机与团队的收口时刻不同，会各拉一次把 `closed_at` 对齐，之后稳定。
 *  `includeArchived` 只作用于**推**：默认只推未决四态；**拉**恒不分状态——团队端把某行归档了，
 *  那是本机必须跟随的真实状态变化。
 *  取行前先 `resolveLedgerRoot(cwd, boundary)` 折成项目根（无根 ⇒ 显式失败）。`boundary` 缺省 = `cwd`：
 *  两个调用点（工具面 `case "sync"` 传会话锚、自动面传已折好的项目根）都满足「`cwd` 自身即根或界」，
 *  所以显式面在**会话锚不是项目根**（工作区根 / 更上层）时会明确报「未找到项目根」，而不是静默回空集。
 *  单行失败不中断整轮（该行记 `failed`，其余照走）；**整仓级拒绝**（网络/401 这类 fatal ∥ 无写权 403 ∥
 *  仓不可见 404 ∥ 该仓未登记 400）一旦确认即中止本轮推送——仓内其余行结论相同，逐行重试没有信息价值
 *  （`isRepoLevelError`）。首个列表请求（`fetchTeamRows`）的失败仍直接抛给调用面。 */
export async function runSync(server, token, cwd, { includeArchived = false, boundary = cwd, admit = null } = {}) {
  const repo = deriveRepoOrFail(cwd)
  // **熔断判断点（`runSync` 自身无状态）**：自动面传 `admit`，它返回 `false` ⇒ 连列表请求都不发。
  // 语义是「放行」而不是「跳过」：`admit(repo) === true` 表示本轮可以试。显式 `sync` 不传 ⇒ 永不被挡住。
  if (typeof admit === "function" && admit(repo) === false) {
    return {
      repo,
      skipped: "冷却中",
      push: { total: 0, created: 0, updated: 0, failed: 0, rows: [] },
      pull: { total: 0, created: 0, updated: 0, failed: 0, rows: [] },
      aborted: null,
    }
  }
  const { resolveLedgerRoot } = await import("./ledger-db.mjs")
  const derived = resolveLedgerRoot(cwd, boundary)
  if (!derived) throw new Error(`同步：自 ${cwd} 未找到项目根（向上找到 ${boundary} 为止）——本机账按项目根记账`)
  const root = derived.root
  const { ledgerQuery } = await import("./ledger.mjs")
  const localAll = ledgerQuery({ cwd: root, boundary: root, status: null })
  const teamRows = await fetchTeamRows(server, token, repo)
  const teamByUid = new Map()
  for (const t of teamRows) if (typeof t?.uid === "string" && t.uid !== "") teamByUid.set(t.uid, t)
  const localByUid = new Map()
  for (const r of localAll) if (typeof r?.uid === "string" && r.uid !== "") localByUid.set(r.uid, r)

  // ① 推
  const pushable = includeArchived ? localAll : localAll.filter((r) => LIVE_STATUSES.includes(r.status))
  const pushed = []
  let aborted = null
  for (const row of pushable) {
    if (aborted !== null) {
      // 已确认整仓级拒绝 ⇒ 仓内其余行结论相同，不再发请求（省掉每轮的 N−1 个必然失败的往返）。
      pushed.push({ uid: row.uid, action: "failed", why: `本轮中止：${aborted.reason}`, repoLevel: true, fatal: aborted.fatal })
      continue
    }
    const team = teamByUid.get(row.uid)
    if (team !== undefined) {
      // 指纹相等 ⇒ 两侧内容一件不差，无事可推（每 60 秒一轮的主要省下来的一步）。
      if (localHashOf(row) === teamHashOf(team)) continue
      if (timeOf(team.updatedAt ?? team.updated_at) >= timeOf(row.updated_at)) continue // 团队不旧于本机 ⇒ 不推
    }
    const out = await pushRow(server, token, repo, row)
    pushed.push(out)
    if (out.action === "failed" && out.repoLevel === true) aborted = { reason: out.why, fatal: out.fatal === true }
  }

  // ② 拉
  const toPull = []
  for (const team of teamRows) {
    const uid = typeof team?.uid === "string" ? team.uid : ""
    if (uid === "") continue
    const local = localByUid.get(uid)
    if (local !== undefined) {
      // 指纹相等 ⇒ 无需拉（这是「相等即跳过」的主判据，也是每 60 秒一轮真正省下来的那一步）。
      if (localHashOf(local) === teamHashOf(team)) continue
      if (timeOf(local.updated_at) >= timeOf(team.updatedAt ?? team.updated_at)) continue // 本机不旧于团队 ⇒ 不拉
    }
    toPull.push(team)
  }
  let pullApplied = []
  let pullFailed = []
  if (toPull.length > 0) {
    const { applyPulledRows } = await import("./team-ledger-pull.mjs")
    const out = applyPulledRows({ cwd: root, boundary: root, rows: toPull })
    pullApplied = out.applied
    pullFailed = out.failed
  }

  const countOf = (list, action) => list.filter((x) => x.action === action).length
  const pullRows = [...pullApplied, ...pullFailed.map((f) => ({ ...f, action: "failed" }))]
  return {
    repo,
    push: { total: pushed.length, created: countOf(pushed, "created"), updated: countOf(pushed, "updated"), failed: countOf(pushed, "failed"), rows: pushed },
    pull: { total: pullRows.length, created: countOf(pullApplied, "created"), updated: countOf(pullApplied, "updated"), failed: pullFailed.length, rows: pullRows },
    // `aborted` 供自动面决定「熔断这个仓」还是「整轮不作数」（`fatal`）：`runSync` 本身不持状态。
    aborted,
  }
}

/** 统一入口两变体（同名 `team_ledger`——depth-0 装配全量 ∥ depth>0 各角色段装配只读）。 */
export const teamLedgerTool = makeTeamLedgerTool(FULL_ACTIONS, { writeFace: true })
export const teamLedgerReadTool = makeTeamLedgerTool(READ_ACTIONS, { readonly: true })
