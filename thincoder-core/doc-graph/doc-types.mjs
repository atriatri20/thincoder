/**
 * doc-graph/doc-types.mjs — 「文档层」对图谱选档面的投影：文档根/域、层级优先级、需求↔设计配对。
 *
 * 纯路径/集合计算，不读盘、不碰 sqlite、不 import `declaration.mjs`（它的静态闭包经 `memory/*`
 * 达 `node:sqlite`）—— 层表由已经持有声明的调用方解析后**注入**，与 `context-pack.mjs` 的
 * `standardsDocsOf` 同一条 W8 契约②。
 *
 * 为什么需要这一档：层标识（`declLayerOf`）早已按 `docRoot` 声明派生，但「选哪份档进必读 / 怎么排序 /
 * 怎么配对 / 文档根认到哪」原先靠硬编码目录名（`/\/design\//`、`DOC_LAYER_DIRS`），与声明脱钩——
 * 改 `docRoot` 的根目录，标签跟着变而选档逻辑不变。本档把那一半也接到声明上。
 *
 * 两条路，注入优先、缺省回落：
 *  - 有层表（`layerTable != null`，来自 `layerTableOf(decl)`）：按声明根判层、定根、配对、排序；
 *  - 无层表（无 manifest / 外部仓 / 声明 `docRoot` 全 `null`）：逐字回落原有目录名启发式 —— 零行为变化。
 */

const slash = (p) => String(p ?? "").replace(/\\/g, "/")
const stripSlash = (p) => slash(p).replace(/\/$/, "")

/** 缺省回落用的层目录名字面集（与改动前 `output-annotations.mjs` 逐字一致）。
 *  只在**没有**注入层表时使用——「不依赖 manifest 也能开箱即用」的退路。 */
export const FALLBACK_LAYER_DIRS = new Set(["requirements", "design", "standards", "manuals"])

/** 层键 → 排序优先级（`docPriorityRank` 的声明路）。`design` 最前（动笔前必读的第一份），
 *  `requirements` 次之，`standards` 再次；`modules` 继承 `design` 秩（模块档住在 `design` 根之内，
 *  是设计面的模块细分）；其余层（`specs` / `batches` / `manuals`）与其后回落档同级。
 *  数值与回落路的三段一致，保证同一排序序 —— 含 `modules`：回落路的 `/\/design\//` 命中
 *  `docs/core/design/modules/x.md` 时秩也是 0，两路对齐。 */
const LAYER_RANK = Object.freeze({ design: 0, modules: 0, requirements: 1, standards: 2 })

/** 需求 ↔ 设计配对层对（同名档跨这两层配对）。数组序 = 双向：`a` 找 `b`，`b` 找 `a`。 */
const PAIRED_LAYERS = ["design", "requirements"]

/**
 * 从 `declaration.mjs` 的 `docLayers(decl)` 折出「根相对前缀 → 层键」查表。
 * 传入的是 `docLayers` 回执（`[{ layer, authority, roots }]`），不是 `decl` 本体——本档因此不 import
 * 任何声明模块，注入形状与 `standardsDocsOf(byPath, standardsRoots)` 一致。
 *
 * 前缀长度不同时按**最长**命中（`modules` 根嵌在 `design` 根之内，短前缀会把它判成 `design`）——
 * 与 `declLayerOf` 的判层口径逐字同源。
 *
 * @param {Array<{layer: string, roots: string[]}>|null} layers `docLayers(decl)` 回执
 * @returns {{ prefix: string, layer: string }[]|null} 按前缀长度降序的层表；无可用层 ⇒ `null`（走回落）
 */
export function layerTableOf(layers) {
  if (!Array.isArray(layers)) return null
  const flat = []
  for (const item of layers) {
    const layer = item?.layer
    if (typeof layer !== "string" || layer === "unlayered") continue
    for (const raw of item?.roots ?? []) {
      const rel = stripSlash(raw)
      if (!rel || rel === ".") continue // `.` = 整根面，不是某层的前缀，不参与前缀判层
      flat.push({ prefix: rel, layer })
    }
  }
  if (flat.length === 0) return null
  // 最长前缀优先；同前缀（不应出现，声明侧已去重）按层键定序保确定性。
  flat.sort((a, b) => b.prefix.length - a.prefix.length || a.prefix.localeCompare(b.prefix) || a.layer.localeCompare(b.layer))
  return flat
}

