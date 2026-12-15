/**
 * work-mode-parity.test.mjs — 工作模式值域的双源 parity 锁（台账 #263）。
 *
 * 背景：模式值域有两个物理上分家的单源——Node 面 = 核 `config-migrate.mjs` 的 `WORK_MODES`
 * （CLI ∥ server src ∥ 盒内壳直接 import 核）；browser 面 = `@thincoder/render-core` 的
 * `WORK_MODES`（桌面 renderer 经 `/rc/` ∥ VSC webview ∥ server public 经 `/rc/` 相对路径 import——
 * browser 面物理不可 import 裸包核，见 `thincoder-desktop/AGENTS.md` Renderer static closure 条）。
 * 两端各一份不是偷懒，是包解析物理约束：核带 `node:` 依赖，browser 面喂不进去；
 * render-core 是零依赖包，其自检闸（`test/run.mjs` ③）禁止裸包 import。
 *
 * 本测试锁「两份不漂移」：加档时改核 + 改 render-core 两行，忘了任一边 ⇒ 这里红。
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { WORK_MODES as CORE_WORK_MODES } from "../../thincoder-core/config-migrate.mjs"
import { WORK_MODES as RENDER_WORK_MODES } from "../../thincoder-render-core/work-mode.mjs"
// server `src/agent/member-routes.mjs` 静态 import render-core `work-mode.mjs` 作值域镜像（#263——
// 核裸包在 server 开发树不 link、服务端全走动态 import，同步常量只能取已静态依赖的 render-core）。
// 顶层静态 import 该档（其传递依赖全为 render-core 裸包 + 服务端本地件，均在本解析面内）。
import { WORK_MODES as SERVER_WORK_MODES } from "../../thincoder-server/src/agent/member-routes.mjs"

test("工作模式值域双源逐字相等（核 = render-core 镜像；漂移即红）", () => {
  assert.deepEqual([...RENDER_WORK_MODES], [...CORE_WORK_MODES])
})

test("tangping 档在两份单源都在场（#263 第四档回归锁）", () => {
  assert.ok(CORE_WORK_MODES.includes("tangping"))
  assert.ok(RENDER_WORK_MODES.includes("tangping"))
})

// server src 消费链的等价性锁：镜像若与核漂移，写面校验（chat-routes ∥ member-session-patch）会按错值域放行/拒绝。
test("server src 消费的 render-core 镜像与核值域一致（消费链等价性锁）", () => {
  assert.deepEqual([...SERVER_WORK_MODES], [...CORE_WORK_MODES])
})