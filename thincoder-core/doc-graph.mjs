/**
 * doc-graph.mjs — 项目知识图谱（Context Graph v2）入口门面：六动作 + 三个护栏接口 + Turn 0 预热。
 *
 * 机制单源 = `docs/core/design/REPO-GRAPH.md`；需求单源 = `docs/core/requirements/REPO-GRAPH.md`。
 * 工具面 = `agent-tools/doc-graph.mjs`（`repo_graph` 六动作：`context` / `impact` / `overview` / `outline` / `refs` / `symbol`，全只读、零手工 scan）。
 *
 * 四层确定性静态边（零向量猜测、零 80% 反引号噪音）：
 *  1. 代码 ↔ 代码（`imports`）：JS/TS/ESM/CJS/动态 import + Python + C# + Go + Rust + SQL + C/C++ + Java 全仓依赖与导出表；
 *  2. 文档 ↔ 代码（`doc-covers` / `doc-symbol`）：真实路径引用 + 与仓内导出表求交集（<=3 处定义）的真符号边；
 *  3. 文档 ↔ 文档（`doc-cites`）：需求 ↔ 设计 ↔ 标准的互引与断链（`missing`）；
 *  4. 测试 ↔ 代码（`imports`）：全仓测试文件的导入边自动连到被测源码。
 *
 * 拆分后的分工（本档只留「入口」这一件事，不装自家实现）：
 *  - `doc-graph/roots.mjs`：查哪棵树（`resolveQueryRoot` / 子项目发现）；零 sqlite，被端壳静态引用；
 *  - `doc-graph/target-resolve.mjs`：六级目标解析（末两级为文档候选词与章节标题）与候选排序；
 *  - `doc-graph/context-pack.mjs`：必读包拼装；
 *  - `doc-graph/format.mjs`：输出排版与「截断必报数」口径；
 *  - `doc-graph/output-annotations.mjs`：文档分域、同域判断与唯一迁移候选（纯函数）；
 *  - `doc-graph/store.mjs`（动态）：库与同步，其下再分 `schema` / `walk` / `resolvers` / `edges`。
 *
 * W8 契约②：库面一律动态 import（`store.mjs` 与 `process-docs.mjs` 的静态闭包都达 `node:sqlite`），
  * 端壳静态闭包零命中 `node:sqlite`。本档静态引的六个子档都不碰 sqlite。
 */
import { existsSync } from "node:fs"
import { basename, dirname, isAbsolute, resolve, relative } from "node:path"

import { buildCodeContextPack, buildDocContextPack, standardsDocsOf } from "./doc-graph/context-pack.mjs"
import { edgeLabel, fmtItem, formatAmbiguousNote, formatOtherCandidatesNote, notProjectText, pageNote, truncNote } from "./doc-graph/format.mjs"
import { buildDocDistribution, formatDocDistribution, uniqueMigrationCandidate } from "./doc-graph/output-annotations.mjs"
import { discoverSubProjects, resolveProjectRootForFile, resolveQueryRoot } from "./doc-graph/roots.mjs"
import { normKey, resolveTargetInDb } from "./doc-graph/target-resolve.mjs"
import { MAX_PACK_TARGETS, PACK_CALLERS, PACK_DOCS, PACK_PINNED_DOCS, PACK_SIBLINGS, PACK_TARGETS_OUT } from "./doc-graph/pack-quotas.mjs"

// 消费者（`advisor/run.mjs` 静态引、`rebuild-cmd.mjs`）的导入路径保持不变：判定逻辑住子档，
// 公开符号从这里再导出，拆分对它们是零改动。
export { discoverSubProjects, resolveProjectRootForFile, resolveQueryRoot } from "./doc-graph/roots.mjs"

const slash = (p) => String(p ?? "").replace(/\\/g, "/")
// `readingPack` 条目的四个角色 + 标准层。未登记的角色按 `doc` 归（旧行为落回同一个桶）。
const PACK_ROLES = ["doc", "standards", "target", "caller", "sibling"]

/** 解析 `absRoot` 项目声明的标准层根（根相对），筛出已入图的 standards 档。
 *  `declaration.mjs` 的静态闭包经 `memory/*` 达 `node:sqlite`，故**动态** import（与 `store.mjs` 同一条 W8 契约②）。
 *  取不到声明（无 manifest / 未声明 standards / 读失败）时返回 `[]` —— 很多仓没有这一层，静默即可，不是错误。 */
async function standardsDocsForAsync(absRoot, byPath) {
  try {
    const { loadProjectDeclaration } = await import("./declaration.mjs")
    const decl = loadProjectDeclaration(absRoot)
    const roots = decl?.docRoot?.standards
    if (!Array.isArray(roots) || roots.length === 0) return []
    return standardsDocsOf(byPath, roots)
  } catch {
    return []
  }
}

/** 解析项目的**层上下文**（`docRoot` 声明投影）：`{ layerTable, layers }`。
 *  `layers` = `docLayers(decl)` 回执（按声明根配对的兄弟层表需要它）；`layerTable` = 前缀→层查表。
 *  无声明 / 读失败 / 全 `null` ⇒ `null`（下游回落）。 */
export async function resolveLayerContext(absRoot) {
  try {
    const { loadProjectDeclaration, docLayers } = await import("./declaration.mjs")
    const { layerTableOf } = await import("./doc-graph/doc-types.mjs")
    const decl = loadProjectDeclaration(absRoot)
    const layers = docLayers(decl)
    const layerTable = layerTableOf(layers)
    return layerTable ? { layerTable, layers } : null
  } catch {
    return null
  }
}

/** One external operation's per-root sync/db lease. Never shared across operations. */
export function createGraphLease(syncGraphImpl = null) {
  const entries = new Map()
  let syncGraph = syncGraphImpl
  return {
    async sync(root, options) {
      const absRoot = resolve(String(root))
      const key = normKey(absRoot)
      if (entries.has(key)) return entries.get(key)
      if (!syncGraph) ({ syncGraph } = await import("./doc-graph/store.mjs"))
      const result = syncGraph(absRoot, options)
      entries.set(key, result)
      return result
    },
    close() {
      for (const result of entries.values()) {
        try { result?.db?.close() } catch { /* graph cleanup cannot affect the answer */ }
      }
      entries.clear()
    },
  }
}

/**
 * 改进点 1（2026-11-30）：2–4 级解析命中多候选时，context / impact / refs 三入口共用的拒绝文。
 * 展开错候选的输出看起来完整、实际查错对象，比多一轮精确重查贵得多（需求 F4 契约修订）。
 */
