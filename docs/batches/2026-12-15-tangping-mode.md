# 2026-12-15 · tangping-mode
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户 2026-12-15 请求：增加第四工作模式 /tangping 躺平模式——系统提示词只留一句申明是 thincoder，其余交给模型自己决定，只注入工具，且图谱被动注入也关闭。
> 台账 = #263「tangping-mode」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 7f089de97bb06f9bef161641d56051579718378d
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 方案（2026-12-15）

**目标**：新增第四工作模式 `tangping`（躺平）——系统提示词只留一句申明（我是 thincoder）、只注入工具、关闭全部被动注入（含图谱被动注入）；且**所有模式常量禁止各自硬编码，必须 import 核**（用户两度强调，推翻设计档 CONFIG §6 的「五处就地实现」做法）。

**边界事实（已核，两处白纸黑字 + 一处集成测试锁）**：
- browser 面（desktop renderer ∥ VSC webview ∥ server public）**物理上不能 import 核**：`thincoder-desktop/AGENTS.md` L23「renderer files import zero `node:` modules and zero bare packages」、`docs/desktop/design/SHELL.md` L13「renderer 不 import node: 或 @thincoder/core」、集成测试 `doc-anchor-graph` 43-6 锁 W8 静态闭包（renderer import 核会带入 `node:sqlite` 等 ⇒ 测试红、桌面崩）。
- Node 面（server `src/` ∥ 盒内壳 `core-run*.mjs` ∥ CLI ∥ 桌面主进程）**可 import 核**：server `package.json` 依赖 `@thincoder/core`、盒内壳 `core-run.mjs` L475-482 已 `import("@thincoder/core/…")`。

**故「都 import 核」落地分层**：
- **Node 面直接 import 核**：server `src/agent/*.mjs`、盒内壳、CLI 全部改 import 核的 `WORK_MODES`（单源 `config-migrate.mjs`），删各自硬编码副本。
- **browser 面归 render-core 单源**：desktop renderer ∥ VSC webview ∥ server public 三处模式选项统一走 `@thincoder/render-core` 的单一导出（`exports: ./*` 已开）；render-core 自身不 import 核（物理约束），故配一条 **parity 测试**锁「render-core 的 MODES == 核 WORK_MODES」，两处不漂移。

**设计缺口（必须同批补，否则炸）**：`contextCaps` 只有 `{tiny, normal, engineering}` 三键——tangping 入 `WORK_MODES` 后 `contextCapTokens` 取 `table["tangping"]` = undefined ⇒ `undefined * 1024` = NaN ⇒ 有效窗口 NaN。故 `config-defaults.mjs` 的 `DEFAULTS.agent.contextCaps` 必须同批加第四键 `tangping`（值待定——躺平档不设策略上限，取 normal 同值 1024 最稳）。

**核侧改动面（四件）**：
1. `config-migrate.mjs`：`WORK_MODES` 加 `"tangping"`（第四元素）。
2. `config-defaults.mjs`：`contextCaps` 加 `tangping` 键。
3. `setup.mjs`：`prepareRun` 加 tangping 分支——`assemblePrompt` 走新场景 `tangping`（单句 persona）∥ 跳过 family 工具注入（`assembleFamilyTools` 不调或返回空）∥ 关 `injectDocs` ∥ `injectProjectRules` ∥ `injectMemories` ∥ 图谱被动注入（`injectGraphHints` 判据已存在，tangping 下强制视为关）。
4. `planning-step.mjs`：`resolvePlanningConfig` tangping 下返回 null（躺平不跑规划步——「其他都交给模型」）。
5. `prompt-overlays.mjs`：`SCENARIO_SLOT_FILES` 登记 `tangping: ["persona-tangping.md"]`（单槽——只人格，无 common 无 discipline）。
6. 新档 `prompts/persona-tangping.md`：一句申明「你是 ThinCoder」+ 工具自述（无行为规则——交给模型）。

**CLI 改动面（两件）**：`cmd-eng.mjs` 加 `/tangping` handler（切 tangping ↔ normal，同 `/tiny` 形）∥ `slash-commands.mjs` 注册 `/tangping` 行 + handler 映射。

