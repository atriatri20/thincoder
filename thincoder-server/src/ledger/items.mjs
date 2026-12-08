/**
 * items.mjs — 团队台账域逻辑（`ledger/LEDGER.md` §3/§4/§7 ∥ `gateway/API.md` §2.10；team-ledger 批）。
 *
 * 单源面：入参归一（`normalizeAddress` 域外直引——KD-SV-144）∥ 六态迁移校验（`ALLOWED_MIGRATIONS` 沿本机
 * 台账逐字——KD-SV-141；存储独立、语汇同源）∥ 老化计算（`aged` = 未决四态 ∧ 行龄（`updated_at ?? created_at`）
 * > 30 天；缺 / 不可解析 ⇒ false——零假阳）∥ 可见 / 写权判定（消费 B2 能力矩阵 `can.view` / `can.write`——
 * KD-SV-143；未登记仓 ⇒ 400 人话 ∥ 仓存而无 `can.view` ⇒ 建面 **404 不辨**（不探存在性）∥ 不可见 ⇒ 列表零
 * 出现 ∥ 直取 404 不辨 ∥ 可见无写权 ⇒ 403）∥ 四动作 +
 * 审计行（§7——四 kind：create / edit / close / withdraw；`surface` = console ∥ client）。
 *
 * 两面族（KD-SV-142）：控制台 `/api/ledger*` ∥ 端侧 `/api/client/ledger*`——薄适配 = `routes.mjs` /
 * `client-routes.mjs`（校验 / 判权 / 序列化），语义单源在本档；错误形零新码（400/401/403/404——§2.10）。
 * 零 import 本机台账模块（KD-SV-145/D-TL2——上送 = agent 两步显式动作，零跨账代码路径）。
 */
import { recordAudit } from "../accounts/audit.mjs"
import { contentHashOf, contentHashOfTeamRow } from "./content-hash.mjs"
import { capabilitiesOf, listVisibleProjects, normalizeAddress, normalizeUsername } from "../project/projects.mjs"
import { HttpError } from "../gateway/errors.mjs"
import { newUid } from "../store/uuid.mjs"

/** 六态（§3——沿本机台账语汇；`已核销` / `已废弃` = 归档态）。 */
export const STATUSES = Object.freeze(["待讨论", "待设计", "在途", "待核销", "已核销", "已废弃"])

/** 未决四态（老化判据源——同本机台账 `PENDING_STATUSES`）。 */
export const PENDING_STATUSES = Object.freeze(["待讨论", "待设计", "在途", "待核销"])

/** 归档态（终态——再动 ⇒ 400；§4「终态」）。 */
export const ARCHIVED_STATUSES = Object.freeze(["已核销", "已废弃"])

/** 六态允许迁移表（**与本机台账 `ALLOWED_MIGRATIONS` 同边集**——KD-SV-141；2026-12-08 用户裁定：团队账
 *  的状态机对齐本机账）。`待讨论 → 在途` 是建档点火边；`在途 / 待核销 → 待讨论` 是未完成行的退回边；
 *  `待核销 → 在途` 是重开或手工回退边——团队账作同步的写入目标，本机账行驱动这些跳变，故边必须在。
 *  `已核销 / 已废弃` 都是终态、无出边（与本机账同）。本机账表里 `已核销` 无出边，因此团队账此前那条
 *  `已核销 → 已废弃`（本就被终态门先行拦下、不可达）随之删除——两表出边集合严格相等。
 */
export const ALLOWED_MIGRATIONS = Object.freeze({
  "待讨论": ["待设计", "在途", "已废弃"],
  "待设计": ["在途", "已废弃"],
  "在途": ["待核销", "待讨论", "已废弃"],
  "待核销": ["已核销", "在途", "待讨论", "已废弃"],
  "已核销": [],
  "已废弃": [],
})

/** 形上限（§3 列面：标题 ≤200 ∥ 正文 ≤4000）。 */
export const TITLE_MAX = 200
export const DETAIL_MAX = 4000

