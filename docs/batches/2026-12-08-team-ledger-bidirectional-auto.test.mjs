/**
 * team-sync-auto.test.mjs — 单元测试：团队台账自动双向同步（本批：`docs/batches/2026-12-08-team-ledger-bidirectional-auto.md`）。
 *
 * 覆盖：推（新建 / 更新）、拉（新建 / 覆盖）、冲突按 `updated_at` 较新者胜、幂等（两侧一致时不发写请求）、
 * 未登录零网络、DDL 咬合降级（团队 `在途` 无本机指针 ⇒ 落 `待讨论` 并点名）。
 *
 * 单测跟批走（用完即删）：不锁文本、不锁位置，只断言「给什么输入 → 得到什么输出」。
 */
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"

const CORE = new URL("../../thincoder-core/", import.meta.url)

const { _setLedgerDirForTest, _resetLedgerDirForTest } = await import(new URL("ledger-db.mjs", CORE).href)
const { ledgerAdd, ledgerQuery, ledgerReclaimBatch, ledgerUpdate } = await import(new URL("ledger.mjs", CORE).href)
const { runSync, _setGitRunnerForTest } = await import(new URL("team-ledger.mjs", CORE).href)
const { applyPulledRows } = await import(new URL("team-ledger-pull.mjs", CORE).href)
const { _setConfigPathForTest, _resetConfigPathForTest } = await import(new URL("config-io.mjs", CORE).href)
const autoSync = await import(new URL("team-sync-auto.mjs", CORE).href)

/** 临时项目根（带 manifest——台账根的判据就是「最近带 PROJECT-MANIFEST.json 的目录」）。 */
function makeProject() {
  const dir = mkdtempSync(join(tmpdir(), "tc-sync-"))
  writeFileSync(join(dir, "PROJECT-MANIFEST.json"), JSON.stringify({ version: 1, phase: "initial-dev", docRoot: {}, codePaths: ["src"] }))
  return dir
}

/** 仓地址归一（与真实服务端 `normalizeAddress` 同口径的最小实现：去 scheme / 去用户段 / 去 `.git` 尾——
 *  端侧上送的是 origin 原文，服务端归一后才与 `repo` 列等值比较）。 */
function normalizeRepo(raw) {
  let text = String(raw ?? "").trim()
  if (text === "") return ""
  const scp = /^[^@/]+@([^:]+):(.+)$/.exec(text)
  if (scp) text = `${scp[1]}/${scp[2]}`
  else text = text.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/^[^@/]+@/, "")
  return text.replace(/\/+$/, "").replace(/\.git$/, "").replace(/\/+$/, "")
}

/** 假团队服务器（内存表：uid → 行）。只实现端侧台账的两个面：列表与 upsert。 */
function makeFakeServer(seed = []) {
  const rows = new Map(seed.map((r) => [r.uid, { ...r }]))
  const calls = []
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(String(url))
    const method = (init.method ?? "GET").toUpperCase()
    calls.push(`${method} ${u.pathname}${u.search}`)
    const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
    if (method === "GET" && u.pathname === "/api/client/ledger") {
      const repo = u.searchParams.get("repo")
      const key = repo == null ? null : normalizeRepo(repo)
      const items = [...rows.values()].filter((r) => key == null || r.repo === key)
      return json(200, { items, total: items.length })
    }
    if (method === "POST" && u.pathname === "/api/client/ledger") {
      const body = JSON.parse(init.body ?? "{}")
      const existing = rows.get(body.uid)
      const at = new Date().toISOString()
      rows.set(body.uid, {
        uid: body.uid, repo: normalizeRepo(body.repo), status: body.status ?? "待讨论", title: body.title,
        detail: body.detail ?? null, owner: "tester", createdAt: existing?.createdAt ?? at, updatedAt: at,
        closedAt: existing?.closedAt ?? null,
      })
      return json(200, { item: rows.get(body.uid), created: existing === undefined })
    }
    return json(404, { error: { message: `unexpected ${method} ${u.pathname}` } })
  }
  return { rows, calls, fetchImpl, writes: () => calls.filter((c) => !c.startsWith("GET")) }
}