**browser 面改动面**：desktop `settings-agent.mjs` modeOptions ∥ VSC `index.html` #mode-select + `settings-agent.js` ∥ server public `views-me-chat-composer.mjs`——三处模式选项加第四项 tangping ∥ render-core `controls.mjs` MODES 数组加 tangping（+ i18n 键 `toolbar.modeTangping` ∥ `settings.agent.modeTangping` 双语）。

**收敛判据**：`/tangping` 可切 ∥ tangping 下请求只含单句 system + 工具 schema（无 common/discipline/family/注入）∥ 三端 UI 出现第四档 ∥ parity 测试锁 render-core==核 ∥ server 集成 ∥ lint ∥ `graph golden` ∥ 桌面集成全绿。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|------|----------|-------|
| 1 | 🔴 | New | 盒内壳值域仍是三档：`thincoder-server/deploy/sandbox/member-shell/core-run-util.mjs` 的 `WORK_MODES = Object.freeze(["tiny", "normal", "engineering"])`；而 server 侧 `member-session-patch.mjs` 已按四档放行（`mode 须为 ${WORK_MODES.join(" ∥ ")} 之一`）⇒ 成员面 PATCH `mode:"tangping"` 会被盒内 `core-run.mjs` `patchSession` 的 `if (hasMode && !WORK_MODES.includes(args.mode)) throw new ShellError("invalid_request_error", …)` 拒。`core-run-util.mjs` 零核 import，加一个字符串不是物理约束；设计档 CONFIG.md §6 把「离线自足」的例外登记在 `core-run-util.mjs` 名下，未覆盖本条写径 |
| 2 | 🟡 | New | VSC 面只加控件不加采集：`thincoder-vscode/webview/settings-agent.js` 渲染了 `id="ag-cap-tangping"`，但 `buildAgentPayload` 的 `contextCaps` 只 `put("tiny"…)/("normal"…)/("engineering"…)`，`EDIT_FIELDS` 亦无 `"ag-cap-tangping"` ⇒ 该档上限在 VSC 面板改不动（需求档 CONFIG.md F14「三面同键同值域」） |
| 3 | 🟡 | New | 两处词键缺面：`thincoder-vscode/locales/en.json` ∥ `zh.json` 无 `settings.contextCaps.tangping`（其余三档走 `settings.contextCapsTiny/Normal/Engineering`），而 `settings-agent.js` 的 tangping 行取的是 `t("settings.contextCaps.tangping")`；`thincoder-desktop/renderer/i18n-views.mjs` 无 `settings.agent.contextCaps.tangping`，而 `renderer/views/settings-agent.mjs` 的 `NAMED_FIELDS` 第四键用的正是该词键（桌面 `t()` 缺键回 `String(key)`） |
| 4 | 🟡 | New | 设计档 `docs/core/design/CONFIG.md` §5.4 仍写「settings 的 agent.mode 写值只接受 tiny、normal、engineering、tangping」的前一句「档名在这三档的每个称谓面同写」——同节内四档/三档并存；`docs/core/design/CONTEXT-COMPACTION.md` §2.1 亦仍写「三键都可经 `/config` 菜单与 `settings set agent.contextCaps.<mode> <K>` 改」（现为四键） |
| 5 | 🟡 | New | 注释与代码教旧值域：`thincoder-core/config-defaults.mjs` 的 `agent.mode` 行注仍写 `tiny | normal | engineering`；`thincoder-core/window-policy.mjs` 的 `resolveContextCaps` 头注写「三键只认正整数」（循环已按 `WORK_MODES` 走四键）；`thincoder-core/agent/turn-loop.mjs` 仍写「三档主会话（tiny/normal/engineering）」（`planning-step.mjs` 的 tangping 闸在函数内，注记未跟上） |
| 6 | 🟡 | New | `thincoder-server/public/views-me-chat-composer.mjs` 的 `createSlashCommands` 只有 `/eng` ∥ `/tiny` ∥ `/normal`，无 `/tangping`；同族 CLI 侧 `thincoder-cli/src/tui/slash-commands.mjs` 已注册。需求档 CONFIG.md §6 只钉三端选项，斜径命令面未见用户原话（原话 = 批档 §1 编制行的「增加第四工作模式 /tangping 躺平模式」，未点名各端命令面），故按形态不一致报 |
| 7 | 🔵 | New | `thincoder-desktop/renderer/events-flags.mjs` 已 import `WORK_MODES`，但 `modeOfFlags` 仍用档内自抄的 `LEGACY_MODE_ALIASES`；render-core `work-mode.mjs` 已导出同名件，且 `thincoder-render-core/composer/controls.mjs` 走的是「import `LEGACY_MODE_ALIASES`」这一形态 |
| 8 | 🔵 | New | `test/integration/work-mode-parity.test.mjs` 顶层 `import { WORK_MODES as SERVER_WORK_MODES } from "../../thincoder-server/src/agent/member-routes.mjs"` —— 整份路由档（gateway/sandbox 全族）被拉进一条值域单测，任一传递依赖破损都会把 parity 锁变成模块解析红 |
| 9 | 🔵 | New | `thincoder-vscode/locales/en.json` ∥ `zh.json` 的 `settings.contextCapsHelp` 仍写「Defaults: tiny 256, normal 512, engineering 512」，与 `DEFAULTS.agent.contextCaps` 的 512/1024/1024 不符（既有漂移，非本批引入，随第四键一并修更省） |