function ambiguousText(action, query, resolved) {
  const top = resolved.candidates?.[0]
  const retry = top?.path
    ? `重查示例（按排序第 1 的候选，不是替你选）：repo_graph(action="${action}", query="${top.path}")`
    : "请传精确路径或精确符号名重查。"
  return [
    `repo_graph(${action})：${JSON.stringify(query)} 命中多个候选（匹配级别 ${resolved.matchTier}），未替你自动展开。`,
    formatAmbiguousNote(resolved.candidates),
    retry,
  ].join("\n")
}

/**
 * 动作 ① `context`：给定源码文件/符号/文档/关键词，返回「动笔前必读上下文包（Reading Pack）」。
 */
export async function queryContextPack(root, query, { maxColdFiles = 0, graphLease = null } = {}) {
  const absRoot = resolve(String(root ?? "."))
  if (!existsSync(absRoot)) throw new Error(`repo_graph(context)：target 不存在：${absRoot}`)
  const { processDocPredicate } = await import("./doc-graph/process-docs.mjs")
  const isProc = processDocPredicate(absRoot)
  const ownLease = graphLease ? null : createGraphLease()
  const lease = graphLease ?? ownLease
  try {
    const { db, notProject, fileCount, skippedCold } = await lease.sync(absRoot, { maxColdFiles })
    // 项目闸（批 #245）：不在任何项目里 ⇒ 不建图也不答，给可见拒因而不是空输出。
    if (notProject || !db) return { ok: false, notProject: !!notProject, skippedCold: !!skippedCold, fileCount, readingPack: [], text: "" }
    const layerTable = (await resolveLayerContext(absRoot))?.layerTable ?? null
    const resolved = resolveTargetInDb(db, query, isProc, { layerTable })
    if (resolved.kind === "empty") {
      throw new Error("repo_graph(context)：query 缺失（请传源码路径、符号名、文档路径或关键词）")
    }
    if (resolved.kind === "path-miss") {
      // 路径形 query 且图里没有（2026-12-15 · 台账 #260）：分流两条真话。resolver 是纯 DB 函数，
      // 只知道「图里无」；盘上有、图里没有 = 图可能过期（重建即愈）；盘上也没有 = 路径本身不存在
      // （同名候选帮拼写，不当答案交付 —— 与 `symbol` 面的近似名同一条纪律）。
      const absCand = isAbsolute(resolved.query) ? resolve(resolved.query) : resolve(absRoot, resolved.query)
      if (existsSync(absCand)) {
        return {
          ok: false,
          pathMiss: true,
          readingPack: [],
          text: `repo_graph(context)：${JSON.stringify(resolved.query)} 在盘上存在，但不在图谱库里 —— 图库可能过期，先跑 \`graph rebuild\`（或重开 CLI 让它懒增量）再查。`,
        }
      }
      const candNote = resolved.candidates?.length
        ? `\n图内同名候选（**不是**你传的那个路径，确认拼写或传候选路径重查）：${resolved.candidates.map((c) => c.path).join(" · ")}${resolved.candidatesTruncated ? `；另有 ${resolved.candidatesTruncated} 档未列出` : ""}`
        : "\n图内无同名候选 —— 这条路径在本仓既不在图上也不在盘上。"
      return {
        ok: false,
        pathMiss: true,
        readingPack: [],
        text: `repo_graph(context)：${JSON.stringify(resolved.query)} 形似路径但未命中——已查精确路径 ∥ 后缀 ∥ 子串 ∥ 符号 ∥ 文档候选词 ∥ 标题六面。${candNote}`,
      }
    }
    if (resolved.kind === "missing") {
      return {
        ok: false,
        readingPack: [],
        text: `repo_graph(context)：未在仓库（${fileCount} 档）中找到与 ${JSON.stringify(query)} 匹配的文件、导出符号或章节标题（文件路径 ∥ 导出符号 ∥ 文档章节标题三面已查）；本动作不查文档正文——正文检索用 \`doc_search(query=...)\`。可先调 action="overview" 查看全仓骨架。`,
      }
    }
    if (resolved.kind === "ambiguous") {
      return { ok: false, ambiguous: true, readingPack: [], text: ambiguousText("context", query, resolved) }
    }

    const { file, byPath, matchedSymbol, matchedHeading, matchedDocToken, otherCandidates, otherCandidatesTruncated } = resolved
    const pack = file.kind === "doc"
      ? buildDocContextPack(db, file, byPath, isProc, await resolveLayerContext(absRoot))
      : buildCodeContextPack(db, file, byPath, matchedSymbol, isProc, await standardsDocsForAsync(absRoot, byPath), await resolveLayerContext(absRoot))
    const notes = []
    if (matchedHeading) notes.push(`> 命中章节：${matchedHeading.title} (L${matchedHeading.line})`)
    // 候选词命中必须自报身份：它答的是「哪份文档谈到这个词」，**不是**「符号定义在这里」。
    // 两者混作一谈会让人拿文档当定义档去改代码。
    if (matchedDocToken) notes.push(`> 命中文档候选词：${matchedDocToken.token}（${file.path} L${matchedDocToken.line}）—— 这是反引号里的候选 token，不是符号定义档`)
    const candNote = formatOtherCandidatesNote(otherCandidates, otherCandidatesTruncated)
    if (candNote) notes.push(candNote)
    if (notes.length > 0) {
      const nl = pack.text.indexOf("\n")
      const block = notes.join("\n")
      pack.text = nl >= 0 ? `${pack.text.slice(0, nl)}\n${block}${pack.text.slice(nl)}` : `${pack.text}\n${block}`
      if (otherCandidates?.length) pack.otherCandidates = otherCandidates
    }
    return pack
  } finally {
    ownLease?.close()
  }
}

/**
 * 动作 ② `impact`：改签名、删文件、重构前的全仓 1–2 跳影响面分析（源码 + 文档 + 测试）。
 */
