/**
 * 批内单测 · 跨仓断链消音面重校准（台账 #259 · 批档 docs/batches/2026-12-14-crossrepo-missing-recalibrate.md）
 *
 * 锁的是 `resolvesInSiblingProjects` 重校准后的三面行为 —— 每例都对着一次实测读数：
 * ① 代码类跨仓引用（首段 = 兄弟仓名 + 目标真身）现在算数（对方实测 19 条那一类，旧档类闸误杀）；
 * ② **目录形不算数**（`<仓>/docs` —— 旧闸的「无扩展名」恰放行它，即它要防的东西没防住）；
 * ③ 拼错的路径、无 manifest 的兄弟、短尾路径一律照报（判别力例，闸失效时本组转红）。
 *
 * 跑法：node --test docs/batches/2026-12-14-crossrepo-missing-recalibrate.test.mjs
 */
import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { DatabaseSync } from "node:sqlite"

import { rebuildEdgesInTx } from "../../thincoder-core/doc-graph/edges.mjs"

let ws = ""

/** 造一个两仓工作区：<ws>/proj-a（被测）∥ <ws>/proj-b ∥ <ws>/proj-c（无 manifest） */
function makeWorkspace() {
  ws = mkdtempSync(join(tmpdir(), "ws259-"))
  const mk = (rel, content = "") => {
    const p = join(ws, rel)
    mkdirSync(join(p, ".."), { recursive: true })
    writeFileSync(p, content, "utf8")
  }
  const manifest = JSON.stringify({ version: 1, phase: "initial-dev", codePaths: ["src"] })
  // proj-a = 被测仓
  mk("proj-a/PROJECT-MANIFEST.json", manifest)
  mk("proj-a/docs/real-design.md", "# real\n")
  mk("proj-b/PROJECT-MANIFEST.json", manifest)
  mk("proj-b/docs/design/peer.md", "# peer\n")
  mk("proj-b/src/deep/thing.mjs", "export const b = 1\n")
  mk("proj-c/docs/orphan.md", "# orphan\n") // 无 manifest 的兄弟目录
  return { ws, projA: join(ws, "proj-a") }
}

function mkDb(rawRefs, { src = "docs/link.md" } = {}) {
  const db = new DatabaseSync(":memory:")
  db.exec([
    "CREATE TABLE files (path TEXT PRIMARY KEY, kind TEXT, lang TEXT, lines INTEGER, namespace TEXT)",
    "CREATE TABLE exports (file TEXT, symbol TEXT)",
    "CREATE TABLE raw_refs (file TEXT, kind TEXT, raw TEXT, detail TEXT, line INTEGER)",
    // 主键与 `schema.mjs` 的 DDL 同形：`rebuildEdgesInTx` 靠 `INSERT OR IGNORE` + 该约束去重，
    // 夹具缺它则去重语义在测试面不成立、边集断言与生产口径不同源（台账 #259 评审 #2）。
    "CREATE TABLE edges (src TEXT, dst TEXT, kind TEXT, detail TEXT, line INTEGER, state TEXT, symbol TEXT, PRIMARY KEY (src, dst, kind, detail))",
    "CREATE TABLE headings (file TEXT, title TEXT, level INTEGER, line INTEGER)",
  ].join(";\n"))
  db.prepare("INSERT INTO files (path, kind, lang, lines, namespace) VALUES (?, 'doc', 'md', 1, '')").run(src)
  const ins = db.prepare("INSERT INTO raw_refs (file, kind, raw, detail, line) VALUES (?, 'doc-path', ?, '', ?)")
  for (const [raw, line] of rawRefs) ins.run(src, raw, line ?? 1)
  return db
}

const missingOf = (db) =>
  db.prepare("SELECT dst FROM edges WHERE state = 'missing' ORDER BY dst").all().map((r) => r.dst)

test.afterEach(() => {
  if (ws) {
    rmSync(ws, { recursive: true, force: true })
    ws = ""
  }
})

test("代码类跨仓引用现在算数：首段 = 兄弟仓名 + 目标真身（对方 19 条那一类）", () => {
  const { projA } = makeWorkspace()
  // 代码档跨仓引用（旧「消音只限文档面」闸误杀的那一类）
  const db = mkDb([["proj-b/src/deep/thing.mjs", 3]])
  try {
    rebuildEdgesInTx(db, projA)
    assert.deepEqual(missingOf(db), [], "跨仓代码引用的真身在兄弟仓 ⇒ 不是断链")
  } finally {
    db.close()
  }
})

test("目录形不算引用成立：`<仓>/docs` 这类形仍报 missing（旧闸曾放行它）", () => {
  const { projA } = makeWorkspace()
  const db = mkDb([["proj-b/docs", 2]])
  try {
    rebuildEdgesInTx(db, projA)
    assert.deepEqual(missingOf(db), ["proj-b/docs"], "目录充数不算引用成立 —— 这是旧档类闸没防住的那一面")
  } finally {
    db.close()
  }
})

test("判别力组：拼错路径 ∥ 无 manifest 兄弟 ∥ 首段非仓名，三条一律照报", () => {
  const { projA } = makeWorkspace()
  const db = mkDb([
    ["proj-b/docs/this-doc-missing.md", 1], // 首段对、目标不存在
    ["proj-c/docs/orphan.md", 2],           // 兄弟目录无 manifest
    ["notarepo/docs/thing.md", 3],          // 首段不是任何仓名
  ])
  try {
    rebuildEdgesInTx(db, projA)
    assert.deepEqual(
      missingOf(db),
      ["notarepo/docs/thing.md", "proj-b/docs/this-doc-missing.md", "proj-c/docs/orphan.md"],
      "三条都该报 —— 消音面变宽不等于闸失效"
    )
  } finally {
    db.close()
  }
})

test("越根闸仍先行：`../` 形一律不落 missing（与跨仓预解析互不越界）", () => {
  const { projA } = makeWorkspace()
  const db = mkDb([["../nowhere/gone.md", 1]])
  try {
    rebuildEdgesInTx(db, projA)
    assert.deepEqual(missingOf(db), [], "escapes 闸在跨仓判据之前，越根形不进本判据")
  } finally {
    db.close()
  }
})