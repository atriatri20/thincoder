// 单元测试（跟批档走：docs/batches/；`node --test <本档>` 直达，不进集成收集面）。
// 覆盖本批验收：整仓级拒绝（403 ∥ 该仓未登记 400）中止本轮推送，行级 400 不中止。
import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const CORE = new URL("../../thincoder-core/", import.meta.url)
const db = await import(new URL("ledger-db.mjs", CORE).href)
const ledger = await import(new URL("ledger.mjs", CORE).href)
const team = await import(new URL("team-ledger.mjs", CORE).href)
db._setLedgerDirForTest(mkdtempSync(join(tmpdir(), "abort-ledger-")))
const REPO = "https://gitee.com/shanghai-xinbo/abort-demo.git"
// 假 git 面按 `realGitRun` 的契约返回**字符串**（`String(...).trim()`）：`rev-parse` ⇒ 项目根，其余 ⇒ origin 原文。
team._setGitRunnerForTest((cwd, args) => (args[0] === "rev-parse" ? cwd : REPO))

function makeProject() {
  const dir = mkdtempSync(join(tmpdir(), "abort-proj-"))
  writeFileSync(join(dir, "PROJECT-MANIFEST.json"), JSON.stringify({ version: 1, phase: "initial-dev", docRoot: {}, codePaths: [], index: {} }))
  return dir
}

/** 假服务器：`postError` 决定 POST 的表现，`networkFail` 模拟不可达；每次请求都记进 `calls`。 */
function fakeServer({ postError = null, networkFail = false } = {}) {
  const calls = []
  const repos = []
  const server = {
    calls,
    repos,
    fetch: async (url, init = {}) => {
      const path = String(url).replace("http://team.test", "")
      calls.push({ method: init.method ?? "GET", path })
      if (networkFail) throw new Error("simulated network failure")
      if (init.body) {
        try {
          repos.push(JSON.parse(init.body).repo)
        } catch {
          repos.push("<unparsable>")
        }
      }
      if ((init.method ?? "GET") === "GET") {
        return new Response(JSON.stringify({ items: [], total: 0 }), { status: 200, headers: { "content-type": "application/json" } })
      }
      if (postError !== null) {
        const status = postError.status
        return new Response(JSON.stringify({ error: { type: "x", message: postError.message } }), { status, headers: { "content-type": "application/json" } })
      }
      return new Response(JSON.stringify({ item: { uid: "u" }, created: true }), { status: 200, headers: { "content-type": "application/json" } })
    },
  }
  return server
}

/** 造 n 行本机账（状态都合法、无 evidence ⇒ 不触发行级超长分支）。 */
function seed(dir, n) {
  for (let i = 0; i < n; i += 1) {
    ledger.ledgerAdd({ cwd: dir, boundary: dir, row: { kind: "tech_todo", title: `待同步行 ${i}`, status: "待讨论" } })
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

test("整仓级 400（该仓未登记）⇒ 首行失败后中止，后续行零请求", async () => {
  const dir = makeProject()
  seed(dir, 5)
  const s = fakeServer({ postError: { status: 400, message: "该仓未登记——请先在控制台登记项目：gitee.com/shanghai-xinbo/abort-demo" } })
  const out = await withFetch(s.fetch, () => team.runSync("http://team.test", "tok", dir, { includeArchived: true }))
  assert.equal(out.push.total, 5, "五行都要有回执")
  assert.equal(out.push.failed, 5, "五行都记失败")
  assert.equal(s.calls.filter((c) => c.method === "POST").length, 1, "只发了 1 个 POST——其余行不再试")
  const last = out.push.rows.at(-1)
  assert.match(last.why, /本轮中止/, "后续行原因带本轮中止前缀")
  assert.ok(out.push.rows.every((r) => /该仓未登记/.test(r.why)), "每行都带同一可读原因")
})

test("整仓级 403（无写权）⇒ 同样中止", async () => {
  const dir = makeProject()
  seed(dir, 4)
  const s = fakeServer({ postError: { status: 403, message: "写团队账需项目读写权限（can.write）" } })
  const out = await withFetch(s.fetch, () => team.runSync("http://team.test", "tok", dir, { includeArchived: true }))
  assert.equal(s.calls.filter((c) => c.method === "POST").length, 1, "只发 1 个 POST")
  assert.equal(out.push.failed, 4)
})

test("整仓级 404（仓不可见）⇒ 同样中止", async () => {
  const dir = makeProject()
  seed(dir, 4)
  const s = fakeServer({ postError: { status: 404, message: "项目不存在或不可见" } })
  const out = await withFetch(s.fetch, () => team.runSync("http://team.test", "tok", dir, { includeArchived: true }))
  assert.equal(s.calls.filter((c) => c.method === "POST").length, 1, "只发 1 个 POST——404 在建面上只可能是仓不可见")
  assert.equal(out.push.failed, 4)
})

test("网络不可达 ⇒ fatal，本轮不再逐行吃超时", async () => {
  const dir = makeProject()
  seed(dir, 6)
  const s = fakeServer({ networkFail: true })
  await assert.rejects(
    () => withFetch(s.fetch, () => team.runSync("http://team.test", "tok", dir, { includeArchived: true })),
    /服务器不可达/,
    "首个列表请求就抛（推送阶段之前）",
  )
  assert.equal(s.calls.length, 1, "只发了 1 个列表请求，6 行一行都没试")
})

test("上送的 repo 是 origin 原文（假 git 面契约忠实）", async () => {
  const dir = makeProject()
  seed(dir, 1)
  const s = fakeServer({})
  await withFetch(s.fetch, () => team.runSync("http://team.test", "tok", dir, { includeArchived: true }))
  assert.deepEqual(s.repos, [REPO], "POST body 里的 repo 必须是 origin 字符串，不是对象")
})

test("行级 400（非法状态迁移）⇒ 不中止，后续行照常尝试", async () => {
  const dir = makeProject()
  seed(dir, 3)
  const s = fakeServer({ postError: { status: 400, message: "非法状态迁移：待讨论 → 已核销" } })
  const out = await withFetch(s.fetch, () => team.runSync("http://team.test", "tok", dir, { includeArchived: true }))
  assert.equal(s.calls.filter((c) => c.method === "POST").length, 3, "行级失败不中止——三行都试过")
  assert.equal(out.push.failed, 3)
  assert.ok(out.push.rows.every((r) => !/本轮中止/.test(r.why)), "不含本轮中止标记")
})

test("成功路径不受影响：全部 created", async () => {
  const dir = makeProject()
  seed(dir, 3)
  const s = fakeServer({})
  const out = await withFetch(s.fetch, () => team.runSync("http://team.test", "tok", dir, { includeArchived: true }))
  assert.equal(out.push.created, 3)
  assert.equal(out.push.failed, 0)
  assert.equal(s.calls.filter((c) => c.method === "POST").length, 3, "每行都真的推了")
})
