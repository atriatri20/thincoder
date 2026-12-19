/**
 * work-mode-parity.test.mjs — 工作模式值域的多源 parity 锁（台账 #263）。
 *
 * 值域有**两个物理上分家的单源**：
 * ① Node 面权威单源 = 核 `config-migrate.mjs` 的 `WORK_MODES`（CLI ∥ VSC 扩展侧 ∥ 桌面主进程直接 import）；
 * ② browser 面镜像单源 = `@thincoder/render-core/work-mode.mjs`（桌面 renderer 经 `/rc/` ∥ VSC webview 经
 *    node_modules ∥ server public 经 `/rc/` ∥ server `src` 经裸包——browser 面物理不可 import 核裸包，
 *    见 `thincoder-desktop/AGENTS.md` Renderer static closure 条）。
 *
 * 本测试锁「多源不漂移」：加档时改核 + 改镜像两处，忘了任一边 ⇒ 这里红。
 *
 * **为什么不 import 消费方路由档**（评审轮次 1 🔵#8）：server `src/agent/member-routes.mjs` 的传递依赖
 * 含 gateway/sandbox 全族，把它拉进一条值域单测会让 parity 锁在任一无关模块破损时变成模块解析红——
 * 那不是值域漂移，是噪声。改为两段式：① 源码路径断言（该档确实从镜像 import 值域，本地零硬编码）
 * ② 镜像逐字锁（与权威源相等）。两段合起来覆盖「消费链取的是镜像、镜像等于核」两件事，
 * 且任一断言失败都能直接指认根因。
 */
import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { test } from "node:test"
import assert from "node:assert/strict"

import { WORK_MODES as CORE_WORK_MODES } from "../../thincoder-core/config-migrate.mjs"
import { WORK_MODES as RENDER_WORK_MODES } from "../../thincoder-render-core/work-mode.mjs"

const REPO = resolve(import.meta.dirname, "../..")

test("工作模式值域双源逐字相等（核 = browser 面镜像；漂移即红）", () => {
  assert.deepEqual([...RENDER_WORK_MODES], [...CORE_WORK_MODES])
})

test("tangping 档与 naked 档在两份单源都在场（#263 第四档 ∥ #264 第五档回归锁）", () => {
  assert.ok(CORE_WORK_MODES.includes("tangping"))
  assert.ok(RENDER_WORK_MODES.includes("tangping"))
  assert.ok(CORE_WORK_MODES.includes("naked"))
  assert.ok(RENDER_WORK_MODES.includes("naked"))
})

/** browser 面消费方的值域取件路径表（档 → 期望的 import 单源字面）。 */
const CONSUMER_IMPORT_SOURCES = [
  ["thincoder-desktop/renderer/events-flags.mjs", '"/rc/work-mode.mjs"'],
  ["thincoder-desktop/renderer/views/settings-agent.mjs", '"/rc/work-mode.mjs"'],
  ["thincoder-server/public/views-me-chat-composer.mjs", '"/rc/work-mode.mjs"'],
  ["thincoder-vscode/webview/settings-agent.js", '"../node_modules/@thincoder/render-core/work-mode.mjs"'],
  ["thincoder-server/src/agent/member-routes.mjs", '"@thincoder/render-core/work-mode.mjs"'],
  ["thincoder-render-core/composer/controls.mjs", '"../work-mode.mjs"'],
]

test("browser 面六处消费方一律 import 镜像单源（本地零硬编码数组）", () => {
  for (const [rel, source] of CONSUMER_IMPORT_SOURCES) {
    const src = readFileSync(join(REPO, rel), "utf8")
    assert.ok(
      src.includes(`from ${source}`),
      `${rel} 未从镜像单源取值域（期望 import 自 ${source}）——该档可能又硬编码了档位数组`,
    )
    // 反向锁：该档不得再自抄完整档位数组（四档字面同时出现 = 副本形态）。
    assert.ok(
      !/Object\.freeze\(\s*\[\s*"tiny"\s*,\s*"normal"\s*,\s*"engineering"/.test(src),
      `${rel} 仍在本地硬编码档位数组（应改为 import 镜像单源）`,
    )
  }
})

/** Node 面（server src 的会话写径）取值域的路径断言——值域等价链 = 镜像 == 核，已在首条锁死。 */
test("盒内壳保留本地表且已含第四与第五档（离线自足例外·登记在册）", () => {
  const src = readFileSync(join(REPO, "thincoder-server/deploy/sandbox/member-shell/core-run-util.mjs"), "utf8")
  assert.match(src, /Object\.freeze\(\s*\[\s*"tiny"\s*,\s*"normal"\s*,\s*"engineering"\s*,\s*"tangping"\s*,\s*"naked"\s*\]\s*\)/)
})