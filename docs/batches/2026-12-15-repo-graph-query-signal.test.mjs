/**
 * 批内单测 · 台账 #260（repo_graph 查询信号面）
 *
 * 锁两件事，两侧都锁：
 *  ① `resolveTargetInDb` 的路径形未命中闸——路径写错不再落模糊面（P1），
 *     且两条限定各自成立（裸名不拦 ∥ 表外扩展名不拦 ∥ 概念词不拦 ∥ 精确路径不触闸）；
 *  ② `queryOutline` 的两条回执声明（P5 标题判据 ∥ P6 glob 少命中报树内总数）。
 *
 * 跑法：`node --test docs/batches/2026-12-15-repo-graph-query-signal.test.mjs`
 */
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import { test } from "node:test"

import { resolveTargetInDb } from "../../thincoder-core/doc-graph/target-resolve.mjs"
import { queryOutline } from "../../thincoder-core/doc-graph/outline.mjs"

const isProc = () => false

/** 最小 stub 库：四表与真 schema 同名同列（files ∥ exports ∥ raw_refs ∥ headings）。 */
function stubDb({ files = [], exports = [], rawRefs = [], headings = [] }) {
  const db = new DatabaseSync(":memory:")
  db.exec(`
    CREATE TABLE files (path TEXT PRIMARY KEY, kind TEXT, lang TEXT, lines INTEGER, namespace TEXT);
    CREATE TABLE exports (file TEXT, symbol TEXT);
    CREATE TABLE raw_refs (file TEXT, line INTEGER, raw TEXT, kind TEXT);
    CREATE TABLE headings (file TEXT, title TEXT, level INTEGER, line INTEGER);
  `)
  const insFile = db.prepare("INSERT INTO files (path, kind, lang, lines, namespace) VALUES (?, ?, ?, ?, ?)")
  for (const [path, kind, lang, lines] of files) insFile.run(path, kind, lang, lines, null)
  const insExp = db.prepare("INSERT INTO exports (file, symbol) VALUES (?, ?)")
  for (const [file, symbol] of exports) insExp.run(file, symbol)
  const insRef = db.prepare("INSERT INTO raw_refs (file, line, raw, kind) VALUES (?, ?, ?, ?)")
  for (const [file, line, raw, kind] of rawRefs) insRef.run(file, line, raw, kind)
  const insHead = db.prepare("INSERT INTO headings (file, title, level, line) VALUES (?, ?, ?, ?)")
  for (const [file, title, level, line] of headings) insHead.run(file, title, level, line)
  return db
}

const FIXTURE = [
  // 图里**没有** `bms_v2/procedures/voyage/case_main.sql`；真身在别处，图内只有另一个目录下的同名档。
  ["bms_accounting/procedures/voyage/case_main.sql", "code", "sql", 570],
  ["tools/agent.mjs", "code", "js", 120],
  ["docs/core/design/REPO-GRAPH.md", "doc", null, 258],
]

test("P1 跨仓路径写错 ⇒ path-miss + 同名候选（不落模糊面）", () => {
  const db = stubDb({
    files: FIXTURE,
    rawRefs: [["docs/core/design/REPO-GRAPH.md", 40, "case_main", "doc-sym"]],
  })
  const r = resolveTargetInDb(db, "bms_v2/procedures/voyage/case_main.sql", isProc)
  if (r.kind !== "path-miss") throw new Error(`期望 path-miss，实得 ${r.kind}${r.file ? ` → ${r.file.path}` : ""}`)
  if (!Array.isArray(r.candidates)) throw new Error("path-miss 必须带 candidates 数组")
  if (!r.candidates.some((c) => c.path.includes("case_main.sql"))) {
    throw new Error(`候选应含同名档，实得 ${JSON.stringify(r.candidates)}`)
  }
})

test("P1 限定① 裸文件名（无 /）不触闸 —— 落回模糊面", () => {
  const db = stubDb({
    files: FIXTURE,
    rawRefs: [["docs/core/design/REPO-GRAPH.md", 40, "case_main", "doc-sym"]],
  })
  const r = resolveTargetInDb(db, "case_main.sql", isProc)
  if (r.kind === "path-miss") throw new Error("裸名不该触路径形闸（反引号提到过它确实算命中）")
})

test("P1 限定② 表外扩展名不触闸 —— 判据只用两张表的字面", () => {
  const db = stubDb({ files: FIXTURE, rawRefs: [] })
  const r = resolveTargetInDb(db, "some/deep/dir/note.mds", isProc)
  if (r.kind === "path-miss") throw new Error("表外扩展名（.mds）不该触闸，落回既有模糊面")
})

test("P1 概念词含 / 但无扩展名不触闸（docs/design 一类）", () => {
  const db = stubDb({
    files: FIXTURE,
    headings: [["docs/core/design/REPO-GRAPH.md", "实现归属", 2, 20]],
  })
  const r = resolveTargetInDb(db, "docs/design", isProc)
  if (r.kind === "path-miss") throw new Error("无扩展名的形不是路径形，不该被拦")
})

