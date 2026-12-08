/**
 * 2026-12-08-server-config-default-path.test.mjs — 缺省态读 <cwd>/config.json（批 #200）单元测试。
 *
 * 覆盖 §2 验收判据 1–5：在场即读 / 不在场缺省 / 在场坏档拒启 / 显式优先 / 保存后重启生效。
 *
 * 跑法：node --test docs/batches/2026-12-08-server-config-default-path.test.mjs
 */
import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import test from "node:test"

const SERVER = new URL("../../thincoder-server/", import.meta.url)
const { loadConfig, defaultConfigObject, DEFAULT_HOST, DEFAULT_CONFIG_NAME } = await import(
  new URL("src/ops/config.mjs", SERVER).href,
)

const tmpRoot = mkdtempSync(join(tmpdir(), "tc-cfg-defaultpath-"))
process.on("exit", () => rmSync(tmpRoot, { recursive: true, force: true }))

/** 在 `dir` 里执行 `fn`：loadConfig 的默认路径以 cwd 为基，用例据此隔离。 */
function withCwd(dir, fn) {
  const prev = process.cwd()
  process.chdir(dir)
  try {
    return fn()
  } finally {
    process.chdir(prev)
  }
}

test("判据 1：无 --config 且 <cwd>/config.json 在场 ⇒ 读它生效", () => {
  const dir = mkdtempSync(join(tmpRoot, "present-"))
  writeFileSync(
    join(dir, DEFAULT_CONFIG_NAME),
    JSON.stringify({ host: "127.0.0.1", port: 9911, autoUpdate: "auto" }),
    "utf8",
  )
  const out = withCwd(dir, () => loadConfig(null, { env: {} }))
  assert.equal(out.configSource, "file", "在场 ⇒ 来源是 file")
  assert.equal(out.configPath, resolve(dir, DEFAULT_CONFIG_NAME), "指向该默认路径")
  assert.equal(out.config.host, "127.0.0.1", "读到文件里的 host，而非内置 0.0.0.0")
  assert.equal(out.config.port, 9911)
  assert.equal(out.config.autoUpdate, "auto")
  assert.ok(!out.warnings.some((w) => w.includes("0.0.0.0")), "host 非 0.0.0.0 不出该警告")
})

test("判据 2：无 --config 且该路径不在场 ⇒ 内置缺省", () => {
  const dir = mkdtempSync(join(tmpRoot, "absent-"))
  const out = withCwd(dir, () => loadConfig(null, { env: {} }))
  assert.equal(out.configSource, "defaults")
  assert.equal(out.config.host, DEFAULT_HOST, "内置缺省 host = 0.0.0.0")
  assert.equal(out.config.port, 8787)
  assert.equal(out.configPath, resolve(dir, DEFAULT_CONFIG_NAME), "保存路径仍是该默认路径")
  assert.ok(out.warnings.some((w) => w.includes("0.0.0.0")), "0.0.0.0 警告须在")
})

test("判据 3：该路径在场但非合法 JSON ⇒ 拒启（不静默回落）", () => {
  const dir = mkdtempSync(join(tmpRoot, "broken-"))
  writeFileSync(join(dir, DEFAULT_CONFIG_NAME), "{ 这不是 json", "utf8")
  assert.throws(
    () => withCwd(dir, () => loadConfig(null, { env: {} })),
    /非合法 JSON/,
    "在场坏档必须拒启——静默回落会让用户以为配置生效了",
  )
})

test("判据 3 附带：该路径在场且非法值（缺 host）⇒ 拒启", () => {
  const dir = mkdtempSync(join(tmpRoot, "invalid-"))
  writeFileSync(join(dir, DEFAULT_CONFIG_NAME), JSON.stringify({ port: 9000 }), "utf8")
  assert.throws(() => withCwd(dir, () => loadConfig(null, { env: {} })), /host/, "缺 host 拒启")
})

test("判据 3 附带：该路径在场但读不出（悬空链接）⇒ 拒启，不静默用缺省", () => {
  const dir = mkdtempSync(join(tmpRoot, "dangling-"))
  const link = join(dir, DEFAULT_CONFIG_NAME)
  try {
    symlinkSync(join(dir, "missing-target.json"), link)
  } catch (e) {
    // 无符号链接权限的环境（Windows 非管理员）跳过——该判据在 POSIX 上仍被本用例覆盖
    if (e?.code === "EPERM") return
    throw e
  }
  assert.throws(
    () => withCwd(dir, () => loadConfig(null, { env: {} })),
    /配置档不可读|无法访问/,
    "条目在场却读不出 ⇒ 拒启（existsSync 会判成不在场而静默用缺省，那是静默失败）",
  )
})

test("判据 4：显式 --config 优先，不受 <cwd>/config.json 影响", () => {
  const dir = mkdtempSync(join(tmpRoot, "explicit-"))
  writeFileSync(join(dir, DEFAULT_CONFIG_NAME), JSON.stringify({ host: "127.0.0.1", port: 9911 }), "utf8")
  const other = mkdtempSync(join(tmpRoot, "other-"))
  const otherFile = join(other, "other.json")
  writeFileSync(otherFile, JSON.stringify({ host: "10.1.2.3", port: 7777 }), "utf8")
  const out = withCwd(dir, () => loadConfig(otherFile, { env: {} }))
  assert.equal(out.config.host, "10.1.2.3", "用显式档，而非 cwd 下的 config.json")
  assert.equal(out.configPath, resolve(otherFile))
  assert.equal(out.baseDir, other, "db/证书相对显式档目录")
})

test("判据 5：控制台保存到默认路径 → 同目录无参数重启即生效", async () => {
  const { mergeConfigPatch, writeConfigAtomic } = await import(
    new URL("src/gateway/config-admin.mjs", SERVER).href,
  )
  const dir = mkdtempSync(join(tmpRoot, "save-restart-"))
  const target = join(dir, DEFAULT_CONFIG_NAME)
  // 首次启动：缺省态（文件不在场）
  const first = withCwd(dir, () => loadConfig(null, { env: {} }))
  assert.equal(first.configSource, "defaults")
  // 控制台保存：以内置缺省为基底写回默认路径
  const { config } = mergeConfigPatch(defaultConfigObject(), { autoUpdate: "auto" })
  writeConfigAtomic(target, config)
  // 重启（同目录、无参数）：应读到刚保存的那份
  const second = withCwd(dir, () => loadConfig(null, { env: {} }))
  assert.equal(second.configSource, "file", "重启后来源变 file")
  assert.equal(second.config.autoUpdate, "auto", "保存的键生效")
  assert.match(readFileSync(target, "utf8"), /"host": "0\.0\.0\.0"/, "生成档含 host")
})