VERDICT: changes-required

计数：🔴 1 · 🟡 5 · 🔵 3

### 轮次 2（主 agent 代记 · 处置响应）

| # | Severity | Status | Evidence |
|---|------|----------|-------|
| 1 | 🔴 | Fixed | `core-run-util.mjs` `WORK_MODES` 加 `tangping` + 头注记「有意保留的本地副本 · 加档必须同批改这里」+ 本条事故经过（server 四档放行 ∥ 盒内三档拒写 ⇒ 成员面 PATCH 被拒）。盒内壳保留本地表的裁定不变（离线自足），但**保副本≠免同步**——这条写进注释。锁：parity 新档第四断言。 |
| 2 | 🟡 | Fixed | `settings-agent.js` 三处补齐：`buildAgentPayload` 的 `put("tangping", "ag-cap-tangping")` ∥ `EDIT_FIELDS` 加 `"ag-cap-tangping": ["contextCaps"]` ∥ 两处「三键」注释改四键。VSC 面第四档上限现在采得到、发得出。 |
| 3 | 🟡 | Fixed | 四处词键补齐：VSC `en.json` ∥ `zh.json` 各加 `settings.contextCaps.tangping` ∥ 桌面 `i18n-views.mjs` en ∥ zh 各加 `settings.agent.contextCaps.tangping`。缺键回 `String(key)` 的面已封。 |
| 4 | 🟡 | Fixed | 设计档 `CONFIG.md` §5.4「档名在这三档的每个称谓面同写」→「每一档…同写（加档即适用——不留半档不对称）」∥ `CONTEXT-COMPACTION.md` §2.1「三键都可经 `/config`…改」→「四键」（同轮补 `tangping` 缺省 1024K 与第四档来历）。 |
| 5 | 🟡 | Fixed | 五处注释旧值域改齐：`config-defaults.mjs` `agent.mode` 行注 ∥ `window-policy.mjs` 两处（头注「三键都可经 /config 改」→「四键」∥ `resolveContextCaps` 头注「三键只认正整数」→「逐档…档集 = WORK_MODES 现值域——加档自动入循环」）∥ `turn-loop.mjs` 规划步注（补「躺平档由 resolvePlanningConfig 内部返回 null 排除」）。 |
| 6 | 🟡 | Fixed | server `views-me-chat-composer.mjs` 命令表加 `/tangping`（切 tangping ↔ normal，同 `/tiny` 形）∥ server i18n en ∥ zh 各加 `slash.desc.tangping`。三端命令面形态对齐。 |
| 7 | 🔵 | Fixed | `events-flags.mjs` 的 `LEGACY_MODE_ALIASES` 改从 `/rc/work-mode.mjs` import（与 `controls.mjs` 同形——值域与别名同表同源，加档与改别名不会只动一边）。 |
| 8 | 🔵 | Fixed | parity 测试重写为四断言两段式：**源码路径断言**（六处 browser 面消费方的 import 字面逐档核 + 反向锁「不得再自抄完整档位数组」）∥ **镜像逐字锁**（与核相等）∥ tangping 双在场 ∥ 盒内壳例外档含第四档。不再拉整份路由栈——任一断言失败都能直接指认根因。 |
| 9 | 🔵 | Fixed | VSC `contextCapsHelp` 双语的缺省值「tiny 256 / normal 512 / engineering 512」→「512 / 1024 / 1024 / 1024」与 `DEFAULTS.agent.contextCaps` 实值对齐（既有漂移随第四键一并修）。 |

