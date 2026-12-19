/**
 * doc-graph/gc-cmd.mjs — `thincoder graph gc` 的命令面（P2-8 的显式入口，2026-11-29 挂账收尾）。
 *
 * 为什么需要它：`graphGc` 原本只在 `syncGraph` 里按 7 天节流自动跑一次，且 **`vacuum: false`**
 * ——自动路径只删陈旧库，从不压实。于是「删掉旧库」有入口，「把正在用的库压回去」没有入口，
 * 用户唯一的办法是改代码。本档只做壳：判据与落盘全在 `gc.mjs`（`graphGc`），不另写一份清理逻辑。
 *
 * 两档语义照既有先例（`session gc` / `ledger migrate`）：
 *  - 缺省 = 只报告（`apply:false`），一行都不删；
 *  - `--confirm` 才落盘，`--vacuum` 只在 `--confirm` 下执行（SQLite 的 VACUUM 是写操作，
 *    且需要约两倍库大小的空闲磁盘，`https://sqlite.org/lang_vacuum.html`）。
 */
import { resolve } from "node:path"
import { graphGc, MAX_GRAPH_BYTES, MAX_TOTAL_BYTES, STALE_GRAPH_MS } from "./gc.mjs"
import { graphDirPath, graphKey } from "./store.mjs"

const USAGE = "Usage: thincoder graph gc [--dry-run | --confirm] [--vacuum] [--stale-days <N>] [--max-db-mb <N>] [--max-total-mb <N>] [--keep <key>] [--dir <path>]"

const days = (ms) => `${(ms / 86400000).toFixed(1)}d`
const mb = (bytes) => `${(bytes / 1048576).toFixed(1)}MB`

/**
 * 跑一次清理。
 * @param {string[]} args `graph gc` 之后的参数
 * @returns {Promise<number>} 进程退出码（0 成 ∥ 1 参数错）
 */
export async function runGraphGc(args = []) {
  const argv = Array.isArray(args) ? args.slice() : []
  let apply = false
  let vacuum = false
  let staleAfterMs = STALE_GRAPH_MS
  let maxDbBytes = MAX_GRAPH_BYTES
  let maxTotalBytes = MAX_TOTAL_BYTES
  let dir = null
  const keepKeys = []

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--confirm") { apply = true; continue }
    if (a === "--dry-run") { apply = false; continue }
    if (a === "--vacuum") { vacuum = true; continue }
    if (a === "--stale-days") {
      const n = Number(argv[++i])
      if (!Number.isFinite(n) || n < 0) {
        console.error(`[graph gc] --stale-days 需要一个非负数字，收到 ${JSON.stringify(argv[i] ?? null)}\n${USAGE}`)
        return 1
      }
      staleAfterMs = n * 86400000
      continue
    }
    if (a === "--max-db-mb" || a === "--max-total-mb") {
      const n = Number(argv[++i])
      // 0 = 显式关掉这道判据（负数不是合法表达，它只会让「上界」变成一句错话）。
      if (!Number.isFinite(n) || n < 0) {
        console.error(`[graph gc] ${a} 需要一个非负数字（MB；0 = 不设这道判据），收到 ${JSON.stringify(argv[i] ?? null)}\n${USAGE}`)
        return 1
      }
      const bytes = n * 1024 * 1024
      if (a === "--max-db-mb") maxDbBytes = bytes
      else maxTotalBytes = bytes
      continue
    }
    if (a === "--keep") {
      const k = argv[++i]
      if (!k) {
        console.error(`[graph gc] --keep 需要一个库 key\n${USAGE}`)
        return 1
      }
      keepKeys.push(k)
      continue
    }
    if (a === "--dir") {
      const d = argv[++i]
      if (!d) {
        console.error(`[graph gc] --dir 需要一个路径\n${USAGE}`)
        return 1
      }
      dir = resolve(d)
      continue
    }
    console.error(`[graph gc] 未知参数 ${JSON.stringify(a)}\n${USAGE}`)
    return 1
  }

  // 当前项目库永不删：key 从项目根算（cwd 可能是子目录，子目录的 key 不是这份库的 key）。
  if (keepKeys.length === 0) {
    try {
      const mod = await import("../doc-graph.mjs")
      const r = mod.resolveQueryRoot(process.cwd())
      keepKeys.push(graphKey(r.ok ? r.root : process.cwd()))
    } catch {
      // 判根失败就不保任何库 —— 但那意味着可能删掉正在用的库，故降级为只报告。
      console.error("[graph gc] 判不出当前项目根，无法保证不删正在用的库 —— 本次只报告不落盘（传 --keep <key> 后可 --confirm）")
      apply = false
    }
  }

  const report = graphGc({
    dir: dir ?? graphDirPath(), keepKeys, staleAfterMs, maxDbBytes, maxTotalBytes, vacuum, apply,
  })

  console.log(`[graph gc] 目录 ${report.dir ?? "（无）"} · 扫描 ${report.scanned} 个库 · 共 ${mb(report.totalBytes)} · 判旧阈值 ${days(staleAfterMs)} · 保留 ${keepKeys.join(", ") || "（无）"}`)
  console.log(`[graph gc] 容量上界：单库 ${maxDbBytes > 0 ? mb(maxDbBytes) : "（不设）"} · 总量 ${maxTotalBytes > 0 ? mb(maxTotalBytes) : "（不设）"}${report.budgetExceeded ? " · 已超预算" : ""}`)
  if (report.stale.length === 0) {
    console.log("[graph gc] 没有命中清理判据的库")
    if (report.totalBytes > 0 && maxTotalBytes > 0 && !report.budgetExceeded) {
      // 存量在预算内但已经不小 —— 把下一步说清楚，不让「没东西可删」读成「没东西可做」。
      console.log(`[graph gc] 存量 ${mb(report.totalBytes)} 在预算内；要现在收就传更低的 --max-total-mb（先不带 --confirm 看报告），或加 --vacuum 压实正在用的库`)
    }
  } else {
    for (const s of report.stale) console.log(`  - ${s.key} · 闲置 ${days(s.ageMs)} · ${mb(s.bytes)} · 命中 ${s.reasons.join("+")}${report.applied ? " · 已删" : "（待删）"}`)
    console.log(`[graph gc] ${report.applied ? "已释放" : "可释放"} ${mb(report.freedBytes)}`)
  }
  if (report.vacuumed.length > 0) {
    for (const v of report.vacuumed) {
      if (v.error) console.log(`  ! ${v.key} 压实失败：${v.error}`)
      else if (v.skipped) console.log(`  - ${v.key} 跳过压实：${v.skipped}`)
      else console.log(`  - ${v.key} 压实 ${mb(v.beforeBytes)} → ${mb(v.afterBytes)}`)
    }
  } else if (vacuum && !apply) {
    console.log("[graph gc] --vacuum 只在 --confirm 下执行（VACUUM 是写操作，需约两倍库大小的空闲磁盘）")
  }
  if (!apply) console.log("[graph gc] 只报告：加 --confirm 才落盘")
  return 0
}