const REPO = "https://gitee.com/shanghai-xinbo/demo.git"

test.afterEach(() => {
  _setGitRunnerForTest(null)
  _resetLedgerDirForTest()
  _resetConfigPathForTest()
  autoSync._resetAutoSyncForTest()
})

test("推：本机新行上送到团队账，uid 与状态一路带过去", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "本机新行" } })
  const server = makeFakeServer()
  const realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    const out = await runSync("http://team", "tok", dir, {})
    assert.equal(out.push.total, 1)
    assert.equal(out.push.created, 1)
    assert.equal(out.push.failed, 0)
    const local = ledgerQuery({ cwd: dir, boundary: dir })
    assert.equal(server.rows.get(local[0].uid).title, "本机新行")
    assert.equal(server.rows.get(local[0].uid).status, "待讨论")
  } finally { globalThis.fetch = realFetch }
})

test("拉：团队端新行落到本机账", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const uid = "0190a000-0000-7000-8000-000000000001"
  const server = makeFakeServer([{ uid, repo: "gitee.com/shanghai-xinbo/demo", status: "待讨论", title: "团队端新行", detail: "来自控制台", createdAt: "2026-12-08T00:00:00.000Z", updatedAt: "2026-12-08T00:00:01.000Z" }])
  const realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    const out = await runSync("http://team", "tok", dir, {})
    assert.equal(out.pull.created, 1)
    const local = ledgerQuery({ cwd: dir, boundary: dir })
    assert.equal(local.length, 1)
    assert.equal(local[0].uid, uid)
    assert.equal(local[0].title, "团队端新行")
    assert.equal(local[0].evidence, "来自控制台")
    assert.equal(out.push.total, 0)
  } finally { globalThis.fetch = realFetch }
})

test("冲突：同 uid 两侧都改过 ⇒ 团队较新则本机被覆盖", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const id = ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "本机旧标题" } })
  const local = ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.id === id)
  const server = makeFakeServer([{
    uid: local.uid, repo: "gitee.com/shanghai-xinbo/demo", status: "待讨论", title: "团队新标题",
    detail: null, createdAt: local.created_at, updatedAt: "2999-01-01T00:00:00.000Z",
  }])
  const realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    const out = await runSync("http://team", "tok", dir, {})
    assert.equal(out.pull.updated, 1)
    assert.equal(out.push.total, 0, "团队较新 ⇒ 本机不该反推")
    assert.equal(ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.uid === local.uid).title, "团队新标题")
  } finally { globalThis.fetch = realFetch }
})

test("冲突：本机较新 ⇒ 推上去，团队端不被拉回", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const id = ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "本机较新" } })
  const local = ledgerQuery({ cwd: dir, boundary: dir }).find((r) => r.id === id)
  const server = makeFakeServer([{
    uid: local.uid, repo: "gitee.com/shanghai-xinbo/demo", status: "待讨论", title: "团队旧标题",
    detail: null, createdAt: local.created_at, updatedAt: "2000-01-01T00:00:00.000Z",
  }])
  const realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    const out = await runSync("http://team", "tok", dir, {})
    assert.equal(out.push.updated, 1)
    assert.equal(out.pull.total, 0, "本机较新 ⇒ 不该把团队的旧值拉回来")
    assert.equal(server.rows.get(local.uid).title, "本机较新")
  } finally { globalThis.fetch = realFetch }
})

