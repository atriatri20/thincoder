/**
 * 2026-12-08-server-config-optional.test.mjs — 配置档可选化（批 #199）单元测试。
 *
 * 覆盖 §2 验收判据 1–6：无配置档启动走内置缺省、显式路径行为不变、控制台读/写回落、
 * 非法配置档仍 fail-closed、未知参数仍抛。
 *
 * 跑法：node --test docs/batches/2026-12-08-server-config-optional.test.mjs
 */
import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { Readable } from "node:stream"
import test from "node:test"

const SERVER = new URL("../../thincoder-server/", import.meta.url)
const { parseArgs } = await import(new URL("bin/thincoder-server.mjs", SERVER).href)
const { loadConfig, defaultConfigObject, DEFAULT_HOST, DEFAULT_CONFIG_NAME } = await import(
  new URL("src/ops/config.mjs", SERVER).href,
)
const { readConfigFile } = await import(new URL("src/gateway/config-admin.mjs", SERVER).href)

const tmpRoot = mkdtempSync(join(tmpdir(), "tc-cfg-optional-"))
process.on("exit", () => rmSync(tmpRoot, { recursive: true, force: true }))

test("parseArgs：省略 --config ⇒ null（内置缺省态）", () => {
  assert.deepEqual(parseArgs([]), { configPath: null })
})

test("parseArgs：两种显式形式都接受", () => {
  assert.deepEqual(parseArgs(["--config", "a.json"]), { configPath: "a.json" })
  assert.deepEqual(parseArgs(["--config=a.json"]), { configPath: "a.json" })
})

test("parseArgs：空值不作省略，与末尾裸旗同口径抛错", () => {
  assert.throws(() => parseArgs(["--config="]), /参数缺值：--config/, "空等号值 ⇒ 抛")
  assert.throws(() => parseArgs(["--config", ""]), /参数缺值：--config/, "空串值 ⇒ 抛（未设的 shell 变量）")
})

test("parseArgs：未知参数仍抛（fail-closed 不放松）", () => {
  assert.throws(() => parseArgs(["--port", "9000"]), /未知参数/)
})

test("parseArgs：`--config` 带缺值（末尾裸旗）⇒ 抛，不静默当省略", () => {
  assert.throws(() => parseArgs(["--config"]), /参数缺值：--config/, "笔误不得落成 0.0.0.0 起服务")
})

test("loadConfig(缺省)：内置缺省值 + 当前工作目录为基", () => {
  // 必须换到「默认路径不在场」的目录：2026-12-08 #200 起，省略 --config 会先读 <cwd>/config.json，
  // 而 thincoder-server/ 下确有该档——不隔离则本断言依赖运行目录。
  const emptyDir = mkdtempSync(join(tmpRoot, "defaults-only-"))
  const prev = process.cwd()
  process.chdir(emptyDir)
  let out
  try {
    out = loadConfig(null, { env: {} })
  } finally {
    process.chdir(prev)
  }
  assert.equal(out.configSource, "defaults", "来源标注为 defaults")
  assert.equal(out.config.host, DEFAULT_HOST, "host = 0.0.0.0（用户裁定）")
  assert.equal(out.config.port, 8787)
  assert.equal(out.config.db, resolve(emptyDir, "data/gateway.db"), "db 相对当前工作目录")
  assert.equal(out.baseDir, emptyDir)
  assert.equal(out.configPath, resolve(emptyDir, DEFAULT_CONFIG_NAME), "默认保存路径 = <cwd>/config.json")
  assert.equal(out.config.autoUpdate, "notify")
  assert.equal(out.config.trustProxy, false)
  assert.equal(out.config.usageRetentionDays, 90)
  assert.equal(out.config.proxy, null)
  assert.equal(out.config.tls, null)
  assert.equal(out.config.embedding, null)
  assert.deepEqual(out.config.providers, [])
})

