/**
 * doc-graph/gc.mjs — 图谱缓存库的保守清理与可选 VACUUM（P2-8）。
 *
 * 清理判据两条，命中任一条即候选（前提都是 key 不在 `keepKeys`）：
 * ① **闲置**：库档 mtime 超过 `staleAfterMs` 未被用过（图库是纯缓存，删了下次查询自动重建）；
 * ② **超预算**：单库体积超过 `maxDbBytes`，或目录总量超过 `maxTotalBytes`（2026-12-13 图谱评估条四补）。
 *
 * 为什么需要第 ② 条：只有判据 ① 时，缓存层是「只有删除、没有预算」—— 而 ① 的唯一判据（mtime）恰好与
 * 「在用」高度相关，于是**最占地方的库正是最不会被回收的那个**。实测：`~/.thincoder/graphs` 2822 库 ∥
 * 543MB ∥ 最大单库 128.5MB，而年龄分布 30–90 天与 >90 天都是 0 —— 那 543MB 一条都删不掉。
 *
 * 两条判据都**不动 `keepKeys`**：正在用的库绝不删（正确性），它超上界时的出路是压实（`vacuum`），不是删。
 *
 * VACUUM 与删档分开，且只在 `apply: true` 时执行 —— 按 SQLite 官方语义：
 * 「A VACUUM will fail if there is an open transaction on the database connection that is attempting
 * to run the VACUUM... VACUUM (but not VACUUM INTO) is a write operation and so if another database
 * connection is holding a lock that prevents writes, then the VACUUM will fail」，且需要约两倍原库
 * 大小的空闲磁盘（`https://sqlite.org/lang_vacuum.html`）。因此它不适合挂在查询路径上。
 */
import { existsSync, readdirSync, rmSync, statSync } from "node:fs"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"

export const STALE_GRAPH_MS = 30 * 24 * 60 * 60 * 1000
export const PRUNE_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000

/** 单库体积上界（含 WAL）。默认取实测最大库（128.5MB）的两倍余量 —— 默认不删任何东西，
 *  但给了「再大也说得出该删谁」的上界。真到了 256MB，那个库按 mtime 也早该被别的库那次 prune 扫到。 */
export const MAX_GRAPH_BYTES = 256 * 1024 * 1024
/** 图库目录总量上界（含各库的 WAL）。默认 2GB：实测存量 543MB，留约四倍余量 —— 预算命中即回收，
 *  不是「满了才发现」；超预算时按 mtime 从旧到新删非 keep 库，直到回到预算内。 */
export const MAX_TOTAL_BYTES = 2 * 1024 * 1024 * 1024

const WAL_SUFFIXES = ["-wal", "-shm"]
const DB_SUFFIX = ".db"

function sizeOf(path) {
  try { return statSync(path).size } catch { return 0 }
}

function totalSize(dbPath) {
  return sizeOf(dbPath) + WAL_SUFFIXES.reduce((n, s) => n + sizeOf(dbPath + s), 0)
}

/**
 * 清理 / 压实 `~/.thincoder/graphs` 下的图库缓存。
 * @param {object} opts
 * @param {string} opts.dir 图库目录（由调用面传入，测试可用 `_setGraphDirForTest` 的同一目录）
 * @param {string[]} [opts.keepKeys] 永不清理的库 key（当前项目）
 * @param {number} [opts.staleAfterMs] 判旧的空闲阈值，默认 30 天
 * @param {number} [opts.maxDbBytes] 单库体积上界，默认 256MB；0 = 不设这道判据
 * @param {number} [opts.maxTotalBytes] 目录总量上界，默认 2GB；0 = 不设这道判据
 * @param {boolean} [opts.vacuum] 是否对保留库跑 `wal_checkpoint(TRUNCATE)` + `VACUUM`（只在 apply 时执行）
 * @param {boolean} [opts.apply] false = 只报告不落盘（默认）
 * @param {number} [opts.now] 当前时间戳（测试注入）
 */