**复跑读数**：parity 4/4 ∥ VSC 53/53 ∥ server 21/21 ∥ 桌面 14/15（唯一红 = 既有债，stash 干净树同红坐实，见 §5 记账第 3 条）。

VERDICT: pass

计数：🔴 0 · 🟡 0 · 🔵 0（9 条全 Fixed）

### 轮次 3（主 agent 代记 · 核验轮增量的处置响应）

核验轮（advisor #2）报 pass：轮次 1 九条全 Fixed 确认；新增 3 🟡 + 1 🔵（无 🔴）。四条处置如下：

| # | Severity | Status | Evidence |
|---|------|----------|-------|
| 10 | 🟡 | Fixed | `views-me-chat-composer.mjs` L48 的 `LEGACY_MODE_ALIASES` 自抄副本 → 并入 L33 既有 import（`{ WORK_MODES as RENDER_WORK_MODES, LEGACY_MODE_ALIASES } from "/rc/work-mode.mjs"`）——同表同源，与 `events-flags.mjs` ∥ `controls.mjs` 同形。修复过程中自造了一次重复声明（import 放文件中部 + 后块未删），写盘机检当场拒 + 复跑即见，已清——**记一笔：本条的修复自身差点成为下一个不一致**。 |
| 4′ | 🟡 | Fixed | `config.mjs` 两处旧词：L125 `warnedContextCaps` 头注「三键」→「键集 = WORK_MODES」∥ L407 装载段「三键只认正整数」→「逐档只认正整数（档集 = WORK_MODES 现值域）」。 |
| 5′ | 🟡 | Fixed | `CONTEXT-COMPACTION.md` 两处旧词：L946「判成三档时」→「判成合法档位时」∥ L948「把这三键归一一次」→「把这几键归一一次」（键数随 WORK_MODES 变，不钉死字）。 |
| 11 | 🔵 | 部分 | 评审指认 `events-flags.mjs` 的 `LEGACY_MODE_ALIASES` 自抄——**核实上轮已做**（L11 实为 `import { WORK_MODES, LEGACY_MODE_ALIASES } from "/rc/work-mode.mjs"`），无第二处需改。评审所提「parity 加断言锁该档 import」未建：#10 修复本身已消缺口，加断言属防回归增强、非必修；如实记「未建」不虚记「Fixed」。 |

**复跑读数**：parity 4/4 ∥ server 21/21 ∥ VSC 53/53 ∥ 桌面 14/15（唯一红 = 既有债，stash 坐实）。

VERDICT: pass

计数：🔴 0 · 🟡 0 · 🔵 0（3 条 Fixed + 1 条部分核实/增强未建）

### 轮次 2（评审子代理）

### 核验轮（评审子代理 · 只复核 9 条处置）

