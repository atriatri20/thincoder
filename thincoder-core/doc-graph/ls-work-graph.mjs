/**
 * ls-work-graph.mjs — fuse ls's exact directory entries (files + subdirs) with their graph relations.
 * Returns per-entry notes (appended to the entry's own row) plus one `Relations:` block that follows
 * the entry list inside the same section — there is no separate "[Work graph]" section.
 * Dynamically imported by tools/search.mjs: this module reaches node:sqlite through store.mjs.
 */
import { readdirSync } from "node:fs"
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from "node:path"

import {
  GLOB_WORK_GRAPH_BUDGET,
  addKnowledgeLines,
  directDocuments,
  directTests,
  edgeText,
  importEdges,
  layerContextFor,
  pathKey,
  sectionIndex,
  selectConnectors,
  slash,
} from "./glob-work-graph.mjs"
import { buildDirSignals, topInbound } from "./dir-signals.mjs"
import { processDocPredicate } from "./process-docs.mjs"
import { resolveQueryRoot } from "./roots.mjs"
import { syncGraph } from "./store.mjs"
// 过程档计数与 `tree` 同一把判据 + 同一份目录抑制名单：同一个目录在两个工具里不能一个说 40、一个说 0。
import { BINARY_EXTS, SKIP_DIRS } from "../skip-dirs.mjs"
import { isProcessDocPath } from "../tools/process-doc-mark.mjs"

export const LS_WORK_GRAPH_BUDGET = GLOB_WORK_GRAPH_BUDGET
/** Per-row note ceiling: a single row must not grow into a paragraph. */
const ROW_NOTE_MAX = 160

/**
 * 子树磁盘计数：`Map<relDir, { files, excluded }>`（`relDir` = 仓内相对目录，本目录与各级子目录都有条目）。
 * - `excluded` = 被默认排除的过程档数；`files` = 其余可入图的档数（两边都先剪二进制）。
 *
 * 为什么得回磁盘数：图谱库里**根本没有**这些过程档——`walk.mjs` 入图前就把它们剪掉了，
 * 所以 `files` 表查不到，`docs/batches/` 会只剩一句 `no indexed files`，被读成空目录。
 * 判据与 `tree` 同一把（`isProcessDocPath` + `SKIP_DIRS` + 点条目 + `BINARY_EXTS`），同一个目录在两处
 * 才能报同一个数；本档不另建第二套名单。
 */
function walkDirCounts(relDir, absDir) {
  const counts = new Map()
  const cache = new Map()
  const walk = (abs, rel) => {
    let entries
    try { entries = readdirSync(abs, { withFileTypes: true }) } catch { entries = [] }
    let files = 0
    let excluded = 0
    for (const ent of entries) {
      if (ent.name.startsWith(".")) continue
      const childAbs = join(abs, ent.name)
      const childRel = rel ? `${rel}/${ent.name}` : ent.name
      if (ent.isDirectory()) {
        if (SKIP_DIRS.has(ent.name)) continue
        const sub = walk(childAbs, childRel)
        files += sub.files
        excluded += sub.excluded
        continue
      }
      if (!ent.isFile() || BINARY_EXTS.has(extname(ent.name).toLowerCase())) continue
      if (isProcessDocPath(childAbs, cache)) excluded += 1
      else files += 1
    }
    counts.set(rel, { files, excluded })
    return { files, excluded }
  }
  walk(absDir, relDir)
  return counts
}

const kindSummary = (paths, byPath) => {
  const counts = { code: 0, doc: 0, test: 0 }
  for (const p of paths) {
    const k = byPath.get(p)?.kind
    if (k in counts) counts[k] += 1
  }
  const parts = []
  if (counts.code > 0) parts.push(`${counts.code} code`)
  if (counts.doc > 0) parts.push(`${counts.doc} doc`)
  if (counts.test > 0) parts.push(`${counts.test} test`)
  return parts.join(", ") || "no indexed files"
}

/** 「N 个过程档被默认排除」的唯一措辞：目录行注记与冷仓降级共用，同一事实不写两种话。 */
const procText = (n) => `${n} process doc${n === 1 ? "" : "s"} excluded`

const moduleBucket = (path) => {
  const parts = path.split("/")
  if (parts.length <= 1) return path
  return parts.length === 2 ? parts[0] : parts.slice(0, 2).join("/")
}