export function graphGc({
  dir,
  keepKeys = [],
  staleAfterMs = STALE_GRAPH_MS,
  maxDbBytes = MAX_GRAPH_BYTES,
  maxTotalBytes = MAX_TOTAL_BYTES,
  vacuum = false,
  apply = false,
  now = Date.now(),
} = {}) {
  const report = {
    dir: dir ?? null, scanned: 0, stale: [], vacuumed: [], freedBytes: 0, applied: Boolean(apply),
    totalBytes: 0, budgetExceeded: false,
  }
  if (!dir || !existsSync(dir)) return report
  let names = []
  try { names = readdirSync(dir) } catch { return report }
  const dbNames = names.filter((n) => n.endsWith(DB_SUFFIX))
  const keep = new Set(keepKeys.filter(Boolean))

  // 先全量扫一遍（含 keep 库）：总量上界要算进正在用的那个库，否则「总量」是个假的读数。
  const all = []
  for (const name of dbNames) {
    report.scanned++
    const key = name.slice(0, -DB_SUFFIX.length)
    const dbPath = join(dir, name)
    let st
    try { st = statSync(dbPath) } catch { continue }
    const bytes = totalSize(dbPath)
    report.totalBytes += bytes
    all.push({ key, path: dbPath, bytes, ageMs: Math.max(0, now - st.mtimeMs), keep: keep.has(key) })
  }
  report.budgetExceeded = (maxTotalBytes > 0 && report.totalBytes > maxTotalBytes)
    || (maxDbBytes > 0 && all.some((x) => !x.keep && x.bytes > maxDbBytes))

  const byCandidate = new Map()
  for (const x of all) {
    if (x.keep) continue // 正在用的库绝不删（两条判据都不例外）；它超上界时的出路是压实。
    const reasons = []
    if (x.ageMs >= staleAfterMs) reasons.push("stale")
    if (maxDbBytes > 0 && x.bytes > maxDbBytes) reasons.push("oversize")
    if (reasons.length > 0) byCandidate.set(x.key, { key: x.key, path: x.path, ageMs: x.ageMs, bytes: x.bytes, reasons })
  }

  // 总量超预算时补删最旧的几个非 keep 库，直到回到预算内。已从上面候选里选中的按 0 计（不重复扣）。
  if (maxTotalBytes > 0 && report.totalBytes > maxTotalBytes) {
    let budget = report.totalBytes
    const rest = all.filter((x) => !x.keep).sort((a, b) => b.ageMs - a.ageMs)
    for (const x of rest) {
      if (budget <= maxTotalBytes) break
      budget -= x.bytes
      const cur = byCandidate.get(x.key)
      if (cur) {
        if (!cur.reasons.includes("budget")) cur.reasons.push("budget")
      } else {
        byCandidate.set(x.key, { key: x.key, path: x.path, ageMs: x.ageMs, bytes: x.bytes, reasons: ["budget"] })
      }
    }
  }

  report.stale = [...byCandidate.values()].sort((a, b) => b.ageMs - a.ageMs)
  for (const item of report.stale) report.freedBytes += item.bytes

  if (apply) {
    for (const item of report.stale) {
      let removedBytes = 0
      for (const suffix of ["", ...WAL_SUFFIXES]) {
        const target = item.path + suffix
        const bytes = sizeOf(target)
        try {
          rmSync(target, { force: true })
          removedBytes += bytes
        } catch { /* 单档失败不掩整批；freedBytes 只记真删掉的字节 */ }
      }
      item.freedBytes = removedBytes
    }
    report.freedBytes = report.stale.reduce((n, i) => n + (i.freedBytes ?? 0), 0)
  }

  if (vacuum && apply) {
    for (const name of dbNames) {
      const key = name.slice(0, -DB_SUFFIX.length)
      // `keepKeys` 只约束「不删」，不约束「不压实」—— 当前项目库恰恰是最该压实的那个。
      // 已被选进删除集的库不必再压实（它下一瞬就没了）。
      if (report.stale.some((s) => s.key === key)) continue
      const dbPath = join(dir, name)
      const beforeBytes = totalSize(dbPath)
      let db = null
      try {
        db = new DatabaseSync(dbPath)
        if (db.isTransaction) {
          report.vacuumed.push({ key, path: dbPath, beforeBytes, afterBytes: beforeBytes, skipped: "open-transaction" })
          continue
        }
        db.exec("PRAGMA wal_checkpoint(TRUNCATE)")
        db.exec("VACUUM")
        report.vacuumed.push({ key, path: dbPath, beforeBytes, afterBytes: totalSize(dbPath) })
      } catch (err) {
        report.vacuumed.push({ key, path: dbPath, beforeBytes, afterBytes: beforeBytes, error: String(err?.message ?? err) })
      } finally {
        try { db?.close() } catch { /* ignore */ }
      }
    }
  }

  return report
}
