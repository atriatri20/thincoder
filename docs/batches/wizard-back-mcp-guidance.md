# 2026-12-14 · 向导逐步回退与 MCP 失败引导
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-14 · 来源 = 2026-12-14 用户裁定：「这两项都修」——菜单 UX 评估两项后续立项。
> 台账 = #252「向导逐步回退与 MCP 失败引导」（TUI · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-14
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 94fdd149aca860ef5a3c79d3e926b6d37cefed0b
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

来源 = 菜单 UX 评估两项后续，用户裁定「这两项都修」。全部落 CLI 端（`thincoder-cli/src/tui/`）。

普查行：库外 = B 类：无外部面。已读需求档 `docs/cli/requirements/TUI.md`（F10 ∥ F19）、`docs/core/requirements/MCP.md`（§3 管理面）；设计档 `docs/cli/design/TUI-COMMANDS.md` §2、`docs/core/design/MCP.md`、`docs/core/design/PROVIDER.md` §7.2；标准层三份已在 #250 批整档读过（CODE-TIER ∥ METHODOLOGY ∥ TERMINOLOGY）。改动面源档整档读入：wizard.mjs ∥ key-handler-modals.mjs ∥ index.mjs ∥ cmd-mcp.mjs ∥ pickers.mjs ∥ model-picker.mjs ∥ mouse.mjs。

### ① 向导 Custom 文本步逐步回退

机制复用团队步已裁定的「↑ 聚焦回退行 + Enter 确认 + ↓ 回输入框」形（2026-10-10 裁定先例，零新键）。`wizard.mjs` 新增 `WIZARD_PREV = { name→provider, baseURL→name, format→baseURL, key→format, embedkey→key }` 与 `wizardBackStep()`：回退时输入框预填该步已存值（`w.fields[prev]`——预设 format 步不预填会让 Enter 空提交静默改写 format 为 openai），错误清、焦点复位；回 provider 菜单则清输入框。`renderWizard` 文本步分支在提示行下追加「← 上一步」回退行（两态行文本自含键提示——不藏键）。`key-handler-modals.mjs` `handleWizardKeys` 文本步分支前插焦点态判定（形态逐字对齐团队步支）。Esc 语义零变（整取消）。`index.mjs` 装配链透传 `wizardBackStep`。

### ② MCP 面三项小修（`cmd-mcp.mjs`）

- **AI 生成失败引导**：现三处失败（非 JSON ∥ 缺 name ∥ chat 异常）各推一行报错即 return，用户无路可走。新增 `aiFallbackFlow(reason)`：报错行 + 三向 picker（Retry AI ∥ HTTP ∥ WebSocket ∥ stdio ∥ Cancel），选择直落 `addWithAI` 重入 ∥ `addWithTransport`。
- **加载占位行 Enter 静默**：`openProviderMenu` 循环与 `pickModelForSlot` 的内层对 `placeholder` ∥ `action:"none"` 行 Enter 现静默重开/弹回。改为各推一行原因（`still loading models…` ∥ `nothing selectable on this row`）后再重开——占位行在拉取落地时本就实时消失，提示只答「刚才那下 Enter 为什么没发生事」。
- **加连失败措辞**：`addAndConnect` catch 的 `(config saved, retry after restart)` 与事实不符——`/mcp connect <name>` 即可重连，不需重启。改为 `(config saved — reconnect later with /mcp connect <name>)`。

### 验证

- lint 逐档；单元测试（跟批档走，收口前删）：`wizardBackStep` 逐支回退形（步 ∥ 预填 ∥ provider 支）+ `handleWizardKeys` 焦点态路由（↑ 聚焦 ∥ Enter 走回退 ∥ ↓ 解焦）。
- 设计档同轮：`docs/cli/design/TUI-COMMANDS.md` §2 补契约。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-cli/src/tui/wizard.mjs | 不拆（409 行 + 回退件约 30 行，仍在线 500 内） |
| thincoder-cli/src/tui/key-handler-modals.mjs | 不拆（145 行 + 焦点态约 8 行） |
| thincoder-cli/src/tui/index.mjs | 不拆（320 行，仅装配透传两处） |
| thincoder-cli/src/tui/cmd-mcp.mjs | 不拆（398 行 + 引导件约 30 行，仍在线内） |
| thincoder-cli/src/tui/model-picker.mjs | 不拆（357 行，两消费点提示 + 空态行型标记——评审 #3 落点） |
| thincoder-cli/src/tui/key-handler.mjs | 不拆（152 行，派发器守卫补 backFocus 与裸 \r 判据——评审 #1/#2 落点，响应轮补入） |
| docs/batches/wizard-back-mcp-guidance.test.mjs | 单测档，收口删 |
| docs/cli/design/TUI-COMMANDS.md | 不拆（设计档无行数义务） |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（主 agent）

