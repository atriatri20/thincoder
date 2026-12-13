/**
 * fts-text.mjs — FTS5 语言面单一来源（会话索引批 · SESSION.md §6.19 D-SE44）。
 *
 * `segmentCJK` / `buildFtsQuery` 自 `memory/schema.mjs` / `memory/core.mjs` **外提**为本叶子档
 * （两档 re-export 保名面——零行为变更）：理由 = 会话索引不得把 memory 模块链拉进
 * `read_history` 的装配装载面（W8 契约②）+ 机制单源（D2——写入侧与查询侧同一处理）。
 * 消费者 = memory 面（写入 / 检索）+ 会话索引面（`session-index.mjs` / `session-index-build.mjs`）。
 *
 * 零项目内依赖（仅 `node:`）——叶子档，可被任意装配面静态 import。
 */

/** 查询词元上限（超限截断——`buildFtsQuery` 单源）。 */
export const FTS_TOKEN_MAX = 16

/**
 * CJK 连续段字符类（平假名 / 片假名 / CJK 扩展 A / 基本汉字 / 兼容表意文字 / 谚文；全 BMP 内区段，
 * 故无需 `u` 旗）。区段写成 `\u` 转义——语义与逐字写法完全等价，但编辑链里逐字 CJK 区段的
 * 字节对不齐会静默改坏字符类（批 #229 实测撞过），转义形没有这个问题。
 * **单源**：索引侧 `segmentCJK` 与查询侧 `expandToken` 共用——两处各写一份则改一处失配另一处。
 */
const CJK_RUN = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF]+/g

/**
 * CJK 逐字间隔：让 unicode61 把汉字 / 假名 / 谚文逐字当作独立 token。
 * 写入与查询两侧必须用同一处理才可召回（两字词如「分号」→「分 号」短语仍命中；ASCII 保持整词）。
 */
export function segmentCJK(text) {
  return text.replace(
    CJK_RUN,
    (run) => [...run].join(" "),
  )
}

/** 单个长 CJK 串展开的相邻 bigram 上限（超限截断——超长整段不必把全部 bigram 都送进查询体）。 */
const CJK_BIGRAM_MAX = 24

/**
 * 一个 token 的查询侧短语展开（2026-12-12 批 #229）：非 CJK 段整体保留；CJK 串 ≤2 字保持单短语
 * （单字/双字已是精确邻接）；≥3 字的串在整串之外**追加相邻二字 bigram 短语**，OR 并置。
 * 为什么：索引侧是逐字的（`segmentCJK`），而用户不打空格的一整串中文会变成一个 token → 单条邻接短语，
 * 要求文档里有一模一样的整串，召回趋零。bigram 支把「整串没撞上、但局部邻接撞上了」的命中捞回来；
 * 整串短语保留在 OR 里，bm25 词权使精确命中自然偏前。
 * **只动查询侧**：索引侧 `segmentCJK` 逐字不动、四张 FTS 表写入形不变 ⇒ 零迁移。
 * CJK 字符类与 `segmentCJK` 同源（`CJK_RUN` 单源常量）——展开与索引不可能失配。
 */
function expandToken(token) {
  const phrases = []
  let last = 0
  for (const m of token.matchAll(CJK_RUN)) {
    if (m.index > last) phrases.push(token.slice(last, m.index))
    const run = [...m[0]]
    phrases.push(run.join(" "))
    if (run.length >= 3) {
      for (let i = 0; i + 1 < run.length && i < CJK_BIGRAM_MAX; i++) phrases.push(`${run[i]} ${run[i + 1]}`)
    }
    last = m.index + m[0].length
  }
  if (last < token.length) phrases.push(token.slice(last))
  return phrases
}

/**
 * 构造 FTS5 查询：先按空白 / 标点切 token，再对每个 token 做 CJK 逐字分段 + bigram 短语展开（`expandToken`）。
 * 多字 CJK 词保持为 FTS5 短语（「分号」→「分 号」→ 短语查询，邻接精确匹配），
 * 不同 token 以 OR 连接（「命名 规范」→「命 名」OR「规 范」，各自短语要求自身邻接）。
 * 无 token ⇒ 返回空串（消费侧据此退化——SESSION.md §6.19 边界情形表）。
 */
export function buildFtsQuery(query) {
  // 模型偶尔把 query 传成数组 / 对象（schema 声明是 string）：先按文本归一。
  // 不归一的话 query.split 直接抛 TypeError，整个回合崩掉（GitHub #30）。
  const text = Array.isArray(query) ? query.join(" ") : query == null ? "" : String(query)
  const terms = text
    .split(/[\s,，。、;；!！?？()（）"`]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, FTS_TOKEN_MAX)
  const phrases = terms.flatMap(expandToken).filter(Boolean)
  if (phrases.length === 0) return ""
  return phrases.map((p) => `"${p.replaceAll('"', '""')}"`).join(" OR ")
}