/** 根相对路径 → 层键（最长声明根前缀）；未命中任何声明根 ⇒ `null`。
 *  大小写归一口径与 `docLocation` 同：两侧都折小写后比较（声明值原文保留，只在比较时折）。
 *  Windows 上路径大小写不敏感，不折会让同一档在 `docLocation` 与 `docTypeRank` 里一个命中一个不命中。 */
export function layerOfRelPath(rel, layerTable) {
  if (!layerTable || layerTable.length === 0) return null
  const p = stripSlash(rel).toLowerCase()
  if (!p) return null
  for (const { prefix, layer } of layerTable) {
    const q = stripSlash(prefix).toLowerCase()
    if (p === q || p.startsWith(`${q}/`)) return layer
  }
  return null
}

/** 回落路：按层目录名字面找层目录段的索引；找不到 ⇒ `-1`。 */
function fallbackLayerDirIndex(parts) {
  return parts.findIndex((p) => FALLBACK_LAYER_DIRS.has(p.toLowerCase()))
}

/** 声明路：按最长的层**根**前缀定「层根结束在哪一段」（根相对）。返回根结束段号，找不到 ⇒ `-1`。
 *  大小写归一口径同 `layerOfRelPath`：两侧折小写后逐段比。 */
function declaredRootEndIndex(relPath, layerTable) {
  if (!layerTable || layerTable.length === 0) return -1
  const parts = stripSlash(relPath).split("/").filter((p) => p && p !== ".").map((p) => p.toLowerCase())
  let best = -1
  for (const { prefix } of layerTable) {
    const segs = stripSlash(prefix).toLowerCase().split("/").filter(Boolean)
    if (segs.length === 0 || segs.length > parts.length) continue
    // 前缀命中 = 该前缀的每一段都逐字相等（前 segs.length 段）
    if (!segs.every((s, i) => parts[i] === s)) continue
    if (segs.length > best) best = segs.length
  }
  return best
}

/**
 * 文档根与域。有层表时按**声明根**定根（`docs/core/design/modules/x.md` 的根 = 声明的 `modules` 根
 *  `docs/core/design/modules`，域 = 其下第一段）；无层表时逐字回落原有层目录名启发式。
 * 域为「根级」= 档直接落在根下（无更深一层）。
 */
export function docLocation(path, layerTable = null) {
  const parts = slash(path).split("/").filter((p) => p && p !== ".")
  if (parts.length <= 1) return { root: ".", domain: "根级" }
  const hasTable = Array.isArray(layerTable) && layerTable.length > 0
  const declaredEnd = declaredRootEndIndex(parts.join("/"), layerTable)
  let rootEnd
  if (declaredEnd >= 0) rootEnd = declaredEnd
  // 有层表但未命中声明根 ⇒ 按上级目录归并（设计 §4「其他文档按其实际上级目录归并」），
  // 不再回落硬编码层目录名 —— 两种口径混用会让「有声明」的档也吃 requirements/design 字面。
  else if (hasTable) rootEnd = parts.length - 1
  else {
    const layerIdx = fallbackLayerDirIndex(parts)
    rootEnd = layerIdx >= 0 ? layerIdx + 1 : parts.length - 1
  }
  const root = parts.slice(0, rootEnd).join("/") || "."
  const rest = parts.slice(rootEnd)
  return { root, domain: rest.length > 1 ? rest[0] : "根级" }
}

export function sameDocDomain(a, b, layerTable = null) {
  const da = docLocation(a, layerTable)
  const db = docLocation(b, layerTable)
  if (da.domain === "根级" || db.domain === "根级") {
    return da.root === db.root && da.domain === db.domain
  }
  return da.domain === db.domain
}

