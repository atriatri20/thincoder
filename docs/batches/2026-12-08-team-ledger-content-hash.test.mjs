/**
 * 2026-12-08-team-ledger-content-hash.test.mjs — 单元测试：两账内容指纹（本批：
 * `docs/batches/2026-12-08-team-ledger-content-hash.md`）。
 *
 * 覆盖：两侧算值逐字相等（跨仓协议）、指纹相等 ⇒ 零写请求、指纹不同 ⇒ 照常同步、本机写路径落指纹、
 * 旧行 NULL 回落逐字段比对。
 *
 * 单测跟批走（用完即删）：不锁文本、不锁位置，只断言「给什么输入 → 得到什么输出」。
 */
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"

const CORE = new URL("../../thincoder-core/", import.meta.url)
const SERVER = new URL("../../thincoder-server/src/", import.meta.url)

const { contentHashOf, contentHashOfItemRow } = await import(new URL("ledger-content-hash.mjs", CORE).href)
const serverHash = await import(new URL("ledger/content-hash.mjs", SERVER).href)
const { _setLedgerDirForTest, _resetLedgerDirForTest } = await import(new URL("ledger-db.mjs", CORE).href)
const { ledgerAdd, ledgerBindBatch, ledgerClose, ledgerQuery, ledgerReclaimBatch, ledgerUpdate } = await import(new URL("ledger.mjs", CORE).href)
const { runSync, _setGitRunnerForTest } = await import(new URL("team-ledger.mjs", CORE).href)

const REPO = "https://gitee.com/shanghai-xinbo/demo.git"
const REPO_KEY = "gitee.com/shanghai-xinbo/demo"

function makeProject() {
  const dir = mkdtempSync(join(tmpdir(), "tc-hash-"))
  writeFileSync(join(dir, "PROJECT-MANIFEST.json"), JSON.stringify({ version: 1, phase: "initial-dev", docRoot: {}, codePaths: ["src"] }))
  return dir
}

/** 简形假服务端：列表 + upsert，行上带 `contentHash`（与真实 `itemView` 同字段名）。 */
function makeFakeServer(seed = []) {
  const rows = new Map(seed.map((r) => [r.uid, { ...r }]))
  const calls = []
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(String(url))
    const method = (init.method ?? "GET").toUpperCase()
    calls.push(`${method} ${u.pathname}`)
    const json = (body) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } })
    if (method === "GET" && u.pathname === "/api/client/ledger") {
      const items = [...rows.values()]
      return json({ items, total: items.length })
    }
    if (method === "POST" && u.pathname === "/api/client/ledger") {
      const body = JSON.parse(init.body ?? "{}")
      const existing = rows.get(body.uid)
      const at = new Date().toISOString()
      const row = {
        uid: body.uid, repo: REPO_KEY, status: body.status ?? "待讨论", title: body.title,
        detail: body.detail ?? null, owner: "tester", createdAt: existing?.createdAt ?? at, updatedAt: at, closedAt: null,
      }
      row.contentHash = serverHash.contentHashOf({ status: row.status, title: row.title, detail: row.detail, closedAt: row.closedAt })
      rows.set(body.uid, row)
      return json({ item: row, created: existing === undefined })
    }
    return json({})
  }
  return { rows, calls, fetchImpl, writes: () => calls.filter((c) => !c.startsWith("GET")) }
}

test.afterEach(() => {
  _setGitRunnerForTest(null)
  _resetLedgerDirForTest()
})

test("跨仓协议：同一组四列在客户端与服务端算出逐字相同的指纹", () => {
  const cases = [
    { status: "待讨论", title: "同名", detail: null, closedAt: null },
    { status: "在途", title: "带正文", detail: "line1\nline2", closedAt: null },
    { status: "已核销", title: "归档行", detail: "证据｜追加", closedAt: "2026-12-08T00:00:00.000Z" },
    { status: "已废弃", title: "含分隔符诡辩 a|b", detail: "c", closedAt: null },
  ]
  for (const c of cases) {
    assert.equal(contentHashOf(c), serverHash.contentHashOf(c), `两侧算值必须逐字相等：${JSON.stringify(c)}`)
  }
  // 拼接歧义防线：分隔符不同位置的内容不得撞成同一指纹
  assert.notEqual(contentHashOf({ status: "a", title: "b|c", detail: null, closedAt: null }), contentHashOf({ status: "a|b", title: "c", detail: null, closedAt: null }))
})

