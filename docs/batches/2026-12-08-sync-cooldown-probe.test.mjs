// 单元测试（跟批档走：docs/batches/；`node --test <本档>` 直达，不进集成收集面）。
// 覆盖 #198 验收：冷却期内的探活通道（每 5 分钟放行一次），且不破坏 #197 的退避与显式 sync 语义。
import { test, afterEach } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const CORE = new URL("../../thincoder-core/", import.meta.url)
const db = await import(new URL("ledger-db.mjs", CORE).href)
const ledger = await import(new URL("ledger.mjs", CORE).href)
const teamMod = await import(new URL("team-ledger.mjs", CORE).href)
const auto = await import(new URL("team-sync-auto.mjs", CORE).href)
const cfg = await import(new URL("config-io.mjs", CORE).href)

const REPO = "https://gitee.com/shanghai-xinbo/probe-demo.git"

db._setLedgerDirForTest(mkdtempSync(join(tmpdir(), "probe-ledger-")))
teamMod._setGitRunnerForTest((cwd, args) => (args[0] === "rev-parse" ? cwd : REPO))

const cfgDir = mkdtempSync(join(tmpdir(), "probe-cfg-"))
const cfgPath = join(cfgDir, "config.json")
writeFileSync(cfgPath, JSON.stringify({ team: { server: "http://team.test", token: "tok", member: { username: "u" } } }))
cfg._setConfigPathForTest(cfgPath)

function makeProject() {
  const dir = mkdtempSync(join(tmpdir(), "probe-proj-"))
  writeFileSync(join(dir, "PROJECT-MANIFEST.json"), JSON.stringify({ version: 1, phase: "initial-dev", docRoot: {}, codePaths: [], index: {} }))
  return dir
}

function seed(dir, n) {
  for (let i = 0; i < n; i += 1) {
    ledger.ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: `探活行 ${i}`, status: "待讨论" } })
  }
}

function fakeServer({ postError = null } = {}) {
  const calls = []
  return {
    calls,
    fetch: async (url, init = {}) => {
      calls.push({ method: init.method ?? "GET" })
      if ((init.method ?? "GET") === "GET") {
        return new Response(JSON.stringify({ items: [], total: 0 }), { status: 200, headers: { "content-type": "application/json" } })
      }
      if (postError !== null) {
        return new Response(JSON.stringify({ error: { type: "x", message: postError.message } }), { status: postError.status, headers: { "content-type": "application/json" } })
      }
      return new Response(JSON.stringify({ item: { uid: "u" }, created: true }), { status: 200, headers: { "content-type": "application/json" } })
    },
  }
}

const withFetch = async (impl, fn) => {
  const saved = globalThis.fetch
  globalThis.fetch = impl
  try {
    return await fn()
  } finally {
    globalThis.fetch = saved
  }
}

afterEach(() => {
  auto._resetAutoSyncForTest()
})

test("冷却期内、未到探活时刻 ⇒ 零请求", async () => {
  const dir = makeProject()
  seed(dir, 3)
  auto._setAutoSyncEnabledForTest(true)
  const until = Date.now() + 1_800_000
  auto._setCooldownForTest(REPO, until, Date.now() + 300_000) // 探活时刻在未来
  const s = fakeServer({})
  const out = await withFetch(s.fetch, () => auto.autoSyncOnce(dir))
  assert.equal(out.skipped, "冷却中", "跳过")
  assert.equal(s.calls.length, 0, "零请求")
  assert.equal(auto._cooldownOfForTest(REPO).until, until, "冷却时刻未被改动")
})

test("探活时刻到了 ⇒ 放行一次真实尝试（发请求）", async () => {
  const dir = makeProject()
  seed(dir, 2)
  auto._setAutoSyncEnabledForTest(true)
  auto._setCooldownForTest(REPO, Date.now() + 1_800_000, Date.now() + 300_000)
  auto._makeProbeDueForTest(REPO) // 探活时刻拨到过去
  const s = fakeServer({})
  const out = await withFetch(s.fetch, () => auto.autoSyncOnce(dir))
  assert.equal(out.skipped, undefined, "不再被跳过")
  assert.ok(s.calls.length > 0, "真的发了请求")
})

