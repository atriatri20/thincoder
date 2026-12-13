/**
 * doc-graph/md-parsers.mjs — Markdown 文档面的静态抽取（零第三方依赖、零 fs、零 sqlite）。
 *
 * 2026-12-13 从 `code-parsers.mjs` 拆出（批 #236）：那一档的头注自限「多语言静态解析器」，而 Markdown
 * 抽取既不参与 `parseCodeFile` 的语言分派、也不与任何语言的支共用判据 —— 同居只让那一档越过设计时长度线。
 * 职责边界不变：进文本、出结构化候选，不碰库、不落边。
 *
 * 三样抽取面：
 * - `pathRefs`：文档里点名的源码/文档路径 token（带行号）∥ 两个可选位 —— `anchor`（`§N` ∥ `§N.M` ∥
 *   `§「标题」`；`#slug` 已于 2026-12-13 批 #237 摘除，理由见 `anchorValid`）与 `link`（token 写在
 *   `[文字](…)` 里）。链接与提及的分野只影响一件事：
 *   **裸文件名（无目录段）解析失败时能不能报缺** —— 链接是显式承诺，提及不是（设计档 §3）。
 * - `symbolCandidates`：反引号内的单词形标识符与点分属性路径候选（成边与否另由导出表求交集判）。
 * - `headings`：H1–H4 章节标题 —— 既是检索面，也是 `anchorValid` 的判据面（同一张表，一个真源）。
 */
import { CODE_EXTENSIONS, DOC_EXTENSIONS } from "./code-parsers.mjs"
import { extractAnchor } from "./anchor-tokens.mjs"

/**
 * 文档路径 token。前置字符类允许 token 紧跟在空白、引号、括号、`[` ∥ `<`、书名号与全角冒号之后；
 * 后置前瞻放行终止符与 `#` ∥ `>`（那两位是 2026-12-13 批 #236 补的 —— 此前 `x.md#…` 整段不命中，
 * 链接形连边都落不下）。路径字符类**不含**空格与 `#`：空格后的锚点另由 `ANCHOR_*` 取。
 *
 * **`#` 留在前瞻里只为保住 token 面**：`x.md#anchor` 仍落得出文件级边，但 `#…` 不是一种锚点形
 * （2026-12-13 批 #237 摘除，理由见 `anchorValid` 注释）—— 余段里的 `#…` 因此抽不出锚点，
 * 那条引用只剩文件级关系，不再冒充一条可校验的节级引用。
 */
