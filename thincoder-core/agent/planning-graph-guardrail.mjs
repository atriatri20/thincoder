/**
 * agent/planning-graph-guardrail.mjs — 规划步的**图谱护栏面**（2026-12-03 批，台账 #135 拆出）。
 *
 * 职责 = 谁算图谱种子、被动待发位怎么置、未读清单怎么收敛与注入。它只做本地快速查询
 * （`getMissingReadingPack` 自称 ~5–15ms，永不抛异常），从不阻断主循环。
 * 公开面由 `agent/planning-step.mjs` 原样再导出。拆分是行为不变的搬运。
 */
import { existsSync } from "node:fs"
import { isAbsolute, join, relative, resolve } from "node:path"

import { pushInject } from "../context.mjs"
// 未读包的行渲染器单源（`read` 侧的图谱头与这里的注入共用一个实现）。`doc-graph/format.mjs` 是纯函数档，
// 静态闭包不达 `node:sqlite`，故可以静态引。
import { graphMissingRows } from "../doc-graph/format.mjs"
// 消费端的种子宽度单源：生产端任何单源配额都不得超过它（超出部分连 `queryContextPack` 都不会被调用）。
// 零依赖叶档，静态引不破 W8 契约②。
import { MAX_PACK_TARGETS } from "../doc-graph/pack-quotas.mjs"

// 文档档判据（2026-12-03 修，台账 #135）：原判据只认含 `docs/` 段的 `.md` 或 AGENTS/CLAUDE/README.md，
// 于是**文档根声明在 `docs/` 之外**的仓里，真需求/设计档被判成非文档 —— 实测 `v2-vibe-coding` 的文档根在
// `domains/…`：读 `domains/timecharter/BS-TC.md`（层标识 `[requirements]`）种子为空、通道不触发。
// 改按**扩展名**判，与 `tools/process-doc-mark.mjs` 的 `LAYERED_EXT`（层标识给不给标签用的就是这一条）同集。
// 属辖与属层交给图谱自己的声明判，不由这里的路径启发判。
// 残差（不静默）：`changelog.md` 一类仍会算「读过的文档」（`fullReadFiles` / `hasReadDocs` 按扩展名记 ——
// 那两处喂理解闸门，不是图谱种子）。图谱**种子**的层标识闸在**消费点**：注入侧与规划步 Turn>0 路径各过
// 一次 `filterSeedsByLayer`；采集点（同步的 `noteReadFootprint`）取不到 `docLayerName`，故闸不在那里。
export const DOC_FILE_RE = /\.(md|mdx|markdown)$/i
export const CODE_FILE_RE = /\.(?:mjs|cjs|js|jsx|ts|tsx|py|rs|go|java|kt|cs|c|h|cc|cpp|hpp|vue|svelte|sh|ps1)\b/i
const MAX_GRAPH_REMIND_PER_PATH = 2
export const MAX_GRAPH_SEED_FILES = 40
// `tree` 单次调用最多贡献多少个种子。判据：一棵树能列 200 条，它是**广度纵览**，不是「这些档都碰过」；
// 不封口会把 40 档的整轮预算一次吃光。上界只能取消费端实际会查询的种子宽度 `MAX_PACK_TARGETS`
// —— 再多一个也不会被 `getMissingReadingPack` 调用，只会白占预算（旧值 12 里那 8 档就是这样白占的）。
export const MAX_TREE_SEED_FILES = MAX_PACK_TARGETS
// 文档档种子单独小额（A3）：文档档不该与代码档争同一个池 —— 层闸（`filterSeedsByLayer`）要到注入侧
// 才能判，于是 `changelog.md` 这类非文档根的 `.md` 会先占掉一个**代码种子位**，被摘掉时位置已经用掉。
// 分池之后文档档只影响自己的额度，注入侧仍给它留一格保底（读过设计档 ⇒ 最该带出它的配套档）。
export const MAX_GRAPH_DOC_SEEDS = MAX_PACK_TARGETS

