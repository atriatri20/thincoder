/**
 * team-sync-auto.mjs — 团队台账**自动双向同步**的编排面（`docs/core/design/TEAM-LEDGER.md` §4）。
 *
 * 三条触发（都由本档持有，业务侧只调两个入口）：
 *  ① **写后触发**（`notifyLedgerWrite`）：本机账每次写成功后调一次——去抖后跑一轮对账，
 *     **不阻塞**调用方（fire-and-forget；写操作已经提交，同步失败不该让用户的账写不下去）。
 *  ② **会话装配时启动定时器**（`startAutoSync`）：`setInterval` **unref** ⇒ 不阻进程退出；
 *     每个周期跑一轮对账，把团队端的新行 / 新改动拉回来（这是「服务器端有新的台账也要拉到本地」）。
 *  ③ **显式** `team_ledger({action:"sync"})` 仍在（`team-ledger.mjs`），共用同一个 `runSync`。
 *
 * 六道纪律（正文 = `docs/core/design/TEAM-LEDGER.md` §1；本处只列要点）：
 *  - **未登录零网络**：`teamStatus().loggedIn` 是唯一门；未登录 ⇒ 写后触发与定时器都直接 return，
 *    一次 fetch 都不发（本机台账照常独立运行）。
 *  - **失败不阻塞、不静默**：网络 / 认证失败与逐行失败都走一条去重的 stderr 出口（`[team-sync]` 一行，
 *    同一句话不重复刷屏、全成后清掉），账写照常；下一轮 / 下一次写自动重试（幂等，重跑无副作用）。
 *  - **整仓级拒绝即中止**：网络/401（fatal）、无写权 403、仓不可见 404、该仓未登记 400 一旦确认，
 *    本轮剩余行填同一原因并不再发请求（逐行重试没有信息价值）；行级 400 不中止。
 *  - **同项目单飞**：同一**项目根**同时只跑一轮（`inflight` 键 = `resolveLedgerRoot` 折出的根），
 *    避免定时器与写后触发撞车（两条入口传的路径可能不同，按 `cwd` 记键会各跑一轮）。
 *  - **同一 `cwd` 幂等；跨目录各留一个**：定时器按 `cwd` 登记（一个目录一个），重复 `startAutoSync`
 *    同一 `cwd` 是空操作。**不同目录不会合并**——生产面没有注销口（只有测试用的 `_resetAutoSyncForTest`），
 *    长驻进程里开过的每个项目目录都会各留一个常驻 60 秒定时器直到进程退出。这是当前形态的已知边界，
 *    不是「零常驻无上限增长」。
 *  - **仓级熔断 + 退避 + 探活**：自动面按仓记连续失败次数（`repoCooldowns`），按 `REPO_BACKOFF_MS`
 *    （60s → 120s → 300s → 600s → 1800s 封顶）退避；冷却期内默认零请求，但每 `REPO_PROBE_INTERVAL_MS`
 *    （5 分钟）**放行一次探活**——配置可能在另一个进程里被改好（控制台补登记 / 补权限），本进程不该干等。
 *    短冷却档（`60s` / `120s` / `300s`）`probeAt === until`，到期即尝试、没有独立探活点，细则见设计档 §1。
 *    清零两条路：自动面一轮无整仓级中止，或显式 `sync` 一轮跑通。
 *    只作用于自动面——显式 `sync` 不查这张表（用户刚改完配置就该立刻能同步）。状态只在内存，重启即重置。
 *
 * W8 契约②：本档**静态**只 import `team.mjs` / `config.mjs`（不达 `node:sqlite`）；本机账与拉取面
 * （`ledger.mjs` / `team-ledger-pull.mjs`）一律**动态** import。
 */
import { loadConfig } from "./config.mjs"
import { teamStatus } from "./team.mjs"

/** 定时对账周期（毫秒）。一个周期一次列表请求，成本与行数无关。 */
export const AUTO_SYNC_INTERVAL_MS = 60_000

/** 写后触发的去抖窗口（毫秒）：一批连续写（如 `batch close` 连改多行）只跑一轮。 */
export const WRITE_DEBOUNCE_MS = 1_500