test("探活失败 ⇒ 冷却与探活时刻各自推后，计数继续涨档", async () => {
  const dir = makeProject()
  seed(dir, 1)
  auto._setAutoSyncEnabledForTest(true)
  const oldUntil = Date.now() + 60_000
  auto._setCooldownForTest(REPO, oldUntil, Date.now() - 1) // 探活到期
  const s = fakeServer({ postError: { status: 403, message: "写团队账需项目读写权限（can.write）" } })
  await withFetch(s.fetch, () => auto.autoSyncOnce(dir))
  const cd = auto._cooldownOfForTest(REPO)
  assert.equal(cd.fails, 2, "计数从 1 涨到 2")
  assert.ok(cd.until > oldUntil, "冷却推后到下一档（120 秒 > 60 秒）")
  assert.ok(cd.probeAt > Date.now(), "探活时刻重设到未来")
})

test("探活成功 ⇒ 清表，回到正常周期", async () => {
  const dir = makeProject()
  seed(dir, 2)
  auto._setAutoSyncEnabledForTest(true)
  auto._setCooldownForTest(REPO, Date.now() + 1_800_000, Date.now() - 1)
  const s = fakeServer({})
  const out = await withFetch(s.fetch, () => auto.autoSyncOnce(dir))
  assert.equal(out.aborted, null, "无中止")
  assert.equal(auto._cooldownOfForTest(REPO), null, "熔断已清")
})

test("冷却已到期 ⇒ 正常尝试，与探活无关", async () => {
  const dir = makeProject()
  seed(dir, 2)
  auto._setAutoSyncEnabledForTest(true)
  // 冷却到期但探活时刻仍在未来——到期优先，不该被探活时刻挡住。
  auto._setCooldownForTest(REPO, Date.now() - 1, Date.now() + 300_000)
  const s = fakeServer({})
  const out = await withFetch(s.fetch, () => auto.autoSyncOnce(dir))
  assert.equal(out.skipped, undefined, "不跳过")
  assert.ok(s.calls.length > 0, "发了请求")
})

test("显式 sync 行为不变：探活时刻未到也照常发请求", async () => {
  const dir = makeProject()
  seed(dir, 2)
  auto._setCooldownForTest(REPO, Date.now() + 1_800_000, Date.now() + 300_000)
  const s = fakeServer({})
  const out = await withFetch(s.fetch, () => teamMod.runSync("http://team.test", "tok", dir, { includeArchived: true }))
  assert.equal(out.skipped, undefined, "显式面不查熔断表")
  assert.ok(s.calls.length > 0, "真的发了请求")
})

test("短档位不需要探活：冷却 60 秒 + 探活在 5 分钟后 ⇒ 到期即正常尝试", async () => {
  const dir = makeProject()
  seed(dir, 2)
  auto._setAutoSyncEnabledForTest(true)
  // 第 1 档 60 秒冷却；探活时刻按实现规则也在 5 分钟后（比 until 晚）⇒ until 先到。
  auto._setCooldownForTest(REPO, Date.now() + 60_000, Date.now() + 300_000)
  auto._expireCooldownForTest(REPO) // 让 60 秒过去
  const s = fakeServer({})
  const out = await withFetch(s.fetch, () => auto.autoSyncOnce(dir))
  assert.equal(out.skipped, undefined, "到期优先，不被更晚的探活时刻挡住")
  assert.ok(s.calls.length > 0, "发了请求")
})

test("探活只放行**一次**：放行后 probeAt 推后，下一轮回到冷却（删掉推后那行则本条变红）", async () => {
  const dir = makeProject()
  seed(dir, 2)
  auto._setAutoSyncEnabledForTest(true)
  auto._setCooldownForTest(REPO, Date.now() + 1_800_000, Date.now() + 300_000)
  auto._makeProbeDueForTest(REPO) // 探活时刻到期 ⇒ 本轮应放行
  // 让这一轮的 GET 直接抛：`runSync` 抛给 `autoSyncOnce` 的 catch（返回 `{ error }`，**不**涨档），
  // 这样本用例只验「放行一次」这条限流，不被 `bumpCooldown` 的重设掩盖。
  const calls = []
  const fetchImpl = async () => {
    calls.push(1)
    throw new Error("simulated network failure")
  }
  const first = await withFetch(fetchImpl, () => auto.autoSyncOnce(dir))
  assert.ok(first.error, "第一轮真的尝试了（抛错被收敛）")
  assert.ok(calls.length > 0, "第一轮发了请求")
  const afterFirst = calls.length
  const second = await withFetch(fetchImpl, () => auto.autoSyncOnce(dir))
  assert.equal(second.skipped, "冷却中", "第二轮回到冷却——探活窗口已消耗")
  assert.equal(calls.length, afterFirst, "第二轮零请求")
})

test("探活间隔常量是 5 分钟", () => {
  assert.equal(auto.REPO_PROBE_INTERVAL_MS, 300_000)
})