export const GRAPH_PASSIVE_SEARCH_TOOLS = new Set(["grep", "glob", "ls", "tree", "code_search", "doc_search"])
const RESULT_CODE_PATH_RE = /^(.+?\.(?:mjs|cjs|js|jsx|ts|tsx|py|rs|go|java|kt|cs|c|h|cc|cpp|hpp|vue|svelte|sh|ps1))(?::\d+|\s|$)/i

/** 文档档种子池（A3）：与代码种子池分开、单独上限，避免非文档根的 `.md` 挤占代码种子位。 */
function ensureDocPool(state) {
  if (!(state.touchedDocFiles instanceof Set)) state.touchedDocFiles = new Set()
  return state.touchedDocFiles
}

/**
 * 往池里收一条。池满时**丢最旧的一条再收新的**，而不是直接拒收 ——
 * 旧写法 `size >= cap` 就 `return`，配上「文档档池只有 `MAX_PACK_TARGETS` 格」，
 * 等于读满 4 份文档之后整个会话再也不产生文档种子，而文档档恰恰是这条通道最主要的产出。
 */
export function addToPool(pool, key, cap) {
  if (pool.has(key)) return false
  if (pool.size >= cap) {
    const oldest = pool.values().next().value
    if (oldest !== undefined) pool.delete(oldest)
  }
  pool.add(key)
  return true
}

/**
 * 提醒账（B3）：从 run 级迁到 `agent` 级。
 * 旧账挂在 `state` 上，新 user 回合 `createPlanningState` 重建 ⇒ 同一批档会从头再提醒一遍。
 * 迁到 `agent` 后跨 run 共享，单路径上限 `MAX_GRAPH_REMIND_PER_PATH` 仍然成立。
 * 取值序：agent 上的 > state 上的 > 新建在 agent 上（测试与无 agent 的单点调用退回落 state）。
 */
function remindLedger(agent, state) {
  if (agent && agent._graphRemindedCounts instanceof Map) return agent._graphRemindedCounts
  if (state && state.graphRemindedCounts instanceof Map) return state.graphRemindedCounts
  const fresh = new Map()
  if (agent) agent._graphRemindedCounts = fresh
  else if (state) state.graphRemindedCounts = fresh
  return fresh
}

/** C1 回执计数（run 级）：注入了几条、其中后来被整档读了几条、同一路径被重复注入几次。 */
function ensureRemindStats(state) {
  if (!(state.graphRemindStats instanceof Object) || state.graphRemindStats === null) {
    state.graphRemindStats = { injected: 0, readAfter: 0, repeat: 0, injectedPaths: new Set(), readPaths: new Set() }
  }
  const stats = state.graphRemindStats
  if (!(stats.injectedPaths instanceof Set)) stats.injectedPaths = new Set()
  if (!(stats.readPaths instanceof Set)) stats.readPaths = new Set()
  return stats
}

/**
 * 种子优先级（B1）：`primaryTargetFiles`（`repo_graph` 点名 / 文件变异）> 文档档一格 > 最近触碰（LIFO）。
 * `touchedCodeFiles` 是插入序 Set，旧实现 `slice(0, MAX_PACK_TARGETS)` 取的是「**最早**碰到的几个」——
 * 与「刚刚在看什么」恰恰相反。Set 的迭代序即插入序，倒序读就是最近优先。
 * 不做入度排序：那要为每个种子额外查一次图，与本通道「零额外查询」的定位冲突（已记入设计档边界）。
 */
export function orderSeedTargets(state) {
  const primary = state?.primaryTargetFiles instanceof Set ? [...state.primaryTargetFiles] : []
  const docs = state?.touchedDocFiles instanceof Set ? [...state.touchedDocFiles].reverse().slice(0, 1) : []
  const recent = state?.touchedCodeFiles instanceof Set ? [...state.touchedCodeFiles].reverse() : []
  return [...primary, ...docs, ...recent]
}

/** 只有默认整档 read 才能解除未读状态；任何显式窗口参数都只是片段证据。 */
function isFullFileReadArgs(args) {
  return args?.offset === undefined && args?.limit === undefined
}