/** cwd → 定时器句柄。 */
const timers = new Map()
/** cwd → 去抖 timeout 句柄。 */
const debounces = new Map()
/** 正在跑对账的 cwd（单飞）。 */
const inflight = new Set()
/** cwd → 上一次印到 stderr 的错误文本（同一错误不重复刷屏；成功后清掉）。 */
const lastLogged = new Map()
/** 仓（`repo` 原文）→ 仓级熔断条目 `{ fails, until, probeAt, reason }`。
 *  - `fails` 连续失败次数；`until` 冷却到期时刻；`reason` 最近一次仓级拒绝原因。
 *  - `probeAt` **探活放行时刻**：冷却期内每 `REPO_PROBE_INTERVAL_MS` 推后一次，到点放行一轮真实尝试。
 *  **只对自动面生效**：`autoSyncOnce` 在跑之前判、跑之后记；显式 `sync` 不查不记（用户主动要求就该试）。
 *  状态只在内存：进程重启后重置——重启往往意味着配置被改过（登记了仓 / 补了权限），值得立刻重试一次。 */
const repoCooldowns = new Map()
/** 仓级拒绝对应的退避表（毫秒）：1 分钟起翻档，封顶 30 分钟。仓不可用是**配置状态**，
 *  不会在 60 秒内自己好转；按固定周期重试只是在刷噪声。 */
export const REPO_BACKOFF_MS = Object.freeze([60_000, 120_000, 300_000, 600_000, 1_800_000])
/** 冷却期内的**探活间隔**（毫秒）。冷却是「不重试」的优化，不该变成「用户改完配置也干等半小时」——
 *  配置可能在**另一个进程**里被改好（控制台补登记 / 补权限），本进程不知道。每 `5 分钟`放行一次真实
 *  尝试。**恢复时间上限 = 一个探活间隔 + 一个对账周期**（探活时刻只在轮次里判定，粒度 = `AUTO_SYNC_INTERVAL_MS`），
 *  即最坏约 6 分钟，而不是原来的 30 分钟。**成本**：空账轮 = 1 个列表请求；而配置刚被改好的那一轮
 *  恰恰最可能需要真正推送，那一轮的成本 = 1 个 GET + 该轮实际要推的行数。 */
export const REPO_PROBE_INTERVAL_MS = 300_000
/** 运行面闸（默认关）：只有端壳装配时 `startAutoSync` 打开。核里的写函数会调 `notifyLedgerWrite`，
 *  若默认开，任何共用核心的消费面（单元/集成测试、桌面端、服务端成员壳）只要配置里带 `team.token`
 *  就会在 1.5s 后打出真实团队请求——测试跑一遍等于对着真账写一遍。默认关 = 「没人在用会话」就不发。 */
let enabled = false

/** 登录态门（唯一判据 = `teamStatus().loggedIn`；读配置失败也按未登录处理，绝不因读不到配置而发请求）。 */
function teamReady() {
  try {
    const status = teamStatus()
    if (status?.loggedIn !== true) return null
    const server = status.server
    const token = loadConfig().team?.token
    if (typeof server !== "string" || server === "" || typeof token !== "string" || token === "") return null
    return { server, token }
  } catch {
    return null
  }
}

/** 定时器 / 去抖句柄统一 unref（不阻进程退出；测试环境下同样不挂住断言）。 */
function unref(handle) {
  if (handle !== null && typeof handle === "object" && typeof handle.unref === "function") handle.unref()
  return handle
}

/** **会写状态**：判断该仓本轮是否放行，放行探活时**推后 `probeAt`**（消耗一次探活窗口）。
 *  - `now >= until` ⇒ 放行（正常尝试，不改状态）；
 *  - 冷却中但 `now >= probeAt` ⇒ 放行**这一次探活**，并把 `probeAt` 推后一个探活间隔；
 *  - 其余 ⇒ 不放行（冷却中，零请求）。
 *  名字用 `admit` 而不是 `inCooldown`：它不是纯判据——调一次可能花掉一次探活窗口。 */
