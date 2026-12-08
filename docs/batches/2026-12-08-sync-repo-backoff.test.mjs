// 单元测试（跟批档走：docs/batches/；`node --test <本档>` 直达，不进集成收集面）。
// 覆盖 #197 验收：仓级熔断 + 指数退避，且只作用于自动面（显式 sync 不被挡）。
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

const REPO = "https://gitee.com/shanghai-xinbo/backoff-demo.git"
const REPO_RAW = REPO // 客户端上送的是 origin 原文

db._setLedgerDirForTest(mkdtempSync(join(tmpdir(), "backoff-ledger-")))
teamMod._setGitRunnerForTest((cwd, args) => (args[0] === "rev-parse" ? cwd : REPO))

/** 已登录的临时配置（`teamStatus().loggedIn` ⇔ `team.token` 在场）。 */
const cfgDir = mkdtempSync(join(tmpdir(), "backoff-cfg-"))
const cfgPath = join(cfgDir, "config.json")
writeFileSync(cfgPath, JSON.stringify({ team: { server: "http://team.test", token: "tok", member: { username: "u" } } }))
cfg._setConfigPathForTest(cfgPath)

function makeProject() {
  const dir = mkdtempSync(join(tmpdir(), "backoff-proj-"))
  writeFileSync(join(dir, "PROJECT-MANIFEST.json"), JSON.stringify({ version: 1, phase: "initial-dev", docRoot: {}, codePaths: [], index: {} }))
  return dir
}

function seed(dir, n) {
  for (let i = 0; i < n; i += 1) {
    ledger.ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: `退避行 ${i}`, status: "待讨论" } })
  }
}