test("幂等：两侧一致时再跑一轮零写", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "幂等行" } })
  const server = makeFakeServer()
  const realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    await runSync("http://team", "tok", dir, {})
    const firstWrites = server.writes().length
    assert.equal(firstWrites, 1)
    const changed = ledgerQuery({ cwd: dir, boundary: dir })[0]
    // 让团队行的时间戳与本机完全一致（服务端写后必然 ≥ 本机——这里显式对齐以测「相等则不动」）
    server.rows.set(changed.uid, { ...server.rows.get(changed.uid), updatedAt: changed.updated_at })
    const second = await runSync("http://team", "tok", dir, {})
    assert.equal(second.push.total, 0)
    assert.equal(second.pull.total, 0)
    assert.equal(server.writes().length, firstWrites, "一致 ⇒ 零写请求")
  } finally { globalThis.fetch = realFetch }
})

test("未登录：写后触发零网络", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  const configPath = join(mkdtempSync(join(tmpdir(), "tc-conf-")), "config.json")
  writeFileSync(configPath, JSON.stringify({ provider: {}, providers: [] }))
  _setConfigPathForTest(configPath)
  const server = makeFakeServer()
  const realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    autoSync._setAutoSyncEnabledForTest(true) // 先开运行面闸，才轮到「登录态门」这道判据
    autoSync.notifyLedgerWrite(dir)
    const started = autoSync.startAutoSync(dir)
    assert.equal(started, false, "未登录不装定时器")
    const direct = await autoSync.autoSyncOnce(dir)
    assert.equal(direct.skipped, "未登录")
    autoSync._flushDebounceForTest(dir) // 显式冲一次去抖，不等墙钟
    await new Promise((r) => setImmediate(r))
    assert.equal(server.calls.length, 0, "未登录 ⇒ 一次请求都不发")
  } finally { globalThis.fetch = realFetch }
})

test("运行面默认关：没人装配会话时写后触发零网络（测试面不会被同步污染）", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  const server = makeFakeServer()
  const realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    autoSync._resetAutoSyncForTest() // 回到默认关
    autoSync.notifyLedgerWrite(dir)
    autoSync._flushDebounceForTest(dir) // 未开闸 ⇒ 根本没登记去抖，flush 返回 false
    await new Promise((r) => setImmediate(r))
    assert.equal(server.calls.length, 0, "运行面未开 ⇒ 连登录态都不读，零请求")
  } finally { globalThis.fetch = realFetch }
})

test("DDL 咬合降级：团队在途行无本机 task_book ⇒ 落 待讨论 并点名", () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  const uid = "0190a000-0000-7000-8000-000000000002"
  const out = applyPulledRows({ cwd: dir, boundary: dir, rows: [{ uid, status: "在途", title: "团队在途行", detail: null, createdAt: "2026-12-08T00:00:00.000Z", updatedAt: "2026-12-08T00:00:01.000Z" }] })
  assert.equal(out.applied.length, 1)
  assert.equal(out.applied[0].action, "created")
  assert.match(out.applied[0].note, /待讨论/)
  const local = ledgerQuery({ cwd: dir, boundary: dir })
  assert.equal(local[0].status, "待讨论", "DDL CHECK 不容 在途 无指针 ⇒ 降级而不是伪造 task_book")
  assert.equal(local[0].task_book, null)
})

test("自动面推归档行：includeArchived:true 时归档行也上账", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const id = ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "已归档行" } })
  // 夹具直接把行置成归档态（用户写门要 待核销 才能核销——本目录只为造一条归档行）
  const { openLedger } = await import(new URL("ledger-db.mjs", CORE).href)
  const db = openLedger(dir, { create: true, boundary: dir })
  try { db.prepare("UPDATE items SET status = '已核销' WHERE id = ?").run(id) } finally { db.close() }
  const server = makeFakeServer()
  const realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    const skipped = await runSync("http://team", "tok", dir, {})
    assert.equal(skipped.push.total, 0, "默认只推未决四态 ⇒ 归档行不推")
    const pushed = await runSync("http://team", "tok", dir, { includeArchived: true })
    assert.equal(pushed.push.created, 1, "自动面（includeArchived:true）必须把归档行也镜像过去")
    const uid = ledgerQuery({ cwd: dir, boundary: dir })[0].uid
    assert.equal(server.rows.get(uid).status, "已核销")
  } finally { globalThis.fetch = realFetch }
})