test("指纹相等 ⇒ 一轮同步零写请求（只发列表）", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const id = ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "一致行", evidence: "正文" } })
  const local = ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.id === id)
  // 团队侧同内容（指纹按服务端口径算）——时间戳故意比本机新，用来证明「跳过」靠的是指纹不是时间
  const hash = serverHash.contentHashOf({ status: local.status, title: local.title, detail: local.evidence, closedAt: null })
  const server = makeFakeServer([{
    uid: local.uid, repo: REPO_KEY, status: local.status, title: local.title, detail: local.evidence,
    owner: "tester", createdAt: local.created_at, updatedAt: "2999-01-01T00:00:00.000Z", closedAt: null, contentHash: hash,
  }])
  const realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    const out = await runSync("http://team", "tok", dir, { includeArchived: true })
    assert.equal(out.push.total, 0, "指纹相等 ⇒ 不推")
    assert.equal(out.pull.total, 0, "指纹相等 ⇒ 不拉（哪怕团队时间戳更新）")
    assert.equal(server.writes().length, 0, "一轮只发列表请求，零 POST/PATCH")
  } finally { globalThis.fetch = realFetch }
})

test("指纹不同 ⇒ 团队较新则拉、本机较新则推", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const id = ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "本机标题" } })
  const local = ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.id === id)

  // 团队较新 + 指纹不同（标题不同）⇒ 拉
  const teamRow = {
    uid: local.uid, repo: REPO_KEY, status: "待讨论", title: "团队标题", detail: null,
    owner: "tester", createdAt: local.created_at, updatedAt: "2999-01-01T00:00:00.000Z", closedAt: null,
  }
  teamRow.contentHash = serverHash.contentHashOf({ status: teamRow.status, title: teamRow.title, detail: teamRow.detail, closedAt: null })
  let server = makeFakeServer([teamRow])
  let realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    const out = await runSync("http://team", "tok", dir, { includeArchived: true })
    assert.equal(out.pull.updated, 1, "指纹不同且团队较新 ⇒ 拉")
    assert.equal(ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.uid === local.uid).title, "团队标题")
  } finally { globalThis.fetch = realFetch }

  // 本机较新 + 指纹不同 ⇒ 推
  const teamOld = { ...teamRow, title: "旧标题", updatedAt: "2000-01-01T00:00:00.000Z" }
  teamOld.contentHash = serverHash.contentHashOf({ status: teamOld.status, title: teamOld.title, detail: null, closedAt: null })
  server = makeFakeServer([teamOld])
  globalThis.fetch = server.fetchImpl
  try {
    const out = await runSync("http://team", "tok", dir, { includeArchived: true })
    assert.equal(out.push.updated, 1, "指纹不同且本机较新 ⇒ 推")
  } finally { globalThis.fetch = realFetch }
})

test("本机写路径落指纹：建行 / 改行 / 收口都写 content_hash", () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const id = ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "指纹行" } })
  const afterAdd = ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.id === id)
  assert.match(String(afterAdd.content_hash ?? ""), /^[0-9a-f]{32}$/, "建行即落 32 位 md5")
  assert.equal(afterAdd.content_hash, contentHashOfItemRow(afterAdd), "落库值与按行内容算出的值一致")

  ledgerUpdate({ cwd: dir, boundary: dir, id, patch: { status: "待设计" } })
  const afterUpdate = ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.id === id)
  assert.notEqual(afterUpdate.content_hash, afterAdd.content_hash, "改状态 ⇒ 指纹变")

  ledgerClose({ cwd: dir, boundary: dir, id, status: "已废弃", evidence: "本批收口理由" })
  const afterClose = ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.id === id)
  assert.equal(afterClose.content_hash, contentHashOfItemRow(afterClose), "收口后落库指纹仍与行内容一致")
  assert.notEqual(afterClose.content_hash, afterUpdate.content_hash, "收口 ⇒ 指纹再变")
})