test("loadConfig(缺省)：0.0.0.0 与 embedding 未配各带一条警告", () => {
  const emptyDir = mkdtempSync(join(tmpRoot, "warn-only-"))
  const prev = process.cwd()
  process.chdir(emptyDir)
  let warnings
  try {
    warnings = loadConfig(null, { env: {} }).warnings
  } finally {
    process.chdir(prev)
  }
  assert.ok(warnings.some((w) => w.includes("0.0.0.0")), "须有 0.0.0.0 警告")
  assert.ok(warnings.some((w) => w.includes("embedding")), "须有 embedding 未配置警告")
})

test("loadConfig(显式路径)：行为逐字不变，来源标为 file", () => {
  const file = join(tmpRoot, "ok.json")
  writeFileSync(file, JSON.stringify({ host: "127.0.0.1", port: 9999 }), "utf8")
  const out = loadConfig(file, { env: {} })
  assert.equal(out.configSource, "file")
  assert.equal(out.config.host, "127.0.0.1")
  assert.equal(out.config.port, 9999)
  assert.equal(out.config.db, join(tmpRoot, "data", "gateway.db"), "db 相对配置档目录")
  assert.ok(!out.warnings.some((w) => w.includes("0.0.0.0")), "非 0.0.0.0 不出该警告")
})

test("loadConfig(显式路径)：文件不存在仍拒启（fail-closed 不放松）", () => {
  assert.throws(() => loadConfig(join(tmpRoot, "nope.json"), { env: {} }), /配置档不可读/)
})

test("loadConfig(显式路径)：非 JSON 仍拒启", () => {
  const file = join(tmpRoot, "bad.json")
  writeFileSync(file, "{ not json", "utf8")
  assert.throws(() => loadConfig(file, { env: {} }), /非合法 JSON/)
})

test("readConfigFile：缺省态下文件不存在 ⇒ 回落内置缺省对象（不是 500）", () => {
  const raw = readConfigFile(join(tmpRoot, "absent.json"), { allowDefaults: true })
  assert.deepEqual(raw, defaultConfigObject(), "读出内置缺省")
  assert.equal(raw.host, DEFAULT_HOST, "含 host——生成的文件才可被 --config 载入")
})

test("readConfigFile：文件态下文件不存在 ⇒ 仍 500（fail-closed 不放松）", () => {
  // 运行期档被删/改名时不得把 0.0.0.0 + 新空库当有效值回显，也不得让后续保存改绑
  assert.throws(() => readConfigFile(join(tmpRoot, "absent-file-mode.json")), /配置档不可读/)
})

test("运维 CLI：缺 --config ⇒ 退出 1（不套用服务端缺省态）", async () => {
  const { runCli } = await import(new URL("src/ops/cli.mjs", SERVER).href)
  for (const argv of [["member", "list"], ["--config", "", "member", "list"], ["--config=", "member", "list"]]) {
    let err = ""
    const code = await runCli(argv, {
      stdout: { write: () => {} },
      stderr: { write: (s) => { err += s } },
    })
    assert.equal(code, 1, `${JSON.stringify(argv)} ⇒ 退出码 1`)
    assert.match(err, /缺少 --config/, `${JSON.stringify(argv)} ⇒ 明确报错而非静默建库`)
  }
})

/** 真路由链路：`registerConfigAdminRoutes` → 端点闭包 → `readConfigFile`。
 *  **覆盖范围 = 注册函数到端点**；它**不**覆盖「入口 `familyDeps` 有没有把 `configSource` 传下来」
 *  那一跳（此处由用例自己传 `allowDefaults`）。那一跳的覆盖目前只有真实启动 + HTTP 读数（见载入路径批 §5），
 *  尚无机检——`#199` 二轮评审漏掉的正是这一跳，改它之前请先跑一遍真实启动。 */