test("回收推进 updated_at：重开并档不会被下一轮同步翻回旧态", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const { mkdirSync } = await import("node:fs")
  mkdirSync(join(dir, "docs", "batches"), { recursive: true })
  const batchRel = "docs/batches/b.md"
  writeFileSync(join(dir, batchRel), "# b\n\n**状态行**：进行中\n")
  const id = ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "回收用例", task_book: batchRel } })
  ledgerUpdate({ cwd: dir, boundary: dir, id, patch: { status: "在途" } })
  ledgerUpdate({ cwd: dir, boundary: dir, id, patch: { status: "待核销" } })
  const before = ledgerQuery({ cwd: dir, boundary: dir })[0]
  assert.equal(before.status, "待核销")
  const out = ledgerReclaimBatch({ cwd: dir, batch: batchRel, boundary: dir })
  assert.equal(out.failed, null)
  const after = ledgerQuery({ cwd: dir, boundary: dir })[0]
  assert.equal(after.status, "在途", "回收把行放回工作位")
  assert.notEqual(after.updated_at, before.updated_at, "回收必须推进 updated_at——否则拉取按时间判会把本机刚做的回收翻回 待核销")

  // 端到端：团队侧仍是旧态 待核销 且时间戳更早 ⇒ 回收后这一轮同步不得把本机改回
  const server = makeFakeServer([{
    uid: after.uid, repo: "gitee.com/shanghai-xinbo/demo", status: "待核销", title: after.title,
    detail: after.evidence, createdAt: after.created_at, updatedAt: before.updated_at,
  }])
  const realFetch = globalThis.fetch
  globalThis.fetch = server.fetchImpl
  try {
    await runSync("http://team", "tok", dir, { includeArchived: true })
    assert.equal(ledgerQuery({ cwd: dir, boundary: dir })[0].status, "在途", "本机刚回收 ⇒ 团队旧态不得把它拉回去")
  } finally { globalThis.fetch = realFetch }
})

test("服务端不可达：本机写操作照常成功，同步失败不拖垮写路径", async () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  _setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))
  const realFetch = globalThis.fetch
  globalThis.fetch = async () => { throw new Error("ECONNREFUSED") }
  try {
    // 写账这件事本身必须照常成功——同步是后置动作，不能反过来让账写失败
    const id = ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: "不可达时的写账" } })
    assert.ok(typeof id === "number" && id > 0)
    assert.equal(ledgerQuery({ cwd: dir, boundary: dir }).length, 1)
    // 同步面：runSync 在首次请求即抛（网络类），自动面把它收敛成 { error } 而不外抛
    await assert.rejects(async () => runSync("http://team", "tok", dir, {}), /服务器不可达/)
    const settled = await autoSync.autoSyncOnce(dir)
    assert.ok(typeof settled.error === "string" && settled.error !== "", "自动面收敛成 error 读数")
    assert.equal(ledgerQuery({ cwd: dir, boundary: dir }).length, 1, "本机账仍在")
  } finally { globalThis.fetch = realFetch }
})

test("拉取失败不静默：团队行标题为空 ⇒ failed 点名", () => {
  const dir = makeProject()
  _setLedgerDirForTest(mkdtempSync(join(tmpdir(), "tc-ledger-")))
  const out = applyPulledRows({ cwd: dir, boundary: dir, rows: [{ uid: "0190a000-0000-7000-8000-000000000003", status: "待讨论", title: "  " }] })
  assert.equal(out.applied.length, 0)
  assert.equal(out.failed.length, 1)
  assert.match(out.failed[0].why, /标题为空/)
})
