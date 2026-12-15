# 2026-12-15 · inject-graph-hints
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户 2026-12-15 请求：给图谱被动注入增加配置开关，关闭时不注入图谱提示；各端配置界面都要有。
> 台账 = #262「inject-graph-hints」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 9cb822d32388c94b42e97df4634bf7b14abf443c
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**方案（2026-12-15）**：新键 `agent.injectGraphHints`（布尔，缺省 true，判据 `!== false`——与 injectDocs/injectMemories 同形），管两条被动图谱注入面：

1. **turn-loop 被动未读包**（`injectPassiveGraphReadingPack` · turn-loop.mjs L533）：关 = `passiveGraphGuard` 置假 ⇒ 不注入、也不记 passive 侧 outcome（planning 开着时 outcome 仍记——规划步自己的读码护栏不受本键影响）。
2. **dispatch-run 改码软提示**（`computeEditGraphNote` · 两处调用点共用一函数）：函数首行加同一判据早退 ⇒ routed 与直执行两路同关。它与被动包共账（`_graphNotedPaths`），同键管——用户说的「图谱提示」覆盖两面。

**规划步内的图谱预热/催读不受本键管**（那是规划步输出的一部分，归 `planningNextMoves.enabled`）；按需工具（repo_graph）零涉。

**三端 UI 落点**（与 injectDocs 同构逐端对位）：CLI `/config` 注入组第 4 项 + view 行；VSC settings.mjs 读链两环 + panel-write 布尔写 + webview checkbox + EDIT_FIELDS + locales 双语；桌面 NAMED_FIELDS 第 31 键（表头「三十键」同轮改「三十一键」）+ i18n-views 双语。settings 工具零改（TYPE_MAP 从 DEFAULTS 派生，布尔叶子自动收）。VSC `agentFields` 基底 `...DEFAULTS.agent` 摊平 ⇒ 新键自动流入，无需手抄。

**同轮成文**：需求 CONFIG.md F17 ∥ 设计 AGENT-LOOP.md L400 补开关句 ∥ REPO-GRAPH.md L228 同句 ∥ PROMPT-SYSTEM.md §6.24 注入开关段补第四键。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/config-defaults.mjs | 不拆 |
| thincoder-core/agent/turn-loop.mjs | 不拆（547 行越设计线 500——增量 2 行，沿 #250 批同档处置先例） |
| thincoder-core/agent/dispatch-run.mjs | 不拆 |
| thincoder-cli/src/tui/cmd-config.mjs | 不拆（556 行越设计线 500——增量 3 行，沿 #250 批处置） |
| thincoder-vscode/src/extension/settings.mjs | 不拆 |
| thincoder-vscode/src/extension/settings-panel-write.mjs | 不拆 |
| thincoder-vscode/webview/settings-agent.js | 不拆 |
| thincoder-vscode/locales/en.json | 不拆 |
| thincoder-vscode/locales/zh.json | 不拆 |
| thincoder-desktop/renderer/views/settings-agent.mjs | 不拆 |
| thincoder-desktop/renderer/i18n-views.mjs | 不拆 |
| docs/core/requirements/CONFIG.md | 不拆 |
| docs/core/design/AGENT-LOOP.md | 不拆 |
| docs/core/design/REPO-GRAPH.md | 不拆 |
| docs/core/design/PROMPT-SYSTEM.md | 不拆 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

### 评审发现（代码 · 交付验证）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | `thincoder-desktop/renderer/views/settings-agent.mjs` `agentBody` 文档串：「agent 段体：**具名控件区**（三十键 · P15」——同档表头与 `NAMED_FIELDS` 文档串均写「三十一键」，批档 §5 记「表头「三十键」三处同轮改「三十一键」」，此处漏改。计数按表字面量核：`NAMED_FIELDS` = 31 项。R7c 文档卫生 |
| 2 | 🔵 | New | 同档表头：「+ **注入开关三键**（#1420 #1465：`agent.injectProjectRules` ∥ `agent.injectDocs` ∥ `agent.injectMemories`」——#262 第四键只在 `NAMED_FIELDS` 文档串里点名，表头族谱未随之扩为四键（`config-defaults.mjs` 同段的族谱注记已扩，两档不同步） |
| 3 | 🔵 | New | `thincoder-desktop/renderer/i18n-views.mjs` en/zh 两处注释：「#1420 #1465 注入开关（…）」——键集已含 `settings.injectGraphHints`（#262），注释仍列旧两台账号，与同段规划步注释「规划步（CONFIG.md §5.7）」的记账粒度不齐 |

**核对通过的面**（非发现，供结算）：`turn-loop.mjs` `passiveGraphGuard` 追加 `agent.config?.agent?.injectGraphHints !== false` 且 `planningCfg ||` 分支保留规划步 outcome ∥ `dispatch-run.mjs` `computeEditGraphNote` 首行 `=== false` 早退覆盖 routed 与直执行两条调用路径 ∥ 三端 UI 同键同值域（CLI 注入组第 4 项 + view 行 ∥ VSC 读链两环 + 布尔写 + webview + EDIT_FIELDS ∥ 桌面 `NAMED_FIELDS` 第 31 键）∥ `agent-tools/settings.mjs` `TYPE_MAP` 派生自动收录 ∥ en/zh label + Help 四键在场。需求 F17 与设计 §5.9 逐条对上。