const DOC_PATH_RE = /(?:^|[\s`("'\[<\u300c\u300a（【：:])([A-Za-z0-9_.\-][A-Za-z0-9_.\-/]*\.(?:mjs|cjs|js|jsx|ts|tsx|py|cs|go|rs|sql|c|h|cc|cpp|cxx|hpp|hxx|java|md))(?=$|[\s`)"'\]><\u300d\u300b）】。，,；;:?#])/gu
const BACKTICK_RE = /`([^`\n]+)`/g
const IDENT_CANDIDATE_RE = /^[A-Za-z_][A-Za-z0-9_]{2,60}$/
/** 点分属性路径：`agent.planningNextMoves`（配置键 / 字段路径的常见写法）。 */
const PROP_PATH_RE = /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)+$/
const KNOWN_EXT_LOWER = new Set([...CODE_EXTENSIONS, ...DOC_EXTENSIONS].map((e) => e.toLowerCase()))

/**
 * 反引号内的点分属性路径（`agent.planningNextMoves`）——`IDENT_CANDIDATE_RE` 只认单词字符，
 * 带点整段被挡在候选面之外，`repo_graph(context)` 因此查不到 `planningNextMoves` 这类字面量。
 * 末段是已知文件扩展名时**排除**：`planning-step.mjs` 是档 token，归 `doc-path` 面；
 * 重复收进候选会让查询面用候选命中覆盖既有 suffix 语义。
 */
function isPropPathToken(raw) {
  if (raw.length > 80 || !PROP_PATH_RE.test(raw)) return false
  const last = raw.slice(raw.lastIndexOf(".") + 1)
  return !KNOWN_EXT_LOWER.has(`.${last.toLowerCase()}`)
}

const MD_HEADING_RE = /^\s*(#{1,4})\s+(.+?)\s*#*\s*$/

/**
 * 该 token 是否写在 Markdown 链接里（`[文字](path)` ∥ `[文字](<path>)`）。
 *
 * 判据看**被正则吃掉的首字符**：`DOC_PATH_RE` 的前置字符类会把 token 前面那一个字符一并吐进 `m[0]`，
 * 所以调用方传进来的 `before`（`line.slice(0, m.index)`）停在它**之前** —— 对 `[文字](path)` 而言
 * `before` 以 `]` 结尾、`lead` 是 `(`；对 `[文字](<path>)` 而言 `before` 以 `](` 结尾、`lead` 是 `<`。
 * 只看 `before` 是否以 `](` 收尾会把最常见的 `[文字](path)` 整类漏成提及（实测过）。
 *
 * 不解析 markdown 语法树 —— 代价是极少数巧合形会被当链接，而链接形报缺本来就以「全仓无同名档」为前提。
 */
function isLinkToken(before, lead) {
  if (!before.includes("[")) return false
  if (lead === "<") return /\($/.test(before)
  if (lead === "(") return /\]$/.test(before)
  return false
}

/**
 * 锚点在目标档的标题集里验不验得到。**只验 markdown 档**（调用方判目标扩展名）：代码档的
 * `#L12` 行号锚与符号内部引用不归图管。两种判据全是确定性字符串判定，零相似度、零模糊匹配：
 * - `§「t」`：任一标题**包含** t（标题常带编号前缀，如「§3 落边」写成 `3. 落边` 也对得上）；
 * - `§N(.M)`：任一标题以该编号段**起头**（`^N(?:\.\d+)*`，其后接 `.` ∥ `、` ∥ 空白 ∥ 结尾）。
 *
 * **`#slug` 形已于 2026-12-13 批 #237 摘除**，两条理由都是实测来的：
 * ① 抽出来的 `#…` 形**一条都不是标题锚点** —— 全仓 40 个样本实测全是台账 issue 编号（`#5` 一类）
 *    与符号名引用（档路径后面跟一个 `#符号名`），真标题锚点 0 个。留着就是纯噪音源。
 * ② slug 的真值由渲染器决定，而 GitHub 从未公布它算法的规范形（官方文档自称 basic rules、
 *    公开渲染库只管 GFM→HTML、锚点由未开源的后置 filter 生成），把校验建在未规范化的外部算法上
 *    等于拿漂移当尺子；本仓那份 `slugify` 还缺 GitHub 的重名 `-1` 后缀与 CJK 处理，而权威档面的
 *    标题重名率实测 10.7% —— 重名标题的第二个锚点必被判假。
 * 指针规则因此维持 `§N` 系：编号是**结构**的函数，slug 是**标题文字**的函数，改一个字标题就换锚点。
 *
 * 只认 H1–H4：`headings` 表就收这四层（`outline` 面同吃这张表，扩层级会牵动别处）。
 * 于是指向 H5+ 小节的锚点会被判 `anchor-missing` —— 这是已知限制，写进设计档 §2。
 * 标题集为空（目标档没有任何标题）时任何锚点都验不到，同样落 `anchor-missing`。
 */
export function anchorValid(titles, anchor) {
  const a = String(anchor ?? "")
  if (!a) return true
  const list = Array.isArray(titles) ? titles : []
  if (a.startsWith("§「")) {
    const want = a.slice(2, -1)
    return list.some((t) => String(t).includes(want))
  }
  if (a.startsWith("§")) {
    const num = a.slice(1)
    const re = new RegExp(`^${num.replace(/\./g, "\\.")}(?:\\.\\d+)*(?=$|[.、\\s])`)
    return list.some((t) => re.test(String(t).trim()))
  }
  return true
}

/**
 * `doc-path` 行的 `raw_refs.detail` 编码 ∥ 解码 —— 两个函数同居一档，是为了编码与解码不可能漂。
 * 形：`""`（两者都无）∥ `"link"` ∥ `"anchor:§2"` ∥ `"link|anchor:§「标题」"`。确定性、`split("|")` 可解，
 * 且锚点值里不出现 `|`（锚点字符类不含它）。旧库行 `detail = ""` ⇒ 读作无锚点无标记，天然向后兼容。
 * 这一层只管存储形；`edges.detail` 存的是**锚点原文**（给 `refs` 行渲染），两者不同面。
 */
export function encodeDocPathDetail({ link = false, anchor = "" } = {}) {
  const parts = []
  if (link) parts.push("link")
  if (anchor) parts.push(`anchor:${anchor}`)
  return parts.join("|")
}

export function decodeDocPathDetail(detail) {
  const out = { link: false, anchor: "" }
  for (const part of String(detail ?? "").split("|")) {
    if (part === "link") out.link = true
    else if (part.startsWith("anchor:")) out.anchor = part.slice(7)
  }
  return out
}

/**
 * 解析 Markdown 文档：
 * - pathRefs：文档中明确提到的源码/文档路径 token（含行号 ∥ `anchor` ∥ `link`）
 * - symbolCandidates：反引号内合法标识符候选与点分属性路径候选（最终仅与仓内真实代码导出表求交集后才成边，零噪音；点分路径必然查不到导出表，故只作候选面、不入边）
 * - headings：H1–H4 章节标题（含层级与行号），供 `repo_graph(context)` 支持中文概念与多词主题检索
 */
export function parseMarkdownDoc(text) {
  const lines = String(text ?? "").split("\n")
  const pathRefs = []
  const symbolCandidates = []
  const headings = []
  const seenPath = new Set()
  const seenSym = new Set()
  let inFence = false

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue

    const hm = MD_HEADING_RE.exec(line)
    if (hm) {
      const title = hm[2].replace(/`+/g, "").trim()
      if (title) headings.push({ title, level: hm[1].length, line: i + 1 })
    }

    DOC_PATH_RE.lastIndex = 0
    let m
    while ((m = DOC_PATH_RE.exec(line)) !== null) {
      const raw = m[1].replace(/^\.\//, "")
      if (raw.startsWith("http:") || raw.startsWith("https:")) continue
      const anchor = extractAnchor(line.slice(m.index + m[0].length))
      const link = isLinkToken(line.slice(0, m.index), m[0].charAt(0))
      const key = `${raw}\0${anchor}\0${link ? 1 : 0}\0${i + 1}`
      if (!seenPath.has(key)) {
        seenPath.add(key)
        pathRefs.push({ raw, line: i + 1, anchor, link })
      }
    }

    BACKTICK_RE.lastIndex = 0
    while ((m = BACKTICK_RE.exec(line)) !== null) {
      const raw = m[1].trim()
      // 两支候选：单词形标识符（既有）∥ 点分属性路径（配置键 / 字段路径）。
      if (!IDENT_CANDIDATE_RE.test(raw) && !isPropPathToken(raw)) continue
      if (seenSym.has(raw)) continue
      seenSym.add(raw)
      symbolCandidates.push({ symbol: raw, line: i + 1 })
    }
  }
  return { pathRefs, symbolCandidates, headings }
}