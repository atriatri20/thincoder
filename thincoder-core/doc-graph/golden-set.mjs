/**
 * doc-graph/golden-set.mjs — 知识图谱的 golden set 回归面（P2-10）。
 *
 * 判据只问**行为**，不问规模：每条要么断言「某个已知关系出现在输出里」，要么断言一条不变量。
 * 绝不锁总数、锁行号、锁原文 —— 仓库长大、文档增删都是正常的，锁规模会把正常变化变成红灯。
 *
 * 常驻可跑出口 = `thincoder graph golden`（命令面住 `golden-cmd.mjs`，2026-12-13 接上）。
 * 此前这批判据**零调用方** —— 既没命令面也没任何测试 import 它，于是本档自称的「回归面」只是一句注释：
 * 它里面最值钱的两条（`missing` 不指向盘上真实档 ∥ `anchor-missing` 必指向盘上真实档）恰好是当时零覆盖的
 * 两条不变量，判据写对了但没人跑。现在它是发布门可直接调的一条命令，失败退出码非零。
 *
 * 三类判据共存：关系面（refs ∥ impact ∥ context ∥ overview ∥ ambiguous 拒绝展开）∥ 不变量面（两条断链方向）
 * ∥ 解析器面（Python ∥ C# ∥ SQL 三支的既定口径）。解析器那三条住这里而不是住批次单测，是因为「十种语言」
 * 是需求档 F2 ∥ 验收 1 的**长期宣称**，而单测按 TESTING §1.2 用毕即删 —— 守卫必须与宣称同寿。
 */
import { existsSync } from "node:fs"
import { resolve } from "node:path"

/**
 * @typedef {{id: string, kind: "refs"|"impact"|"context"|"context-ambiguous"|"overview"|"invariant"|"invariant-anchor"|"parser",
 *   query?: string, contains?: string[], readingPackIncludes?: string[], candidateIncludes?: string[],
 *   lang?: string, source?: string, assert?: (out: any) => string | null,
 *   expect?: string}} GoldenQuery
 */

