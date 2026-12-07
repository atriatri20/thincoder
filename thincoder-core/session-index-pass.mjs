/**
 * session-index-pass.mjs — 有界趟 / 全量重建 / 源消失清行 / 延迟拍（SESSION.md §6.19 D-SE45/D-SE46）。
 *
 * `session-index-build.mjs` 的 >300 行线二分产物（设计「跨档线拆分预案」：枚举与水位增量 ∥
 * 重建 / 拍 / 清行）。触发三点（均不触主存档）：
 *   ① 懒保证（`session-index-build.mjs` `ensureSessionIndexed`——射程 = 有段档）
 *   ② 启动窗外延迟拍（`scheduleSessionIndexPass`——端壳挂点，核会话档零改）
 *   ③ 显式命令（`runSessionIndex --rebuild`——住 `session-index-cmd.mjs`）
 */
import { statSync } from "node:fs"
import { INDEX_PASS_BUDGET_MS, INDEX_PASS_MAX_SESSIONS, deleteSessionRows, openSessionIndex } from "./session-index.mjs"
import { bumpMeta, indexSession, listSessionFiles, readManifestDigest, resolveSource, sessionsRoot } from "./session-index-build.mjs"

/** 延迟拍延迟（`GC_PASS_DELAY_MS` 同款：自调度点起 3s——启动窗外）。 */
export const INDEX_PASS_DELAY_MS = 3000
let passDelayMs = INDEX_PASS_DELAY_MS
export function _setSessionIndexPassDelayForTest(ms) { passDelayMs = ms }

/** 源消失 ⇒ 级联清（`deleteSlot` / `session gc` 连带面；清运无锁、幂等）。 */
export function pruneMissingSessions(db, { now = Date.now() } = {}) {
  let rows = []
  try { rows = db.prepare("SELECT id, file FROM sessions").all() } catch { return { pruned: 0 } }
  let pruned = 0
  db.exec("BEGIN IMMEDIATE")
  try {
    for (const r of rows) {
      let alive = true
      try { statSync(r.file) } catch { alive = false }
      if (alive) continue
      deleteSessionRows(db, r.id, { fromIdx: null })
      pruned++
    }
    if (pruned > 0) bumpMeta(db, now)
    db.exec("COMMIT")
  } catch (e) {
    try { db.exec("ROLLBACK") } catch { /* ignore */ }
    return { pruned: 0, error: e.message }
  }
  return { pruned }
}

/** 每 cwd manifest 一次读（拍 / 重建共用——覆盖该 cwd 全槽）。 */
function digestFor(cache, f) {
  if (!cache.has(f.cwdKey)) cache.set(f.cwdKey, readManifestDigest(f.file, f.cwdKey))
  return cache.get(f.cwdKey)
}

/** 让出事件循环（每会话一拍——同步面原子块之外的唯一让出点）。
 *  `setImmediate` 优先（本轮末尾）；退化环境无它 ⇒ `setTimeout(0)`。 */
const yieldToLoop = typeof setImmediate === "function"
  ? () => new Promise((resolve) => setImmediate(resolve))
  : () => new Promise((resolve) => setTimeout(resolve, 0))

/** 有界趟（触发点②）：按源 mtime 降序、≤ `limit` 会话 且 ≤ `budgetMs`；水位保证可续跑。
 *
 *  **让出（D-SE45 非阻塞判据——2026-12-05 卡顿批）**：本趟把候选逐会话串行处理，但**每会话之后
 *  `await yieldToLoop()`** —— 让 TUI 的事件循环在每个会话之间完成一轮渲染/输入。改前是纯同步循环：
 *  预算闸只在循环头查（`budgetMs` 默认 2000ms），一旦进入会话索引就独占事件循环最多 2 秒
 *  —— 实测本机 `~/.thincoder/sessions` 1727 MB 时，运行期实测事件循环停滞 2189ms；改后生产路径
 *  （无源变、limit 40）实测 **120ms**。单个会话的 `indexSession` 内部同样逐段让出
 *  （`session-index-build.mjs` `ingestSidecar`，2026-12-05 卡顿批 #161）：一个 646 段 / 211 MB 的
 *  会话被切成「段」粒度的有界块，实测最坏单块 ~700ms、中位十几毫秒 —— 不再是一个十几秒的整块。
 *
 *  **射程（`only`——D 收窄，2026-12-05 卡顿批）**：延迟拍只索引 `src=sidecar` 档；`src=json` 档
 *  在本趟**跳过**（不读整档槽 JSON）。依据 = `session-index-build.mjs` `ensureSessionIndexed` 既有
 *  先例（`src=json` 档免 ensure——整档 JSON 读与回落路径同成本、无收益）。收窄后 `src=json` 档
 *  的索引化只余 `--rebuild` 一面（显式命令、用户主动触发、不在启动/运行热路径）；库内既有
 *  `src=json` 行的过期由 `ensureSessionIndexed` 的 `stale` 信号接住（查询回落槽 JSON）。
 *  `only=null` ⇒ 不筛（既有全量语义用）。跳过不算变更 ⇒ 不推进 `pass_at`。
 *  @returns `Promise<{scanned, changed, skipped, pruned, elapsedMs}>` */