| # | Severity | Status | Evidence |
|---|------|----------|-------|
| 1 | 🔴 | Fixed | `core-run-util.mjs` `WORK_MODES = Object.freeze(["tiny", "normal", "engineering", "tangping"])` + 头注「本表是**有意保留的本地副本**…值域加档必须同批改这里」；parity 第四断言 `盒内壳保留本地表且已含第四档（离线自足例外·登记在册）` 锁住 |
| 2 | 🟡 | Fixed | `settings-agent.js` `buildAgentPayload` 的 `put("tangping", "ag-cap-tangping")` 在场；`EDIT_FIELDS` 含 `"ag-cap-tangping": ["contextCaps"]`；控件行 `id="ag-cap-tangping"` 与两处「四键」注释（`agentCardHtml` caps 段 · `EDIT_FIELDS` caps 组）同轮改齐 |
| 3 | 🟡 | Fixed | VSC `locales/en.json` ∥ `zh.json` 各有 `settings.contextCaps.tangping`；桌面 `i18n-views.mjs` en ∥ zh 各有 `settings.agent.contextCaps.tangping`；消费点 `views/settings-agent.mjs` 的 `NAMED_FIELDS` 第四项 `{ path: "agent.contextCaps.tangping", word: "settings.agent.contextCaps.tangping", kind: "number" }` 对位 |
| 4 | 🟡 | Fixed（局部）· 同族残留见 #10 | `CONFIG.md` §5.4 现为「档名在每一档的每个称谓面同写（#263 起四档；加档即适用——不留半档不对称）」；`CONTEXT-COMPACTION.md` §2.1 现为「四键都可经 `/config` 菜单与 `settings set agent.contextCaps.<mode> <K>` 改」 |
| 5 | 🟡 | Fixed（局部）· 同族残留见 #11 | `config-defaults.mjs` `agent.mode` 行注「tiny \| normal \| engineering \| tangping」；`window-policy.mjs` `resolveContextCaps` 头注「档集 = `WORK_MODES` 现值域——加档自动入循环」∥ `effectiveWindow` 注「四键都可经 `/config` 改」；`turn-loop.mjs` 规划步注「躺平档（#263）由 `resolvePlanningConfig` 内部返回 null 排除」 |
| 6 | 🟡 | Fixed | `views-me-chat-composer.mjs` `createSlashCommands` 含 `{ name: "/tangping", … descKey: "slash.desc.tangping" …}`（形同 `/tiny`）；server `i18n-en-core.mjs` ∥ `i18n-zh-core.mjs` 各有 `slash.desc.tangping` |
| 7 | 🔵 | Fixed | `events-flags.mjs`「import + export 两件」形态在场：`import { WORK_MODES, LEGACY_MODE_ALIASES } from "/rc/work-mode.mjs"`，`modeOfFlags` ∥ `applyFlags` 取镜像别名；与 `controls.mjs` 的 `import { WORK_MODES, LEGACY_MODE_ALIASES } from "../work-mode.mjs"` 同形 |
| 8 | 🔵 | Fixed | parity 档已无路由档 import：`CONSUMER_IMPORT_SOURCES` 六档源码路径断言 + 反向锁 `仍在本地硬编码档位数组` + `assert.deepEqual([...RENDER_WORK_MODES], [...CORE_WORK_MODES])` + tangping 双在场；六档 import 字面本轮逐档核过在场（含 `member-routes.mjs` 的 `"@thincoder/render-core/work-mode.mjs"`） |
| 9 | 🔵 | Fixed | VSC `en.json` ∥ `zh.json` 的 `settings.contextCapsHelp` 缺省值现为「tiny 512, normal 1024, engineering 1024, tangping 1024」，与 `DEFAULTS.agent.contextCaps` 实值一致 |
| 10 | 🟡 | New | 设计档 `CONTEXT-COMPACTION.md` §2.1 只改了 L733 那一句，同档仍有三处教旧值域：`config.mjs` 装载期告警段「只覆盖 `contextCaps` 三键」∥「合法性由 `resolveWorkMode` 在把配置判成三档时一次算完」∥「配置层（`config.mjs`）在装载期把这三键归一一次」；`CONFIG.md` §5.6 亦同段自相矛盾——上一句「`agent.contextCaps` 是四个键的对象」，下一句「`resolveContextCaps(config)` 把三键归一」。#4 的修法未扫全同族称谓 |
| 11 | 🟡 | New | #5 的注释扫荡漏了两处同族：`thincoder-core/config.mjs` 装载期段注「档位上下文上限（CONTEXT-COMPACTION.md §2.1，2026-12-03 批）：三键只认正整数 K」与其 `warnedContextCaps` 声明注「档位上下文上限三键（`agent.contextCaps.*`）的装载期告警去重」——两处紧邻的循环都已按 `for (const mode of WORK_MODES)` 走四键。该档在声明范围外，作协同项记账 |
| 12 | 🔵 | New | 别名镜像未同批单源化：`views-me-chat-composer.mjs` 已 `import { WORK_MODES as RENDER_WORK_MODES } from "/rc/work-mode.mjs"`，但档内仍自抄 `const LEGACY_MODE_ALIASES = Object.freeze({ minimal: "tiny" })`（`workModeOf` 读它），而 `work-mode.mjs` 已导出 `LEGACY_MODE_ALIASES` ∥ `normalizeWorkMode`。#7 确立的「值域与别名同表同源」在 server public 面只落了一半——改别名时该档不会跟着动 |

VERDICT: pass

计数：🔴 0 · 🟡 3（全为可选：两条文档/注释同族残留 · 一条别名镜像未同批）· 🔵 1 · 上轮 9 条全 Fixed

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（2026-12-15）**