function admitRepoAttempt(repo) {
  const entry = repoCooldowns.get(repo)
  if (entry === undefined) return true
  const now = Date.now()
  if (now >= entry.until) return true
  if (now >= entry.probeAt) {
    entry.probeAt = now + REPO_PROBE_INTERVAL_MS // 放行这一次；失败会在 bumpCooldown 里再推后
    return true
  }
  return false
}

/** 记一次仓级失败：失败次数 +1，按退避表取下一档冷却时长，并重设探活时刻。
 *  探活时刻取 `min(now + 探活间隔, until)`：短冷却档（`60s` / `120s`）里 `probeAt === until`，
 *  「到期优先」不再依赖两个常量的大小巧合——探活只对冷却时长超过探活间隔的档有意义。 */
function bumpCooldown(repo, reason) {
  const prev = repoCooldowns.get(repo)
  const fails = (prev?.fails ?? 0) + 1
  const step = REPO_BACKOFF_MS[Math.min(fails - 1, REPO_BACKOFF_MS.length - 1)]
  const now = Date.now()
  const until = now + step
  const probeMs = Math.min(REPO_PROBE_INTERVAL_MS, step)
  repoCooldowns.set(repo, { fails, until, probeAt: now + probeMs, reason })
  // `probeMs` 一并返回：报时文案要用它，规则只留在这里一处（调用方不重算 `min(...)`）。
  return { fails, nextMs: step, probeMs }
}

/** 一轮跑通（无整仓级中止）⇒ 该仓计数清零，回到正常周期。 */
function clearCooldown(repo) {
  repoCooldowns.delete(repo)
}

/** 显式 `sync` 成功后的清表缝（`team-ledger.mjs` 的 `case "sync"` 动态 import 调用）。
 *  为什么需要：用户补登记 / 补权限之后会主动跑一次显式 `sync`，它成功后若不清表，自动面仍被
 *  冷却挡住最多 30 分钟——那是没有理由的空窗。反向依赖用**动态 import**（本档已被 `team-ledger.mjs`
 *  动态 import，静态互引会成环）。 */
export function clearRepoCooldown(repo) {
  clearCooldown(repo)
}

/**
 * 跑一轮双向同步（未登录 ⇒ `{ skipped: "未登录" }`，零网络；已在跑 ⇒ `{ skipped: "在飞" }`）。
 * 永不抛：抛错与逐行失败都收敛成返回值（`{ error }` / `result.*.failed`），并各走一条去重的 stderr
 * 出口（`reportOnce`）——调用方是本机账写路径，不能被同步拖垮，也不能静默。
 * `cwd` 是**动作目标路径**（可能只是项目内的某个子目录），`boundary` 是会话锚——先按同一判据
 * （`resolveLedgerRoot`）折成项目根再同步：同步的记账单位是项目根，不是写动作碰巧落在的那个目录。
 * @param {string} cwd 动作目标路径
 * @param {string} [boundary] 会话锚（缺省 = cwd）
 */