async function routeHarness({ allowDefaults }) {
  const { openDatabase } = await import(new URL("src/store/db.mjs", SERVER).href)
  const { createMember } = await import(new URL("src/accounts/members.mjs", SERVER).href)
  const { createSession } = await import(new URL("src/accounts/session.mjs", SERVER).href)
  const { registerConfigAdminRoutes } = await import(new URL("src/gateway/config-admin.mjs", SERVER).href)
  const db = openDatabase(":memory:")
  const { member } = await createMember(db, { username: "admin", name: "admin", role: "admin", password: "passw0rd!" })
  const { token } = createSession(db, member.id)
  const handlers = new Map()
  const routes = { add: (method, path, handler) => handlers.set(`${method} ${path}`, handler) }
  const configPath = join(mkdtempSync(join(tmpRoot, "route-")), "config.json")
  registerConfigAdminRoutes(routes, { db, configPath, allowDefaults })
  const res = () => {
    const r = { status: null, body: "", headersSent: false }
    r.writeHead = (code) => { r.status = code; r.headersSent = true }
    r.end = (text) => { r.body += text ?? "" }
    return r
  }
  const req = (body = null) => {
    const base = { headers: { cookie: `tc_session=${token}` }, socket: {} }
    if (body === null) return base
    // PATCH 走 readJsonBody：req 需是可读流，块须为 Buffer（与真实 socket 同形）
    return Object.assign(Readable.from([Buffer.from(JSON.stringify(body), "utf8")]), base)
  }
  return { db, handlers, res, req, configPath }
}

test("判据 3：缺省态下 GET /api/admin/config 返回内置缺省有效值（200，不是 500）", async () => {
  const h = await routeHarness({ allowDefaults: true })
  const res = h.res()
  h.handlers.get("GET /api/admin/config")(h.req(), res)
  assert.equal(res.status, 200, "缺省态不得 500")
  const body = JSON.parse(res.body)
  assert.equal(body.config.host, DEFAULT_HOST, "回显内置缺省 host")
  assert.equal(body.config.port, 8787)
  h.db.close()
})

test("文件态：档丢失时 GET /api/admin/config 仍 500（fail-closed 不放松）", async () => {
  const h = await routeHarness({ allowDefaults: false })
  assert.throws(
    () => h.handlers.get("GET /api/admin/config")(h.req(), h.res()),
    /配置档不可读/,
    "文件态丢档必须显式失败——否则会把 0.0.0.0 + 新空库当有效值",
  )
  h.db.close()
})

test("判据 4：缺省态下 PATCH 在目标路径生成 config.json", async () => {
  const h = await routeHarness({ allowDefaults: true })
  const res = h.res()
  await h.handlers.get("PATCH /api/admin/config")(h.req({ autoUpdate: "auto" }), res)
  assert.equal(res.status, 200, "PATCH 应成功")
  assert.deepEqual(JSON.parse(res.body), { ok: true })
  const written = JSON.parse(readFileSync(h.configPath, "utf8"))
  assert.equal(written.host, DEFAULT_HOST, "生成的档含 host（可被 --config 载入）")
  assert.equal(written.autoUpdate, "auto", "提交的键已生效")
  h.db.close()
})

test("端到端：控制台写出的文件能被 --config 正常载入", async () => {
  const { mergeConfigPatch, writeConfigAtomic } = await import(
    new URL("src/gateway/config-admin.mjs", SERVER).href,
  )
  const target = join(tmpRoot, "generated.json")
  // 模拟 PATCH：以「文件不存在」的读结果为基底，合并一个可写键（缺省态下 allowDefaults 为真）
  const base = readConfigFile(target, { allowDefaults: true })
  const { config } = mergeConfigPatch(base, { autoUpdate: "auto" })
  writeConfigAtomic(target, config)
  assert.match(readFileSync(target, "utf8"), /"host": "0\.0\.0\.0"/, "生成的档须含 host")
  const loaded = loadConfig(target, { env: {} })
  assert.equal(loaded.configSource, "file")
  assert.equal(loaded.config.autoUpdate, "auto")
  assert.equal(loaded.config.host, DEFAULT_HOST)
})