### 评审报告（advisor · 代码轨 · 改动面五档 + 设计档）

| # | 级别 | 发现 | 证据指针 |
|---|---|---|---|
| 1 | 🟡 | Custom 文本步回退行聚焦时 Esc 绕过焦点态取消向导——`key-handler.mjs` wizard 分派守卫未含 `backFocus`；团队步先例（`teamFocusBack` 在守卫）证明另一半可实现 | `key-handler.mjs` wizard 守卫 ∥ `handleWizardKeys` escape 分支位置 |
| 2 | 🔵 | 裸 `\r` Enter 判据在文本步支缺席——团队步支 ∥ picker 族 ∥ 凭据窗均收 `str === "\r"`，Custom 文本步支只判 key.name 变体 | `handleWizardKeys` 文本步支 ∥ `handlePickerKeys` Enter 判据 |
| 3 | 🔵 | `(no models)` 空态行 Enter 回显「nothing selectable on this row」——真实原因是该渠道拉到零模型 | `fillAvailableModels` 空态行构造 ∥ 两消费点提示 |
| 4 | 🟡 | 批档 §4（用户批准节）装着验证读数，段落归属错置 | 批档 §4 现文 |

核过无发现：三项 MCP 小修与 §2 逐条吻合（`aiFallbackFlow` 三失败点 ∥ `addAndConnect` 措辞 ∥ 两占位行 Enter 不静默）；`WIZARD_PREV`/`wizardBackStep` 预填、错误清、provider 支清空与设计档一致；`index.mjs` 两透传齐全；行数均在 CODE-TIER 线内。

VERDICT: pass

计数：🔴 0 · 🟡 2 · 🔵 2。

### 轮次 1（主 agent）

### 评审响应（轮次 1 · 逐条处置）

- **#1（🟡 Esc 绕过焦点态）——已修（机制陈述部分回核）。** 回核更正：`handleWizardKeys` 的 escape 分支位于**所有**焦点分支之前——团队步聚焦时 Esc 同样整取消，两面本就一致（评审「团队步先例把取消挡在行上」不成立）；但底层缺口真实：派发器守卫缺 `backFocus`，聚焦时可打印键会漏进编辑族。处置：守卫补 `w.backFocus === true`；设计档写清「回退行聚焦时其余键归回退行（与团队步同口径），但 Esc 仍取消整个向导（两面同判：焦点不改变 Esc 语义）」；补单测例（聚焦时可打印键不落编辑族、焦点不剥）。
- **#2（🔵 裸 `\r`）——已修。** 四处文本步支（团队步回退 ∥ 团队步提交 ∥ Custom 步回退 ∥ Custom 步提交）与派发器守卫统一收 `str === "\r"`；补单测例（LF 上报形触发回退确认）。
- **#3（🔵 空态行归因）——已修。** 新 `notSelectableNote` 按行型归因：placeholder ⇒ 仍在拉；空态行 ⇒ 回显行文本即原因（详情已在 header 与会话流）；其余 ⇒ 不可选。空态行三处填充点加行型标记 `empty: true`——非文本前缀，改文案不断链。
- **#4（🟡 §4 段落归属）——已归位。** §4 改回用户批准域（本轮裁定「这两项都修」），验证读数移 §6。

VERDICT: pass

计数：修 3（#1#2#3）∥ 归位 1（#4）——轮次 1 的 2 🟡 2 🔵 全部处置完毕。

## §4 用户批准（主 agent）

**用户批准**：2026-12-14 用户裁定「这两项都修」——菜单 UX 评估两项后续立项：① 向导文本步逐步回退机制（#250 批只做了显式提示，回退是更大的机制改动，当时明示另行立项）∥ ② MCP 面小项（AI 生成失败引导回手动 ∥ 模型拉取占位行 Enter 静默 ∥ 加连失败措辞指向 Reconnect）。

