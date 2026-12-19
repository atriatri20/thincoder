/**
 * doc-graph/comment-parsers.mjs — 源码注释里的文档指路抽取（零 fs、零 sqlite）。
 *
 * 2026-12-13 批 #238 从 `code-parsers.mjs` 拆出。两个理由：
 * ① 那一档越过设计时长度线（`docs/core/standards/CODE-TIER.md` §2.1 的 500），而注释面与
 *    「什么算依赖」是两件独立变化的事 —— 按 Parnas 的切法，它按独立变化切、不按行数切；
 * ② 八支语言各写一遍抽取会漂，所以判据只住这一档，语言支只声明「本语言的注释长什么样」。
 *
 * 抽的是**注释里的 `docs/…md` token**，落成调用方的 `docCites` 面（`code-cite` raw_ref →
 * `code-cites` 边）。答的问题是「这个源码档归哪份设计档」，不是「它提到了哪些档」——
 * 所以路径面硬编码 `docs/` 前缀，不扩到仓内任意 `.md`（README ∥ CHANGELOG ∥ RTM 表会把
 * 「提到」当成「归属」；批 #236 实测过这类噪音）。
 *
 * 锚点镜像（批 #238）：头注里 `设计档.md §3 那节` 的节号随 token 一起取出 —— 目标档在、
 * 节漂了同样是断链。文档侧的节级断链（`anchor-missing`）自批 #236 起已就位，本档让它
 * 覆盖代码→文档方向；判据面（`anchorValid`）仍住 `md-parsers.mjs`，抽取判据单源在
 * `anchor-tokens.mjs`。
 */
import { extractAnchor } from "./anchor-tokens.mjs"

/** 文档指路的判据 token：`docs/` 前缀 + 已知形态的路径段 + `.md` 结尾。 */
const DOC_CITE_PATH_RE = /docs\/[A-Za-z0-9_.\-/]+\.md/g

/**
 * 每支语言的注释语法。**只声明「行注释」与「块注释」两族的正则**，不做词法分析。
 *
 * 抽取器各扫各的面、按 `raw\0line\0anchor` 去重 —— 一行写两条指路时不得只取第一条
 * （否则第二条永远不会成为边，断链面也跟着看不到它；JS 支的既有注释原文，搬来保住）。
 * 去重键带锚点是有意的：同一行对**同一目标**写两个不同节号（`// 见 a.md §3 与 a.md §4`）
 * 是两条不同的引用，只取第一条会让 `§4` 那条永远不成边、断链面也看不到它（实测过）。
 *
 * **SQL 的 `#` 要特别当心**：`#` 在 MySQL 方言里也是行注释符，但它在别的上下文里是普通字符。
 * 所以 SQL 支由本档按 `stringsRe` 剥字符串后再扫行注释面，不去字符串字面量里捞
 * `docs/…md` —— 需求验收 1「注释与字符串不当作引用、不产生伪边」明令。
 * Python 的 `#` 同理是行注释符、天然安全，但三引号 docstring 是块注释、按块抽。
 */