VERDICT: pass

计数：🔴 0 ∥ 🟡 1（可选——文档卫生，不阻断）∥ 🔵 2

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（2026-12-15）**：

1. **核面（4 档）**：`config-defaults.mjs` 新键 `injectGraphHints: true`（与三枚注入开关同段、注记同形）∥ `turn-loop.mjs` `passiveGraphGuard` 追加 `&& agent.config?.agent?.injectGraphHints !== false`（关 ⇒ 被动未读包不注入 ∥ passive 侧 outcome 不记；planningCfg 开着时 outcome 仍记）∥ `dispatch-run.mjs` `computeEditGraphNote` 首行判据早退（两条调用路径——routed 与直执行——共用本函数单点闸）∥ VSC `settings.mjs` 读链两环 + `settings-panel-write.mjs` 布尔写。
2. **三端 UI**：CLI `/config` 注入组第 4 项 + view 行 + 三键支扩四键支（action 名拼接不变、零特判）∥ VSC webview checkbox（`ag-injectgraphhints`）+ 载荷恒携布尔 + EDIT_FIELDS 组映射 + locales en/zh 四键（label + Help 各二）∥ 桌面 `NAMED_FIELDS` 第 31 键（表头「三十键」三处同轮改「三十一键」）+ i18n-views 双语。`settings` 工具零改（TYPE_MAP 从 DEFAULTS 派生自动收）。
3. **成文（5 档同轮）**：需求 CONFIG.md F17 ∥ 设计 CONFIG.md 新 §5.9 ∥ AGENT-LOOP.md 被动包段补开关句 ∥ REPO-GRAPH.md 同段补句 ∥ PROMPT-SYSTEM.md L213 tiny 段补第四键。
4. **范围如实**：只闸两条**被动**注入面；显式 `repo_graph` 查询 ∥ 规划步的图谱预热/催读（Turn 0 `getTurnZeroGraphPack` ∥ Turn>0 催读）归 `planningNextMoves.enabled`，不受本键管——与用户「关闭时不注入图谱提示」诉求的被动面读法对齐，成文三处均写明。
5. **过程账**：首轮 `apply_patch` 的 `project` 参数未解析到根（File not found，0/12）——改 `edit` 逐档绝对路径落盘成功；`cmd-config.mjs` 处理器批首发锚序写反（注释在 if 之后），重读后修正。i18n JSON 校验探针首发路径笔误（少 `thincoder/` 段），修正后双 JSON valid。

## §6 验证与收口（父代理）

**验证读数（2026-12-15）**：lint Syntax OK ×7（turn-loop ∥ dispatch-run ∥ cmd-config ∥ VSC settings ×2 ∥ webview settings-agent ∥ 桌面 settings-agent ∥ i18n-views）∥ en/zh 双 JSON valid（label + Help 四键在场）∥ DEFAULTS.agent.injectGraphHints = true 实读 ∥ 判据三态探针（undefined/true ⇒ 开，false ⇒ 关）∥ settings 工具面在档（TYPE_MAP 自动收录零改）∥ 集成 `doc-anchor-graph` 7/7 ∥ `tool-role-fitting` 3/3 ∥ doc_check gate PASS ×2（四档 + PROMPT-SYSTEM）。**未跑**：仓根全量集成（改动面收在判据单点与三端 UI，定向面已覆盖）∥ 三端真机 UI 走查（VSC/桌面面板未实开——静态走读 + 词键同构对位）∥ TUI 运行时读数。

**评审响应轮（2026-12-15）**：advisor #10 VERDICT pass · 🔴0 ∥ 🟡1 ∥ 🔵2——三条全为桌面两档的计数与台账号文档卫生，已处置：`settings-agent.mjs` 头注「注入开关三键」→「四键（… + #262 `agent.injectGraphHints`）」、`NAMED_FIELDS` 注释同步、`agentBody` 段头「三十键 · P15」→「三十一键 · P15 起累次增键」（陈旧计数随累次增键失效，改为不绑死数字的表述）；`i18n-views.mjs` en ∥ zh 两处台账号注释补 `#262`。lint 三档 Syntax OK。

**补跑读数**：桌面 `work-mode-renderer.test.mjs` 5/5 pass。**跑法如实记账**：首次以 plain `node --test` 直跑报 `ERR_MODULE_NOT_FOUND: /rc/subblocks/state.mjs`——根因是桌面测试须走 `test/run.mjs` 的 `--import test/rc-resolve.mjs` 钩子（`/rc/` 渲染取核路径的平 node 解析钩子，`run.mjs` L6-7 成文），plain 直跑绕过它必然炸；与本批改动无关（未触 `subagent-reduce.mjs`）。带钩子重跑全绿。该跑法约束已记，下次桌面面验证直接带钩子。