授权口径 = 用户批准开工；批级自动推进未授权（§1 授权行维持「未授权」）。验证读数见 §6；实施记录见 §5。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



两条全部落地（2026-12-14，主 agent 实施——普通模式）：

1. **① 向导逐步回退**：`wizard.mjs` 新增 `WIZARD_PREV` 逆链（与 `WIZARD_NEXT` 同构）+ `wizardBackStep()`（文本步回退预填已存值 ∥ name 步回 provider 菜单并清空）+ `backStepLine` 回退行（团队步同款焦点形）；`key-handler-modals.mjs` `handleWizardKeys` 文本步支前插焦点态判定（与团队步同形）；`index.mjs` 装配链透传 `wizardBackStep`。Esc 语义零变（整取消）。预填动机：不预填会让 format 步 Enter 空提交静默把预设 format 改写成 openai 默认。
2. **② MCP 面三项小修**：`cmd-mcp.mjs` 新增 `aiFallbackFlow(reason)`——三处 AI 生成失败点（非 JSON ∥ 缺 name ∥ chat 异常）从单行报错即 return 改为改选 picker（Retry AI ∥ 三传输 ∥ Cancel）；`addAndConnect` catch 措辞 `(config saved, retry after restart)` 改为指向已有的 `/mcp connect <name>`（零重启）；`model-picker.mjs` 两处拉取期占位/不可选行 Enter 从静默重开改为推一行原因（`still loading models…` ∥ `nothing selectable on this row`）。

设计档同轮：`TUI-COMMANDS.md` §2 补契约（回退行 ∥ 占位行 Enter），并顺手修正 #250 遗留的一处措辞（retentionHours「重启生效」→「下次清理起生效」——#250 评审 #1 已修代码，但设计档那句未同步）。
测试文件 = `docs/batches/wizard-back-mcp-guidance.test.mjs`（跟批档走，收口时删）。

账目备注：本轮曾误开重复批 `menu-ux-followups.md`（#251），已 supersede 冻结并指向本批；#251 台账行废弃。

评审响应轮（2026-12-14，处置记录见 §3 轮次 2）：派发器守卫补 `backFocus` 与裸 `\r`（`key-handler.mjs`）∥ 文本步支 Enter 判据统一收裸 `\r`（`key-handler-modals.mjs` 四处）∥ 空态行按行型归因 `empty: true` + `notSelectableNote` 单源（`model-picker.mjs`）∥ 设计档写清焦点在场 Esc 语义（`TUI-COMMANDS.md` §2）。单测由 5 例扩至 7 例（补评审 #1/#2 修复路径）。

## §6 验证与收口（父代理）

验证读数（2026-12-14 实跑，评审响应轮后）：

- 单元测试 `docs/batches/wizard-back-mcp-guidance.test.mjs`（node --test）：**7/7 pass**——回退三支（步 ∥ 预填 ∥ provider 支清空）∥ 键路由三态 ∥ 焦点在场 Enter 互斥 ∥ 裸 `\r` 路径（评审 #2）∥ 派发器守卫路径（评审 #1）。
- lint（node --check）六档全 Syntax OK：wizard.mjs ∥ key-handler-modals.mjs ∥ key-handler.mjs ∥ index.mjs ∥ cmd-mcp.mjs ∥ model-picker.mjs。
- 设计档 `docs/cli/design/TUI-COMMANDS.md` §2 同轮更新（回退行契约 ∥ 焦点在场 Esc 语义 ∥ 占位行按行型归因契约 ∥ retentionHours 措辞同步为「下次清理起生效」）。
- 图谱补读：ARCHITECTURE.md ∥ FEATURES.md ∥ tui.mjs 三份——与本批改动零冲突（模块地图 ∥ 命令清单 ∥ 纯转发枢纽）。
- 未跑集成（not integration-test verified）；未做真 TTY 交互试用（静态走读 + 行为单测）。

收口核实：

- 评审四条全部处置（§3 轮次 2）；修后单测重跑 7/7 pass ∥ lint 六档绿 ∥ 批档写入的文档检查闸逐笔通过、零拒绝。
- 单元测试档已删（跟批档走，收口离场）。
- 台账行 #252 随本次 close 结算。
