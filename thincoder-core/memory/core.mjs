/**
 * memory/core.mjs — memory CRUD, hybrid retrieval, embedding management.
 * The disk-truth row-match + deletion family (matchMemoryRows/deleteWhere/deleteByUid/remove/
 * assertPathInside) lives in delete.mjs — this module imports nothing from it (delete.mjs
 * imports fetchEntry/syncDir from here).
 */

import { parseEntry, serializeEntry, entryFilename } from "../markdown.mjs"
import { embed, embedTolerant, cosine, toBlob, fromBlob } from "../embedding.mjs"
import { scanVectors, createTopK } from "./scan.mjs"
import { normalizeOrigin } from "./origin.mjs"
import { readFile, stat, readdir, writeFile, mkdir } from "node:fs/promises"
import { join } from "node:path"
import { segmentCJK, VALID_TYPES, SCHEMA_VERSION, EMBED_TEXT_MAX_LEN } from "./schema.mjs"
// FTS 语言面单源外提（会话索引批 · SESSION.md §6.19）：本档只取用 + re-export 保名面
// （零行为变更——实现住叶子档 `fts-text.mjs`）。
import { buildFtsQuery } from "../fts-text.mjs"
export { buildFtsQuery } from "../fts-text.mjs"
import { safeSliceUTF16 } from "../text-budget.mjs"

const EMBED_BATCH_SIZE = 256
export { EMBED_TEXT_MAX_LEN } from "./schema.mjs" // 预算单源住 schema.mjs（2026-12-12 批 #229：分块器与 v11 迁移同读）；本行保旧导入面（`code-search.mjs` 等）逐字零改
const DEFAULT_LIST_LIMIT = 50

/**
 * Write a memory entry. entry: { type, title, content, tags? }
 * Returns the new entry id.
 */