export function normalizeRelPath(rawPath, cwd) {
  const s = String(rawPath ?? "").trim()
  if (!s) return ""
  const rel = (cwd && isAbsolute(s)) ? relative(cwd, s) : s
  return rel.replace(/\\/g, "/").replace(/^\.\//, "").toLowerCase()
}

/**
 * `tree` 的档行只有 **basename**：结构由 `├──` / `└──` 字形与四空格 / `│   ` 缩进前缀表达。
 * 要还原成路径必须沿缩进把祖先链拼回来 —— 只取 basename 会得到一堆同名歧义路径。
 * 目录行只入栈、不产种子。层标识跟在档名之后（`DOC-SYSTEM.md [design]`），先剥掉再判扩展名。
 */
function treeResultCodePaths(args, resultText) {
  const rootArg = String(args?.path ?? ".")
  const out = []
  const stack = []
  for (const raw of String(resultText ?? "").split("\n")) {
    const m = /^((?:│ {3}| {4})*)(?:├── |└── )(.+)$/.exec(raw)
    if (!m) continue
    const depth = m[1].length / 4
    let text = m[2].trim()
    const isDir = text.endsWith("/")
    text = isDir ? text.slice(0, -1) : text.replace(/\s+\[[^\]]*\]$/, "")
    stack.length = depth
    stack[depth] = text
    if (isDir) continue
    if (!RESULT_CODE_PATH_RE.exec(text)) continue
    out.push(join(rootArg, ...stack.slice(0, depth + 1)))
    if (out.length >= MAX_TREE_SEED_FILES) break
  }
  return out
}

// `tree count` 的行形：字形前缀 + `名字/` + 两个空格 + 数字（摘要模式不列文件名）。
const TREE_COUNT_ROW_RE = /^((?:│ {3}| {4})*)(├── |└── )?(.+?)\/ {2}\d/
// 行尾图列的枢纽段：`hub <相对该行目录的路径>(<入度>)`，且它必须是该行的最后一列或后跟 ` · `
// （不钉住尾界的话，`hub n/a · 入口 5` 这类 n/a 形态会被误当成一个名叫 `n/a · 入口` 的档）。
const TREE_HUB_RE = / · hub (.+?)\(\d+\)(?= · |$)/

/**
 * `tree count` 的种子 = **各目录行的枢纽档**。摘要模式不列档名，但它算好了「这棵树里最该读的那几个」：
 * 每行的 `hub` 是子树内入度最高的源码档，正是被动种子最想要的。
 * 路径由两段拼成：目录行自身的路径（沿字形前缀还原，与普通模式同一套缩进文法）
 * + `tree.mjs` 现在渲染的「相对该行目录的路径」。旧版只渲染 basename，而 hub 是子树聚合的
 * 结果（可以在下面好几层），于是拼不回去 —— 那才是这个模式一直不产种子的真实原因。
 * 只取带 `hub` 的行：图不可用时四列齐标 `n/a`，那里没有枢纽，也就不应有种子。
 */
function treeCountHubPaths(args, resultText) {
  const rootArg = String(args?.path ?? ".")
  const out = []
  const seen = new Set()
  const stack = [""]
  for (const raw of String(resultText ?? "").split("\n")) {
    const m = TREE_COUNT_ROW_RE.exec(raw)
    if (!m) continue
    const [, indent, glyph, name] = m
    // 根行没有字形（`renderCount` 对 `isRoot` 不印 `├──`），它自己就是 `args.path`，不入栈。
    const isRoot = !glyph
    const depth = isRoot ? 0 : indent.length / 4 + 1
    stack.length = depth + 1
    if (!isRoot) stack[depth] = name.trim()
    const hub = TREE_HUB_RE.exec(raw)
    if (!hub) continue
    const rel = hub[1].trim()
    // 绝对路径/盘符开头的一律不收：那不是图里的仓内相对路径，拼出来只会指向仓外。
    if (!rel || rel.startsWith("/") || /^[A-Za-z]:/.test(rel)) continue
    // 同一档可以是多个祖先目录的枢纽（聚合沿祖先链逐级比较），所以按路径去重后再占配额 ——
    // 不去重的话，一份 `tree count` 很容易把整个单次上限用在同一两个档上。
    const seed = join(rootArg, ...stack.slice(1, depth + 1), rel)
    if (seen.has(seed)) continue
    seen.add(seed)
    out.push(seed)
    if (out.length >= MAX_TREE_SEED_FILES) break
  }
  return out
}