export function buildDocDistribution(docFiles, layerTable = null) {
  const roots = new Map()
  for (const file of docFiles) {
    const { root, domain } = docLocation(file.path, layerTable)
    if (!roots.has(root)) roots.set(root, { root, total: 0, domains: new Map() })
    const item = roots.get(root)
    item.total += 1
    item.domains.set(domain, (item.domains.get(domain) ?? 0) + 1)
  }
  return [...roots.values()]
    .map((item) => ({
      root: item.root,
      total: item.total,
      domains: [...item.domains.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => a.root.localeCompare(b.root))
}

/** 文档根明细的行数预算（compact ∥ 完整两档）。
 *  为什么需要预算：无 `docRoot` 声明的仓走 `docLocation` 的「按上级目录归并」路，**每个含文档的目录
 *  都成一个根** —— 实测一个 500 档级仓的分布段因此长到 925 行、占整份 `overview` 输出的 92%
 *  （53250 字符里的 48979 字符），而工具面宣称 `overview` 是「一屏看全仓」。
 *  预算只裁**根明细行**：根总数与文档总数照给，需求验收 9「分域计数之和等于对应权威文档总数」不受影响。
 *  与域明细同一口径（P1-5 输出诚实性：截断必报数，绝不静默丢弃）。 */
const DISTRIBUTION_ROOT_CAP = Object.freeze({ compact: 6, full: 24 })

export function formatDocDistribution(distribution, { compact = false } = {}) {
  if (distribution.length === 0) return compact ? [] : ["文档层分布：", "  - （无权威文档）"]
  const domainCap = compact ? 3 : 8
  const rootCap = compact ? DISTRIBUTION_ROOT_CAP.compact : DISTRIBUTION_ROOT_CAP.full
  const shownRoots = distribution.slice(0, rootCap)
  const restRoots = distribution.length - shownRoots.length
  const rowOf = (root) => {
    const shownDomains = root.domains.slice(0, domainCap)
    const rest = root.domains.length - shownDomains.length
    const domains = shownDomains.map((d) => `${d.name} ${d.count}`).join(" / ")
    const rootLabel = root.root === "." ? "根级文档" : `${root.root}/`
    return `  - ${rootLabel} ${root.total} 档 · ${domains}${rest > 0 ? ` / …（尚有 ${rest} 域）` : ""}`
  }
  const rows = shownRoots.map(rowOf)
  if (restRoots > 0) {
    // 尾行同时报「未列出」与「共几个」：只报前者读者不知道总量，只报后者读者不知道还剩多少。
    rows.push(compact
      ? `…（尚有 ${restRoots} 个文档根未列出，共 ${distribution.length} 个）`
      : `  - …（尚有 ${restRoots} 个文档根未列出，共 ${distribution.length} 个；根明细受 ${rootCap} 行预算，文档总数不受影响）`)
  }
  return compact
    ? rows
    : [`文档层分布（全部已入图非过程文档 · 共 ${distribution.length} 个文档根）：`, ...rows]
}


/** 层名（用于「这是不是一份文档层里的档」判定）：有层表 ⇒ 查声明；无层表 ⇒ 看路径里有无层目录名。 */
function isLayerDoc(relPath, layerTable) {
  if (layerTable && layerTable.length > 0) return layerOfRelPath(relPath, layerTable) !== null
  return slash(relPath).split("/").some((p) => FALLBACK_LAYER_DIRS.has(p.toLowerCase()))
}

export function uniqueMigrationCandidate(missingPath, files, layerTable = null) {
  const missing = slash(missingPath)
  if (!isLayerDoc(missing, layerTable)) return ""
  const parts = missing.split("/")
  const name = parts.at(-1)
  const extAt = name.lastIndexOf(".")
  if (!name || extAt <= 0) return ""
  const ext = name.slice(extAt)
  const sourceRoot = docLocation(missing, layerTable).root
  const candidates = files.filter((file) => {
    if (file.kind !== "doc") return false
    const candidate = slash(file.path)
    const candidateName = candidate.split("/").at(-1)
    return candidate !== missing
      && candidateName === name
      && candidateName.slice(candidateName.lastIndexOf(".")) === ext
      && docLocation(candidate, layerTable).root === sourceRoot
  })
  return candidates.length === 1 ? slash(candidates[0].path) : ""
}

/** 层级优先级：有层表 ⇒ 命中声明层按 `LAYER_RANK`，未命中声明层 ⇒ 4（与回落路的「其余」同级）；
 *  无层表 ⇒ 逐字复用回落正则（`design`→0、`requirements`→1、`standards`→2、说明文档→3、其余→4）。 */
export function docTypeRank(relPath, layerTable = null) {
  const low = slash(relPath).toLowerCase()
  if (layerTable && layerTable.length > 0) {
    const layer = layerOfRelPath(relPath, layerTable)
    if (layer && LAYER_RANK[layer] !== undefined) return LAYER_RANK[layer]
    // 命中了声明层但该层不在 `LAYER_RANK` 白名单（`specs` / `batches` / `manuals`）—— 排在权威/设计面之后。
    if (layer) return 4
    // 未命中任何声明根（含仓根文档）：与回落路同口径 —— 说明文档 3，其余 4。
    return /(?:^|\/)(?:agents|claude|readme)\.md$/.test(low) ? 3 : 4
  }
  if (/\/design\//.test(low)) return 0
  if (/\/requirements\//.test(low)) return 1
  if (/\/standards\//.test(low)) return 2
  if (/(?:^|\/)(?:agents|claude|readme)\.md$/.test(low)) return 3
  return 4
}

/** 需求 ↔ 设计配对档路径。有层表 ⇒ 按声明根「同名换根」：`design[i]` 根下的档，其配对档是
 *  `requirements[i]` 根下的**同一相对余段**（与回落路的 `/design/` ↔ `/requirements/` 字面换名同义）。
 *  无层表 ⇒ 逐字复用原有字面替换。
 *  下标错位是本仓的真实形状（`docRoot.requirements` 收 `docs/RELEASE.md`、`docRoot.design` 收
 *  `docs/TEST-ENV-ECS.md`，两根不成对）—— 但那两根都是**文件**，`tail` 为空（路径恰是根本身、不是档），
 *  下面那个 `continue` 就把它挡住了；两根都是**目录**且余段同形时的错配是本机制的已知边界
 *  （声明两条根本应下标对应，本仓那些不成对的都是文件值）。
 *  `has` 是「这个候选档存在吗」的谓词（`byPath.has` 之类）；缺省则不判存在性，只算路径。 */
export function pairedDocPath(docPath, { layerTable = null, layers = null, has = null } = {}) {
  const p = slash(docPath)
  if (layerTable && layerTable.length > 0 && Array.isArray(layers)) {
    for (const [a, b] of [PAIRED_LAYERS, [...PAIRED_LAYERS].reverse()]) {
      const from = layers.find((l) => l.layer === a)
      const to = layers.find((l) => l.layer === b)
      if (!from || !to) continue
      const rootsA = from.roots ?? []
      const rootsB = to.roots ?? []
      for (let i = 0; i < rootsA.length; i++) {
        const ra = stripSlash(rootsA[i])
        const rb = rootsB[i]
        if (!ra || !rb) continue
        if (p === ra || p.startsWith(`${ra}/`)) {
          const tail = p.slice(ra.length)
          // `tail` 为空 ⇒ 路径恰是声明根本身（文件值），不是档，不配对
          if (!tail) continue
          const peer = `${stripSlash(rb)}${tail}`
          if (!has || has(peer)) return peer
        }
      }
    }
    return null
  }
  // 回落：字面替换（与改动前 context-pack / search-augment / glob-work-graph 三处逐字一致）
  if (/\/design\//i.test(p)) {
    const peer = p.replace(/\/design\//i, "/requirements/")
    return !has || has(peer) ? peer : null
  }
  if (/\/requirements\//i.test(p)) {
    const peer = p.replace(/\/requirements\//i, "/design/")
    return !has || has(peer) ? peer : null
  }
  return null
}

/** `pairedDocPath` 的「层内文档」判定：`addCitedOnly` 门的层（requirements / design 两层，与
 *  `REPO-GRAPH.md` §4 的 `context` 第①组「1 跳 `doc-cites` 指向的需求/设计档」逐字一致）。
 *  有层表 ⇒ 命中这两层之一；无层表 ⇒ 逐字复用 `/(?:requirements|design)/` 字面正则。 */
export function isPairedLayerDoc(docPath, layerTable = null) {
  if (layerTable && layerTable.length > 0) {
    const layer = layerOfRelPath(docPath, layerTable) // 归一单源在 `layerOfRelPath` 内
    return layer === "requirements" || layer === "design"
  }
  return /\/(?:requirements|design)\//.test(slash(docPath).toLowerCase())
}