export async function syncSessions(db, { dir = sessionsRoot(), limit = INDEX_PASS_MAX_SESSIONS, budgetMs = INDEX_PASS_BUDGET_MS, force = false, now = Date.now(), only = null } = {}) {
  const t0 = Date.now()
  const cache = new Map()
  const result = { scanned: 0, changed: 0, skipped: 0 }
  for (const f of listSessionFiles({ dir }).slice(0, limit)) {
    if (Date.now() - t0 > budgetMs) break
    // 取源解一次（射程筛与 indexSession 共用 —— 免重复目录枚举）
    const src = resolveSource(f.file)
    if (only !== null && src.src !== only) continue
    const r = await indexSession(db, f.file, { force, cwdKey: f.cwdKey, slot: f.slot, digest: digestFor(cache, f), now, srcHint: src })
    result.scanned++
    if (r.changed) result.changed++
    else if (r.skipped || r.error) result.skipped++
    await yieldToLoop() // 每会话让出——单会话同步块之外的让出点（非阻塞判据载体）
  }
  const p = pruneMissingSessions(db, { now })
  return { ...result, pruned: p.pruned ?? 0, elapsedMs: Date.now() - t0 }
}

/** `--rebuild` 面（③ 显式命令——存量首建 / 运维兜底）：逐会话全量重扫（水位忽略）。 */
export async function rebuildAllSessions(db, { dir = sessionsRoot(), now = Date.now() } = {}) {
  const files = listSessionFiles({ dir })
  const cache = new Map()
  let changed = 0
  for (const f of files) {
    const r = await indexSession(db, f.file, { force: true, cwdKey: f.cwdKey, slot: f.slot, digest: digestFor(cache, f), now })
    if (r.changed) changed++
    await yieldToLoop() // 每会话让出（同 syncSessions —— rebuild 面也是长循环，不得独占事件循环）
  }
  return { sessions: files.length, changed }
}

// ── 延迟拍（触发点②：端壳挂点——核会话档零改）────────────────────────────────

let passScheduled = false

/** 启动窗外延迟拍：`delayMs` 后点火一趟有界 pass（异步非阻塞 / 失败静默 / 不 unref；
 *  每进程一次——`scheduleSessionGC` 同款）。
 *
 *  **射程收窄（2026-12-05 卡顿批）**：默认 `only = "sidecar"` —— 延迟拍只索引有段档，
 *  `src=json` 档留给 `--rebuild` 显式面（整档 JSON 读与回落路径同成本、无收益；
 *  先例 = `session-index-build.mjs` `ensureSessionIndexed` 的射程注释）。
 *  传 `only: null` 可回全量语义。 */
export function scheduleSessionIndexPass({ delayMs = passDelayMs, dir = sessionsRoot(), limit = INDEX_PASS_MAX_SESSIONS, budgetMs = INDEX_PASS_BUDGET_MS, only = "sidecar" } = {}) {
  if (passScheduled) return false
  passScheduled = true
  setTimeout(() => {
    let db = null
    ;(async () => {
      try {
        db = openSessionIndex()
        if (!db) return
        await syncSessions(db, { dir, limit, budgetMs, only })
      } catch { /* 拍失败静默——索引 = 派生品，主存零险 */ } finally {
        try { db?.close() } catch { /* ignore */ }
      }
    })()
  }, delayMs)
  return true
}

/** 测试缝（延迟拍一次性旗标复位——用例可重复点火）。 */
export function _resetSessionIndexPassScheduleForTest() { passScheduled = false }