export async function put(memory, { type, title, content, tags = "" }) {
  if (!VALID_TYPES.has(type)) {
    throw new Error(`Invalid memory type "${type}"; expected one of: ${[...VALID_TYPES].join(", ")}`)
  }
  if (!title || !content) throw new Error("memory entry requires title and content")
  const now = Date.now()
  const stmt = memory.db.prepare(
    `INSERT INTO entries (type, title, content, tags, seg_title, seg_content, seg_tags, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const info = stmt.run(type, title, content, tags, segmentCJK(title), segmentCJK(content), segmentCJK(tags), now, now)
  return Number(info.lastInsertRowid)
}

/**
 * Hybrid retrieval: FTS5(BM25) + vector cosine, RRF(k=60) merged ranking.
 * Falls back to pure FTS when no embedder. Results include layer label.
 * Returns [{ id, layer, type, title, content, tags, rank }]
 */
export async function search(memory, query, { limit = 5 } = {}) {
  const ftsQuery = buildFtsQuery(query)
  const ftsList = ftsQuery ? ftsSearch(memory, ftsQuery, Math.max(limit * 4, 20)) : []

  if (!memory.embedder) return ftsList.slice(0, limit)

  // ---- vector channel ----
  let ensured
  try { ensured = await ensureEmbeddings(memory) } catch (e) {
    console.error(`[memory] embedding ensure failed, falling back to FTS-only: ${e.message}`)
    return ftsList.slice(0, limit)
  }
  if (ensured?.mismatch) { // §6.14 B7 读面零写：模型键失配 ⇒ 本面向量通道降级 FTS-only + 一行可见（失效执行归维护口）
    console.warn("[memory] embedding model mismatch — vector channel degraded to FTS-only this run (rebuild runs at maintenance: sync tail / reindex)")
    return ftsList.slice(0, limit)
  }
  let qvec
  try { [qvec] = await embed(memory.embedder, [query]) } catch (e) {
    console.error(`[memory] query embedding failed, falling back to FTS-only: ${e.message}`)
    return ftsList.slice(0, limit)
  }
  // §6.11 读缝归一（单点取名——函数体内一律用归一值）
  const projectOrigin = normalizeOrigin(memory.projectOrigin)
  const vecFilter = projectOrigin ? `AND (layer = 'team' OR origin = ?)` : ""
  const vecParams = projectOrigin ? [projectOrigin] : []
  // TUI-OOM-ROOTCAUSE（MEMORY.md §6.8）：分块扫描 + 有界 top-K（原全表 .all() 物化 +
  // 全量排序——峰值 = 块 + K；召回语义不变）。两表各自游标扫描、共享同一 top-K。
  // TUI 假死批（§6.10）：scanVectors = async（让出）——游标键缺省 rowid（= 本表 PK 别名，零改）。
  const top = createTopK(Math.max(limit * 4, 20))
  const onRow = (r) => top.push({ id: r.uid, score: cosine(qvec, fromBlob(r.embedding)) })
  await scanVectors(memory.db, `SELECT rowid, 'personal:' || id AS uid, embedding FROM entries WHERE embedding IS NOT NULL`, [], { onRow })
  await scanVectors(memory.db, `SELECT rowid, layer || ':' || COALESCE(origin, '') || ':' || path AS uid, embedding FROM files WHERE embedding IS NOT NULL ${vecFilter}`, vecParams, { onRow })
  const vecList = top.list()

  // ---- RRF merge ----
  const K = 60
  const scores = new Map()
  ftsList.forEach((r, i) => scores.set(r.id, (scores.get(r.id) ?? 0) + 1 / (K + i + 1)))
  vecList.forEach((r, i) => scores.set(r.id, (scores.get(r.id) ?? 0) + 1 / (K + i + 1)))

  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id, score]) => {
      const entry = fetchEntry(memory, id)
      return entry ? { ...entry, rrf: score } : null
    })
    .filter(Boolean)
}

/** Pure FTS search (two-table merge, sorted by bm25), used as the positional input for RRF */
export function ftsSearch(memory, ftsQuery, limit) {
  const personal = memory.db.prepare(`
    SELECT e.id, e.type, e.title, e.content, e.tags, bm25(entries_fts) AS rank
    FROM entries_fts JOIN entries e ON e.id = entries_fts.rowid
    WHERE entries_fts MATCH ?
    ORDER BY rank LIMIT ?
  `).all(ftsQuery, limit).map((r) => ({ ...r, layer: "personal", id: `personal:${r.id}` }))

  const projectOrigin = normalizeOrigin(memory.projectOrigin) // §6.11 读缝归一
  const originFilter = projectOrigin ? `AND (f.layer = 'team' OR f.origin = ?)` : ""
  const originParams = projectOrigin ? [ftsQuery, projectOrigin, limit] : [ftsQuery, limit]
  const files = memory.db.prepare(`
    SELECT f.layer, f.origin, f.path, f.type, f.title, f.content, f.tags, f.author, bm25(files_fts) AS rank
    FROM files_fts JOIN files f ON f.rowid = files_fts.rowid
    WHERE files_fts MATCH ? ${originFilter}
    ORDER BY rank LIMIT ?
  `).all(...originParams).map((r) => ({ ...r, id: `${r.layer}:${r.origin}:${r.path}` }))

  return [...personal, ...files].sort((a, b) => a.rank - b.rank).slice(0, limit)
}

/** Fetch a full entry by unified id (personal:<n> / project:<origin>:<path> / team:<origin>:<path>)
 *  Note: since v9 the files table PK is (layer, origin, path); the same layer+path may span multiple origins.
 *  For project layer, prefers the row matching projectOrigin; for team layer, returns any row (first match when multiple team repos share a path). */
export function fetchEntry(memory, uid) {
  const [layer, ...rest] = uid.split(":")
  if (layer === "personal") {
    const r = memory.db.prepare(`SELECT id, type, title, content, tags FROM entries WHERE id = ?`).get(Number(rest[0]))
    return r ? { ...r, layer, id: uid } : null
  }
  // Files branch: origins may contain colons (Windows drive letters, e.g. project:C:\dir:file.md),
  // so the LAST colon is always the origin/path separator — same parsing as deleteByUid.
  // origin may be empty (compat with the old `project::file.md` format).
  const lastColon = uid.lastIndexOf(":")
  const origin = lastColon > layer.length ? uid.slice(layer.length + 1, lastColon) : ""
  const path = lastColon > layer.length ? uid.slice(lastColon + 1) : uid.slice(layer.length + 1)
  const projectOrigin = normalizeOrigin(memory.projectOrigin) // §6.11 读缝归一（uid 解析面零改——`fetchEntry` 余量兜底仍在）
  if (layer === "project" && projectOrigin) {
    const r = memory.db.prepare(`SELECT type, title, content, tags, author FROM files WHERE layer = ? AND origin = ? AND path = ?`).get(layer, origin || projectOrigin, path)
    if (r) return { ...r, layer, id: uid }
  }
  // team layer or project fallback: query by origin+path; when origin is empty, degrade to path-only (compat with old UID)
  if (origin) {
    const r = memory.db.prepare(`SELECT type, title, content, tags, author FROM files WHERE layer = ? AND origin = ? AND path = ?`).get(layer, origin, path)
    if (r) return { ...r, layer, id: uid }
  }
  const r = memory.db.prepare(`SELECT type, title, content, tags, author FROM files WHERE layer = ? AND path = ?`).get(layer, path || rest.join(":"))
  return r ? { ...r, layer, id: uid } : null
}

/**
 * Lazy embedding: batch-compute vectors for entries that don't have them yet (slow first time, zero cost thereafter).
 * When the embedding model changes the READ face performs ZERO writes (§6.14 B7): it only reports the
 * mismatch back (`{ mismatch }`) so callers degrade to FTS-only; invalidation (clear + re-key) runs at
 * the maintenance entry `invalidateStaleEmbeddings` (sync tail ∕ /reindex ∕ desktop ∕ VSC build).
 * Guarded by a module-level lock — concurrent fire-and-forget callers share the same promise,
 * so embedding API calls are never duplicated.
 */
let _embedLock = null
export function ensureEmbeddings(memory) {
  if (_embedLock) return _embedLock
  _embedLock = _runEnsureEmbeddings(memory).finally(() => { _embedLock = null })
  return _embedLock
}

async function _runEnsureEmbeddings(memory) {
  const modelKey = memory.embedder.model
  const stored = memory.db.prepare(`SELECT value FROM meta WHERE key = 'embedding_model'`).get()?.value
  // §6.14 B7 读面零写：失配 ⇒ **不执行**失效（不清向量 ∕ 不落键——执行归维护口）；本面回降级信号。
  const mismatch = stored !== modelKey
  if (!mismatch) {
    const pendingEntries = memory.db.prepare(`SELECT id, title, content FROM entries WHERE embedding IS NULL LIMIT ${EMBED_BATCH_SIZE}`).all()
    const pendingFiles = memory.db.prepare(`SELECT rowid, title, content FROM files WHERE embedding IS NULL LIMIT ${EMBED_BATCH_SIZE}`).all()
    if (pendingEntries.length + pendingFiles.length > 0) {
      const items = [...pendingEntries, ...pendingFiles]
      const texts = items.map((r) => `${r.title}\n${safeSliceUTF16(r.content, EMBED_TEXT_MAX_LEN)}`)
      // #859（MEMORY.md §6.3 ∥ D-MEM31）：400 类毒行逐条隔离——null 行跳过不写（backlog 不堵）+ 一行可见回执
      const { vectors: vecs, skipped } = await embedTolerant(memory.embedder, texts)
      if (skipped.length) console.warn(`[memory] embedding skipped ${skipped.length} row(s, first): ${skipped[0]}`)
      const updateEntry = memory.db.prepare(`UPDATE entries SET embedding = ? WHERE id = ?`)
      pendingEntries.forEach((r, i) => { if (vecs[i]) updateEntry.run(toBlob(vecs[i]), r.id) })
      const updateFile = memory.db.prepare(`UPDATE files SET embedding = ? WHERE rowid = ?`)
      pendingFiles.forEach((r, i) => { if (vecs[pendingEntries.length + i]) updateFile.run(toBlob(vecs[pendingEntries.length + i]), r.rowid) })
    }
  }
  // 逐面判定 + 回填（code ∕ doc 面自持模型键——同判据；失配面同样零写回降级信号）
  const { ensureCodeEmbeddings } = await import("./code-sync.mjs")
  const { ensureDocEmbeddings } = await import("./docs.mjs")
  const code = await ensureCodeEmbeddings(memory)
  const doc = await ensureDocEmbeddings(memory)
  return { mismatch, code: Boolean(code?.mismatch), doc: Boolean(doc?.mismatch) }
}

/**
 * 维护口失效**执行**（§6.14 B7 ∕ D-MEM25）：模型键失配的面 ⇒ 清该面向量 + 落键（一次性重写）。
 * **读面禁调**（search ∕ codeSearch ∕ docSearch 只判定降级）；调用点 = 同步尾（codeSync ∕ docSync——
 * 覆盖 /reindex ∕ 桌面 ∕ VSC 构建三条维护路径）。返回被清的面键（空数组 = 无失配，零写）。
 */
export function invalidateStaleEmbeddings(memory) {
  if (!memory.embedder) return []
  const modelKey = memory.embedder.model
  const upsert = memory.db.prepare(`INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value`)
  const faces = [["embedding_model", ["entries", "files"]], ["code_embedding_model", ["code_chunks"]], ["doc_embedding_model", ["doc_chunks"]]]
  const invalidated = []
  for (const [key, tables] of faces) {
    if (memory.db.prepare(`SELECT value FROM meta WHERE key = ?`).get(key)?.value === modelKey) continue
    for (const t of tables) memory.db.prepare(`UPDATE ${t} SET embedding = NULL`).run()
    upsert.run(key, modelKey)
    invalidated.push(key)
  }
  return invalidated
}

/**
 * Write a markdown memory entry to the specified layer directory (project/team) and index it immediately.
 * Writes the file only — the project layer never performs git operations on the user's project repo;
 * team layer commit+push is handled by gitmem.mjs.
 * Returns the filename.
 */
export async function putMarkdown(memory, { layer, dir, type, title, content, tags = [], author = "unknown" }) {
  if (layer !== "project" && layer !== "team") throw new Error(`invalid markdown layer: ${layer}`)
  const filename = entryFilename(title)
  const markdown = serializeEntry({ type, title, tags, author }, content)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, filename), markdown, "utf8")
  await indexMarkdownFile(memory, { layer, dir, filename })
  return filename
}

/**
 * Sync a markdown directory to the index: new/changed (by mtime) entries are re-indexed,
 * vanished entries are removed from the index.
 */
export async function syncDir(memory, { layer, dir }) {
  const origin = normalizeOrigin(dir) // §6.11 写缝归一（目录 I/O 用原样 dir；与库面比较一律用归一值）
  let names
  try {
    names = (await readdir(dir)).filter((n) => n.endsWith(".md"))
  } catch {
    names = []
  }

  const indexed = new Map(
    memory.db.prepare(`SELECT path, mtime_ms FROM files WHERE layer = ? AND origin = ?`).all(layer, origin).map((r) => [r.path, r.mtime_ms]),
  )

  let added = 0, updated = 0, skipped = 0
  for (const filename of names) {
    let mtimeMs
    // 档在 readdir 与 stat 之间消失 / 不可读 ⇒ 跳过本行（**不**移出 stale 候选：该文件已无
    // 盘面依据，交由下方清理移除其索引行——避免 stat 抛出打断整趟 sync，调用面
    // `deleteByUid` 先 unlink 后 syncDir，抛出即「删除已成功却报失败」）
    try { mtimeMs = Math.floor((await stat(join(dir, filename))).mtimeMs) } catch { continue }
    const old = indexed.get(filename)
    const isNew = old === undefined
    if (!isNew && old === mtimeMs) {
      // 已见且未变：行完好——**必须**移出 stale 候选（既有缺陷修复：原 `continue` 不带
      // delete ⇒ 未变文件被下方清理误删，索引在两次 sync 间 1→0→1 翻覆；T-O1 暴露）
      skipped++
      indexed.delete(filename)
      continue
    }
    try {
      await indexMarkdownFile(memory, { layer, dir, filename, mtimeMs })
    } catch (e) {
      console.error(`[memory] skip ${layer}/${filename}: ${e.message}`)
      skipped++
      indexed.delete(filename)
      continue
    }
    if (isNew) added++
    else updated++
    indexed.delete(filename)
  }

  let removed = 0
  for (const stale of indexed.keys()) {
    memory.db.prepare(`DELETE FROM files WHERE layer = ? AND origin = ? AND path = ?`).run(layer, origin, stale)
    removed++
  }
  return { added, updated, removed, skipped }
}

/** Parse a single .md and upsert into the files table */
export async function indexMarkdownFile(memory, { layer, dir, filename, mtimeMs }) {
  const origin = normalizeOrigin(dir) // §6.11 写缝归一（文件 I/O 用原样 dir；origin 列用归一值）
  const abs = join(dir, filename)
  const mtime = mtimeMs ?? Math.floor((await stat(abs)).mtimeMs)
  const { meta, content } = parseEntry(await readFile(abs, "utf8"))
  const tags = meta.tags.join(" ")
  memory.db.prepare(`
    INSERT INTO files (layer, origin, path, type, title, content, tags, author, mtime_ms, seg_title, seg_content, seg_tags, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(layer, origin, path) DO UPDATE SET
      type=excluded.type, title=excluded.title, content=excluded.content, tags=excluded.tags,
      author=excluded.author, mtime_ms=excluded.mtime_ms, origin=excluded.origin,
      seg_title=excluded.seg_title, seg_content=excluded.seg_content, seg_tags=excluded.seg_tags,
      updated_at=excluded.updated_at
  `).run(
    layer, origin, filename, meta.type, meta.title, content, tags, meta.author, mtime,
    segmentCJK(meta.title), segmentCJK(content), segmentCJK(tags), Date.now(),
  )
}

/** List entries, optionally filtered by type */
export async function list(memory, { type, limit = DEFAULT_LIST_LIMIT } = {}) {
  if (type) {
    if (!VALID_TYPES.has(type)) throw new Error(`Invalid memory type "${type}"`)
    return memory.db
      .prepare(`SELECT id, type, title, content, tags, updated_at FROM entries WHERE type = ? ORDER BY updated_at DESC LIMIT ?`)
      .all(type, limit)
  }
  return memory.db
    .prepare(`SELECT id, type, title, content, tags, updated_at FROM entries ORDER BY updated_at DESC LIMIT ?`)
    .all(limit)
}

/** §6 clear action: wipe ALL personal entries (pure DB rows — files are project/team only).
 *  FTS + embedding go with the row triggers. Returns the number of deleted rows. */
export function clearPersonal(memory) {
  const { changes } = memory.db.prepare(`DELETE FROM entries`).run()
  return changes
}

/**
 * 检索回执的每块正文预算与向量通道降级行（2026-12-12 批 #228）。两件都是 `doc_search` ∥ `code_search`
 * **共用**的 —— 两个工具工厂同住本档下游（`docs.mjs` 静态引 `code-search.mjs` 的 `searchOrigins`），
 * 常量若住在其中一侧，另一侧引它即成环，所以住在这里（两者的共同下游）。
 *
 * 截断必须可辨：块预算硬切时，尾部判据句被切掉，而回执形态与「这一节就这么短」完全同形 ——
 * 模型把片段读成全篇。故截断处显式报本节全字数并给 `read` 入口（`L<起>-L<止>`）。
 */
export const CHUNK_RECEIPT_MAX = 2000

/**
 * RRF 名次分（2026-12-12 批 #228 评审 #5/#6）：`doc_search` 与 `code_search` 两侧同口径 ——
 * 名次分公式原先各写一遍（`docs.mjs` 一份、`code-search.mjs` 内联一份），同批内两种写法即分叉面。
 * 对到达序 i 单调递减，所以未加权时次序 = 原名次序。
 */
export const RRF_K = 60
export const rankScore = (i) => 1 / (RRF_K + i + 1)

/**
 * 向量通道未启用时的回执头行。三种降级各有独立文案 —— 「没配」「模型换了」「取回失败」在模型
 * 那边是三件不同的事（前者要配 embedder，中者要换回模型或重建索引，后两者是运行时故障），
 * 收敛成一句就分不出来了。
 * 立论按「向量通道未启用、本次为词法匹配」，**不**写成「索引没跑」：索引面比图谱面宽
 * （`schema.mjs` 的 `DOC_EXTS` ∥ `MAX_DOC_FILE_BYTES`），块确实检索到了，缺的是语义近邻那一路。
 */
export function retrievalDegradationNote(kind) {
  if (kind === "no-embedder") return "[检索降级] 向量通道未启用（未配置 embedder）—— 本次为词法匹配，语义近邻不在候选内；要语义检索请配 embedding.apiKey（配了即开、没配即关，无独立开关）。"
  if (kind === "model-mismatch") return "[检索降级] 向量通道模型键与库内不一致 —— 已降级为词法匹配；换回原模型或重建索引后恢复语义检索。"
  if (kind === "vector-failed") return "[检索降级] 向量通道本次取回失败 —— 已降级为词法匹配；语义近邻可能缺席。"
  return ""
}

/**
 * 在检索结果数组上挂降级标记（`no-embedder` ∥ `model-mismatch` ∥ `vector-failed`）。挂数组属性而不是改返回形状：
 * `Array.isArray` 的调用方（注入面 `setup.mjs` ∥ 语义候选 `semanticCandidates`）与 map/filter 链零改；
 * 只有工具回执面读它（`retrievalDegradationNote`）。
 * 标记**只挂不清**：正常路径不调用本函数，故无数组残留；若将来任何一处对同一数组复用/缓存，
 * 须先清或换新数组，否则上一趟的降级说明会被带进这一趟。
 */
export function markRetrievalDegraded(list, kind) {
  list._retrievalDegraded = kind
  return list
}

/**
 * `doc_search` ∥ `code_search` 回执尾的图谱归属段（需求 F10 · 设计 §4.2 · 2026-12-12）。
 * 两个工具工厂共用这一处 —— 归属判据单源在 `doc-graph/search-augment.mjs` 的 `annotateSearchHits`，
 * 与 `grep` 就地注记同一套边查询。本档只做「动态 import + 降级」的壳：`search-augment` 的静态
 * 闭包经 `store.mjs` 达 `node:sqlite`，不得被端壳静态引用（W8 契约②），故走 `await import`。
 * `hits` = 命中行数组 `[{ path, origin? }]`（路径相对命中行 origin；取回面已携 origin，评审 #3）；
 * `fallbackRoot` 只兜缺值/旧空值（`codeOrigin`）。
 * 零命中 ∥ 冷仓 ∥ 未入图 ∥ 异常 ⇒ 空串或一行降级说明，原回执照常返回。
 */
export async function appendSearchAttribution(text, hits, fallbackRoot) {
  if (!text || !Array.isArray(hits) || hits.length === 0) return text
  try {
    const { annotateSearchHits } = await import("../doc-graph/search-augment.mjs")
    const section = annotateSearchHits({ hits, fallbackRoot: fallbackRoot ?? null })
    return section ? `${text}\n\n${section}` : text
  } catch (error) {
    // 需求 F10 逐字「图不可用降级为原回执加一行说明」——import 失败 ≠ 零命中，两者在输出上不得同形（评审 #1）。
    return `${text}\n\n[Knowledge · repo_graph] 归属段加载失败：${error?.message || String(error)}；原始检索结果不受影响。`
  }
}