export async function queryImpact(root, query, { depth = 2 } = {}) {
  const absRoot = resolve(String(root ?? "."))
  if (!existsSync(absRoot)) throw new Error(`repo_graph(impact)：target 不存在：${absRoot}`)
  const maxDepth = Math.max(1, Math.min(4, Number(depth) || 2))
  const { processDocPredicate } = await import("./doc-graph/process-docs.mjs")
  const isProc = processDocPredicate(absRoot)
  const { syncGraph } = await import("./doc-graph/store.mjs")
  const { db, notProject } = syncGraph(absRoot)
  // 项目闸（批 #245）：与 `context` 同一份措辞，不在这里就地再写一句。
  if (notProject || !db) return notProjectText(absRoot, "impact")
  try {
    const resolved = resolveTargetInDb(db, query, isProc, { layerTable: (await resolveLayerContext(absRoot))?.layerTable ?? null })
    if (resolved.kind === "ambiguous") return ambiguousText("impact", query, resolved)
    if (resolved.kind !== "file") {
      return `repo_graph(impact)：未找到与 ${JSON.stringify(query)} 匹配的文件或导出符号。`
    }
    const { file, byPath, otherCandidates, otherCandidatesTruncated } = resolved
    const visited = new Set([file.path])
    let frontier = [file.path]
    const impactedCode = []
    const impactedTests = []
    const impactedDocs = new Map()

    for (let hop = 1; hop <= maxDepth; hop++) {
      const next = []
      for (const cur of frontier) {
        const rev = db.prepare(
          "SELECT src, kind, MAX(detail) AS detail, MIN(line) AS line, group_concat(NULLIF(symbol, ''), ',') AS symbols FROM edges WHERE dst = ? AND state = 'ok' GROUP BY src, kind",
        ).all(cur)
        for (const e of rev) {
          const sf = byPath.get(e.src)
          if (!sf) continue
          if (sf.kind === "doc") {
            if (!isProc(sf.path) && !impactedDocs.has(sf.path)) {
              impactedDocs.set(sf.path, { path: sf.path, lines: sf.lines, hop, via: basename(cur), kind: e.kind })
            }
            continue
          }
          if (visited.has(sf.path)) continue
          visited.add(sf.path)
          if (sf.kind === "test") impactedTests.push({ path: sf.path, lines: sf.lines, hop, via: basename(cur) })
          else {
            impactedCode.push({ path: sf.path, lines: sf.lines, hop, via: basename(cur), detail: e.symbols || e.detail })
            next.push(sf.path)
          }
        }
      }
      frontier = next
      if (frontier.length === 0) break
    }

    const note = formatOtherCandidatesNote(otherCandidates, otherCandidatesTruncated)
    const lines = [
      `[Impact · depth=${maxDepth}] ${file.path} (${file.lines} 行)`,
      ...(note ? [note] : []),
      `汇总：受影响源码 ${impactedCode.length} 档 · 受影响文档 ${impactedDocs.size} 档 · 关联测试 ${impactedTests.length} 档`,
      "",
      "受影响源码：",
      ...(impactedCode.length > 0
        ? [
            ...impactedCode.slice(0, 25).map((c) => fmtItem(c, `第${c.hop}跳 ← ${c.via}${c.detail ? ` [${c.detail}]` : ""}`)),
            ...truncNote(impactedCode.length, Math.min(25, impactedCode.length), "受影响源码尚有"),
          ]
        : ["  - （无）"]),
      "",
      "受影响权威文档（同轮核对更新）：",
      ...(impactedDocs.size > 0
        ? [
            ...[...impactedDocs.values()].slice(0, 15).map((d) => fmtItem(d, `第${d.hop}跳 · ${d.kind} ← ${d.via}`)),
            ...truncNote(impactedDocs.size, Math.min(15, impactedDocs.size), "受影响文档尚有"),
          ]
        : ["  - （无）"]),
      "",
      "关联测试（改后定向跑）：",
      ...(impactedTests.length > 0
        ? [
            ...impactedTests.slice(0, 15).map((t) => fmtItem(t, `第${t.hop}跳 ← ${t.via}`)),
            ...truncNote(impactedTests.length, Math.min(15, impactedTests.length), "关联测试尚有"),
          ]
        : ["  - （无）"]),
    ]
    return lines.join("\n")
  } finally {
    try { db.close() } catch { /* ignore */ }
  }
}

/**
 * 动作 ③ `overview`：全仓架构骨架（按语言/类型分布 + 目录依赖 + Top Hub 源码 + 入口文件 + 文档枢纽）。
 */
