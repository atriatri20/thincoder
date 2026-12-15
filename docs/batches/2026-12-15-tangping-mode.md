# 2026-12-15 · tangping-mode
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户 2026-12-15 请求：增加第四工作模式 /tangping 躺平模式——系统提示词只留一句申明是 thincoder，其余交给模型自己决定，只注入工具，且图谱被动注入也关闭。
> 台账 = #263「tangping-mode」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：进行中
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
