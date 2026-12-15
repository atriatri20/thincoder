/**
 * work-mode.mjs — 工作模式值域的 **browser 面单源**（台账 #263）。
 *
 * 为什么住在 render-core 而不是直接 import 核：render-core 是零依赖包，其自检闸
 * （`test/run.mjs` ③）禁止任何裸包 import（`!spec.startsWith(".") && !spec.startsWith("node:")`
 * ⇒ fail）；桌面 renderer 受 `AGENTS.md` Renderer static closure「零裸包」约束；VSC webview 与
 * server public 走各自宿主路径——三者物理上都到不了核裸包 `@thincoder/core`。render-core 是
 * browser 面唯一可达的共享件，故值域在此落**一份**，三端（桌面 `/rc/` ∥ VSC 相对路径 ∥
 * server public `/rc/`）一律 import 本件，端侧不再各抄数组。
 *
 * 与核单源不漂移由 parity 测试锁死（`test/integration/work-mode-parity.test.mjs`）：核
 * `config-migrate.mjs` 的 `WORK_MODES` 是权威值域（Node 面直接 import 它），本件是其 browser 镜像——
 * 加档改核 + 改本件两处，parity 测试保证不漂。
 */
/** 工作模式值域（五档；权威单源 = 核 `config-migrate.mjs`，本件为 browser 镜像，parity 锁）。 */
export const WORK_MODES = Object.freeze(["tiny", "normal", "engineering", "tangping", "naked"])
/** 旧值读取别名（CONFIG §5.4）：`minimal` 是 `tiny` 的历史写法，只在读取口归一，写面不收旧值。 */
export const LEGACY_MODE_ALIASES = Object.freeze({ minimal: "tiny" })
/** 旧值归一（读取口单源）：只换别名、不判合法——合法性仍由 `WORK_MODES.includes` 判。 */
export const normalizeWorkMode = (mode) =>
  (typeof mode === "string" && Object.hasOwn(LEGACY_MODE_ALIASES, mode) ? LEGACY_MODE_ALIASES[mode] : mode)
/** 合法档位谓词。 */
export const validWorkMode = (value) => WORK_MODES.includes(value)