/** @type {GoldenQuery[]} */
export const GOLDEN_QUERIES = [
  {
    id: "code-cite-reaches-design-doc",
    kind: "refs",
    query: "thincoder-core/doc-graph.mjs",
    contains: ["--code-cites-->"],
    expect: "代码头注引的设计档要落成 code-cites 边（P0-2 的可观测面；批 #238 扩到十支语言的注释语法）",
  },
  {
    id: "design-doc-covers-source",
    kind: "refs",
    query: "docs/core/design/REPO-GRAPH.md",
    contains: ["--doc-covers-->"],
    expect: "设计档里写出的源码路径要落成 doc-covers 边",
  },
  {
    id: "context-pairs-requirements-with-design",
    kind: "context",
    // 查询必须是**唯一命中**的路径，不能是裸文件名：本仓恰有两份 `REPO-GRAPH.md`
    // （`docs/core/design/` ∥ `docs/core/requirements/`），裸名走 2 级后缀解析 ⇒ 多候选 ⇒ 按
    // 「多候选拒绝自动展开」的既定契约返回候选清单、不产出必读包（实测）。那条契约是对的，
    // 所以这里传精确路径 —— 它锁的是「配上需求档」这个行为，不是「裸名会怎样」。
    // 裸名的正确行为另有一条判据守着（见 `ambiguous-refuses-auto-expand`）。
    query: "docs/core/design/REPO-GRAPH.md",
    readingPackIncludes: ["docs/core/requirements/REPO-GRAPH.md"],
    expect: "同主题的需求档要自动配进必读包",
  },
  {
    id: "ambiguous-refuses-auto-expand",
    kind: "context-ambiguous",
    // 六动作里最核心的取舍此前零夹具守着（2026-12-13 图谱评估条二）：自动挑错候选会产出
    // 「看似完整、实际查错对象」的影响面/必读包，比多一轮精确重查贵得多。
    // 判据 = 多候选时给出候选清单并**明确说没替你展开**，而不是把第 1 个候选当答案交付。
    query: "REPO-GRAPH.md",
    candidateIncludes: ["docs/core/design/REPO-GRAPH.md", "docs/core/requirements/REPO-GRAPH.md"],
    expect: "多候选时拒绝自动展开：列出候选并给重查示例，不产出单一结果的必读包",
  },
  {
    id: "context-pack-has-target",
    kind: "context",
    query: "thincoder-core/doc-graph/store.mjs",
    readingPackIncludes: ["thincoder-core/doc-graph/store.mjs"],
    expect: "必读包必须含目标档本身（否则模型会漏读正在改的档）",
  },
  {
    id: "context-pack-includes-project-standards",
    kind: "context",
    // 标准层的档讲通用方法论、不点名具体源码，靠 `doc-covers` 边永远带不出它们（2026-12-04 实测缺失）。
    // 锁的是行为：任一源码档的必读包里要出现标准层档，而不是某个具体的 standards 文件名（仓长大、标准档增删都正常）。
    query: "thincoder-core/doc-graph/context-pack.mjs",
    readingPackIncludes: ["docs/core/standards/METHODOLOGY.md"],
    expect: "项目标准层（docRoot.standards）必须进必读包 —— 不能只靠 doc-covers 边（那会整层漏掉）",
  },
  {
    id: "impact-lists-authoritative-doc",
    kind: "impact",
    query: "thincoder-core/doc-graph/store.mjs",
    contains: ["受影响权威文档"],
    expect: "impact 必须给出「改这个档要同轮核对哪些文档」这一段",
  },
  {
    id: "overview-lists-hubs",
    kind: "overview",
    contains: ["Top Hub"],
    expect: "overview 必须给出被导入最多的枢纽源码",
  },
  {
    id: "symbol-level-import-edge",
    kind: "refs",
    query: "thincoder-core/doc-graph.mjs",
    // 锁的是「具名导入的边要带出符号」这一行为，不是某个符号名：被导入的符号换名 / 换档时，把这里换成
    // 一个仍然被具名导入的符号即可（`store.mjs` 拆分后改指 `graphDbPath`，`doc-graph.mjs` 拆分后改指 `fmtItem`）。
    contains: ["--imports-->", "[fmtItem]"],
    expect: "具名导入的边要带出符号（P0-1 符号级边的可观测面）",
  },
  {
    id: "no-missing-edge-pointing-at-existing-file",
    kind: "invariant",
    expect: "missing 边不得指向盘上真实存在的档（那是「被排除出图」，不是断链 —— P1-4）",
  },
  {
    id: "anchor-missing-implies-existing-target",
    kind: "invariant-anchor",
    expect: "anchor-missing（节级断链）边必须指向盘上真存在的档 —— 目标档自己不在盘上是 missing，不是节级断链（批 #236）",
  },

  // ---- 解析器面（2026-12-13 图谱评估条五）--------------------------------------
  // 为什么这三条住回归面而不是住批次单测：本仓单测用毕即删（TESTING §1.2），而「十种语言」是需求档
  // F2 ∥ 验收 1 的**长期宣称** —— 守卫必须与宣称同寿，所以它落在产品面这里，不住批次目录。
  // 断言锁的是**行为**（给什么输入得什么输出），不锁行数、不锁文本、不锁仓内现状。
  {
    id: "parser-python",
    kind: "parser",
    lang: "py",
    source: [
      "import os",
      "from .foo import bar, baz as qux",
      "",
      "def helper_one():",
      "    return 1",
      "",
      "class Widget:",
      "    pass",
      "",
      "def _hidden():",
      "    pass",
    ].join("\n"),
    assert: (out) => {
      const from = out.imports.find((i) => i.raw === ".foo")
      if (!from) return "相对导入 `.foo` 未抽出"
      if (from.symbols.join(",") !== "bar,baz") return `as 别名未归一：${from.symbols.join(",")}`
      if (!out.imports.some((i) => i.raw === "os")) return "裸 import 未抽出"
      for (const want of ["helper_one", "Widget"]) {
        if (!out.exports.includes(want)) return `顶层定义未入导出表：${want}`
      }
      if (out.exports.includes("_hidden")) return "下划线前缀不该入导出表"
      return null
    },
    expect: "Python：`from` ∥ 裸 `import` ∥ 顶层 `def`/`class` 入图，`as` 别名与下划线前缀按既定口径处理",
  },
  {
    id: "parser-csharp",
    kind: "parser",
    lang: "cs",
    source: [
      "using System.IO;",
      "using Microsoft.Extensions.Logging;",
      "using MyLib.Core;",
      "",
      "namespace Foo.Bar",
      "{",
      "    public class Widget { }",
      "    internal record Point(int X, int Y);",
      "    public enum Color { Red }",
      "}",
    ].join("\n"),
    assert: (out) => {
      if (out.namespace !== "Foo.Bar") return `namespace 未取到：${JSON.stringify(out.namespace)}`
      if (!out.imports.some((i) => i.raw === "MyLib.Core")) return "非系统 using 未抽出"
      for (const bad of ["System", "Microsoft"]) {
        if (out.imports.some((i) => String(i.raw).startsWith(bad))) return `${bad}.* 是系统前缀，不该入图`
      }
      // record ∥ enum 与 class 同列导出表（只收公开类型的保守口径），漏一支就是三种声明三种行为。
      for (const want of ["Widget", "Point", "Color"]) {
        if (!out.exports.includes(want)) return `类型声明未入导出表：${want}`
      }
      return null
    },
    expect: "C#：`namespace` ∥ `using`（系统前缀排除）∥ class/record/enum 三类声明均入导出表",
  },
  {
    id: "parser-sql",
    kind: "parser",
    lang: "sql",
    source: [
      "CREATE TABLE `db_a`.`t_x` (id INT);",
      "CREATE PROCEDURE `db_a`.`p_run`() BEGIN CALL helper_proc(); SELECT * FROM t_x; END;",
      "CREATE VIEW `db_a`.`v_x` AS SELECT 1;",
    ].join("\n"),
    assert: (out) => {
      if (out.namespace !== "db_a") return `schema 未成为 namespace：${JSON.stringify(out.namespace)}`
      for (const want of ["p_run", "v_x"]) {
        if (!out.exports.includes(want)) return `可执行对象/视图未入导出表：${want}`
      }
      if (!out.tables.includes("t_x")) return "CREATE TABLE 的名字未记入声明面（tables）"
      const call = out.imports.find((i) => i.raw === "helper_proc")
      if (!call) return "过程体里的 `CALL` 未抽成引用"
      if (call.detail !== "call") return `裸名 CALL 的命名空间位丢失：${JSON.stringify(call.detail)}`
      const tbl = out.imports.find((i) => i.raw === "t_x")
      if (!tbl) return "`FROM` 的表引用未抽成"
      if (tbl.detail !== "table") return `裸名表引用未带 table 位（两个命名空间靠它区分）：${JSON.stringify(tbl.detail)}`
      return null
    },
    expect: "SQL：schema→namespace ∥ 可执行对象与表分属两个命名空间 ∥ 裸名引用带 call/table 位",
  },
]