function docCoveredTargets(db, scopeSeeds, byPath, isProc) {
  const rows = db.prepare("SELECT src, dst FROM edges WHERE kind = 'doc-covers' AND state = 'ok'").all()
  const buckets = new Map()
  for (const row of rows) {
    if (!scopeSeeds.has(row.src) || scopeSeeds.has(row.dst)) continue
    if (byPath.get(row.src)?.kind !== "doc" || isProc(row.src) || isProc(row.dst)) continue
    const bucket = moduleBucket(row.dst)
    if (!buckets.has(bucket)) buckets.set(bucket, { bucket, docs: new Set(), targets: new Set() })
    buckets.get(bucket).docs.add(row.src)
    buckets.get(bucket).targets.add(row.dst)
  }
  return [...buckets.values()].sort((a, b) =>
    b.targets.size - a.targets.size || b.docs.size - a.docs.size || a.bucket.localeCompare(b.bucket))
}

function addCoveredLines(lines, covered) {
  if (covered.length === 0) return
  lines.push("Covers:")
  for (const item of covered.slice(0, 4)) {
    const label = item.targets.size === 1 ? [...item.targets][0] : `${item.bucket}/`
    lines.push(`  - ${label} · ${item.targets.size} file${item.targets.size === 1 ? "" : "s"} covered by ${item.docs.size} doc${item.docs.size === 1 ? "" : "s"}`)
  }
  if (covered.length > 4) lines.push(`  … ${covered.length - 4} covered modules omitted`)
}

/** 本级档数：只数直接落在这个目录下的（不进子目录）——与 `tree` 的「含本级 N 个档」同一个意思。 */
function ownLevelCount(dir) {
  const prefix = `${dir.relDir}/`
  let n = 0
  for (const file of dir.files) {
    if (!file.slice(prefix.length).includes("/")) n += 1
  }
  return n
}

/**
 * 目录行注记（`byDirectory` 的目录行与 `Relations` 的 `Subdirectories` 共用一处拼装）：
 * `1640 code, 75 test (2 at this level) · ←11 · ⟳291 · hubs: a(492), b(323)`。
 *
 * 四段全部无条件给：目录行的「这层多大」与图读数不是同一件事，两处（条目行∥ Subdirectories）
 * 也不能只在一处有——2026-12-01 复测：`misc/` 的子目录有 13 档，普通模式却只剩 `←36 · hubs:`，
 * 规模信息在那个视图里整个消失。
 *
 * `←N` = 跨目录入边，与 `tree` 的 `←N` **是同一个数**（`dir-signals` 的 `crossInbound`：一条边只当
 * 源不在该目录子树内才计数）。`⟳M` = 该目录**内部**边数（原 `M internal import edges`）。两个数必须分开写：
 * 2026-12-01 实测，`hooks_a` 内部边 291、跨目录入边只有 11，而 `core_b` 内部 49、入边 60——
 * 只拿内部边排序，会把「大而自循环的钩子层」排到「小而外部重用的库」前面，结论整个反过来。
 */
function dirNote(dir, { byPath, imports, signals }) {
  // 一档都没入图的目录：报 `no indexed files`，不再给 `←0`（那种目录上量不出入边，写 0 会被读成量过）。
  // 但「空目录」与「全被排除」必须两种话：`docs/batches/` 有 40 个过程档，只说 `no indexed files`
  // 会把它读成空目录；`tree` 早在同一处写「另有 N 个过程档被排除」，两个工具不能一个说真一个说假。
  if (dir.files.size === 0) {
    if (!dir.excluded) return " · no indexed files"
    return ` · no indexed files · ${procText(dir.excluded)}`
  }
  const parts = []
  const summary = kindSummary(dir.files, byPath)
  const own = ownLevelCount(dir)
  parts.push(own > 0 ? `${summary} (${own} at this level)` : summary)
  if (dir.excluded) parts.push(procText(dir.excluded))
  parts.push(`←${signals.crossInbound.get(dir.relDir) ?? 0}`)
  const internal = imports.filter((e) => dir.files.has(e.src) && dir.files.has(e.dst)).length
  if (internal > 0) parts.push(`⟳${internal}`)
  const hubs = topInbound(dir.files, signals.inboundOfFile, 2)
  if (hubs.length > 0) parts.push(`hubs: ${hubLabels(hubs, dir.relDir)}`)
  return ` · ${parts.join(" · ")}`
}