/** UUIDv7 文本形（`uid` 入参严判——2026-12-08 两账同步；`store/uuid.mjs` 铸值同形）。 */
const UUID_V7_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** 老化阈值（天——沿本机台账 `AGING_DAYS`）。 */
export const AGING_DAYS = 30

const DAY_MS = 24 * 60 * 60 * 1000

/** 写权人话（403——两面同措辞）。 */
const WRITE_FORBIDDEN_MESSAGE = "写团队账需项目读写权限（can.write）"

/** 「不可见」人话（404 不辨——沿 KD-SV-120 口径；条目不存与无权可见两态同措辞）。 */
const NOT_FOUND_MESSAGE = "条目不存在或不可见"

/** 「项目不可见」人话（404 不辨——措辞同 B2 项目面 `project/projects.mjs`；仓存而无 `can.view` ⇒ 与不存在不辨） */
const PROJECT_NOT_FOUND_MESSAGE = "项目不存在或不可见"

/** 归一站错误 ⇒ 400 人话（`normalizeAddress` / `normalizeUsername` 抛裸 Error——域内统一转 HttpError）。 */
function badRequest(fn) {
  try {
    return fn()
  } catch (e) {
    throw e instanceof HttpError ? e : new HttpError("invalid_request_error", e.message)
  }
}

const normalizeRepo = (raw) => badRequest(() => normalizeAddress(raw))
const normalizeOwner = (raw) => badRequest(() => normalizeUsername(raw))

/** 标题归一（trim 非空 ∥ ≤200）。 */
function normalizeTitle(raw) {
  const title = typeof raw === "string" ? raw.trim() : ""
  if (title === "") throw new HttpError("invalid_request_error", "标题不可为空（非空字符串）")
  if (title.length > TITLE_MAX) throw new HttpError("invalid_request_error", `标题超长（≤ ${TITLE_MAX} 字符；实长 ${title.length}）`)
  return title
}

/** 正文归一（可空 ∥ ≤4000；缺省 / `null` / 空串 ⇒ `null`——「未提供」与「清空」同判）。 */
function normalizeDetail(raw) {
  if (raw === undefined || raw === null) return null
  const detail = String(raw)
  if (detail.length > DETAIL_MAX) throw new HttpError("invalid_request_error", `正文超长（≤ ${DETAIL_MAX} 字符；实长 ${detail.length}）`)
  return detail === "" ? null : detail
}

/** 负责人归一（trim 非空 ∥ ≤64 ∥ 无 `/`——沿 B2 用户名形；不要求现存账号——KD-SV-116）。 */
function normalizeOwnerOrDefault(raw, member) {
  if (raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "")) return member.username
  return normalizeOwner(raw)
}

/** 负责人归一·**保留现值**形（既有行用）：入参缺席 / `null` / 全空白 ⇒ **保留行现值**（不落调用者）。
 *  与 `normalizeOwnerOrDefault` 的差别正是「更新」与「新建」的差别：更新一行时省略 `owner` 不该把
 *  别人已设的负责人改写成调用者（`normalizeOwnerOrDefault` 的缺省 = 自己只对**新建**成立）。 */
function normalizeOwnerKeeping(raw, fallback) {
  if (raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "")) return fallback
  return normalizeOwner(raw)
}

/**
 * 仓 × 能力矩阵（KD-SV-143）：仓 = 现存项目行（`projects.address` 归一同键）；项目缺（已删 ∥ 未登记）⇒
 * admin 恒可见可写（KD-SV-147）∥ 其余不可判（不可见）。出 = `{ project, caps }`（`caps.can` = 唯一消费面）。
 */
function repoCaps(db, member, repo) {
  const project = db.prepare("SELECT * FROM projects WHERE address = ?").get(repo)
  if (project) return { project, caps: capabilitiesOf(db, member, project) }
  const admin = member?.role === "admin"
  return { project: null, caps: { level: null, owner: false, admin, can: { view: admin, write: admin } } }
}