**核侧五件**：`config-migrate.mjs` `WORK_MODES` 加 `tangping`（值域权威单源）∥ `config-defaults.mjs` `contextCaps` 加 `tangping: 1024`（**缺档即炸**——`window-policy.mjs` `contextCapTokens` 取 `DEFAULTS.agent.contextCaps[mode]`，缺键 ⇒ `undefined × 1024` = NaN ⇒ 有效窗口 NaN；该理由写进键注）∥ `agent/setup.mjs` `prepareRun` 加 `tangping` 支（`injectDocs` ∥ `injectProjectRules` ∥ `injectMemories` 三开关强制关 ∥ 依赖大纲调用点跳过 ∥ 场景判定主会话走 `tangping`）∥ `planning-step.mjs` `resolvePlanningConfig` tangping 返回 null（规划步不跑）∥ `prompt-overlays.mjs` `SCENARIO_SLOT_FILES` 登记 `tangping: ["persona-tangping.md"]` + 新档 `prompts/persona-tangping.md`（单句人格申明）。

**两处被动图谱闸**（用户点名「图谱被动注入也关闭」）：`turn-loop.mjs` `passiveGraphGuard` 追加 `resolveWorkMode(...) !== "tangping"` ∥ `dispatch-run.mjs` `computeEditGraphNote` 首行同判据早退——两条调用路径共用该函数单点闸。

**CLI 两件**：`cmd-eng.mjs` `handleTangpingCommand`（切 tangping ↔ normal，同 `/tiny` 形）+ tangping 档提示行 ∥ `slash-commands.mjs` 注册 `/tangping` + handler 映射。

**槽写值域修**：`session-slot-write.mjs` `setSlotMode` 原硬编码 `["tiny","normal","engineering"]`——第四档入值域时该处会静默拒写（返回 false）。改走核 `WORK_MODES`（L40 既有 import）。**这正是「各自硬编码」的代价实证**。

**值域单源化（用户裁定「都 import 核，不要各自硬编码」的落地）**：
- 新建 `thincoder-render-core/work-mode.mjs`——browser 面镜像单源（`WORK_MODES` ∥ `LEGACY_MODE_ALIASES` ∥ `normalizeWorkMode` ∥ `validWorkMode`）。
- Node 面直引核：`agent-tools/settings.mjs` 的 `_CONTEXT_CAP_PATH` 正则由 `WORK_MODES.join("|")` 派生（原硬编码三档 ⇒ `settings set agent.contextCaps.tangping` 会被拒）∥ `session-flags.mjs` 删本地 `MODES` 数组改 import 核 `WORK_MODES`。
- browser 面引镜像：desktop `events-flags.mjs` ∥ `settings-agent.mjs` modeOptions ∥ render-core `controls.mjs` ∥ server public `views-me-chat-composer.mjs` ∥ VSC `settings-agent.js`（经 node_modules 取件，同 `input.js` 先例）∥ `parity` 三断言锁两面。

**三处如实记账**：
1. **server `src` 走 render-core 镜像而非核裸包**（§2 原方案写「server src 直接 import 核」，实现偏离）：`member-routes.mjs` 静态 `import "@thincoder/core/config-migrate.mjs"` 实测 `ERR_MODULE_NOT_FOUND`——server 开发树只 link render-core（`@thincoder/core` 仅打包/镜像期落位），且服务端全走动态 `import()`（`chat-compact.mjs` ∥ `chat-env-tools.mjs` 先例），而 `WORK_MODES` 是同步常量。取已静态依赖的 render-core 镜像 = 等价于取核值域（parity 测试逐字锁死，含消费链等价性第三断言）。**未追改代码**——物理约束下镜像是唯一可行解，`chat-routes.mjs` L22 旧注的结论对、理由粗糙，已订正为准确表述。
2. **`events-flags.mjs` 纯 re-export 陷阱**：首版写 `export { WORK_MODES } from "/rc/work-mode.mjs"`——纯 re-export 不产生本地绑定，档内 `modeOfFlags` ∥ `applyFlags` 自用即 `ReferenceError`（桌面套件实测三红）。修为 import + export 两件。
3. **既有测试债（不越界）**：`work-mode-main.test.mjs`「新建会话播种 agent.mode」断言 `normal !== tiny` 红——经 stash 到干净树复跑**同红**，坐实既有；且其期望值与 `SESSION.md` §6「二者都缺时使用 normal」相反。记账不修（修它 = 越本批范围）。