/**
 * hub 标签：默认只给基名；**同一个目录里出现同名档时**改用相对该目录的路径。
 * 2026-12-01 复测：`manifest/` 下 `batch_job.sql` 在两处子目录各一份、入度又相等，
 * 只给基名就变成 `hubs: x.sql(5), x.sql(5)`——同一行两个一模一样的条目，只能被读成重复计数。
 * 反过来默认全给相对路径会把最常见的单 hub 行（`main_table.sql(492)`）白白拉长。
 */
function hubLabels(hubs, relDir) {
  const seen = new Map()
  for (const h of hubs) {
    const name = basename(h.file)
    seen.set(name, (seen.get(name) ?? 0) + 1)
  }
  return hubs.map((h) => {
    const name = basename(h.file)
    if ((seen.get(name) ?? 0) < 2) return `${name}(${h.count})`
    return `${relDir === "" ? h.file : h.file.slice(relDir.length + 1)}(${h.count})`
  }).join(", ")
}

function collectOwnerConnections(imports, ownerOf) {
  const grouped = new Map()
  for (const edge of imports) {
    const srcOwner = ownerOf.get(edge.src)
    const dstOwner = ownerOf.get(edge.dst)
    if (!srcOwner || !dstOwner || srcOwner.key === dstOwner.key) continue
    const key = `${srcOwner.key}\u0000${dstOwner.key}`
    if (!grouped.has(key)) {
      grouped.set(key, { src: srcOwner, dst: dstOwner, count: 0, symbols: new Set() })
    }
    const item = grouped.get(key)
    item.count += 1
    for (const sym of edge.symbols) item.symbols.add(sym)
  }
  return [...grouped.values()].sort((a, b) =>
    b.count - a.count ||
    Number(a.src.kind !== "dir" && a.dst.kind !== "dir") - Number(b.src.kind !== "dir" && b.dst.kind !== "dir") ||
    a.src.key.localeCompare(b.src.key) || a.dst.key.localeCompare(b.dst.key))
}

function collectExternalOrchestrators(imports, scopeSeeds, ownerOf, byPath) {
  const callers = new Map()
  for (const edge of imports) {
    if (!scopeSeeds.has(edge.dst) || scopeSeeds.has(edge.src) || byPath.get(edge.src)?.kind !== "code") continue
    if (!callers.has(edge.src)) callers.set(edge.src, { path: edge.src, files: new Set(), owners: new Set() })
    const item = callers.get(edge.src)
    item.files.add(edge.dst)
    const owner = ownerOf.get(edge.dst)
    if (owner) item.owners.add(owner.short)
  }
  const ranked = [...callers.values()].sort((a, b) =>
    b.files.size - a.files.size || b.owners.size - a.owners.size || a.path.localeCompare(b.path))
  return { items: ranked.slice(0, 4), omitted: Math.max(0, ranked.length - 4) }
}

/** Same-directory neighbours show as bare names; only cross-directory paths keep their relative form. */
function neighbourLabel(target, self) {
  if (dirname(target) === dirname(self)) return basename(target)
  return target
}

/** `a, b +N` — compact joined list with an exact overflow count. */
const joinLimited = (items, max) => {
  const shown = items.slice(0, max).join(", ")
  return items.length > max ? `${shown} +${items.length - max}` : shown
}

/** Row note: one compact line fragment ` · → deps · ← orchestrators · direct tests: tests`, capped at ROW_NOTE_MAX. */
function rowNoteFor(path, { imports, byPath, testsOf, isDir = false }) {
  if (isDir) return ""
  const label = (p) => neighbourLabel(p, path)
  const outs = imports.filter((e) => e.src === path).map((e) => label(e.dst))
  const ins = imports.filter((e) => e.dst === path && byPath.get(e.src)?.kind === "code").map((e) => label(e.src))
  const tests = (testsOf.get(path) ?? []).map(label)
  // Build with shrinking per-list caps until the whole note fits; never leave a bare ellipsis.
  let note = ""
  for (const cap of [3, 2, 1]) {
    const parts = []
    if (outs.length > 0) parts.push(`→ ${joinLimited(outs, cap)}`)
    if (ins.length > 0) parts.push(`← ${joinLimited(ins, cap)}`)
    if (tests.length > 0) parts.push(`direct tests: ${joinLimited(tests, Math.min(cap, 2))}`)
    if (parts.length === 0) return ""
    note = ` · ${parts.join(" · ")}`
    if (note.length <= ROW_NOTE_MAX) break
  }
  return note.length <= ROW_NOTE_MAX ? note : ` · ${joinLimited([...outs, ...ins], 1)}`
}

