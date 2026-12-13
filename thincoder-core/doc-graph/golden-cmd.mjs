/**
 * doc-graph/golden-cmd.mjs — `thincoder graph golden` 的命令面（图谱回归面的常驻入口）。
 *
 * 为什么需要它：`golden-set.mjs` 那 10 条判据此前**零调用方** —— 既没有命令面，也没有任何测试 import 它，
 * 于是它头注自称的「回归面」只是一句注释。它里面最值钱的两条（`missing` 边不得指向盘上真实存在的档 ∥
 * `anchor-missing` 必须指向盘上真存在的档）恰好是当时零覆盖的两条不变量：判据写对了，但没人跑。
 * 本档只做壳：判据与执行全在 `golden-set.mjs`，这里只负责判根、排版与退出码（先例 = `rebuild-cmd.mjs` ∥ `gc-cmd.mjs`）。
 *
 * 退出码：0 = 全过；1 = 有判据失败 ∥ 判根失败 ∥ 参数错。**失败必须非零** —— 否则「跑过了」与「跑绿了」
 * 在 CI 里长得一模一样，这条回归面就仍然只是装饰。
 *
 * 判根与 `graph rebuild` 同口径：`--root` 缺省时按 cwd 上溯，判不出项目根就不猜 —— 在错的仓上跑回归
 * 只会得到一串与被测对象无关的红灯。
 */
import { resolve } from "node:path"

import { rootReasonText } from "./roots.mjs"

const USAGE = "Usage: thincoder graph golden [--root <dir>]"

/**
 * 跑整套 golden set 并逐条排版。
 * @param {string[]} args `graph golden` 之后的参数
 * @returns {Promise<number>} 进程退出码（0 全过 ∥ 1 有失败 / 参数错 / 判根失败）
 */
export async function runGraphGolden(args = []) {
  const argv = Array.isArray(args) ? args.slice() : []
  let root = null

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--root") {
      const d = argv[++i]
      if (!d) {
        console.error(`[graph golden] --root 需要一个路径\n${USAGE}`)
        return 1
      }
      root = resolve(d)
      continue
    }
    console.error(`[graph golden] 未知参数 ${JSON.stringify(a)}\n${USAGE}`)
    return 1
  }

  let target = root
  if (!target) {
    try {
      const mod = await import("../doc-graph.mjs")
      const r = mod.resolveQueryRoot(process.cwd())
      if (!r.ok) {
        console.error(`[graph golden] 判不出项目根（${rootReasonText(r)}）—— 传 --root <dir> 指名\n${USAGE}`)
        return 1
      }
      target = r.root
    } catch (err) {
      console.error(`[graph golden] 判根失败：${String(err?.message ?? err)}\n${USAGE}`)
      return 1
    }
  }

  const { runGoldenSet } = await import("./golden-set.mjs")
  const out = await runGoldenSet(target)

  console.log(`[graph golden] ${target} · 判据 ${out.total} 条 · 通过 ${out.passed} · 失败 ${out.failed}`)
  for (const r of out.results) console.log(`  ${r.pass ? "✓" : "✗"} ${r.id} — ${r.detail}`)

  if (out.failed > 0) {
    console.error(`[graph golden] ${out.failed} 条判据未通过 —— 图谱关系或不变量已被改动；改前先读上面每一条`)
    return 1
  }
  console.log("[graph golden] 全部判据通过")
  return 0
}