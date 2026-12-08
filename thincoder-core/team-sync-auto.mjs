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
 * 四道纪律：
 *  - **未登录零网络**：`teamStatus().loggedIn` 是唯一门；未登录 ⇒ 写后触发与定时器都直接 return，
 *    一次 fetch 都不发（本机台账照常独立运行）。
 *  - **失败不阻塞、不静默**：网络 / 认证失败只记录在本档的读数面（`lastSyncState`），账写照常；
 *    下一轮 / 下一次写自动重试（幂等，重跑无副作用）。
 *  - **同项目单飞**：同一 `cwd` 同时只跑一轮（`inflight`），避免定时器与写后触发撞车。
 *  - **零常驻无上限增长**：定时器按 `cwd` 登记（一个项目一个），重复 `startAutoSync` 幂等。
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
/** cwd → 最近一轮读数（诊断用；不入库、不下发模型面）。 */
const lastState = new Map()
/** cwd → 上一次印到 stderr 的错误文本（同一错误不重复刷屏）。 */
const lastLogged = new Map()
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

/**
 * 跑一轮双向同步（未登录 ⇒ `{ skipped: "未登录" }`，零网络；已在跑 ⇒ `{ skipped: "在飞" }`）。
 * 永不抛：失败收敛成 `{ error }` 记入 `lastState`（调用方是本机账写路径，不能被同步拖垮）。
 * `cwd` 是**动作目标路径**（可能只是项目内的某个子目录），`boundary` 是会话锚——先按同一判据
 * （`resolveLedgerRoot`）折成项目根再同步：同步的记账单位是项目根，不是写动作碰巧落在的那个目录。
 * @param {string} cwd 动作目标路径
 * @param {string} [boundary] 会话锚（缺省 = cwd）
 */
export async function autoSyncOnce(cwd, boundary = cwd) {
  if (typeof cwd !== "string" || cwd === "") return { skipped: "无会话项目根" }
  const ready = teamReady()
  if (ready === null) {
    lastState.set(cwd, { at: Date.now(), skipped: "未登录" })
    return { skipped: "未登录" }
  }
  if (inflight.has(cwd)) return { skipped: "在飞" }
  inflight.add(cwd)
  try {
    const { resolveLedgerRoot } = await import("./ledger-db.mjs")
    const derived = resolveLedgerRoot(cwd, boundary)
    if (!derived) return { skipped: "无项目根" }
    const { runSync } = await import("./team-ledger.mjs")
    // 自动面推**六态全量**（`includeArchived: true`）：团队账是本机账的镜像，归档行也是账的一部分。
    // 只推未决四态会让「账上全是归档行」的项目静默同步 0 条——那正是「一条也没同步过去」的成因。
    // 成本可控：冲突按 updated_at 判，首轮之后团队侧恒不旧于本机 ⇒ 后续周期只发列表请求。
    const result = await runSync(ready.server, ready.token, derived.root, { includeArchived: true })
    lastState.set(cwd, { at: Date.now(), result })
    return result
  } catch (e) {
    const error = String(e?.message ?? e)
    lastState.set(cwd, { at: Date.now(), error })
    // 失败要有出口：只在「这条错误与上次不同」时印一行（60s 周期的网络故障不会刷屏），
    // 走 stderr——与 CLI 既有的 `[mcp]` 告警同一种可见性。静默失败正是「一条也没同步过去却没人知道」的成因。
    if (lastLogged.get(cwd) !== error) {
      lastLogged.set(cwd, error)
      console.error(`[team-sync] 自动同步失败（本机账不受影响，下一轮重试）：${error}`)
    }
    return { error }
  } finally {
    inflight.delete(cwd)
  }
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
 * 未登录 ⇒ 不装定时器（登录后由下一次会话或显式 `sync` 接手）。
 * @param {string} cwd 会话项目根
 * @param {{intervalMs?:number, boundary?:string}} [o] `boundary` 缺省 = `cwd`（装配面两者同一枚）
 * @returns {boolean} 是否装上了定时器
 */
export function startAutoSync(cwd, { intervalMs = AUTO_SYNC_INTERVAL_MS, boundary = cwd } = {}) {
  if (typeof cwd !== "string" || cwd === "") return false
  if (timers.has(cwd)) return true // 幂等
  if (teamReady() === null) return false
  enabled = true // 端壳声明「有人在用这个会话」⇒ 打开写后触发面
  const handle = setInterval(() => { void autoSyncOnce(cwd, boundary) }, intervalMs)
  timers.set(cwd, unref(handle))
  void autoSyncOnce(cwd, boundary)
  return true
}

/** 停掉某项目的自动同步（退出登录 / 关闭项目时用；幂等）。 */
export function stopAutoSync(cwd) {
  const handle = timers.get(cwd)
  if (handle !== undefined) { clearInterval(handle); timers.delete(cwd) }
  const pending = debounces.get(cwd)
  if (pending !== undefined) { clearTimeout(pending); debounces.delete(cwd) }
}

/** 最近一轮读数（诊断——`team_ledger` 的 `sync` 回执之外不消费；测试用它断言触发是否真的落地）。 */
export function lastSyncState(cwd) {
  return lastState.get(cwd) ?? null
}

/** 测试开闸（生产路径只有 `startAutoSync` 能打开它）。 */
export function _setAutoSyncEnabledForTest(v) {
  enabled = v === true
}

/** 测试复位（清定时器 / 去抖 / 读数——不碰 inflight，避免与在飞测试相互干扰）。 */
export function _resetAutoSyncForTest() {
  for (const handle of timers.values()) clearInterval(handle)
  for (const handle of debounces.values()) clearTimeout(handle)
  timers.clear()
  debounces.clear()
  lastState.clear()
  lastLogged.clear()
  enabled = false
}
