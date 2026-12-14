/**
 * 批内单测 · 台账 #257 两轴（跑完即删，跟批档走）
 *
 * 轴 1 = `resolveByDocTokens` 的文件名亲和轴（经 `resolveTargetInDb` 第 5 级全链）；
 * 轴 2 = `edges.mjs` 两条 missing 分支的 `escapes` 闸（`../` ∥ 中段 `/../` ∥ 前导 `/` 一律不落断链）。
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { DatabaseSync } from "node:sqlite"
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { resolveTargetInDb } from "../../thincoder-core/doc-graph/target-resolve.mjs"
import { rebuildEdgesInTx } from "../../thincoder-core/doc-graph/edges.mjs"

const isProc = () => false

/** 最小图谱夹具：只要 `files` / `raw_refs` / `headings` 三张表就够第 5 级跑。 */
function makeDb(files, docSyms, headings = []) {
  const db = new DatabaseSync(":memory:")
  db.exec(`CREATE TABLE files (path TEXT PRIMARY KEY, kind TEXT, lang TEXT, lines INTEGER, namespace TEXT)`)
  db.exec(`CREATE TABLE raw_refs (file TEXT, kind TEXT, raw TEXT, detail TEXT, line INTEGER)`)
  db.exec(`CREATE TABLE headings (file TEXT, title TEXT, level INTEGER, line INTEGER)`)
  db.exec(`CREATE TABLE exports (file TEXT, symbol TEXT)`)
  db.exec(`CREATE TABLE edges (src TEXT, dst TEXT, kind TEXT, detail TEXT, line INTEGER, state TEXT, symbol TEXT)`)
  const insFile = db.prepare("INSERT INTO files VALUES (?, ?, ?, ?, ?)")
  for (const f of files) insFile.run(f.path, f.kind ?? "doc", "md", f.lines ?? 10, null)
  const insSym = db.prepare("INSERT INTO raw_refs (file, kind, raw, detail, line) VALUES (?, 'doc-sym', ?, '', ?)")
  for (const [file, raw, line] of docSyms) insSym.run(file, raw, line)
  const insHead = db.prepare("INSERT INTO headings VALUES (?, ?, ?, ?)")
  for (const h of headings) insHead.run(...h)
  return db
}

// ── 轴 1：文件名亲和 ────────────────────────────────────────────────────────

test("轴 1 · 文件名含 token 的候选排在证据密度更高的正文候选之前", () => {
  const db = makeDb(
    [
      { path: "v2/doc.md", lines: 790 },
      { path: "v2/logbook.md", lines: 505 },
    ],
    [
      // doc.md 在候选词面命中三次（证据密度更高）
      ["v2/doc.md", "logbook", 55],
      ["v2/doc.md", "logbook_view", 120],
      ["v2/doc.md", "logbook-codes", 200],
      // logbook.md 只命中一次
      ["v2/logbook.md", "logbook", 1],
    ],
  )
  const r = resolveTargetInDb(db, "logbook 台账", isProc)
  assert.equal(r.kind, "file")
  assert.equal(r.file.path, "v2/logbook.md", "文件名正主应压过证据密度更高的邻近档")
  db.close()
})

test("轴 1 · 证据密度裁定不被推翻：两文件名都不含 token 时仍按密度选（evidence 案例回归）", () => {
  const db = makeDb(
    [
      { path: "docs/core/design/TOOLS.md", lines: 900 },
      { path: "docs/core/design/TEAM-LEDGER.md", lines: 400 },
    ],
    [
      ["docs/core/design/TOOLS.md", "evidence", 10],
      ["docs/core/design/TEAM-LEDGER.md", "evidence", 10],
      ["docs/core/design/TEAM-LEDGER.md", "evidence.limit", 20],
      ["docs/core/design/TEAM-LEDGER.md", "evidence.max", 30],
      ["docs/core/design/TEAM-LEDGER.md", "evidence.policy", 40],
    ],
  )
  const r = resolveTargetInDb(db, "evidence", isProc)
  assert.equal(r.kind, "file")
  assert.equal(
    r.file.path,
    "docs/core/design/TEAM-LEDGER.md",
    "两文件名均不含该词 ⇒ 文件名轴零作用，证据密度（变体行数）仍是主判据",
  )
  db.close()
})

// 注：单 token query（如 "logbook"）会在第 4 级子串匹配就被截获（路径含该词的档 → ambiguous），
// 到不了第 5 级 —— 文件名亲和轴只在**多词** query 时生效（整串不含任何文件名，第 4 级落空）。
// 所以本例用两词 query，并让两档文件名都含同一 token（文件名轴打平），由证据密度定序。
test("轴 1 · 文件名轴打平时落回证据密度（token 种类数），不产生新的不确定性", () => {
  const db = makeDb(
    [
      { path: "v2/logbook.md", lines: 505 },
      { path: "v2/beta-logbook.md", lines: 300 },
    ],
    [
      ["v2/logbook.md", "logbook", 10],
      ["v2/beta-logbook.md", "logbook", 5],
      ["v2/beta-logbook.md", "ledger", 6],
    ],
  )
  const r = resolveTargetInDb(db, "logbook ledger", isProc)
  assert.equal(r.kind, "file")
  assert.equal(r.file.path, "v2/beta-logbook.md", "两文件名同含 logbook ⇒ 文件名轴并列，证据密度（token 种类数 2>1）定序")
  db.close()
})