export async function autoSyncOnce(cwd, boundary = cwd) {
  if (typeof cwd !== "string" || cwd === "") return { skipped: "无会话项目根" }
  const ready = teamReady()
  if (ready === null) return { skipped: "未登录" }
  const { resolveLedgerRoot } = await import("./ledger-db.mjs")
  const derived = resolveLedgerRoot(cwd, boundary)
  if (!derived) return { skipped: "无项目根" }
  // 单飞键 = **项目根**（不是动作目标路径）：定时器传根、写后触发传子目录，若按 cwd 记键，
  // 同一本账会有两个键、两轮并发跑，`applyPulledRows` 各开 BEGIN IMMEDIATE ⇒ SQLITE_BUSY 与重复上送。
  const key = derived.root
  if (inflight.has(key)) return { skipped: "在飞" }
  inflight.add(key)
  try {
    const { runSync } = await import("./team-ledger.mjs")
    // 自动面推**六态全量**（`includeArchived: true`）：团队账是本机账的镜像，归档行也是账的一部分。
    // 只推未决四态会让「账上全是归档行」的项目静默同步 0 条——那正是「一条也没同步过去」的成因。
    // 成本可控：冲突按 updated_at 判，首轮之后团队侧恒不旧于本机 ⇒ 后续周期只发列表请求。
    // `admit` = 仓级熔断判据（**会写状态**：放行探活时推后 `probeAt`）；返回 `false` ⇒ 连列表请求都不发。
    // 显式 `sync` 不传这个缝，永不被熔断挡住。
    const result = await runSync(ready.server, ready.token, key, { includeArchived: true, admit: admitRepoAttempt })
    if (result?.skipped === "冷却中") return result // 冷却期内：零请求
    if (result?.aborted != null && result.aborted.fatal !== true) {
      // 仓级拒绝 ⇒ 熔断该仓。`fatal`（网络不可达 / 401）**不**熔断：那是本轮全局状态，下一轮重试是合理的。
      const { fails, nextMs, probeMs } = bumpCooldown(result.repo, result.aborted.reason)
      // 报时须与探活一致：冷却 `600s` / `1800s` 两档期间仍每 5 分钟再试一次，
      // 说成「N 秒内不再重试」在这两档是假话，而那正是「用户改完了也干等」误解的可见来源。
      const probeNote = probeMs < nextMs ? `（其间每 ${Math.round(probeMs / 1000)} 秒探活一次）` : ""
      reportOnce(key, `仓 ${result.repo} 暂不可用（连续第 ${fails} 次），最长 ${Math.round(nextMs / 1000)} 秒后恢复尝试${probeNote}：${result.aborted.reason}`)
      return result
    }
    if (result?.aborted == null) clearCooldown(result.repo) // 这一轮没被整仓级挡住 ⇒ 计数清零
    // 逐行失败也是失败：`runSync` 不抛，把这些行收在 `push.failed` / `pull.failed` 里。
    // 只印抛错会把「团队端 400 非法迁移 / uid 属别仓 / 证据超长」这类静默掉——与「一条也没同步过去
    // 却没人知道」是同一形态，所以走同一条去重出口。
    const failed = (result?.push?.failed ?? 0) + (result?.pull?.failed ?? 0)
    if (failed > 0) {
      const first = [...(result.push?.rows ?? []), ...(result.pull?.rows ?? [])].find((r) => r.action === "failed")
      reportOnce(key, `${failed} 行未能同步${first?.why ? `（如：${first.why}）` : ""}`)
    } else {
      lastLogged.delete(key) // 这一轮全成 ⇒ 下一次失败要重新出声
    }
    return result
  } catch (e) {
    reportOnce(key, String(e?.message ?? e))
    return { error: String(e?.message ?? e) }
  } finally {
    inflight.delete(key)
  }
}

/** 去重的失败出口：同一项目同一句话只印一次，成功后由调用方清键。 */
function reportOnce(key, detail) {
  if (lastLogged.get(key) === detail) return
  lastLogged.set(key, detail)
  console.error(`[team-sync] 自动同步未完成（本机账不受影响，下一轮重试）：${detail}`)
}

/**
 * 写后触发（本机账写函数成功后调）：去抖后跑一轮，**不返回 Promise**——调用方不等它。
 * 未登录 ⇒ 直接返回（零网络、零定时器），本机账独立运行。
 * @param {string} cwd 动作目标路径
 * @param {string} [boundary] 会话锚（缺省 = cwd）
 */
export function notifyLedgerWrite(cwd, boundary = cwd) {
  if (typeof cwd !== "string" || cwd === "") return
  if (!enabled) return // 运行面未开（无端壳在用会话）——零网络，连登录态都不读
  if (teamReady() === null) return
  // 装配时还没登录、之后才登录的会话：第一次写账把定时器补上（否则本会话内永远只有写后触发、没有拉）。
  if (!timers.has(cwd)) startAutoSync(cwd, { boundary })
  const pending = debounces.get(cwd)
  if (pending !== undefined) clearTimeout(pending)
  const handle = setTimeout(() => {
    debounces.delete(cwd)
    void autoSyncOnce(cwd, boundary)
  }, WRITE_DEBOUNCE_MS)
  debounces.set(cwd, unref(handle))
}