/**
 * `doc_search` 的结果只列文档命中：每段标题行形如
 * `[<层>] <相对路径> > <节名> (L<起>-L<止>, relevance <分>):`（无节名时是 `[<层>] <相对路径> (L…`）。
 * 它不产源码种子，所以只抽文档档路径进文档池；`.txt` / `.rst` 一类不在 `DOC_FILE_RE` 里，丢弃。
 * 路径按 `cwd` 解析后必须真实存在：多项目父工作区下 `doc_search` 报的是**子仓相对**路径，
 * 缺子仓前缀时按 `cwd` 拼出来指不到盘上的档 —— 那种条目不收，免得用错的种子挤掉真种子。
 * 上限与文档池同额度，一次宽查询不会把池子一次冲满。
 */
function docSearchDocPaths(resultText, cwd) {
  const out = []
  const seen = new Set()
  for (const raw of String(resultText ?? "").split("\n")) {
    const m = /^\[[^\]]+\]\s+(.+?)\s+\(L\d+-L\d+, relevance [^)]*\):$/.exec(raw.trim())
    if (!m) continue
    const head = m[1]
    const path = head.includes(" > ") ? head.slice(0, head.indexOf(" > ")).trim() : head.trim()
    if (!DOC_FILE_RE.test(path) || seen.has(path)) continue
    const abs = isAbsolute(path) ? path : resolve(String(cwd ?? "."), path)
    if (!existsSync(abs)) continue
    seen.add(path)
    out.push(path)
    if (out.length >= MAX_GRAPH_DOC_SEEDS) break
  }
  return out
}

export function resultSeedPaths(name, args, resultText, cwd = null) {
  if (name === "doc_search") return docSearchDocPaths(resultText, cwd)
  if (name === "tree") {
    // 两形态共用同一个入口：`count` 摘要有 `hub` 列就采枢纽，否则走普通档行。
    // 先试 `count` 形态——普通档行不以 `名字/  数字` 起头，两形态互不误命中。
    const hubSeeds = treeCountHubPaths(args, resultText)
    return hubSeeds.length > 0 ? hubSeeds : treeResultCodePaths(args, resultText)
  }
  const paths = []
  for (let line of String(resultText ?? "").split("\n")) {
    if (name === "ls") {
      if (!/^\s*-\s{2}/.test(line)) continue
      line = line.replace(/^\s*-\s{2}/, "")
    } else {
      line = line.replace(/^\s*(?:\[[^\]]+\]\s*)*/, "")
    }
    const match = RESULT_CODE_PATH_RE.exec(line)
    if (!match) continue
    let raw = match[1].trim()
    if ((name === "glob" || name === "ls") && !isAbsolute(raw)) raw = join(String(args?.path ?? "."), raw)
    paths.push(raw)
  }
  return paths
}

function hasSessionFullRead(sessionFullReadFiles, normPath, rawPath, cwd) {
  if (!(sessionFullReadFiles instanceof Set) || sessionFullReadFiles.size === 0) return false
  if (sessionFullReadFiles.has(normPath)) return true
  const normRaw = normalizeRelPath(rawPath, cwd)
  for (const item of sessionFullReadFiles) {
    if (normalizeRelPath(item, cwd) === normRaw) return true
  }
  return false
}

