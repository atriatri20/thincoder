/**
 * 批内单测 · 台账 #258 轴 3（跑完即删，跟批档走）
 *
 * 断链存在性判据：带目录段的裸路径在本仓落空后，宣布 missing 前再看兄弟项目里有没有真身。
 * 夹具是**真文件系统**（`existsSync` 判据 ⇒ 必须造盘），父目录 = 假工作区根。
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { DatabaseSync } from "node:sqlite"
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { rebuildEdgesInTx, resolvesInSiblingProjects } from "../../thincoder-core/doc-graph/edges.mjs"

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

function mkDb(rawRefs, { src = "docs/a.md", kind = "doc-path" } = {}) {
  const db = new DatabaseSync(":memory:")
  db.exec(`CREATE TABLE files (path TEXT PRIMARY KEY, kind TEXT, lang TEXT, lines INTEGER, namespace TEXT)`)
  db.exec(`CREATE TABLE exports (file TEXT, symbol TEXT)`)
  db.exec(`CREATE TABLE headings (file TEXT, title TEXT, level INTEGER, line INTEGER)`)
  db.exec(`CREATE TABLE raw_refs (file TEXT, kind TEXT, raw TEXT, detail TEXT, line INTEGER)`)
  db.exec(`CREATE TABLE edges (src TEXT, dst TEXT, kind TEXT, detail TEXT, line INTEGER, state TEXT, symbol TEXT)`)
  db.prepare("INSERT INTO files VALUES (?, 'doc', 'md', 10, null)").run(src)
  const ins = db.prepare("INSERT INTO raw_refs VALUES (?, ?, ?, '', ?)")
  for (const [raw, line] of rawRefs) ins.run(src, kind, raw, line)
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

test("轴 3 · `code-cites` 支同闸（评审 #2）：源码头注引兄弟仓档也不落 missing", () => {
  const { ws, projA } = makeWorkspace()
  try {
    const db = mkDb([["proj-b/docs/design/peer-design.md", 3]], { src: "docs/a.mjs", kind: "code-cite" })
    rebuildEdgesInTx(db, projA)
    assert.deepEqual(missingOf(db), [], "两条 missing 分支同闸，另一条漏接就是半截修复")
  } finally {
    rmSync(ws, { recursive: true, force: true })
  }
})

test("轴 3 · escapes 闸先行：越根形一律不落 missing（与兄弟解析互不越界）", () => {
  const { ws, projA } = makeWorkspace()
  try {
    // 判别力（评审 #1 · 变异测试实证）：两条越根引用的**目标在盘上都不存在** ——
    // 拿盘上真存在的跳仓档做夹具时，删掉 escapes 闸仍会经 `existsSync(resolve(root, …))` 通过
    //（实测变异体下五例全绿、判别力为零），闸就白写了。只拿真不存在的路径，闸一失效就落 missing。
    const db = mkDb([["../nowhere/gone.md", 1], ["docs/../outside-deleted.md", 2]])
    rebuildEdgesInTx(db, projA)
    assert.deepEqual(missingOf(db), [], "越根形由 escapes 闸拦在兄弟解析之前（闸失效时本例转红）")
    // 反面对照：同样不存在、但**不**越根的短尾路径必须落 missing —— 证明上一条的「空」不是全体放行。
    const db2 = mkDb([["nowhere/also-gone.md", 1]])
    rebuildEdgesInTx(db2, projA)
    assert.deepEqual(missingOf(db2), ["nowhere/also-gone.md"], "不越根的真空引用仍报缺")
    // code-cites 支同形覆盖：两支的 escapes 表达式逐字相同，但分支各自判 —— 只锁 doc-path 会留半面。
    // **必须落进它的 missing 分支**：`../` 目标不存在时 `resolveDocPath` 给不出结果，进的是最下面那条
    // `else if (r.raw.includes("/"))` 分支 —— 拿一条能被上面分支接住的形做夹具，那支仍是零覆盖（评审轮次 2）。
    const db3 = mkDb([["../nowhere/gone.md", 1]], { src: "docs/a.mjs", kind: "code-cite" })
    rebuildEdgesInTx(db3, projA)
    assert.deepEqual(missingOf(db3), [], "code-cites 支的 escapes 闸同判")
    // 同一支的正对照：不越根的真空引用必须落 missing（只靠上面那一条「空」断言，全体放行也经得住）。
    const db4 = mkDb([["nowhere/also-gone.md", 1]], { src: "docs/a.mjs", kind: "code-cite" })
    rebuildEdgesInTx(db4, projA)
    assert.deepEqual(missingOf(db4), ["nowhere/also-gone.md"], "code-cites 支的真空引用仍报缺（闸失效时本条转红）")
  } finally {
    rmSync(ws, { recursive: true, force: true })
  }
})