// ── 轴 2：断链口径（`../` 与越根形不落 missing） ────────────────────────────

test("轴 2 · `../` 跨仓形引用不落 missing（与 doc_check 的出仓豁免同口径）", () => {
  const root = mkdtempSync(join(tmpdir(), "graph-esc-"))
  try {
    const db = new DatabaseSync(":memory:")
    db.exec(`CREATE TABLE files (path TEXT PRIMARY KEY, kind TEXT, lang TEXT, lines INTEGER, namespace TEXT)`)
    db.exec(`CREATE TABLE exports (file TEXT, symbol TEXT)`)
    db.exec(`CREATE TABLE headings (file TEXT, title TEXT, level INTEGER, line INTEGER)`)
    db.exec(`CREATE TABLE raw_refs (file TEXT, kind TEXT, raw TEXT, detail TEXT, line INTEGER)`)
    db.exec(`CREATE TABLE edges (src TEXT, dst TEXT, kind TEXT, detail TEXT, line INTEGER, state TEXT, symbol TEXT)`)
    db.prepare("INSERT INTO files VALUES (?, ?, ?, ?, ?)").run("docs/v2/voyage.md", "doc", "md", 50, null)
    db.prepare("INSERT INTO raw_refs VALUES (?, 'doc-path', ?, '', ?)").run(
      "docs/v2/voyage.md",
      "../v2-voyage/docs/design/voyage-ledger-logbook-node-design.md",
      53,
    )
    rebuildEdgesInTx(db, root)
    const missing = db.prepare("SELECT dst FROM edges WHERE state = 'missing'").all()
    assert.equal(missing.length, 0, "出仓形一律不看 —— 不得产出断链")
    db.close()
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("轴 2 · 中段 `/../` 越根形与盘符绝对形同样不落 missing", () => {
  const root = mkdtempSync(join(tmpdir(), "graph-esc2-"))
  try {
    const db = new DatabaseSync(":memory:")
    db.exec(`CREATE TABLE files (path TEXT PRIMARY KEY, kind TEXT, lang TEXT, lines INTEGER, namespace TEXT)`)
    db.exec(`CREATE TABLE exports (file TEXT, symbol TEXT)`)
    db.exec(`CREATE TABLE headings (file TEXT, title TEXT, level INTEGER, line INTEGER)`)
    db.exec(`CREATE TABLE raw_refs (file TEXT, kind TEXT, raw TEXT, detail TEXT, line INTEGER)`)
    db.exec(`CREATE TABLE edges (src TEXT, dst TEXT, kind TEXT, detail TEXT, line INTEGER, state TEXT, symbol TEXT)`)
    db.prepare("INSERT INTO files VALUES (?, ?, ?, ?, ?)").run("docs/a.md", "doc", "md", 10, null)
    const ins = db.prepare("INSERT INTO raw_refs VALUES (?, 'doc-path', ?, '', ?)")
    ins.run("docs/a.md", "docs/inner/x/../../../outside.md", 1) // 中段越根
    ins.run("docs/a.md", "/abs/outside.md", 2) // 前导 `/`
    rebuildEdgesInTx(db, root)
    assert.equal(db.prepare("SELECT dst FROM edges WHERE state = 'missing'").all().length, 0)
    db.close()
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("轴 2 · 正对照：仓内真缺的档仍落 missing（闸不是一律放行）", () => {
  const root = mkdtempSync(join(tmpdir(), "graph-esc3-"))
  try {
    mkdirSync(join(root, "docs"), { recursive: true })
    const db = new DatabaseSync(":memory:")
    db.exec(`CREATE TABLE files (path TEXT PRIMARY KEY, kind TEXT, lang TEXT, lines INTEGER, namespace TEXT)`)
    db.exec(`CREATE TABLE exports (file TEXT, symbol TEXT)`)
    db.exec(`CREATE TABLE headings (file TEXT, title TEXT, level INTEGER, line INTEGER)`)
    db.exec(`CREATE TABLE raw_refs (file TEXT, kind TEXT, raw TEXT, detail TEXT, line INTEGER)`)
    db.exec(`CREATE TABLE edges (src TEXT, dst TEXT, kind TEXT, detail TEXT, line INTEGER, state TEXT, symbol TEXT)`)
    db.prepare("INSERT INTO files VALUES (?, ?, ?, ?, ?)").run("docs/a.md", "doc", "md", 10, null)
    db.prepare("INSERT INTO raw_refs VALUES (?, 'doc-path', ?, '', ?)").run("docs/a.md", "docs/nope.md", 1)
    rebuildEdgesInTx(db, root)
    const missing = db.prepare("SELECT dst, kind FROM edges WHERE state = 'missing'").all()
    assert.equal(missing.length, 1, "仓内真断链必须报出来 —— 闸只挡越根形")
    assert.equal(missing[0].dst, "docs/nope.md")
    db.close()
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})