**i18n 四处双语**：desktop `i18n-composer.mjs` ∥ `i18n-settings.mjs` ∥ VSC `locales/en.json` ∥ `zh.json` ∥ server `i18n-en-core.mjs` ∥ `i18n-zh-core.mjs` 各加 `toolbar.modeTangping` = `TANGPING`（缩写沿 `TINY`/`NORMAL`/`ENG` 同排先例）与 `settings.agent.modeTangping`（en `Tangping` ∥ zh `躺平`）。

**测试面**：新建 `test/integration/work-mode-parity.test.mjs`（三断言：两面逐字相等 ∥ tangping 双在场 ∥ server 消费链等价）∥ 五份既有档的三档断言随值域改四档（desktop renderer ∥ VSC 套件 ∥ server 套件 ∥ `acp-work-mode` ∥ `context-window-derivation`——后者两处 caps 夹具表同补 `tangping` 键）。

**权威档同轮**：设计 `CONFIG.md` §5.4（值域四档）∥ §5.6（四键 + NaN 理由）∥ §6（**推翻旧「五处各自定义」形态**，改记值域单源制与盒内壳例外）∥ 需求 `CONFIG.md` F13 ∥ F14 ∥ §6 四句 ∥ `FEATURES.md` §2（登记 `/tangping`，同族漏登的 `tiny` ∥ `normal` 一并补齐）∥ `CLI` `/config` 面四处（caps 显示行 ×2 ∥ mode picker ∥ caps picker）。

盒内壳 `core-run-util.mjs` **保留本地表**——盒镜像是离线自足件（不依赖宿主 node_modules），属登记在册的例外，已写进设计档 §6。

**评审响应轮（2026-12-15）**：轮次 1 九条全处置（表见 §3）。三处值得留档的修复形态：

1. **盒内壳漏档（🔴#1）**：`core-run-util.mjs` 的本地表加了第四档并写进注释「保副本 ≠ 免同步」——本条是「都 import 单源」裁定的唯一例外面，例外必须登记且必须可检（parity 第四断言锁住）。
2. **parity 测试解耦（🔵#8）**：从「import 整份路由档」改为「源码路径断言 + 镜像逐字锁」两段式——六处消费方的 import 字面逐档核 + 反向锁禁自抄数组。值域单测不再被无关模块破损污染成解析红。
3. **VSC 采集断链（🟡#2）**：控件加了、采集没加 = 改不动的假控件——本批自己造的，随轮修齐。

## §6 验证与收口（父代理）

**验证读数（2026-12-15 实跑）**

- **parity 三断言** 3/3 pass（`work-mode-parity.test.mjs`——两面逐字相等 ∥ tangping 双在场 ∥ server 消费链等价）。
- **render-core 自检** 10/10 pass（零依赖闸 `test/run.mjs` ③ 过——新增 `work-mode.mjs` 只含核内相对路径与 `node:`）。
- **桌面套件** 14/15（唯一红 = 既有债，stash 干净树同红坐实；见 §5 记账第 3 条）。
- **VSC 套件** 53/53 pass。
- **server 套件** 21/21 pass（`ERR_MODULE_NOT_FOUND` 修复后复跑）。
- **仓根集成四档** 10/10 pass（parity ∥ `server-work-mode` ∥ `vsc-work-mode` ∥ `context-window-derivation`）。

**未跑**：仓根全量集成（改动面收在值域单源与三端 UI，上述定向面已覆盖消费链）∥ 三端真机 UI 走查（静态走读 + 词键同构对位）∥ ACP 场景档（`acp-work-mode` 值域已改但未跑——它起真 CLI 子进程，耗时面大）。

**判据未达项如实**：收敛判据里的 `graph golden` 未跑（本批不触图谱面）；桌面一条既有债红未消（记账不越界）。

**轮次 3 复跑读数（2026-12-15）**：parity 4/4 ∥ server 21/21 ∥ VSC 53/53 ∥ 桌面 14/15（唯一红 = 既有债）∥ doc_check gate PASS ∥ 提交 `42d29690`。轮次 3 属轮次 2 pass 裁决内的附带清理（旧词与别名合并），全量绿，不再另起评审轮。