/** 逐行老化判真（§3：未决四态 ∧ 行龄 > 30 天；时间戳缺 / 不可解析 ⇒ false——零假阳，沿本机台账口径）。 */
export function agedOf(status, updatedAt, createdAt, now = Date.now()) {
  if (!PENDING_STATUSES.includes(status)) return false
  const stamp = updatedAt ?? createdAt
  if (stamp == null) return false
  const ms = Date.parse(String(stamp))
  return Number.isFinite(ms) && (now - ms) / DAY_MS > AGING_DAYS
}

/** 行形（§2.10——零 `repoName`：显示名 = 控制台 `repos[]` 回填；端侧展示 = 归地址）。
 *  **行身份 = `uid`**（UUIDv7——v28 段把主键从本地自增 `id` 改成跨机唯一 `uid`；与本机台账 `uid` 同形）。 */
export function itemView(row, { canWrite, now = Date.now() }) {
  return {
    uid: row.uid,
    repo: row.repo,
    status: row.status,
    title: row.title,
    detail: row.detail,
    owner: row.owner,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    closedAt: row.closed_at,
    // 内容指纹（两账同步「相等即跳过」判据——`content-hash.mjs`）：列有值就出列值，旧行（NULL）当场算。
    contentHash: row.content_hash ?? contentHashOfTeamRow(row),
    aged: agedOf(row.status, row.updated_at, row.created_at, now),
    canWrite: Boolean(canWrite),
  }
}

/** 单行出参（携 `aged` / `canWrite`——写动作回执与列表行同形，两面同源）。 */
export function itemViewOf(db, member, row, { now = Date.now() } = {}) {
  const { caps } = repoCaps(db, member, row.repo)
  return itemView(row, { canWrite: caps.can.write, now })
}

/** 条目取证 + 可见性门（KD-SV-143 / KD-SV-120）：不存 ∥ 不可见 ⇒ **404 不辨**；出 = `{ row, project, caps }`。
 *  `uid` = 行身份（UUIDv7 文本形）；空串 ∥ 非字符串 ⇒ 同判不存（不探存在性）。 */
export function itemOr404(db, member, uid) {
  const key = typeof uid === "string" ? uid.trim() : ""
  const row = key === "" ? undefined : db.prepare("SELECT * FROM team_ledger_items WHERE uid = ?").get(key)
  if (!row) throw new HttpError("not_found", NOT_FOUND_MESSAGE)
  const { project, caps } = repoCaps(db, member, row.repo)
  if (!caps.can.view) throw new HttpError("not_found", NOT_FOUND_MESSAGE)
  return { row, project, caps }
}

/** 写权门（403 人话——可见而后判写；不可见面已由 404 拦下）。 */
function requireWrite(caps) {
  if (!caps.can.write) throw new HttpError("forbidden", WRITE_FORBIDDEN_MESSAGE)
}

/** 核销拒文的出路句（对齐本机账后按现态分支——2026-12-08）：同一件事实（核销只自 `待核销` 出），
 *  出路按现态给——`待讨论` 可直接到 `在途`（该边已存在），一步；`待设计` / `在途` 须先到 `待核销`。 */
function closeExitSentence(status) {
  if (status === "待讨论") return "先 PATCH 推进到 在途，再 PATCH 推进到 待核销，最后收口"
  return "先 PATCH 推进到 待核销，再收口"
}

/** 三筛归一（§5）：`repo` 归一后精确匹配（形错 ⇒ 400）∥ `status` 枚举外 ⇒ 400 ∥ `owner` 用户名精确匹配
 *  （trim 后原样——形错零命中，不另判）。缺省 / 空白 ⇒ `null`（不过滤）。 */
export function normalizeFilters({ repo = null, status = null, owner = null } = {}) {
  const repoValue = typeof repo === "string" && repo.trim() !== "" ? normalizeRepo(repo) : null
  let statusValue = null
  if (typeof status === "string" && status.trim() !== "") {
    const text = status.trim()
    if (!STATUSES.includes(text)) throw new HttpError("invalid_request_error", `状态非法：${text}（取值 ∈ ${STATUSES.join(" ∥ ")}）`)
    statusValue = text
  }
  const ownerValue = typeof owner === "string" && owner.trim() !== "" ? owner.trim() : null
  return { repo: repoValue, status: statusValue, owner: ownerValue }
}

