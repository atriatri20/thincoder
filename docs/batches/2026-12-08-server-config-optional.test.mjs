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

test("parseArgs：两种显式形式都接受，空值归一为 null", () => {
  assert.deepEqual(parseArgs(["--config", "a.json"]), { configPath: "a.json" })
  assert.deepEqual(parseArgs(["--config=a.json"]), { configPath: "a.json" })
  assert.deepEqual(parseArgs(["--config="]), { configPath: null }, "空等号值 ⇒ 缺省态")
  assert.deepEqual(parseArgs(["--config", ""]), { configPath: null }, "空串值 ⇒ 缺省态")
})

test("parseArgs：未知参数仍抛（fail-closed 不放松）", () => {
  assert.throws(() => parseArgs(["--port", "9000"]), /未知参数/)
})

test("parseArgs：`--config` 带缺值（末尾裸旗）⇒ 抛，不静默当省略", () => {
  assert.throws(() => parseArgs(["--config"]), /参数缺值：--config/, "笔误不得落成 0.0.0.0 起服务")
})

test("loadConfig(缺省)：内置缺省值 + 当前工作目录为基", () => {
  const out = loadConfig(null, { env: {} })
  assert.equal(out.configSource, "defaults", "来源标注为 defaults")
  assert.equal(out.config.host, DEFAULT_HOST, "host = 0.0.0.0（用户裁定）")
  assert.equal(out.config.port, 8787)
  assert.equal(out.config.db, resolve(process.cwd(), "data/gateway.db"), "db 相对当前工作目录")
  assert.equal(out.baseDir, process.cwd())
  assert.equal(out.configPath, resolve(process.cwd(), DEFAULT_CONFIG_NAME), "默认保存路径 = <cwd>/config.json")
  assert.equal(out.config.autoUpdate, "notify")
  assert.equal(out.config.trustProxy, false)
  assert.equal(out.config.usageRetentionDays, 90)
  assert.equal(out.config.proxy, null)
  assert.equal(out.config.tls, null)
  assert.equal(out.config.embedding, null)
  assert.deepEqual(out.config.providers, [])
})

test("loadConfig(缺省)：0.0.0.0 与 embedding 未配各带一条警告", () => {
  const { warnings } = loadConfig(null, { env: {} })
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
  let err = ""
  const code = await runCli(["member", "list"], {
    stdout: { write: () => {} },
    stderr: { write: (s) => { err += s } },
  })
  assert.equal(code, 1, "退出码 1")
  assert.match(err, /缺少 --config/, "明确报错而非静默建库")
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