/**
 * 会话装配时启动自动同步（幂等）：立刻跑一轮补齐上次会话以来的两侧改动，然后按周期对账。
 * **运行面闸先开、登录判断后判**：装配时未登录也把闸打开（否则本会话内登录后写账也不会触发同步），
 * 只是不装定时器；登录后的第一次写账由 `notifyLedgerWrite` 补装定时器并立刻对账一次。
 * @param {string} cwd 会话项目根
 * @param {{intervalMs?:number, boundary?:string}} [o] `boundary` 缺省 = `cwd`（装配面两者同一枚）
 * @returns {boolean} 是否装上了定时器
 */
export function startAutoSync(cwd, { intervalMs = AUTO_SYNC_INTERVAL_MS, boundary = cwd } = {}) {
  if (typeof cwd !== "string" || cwd === "") return false
  if (timers.has(cwd)) return true // 幂等
  enabled = true // 端壳声明「有人在用这个会话」⇒ 打开写后触发面（与是否已登录无关）
  if (teamReady() === null) return false // 未登录 ⇒ 不装定时器（闸已开，登录后首写补装）
  const handle = setInterval(() => { void autoSyncOnce(cwd, boundary) }, intervalMs)
  timers.set(cwd, unref(handle))
  void autoSyncOnce(cwd, boundary)
  return true
}

/** 测试开闸（生产路径只有 `startAutoSync` 能打开它）。 */
export function _setAutoSyncEnabledForTest(v) {
  enabled = v === true
}

/** 测试冲一次去抖（把「等墙钟」换成「显式触发」：取消计时器并真的跑一轮，调用方 await 它）。 */
export async function _flushDebounceForTest(cwd, boundary = cwd) {
  const pending = debounces.get(cwd)
  if (pending === undefined) return { skipped: "无待冲的去抖" }
  clearTimeout(pending)
  debounces.delete(cwd)
  return autoSyncOnce(cwd, boundary)
}

/** 测试读数：某仓的熔断条目（无 ⇒ null）。 */
export function _cooldownOfForTest(repo) {
  return repoCooldowns.get(repo) ?? null
}

/** 测试摆位：直接把某仓推进冷却期（`until` 用毫秒时间戳）。
 *  `probeAt` 缺省 = `until`，且**钳到不晚于 `until`** —— 与 `bumpCooldown` 的 `min(now + 探活间隔, until)`
 *  同一不变量（`probeAt <= until`）。测试不许造出生产里不存在的态。 */
export function _setCooldownForTest(repo, until, probeAt = until) {
  repoCooldowns.set(repo, { fails: 1, until, probeAt: Math.min(probeAt, until), reason: "test" })
}

/** 测试摆位：把该仓的探活时刻拨到过去（模拟「探活时间到了」），保留其余字段。 */
export function _makeProbeDueForTest(repo) {
  const entry = repoCooldowns.get(repo)
  if (entry !== undefined) entry.probeAt = Math.min(Date.now() - 1, entry.until)
}

/** 测试摆位：让该仓的冷却**到期**但**保留失败计数**（验退避翻档用——不能清表，否则每次都从第 1 档重来）。
 *  `probeAt` 一并钳到不晚于 `until`：保持 `probeAt <= until` 的不变量，否则造出的是生产不可达态。 */
export function _expireCooldownForTest(repo) {
  const entry = repoCooldowns.get(repo)
  if (entry === undefined) return
  entry.until = Date.now() - 1
  entry.probeAt = Math.min(entry.probeAt, entry.until)
}

/** 测试复位（清定时器 / 去抖 / 记录 / 熔断表，并把运行面闸关回默认——不碰 inflight，避免与在飞测试相互干扰）。 */
export function _resetAutoSyncForTest() {
  for (const handle of timers.values()) clearInterval(handle)
  for (const handle of debounces.values()) clearTimeout(handle)
  timers.clear()
  debounces.clear()
  lastLogged.clear()
  repoCooldowns.clear()
  enabled = false
}