/** 列表（§5 读路径）：三筛 + 能力矩阵过滤（非成员零出现——KD-SV-143）；`total` = 过滤后计数（不设分页）。 */
export function listItems(db, { member, repo = null, status = null, owner = null, now = Date.now() } = {}) {
  const where = []
  const args = []
  if (repo !== null) {
    where.push("repo = ?")
    args.push(repo)
  }
  if (status !== null) {
    where.push("status = ?")
    args.push(status)
  }
  if (owner !== null) {
    where.push("owner = ?")
    args.push(owner)
  }
  const rows = db
    .prepare(`SELECT * FROM team_ledger_items ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY uid`)
    .all(...args)
  const cache = new Map()
  const items = []
  for (const row of rows) {
    if (!cache.has(row.repo)) cache.set(row.repo, repoCaps(db, member, row.repo))
    const { caps } = cache.get(row.repo)
    if (!caps.can.view) continue
    items.push(itemView(row, { canWrite: caps.can.write, now }))
  }
  return { items, total: items.length }
}

/** `repos[]`（控制台渲法源——筛选 / 新建选单 / 行写权的单源）：可见项目 + 写权读数。
 *  可见性沿 B2 单源（`listVisibleProjects`——非成员零出现）；`canWrite` 逐项消费同一能力矩阵判定。 */
export function visibleRepos(db, member) {
  return listVisibleProjects(db, member).map((view) => {
    const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(view.id)
    return { address: view.address, displayName: view.displayName, canWrite: capabilitiesOf(db, member, project).can.write }
  })
}

/**
 * 建（§4 写路径——直写 ∥ 零门槛）：`{ repo, title, detail?, owner?, uid? }` ⇒ 行落库（`status` 恒 `待讨论`）。
 * 仓三态（父裁 2026-10-13——沿 KD-SV-143 ∥ B2 §2.9 口径）：仓**不存** ⇒ 400 人话（加仓 = admin 专属，
 * AC-44①）∥ 仓存而**无 `can.view`** ⇒ **404 不辨**（不探存在性——措辞同 B2 项目面）∥ 可见而**无 `can.write`**
 * ⇒ 403。`owner` 缺省 = 创建者（`created_by` / `created_at` 服务端填）。出 = 行（raw——出参视图归调用面）。
 *
 * **`uid`（2026-12-08 用户裁定——两账同步；`ledger/LEDGER.md` §3）**：端侧上送本机账行时可携本机 `uid`
 * （UUIDv7 文本形）——两账 `uid` 同形，携值即让团队账行与本机账行**同身份**（行身份设计之初即为此关联字段）。
 * 缺席 ⇒ 服务端自铸（控制台面上送路径零变）。携值时：
 *   - 形非法（非 UUIDv7 文本形）⇒ 400 人话；
 *   - uid 已存在同仓行 ⇒ **改该行**（同一行，`created:false`）——走与 `updateItem` 同一道状态机：终态门 +
 *     迁移表判（非法迁移 / 归档行再动 ⇒ 400）。**不直写状态**：团队账行的状态仍受本账状态机约束；同步撞上
 *     既有行时，这道判定就是防线；
 *   - uid 已存在**别仓**行 ⇒ 400（行身份跨仓唯一——静默改写会把别仓的行搬到本仓）。
 * `status` 缺席 ⇒ `待讨论`（控制台建面零变）；**在场非法 ⇒ 400**（在场字段的非法值是失败，不是缺省）。
 * 返回 `created` 标志（true = 新建 ∥ false = 改既有），供端侧同步回执区分两径。
 *
 * **`projection`（2026-12-08 用户裁定——同步是投影，`ledger/LEDGER.md` §3）**：`sync` 上送带此旗时，
 * 同仓同 uid 的既有行**直写** `status` / `title` / `detail` / `closed_at` / `content_hash`，**跳过迁移表与
 * 终态门**。理由：本机账是源，该行已经走完本机账自己的状态门；团队账只负责把这份数据**存下来**，不是人
 * 在改账。`projection` 只由端侧 `POST /api/client/ledger` 透传（控制台面不传 ⇒ 人工入口的门原样保留）。
 * 直写径仍保留 `uid` 严判与别仓拒——那是行身份约束，不是流程门。
 * 投影携 `closedAt`（本机 `closed_at` 原值）时按原值落库，使两侧 `content_hash` 一轮即相等；缺席则按状态推。
 */