export async function queryOverview(root, { maxColdFiles = 0, compact = false } = {}) {
  const absRoot = resolve(String(root ?? "."))
  if (!existsSync(absRoot)) throw new Error(`repo_graph(overview)：target 不存在：${absRoot}`)
  // 多项目父工作区（如 D:\teamcode 下挂多个子仓）：直接列子仓清单、**不建图**（需求 F4）。
  // 2026-12-13 项目闸（批 #245）：原来只有 compact 面走这条，完整面会给整个父目录建一张图 ——
  // 实测长出 72.4MB 且与子仓自己的图重复入图。现在两面同此：工作区根不是项目根，列清单即答案。
  const subs = discoverSubProjects(absRoot)
  if (subs.length > 0) {
    return [
      `[Repo Overview · Multi-Repo Workspace] 当前目录包含 ${subs.length} 个子项目：${subs.map((s) => s.name).join(" · ")}`,
      "查子项目骨架或模块上下文请显式传 `target`：`repo_graph(action=\"overview\"|\"context\"|\"outline\", target=\"<子项目路径>\")`。",
    ].join("\n")
  }
  const { processDocPredicate } = await import("./doc-graph/process-docs.mjs")
  const isProc = processDocPredicate(absRoot)
  const { syncGraph } = await import("./doc-graph/store.mjs")
  const { db, notProject, skippedCold } = syncGraph(absRoot, { maxColdFiles })
  // 项目闸（批 #245）：compact 面是会话启动大纲，那里给它一段拒因只是噪声 —— 与冷仓跳过同形（空串）；
  // 完整面给出可操作的两条出路。
  if (notProject) return compact ? "" : notProjectText(absRoot, "overview")
  if (skippedCold || !db) return ""
  try {
    const files = db.prepare("SELECT path, kind, lang, lines FROM files").all()
    const codeFiles = files.filter((f) => f.kind === "code")
    if (compact && codeFiles.length === 0) return ""
    const testFiles = files.filter((f) => f.kind === "test")
    const docFiles = files.filter((f) => f.kind === "doc" && !isProc(f.path))
    const docDistribution = buildDocDistribution(docFiles, (await resolveLayerContext(absRoot))?.layerTable ?? null)
    const langCounts = new Map()
    for (const f of codeFiles) langCounts.set(f.lang, (langCounts.get(f.lang) ?? 0) + 1)

    const impEdges = db.prepare("SELECT DISTINCT src, dst FROM edges WHERE kind = 'imports' AND state = 'ok'").all()
    const byPath = new Map(files.map((f) => [f.path, f]))
    const inboundCount = new Map()
    const dirDeps = new Map()
    for (const { src, dst } of impEdges) {
      const sf = byPath.get(src)
      const df = byPath.get(dst)
      if (!sf || !df || sf.kind !== "code" || df.kind !== "code") continue
      inboundCount.set(dst, (inboundCount.get(dst) ?? 0) + 1)
      const sd = dirname(src)
      const dd = dirname(dst)
      if (sd !== dd) {
        if (!dirDeps.has(sd)) dirDeps.set(sd, new Set())
        dirDeps.get(sd).add(dd)
      }
    }

    // 改进点 3（2026-11-30）：目录级循环依赖检测 —— DFS 三色找环（方向 = 依赖方向 src→dst）。
    // 架构审计最便宜的高价值读数：环会随时间悄悄长出来，纯罗列依赖不会指出来。
    const WHITE = 0, GRAY = 1, BLACK = 2
    const color = new Map()
    const cycles = []
    const dfsPath = []
    const dfs = (node) => {
      color.set(node, GRAY)
      dfsPath.push(node)
      for (const nxt of [...(dirDeps.get(node) ?? [])].sort()) {
        const c = color.get(nxt) ?? WHITE
        if (c === WHITE) dfs(nxt)
        else if (c === GRAY) {
          const at = dfsPath.indexOf(nxt)
          if (at >= 0) cycles.push([...dfsPath.slice(at), nxt])
        }
      }
      dfsPath.pop()
      color.set(node, BLACK)
    }
    for (const d of [...dirDeps.keys()].sort()) {
      if ((color.get(d) ?? WHITE) === WHITE) dfs(d)
    }

    const hubs = [...inboundCount.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 12)
      .map(([p, n]) => ({ path: p, lines: byPath.get(p)?.lines ?? 0, count: n }))

    const entries = codeFiles
      .filter((f) => !inboundCount.has(f.path))
      .sort((a, b) => a.path.localeCompare(b.path))
      .slice(0, 10)

    const langSummary = [...langCounts.entries()].sort((a, b) => b[1] - a[1]).map(([l, n]) => `${l}:${n}`).join(" · ")
    const lines = [
      `[Repo Overview] 源码 ${codeFiles.length} 档（${langSummary || "无"}）· 测试 ${testFiles.length} 档 · 权威文档 ${docFiles.length} 档`,
      "",
      ...formatDocDistribution(docDistribution),
      "",
      "Top Hub 源码文件（被导入最多）：",
      ...(hubs.length > 0 ? hubs.map((h) => fmtItem(h, `被 ${h.count} 档导入`)) : ["  - （无）"]),
      "",
      "目录级依赖（前 15 组）：",
      ...(dirDeps.size > 0
        ? [...dirDeps.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(0, 15).map(([d, set]) => `  - ${d}/ → ${[...set].sort().slice(0, 6).join("/, ")}/`)
        : ["  - （无跨目录依赖）"]),
      "",
      "循环依赖（目录级）：",
      ...(cycles.length > 0
        ? [
            ...cycles.slice(0, 8).map((c) => `  - ⚠ ${c.join(" → ")}`),
            ...(cycles.length > 8 ? [`  - …（尚有 ${cycles.length - 8} 个环未列出，共 ${cycles.length} 个）`] : []),
          ]
        : ["  - 无（目录依赖有向无环 ✅）"]),
      "",
      "入口文件（无仓内上游导入）：",
      ...(entries.length > 0 ? entries.map((e) => fmtItem(e)) : ["  - （无）"]),
      "",
      "提示：对任意关注文件或符号调用 `repo_graph(action=\"context\", query=\"<路径或符号>\")` 即可拿完整必读上下文包。",
    ]
    if (compact) {
      return [
        `[Repo Overview] 源码 ${codeFiles.length} 档（${langSummary || "无"}）· 测试 ${testFiles.length} 档 · 权威文档 ${docFiles.length} 档`,
        ...formatDocDistribution(docDistribution, { compact: true }),
        ...(hubs.length > 0 ? ["Top Hub：" + hubs.slice(0, 8).map((h) => `${h.path} (${h.count})`).join(", ")] : []),
        ...(dirDeps.size > 0 ? ["目录依赖：" + [...dirDeps.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(0, 8).map(([d, set]) => `${d}/→${[...set].sort().slice(0, 3).join("/")}`).join(" ; ")] : []),
        `循环依赖：${cycles.length === 0 ? "无 ✅" : cycles.slice(0, 3).map((c) => c.join("→")).join(" ; ") + (cycles.length > 3 ? `（共 ${cycles.length} 个）` : "")}`,
        "详查任意模块上下文包：`repo_graph(action=\"context\", query=\"<路径或符号>\")`；扫文档章节树：`repo_graph(action=\"outline\", glob=\"docs/**/*.md\")`。",
      ].join("\n")
    }
    return lines.join("\n")
  } finally {
    try { db.close() } catch { /* ignore */ }
  }
}

/**
 * 动作 ④ `refs`：查看某文件/文档的全部出入引用与断链（替代旧版 forward/reverse）。
 */
export async function queryRefs(root, query, { edgeType = "", offset = 0, pageSize = 40 } = {}) {
  const absRoot = resolve(String(root ?? "."))
  if (!existsSync(absRoot)) throw new Error(`repo_graph(refs)：target 不存在：${absRoot}`)
  // 改进点 2（2026-11-30）：edgeType 按 kind 过滤 + offset 翻页 —— 大档出边几十条时逐页取全，
  // 不再「报了数却拿不到」。断链是 state 不是 kind，随输出行标注，不设 edgeType=missing。
  const LEGAL_EDGE_TYPES = ["imports", "code-cites", "doc-covers", "doc-cites", "doc-symbol"]
  const wantType = String(edgeType ?? "").trim()
  if (wantType && !LEGAL_EDGE_TYPES.includes(wantType)) {
    throw new Error(`repo_graph(refs)：edgeType 非法（${JSON.stringify(wantType)}）——取值 ∈ {${LEGAL_EDGE_TYPES.join(", ")}}`)
  }
  const pageOffset = Math.max(0, Math.floor(Number(offset) || 0))
  const pageSizeN = Math.max(10, Math.min(200, Math.floor(Number(pageSize) || 40)))
  const { processDocPredicate } = await import("./doc-graph/process-docs.mjs")
  const isProc = processDocPredicate(absRoot)
  const { syncGraph } = await import("./doc-graph/store.mjs")
  const { db, notProject } = syncGraph(absRoot)
  // 项目闸（批 #245）：与 `context` 同一份措辞。
  if (notProject || !db) return notProjectText(absRoot, "refs")
  try {
    // 层表解析一次（同时服务候选排序与迁移候选的「同一文档类型根」判据，不各自解析两次）
    const refLayerTable = (await resolveLayerContext(absRoot))?.layerTable ?? null
    const resolved = resolveTargetInDb(db, query, isProc, { layerTable: refLayerTable })
    if (resolved.kind === "ambiguous") return ambiguousText("refs", query, resolved)
    if (resolved.kind !== "file") {
      return `repo_graph(refs)：未找到与 ${JSON.stringify(query)} 匹配的文件或导出符号。`
    }
    const { file, otherCandidates, otherCandidatesTruncated } = resolved
    const typeSql = wantType ? " AND kind = ?" : ""
    const typeArgs = wantType ? [file.path, wantType] : [file.path]
    const outEdges = db.prepare(`SELECT dst, kind, detail, line, state, symbol FROM edges WHERE src = ?${typeSql} ORDER BY kind, dst`).all(...typeArgs)
    const inEdges = db.prepare(`SELECT src, kind, detail, line, state, symbol FROM edges WHERE dst = ?${typeSql} ORDER BY kind, src`).all(...typeArgs)
    const docFiles = outEdges.some((e) => e.state === "missing")
      ? db.prepare("SELECT path, kind FROM files WHERE kind = 'doc'").all()
      : []
    const note = formatOtherCandidatesNote(otherCandidates, otherCandidatesTruncated)
    const nextHint = (label, list) =>
      list.length > pageOffset + pageSizeN
        ? `续读：offset=${pageOffset + pageSizeN}${wantType ? ` · edgeType=${wantType}` : ""}（${label}）`
        : ""

    const lines = [
      `[Refs] ${file.path} (${file.lines} 行 · 出边 ${outEdges.length} · 入边 ${inEdges.length}${wantType ? ` · edgeType=${wantType}` : ""}${pageOffset > 0 ? ` · offset=${pageOffset}` : ""})`,
      ...(note ? [note] : []),
      "",
      "被谁引用（入边）：",
      ...(inEdges.length === 0
        ? ["  - （无）"]
        : pageOffset >= inEdges.length
          ? [`  - （offset=${pageOffset} 超出入边总数 ${inEdges.length}，调小 offset 回看）`]
          : [
              ...inEdges.slice(pageOffset, pageOffset + pageSizeN).map((e) => `  - ${e.src} (L${e.line}) --${e.kind}--> 本档${edgeLabel(e)}${e.state === "missing" ? " · missing" : ""}${e.state === "anchor-missing" ? " · [小节断链]" : ""}`),
              ...pageNote(inEdges.length, Math.min(pageOffset + pageSizeN, inEdges.length), "入边尚有", nextHint("入边", inEdges)),
            ]),
      "",
      "本档引用了谁（出边）：",
      ...(outEdges.length === 0
        ? ["  - （无）"]
        : pageOffset >= outEdges.length
          ? [`  - （offset=${pageOffset} 超出出边总数 ${outEdges.length}，调小 offset 回看）`]
          : [
              ...outEdges.slice(pageOffset, pageOffset + pageSizeN).map((e) => {
                const candidate = e.state === "missing" ? uniqueMigrationCandidate(e.dst, docFiles, refLayerTable) : ""
                // 节级断链（anchor-missing）与文件级断链（missing）分开标：前者目标档在盘上、只是锚点验不到，
                // 所以**不给**「疑似迁移候选」（那是档被改名/挪走时的提示，对锚点失效无意义）。
                return `  - 本档 (L${e.line}) --${e.kind}--> ${e.dst}${edgeLabel(e)}${e.state === "missing" ? " · [断链 missing]" : ""}${e.state === "anchor-missing" ? " · [小节断链]" : ""}${candidate ? ` · 疑似迁移候选：${candidate}` : ""}`
              }),
              ...pageNote(outEdges.length, Math.min(pageOffset + pageSizeN, outEdges.length), "出边尚有", nextHint("出边", outEdges)),
            ]),
    ]
    return lines.join("\n")
  } finally {
    try { db.close() } catch { /* ignore */ }
  }
}

/**
 * 动作 ⑥ `symbol`：「谁定义了这个符号、谁在用它」——2026-11-29 与符号级边同批落地。
 *
 * 只查 `edges.symbol` 与 `exports.symbol` 两列（`detail` 是给人读的原文，不作符号查询面）：
 * P0-1 拆行后「谁用了符号 X」正是这条边的形状，而 `refs` 只答到「哪个档引用了哪个档」。
 *
 * 查不到时给子串候选而**不**把候选当成答案：近似名是另一个符号，拿它交付就是把拼写错误
 * 伪装成命中（业务门：前置条件不成立就报不成立，不自动建一条父记录）。
 */
export async function querySymbol(root, query) {
  const absRoot = resolve(String(root ?? "."))
  if (!existsSync(absRoot)) throw new Error(`repo_graph(symbol)：target 不存在：${absRoot}`)
  const name = String(query ?? "").trim()
  if (!name) throw new Error("repo_graph(symbol)：query 缺失 —— 传一个导出符号名（例如 pingParentChannel）")
  const { syncGraph } = await import("./doc-graph/store.mjs")
  const { db, notProject } = syncGraph(absRoot)
  // 项目闸（批 #245）：与 `context` 同一份措辞。
  if (notProject || !db) return notProjectText(absRoot, "symbol")
  try {
    const defs = db.prepare("SELECT file, symbol FROM exports WHERE symbol = ? ORDER BY file").all(name)
    const uses = db.prepare("SELECT src, kind, line, state, symbol FROM edges WHERE symbol = ? ORDER BY kind, src").all(name)
    if (defs.length === 0 && uses.length === 0) {
      const near = db.prepare("SELECT DISTINCT symbol FROM exports WHERE symbol LIKE ? ORDER BY symbol LIMIT 8").all(`%${name}%`)
      return [
        `[Symbol] ${name}：无命中（exports.symbol 与 edges.symbol 都没有这个符号，可能不是本仓导出符号，或拼写不同）。`,
        ...(near.length
          ? [`近似名（子串命中，**不是**同一符号，不当作答案）：${near.map((r) => r.symbol).join(" · ")}`, "确认拼写后再查一次；模糊命中的边不在这里列出，以免被读成「这个符号被这些档用着」。"]
          : ["近似名：无（exports 表里没有含该子串的符号）。"]),
      ].join("\n")
    }
    const importers = uses.filter((e) => e.kind === "imports")
    const docRefs = uses.filter((e) => e.kind.startsWith("doc-"))
    const others = uses.filter((e) => e.kind !== "imports" && !e.kind.startsWith("doc-"))
    const srcFiles = new Set(uses.map((e) => e.src))
    const lines = [
      `[Symbol] ${name}（定义 ${defs.length} 档 · 用到它的档 ${srcFiles.size} · 边 ${uses.length} 条）`,
      "",
      "定义（exports 表）：",
      ...(defs.length > 0 ? defs.slice(0, 20).map((d) => `  - ${d.file}`) : ["  - （未登记为导出符号 —— 只出现在边里）"]),
      ...truncNote(defs.length, Math.min(20, defs.length), "定义档尚有"),
      "",
      "谁在用它（源码导入）：",
      ...(importers.length > 0 ? importers.slice(0, 40).map((e) => `  - ${e.src} (L${e.line})${e.state === "missing" ? " · missing" : ""}`) : ["  - （无）"]),
      ...truncNote(importers.length, Math.min(40, importers.length), "导入方尚有"),
    ]
    if (docRefs.length > 0) {
      lines.push("", "哪些文档提到它：", ...docRefs.slice(0, 20).map((e) => `  - ${e.src} (L${e.line}) --${e.kind}-->`), ...truncNote(docRefs.length, Math.min(20, docRefs.length), "文档尚有"))
    }
    if (others.length > 0) {
      lines.push("", "其他边：", ...others.slice(0, 20).map((e) => `  - ${e.src} (L${e.line}) --${e.kind}--> ${e.dst}`), ...truncNote(others.length, Math.min(20, others.length), "其他边尚有"))
    }
    lines.push("", "改这个符号之前：先读上面每个定义档与导入方（`read` 整档），再用 `repo_graph(action=\"impact\", query=\"<定义档>\")` 看反向影响面。")
    return lines.join("\n")
  } finally {
    try { db.close() } catch { /* ignore */ }
  }
}

/**
 * Harness 主动护栏专用接口（供 `agent/planning-step.mjs` 本地快速调用，~5–15ms，永不抛异常）：
 * 根据本回合已接触的源码文件或 `repo_graph(context)` 登记的必读清单，对照 `fullReadFiles`，
 * 返回尚未整档 `read` 的高关联需求/设计档、上游调用方与同级兄弟模块。
 */
export async function getMissingReadingPack(root, { targetFiles = [], fullReadFiles = new Set(), pinnedPack = [], graphLease = null, diagnostics = null } = {}) {
  let ownLease = null
  // 诊断出流口（需求 F8「给出可见降级说明」）：`null` 这个返回值同时承担「确实没有关联面」与「图没用成」
  // 两种含义，关心原因的调用方据此分不清两者。传一个对象进来，这里只在**图不可用**时填它（一次同步两个答案，
  // 不让调用方为了问原因再同步一次）。
  const note = (patch) => { if (diagnostics && typeof diagnostics === "object") Object.assign(diagnostics, patch) }
  try {
    if (!root || !existsSync(root)) {
      note({ available: false, reason: "root-missing" })
      return null
    }
    const absRoot = resolve(String(root))
    const readSet = new Set()
    for (const p of fullReadFiles) {
      const k = normKey(p)
      if (!k) continue
      readSet.add(k)
      const absP = isAbsolute(String(p)) ? resolve(String(p)) : resolve(absRoot, String(p))
      readSet.add(normKey(absP))
    }
    // 每个目标各留一份**分角色**的有序清单。`readingPack` 在单个目标内部已经排过序
    // （文档打分、兄弟模块亲和、`docPriorityRank` 都在 `context-pack.mjs` 完成）——
    // 所以这里不重新发明排序，只决定**多个目标之间怎么合并**。
    // 旧实现把它们串成一条队列再从头截，于是 target#1 单独就填满全部格位（实测 N=1 得 8/10 行，
    // N≥4 新增恒为 0）。改成按轮次交替取，「每个目标保底 1 格」自然成立。
    const groups = []
    const newGroup = () => ({ doc: [], standards: [], target: [], caller: [], sibling: [] })
    let sawAny = false
    const addTo = (group, item, subRoot) => {
      if (!item?.path) return
      const absItem = isAbsolute(item.path) ? resolve(item.path) : resolve(subRoot, item.path)
      const displayPath = slash(relative(absRoot, absItem)) || item.path
      const kDisplay = normKey(displayPath)
      const kSub = normKey(item.path)
      const kAbs = normKey(absItem)
      if (readSet.has(kDisplay) || readSet.has(kSub) || readSet.has(kAbs)) return
      sawAny = true
      const role = PACK_ROLES.includes(item.role) ? item.role : "doc"
      group[role].push({ path: displayPath, lines: item.lines ?? 0, role: item.role })
    }

    // `pinnedPack`（显式 `repo_graph(context)` 登记的必读清单）单列一组排在首位：
    // 轮转从它开始 ⇒ 四类格位都 pinned 优先、目标补足；但只有**文档格**把 pinned 单列（`PACK_PINNED_DOCS`），
    // 所以「每个目标保底一格」只在文档那一面字面成立，目标/调用方/兄弟三类在 pinned 非空时会被挤占。
    const pinnedGroup = newGroup()
    pinnedGroup.pinned = true // 显式登记的必读清单单列 `PACK_PINNED_DOCS` 格，不与目标抢位置（见 `missingDocs` 处注释）
    for (const item of pinnedPack) addTo(pinnedGroup, item, absRoot)
    groups.push(pinnedGroup)

    const targets = [...new Set(targetFiles.filter(Boolean))].slice(0, MAX_PACK_TARGETS)
    if (targets.length > 0) {
      const lease = graphLease ?? (ownLease = createGraphLease())
      let skipped = 0
      let coldFileCount = null
      for (const t of targets) {
        const subRoot = resolveProjectRootForFile(t, absRoot)
        const absT = isAbsolute(String(t)) ? resolve(String(t)) : resolve(absRoot, String(t))
        const relInSub = slash(relative(subRoot, absT))
        const q = relInSub && !relInSub.startsWith("..") ? relInSub : t
        const res = await queryContextPack(subRoot, q, { maxColdFiles: 2500, graphLease: lease })
        // 项目闸（批 #245）：**这里静默**，不置 `available:false`。被动通道是「无开关、每次搜索都跑」的，
        // 而非项目目录是常态不是故障 —— 在临时目录与草稿目录里每次搜索都讲一段「去声明它」，等于把讲座
        // 塞进最普通的操作。同文件既有先例就是静默：`read` 的图谱头对落 `unlayered` 的文档档不出头。
        // 拒因只给显式调用（六动作），那里是用户主动问图谱要东西，欠他一个答案。
        if (res?.notProject || res?.skippedCold) {
          if (res?.skippedCold) { skipped++; coldFileCount = coldFileCount ?? res.fileCount ?? null }
          continue
        }
        if (res?.ok && Array.isArray(res.readingPack)) {
          const g = newGroup()
          for (const item of res.readingPack) addTo(g, item, subRoot)
          groups.push(g)
        }
      }
      // 全部目标都因冷仓被跳过 ⇒ 图没用成；否则图能用，`null` 就是「确实没有关联面」。
      // 项目闸跳过的目标不计入 `skipped`、也不置任何 reason（需求 F3：被动通道对「不在项目里」
      // 静默 —— 冷仓的出路是建图、非项目的出路是声明，两者都不该出现在被动面上；同文件既有先例
      // = `read` 图谱头对 `unlayered` 文档档不出头。评审轮次 1 🔴#1∥#2：`notProjectCount` 未声明
      // 曾致被动面四链全断，整支删除即修复）。
      note(skipped >= targets.length
        ? { available: false, reason: "cold-skipped", fileCount: coldFileCount }
        : { available: true })
    }

    if (!sawAny) return null

    // 轮转取：第 r 轮让每个目标各出它第 r 个该角色条目。同一路径在多目标重复出现时只保留
    // 最先被取到的那次（`seen` 全局一份、跨角色也去重，先取的胜出）。
    const seen = new Set()
    const pick = (role, n, onlyPinned = null) => {
      const lists = groups.filter((g) => (onlyPinned === null ? true : Boolean(g.pinned) === onlyPinned)).map((g) => g[role] ?? [])
      const maxLen = lists.reduce((m, l) => Math.max(m, l.length), 0)
      const out = []
      for (let r = 0; r < maxLen && out.length < n; r++) {
        for (const l of lists) {
          const it = l[r]
          if (!it) continue
          const k = normKey(it.path)
          if (seen.has(k)) continue
          seen.add(k)
          out.push(it)
          if (out.length >= n) break
        }
      }
      return out
    }

    // 标准层（role="standards"）与需求/设计档同归 `missingDocs`：对护栏消费者它们都是「动笔前该读的
    // 权威文档」。标准层先取并占一格保底 —— 它排在需求/设计档之后，若按顺序截会被几份 design 全挤掉
    // （实测本仓 planning-step.mjs 正是如此），而它恰恰是最容易整个被漏掉、又必须读的一层。
    // 文档格由三段构成：pinned 独享 `PACK_PINNED_DOCS` 格（不与目标抢）+ 每个目标保底一格 + 标准层保底一格。
    // 假设让 pinned 挤进同一条轮转，成本会全落在**最后一个**目标上 —— 实测 pinned=2 时第 4 个
    // 跳域目标的设计档被挤掉，「每个目标保底一格」这句话就不成立了。
    const pinnedDocs = pick("doc", PACK_PINNED_DOCS, true)
    // 标准层那一格的来源按「pinned 优先、目标兜底」取：只取目标组会把 pinned 里显式登记的标准层
    // 整条丢掉（`addTo` 会把它记进 pinned 组，`pick(..., false)` 再也看不到它）。全程最多 1 格。
    const pinnedStd = pick("standards", 1, true)
    const stdDocs = pinnedStd.length > 0 ? pinnedStd : pick("standards", 1, false)
    // pinned 只取 `PACK_PINNED_DOCS` 格：`PACK_DOCS` 恰好等于「每目标 1 + 标准层 1 + pinned 预留」
    // （`PACK_DOCS = PACK_DOCS_MIN + PACK_PINNED_DOCS`），余量为零。让溢出继续抢格就等于用
    // 「上一轮登记的旧清单」顶掉「本轮目标的所属设计档」—— 实测 pinned=3 起目标就开始掉格、
    // pinned=6 时目标文档整列归零，那条「每个目标保底一格」直接失效。
    // 溢出也**不静默丢掉**：数出被截份数交给 `graphMissingRows` 报（P1-5 输出诚实性）。
    const docBudget = Math.max(0, PACK_DOCS - stdDocs.length)
    const targetDocs = pick("doc", Math.max(0, docBudget - pinnedDocs.length), false)
    const missingDocs = [...pinnedDocs, ...targetDocs, ...stdDocs]
    const pinnedTruncated = Math.max(0, pinnedGroup.doc.length - pinnedDocs.length)
    const missingTargets = pick("target", PACK_TARGETS_OUT)
    const missingCallers = pick("caller", PACK_CALLERS)
    const missingSiblings = pick("sibling", PACK_SIBLINGS)
    if (missingDocs.length + missingTargets.length + missingCallers.length + missingSiblings.length === 0) return null
    return { missingDocs, missingTargets, missingCallers, missingSiblings, pinnedTruncated }
  } catch (error) {
    note({ available: false, reason: "error", message: error?.message || String(error) })
    return null
  } finally {
    ownLease?.close()
  }
}

// 后缀清单与 `doc-graph/md-parsers.mjs` 的 `DOC_PATH_RE` 同口径（同一张扩展名表的投影；扩展名表的真源
// 是 `code-parsers.mjs` 的 `CODE_EXTENSIONS` ∥ `DOC_EXTENSIONS`）—— 这里漏一个，
// 用户口述那个扩展名的路径就不会预热图谱（评审 33818822 第 1 轮 🟡#1）。
const INPUT_PATH_RE = /(?:^|[\s`"'(\[（【：:,，])([A-Za-z0-9_.\-][A-Za-z0-9_.\-/]*\.(?:mjs|cjs|js|jsx|ts|tsx|py|cs|go|rs|sql|c|h|cc|cpp|cxx|hpp|hxx|java|md))(?=$|[\s`"')\]）】。，,；;:?])/gu
const INPUT_SYMBOL_RE = /`([A-Za-z_][A-Za-z0-9_]{3,60})`|\b([a-z][a-z0-9]+[A-Z][A-Za-z0-9_]{1,50}|[A-Z][a-z0-9]+[A-Z][A-Za-z0-9_]{1,50}|[a-z][a-z0-9]+_[a-z0-9_]{2,50})\b/g
const INPUT_STOPWORDS = new Set(["true", "false", "null", "undefined", "async", "await", "return", "const", "function", "class", "import", "export"])

/** 从用户输入文本中提取高信噪比的文件路径与代码符号候选（供 Turn 0 开局规划零成本预热图谱）。 */
export function extractGraphQueryCandidates(text) {
  const s = String(text ?? "")
  if (!s.trim()) return []
  const out = []
  const seen = new Set()
  const add = (tok) => {
    const clean = String(tok ?? "").trim().replace(/^\.\//, "")
    if (!clean || clean.length < 3) return
    const key = clean.toLowerCase()
    if (seen.has(key) || INPUT_STOPWORDS.has(key)) return
    seen.add(key)
    out.push(clean)
  }
  INPUT_PATH_RE.lastIndex = 0
  let m
  while ((m = INPUT_PATH_RE.exec(s)) !== null) {
    if (!m[1].startsWith("http:") && !m[1].startsWith("https:")) add(m[1])
  }
  INPUT_SYMBOL_RE.lastIndex = 0
  while ((m = INPUT_SYMBOL_RE.exec(s)) !== null) {
    add(m[1] || m[2])
  }
  return out.slice(0, 6)
}

/**
 * Turn 0 开局规划专用预热接口（永不抛异常）：
 * 从用户输入中提取明确提及的源码路径或导出符号，在本地图谱中解析出 ≤2 个精确命中，
 * 返回尚未读过的必读包（需求/设计档 + 目标源码 + 1跳上游 + 同级兄弟），让模型第 1 轮就能并发整档 `read`。
 */
export async function getTurnZeroGraphPack(root, inputText, fullReadFiles = new Set()) {
  const lease = createGraphLease()
  try {
    if (!root || !existsSync(root)) return null
    const absRoot = resolve(String(root))
    const candidates = extractGraphQueryCandidates(inputText)
    if (candidates.length === 0) return null

    // 确定待查项目根：单项目仓查自身；多项目父工作区优先查用户输入点名的子仓（否则取前 3 个子仓）
    const subs = discoverSubProjects(absRoot)
    const inputLow = String(inputText ?? "").toLowerCase()
    const searchRoots = subs.length > 0
      ? (() => {
          const mentioned = subs.filter((s) => inputLow.includes(s.name.toLowerCase()))
          return (mentioned.length > 0 ? mentioned : subs.slice(0, 3)).map((s) => s.root)
        })()
      : [absRoot]

    const matchedAbsPaths = []
    for (const projRoot of searchRoots) {
      if (matchedAbsPaths.length >= 2) break
      const { processDocPredicate } = await import("./doc-graph/process-docs.mjs")
      const isProc = processDocPredicate(projRoot)
      const { db, skippedCold } = await lease.sync(projRoot, { maxColdFiles: 2500 })
      if (skippedCold || !db) continue
      const layerTable = (await resolveLayerContext(projRoot))?.layerTable ?? null
      for (const q of candidates) {
        if (matchedAbsPaths.length >= 2) break
        const resolved = resolveTargetInDb(db, q, isProc, { layerTable })
        // Turn 0 仅采纳高置信度命中（exact / suffix / symbol），不采纳宽泛 substring / tokens
        if (resolved.kind === "file" && (resolved.matchTier === "exact" || resolved.matchTier === "suffix" || resolved.matchTier === "symbol") && resolved.file?.path) {
          const absHit = resolve(projRoot, resolved.file.path)
          if (!matchedAbsPaths.includes(absHit)) matchedAbsPaths.push(absHit)
        }
      }
    }
    if (matchedAbsPaths.length === 0) return null
    return await getMissingReadingPack(absRoot, { targetFiles: matchedAbsPaths, fullReadFiles, graphLease: lease })
  } catch {
    return null
  } finally {
    lease.close()
  }
}

/**
 * 工具边界（`edit` / `apply_patch` / `hashline_edit` / `write`）轻量一次性软提示（永不抛异常）：
 * 当模型刚刚修改了仓内源码文件、且存在尚未整档 `read` 的直接关联权威文档或 1 跳上游调用方时，
 * 返回 2–4 行紧凑提示并去重登记（同一路径每会话最多提醒一次），覆盖主代理、所有子代理与短任务。
 */
export async function getEditGraphNote(root, editedFiles = [], fullReadFiles = new Set(), alreadyNoted = new Set()) {
  try {
    if (!root || !existsSync(root) || !Array.isArray(editedFiles) || editedFiles.length === 0) return null
    const missing = await getMissingReadingPack(root, { targetFiles: editedFiles, fullReadFiles })
    if (!missing) return null
    const freshDocs = missing.missingDocs.filter((x) => !alreadyNoted.has(normKey(x.path))).slice(0, 2)
    const freshCallers = missing.missingCallers.filter((x) => !alreadyNoted.has(normKey(x.path))).slice(0, 3)
    if (freshDocs.length === 0 && freshCallers.length === 0) return null
    const notedKeys = []
    const fmt = (arr) => arr.map((x) => `${x.path}${x.lines ? ` (${x.lines}行)` : ""}`).join("、")
    const lines = ["[repo_graph 提醒] 本次修改的源码关联以下尚未整档 `read` 的关键上下文："]
    if (freshDocs.length > 0) {
      lines.push(`  - 所属需求/设计：${fmt(freshDocs)}`)
      for (const x of freshDocs) notedKeys.push(normKey(x.path))
    }
    if (freshCallers.length > 0) {
      lines.push(`  - 直接上游调用方：${fmt(freshCallers)}`)
      for (const x of freshCallers) notedKeys.push(normKey(x.path))
    }
    lines.push("请核对未遗漏调用方或偏离既有设计（可调 `repo_graph(action=\"context\")` 查看完整上下游与测试）。")
    return { text: lines.join("\n"), notedKeys }
  } catch {
    return null
  }
}