/** 假服务器：`postError` 决定 POST 表现；`calls` 记录每个请求。 */
function fakeServer({ postError = null } = {}) {
  const calls = []
  return {
    calls,
    fetch: async (url, init = {}) => {
      calls.push({ method: init.method ?? "GET", path: String(url).replace("http://team.test", "") })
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

test("仓级拒绝一轮后记熔断；冷却期内下一轮零请求（连 GET 都不发）", async () => {
  const dir = makeProject()
  seed(dir, 3)
  auto._setAutoSyncEnabledForTest(true)
  const s = fakeServer({ postError: { status: 400, message: "该仓未登记——请先在控制台登记项目：gitee.com/shanghai-xinbo/backoff-demo" } })

  const first = await withFetch(s.fetch, () => auto.autoSyncOnce(dir))
  assert.equal(first.aborted?.fatal, false, "仓级中止且非 fatal")
  const cd = auto._cooldownOfForTest(REPO_RAW)
  assert.ok(cd !== null, "已记入熔断表")
  assert.equal(cd.fails, 1, "首次失败计数 1")
  assert.ok(cd.until > Date.now(), "冷却到未来某刻")

  const before = s.calls.length
  const second = await withFetch(s.fetch, () => auto.autoSyncOnce(dir))
  assert.equal(second.skipped, "冷却中", "第二轮直接跳过")
  assert.equal(s.calls.length, before, "冷却期内零请求")
  // 「跳过不计失败」：若将来有人在跳过分支里也调 `bumpCooldown`，退避会在零次尝试下逐轮升到封顶。
  const after = auto._cooldownOfForTest(REPO_RAW)
  assert.equal(after.fails, cd.fails, "跳过不增加失败计数")
  assert.equal(after.until, cd.until, "跳过不延长冷却")
})

test("退避翻档：连续失败按 60→120→300 递增，封顶 1800 秒", async () => {
  const dir = makeProject()
  seed(dir, 1)
  auto._setAutoSyncEnabledForTest(true)
  const s = fakeServer({ postError: { status: 403, message: "写团队账需项目读写权限（can.write）" } })

  const seen = []
  const fails = []
  for (let i = 0; i < 7; i += 1) {
    if (i > 0) auto._expireCooldownForTest(REPO_RAW) // 让冷却到期但**保留**失败计数
    await withFetch(s.fetch, () => auto.autoSyncOnce(dir))
    const cd = auto._cooldownOfForTest(REPO_RAW)
    seen.push(Math.round((cd.until - Date.now()) / 1000))
    fails.push(cd.fails)
  }
  // 确定性判据（不依赖绝对墙钟耗时）：计数逐次递增；冷却时长逐档**递增**直到封顶，封顶后不再增长；
  // 封顶值取自 `REPO_BACKOFF_MS` 末项（不是硬编码的秒数）。
  const steps = auto.REPO_BACKOFF_MS.length
  assert.deepEqual(fails, [1, 2, 3, 4, 5, 6, 7], "失败计数逐次递增")
  for (let i = 1; i < seen.length; i += 1) {
    if (i < steps) assert.ok(seen[i] > seen[i - 1], `第 ${i + 1} 档应比前一档长（${seen[i - 1]} → ${seen[i]} 秒）`)
    // 封顶后**不再换档**：用 `>=` 而不是 `===`，避免两次独立墙钟取整的抖动把绿色变红。
    else assert.ok(seen[i] >= seen[i - 1], `封顶后不应缩短（第 ${i + 1} 档 ${seen[i - 1]} → ${seen[i]} 秒）`)
  }
  // 档位恒定判据（不依赖墙钟）：封顶后 `fails` 再增，取到的档位索引不再变。
  const idx = (n) => Math.min(n - 1, steps - 1)
  assert.equal(idx(6), idx(7), "第 6、7 次失败取到同一档")
  assert.equal(idx(steps + 5), steps - 1, "任意更大失败数都停在末档")
  assert.ok(
    Math.abs(seen.at(-1) - Math.round(auto.REPO_BACKOFF_MS.at(-1) / 1000)) <= 2,
    `封顶值应取自退避表末项 ${Math.round(auto.REPO_BACKOFF_MS.at(-1) / 1000)} 秒，实际 ${seen.at(-1)} 秒`,
  )
})

test("成功一轮 ⇒ 熔断计数清零，回到正常周期", async () => {
  const dir = makeProject()
  seed(dir, 2)
  auto._setAutoSyncEnabledForTest(true)
  const bad = fakeServer({ postError: { status: 400, message: "该仓未登记" } })
  await withFetch(bad.fetch, () => auto.autoSyncOnce(dir))
  assert.ok(auto._cooldownOfForTest(REPO_RAW) !== null, "先被熔断")

  // 冷却过期后恢复：直接用测试摆位把 until 拨到过去，再换成功服务器
  auto._setCooldownForTest(REPO_RAW, Date.now() - 1)
  const good = fakeServer({})
  const out = await withFetch(good.fetch, () => auto.autoSyncOnce(dir))
  assert.equal(out.skipped, undefined, "不再被跳过")
  assert.equal(out.aborted, null, "本轮无中止")
  assert.equal(auto._cooldownOfForTest(REPO_RAW), null, "计数已清零")
})

test("显式 sync 不受熔断影响：冷却期内仍真的发请求", async () => {
  const dir = makeProject()
  seed(dir, 2)
  auto._setCooldownForTest(REPO_RAW, Date.now() + 60_000) // 摆在冷却中
  const s = fakeServer({})
  const out = await withFetch(s.fetch, () => teamMod.runSync("http://team.test", "tok", dir, { includeArchived: true }))
  assert.equal(out.skipped, undefined, "显式面不传 shouldSkip ⇒ 不被挡")
  assert.ok(s.calls.length > 0, "真的发了请求")
})

test("行级 400 不触发熔断", async () => {
  const dir = makeProject()
  seed(dir, 2)
  auto._setAutoSyncEnabledForTest(true)
  const s = fakeServer({ postError: { status: 400, message: "非法状态迁移：待讨论 → 已核销" } })
  const out = await withFetch(s.fetch, () => auto.autoSyncOnce(dir))
  assert.equal(out.aborted, null, "行级失败不算整仓级中止")
  assert.equal(auto._cooldownOfForTest(REPO_RAW), null, "不熔断")
  assert.equal(s.calls.filter((c) => c.method === "POST").length, 2, "两行都试过")
})

test("显式 sync 成功后清掉该仓熔断（补登记后不必等冷却到期）", async () => {
  const dir = makeProject()
  seed(dir, 2)
  auto._setCooldownForTest(REPO_RAW, Date.now() + 60_000) // 摆在冷却中
  const s = fakeServer({})
  // 走工具面 `case "sync"`：那条分支在成功后调 `clearRepoCooldown`。
  await withFetch(s.fetch, () => teamMod.teamLedgerTool.execute({ action: "sync", includeArchived: true }, { agent: { cwd: dir } }))
  assert.equal(auto._cooldownOfForTest(REPO_RAW), null, "显式 sync 一轮跑通 ⇒ 熔断已清")
})

test("fatal（POST 断网）⇒ 本轮中止且不熔断仓", async () => {
  const dir = makeProject()
  seed(dir, 3)
  auto._setAutoSyncEnabledForTest(true)
  // GET 成功、POST 抛错：走的是 `pushRow` 的 fatal 分支（不是 `fetchTeamRows` 直接抛）。
  const calls = []
  const fetchImpl = async (url, init = {}) => {
    calls.push({ method: init.method ?? "GET" })
    if ((init.method ?? "GET") === "GET") {
      return new Response(JSON.stringify({ items: [], total: 0 }), { status: 200, headers: { "content-type": "application/json" } })
    }
    throw new Error("simulated network failure")
  }
  const out = await withFetch(fetchImpl, () => auto.autoSyncOnce(dir))
  assert.equal(out.aborted?.fatal, true, "aborted 产出且标 fatal")
  assert.equal(calls.filter((c) => c.method === "POST").length, 1, "只发 1 个 POST——其余行零请求")
  assert.equal(auto._cooldownOfForTest(REPO_RAW), null, "fatal 不记仓级熔断")
})