export function createItem(db, { member, input = {}, now = Date.now(), projection = false } = {}) {
  const body = input !== null && typeof input === "object" && !Array.isArray(input) ? input : {}
  if (!Object.hasOwn(body, "repo")) throw new HttpError("invalid_request_error", "建条目须携 repo（仓标记——端侧自动派生 ∥ 控制台选自可见项目）")
  const repo = normalizeRepo(body.repo)
  const project = db.prepare("SELECT * FROM projects WHERE address = ?").get(repo)
  if (!project) throw new HttpError("invalid_request_error", `该仓未登记——请先在控制台登记项目：${repo}`)
  const caps = capabilitiesOf(db, member, project)
  if (!caps.can.view) throw new HttpError("not_found", PROJECT_NOT_FOUND_MESSAGE) // 仓存而无 view ⇒ 404 不辨：措辞同项目面不存态（`project/projects.mjs`——「项目不存在或不可见」）
  if (!caps.can.write) throw new HttpError("forbidden", WRITE_FORBIDDEN_MESSAGE)
  const title = normalizeTitle(body.title)
  const detail = normalizeDetail(body.detail)
  const at = new Date(now).toISOString()
  // 客户端 `uid`（缺省 ⇒ 自铸）：形严判；已存在 ⇒ 走既有行的状态机（同仓 update ∥ 别仓拒）。
  let uid = newUid()
  let created = true
  let existing = null
  if (Object.hasOwn(body, "uid")) {
    const given = body.uid
    if (typeof given !== "string" || !UUID_V7_RE.test(given.trim())) {
      throw new HttpError("invalid_request_error", `uid 形非法（须为 UUIDv7 文本形）：${JSON.stringify(given ?? null)}`)
    }
    uid = given.trim()
    existing = db.prepare("SELECT * FROM team_ledger_items WHERE uid = ?").get(uid) ?? null
    if (existing) {
      if (existing.repo !== repo) throw new HttpError("invalid_request_error", `uid ${uid} 已属于另一仓（${existing.repo}）——行身份跨仓唯一，不静默改仓`)
      created = false
    }
  }
  // 负责人：**新建**行缺省 = 调用者（`normalizeOwnerOrDefault`）；**既有**行缺省 = 保留行现值
  // （`normalizeOwnerKeeping`）——更新一行时省略 `owner` 不该把别人已设的负责人改写成调用者。
  const owner = existing ? normalizeOwnerKeeping(body.owner, existing.owner) : normalizeOwnerOrDefault(body.owner, member)
  // 状态：缺席 ⇒ `待讨论`（控制台建面零变）；**在场非法 ⇒ 400**（不静默兜默认——在场字段的非法值是失败，不是缺省）。
  let status = "待讨论"
  if (Object.hasOwn(body, "status")) {
    if (!STATUSES.includes(body.status)) {
      throw new HttpError("invalid_request_error", `状态非法：${JSON.stringify(body.status ?? null)}（取值 ∈ ${STATUSES.join(" ∥ ")}）`)
    }
    status = body.status
  }
  let closedAt = ARCHIVED_STATUSES.includes(status) ? at : null
  if (projection === true) {
    // 投影直写（新行 ∥ 既有行同判）：本机账是源，`closed_at` 按原值落库，两侧指纹一轮即相等。
    // **不判**迁移表与终态门——那不是流程门，是「人在改账」的约束（见函数头注）。
    // 回退 `existing?.closed_at ?? at` 的用途：投影目标为归档态却没携 `closedAt` 时（已发布的客户端恒携，
    // 故当前无真实路径——F2-7），服务端只能取「首次得知该行已归档的时刻」。**不落 `null`**：归档行没有
    // 收口时刻会让指纹在中途抖动一轮。若将来客户端改为不携 `closedAt`，这条回退就是唯一语义来源。
    const given = body.closedAt
    closedAt = typeof given === "string" && given.trim() !== "" ? given : ARCHIVED_STATUSES.includes(status) ? existing?.closed_at ?? at : null
  } else if (existing) {
    // 非投影的既有行 ⇒ 走**本账状态机**：终态门 + 迁移表判——同 `updateItem` 口径，不直写。
    // 人工面（控制台 ∥ 端侧 add/update/close）撞上既有行时，这里的判定就是「团队账行不得被非法/不可逆改动」的防线。
    if (ARCHIVED_STATUSES.includes(existing.status)) {
      throw new HttpError("invalid_request_error", `条目已归档（${existing.status}）——不可再改（行保留；撤回须先于归档）`)
    }
    if (existing.status !== status && !(ALLOWED_MIGRATIONS[existing.status] ?? []).includes(status)) {
      throw new HttpError("invalid_request_error", `非法状态迁移：${existing.status} → ${status}（不在允许迁移表）`)
    }
    closedAt = ARCHIVED_STATUSES.includes(status) ? existing.closed_at ?? at : existing.closed_at // 首次收口时刻不被重复上送重盖
  }
  if (existing) {
    db.prepare("UPDATE team_ledger_items SET status = ?, title = ?, detail = ?, owner = ?, updated_at = ?, closed_at = ?, content_hash = ? WHERE uid = ?")
      .run(status, title, detail, owner, at, closedAt, contentHashOf({ status, title, detail, closedAt }), uid)
  } else {
    db.prepare(`INSERT INTO team_ledger_items (uid, repo, status, title, detail, owner, created_by, created_at, updated_at, closed_at, content_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(uid, repo, status, title, detail, owner, member.username, at, at, closedAt, contentHashOf({ status, title, detail, closedAt }))
  }
  const row = db.prepare("SELECT * FROM team_ledger_items WHERE uid = ?").get(uid)
  return { row, created }
}

/**
 * 改（§4）：`{ title?, detail?, owner?, status? }` 至少一件；`status` 值域 = 迁移表合法后继（非法 ⇒ 400 人话）；
 * 仓不可改（记账键——§4）；归档行再动 ⇒ 400（终态）；`updated_at` 随写（迁归档态同拍 `closed_at`）。
 * `在途` / `待核销` 无咬合要求（团队账无 `task_book` 列——本机账那条 DDL 咬合是账本地的机制，不搬到团队账）。
 * 出 = 行（raw）。
 */
export function updateItem(db, { member, uid, input = {}, now = Date.now() } = {}) {
  const { row, caps } = itemOr404(db, member, uid)
  requireWrite(caps)
  if (ARCHIVED_STATUSES.includes(row.status)) throw new HttpError("invalid_request_error", `条目已归档（${row.status}）——不可再改（行保留；撤回须先于归档）`)
  const body = input !== null && typeof input === "object" && !Array.isArray(input) ? input : {}
  if (Object.hasOwn(body, "repo")) throw new HttpError("invalid_request_error", "仓不可改（记账键——确需改 ⇒ 撤回后重建）")
  const editable = ["title", "detail", "owner", "status"]
  const unknown = Object.keys(body).filter((key) => !editable.includes(key))
  if (unknown.length > 0) throw new HttpError("invalid_request_error", `未知字段：${unknown.join(" ∥ ")}（可改 = title ∥ detail ∥ owner ∥ status）`)
  const present = editable.filter((key) => Object.hasOwn(body, key))
  if (present.length === 0) throw new HttpError("invalid_request_error", "无可改项（title ∥ detail ∥ owner ∥ status 至少一件）")
  let nextStatus = row.status
  if (Object.hasOwn(body, "status")) {
    const target = body.status
    if (!STATUSES.includes(target)) throw new HttpError("invalid_request_error", `状态非法：${JSON.stringify(target ?? null)}（取值 ∈ ${STATUSES.join(" ∥ ")}）`)
    if (target !== row.status && !(ALLOWED_MIGRATIONS[row.status] ?? []).includes(target)) {
      throw new HttpError("invalid_request_error", `非法状态迁移：${row.status} → ${target}（不在允许迁移表）`)
    }
    nextStatus = target
  }
  const title = Object.hasOwn(body, "title") ? normalizeTitle(body.title) : row.title
  const detail = Object.hasOwn(body, "detail") ? normalizeDetail(body.detail) : row.detail
  const owner = Object.hasOwn(body, "owner") ? normalizeOwner(body.owner) : row.owner // 改面无「缺省 = 自己」（建面专属）——空 ⇒ 400 人话
  const at = new Date(now).toISOString()
  const closedAt = ARCHIVED_STATUSES.includes(nextStatus) ? row.closed_at ?? at : row.closed_at
  db.prepare("UPDATE team_ledger_items SET status = ?, title = ?, detail = ?, owner = ?, updated_at = ?, closed_at = ?, content_hash = ? WHERE uid = ?").run(
    nextStatus,
    title,
    detail,
    owner,
    at,
    closedAt,
    contentHashOf({ status: nextStatus, title, detail, closedAt }),
    row.uid,
  )
  return db.prepare("SELECT * FROM team_ledger_items WHERE uid = ?").get(row.uid)
}

/**
 * 收口 / 撤回（§4）：`{ status ∈ 已核销 ∥ 已废弃 }`——`已核销` **只自 `待核销`**（勾销）；其余现态
 * （`待讨论` / `待设计` / `在途`）⇒ 400 人话（点名现态 + 出路句）。出路句按现态分支：`待讨论` 可直接
 * update 到 `在途`（2026-12-08 对齐本机账后该边已存在），故其出路一步；`待设计` / `在途` 仍须先到
 * `待核销`。`已废弃` = 任意未归档态（软删除——行保留）。
 * 归档行 ⇒ 400（终态）。出 = 行（raw）。
 */
export function closeItem(db, { member, uid, input = {}, now = Date.now() } = {}) {
  const body = input !== null && typeof input === "object" && !Array.isArray(input) ? input : {}
  const target = body.status
  if (target !== "已核销" && target !== "已废弃") {
    throw new HttpError("invalid_request_error", `目标态须为 已核销 ∥ 已废弃（收到 ${JSON.stringify(target ?? null)}）`)
  }
  const { row, caps } = itemOr404(db, member, uid)
  requireWrite(caps)
  if (ARCHIVED_STATUSES.includes(row.status)) throw new HttpError("invalid_request_error", `条目已归档（${row.status}）——不可再动（行保留）`)
  if (target === "已核销" && row.status !== "待核销") {
    throw new HttpError("invalid_request_error", `核销仅限 待核销（现态 ${row.status}）：${closeExitSentence(row.status)}`)
  }
  const at = new Date(now).toISOString()
  db.prepare("UPDATE team_ledger_items SET status = ?, updated_at = ?, closed_at = ?, content_hash = ? WHERE uid = ?")
    .run(target, at, at, contentHashOf({ status: target, title: row.title, detail: row.detail, closedAt: at }), row.uid)
  return db.prepare("SELECT * FROM team_ledger_items WHERE uid = ?").get(row.uid)
}

/** 审计行（§7）：型 = `ledger_event`；四 kind = create ∥ edit ∥ close ∥ withdraw；target = `ledger:<uid>`
 *  可读形；detail = `{ kind, uid, repo, surface }`（`surface` = console ∥ client——两面写入可辨）。 */
export function recordLedgerEvent(db, { member, kind, uid, repo, surface }) {
  return recordAudit(db, {
    type: "ledger_event",
    actor: member.name,
    actorId: member.id,
    target: `ledger:${uid}`,
    detail: { kind, uid, repo, surface },
  })
}