const COMMENT_SYNTAX = Object.freeze({
  // JS/TS/C#/Java/C/C++/Go：`//` 行注释 + `/* … */` 块注释（Java 的 Javadoc 是块注释的子集）。
  // **不剥字符串**（与批 #236 前的既有行为一致）：剥串会把注释里的撇号（`// don't …`）
  // 当成串开头、吞掉后半行真指路 —— 漏比误坏，而这一族的风险面（URL 里的 `//`）既有，
  // 不在本批扩面。
  js: { lineRe: /\/\/[^\n]*/g, blockRe: /\/\*\*?[\s\S]*?\*\//g },
  ts: { lineRe: /\/\/[^\n]*/g, blockRe: /\/\*\*?[\s\S]*?\*\//g },
  cs: { lineRe: /\/\/[^\n]*/g, blockRe: /\/\*\*?[\s\S]*?\*\//g },
  java: { lineRe: /\/\/[^\n]*/g, blockRe: /\/\*\*?[\s\S]*?\*\//g },
  c: { lineRe: /\/\/[^\n]*/g, blockRe: /\/\*\*?[\s\S]*?\*\//g },
  cpp: { lineRe: /\/\/[^\n]*/g, blockRe: /\/\*\*?[\s\S]*?\*\//g },
  go: { lineRe: /\/\/[^\n]*/g, blockRe: /\/\*\*?[\s\S]*?\*\//g },
  // Rust：`///` 与 `//!` 文档注释都是 `//` 的子集，一条正则接住。
  rs: { lineRe: /\/\/[^\n]*/g, blockRe: /\/\*\*?[\s\S]*?\*\//g },
  // Python：`#` 行注释 + 三引号 docstring。docstring 按块抽，块里的 `#` 是字符串内容、不是注释。
  // **剥双引号串**：`x = "#串里的路径.md"` 的 `#` 在串里，不剥就是伪边（需求验收 1）；
  // 单引号串不剥 —— Python 里注释撇号常见（`# don't`），而单引号串内裸撇号本就要转义，
  // 剥它只会误伤注释、几乎不挡伪边。
  py: { lineRe: /#[^\n]*/g, blockRe: /("""|''')[\s\S]*?\1/g, stringsRe: /"(?:\\.|[^"\\\n])*"/g },
  // SQL：`--` 与 MySQL 方言的 `#` 行注释 + `/* … */` 块注释。三种引号形全剥 ——
  // `SELECT '串里的路径.md'` 与 `'#tag'` 一类在串里的形都不是指路（需求验收 1）；
  // 注释里的撇号成对时会漏抽 —— 漏可接受，误不可。
  sql: { lineRe: /(?:--|#)[^\n]*/g, blockRe: /\/\*\*?[\s\S]*?\*\//g, stringsRe: /'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`/g },
})

function lineNumberAt(text, idx) {
  let line = 1
  for (let i = 0; i < idx && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line++
  }
  return line
}

/**
 * 抽某支语言源码注释里的文档指路。每行 `{ raw, line, anchor }`：
 * `raw` 是 `docs/…md` 原文（大小写保留），`anchor` 是路径 token 之后余段里的 `§N` ∥ `§「标题」`
 * （无锚点为空串）。**只认该语言自己的注释语法** —— 未知语言返回空数组，
 * 绝不去字符串里捞路径（宁可漏，不产伪边）。
 *
 * 调用方交原始文本即可：声明了 `stringsRe` 的语言（py ∥ sql）先剥串再扫注释面，
 * 其余八支直扫（与既有 JS 支同行为）。SQL 的字符串字面量里的路径因此不会落边（需求验收 1）。
 * 本档注释里的示例一律用中文占位名 —— 写具体档名会被自己的抽取器抽成真引用（批 #238 实测）。
 */
export function extractDocCites(lang, text) {
  const syntax = COMMENT_SYNTAX[lang]
  if (!syntax || !text) return []
  const src = String(text)
  // 块注释相扫**原文** —— Python 的三引号 docstring 正是块注释面，先剥串会把它
  // 成对剥成空串、块就没了（实测过：docstring 里的指路整条丢失）。
  // 行注释相扫剥串面 —— 声明了 `stringsRe` 的语言（py ∥ sql）先剥：等长空白、行号不漂，
  // 需求验收 1「字符串不当作引用、不产生伪边」在这一层落实。
  const lineSrc = syntax.stringsRe
    ? src.replace(syntax.stringsRe, (s) => s.replace(/[^\n]/g, " "))
    : src
  const out = []
  const seen = new Set()
  // `rest` = 路径 token 之后的余段（锚点从它里取）。push 直接收 token 原文、**不重扫段** ——
  // 重扫版曾在块注释支挂死：push 内部与外层循环共用同一个 `DOC_CITE_PATH_RE`，
  // `exec` 落空会把 `lastIndex` 归零，外层于是从 0 重找同一个匹配 —— 无限循环（批 #238 实测）。
  const push = (raw, line, rest) => {
    if (!raw) return
    if (raw.includes("...")) return // 示意性路径（`docs/.../design/foo.md`）：盘上不存在，落了也是悬空
    if (/^https?:\/\//i.test(raw)) return // 绝对 URL
    // 大小写保留：断链探针要拿它做 `existsSync`，小写化会在大小写敏感文件系统上
    // 把「盘上存在、只是被挡在图外」的档误报成断链（`doc-path` 面同样保留原文）。
    const norm = raw.replace(/^\.\//, "")
    const anchor = extractAnchor(rest ?? "")
    // 去重键按忽略大小写的目标 + 行号 + **锚点**：同行同目标不同节号是两条引用，
    // 键里不带锚点会把第二条静默吞掉（批 #238 评审 #5 实测）。
    const key = `${norm.toLowerCase()}\0${line}\0${anchor}`
    if (seen.has(key)) return
    seen.add(key)
    out.push({ raw: norm, line, anchor })
  }
  let m
  if (syntax.blockRe) {
    // 块注释（含头注 `/** … */`）：设计档指路的常见位置。行号按块内偏移换算。
    while ((m = syntax.blockRe.exec(src)) !== null) {
      const blockStart = lineNumberAt(src, m.index)
      const inner = m[0]
      DOC_CITE_PATH_RE.lastIndex = 0
      let lm
      while ((lm = DOC_CITE_PATH_RE.exec(inner)) !== null) {
        const before = inner.slice(0, lm.index)
        push(lm[0], blockStart + (before.match(/\n/g) ?? []).length, inner.slice(lm.index + lm[0].length))
      }
    }
  }
  if (syntax.lineRe) {
    // 行注释：与块注释同形取全部 token —— 一行写两条指路时不得只取第一条
    // （否则第二条永远不会成为边，断链面也跟着看不到它；既有 JS 支的注释原文，搬来保住）。
    while ((m = syntax.lineRe.exec(lineSrc)) !== null) {
      const line = lineNumberAt(lineSrc, m.index)
      const inner = m[0]
      DOC_CITE_PATH_RE.lastIndex = 0
      let lm
      while ((lm = DOC_CITE_PATH_RE.exec(inner)) !== null) {
        push(lm[0], line, inner.slice(lm.index + lm[0].length))
      }
    }
  }
  return out
}