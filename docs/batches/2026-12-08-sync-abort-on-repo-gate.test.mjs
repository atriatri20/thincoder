// 单元测试（跟批档走：docs/batches/；`node --test <本档>` 直达，不进集成收集面）。
// 覆盖本批验收：整仓级拒绝（403 ∥ 该仓未登记 400）中止本轮推送，行级 400 不中止。
import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const CORE = new URL("../../thincoder-core/", import.meta.url)
const db = await import(new URL("ledger-db.mjs", CORE).href)
const ledger = await import(new URL("ledger.mjs", CORE).href)
const team = await import(new URL("team-ledger.mjs", CORE).href)
db._setLedgerDirForTest(mkdtempSync(join(tmpdir(), "abort-ledger-")))
team._setGitRunnerForTest(() => ({ status: 0, stdout: "https://gitee.com/shanghai-xinbo/abort-demo.git\n" }))

function makeProject() {
  const dir = mkdtempSync(join(tmpdir(), "abort-proj-"))
  writeFileSync(join(dir, "PROJECT-MANIFEST.json"), JSON.stringify({ version: 1, phase: "initial-dev", docRoot: {}, codePaths: [], index: {} }))
  return dir
}

/** 假服务器：`postError` 决定 POST 的表现；每次请求都记进 `calls`。 */
function fakeServer({ postError = null } = {}) {
  const calls = []
  const server = {
    calls,
    fetch: async (url, init = {}) => {
      const path = String(url).replace("http://team.test", "")
      calls.push({ method: init.method ?? "GET", path })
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