/** Inverse of the test list used by `directTests`: seed path → test paths importing it. */
function testsBySeed(imports, byPath, isProc) {
  const map = new Map()
  for (const edge of imports) {
    if (byPath.get(edge.src)?.kind !== "test" || isProc(edge.src)) continue
    if (!map.has(edge.dst)) map.set(edge.dst, [])
    map.get(edge.dst).push(edge.src)
  }
  return map
}

function renderRelations({ fileSeeds, indexedDirs, scopeSeeds, imports, docs, tests, sections, covered, byPath, signals, layerContext = null, omitSubdirectories = false }) {
  const ownerOf = new Map()
  for (const file of fileSeeds) {
    ownerOf.set(file, { key: file, label: file, short: basename(file), kind: "file" })
  }
  for (const dir of indexedDirs) {
    const owner = { key: `${dir.relDir}/`, label: `${dir.relDir}/`, short: `${dir.name}/`, kind: "dir" }
    for (const file of dir.files) ownerOf.set(file, owner)
  }
  const lines = []
  const sortedDirs = [...indexedDirs].sort((a, b) => b.files.size - a.files.size || a.relDir.localeCompare(b.relDir))
  if (!omitSubdirectories && sortedDirs.length > 0) {
    lines.push("Subdirectories:")
    for (const dir of sortedDirs.slice(0, 12)) {
      lines.push(`  - ${dir.relDir}/${dirNote(dir, { byPath, imports, signals })}`)
    }
    if (sortedDirs.length > 12) lines.push(`  … ${sortedDirs.length - 12} subdirectories omitted`)
  }

  const connections = collectOwnerConnections(imports, ownerOf)
  if (connections.length > 0) {
    lines.push("Connections:")
    const shown = connections.slice(0, 24)
    const bySrc = new Map()
    for (const conn of shown) {
      if (!bySrc.has(conn.src.label)) bySrc.set(conn.src.label, [])
      bySrc.get(conn.src.label).push(conn)
    }
    for (const [srcLabel, edges] of bySrc) {
      lines.push(`  ${srcLabel}`)
      for (const conn of edges) {
        const syms = [...conn.symbols].sort()
        const detail = conn.count === 1
          ? edgeText(syms)
          : `${conn.count} edges${syms.length > 0 ? ` · ${syms.slice(0, 5).join(", ")}` : ""}`
        lines.push(`    → ${conn.dst.label} · ${detail}`)
      }
    }
    if (connections.length > 24) lines.push(`    … ${connections.length - 24} connections omitted`)
  }

  const external = collectExternalOrchestrators(imports, scopeSeeds, ownerOf, byPath)
  if (external.items.length > 0) {
    lines.push("External orchestrators:")
    for (const item of external.items) {
      const targetList = [...item.owners].sort().slice(0, 4).join(", ")
      lines.push(`  - ${item.path} · imports ${item.files.size} file${item.files.size === 1 ? "" : "s"} in ${targetList}`)
    }
    if (external.omitted > 0) lines.push(`  … ${external.omitted} orchestrator${external.omitted === 1 ? "" : "s"} omitted`)
  }

  const hasDirSection = !omitSubdirectories && sortedDirs.length > 0
  if (!hasDirSection && connections.length === 0 && external.items.length === 0 && covered.length === 0 && docs.length === 0 && tests.length === 0) {
    return ""
  }
  const knowledge = []
  addKnowledgeLines(knowledge, { docs, tests, sections, byPath, layerContext }, scopeSeeds.size > 100)
  let docCount = 0
  for (const p of scopeSeeds) if (byPath.get(p)?.kind === "doc") docCount += 1
  if (docCount * 2 >= scopeSeeds.size) addCoveredLines(knowledge, covered)
  if (lines.length === 0 && knowledge.length === 0) return ""
  lines.push(...knowledge)
  return ["Relations:", ...lines.map((l) => `  ${l}`)].join("\n")
}