/**
 * `read` 成功返回后的图谱足迹（2026-12-03 批，台账 #135，需求 F5② 与验收 11）。
 *
 * `read` 与 `GRAPH_PASSIVE_SEARCH_TOOLS` 的成员（`grep` / `glob` / `ls` / `tree` / `code_search` / `doc_search`）**同权**进入种子采集与被动待发位 ——「读档之后、下一次模型执行前」
 * 就带出该档的未读关联面，不必等规划步的触发节拍。`doc_search` 的命中只有文档档，故它只采文档路径（`docSearchDocPaths`），不产源码种子。
 * 两类档的未读关联面不同：源码档给所属需求/设计与 1 跳上游
 * 与同级兄弟，文档档给配套需求/设计档与该档点名的实现源码。
 * 两处与旧行为不同，都是有意的：① 文档档也进种子（旧行为只收源码档，于是读一份设计档什么也带不出）；
 * ② 源码档不再受旧的 `touchedCodeFiles.size < 3` 窗口节流，改与搜索路径共用 `MAX_GRAPH_SEED_FILES` 整体上限。
 * 整档读与窗口读一律触发（窗口读正是需求 §1 所指的「碎片读码」）；该档是否计入已读仍只由整档判据管。
 * 防滚雪球 BFS 不变：护栏自己建议顺带补读的路径（`guardSuggestedPaths`）仍不反向触发。
 *
 * @returns `{ usedFullCodeRead, usedKeyholeRead }` —— 供调用方更新读码方式纠偏计数。
 */
export function noteReadFootprint(state, rawPath, parsed, { cwd = null, sessionFullReadFiles = null } = {}) {
  const out = { usedFullCodeRead: false, usedKeyholeRead: false }
  const normPath = normalizeRelPath(rawPath, cwd)
  const isDoc = DOC_FILE_RE.test(rawPath)
  const isCode = CODE_FILE_RE.test(rawPath)
  if (isDoc && isFullFileReadArgs(parsed)) {
    state.hasReadDocs = true
    state.fullReadFiles.add(normPath)
  }
  if (isCode) {
    const alreadyFull = state.fullReadFiles.has(normPath) || hasSessionFullRead(sessionFullReadFiles, normPath, rawPath, cwd)
    if (isFullFileReadArgs(parsed) || alreadyFull) {
      state.fullReadFiles.add(normPath)
      state.hasReadCode = true
      out.usedFullCodeRead = true
    } else {
      out.usedKeyholeRead = true
    }
  }
  // A3：文档档与代码档**分池**。旧实现共用一个 `touchedCodeFiles`，于是 `changelog.md` 这类
  // 非文档根的 `.md`（层闸要到注入侧才判得出来）会先占掉一个代码种子位，被摘掉时位置已经用掉。
  const pool = isDoc ? ensureDocPool(state) : state.touchedCodeFiles
  const cap = isDoc ? MAX_GRAPH_DOC_SEEDS : MAX_GRAPH_SEED_FILES
  if (normPath && (isDoc || isCode) && !state.guardSuggestedPaths.has(normPath)) {
    // 池满时挤掉最旧的，不拒收：拒收会让文档池读完几份就永久锁死（见 `addToPool` 注释）。
    if (addToPool(pool, normPath, cap)) state.graphPassivePending = true
  }
  // C1：这条路径先前被注入过、现在真的整档读了 ⇒ 记一次回执。
  // 必须同时认**文档档**：注入项里绝大多数是需求/设计档，只认 `usedFullCodeRead`（代码档专用）
  // 会系统性漏计，让回执永远偏低 —— 那样这份读数就不能用来调种子序与节流。
  const fullReadNow = out.usedFullCodeRead || (isDoc && isFullFileReadArgs(parsed))
  if (normPath && fullReadNow) {
    const stats = ensureRemindStats(state)
    if (stats.injectedPaths.has(normPath) && !stats.readPaths.has(normPath)) {
      stats.readPaths.add(normPath)
      stats.readAfter += 1
    }
  }
  return out
}

export function graphRawSignature(rawMissing) {
  if (!rawMissing) return ""
  return ["missingDocs", "missingTargets", "missingCallers", "missingSiblings"]
    .flatMap((key) => (rawMissing[key] ?? []).map((item) => `${key}:${item?.path ?? ""}`))
    .sort().join("\n")
}