/**
 * 跑整套 golden set。
 * @returns {Promise<{total: number, passed: number, failed: number, results: Array<{id: string, pass: boolean, detail: string}>}>}
 */
export async function runGoldenSet(root) {
  const absRoot = resolve(String(root ?? "."))
  const mod = await import("../doc-graph.mjs")
  const results = []

  for (const item of GOLDEN_QUERIES) {
    let pass = false
    let detail = ""
    try {
      if (item.kind === "refs" || item.kind === "impact") {
        const text = item.kind === "refs"
          ? await mod.queryRefs(absRoot, item.query)
          : await mod.queryImpact(absRoot, item.query)
        const missing = (item.contains ?? []).filter((s) => !text.includes(s))
        pass = missing.length === 0
        detail = pass ? "ok" : `缺：${missing.join(" / ")}`
      } else if (item.kind === "context") {
        const pack = await mod.queryContextPack(absRoot, item.query)
        const paths = (pack?.readingPack ?? []).map((x) => x.path)
        const missing = (item.readingPackIncludes ?? []).filter((p) => !paths.includes(p))
        pass = missing.length === 0
        detail = pass ? "ok" : `必读包缺：${missing.join(" / ")}`
      } else if (item.kind === "context-ambiguous") {
        // 与 `context` 判据**相反**的一条：这里要的是「没展开」。只断言拒绝动作本身不够 ——
        // 拒绝时若把候选清单印成空、或不给重查示例，对调用方仍是「请用精确路径」而不给可复制的调用
        // （实测教训：只给前者模型会直接换工具）。所以候选与重查示例一起判。
        const pack = await mod.queryContextPack(absRoot, item.query)
        const text = String(pack?.text ?? "")
        const missingCandidates = (item.candidateIncludes ?? []).filter((c) => !text.includes(c))
        const refused = Boolean(pack?.ambiguous)
        pass = missingCandidates.length === 0 && refused && text.includes("未替你自动展开") && text.includes("重查示例")
        detail = pass
          ? "ok"
          : [
              missingCandidates.length > 0 ? `候选清单缺：${missingCandidates.join(" / ")}` : "",
              !refused ? "未拒绝自动展开（`ambiguous` 未置位 —— 它把第 1 个候选当答案交付了）" : "",
              !text.includes("未替你自动展开") ? "缺拒绝声明句" : "",
              !text.includes("重查示例") ? "缺可复制的重查示例" : "",
            ].filter(Boolean).join("；")
      } else if (item.kind === "overview") {
        const text = await mod.queryOverview(absRoot)
        const missing = (item.contains ?? []).filter((s) => !text.includes(s))
        pass = missing.length === 0
        detail = pass ? "ok" : `缺：${missing.join(" / ")}`
      } else if (item.kind === "parser") {
        // 纯函数面：不需要仓根、不碰 sqlite，夹具就是 `source` 那几行。与其余判据共用同一套
        // pass/detail 记账，所以失败在本命令的输出里与其余条同等可见。
        const { parseCodeFile } = await import("./code-parsers.mjs")
        const out = parseCodeFile(item.lang, item.source)
        const msg = typeof item.assert === "function" ? item.assert(out) : null
        pass = msg === null
        detail = pass ? `ok（${item.lang} · 导出 ${out.exports.length} ∥ 引用 ${out.imports.length}）` : String(msg)
      } else if (item.kind === "invariant" || item.kind === "invariant-anchor") {
        // 两条不变量共用一个分支，只换 state 与比较方向：missing 要求目标**不在**盘上，
        // anchor-missing 要求目标**在**盘上（它说的是「档在、节没了」）。分两支写就是两份实现，必漂。
        const wantState = item.kind === "invariant" ? "missing" : "anchor-missing"
        const badWhenOnDisk = item.kind === "invariant"
        const { openGraphDb } = await import("./store.mjs")
        const db = openGraphDb(absRoot)
        try {
          const rows = db.prepare("SELECT src, dst FROM edges WHERE state = ?").all(wantState)
          const bad = rows.filter((r) => existsSync(resolve(absRoot, r.dst)) === badWhenOnDisk)
          pass = bad.length === 0
          detail = pass
            ? `ok（${wantState} ${rows.length} 条，方向全部成立）`
            : `有 ${bad.length} 条 ${wantState} 的盘上存在性不成立：${bad.slice(0, 3).map((r) => r.dst).join(" / ")}`
        } finally {
          try { db.close() } catch { /* ignore */ }
        }
      }
    } catch (err) {
      pass = false
      detail = `抛错：${String(err?.message ?? err)}`
    }
    results.push({ id: item.id, pass, detail })
  }

  const passed = results.filter((r) => r.pass).length
  return { total: results.length, passed, failed: results.length - passed, results }
}