function buildSingleRootLsGraph(root, hitFiles, hitDirs, sync, byDirectory = false) {
  const { db, fileCount, skippedCold, notProject } = sync(root, { maxColdFiles: 2500 })
  // 列出目录归一到仓内相对形，并去重到「最浅的那几个」：一次 walkDirCounts 已覆盖整棵子树，
  // 逐个 hitDir 再走一遍只是把同一棵树数 N 遍（`recursive` 与多层子目录同时列出时尤其明显）。
  const relDirs = []
  for (const abs of hitDirs) {
    const relDir = slash(relative(root, abs)).replace(/\/+$/, "")
    // `relative()` 跳盘时回的是另一盘的绝对路径（`E:\\x`），它不以 `../` 开头；不挡就会变成一条
    // 看着像仓内路径的假目录。
    if (!relDir || relDir === "." || relDir.startsWith("../") || isAbsolute(relDir)) continue
    // 构建产物/依赖树目录不能当递归根：`ls node_modules` 本来允许列这一层，但为它整棵递归是浪费。
    if (relDir.split("/").some((seg) => seg.startsWith(".") || SKIP_DIRS.has(seg))) continue
    relDirs.push({ relDir, abs })
  }
  relDirs.sort((a, b) => a.relDir.length - b.relDir.length || a.relDir.localeCompare(b.relDir))
  const walkRoots = []
  for (const item of relDirs) {
    if (walkRoots.some((parent) => item.relDir.startsWith(`${parent.relDir}/`))) continue
    walkRoots.push(item)
  }
  // 磁盘计数按需算、按走过的根缓存：同一次调用里同一棵子树不重复递归。
  const diskCache = new Map()
  const walkInto = (item) => {
    if (!diskCache.has(item.relDir)) diskCache.set(item.relDir, walkDirCounts(item.relDir, item.abs))
    return diskCache.get(item.relDir)
  }
  const diskInfo = (relDir, abs) => {
    for (const [base, map] of diskCache) {
      if (relDir === base || relDir.startsWith(`${base}/`)) {
        const hit = map.get(relDir)
        if (hit) return hit
      }
    }
    return walkInto({ relDir, abs }).get(relDir) ?? null
  }

  if (notProject) {
    // 项目闸（批 #245）：**静默**，不出拒因行 —— 本档是被动通道，无开关、每次 ls 都跑，而非项目目录
    // 是常态不是故障。清单（条目行 + 尺寸 + 时间）本来就是完整交付物，图只是注记。
    // 拒因只给显式调用六动作；同族先例 = `read` 的图谱头对落 `unlayered` 的文档档不出头。
    return { notes: new Map(), relations: "" }
  }
  if (skippedCold || !db) {
    // 冷仓拿不到图关系，但磁盘侧的档数是现成的。整段融合塌成一行会让「只有过程档的目录」
    // 与真空目录在超大仓上永远分不开 —— 需求验收 12 不因仓库大小失效。
    const notes = new Map()
    for (const item of relDirs) {
      const info = diskInfo(item.relDir, item.abs)
      if (!info) continue
      const parts = []
      if (info.files > 0) parts.push(`${info.files} file${info.files === 1 ? "" : "s"}`)
      if (info.excluded > 0) parts.push(procText(info.excluded))
      if (parts.length === 0) continue
      // 冷仓没有图，「no indexed files」只有当这棵子树确实没有任何可入图档时才是真话。
      const head = info.files === 0 ? " · no indexed files · " : " · "
      notes.set(pathKey(resolve(root, item.relDir)), `${head}${parts.join(" · ")} · graph not built`)
    }
    return { notes, relations: `Relations: cold graph skipped — ${fileCount} files exceed 2500. Run repo_graph(action="overview", target=${JSON.stringify(root)}) to build it explicitly.` }
  }
  try {
    const files = db.prepare("SELECT path, kind FROM files").all()
    const byPath = new Map(files.map((file) => [file.path, file]))
    const dbKeys = new Map(files.map((file) => [pathKey(file.path), file.path]))
    const isProc = processDocPredicate(root)
    // 层上下文解析一次（配对、分域的声明路）；无声明 ⇒ null 走后落
    const layerContext = layerContextFor(root)
    const relOfHit = new Map()
    const fileSeeds = new Set()
    for (const abs of hitFiles) {
      const rel = slash(relative(root, abs))
      const matched = dbKeys.get(pathKey(rel))
      if (matched && !isProc(matched)) {
        fileSeeds.add(matched)
        relOfHit.set(pathKey(abs), matched)
      }
    }
    const indexedDirs = []
    // 摘要模式每个目录行都要数（含零入图档的目录）；默认清单只为「零入图档」的目录算
    // —— 那是「空目录」与「全被排除」唯一分不开的地方；有入图档的目录按设计不报排除数。
    if (byDirectory) for (const item of walkRoots) walkInto(item)
    const procOnlyDirs = []
    for (const item of relDirs) {
      const { relDir, abs } = item
      const prefix = `${relDir}/`
      const memberFiles = new Set()
      for (const file of files) {
        if (file.path.startsWith(prefix) && !isProc(file.path)) memberFiles.add(file.path)
      }
      // 摘要模式里 `no indexed files` 是真话（空行会被读成「没算过」，`0 indexed` 会被读成「索引还没跑完」）；
      // `excluded` 让「空」与「全被过程档默认排除」分成两句话（与 `tree` 的「另有 N 个过程档被排除」同一事实）。
      // `memberFiles` 只收**非过程档**的入图档：过程档目录里的活测试虽然入了图（`walk` 对它们留了口子，
      // 好让它们能被导入、被当成测试），但在**展示口径**上仍是过程档——`tree` 也这么数。
      // 两边用同一口径，`excluded` 才不会把已经数进 `memberFiles` 的支架再数一次。
      if (memberFiles.size > 0 || byDirectory) {
        // 默认清单走到这里的目录**都有入图档**（零入图档的走 else 分支），所以不报排除数；
        // 只有 `byDirectory` 才把磁盘数带进来。
        const excluded = byDirectory ? (diskInfo(relDir, abs)?.excluded ?? 0) : 0
        indexedDirs.push({ name: basename(abs), relDir, files: memberFiles, excluded })
      } else {
        // 默认清单：零入图档的目录原本一行注记都没有，与真空目录长得一模一样（需求验收 12）。
        const info = diskInfo(relDir, abs)
        if (info && info.excluded > 0) procOnlyDirs.push({ relDir, excluded: info.excluded })
      }
    }
    if (fileSeeds.size === 0 && indexedDirs.length === 0 && procOnlyDirs.length === 0) {
      return { notes: new Map(), relations: `Relations: none of the listed entries are indexed in ${root}.` }
    }
    const imports = importEdges(db)
    // 目录级图信号与 `tree` 同源（`dir-signals`）：跨目录入边 / hub 入度都只算一次，不另建口径。
    const signals = buildDirSignals(db)
    const sections = sectionIndex(db)
    const testsOf = testsBySeed(imports, byPath, isProc)
    const notes = new Map()
    for (const [hitKey, seedPath] of relOfHit) {
      const note = rowNoteFor(seedPath, { imports, byPath, testsOf })
      if (note) notes.set(hitKey, note)
    }
    for (const dir of indexedDirs) {
      notes.set(pathKey(resolve(root, dir.relDir)), dirNote(dir, { byPath, imports, signals }))
    }
    for (const dir of procOnlyDirs) {
      notes.set(pathKey(resolve(root, dir.relDir)), ` · no indexed files · ${procText(dir.excluded)}`)
    }
    if (indexedDirs.length === 0) {
      const docOnly = [...fileSeeds].every((p) => byPath.get(p)?.kind === "doc")
      if (docOnly) {
        const covered = docCoveredTargets(db, fileSeeds, byPath, isProc)
        const lines = []
        if (covered.length > 0) addCoveredLines(lines, covered)
        if (lines.length === 0) return { notes, relations: "" }
        return { notes, relations: ["Relations:", ...lines.map((l) => `  ${l}`)].join("\n") }
      }
      const internal = imports.filter((edge) => fileSeeds.has(edge.src) && fileSeeds.has(edge.dst))
      const connectorSelection = selectConnectors(fileSeeds, internal, imports, byPath)
      const connectors = connectorSelection.items
      const connectorPaths = new Set(connectors.map(([path]) => path))
      const docs = directDocuments(db, fileSeeds, byPath, isProc).filter((doc) => !fileSeeds.has(doc.path))
      const tests = directTests(imports, fileSeeds, byPath, isProc).filter((test) => !fileSeeds.has(test.path))
      const extra = []
      addKnowledgeLines(extra, { docs, tests, sections, byPath, layerContext })
      if (extra.length === 0) return { notes, relations: "" }
      return { notes, relations: ["Relations:", ...extra.map((l) => `  ${l}`)].join("\n") }
    }
    const scopeSeeds = new Set(fileSeeds)
    for (const dir of indexedDirs) for (const file of dir.files) scopeSeeds.add(file)
    const docs = directDocuments(db, scopeSeeds, byPath, isProc).filter((doc) => !scopeSeeds.has(doc.path))
    const tests = directTests(imports, scopeSeeds, byPath, isProc).filter((test) => !scopeSeeds.has(test.path))
    const covered = docCoveredTargets(db, scopeSeeds, byPath, isProc)
    // 摘要模式不再整段砍掉关系区：目录行给不出「谁在外面用我」「哪份设计档管我」，只重复自己那一行的
    // 规模与图信号，所以只省 `Subdirectories`，其余跨条目关系照给（需求 F8）。
    return { notes, relations: renderRelations({ fileSeeds, indexedDirs, scopeSeeds, imports, docs, tests, sections, covered, byPath, signals, layerContext, omitSubdirectories: byDirectory }) }
  } finally {
    try { db.close() } catch { /* graph cleanup cannot affect entries */ }
  }
}