export function mergedGraphFullRead(agent, state) {
  return new Set([
    ...(state?.fullReadFiles instanceof Set ? state.fullReadFiles : []),
    ...(agent?._graphFullReadFiles instanceof Set ? agent._graphFullReadFiles : []),
  ])
}

export function filterGraphMissing(agent, state, rawMissing, { suppressSiblings = false } = {}) {
  if (!rawMissing) return null
  if (!(state.guardSuggestedPaths instanceof Set)) state.guardSuggestedPaths = new Set()
  // B3：提醒账走 `agent` 级（跨 run 共享），退回落 state 的旧账。
  const ledger = remindLedger(agent, state)
  for (const item of [...(rawMissing.missingCallers ?? []), ...(rawMissing.missingSiblings ?? [])]) {
    const key = normalizeRelPath(item?.path, agent.cwd)
    if (key) state.guardSuggestedPaths.add(key)
  }
  const filterCapped = (arr = []) => arr.filter((item) => {
    const key = normalizeRelPath(item?.path, agent.cwd)
    return key && (ledger.get(key) ?? 0) < MAX_GRAPH_REMIND_PER_PATH
  })
  const filtered = {
    missingDocs: filterCapped(rawMissing.missingDocs),
    missingTargets: filterCapped(rawMissing.missingTargets),
    missingCallers: filterCapped(rawMissing.missingCallers),
    missingSiblings: suppressSiblings ? [] : filterCapped(rawMissing.missingSiblings),
    // 本字段说的是「配额截掉的已登记必读档份数」，与提醒配额无关，必须原样透传：
    // 这里重建一个字面量对象，漏掉它就会让上游新增的报数字段在到达输出前消失。
    pinnedTruncated: Number(rawMissing.pinnedTruncated ?? 0),
  }
  const all = [...filtered.missingDocs, ...filtered.missingTargets, ...filtered.missingCallers, ...filtered.missingSiblings]
  if (all.length === 0) return null
  // C2：与改码提示共账。`dispatch-run.mjs` 的去重账 `agent._graphNotedPaths` 用的是**保大小写**的
  // `normGraphRel`，本档的 `normalizeRelPath` 是**小写归一** —— 两种键形不同，只写一种会让大小写不一致
  // 的路径去重静默失效。所以两个形都记（重复多一个键不花钱，漏记会让同一批档被说两遍）。
  // 账可能还不存在（改码提示那条通道要等到第一次编辑才建它）——被动注入先到时就自己建，
  // 否则写入方向是单向的：被动提过、改码提示一无所知，同一批档会被说两遍。
  if (agent && !(agent._graphNotedPaths instanceof Set)) agent._graphNotedPaths = new Set()
  const noted = agent?._graphNotedPaths instanceof Set ? agent._graphNotedPaths : null
  for (const item of all) {
    const key = normalizeRelPath(item.path, agent.cwd)
    if (!key) continue
    ledger.set(key, (ledger.get(key) ?? 0) + 1)
    if (noted) {
      noted.add(key)
      const abs = isAbsolute(String(item.path)) ? String(item.path) : resolve(String(agent.cwd ?? "."), String(item.path))
      noted.add(relative(agent?.cwd ?? ".", abs).replace(/\\/g, "/").replace(/^\.\//, ""))
    }
  }
  return filtered
}

/**
 * Q4（2026-12-03 用户裁定）：种子里的**文档档**只认文档根声明内的档 —— 判据用层标识
 * （`tools/process-doc-mark.mjs` 的 `docLayerName`，与 `read` 输出那行层标识同源），不用路径启发。
 * `changelog.md` 一类落 `unlayered` ⇒ 不进种子，也不带出注入。
 *
 * 为什么落在这里、不落进同步的 `noteReadFootprint`：`docLayerName` 的静态闭包经 `declaration.mjs`
 * → `memory/file-walk.mjs` 达 `memory/schema.mjs`（`node:sqlite`），静态引它会破 W8 契约②
 * （`agent/planning-step.mjs` 的静态闭包零命中 `node:sqlite`）。所以按既有纪律走**动态** `import`，
 * 落在本来就异步、本来就在动态取图谱的这一步。取不到判据时原样返回种子（不因判不了而丢）。
 * 两个消费点都用它：注入侧（`injectPassiveGraphReadingPack`）与规划步的 Turn>0 路径（`runPlanningStep`）。
 */
export async function filterSeedsByLayer(seedTargets, cwd) {
  const docs = seedTargets.filter((p) => DOC_FILE_RE.test(String(p)))
  if (docs.length === 0) return seedTargets
  try {
    const { docLayerName } = await import("../tools/process-doc-mark.mjs")
    const drop = new Set()
    for (const p of docs) {
      const abs = isAbsolute(String(p)) ? String(p) : resolve(String(cwd ?? "."), String(p))
      if (docLayerName(abs) === "unlayered") drop.add(p)
    }
    return drop.size === 0 ? seedTargets : seedTargets.filter((p) => !drop.has(p))
  } catch {
    return seedTargets
  }
}

/**
 * 图不可用时的一次性提示（A2）。旧行为是 `catch` 之后 `return null` —— 模型完全不知道
 * 这台机器上图谱根本没开，于是「被动补注不工作」与「确实没有关联面」在输出上长得一样。
 * 一次性的闸挂在 `agent._graphUnavailableNoticed`（会话级）：冷仓是会话开始就有的事实，
 * 不该每个 user 回合都重说一遍。
 */
function noteGraphUnavailable(agent, state, diagnostics) {
  // 闸挂在 **agent** 上（会话级）：冷仓是会话开始时的事实，不该每个 user 回合都重说一遍。
  // 挂在 state 上会让 per-run 重建的清单一遍遍重复同一条提示（与 B3 同一类错误）。
  if (agent?._graphUnavailableNoticed === true) return null
  if (agent) agent._graphUnavailableNoticed = true
  else state.graphUnavailableNoticed = true
  const why = diagnostics?.reason === "cold-skipped"
    ? `本仓未建图（${diagnostics.fileCount ?? "?"} 档超过 2500 冷仓阈值）`
    : "图谱查询失败（本仓未建图或图库暂不可用）"
  const content = `[System reminder: 图谱被动上下文不可用 — ${why}。跑一次 repo_graph(action="overview") 建图后，搜索与读档会自动带出未读必读清单。]`
  pushInject(agent, { role: "user", content })
  return content
}

/**
 * B4：是否压掉同级兄弟段。判据是**改动面**，不是「改过任意一个文件」——
 * 单点改动时同目录兄弟模块仍是必要上下文；只有多处改动（>1 档）才值得用兄弟段换取预算。
 */
export function shouldSuppressSiblings(state) {
  // `mutatedCodeFiles` 是**布尔**（`planning-step.mjs` 写 `= true`），不是集合 —— 直接取 `.size`
  // 会恒得 `undefined`，把「按改动面判」退化成「永远不压」，比旧行为更差。
  // 路径集合为空时也必须退回布尔：`apply_patch` 一类工具的参数里没有 `path`（只有 patch 正文），
  // 那种改动只置布尔、不给路径 —— 只看集合会把「改过多处 patch」误判成「没改过」。
  const paths = state?.mutatedCodeFilePaths
  if (paths instanceof Set && paths.size > 0) return paths.size > 1
  return Boolean(state?.mutatedCodeFiles)
}

/**
 * 搜索工具或 `read` 返回后、下一次模型执行前确定性补出未读清单。
 * 不经过规划模型，不阻断工具结果；相同原始清单只注入一次，图失败保持原工具链路可用。
 */
export async function injectPassiveGraphReadingPack(agent, state) {
  if (!agent?.cwd || state?.graphPassivePending !== true) return null
  const pinnedPack = Array.isArray(agent._graphReadingPack) ? agent._graphReadingPack : []
  // B1：种子按「点名目标 > 文档档一格 > 最近触碰」排序，而不是插入序取最早的那几个。
  const seedTargets = orderSeedTargets(state)
  if (seedTargets.length === 0 && pinnedPack.length === 0) {
    state.graphPassivePending = false
    return null
  }
  const seedsAfterLayer = await filterSeedsByLayer(seedTargets, agent.cwd)
  // Q4：被判为 unlayered 的文档档不进种子 —— 也从**已记录的**种子里摘掉，否则这个集合与裁定不符
  // （同步的 `noteReadFootprint` 取不到 `docLayerName`，判据只能落在这里）。`primaryTargetFiles` 是
  // 点名目标，不在这一步动它。
  // A3 的配套：两个池都要按层闸结果回写。旧写法只清 `touchedCodeFiles`，分池之后文档档
  // 落在 `touchedDocFiles` 里 —— 那个循环对它们一个都不碰，等于层闸在文档池上失效。
  // 只摘**被层闸判掉**的那几条，不用 `kept` 整体回写：`seedTargets` 由 `orderSeedTargets` 生成，
  // 里面文档只带 1 份保底，拿它当「保留全集」会把文档池其余条目每次注入都削到 1 份。
  const kept = new Set(seedsAfterLayer)
  const dropped = seedTargets.filter((p) => !kept.has(p))
  for (const pool of [state.touchedCodeFiles, state.touchedDocFiles]) {
    if (!(pool instanceof Set)) continue
    for (const p of dropped) pool.delete(p)
  }
  try {
    const { getMissingReadingPack } = await import("../doc-graph.mjs")
    // `diagnostics` 是 `getMissingReadingPack` 的出参：冷仓跳建与查询异常都会写 `available: false`，
    // 那是「图不可用」与「确实没有关联面」之间唯一可用的区分点。
    const diagnostics = {}
    const rawMissing = await getMissingReadingPack(agent.cwd, {
      targetFiles: seedsAfterLayer,
      fullReadFiles: mergedGraphFullRead(agent, state),
      pinnedPack,
      diagnostics,
    })
    // A1：到这一步「查询已完成」才清待发位。旧实现在查询**之前**就清，任何异常都让这一批种子
    // 永久等不到注入（没有第二次机会，也没有日志）。现在失败路径保留 `true`，下一次工具结果后再试。
    state.graphPassivePending = false
    // A2：图不可用时一次性告知原因与出口，不再与「没有关联面」共用同一个空输出。
    if (diagnostics.available === false) return noteGraphUnavailable(agent, state, diagnostics)
    const signature = graphRawSignature(rawMissing)
    if (!signature || signature === state.graphLastPassiveSignature) {
      state.graphLastPassiveSignature = signature
      return null
    }
    state.graphLastPassiveSignature = signature
    const filtered = filterGraphMissing(agent, state, rawMissing, {
      // B4：按**改动面**判，而不是「改过任意一个文件就压掉全部兄弟段」——
      // 单点改动时同目录兄弟模块仍是必要上下文；只有多处改动（>1 档）才用兄弟段换预算。
      suppressSiblings: shouldSuppressSiblings(state),
    })
    const rows = graphMissingRows(filtered)
    if (rows.length === 0) return null
    // C1：记注入回执（注入几条 / 其中重复注入几次）。「读回执」在 `noteReadFootprint` 里累加 ——
    // 有了这一对读数，B1 的种子序与 B2 的节流才有判据，不必靠猜。
    const stats = ensureRemindStats(state)
    for (const item of [...filtered.missingDocs, ...filtered.missingTargets, ...filtered.missingCallers, ...filtered.missingSiblings]) {
      const key = normalizeRelPath(item.path, agent.cwd)
      if (!key) continue
      if (stats.injectedPaths.has(key)) stats.repeat += 1
      else { stats.injectedPaths.add(key); stats.injected += 1 }
    }
    const content = `[System reminder: 图谱被动上下文（搜索或读档后、后续修改前）：以下高关联文件尚未整档 read。先用 read 默认整档读取，再修改；图谱注记不等于已读全文。\n${rows.join("\n")}]`
    pushInject(agent, { role: "user", content })
    return content
  } catch {
    return null
  }
}