test("旧行指纹为 NULL ⇒ 按内容当场算后仍判相等（不误拉）", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const id = ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "旧行无指纹" } })
  const local = ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.id === id)
  // 把本机行的指纹显式清成 NULL（模拟 v5 之前的旧库行）
  const { openLedger } = await import(new URL("ledger-db.mjs", CORE).href)
  const db = openLedger(dir, { create: true, boundary: dir })
  try { db.prepare("UPDATE items SET content_hash = NULL WHERE id = ?").run(id) } finally { db.close() }
  assert.equal(ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.id === id).content_hash, null, "夹具：指纹确为 NULL")

  // 团队侧同内容、时间戳更新——只有「NULL 当场算」这条路能让它被跳过
  const server = makeFakeServer([{
    uid: local.uid, repo: REPO_KEY, status: local.status, title: local.title, detail: local.evidence,
    owner: "tester", createdAt: local.created_at, updatedAt: "2999-01-01T00:00:00.000Z", closedAt: null,
    contentHash: serverHash.contentHashOf({ status: local.status, title: local.title, detail: local.evidence, closedAt: null }),
  }])
  const realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    const out = await runSync("http://team", "tok", dir, { includeArchived: true })
    assert.equal(out.pull.total, 0, "本机 NULL 指纹按内容当场算 ⇒ 判相等 ⇒ 不拉")
    assert.equal(server.writes().length, 0)
  } finally { globalThis.fetch = realFetch }
})

test("回收与收口重锚落笔后指纹仍与行内容一致", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const { mkdirSync } = await import("node:fs")
  mkdirSync(join(dir, "docs", "batches"), { recursive: true })
  const batchRel = "docs/batches/b.md"
  writeFileSync(join(dir, batchRel), "# b\n\n**状态行**：进行中\n")
  const { contentHashOfItemRow: hashOf } = await import(new URL("ledger-content-hash.mjs", CORE).href)
  const res = await ledgerBindBatch({
    cwd: dir, boundary: dir, ledgerNo: null, newDebt: "指纹用例", targetAbs: join(dir, batchRel),
    taskBook: batchRel, title: "回收指纹行", kind: "tech_todo", board: null,
  }, () => {})
  // 走到 待核销 再回收：回收是一笔裸 UPDATE（不经 applyRowUpdateTx），最易漏写指纹
  ledgerUpdate({ cwd: dir, boundary: dir, id: res.id, patch: { status: "待核销" } })
  const reclaimed = ledgerReclaimBatch({ cwd: dir, batch: batchRel, boundary: dir })
  assert.equal(reclaimed.failed, null)
  const afterReclaim = ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.id === res.id)
  assert.equal(afterReclaim.status, "在途")
  assert.equal(afterReclaim.content_hash, hashOf(afterReclaim), "回收落笔后指纹必须与行内容一致（否则「相等即跳过」会永久误判）")
})

test("指纹是主判据：相等即跳过（哪怕对方时间戳更新）", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const id = ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "本机标题" } })
  const local = ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.id === id)
  const server = makeFakeServer([{
    uid: local.uid, repo: REPO_KEY, status: local.status, title: local.title, detail: local.evidence,
    owner: "tester", createdAt: local.created_at, updatedAt: "2999-01-01T00:00:00.000Z", closedAt: null,
    contentHash: local.content_hash,
  }])
  const realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    const out = await runSync("http://team", "tok", dir, { includeArchived: true })
    assert.equal(out.pull.total, 0, "指纹相等 ⇒ 跳过（成本模型要的就是这一步）")
    assert.equal(server.writes().length, 0)
  } finally { globalThis.fetch = realFetch }
})

test("前置条件：指纹由写入面维护，旧行在开库时补算——不存在陈旧指纹导致的误跳过", () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const id = ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "行" } })
  const row = ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.id === id)
  // 落库指纹 === 按内容算的指纹（写面同笔维护）；这正是「相等即跳过」可信的前提
  assert.equal(row.content_hash, contentHashOfItemRow(row))
  // 缺值归一两侧同口径：null 与 "" 不得算成两个指纹
  assert.equal(contentHashOf({ status: "待讨论", title: "x", detail: null, closedAt: null }), contentHashOf({ status: "待讨论", title: "x", detail: "", closedAt: "" }))
})