function buildWorkspaceProjectSummary(sub, sync) {
  const { db, fileCount, skippedCold, notProject } = sync(sub.root, { maxColdFiles: 2500 })
  // 项目闸（批 #245）：与单仓支同判、同样**静默**（理由见 `buildSingleRootLsGraph`）。
  if (notProject) return `Project: ${sub.name}/ — graph not built (not a declared project)`
  if (skippedCold || !db) {
    // 工作区下每个子仓的冷仓分支**不回磁盘递归**：一次 `ls` 把五个子仓各自走一遍是纯代价，
    // 而工作区行只报子仓级总数，给不出逐目录注记。
    return `Project: ${sub.name}/ — cold graph skipped: ${fileCount} files exceed 2500. Run repo_graph(action="overview", target=${JSON.stringify(sub.root)}) to build it explicitly.`
  }
  try {
    const isProc = processDocPredicate(sub.root)
    const files = db.prepare("SELECT path, kind FROM files").all().filter((f) => !isProc(f.path))
    const byPath = new Map(files.map((f) => [f.path, f]))
    const dirs = new Map()
    for (const file of files) {
      const top = file.path.includes("/") ? `${file.path.split("/")[0]}/` : "(root)"
      dirs.set(top, (dirs.get(top) ?? 0) + 1)
    }
    const rankedDirs = [...dirs.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    const lines = [`Project: ${sub.name}/ · ${kindSummary(new Set(files.map((f) => f.path)), byPath)} (${files.length} indexed)`]
    for (const [dir, count] of rankedDirs.slice(0, 4)) lines.push(`  - ${dir} · ${count} indexed`)
    if (rankedDirs.length > 4) lines.push(`  … ${rankedDirs.length - 4} top directories omitted`)
    return lines.join("\n")
  } finally {
    try { db.close() } catch { /* graph cleanup cannot affect entries */ }
  }
}

function buildWorkspaceGraph(hitDirs, candidates, sync) {
  const dirKeys = new Set(hitDirs.map((dir) => pathKey(dir)))
  const matched = candidates.filter((sub) => dirKeys.has(pathKey(sub.root)))
  if (matched.length === 0) return { notes: new Map(), relations: "" }
  const notes = new Map()
  const lines = [`Relations: workspace · ${matched.length} project${matched.length === 1 ? "" : "s"}`]
  for (const sub of matched.slice(0, 12)) {
    try {
      const summary = buildWorkspaceProjectSummary(sub, sync)
      lines.push(`  ${summary.split("\n").join("\n  ")}`)
      const head = summary.split("\n")[0]
      const kinds = /· (.*?) \(\d+ indexed\)/.exec(head)?.[1]
      if (kinds) notes.set(pathKey(sub.root), ` · ${kinds}`)
    } catch (error) {
      lines.push(`  Project: ${sub.name}/ — ${error?.message || String(error)}; entry list unchanged.`)
    }
  }
  if (matched.length > 12) lines.push(`  … ${matched.length - 12} projects omitted`)
  return { notes, relations: lines.join("\n") }
}

/** Whole-line cap; the entry list is outside this string. Exported for the batch test only. */
export function capRelationsForTest(text, maxChars = LS_WORK_GRAPH_BUDGET) {
  return capRelations(text, maxChars)
}

function capRelations(text, maxChars = LS_WORK_GRAPH_BUDGET) {
  const source = String(text)
  if (source.length <= maxChars) return source
  const lines = source.split("\n")
  const kept = []
  let used = 0
  for (const line of lines) {
    if (used + line.length + 1 > maxChars - 140) break
    kept.push(line)
    used += line.length + 1
  }
  let note = ""
  while (true) {
    const omitted = lines.length - kept.length
    note = `  … ${omitted} relation lines omitted by the ${maxChars}-character budget; entry list unchanged.`
    if (used + note.length <= maxChars || kept.length === 0) break
    used -= kept.pop().length + 1
  }
  return [...kept, note].join("\n")
}

export function buildLsWorkGraph({ args = {}, ctx = {}, targetDir, hitFiles = [], hitDirs = [] }, sync = syncGraph) {
  const cwd = resolve(String(ctx.cwd ?? ctx.agent?.cwd ?? "."))
  const absTarget = targetDir ? resolve(targetDir) : resolve(cwd, String(args.path ?? "."))
  const resolved = resolveQueryRoot(absTarget)
  let built
  if (!resolved.ok && resolved.reason === "workspace") {
    built = buildWorkspaceGraph(hitDirs, resolved.candidates ?? [], sync)
  } else if (resolved.ok) {
    const absFiles = hitFiles.map((p) => (isAbsolute(p) ? resolve(p) : resolve(cwd, p)))
    const absDirs = hitDirs.map((p) => (isAbsolute(p) ? resolve(p) : resolve(cwd, p)))
    built = buildSingleRootLsGraph(resolved.root, absFiles, absDirs, sync, args.byDirectory === true)
  } else {
    built = { notes: new Map(), relations: "Relations: no project root resolved for the listed entries." }
  }
  return { notes: built.notes, relations: built.relations ? capRelations(built.relations) : "" }
}

/** Fuse: append each entry's own note to its row, then the Relations block — one section, entries untouched otherwise. */
export async function appendLsWorkGraph({ args = {}, ctx = {}, rawResult = "", targetDir, hitFiles = [], hitDirs = [], rowPaths = [] }, sync = syncGraph) {
  const raw = String(rawResult)
  if (hitFiles.length === 0 && hitDirs.length === 0) return raw
  try {
    const { notes, relations } = buildLsWorkGraph({ args, ctx, targetDir, hitFiles, hitDirs }, sync)
    return fuseLsOutput(raw, targetDir, notes, relations, rowPaths)
  } catch (error) {
    return `${raw}\nRelations: ${error?.message || String(error)}; entry list unchanged.`
  }
}

/**
 * Fuse the complete entry list with its graph relations into ONE section.
 * `rawResult` = entry rows (+ process-doc report + limit notice); rows keep every original column and only
 * gain a trailing ` · …` note. Non-row lines (report / limit notice) pass through untouched.
 */
export function fuseLsOutput(rawResult, targetDir, notes, relations, rowPaths = []) {
  const base = resolve(targetDir)
  const noteOf = (abs) => notes.get(pathKey(abs)) ?? ""
  // Row shape: `d|-  <name padded to ≥40> <size right-aligned 10>  <mtime>` — the name column may overflow
  // 40 for long names, so anchor on the fixed `  <10-wide size>  <16-char mtime>` tail instead.
  // 前导缩进属于 `recursive` 展开的子层；它不进名字，路径改由 `rowPaths` 按输出顺序给。
  const ROW_TAIL = /^(\s*)([d-])  (.*?)( \[[^\]]+\])?(\s{2,}(?:\d{1,10}|-)\s{2,}\d{4}-\d{2}-\d{2} \d{2}:\d{2})$/
  let cursor = 0
  const rows = String(rawResult).split("\n").map((line) => {
    const m = ROW_TAIL.exec(line)
    if (!m) return line
    const isDir = m[2] === "d"
    const name = m[3].trimEnd()
    // 递归行不能靠名字还原路径（不同层会出现同名目录），按输出顺序取调用方交来的路径。
    const abs = rowPaths.length > cursor ? rowPaths[cursor] : resolve(base, isDir ? name.replace(/\/$/, "") : name)
    cursor += 1
    const note = noteOf(abs)
    return note ? `${line}${note}` : line
  })
  return relations ? [...rows, relations].join("\n") : rows.join("\n")
}
