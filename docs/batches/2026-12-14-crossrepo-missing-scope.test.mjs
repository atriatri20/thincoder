/**
 * 批内单测 · 台账 #258 轴 3（跑完即删，跟批档走）
 *
 * 断链存在性判据：带目录段的裸路径在本仓落空后，宣布 missing 前再看兄弟项目里有没有真身。
 * 夹具是**真文件系统**（`existsSync` 判据 ⇒ 必须造盘），父目录 = 假工作区根。
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { DatabaseSync } from "node:sqlite"
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { rebuildEdgesInTx } from "../../thincoder-core/doc-graph/edges.mjs"
import { resolvesInSiblingProjects } from "../../thincoder-core/doc-graph/edges.mjs"

function makeWorkspace() {
  const ws = mkdtempSync(join(tmpdir(), "ws-crossrepo-"))
  const projA = join(ws, "proj-a")
  const projB = join(ws, "proj-b")
  mkdirSync(join(projA, "docs"), { recursive: true })
  mkdirSync(join(projB, "docs", "design"), { recursive: true })
  writeFileSync(join(projA, "PROJECT-MANIFEST.json"), "{}")
  writeFileSync(join(projB, "PROJECT-MANIFEST.json"), "{}")
  writeFileSync(join(projB, "docs", "design", "peer-design.md"), "# peer\n")
  writeFileSync(join(projA, "docs", "a.md"), "# a\n")
  return { ws, projA, projB }
}

function mkDb(rawRefs) {
  const db = new DatabaseSync(":memory:")
  db.exec(`CREATE TABLE files (path TEXT PRIMARY KEY, kind TEXT, lang TEXT, lines INTEGER, namespace TEXT)`)
  db.exec(`CREATE TABLE exports (file TEXT, symbol TEXT)`)
  db.exec(`CREATE TABLE headings (file TEXT, title TEXT, level INTEGER, line INTEGER)`)
  db.exec(`CREATE TABLE raw_refs (file TEXT, kind TEXT, raw TEXT, detail TEXT, line INTEGER)`)
  db.exec(`CREATE TABLE edges (src TEXT, dst TEXT, kind TEXT, detail TEXT, line INTEGER, state TEXT, symbol TEXT)`)
  db.prepare("INSERT INTO files VALUES (?, 'doc', 'md', 10, null)").run("docs/a.md")
  const ins = db.prepare("INSERT INTO raw_refs VALUES (?, 'doc-path', ?, '', ?)")
  for (const [raw, line] of rawRefs) ins.run("docs/a.md", raw, line)
  return db
}

const missingOf = (db) => db.prepare("SELECT dst FROM edges WHERE state = 'missing'").all().map((r) => r.dst)

test("轴 3 · 兄弟项目里真存在的跨仓裸路径不落 missing（对方 26 条那一类）", () => {
  const { ws, projA, projB } = makeWorkspace()
  try {
    const db = mkDb([["proj-b/docs/design/peer-design.md", 1]])
    rebuildEdgesInTx(db, projA)
    assert.deepEqual(missingOf(db), [], "目标档在持 manifest 的兄弟项目里真存在 ⇒ 按成文判据不该报缺")
    assert.equal(resolvesInSiblingProjects(projA, "proj-b/docs/design/peer-design.md"), true)
    assert.ok(projB.endsWith("proj-b"))
  } finally {
    rmSync(ws, { recursive: true, force: true })
  }
})

test("轴 3 · 正对照：工作区里任何位置都不存在的短尾路径仍落 missing（对方 37 条那一类）", () => {
  const { ws, projA } = makeWorkspace()
  try {
    const db = mkDb([["opex/voyage_opex_af.sql", 1]])
    rebuildEdgesInTx(db, projA)
    assert.deepEqual(missingOf(db), ["opex/voyage_opex_af.sql"], "真断链必须报出来 —— 兄弟解析不是一律放行")
  } finally {
    rmSync(ws, { recursive: true, force: true })
  }
})

test("轴 3 · 无 manifest 的兄弟目录不算引用依据（不拿盘上任意同名档消音）", () => {
  const ws = mkdtempSync(join(tmpdir(), "ws-nomanifest-"))
  try {
    const projA = join(ws, "proj-a")
    const stray = join(ws, "stray")
    mkdirSync(join(projA, "docs"), { recursive: true })
    mkdirSync(join(stray, "docs"), { recursive: true })
    writeFileSync(join(projA, "PROJECT-MANIFEST.json"), "{}")
    writeFileSync(join(stray, "docs", "orphan.md"), "# orphan\n")
    const db = mkDb([["stray/docs/orphan.md", 1]])
    rebuildEdgesInTx(db, projA)
    assert.deepEqual(
      missingOf(db),
      ["stray/docs/orphan.md"],
      "盘上存在但兄弟目录未声明为项目 ⇒ 不构成引用依据，仍报缺",
    )
  } finally {
    rmSync(ws, { recursive: true, force: true })
  }
})

test("轴 3 · escapes 闸先行：`../` 与绝对形仍一律不落 missing（与兄弟解析互不越界）", () => {
  const { ws, projA } = makeWorkspace()
  try {
    const db = mkDb([["../proj-b/docs/design/peer-design.md", 1], ["/abs/peer-design.md", 2], ["docs/inner/x/../../../outside.md", 3]])
    rebuildEdgesInTx(db, projA)
    assert.deepEqual(missingOf(db), [], "越根形由 escapes 闸拦在兄弟解析之前")
  } finally {
    rmSync(ws, { recursive: true, force: true })
  }
})