test("P1 同名候选排除 test/ 下测试档（isNonAuthDocPath 口径，2026-12-15 评审处置）", () => {
  // 差异面是 `isTestFilePath`：批内测试档（`docs/batches/…`）`isProc` 本就判 true、两边都排除，
  // 拿它做夹具测不出口径差；真正只被 `isNonAuthDocPath` 排除的是 `test/` 下的测试档。
  const db = stubDb({
    files: [
      ["bms_accounting/procedures/voyage/case_main.mjs", "code", "js", 570],
      ["test/integration/case_main.mjs", "test", "js", 40],
    ],
    rawRefs: [],
  })
  const r = resolveTargetInDb(db, "some/deep/dir/case_main.mjs", isProc)
  if (r.kind !== "path-miss") throw new Error(`期望 path-miss，实得 ${r.kind}`)
  if (r.candidates.some((c) => c.path.startsWith("test/"))) {
    throw new Error(`test/ 下测试档不得作同名候选（与 5/6 级候选面同口径）：${JSON.stringify(r.candidates)}`)
  }
  if (!r.candidates.some((c) => c.path.includes("bms_accounting"))) {
    throw new Error(`非测试档候选应在：${JSON.stringify(r.candidates)}`)
  }
})

test("P1 精确路径仍第 1 级命中，不触闸", () => {
  const db = stubDb({ files: FIXTURE })
  const r = resolveTargetInDb(db, "tools/agent.mjs", isProc)
  if (r.kind !== "file" || r.matchTier !== "exact") {
    throw new Error(`期望 exact 命中，实得 ${r.kind} / ${r.matchTier ?? "—"}`)
  }
})

test("P1 概念词查询未被新闸波及（回归锁）", () => {
  const db = stubDb({
    files: [["docs/core/design/REPO-GRAPH.md", "doc", null, 258]],
    rawRefs: [["docs/core/design/REPO-GRAPH.md", 40, "evidence", "doc-sym"]],
    headings: [["docs/core/design/REPO-GRAPH.md", "验证", 2, 30]],
  })
  const r = resolveTargetInDb(db, "evidence", isProc)
  if (r.kind !== "file") throw new Error(`单 token 概念词应仍命中，实得 ${r.kind}`)
})

async function withTmpTree(body) {
  const root = await mkdtemp(join(tmpdir(), "outline-260-"))
  try {
    await body(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test("P6 glob 零命中 ⇒ 回执报树内总数并给递归写法", async () => {
  await withTmpTree(async (root) => {
    await mkdir(join(root, "docs", "design", "sub"), { recursive: true })
    await writeFile(join(root, "docs", "design", "sub", "deep.md"), "# 深层设计\n\n正文。\n", "utf8")
    const text = await queryOutline(root, { glob: "docs/design/*.md" })
    if (!text.includes("树内共")) throw new Error(`零命中回执应报树内总数，实得：\n${text}`)
    if (!text.includes("**")) throw new Error("零命中回执应给递归写法（** 段），实得：\n${text}")
  })
})

test("P6 glob 命中时回执不变形（回归锁）", async () => {
  await withTmpTree(async (root) => {
    await mkdir(join(root, "docs", "design"), { recursive: true })
    await writeFile(join(root, "docs", "design", "top.md"), "# 顶层设计\n\n正文。\n", "utf8")
    const text = await queryOutline(root, { glob: "docs/design/*.md" })
    if (!text.includes("[Outline")) throw new Error(`命中路径回执形变了：\n${text}`)
    if (text.includes("树内共")) throw new Error("命中时不该报树内总数（那是零命中专属提示）")
  })
})

test("P5 标题 query 零命中 ⇒ 回执声明判据面", async () => {
  await withTmpTree(async (root) => {
    await mkdir(join(root, "docs", "design"), { recursive: true })
    await writeFile(join(root, "docs", "design", "a.md"), "# 顶层设计\n\n## 实现归属\n\n正文含「对账」这个词。\n", "utf8")
    const text = await queryOutline(root, { paths: ["docs/design/a.md"], query: "结算流程" })
    if (!text.includes("仅匹配章节标题")) throw new Error(`零命中应声明判据面，实得：\n${text}`)
    if (!text.includes("doc_search")) throw new Error("零命中应给 doc_search 出口，实得：\n${text}")
  })
})

test("P5 标题 query 命中时不加声明（回归锁）", async () => {
  await withTmpTree(async (root) => {
    await mkdir(join(root, "docs", "design"), { recursive: true })
    await writeFile(join(root, "docs", "design", "a.md"), "# 顶层设计\n\n## 实现归属\n\n正文。\n", "utf8")
    const text = await queryOutline(root, { paths: ["docs/design/a.md"], query: "实现归属" })
    if (!text.includes("命中 1 档")) throw new Error(`命中路径回执形变了：\n${text}`)
    if (text.includes("仅匹配章节标题")) throw new Error("命中时不该加零命中声明")
  })
})