test("旧库行指纹为 NULL ⇒ 写面开库时被补齐", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const id = ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "待补行" } })
  const { openLedger } = await import(new URL("ledger-db.mjs", CORE).href)
  let db = openLedger(dir, { create: true, boundary: dir })
  try { db.prepare("UPDATE items SET content_hash = NULL WHERE id = ?").run(id) } finally { db.close() }
  // 再开一次写面 ⇒ backfillContentHashes 补齐
  db = openLedger(dir, { create: true, boundary: dir })
  try {
    const row = db.prepare("SELECT * FROM items WHERE id = ?").get(id)
    assert.match(String(row.content_hash ?? ""), /^[0-9a-f]{32}$/, "写面开库必须补齐 NULL 指纹")
    assert.equal(row.content_hash, contentHashOfItemRow({ status: row.status, title: row.title, evidence: row.evidence, closed_at: row.closed_at }))
  } finally { db.close() }
})

test("拉取落行也写指纹（否则下一轮会反复拉同一行）", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const uid = "0190a000-0000-7000-8000-0000000000bb"
  const server = makeFakeServer([{
    uid, repo: REPO_KEY, status: "待讨论", title: "团队端新行", detail: "正文",
    owner: "tester", createdAt: "2026-12-08T00:00:00.000Z", updatedAt: "2026-12-08T00:00:01.000Z", closedAt: null,
    contentHash: serverHash.contentHashOf({ status: "待讨论", title: "团队端新行", detail: "正文", closedAt: null }),
  }])
  const realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    const r1 = await runSync("http://team", "tok", dir, { includeArchived: true })
    assert.equal(r1.pull.created, 1)
    const pulled = ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.uid === uid)
    assert.equal(pulled.content_hash, contentHashOfItemRow(pulled), "拉取落行当笔写指纹")
    const r2 = await runSync("http://team", "tok", dir, { includeArchived: true })
    assert.equal(r2.pull.total, 0, "第二轮不得重复拉同一行")
  } finally { globalThis.fetch = realFetch }
})

test("服务端 v29/v30 迁移：带存量行的库升级后指纹全部补齐且与同口径一致", async () => {
  const { DatabaseSync } = await import("node:sqlite")
  const { migrate } = await import(new URL("store/migrations.mjs", SERVER).href)
  const db = new DatabaseSync(":memory:")
  // 造 v28 形态的表（无 content_hash）+ 存量行，user_version 设到 28
  db.exec(`CREATE TABLE team_ledger_items (
    uid TEXT PRIMARY KEY, repo TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('待讨论','待设计','在途','待核销','已核销','已废弃')),
    title TEXT NOT NULL, detail TEXT, owner TEXT NOT NULL, created_by TEXT NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT, closed_at TEXT)`)
  const ins = db.prepare("INSERT INTO team_ledger_items (uid,repo,status,title,detail,owner,created_by,created_at,updated_at,closed_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
  ins.run("u1", "r", "待讨论", "标题A", null, "o", "c", "2026-12-01T00:00:00.000Z", null, null)
  ins.run("u2", "r", "已核销", "标题B", "正文", "o", "c", "2026-12-01T00:00:00.000Z", "2026-12-02T00:00:00.000Z", "2026-12-02T00:00:00.000Z")
  db.exec("PRAGMA user_version = 28")
  migrate(db, { migrations: [{ v: 29, up: (await import(new URL("store/migrations/ddl-v29.mjs", SERVER).href)).migrateTeamLedgerAddContentHash }] })
  const rows = db.prepare("SELECT uid, status, title, detail, closed_at, content_hash FROM team_ledger_items ORDER BY uid").all()
  assert.equal(rows.length, 2, "存量行不得丢")
  for (const r of rows) {
    assert.match(String(r.content_hash ?? ""), /^[0-9a-f]{32}$/, `存量行 ${r.uid} 指纹必须被回填`)
    assert.equal(r.content_hash, serverHash.contentHashOfTeamRow(r), "回填值须与同口径算值一致")
  }
  db.close()
})
