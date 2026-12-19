/**
 * doc-graph/format.mjs — 输出面的纯格式化函数（零 db、零 fs）。数量不写进注释：加一个函数就漂，交给导出面看。
 *
 * 为什么单独一档：`fmtItem` / `truncNote` 被必读包、影响面、总览、符号面四处共用，
 * 原先与解析、库查询混在一档里；`truncNote` 还带一条产品口径 —— 列表截断必须显式说出
 * 「还有 N 条没列」，绝不静默丢弃（P1-5 输出诚实性）。这条口径集中在这里，改一次到处生效。
 */

/**
 * 项目闸的拒因文本（2026-12-13 用户裁定，批 #245）：不在任何 `PROJECT-MANIFEST.json` 项目里 ⇒ 不建图、也不答。
 *
 * **只服务显式调用**（六动作）。被动通道（grep ∥ glob ∥ ls ∥ 检索归属段 ∥ `read` 图谱头）对同一情形**静默**：
 * 那条面无开关、每次搜索都跑，而「非项目目录」在每个临时目录与草稿目录上都是常态 —— 在那里讲一段「去声明它」
 * 等于把讲座塞进最普通的操作，还会改动那些目录的输出形。同族先例 = `read` 的图谱头对落 `unlayered` 的文档档。
 *
 * 六动作各带动作名，让读者知道是哪一面拒的。两条出路都写进去：只说「不支持」等于没答。
 * @param {string} root 被判为非项目的目录
 * @param {string} action 动作名
 */
export function notProjectText(root, action = "") {
  const head = action
    ? `repo_graph(${action})：${root} 不在任何项目里 —— 祖先链与直接子目录都没有 \`PROJECT-MANIFEST.json\`，图谱不为它建图。`
    : `${root} 不在任何项目里 —— 祖先链与直接子目录都没有 \`PROJECT-MANIFEST.json\`，图谱不为它建图。`
  return `${head}两条出路：① 在该目录跑 manifest(action="init") 声明它是个项目；② 把 \`target\` 指到已有声明的那个项目根。`
}

/** P0-1 符号级边：输出优先用 `symbol` 列，非符号边退回 `detail`（`doc-cites` 的原文路径等）。 */
export function edgeLabel(e) {
  const label = String(e?.symbol ?? "").trim() || String(e?.detail ?? "").trim()
  return label ? ` [${label}]` : ""
}

/**
 * `truncated` = 生产端报出的「还有几条没列进来」。本函数自己只列 5 条，报数交给生产端 —— 它才知道
 * 排序后总共命中几档；这里只负责把那个数说出来（P1-5 输出诚实性：截断必报数，绝不静默丢弃）。
 */
export function formatOtherCandidatesNote(otherCandidates, truncated = 0) {
  if (!Array.isArray(otherCandidates) || otherCandidates.length === 0) return ""
  const items = otherCandidates.slice(0, 5).map((c) => `${c.path}${c.symbol ? ` [${c.symbol}]` : ""}${c.lines ? ` (${c.lines}行)` : ""}`)
  const rest = Math.max(0, Number(truncated) || 0)
  const tail = rest > 0 ? `；另有 ${rest} 档未列出，可收窄 query 重查` : ""
  return `> 已自动展开最优先候选；其他同名候选（如需查其他项请传精确路径）：${items.join(" · ")}${tail}`
}

/**
 * 改进点 1（2026-11-30）：多候选拒绝展开时列出候选清单（已按确定性排序）。与
 * `formatOtherCandidatesNote` 同款排版但语义相反 —— 这里是「没替你挑」，不是「已挑了第 1 个」。
 */
export function formatAmbiguousNote(candidates) {
  if (!Array.isArray(candidates) || candidates.length === 0) return ""
  const items = candidates.slice(0, 8).map((c) => `${c.path}${c.symbol ? ` [${c.symbol}]` : ""}${c.lines ? ` (${c.lines}行)` : ""}${c.kind ? ` · ${c.kind}` : ""}`)
  return `> 命中 ${candidates.length} 个候选：${items.join(" · ")}`
}

/**
 * 改进点 2（2026-11-30）：翻页版报数 —— 与 `truncNote` 同一「截断必报数」口径（P1-5 输出诚实性），
 * 但尾行给出续读 offset，让长列表逐页取全而不是「报了数却拿不到」。
 */
export function pageNote(total, shown, label = "其余", nextPageHint = "") {
  const rest = Math.max(0, Number(total) - Number(shown))
  if (rest <= 0) return []
  return [`  - …（${label} ${rest} 条未列出，共 ${total} 条${nextPageHint ? `；${nextPageHint}` : ""}）`]
}

export function fmtItem(item, extra = "") {
  const ln = item.lines ? ` (${item.lines} 行)` : ""
  return `  - ${item.path}${ln}${extra ? `  — ${extra}` : ""}`
}

/**
 * P1-5 输出诚实性：列表按上限截断时返回「其余 N 条未列出」标记行，绝不静默丢弃超限条目。
 * 调用点按 `...(truncNote(total, shown, label))` 展开；无超限时返回空数组。
 */
export function truncNote(total, shown, label = "其余") {
  const rest = Math.max(0, Number(total) - Number(shown))
  if (rest <= 0) return []
  return [`  - …（${label} ${rest} 条未列出，共 ${total} 条；可收窄 query 或对该档调 read 取全文）`]
}

/**
 * 未读包的行渲染器（`{missingDocs, missingTargets, missingCallers, missingSiblings}` → 几行文本）。
 * 消费面共用这一个实现（§5 的 `[图谱被动上下文]` 注入、规划步的「图谱必读核对」、`read` 返回值里的
 * 图谱头）—— 同一件事有几个实现就会漂几次，所以这里只说「共用」、不数个数。
 */
export function graphMissingRows(graphMissing) {
  if (!graphMissing) return []
  const fmt = (arr) => arr.map((item) => `${item.path}${item.lines ? ` (${item.lines}行)` : ""}`).join("、")
  const rows = []
  if (graphMissing.missingDocs?.length) rows.push(`  - 所属需求/设计：${fmt(graphMissing.missingDocs)}`)
  // P1-5 输出诚实性：配额截掉的已登记必读档必须报数。这一行**不能**躲在 `missingDocs?.length`
  // 分支里 —— `filterGraphMissing` 也许把文档全滤光（都已提醒过两次），那时截断份数仍应说得出来。
  if (graphMissing.pinnedTruncated > 0) {
    rows.push(`  - （另有 ${graphMissing.pinnedTruncated} 份 \`repo_graph(context)\` 登记的必读档因配额未列出；先读上面的，再按需重查）`)
  }
  if (graphMissing.missingTargets?.length) rows.push(`  - 目标源码：${fmt(graphMissing.missingTargets)}`)
  if (graphMissing.missingCallers?.length) rows.push(`  - 上游调用方：${fmt(graphMissing.missingCallers)}`)
  if (graphMissing.missingSiblings?.length) rows.push(`  - 同级编排模块：${fmt(graphMissing.missingSiblings)}`)
  return rows
}
