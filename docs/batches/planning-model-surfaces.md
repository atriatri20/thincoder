# 2026-12-06 · planning-model-surfaces
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-06 · 来源 = 用户原话：「我希望能够支持给规划轮配置使用更强的模型…配置界面应该三端都提供」；追加裁定「1.模型和思考强度都做。2.把server端也纳入吧。」。
> 台账 = #165「planning-model-surfaces」（CONFIG · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-06
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**用户裁定（server 端，2026-12-06）**：跳过 server —— 记一条技术债（`#166`，触发 = 条件，续起 = server 端接入规划步时）。前提事实 = `thincoder-server` 不跑规划步（`src/agent/chat.mjs` 是简单工具调用环；全仓 `planningNextMoves` / `runPlanningStep` / `planning-runner` 于 `thincoder-server/` 零命中；规划步只活在 `thincoder-core/agent/turn-loop.mjs`，CLI / 桌面 / VSC 三端共用）。给 server 配规划模型 = 配一个它永不执行的步骤。**本批交付面 = CLI / 桌面 / VSC 三端 + 一条技术债。**

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：用户要「给规划轮配置更强的模型」——规划步（`AGENT-LOOP.md` §7.3 的独立模型轮）现在只能继承会话模型，用户想让它单跑一个更强的模型。核**早已支持**（`config-defaults.mjs` 的 `planningNextMoves.model` / `.reasoningEffort`，`planning-runner.mjs:40-63` 消费），设计要求也已写明（`CONFIG.md` §5.7「`model` / `reasoningEffort` 为空或字符串（空 = 继承会话模型）」），**唯独三端界面从未把这两个入口露出来**。不做 ⇒ 用户仍只能手改 `config.json`，且键面写了不生效的观感。不选更便宜做法的理由：无更便宜路径——核心与写径闸都已就绪，缺的只是控件。

**本批条目（覆盖）**：
1. CLI `/config` 主菜单：`agent.planningNextMoves.model`（模型选择器，空 = 继承）+ `.reasoningEffort`（档位选择器，空 = 继承）。
2. 桌面设置页 agent 段：`NAMED_FIELDS` 加 `kind:"model"` 与 `kind:"effort"` 两行。
3. VSC 设置面板 agent 卡：模型槽 + 推理档两个控件（`agentCardHtml` + payload + `EDIT_FIELDS`）。

**设计档落点**：`docs/core/design/CONFIG.md` §5.7（端面现状句 + 值域句）；`docs/cli/design/TUI.md`（`/config` 项清单）；`docs/vsc/design/SETTINGS.md` §3；`docs/desktop/design/SETTINGS.md` §2。

**机制设计**：控件值形 = `provider:model` 复合串（与 `agent.subagentModels.*` 同形）；空选 = 删键（回「继承会话模型」）。effort 档位候选 = 该模型 `reasoningEffortEnum`（与 `agent.advisor.reasoningEffort` 同源 `specForModel`）。三端写面各走本端已有通道（CLI `saveProxy`；桌面 `settings:agent` patch + 核 `_checkKnownKeyValue`；VSC `saveAgentSettingsFromPanel` + `applyAgentPatch`），不新造通道、不另立白名单。核闸已收录两键（`settings.mjs:44-45` `_NULL_LEAF_SHAPES`），端侧零改闸。

**上抛项（已在 §1 报告）**：用户要求「server 端也纳入」，但 `thincoder-server` **不跑规划步**（`chat.mjs:601` 简单工具调用环；全仓 `grep planningNextMoves|runPlanningStep|planning-runner` 于 server 零命中；`chat.mjs:567` 注释逐字「服务端配置面没有 `agent` 段」）。给 server 配规划模型 = 配一个它永不执行的步骤。**待用户裁决**：server 跳过 / 记为独立事项。

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | File | Severity | Issue | Suggestion |
|---|------|----------|-------|------------|
| 1 | thincoder-vscode/webview/settings-models.js | 🔴 | **VSC 规划模型槽选了不落盘**：`mountModelMenus` 的 `planning-model-slot` 分支 `onPick`/`onClear` 只调 `fireAgentSave()`；`fireAgentSave()` 派发 `consult-rows-changed`，其监听者写死 `autoSaveAgent(SLOT_FIELDS)`，而 `SLOT_FIELDS = ["subagentModel", "subagentModels", "advisor", "consultModels"]`（`settings-agent.js`）不含 `planningNextMoves` ⇒ 保存载荷丢弃它。该槽是 `<span>`，也不在 `agCard.querySelectorAll("input, select")` 的 `EDIT_FIELDS` 绑定面内。结果：用户在 VSC 设置面板选规划模型（或点 ✕ 清空）时**静默不保存**——「配好了、其实没生效」。用户原话「配置界面应该三端都提供」+ `CONFIG.md` §5.7「三端同键」在这一端未达成。 | 让规划模型槽走能发 `planningNextMoves` 组的路径：把 `planning-model-slot` 的保存改为 `autoSaveAgent(["planningNextMoves"])`，或把 `planningNextMoves` 加入 `SLOT_FIELDS`（需同时确认 submodel 槽的既有语义不被影响）。 |
| 2 | docs/batches/planning-model-surfaces.md（§1 上抛项）· docs/core/design/CONFIG.md §5.7 | 🔴 | **用户明示的 server 端未纳入，且无裁定落档**：用户原话「2.把server端也纳入吧。」，交付形态只有 CLI/VSC/桌面三端。批档 §1 已把「server 不跑规划步」上抛，但 §1 状态行仍为「进行中」、§4「用户批准」为空——**没有任何用户裁定落在档上**；`CONFIG.md` §5.7 也只写「三端同键」，未记 server 的排除与理由。可见的用户原话未被做到，也没有把它落成一条有理由的消解记录。 | 父侧就 server 排除取一次用户裁定并把结论写进 `CONFIG.md` §5.7（或需求档），使「三端」与「server 不跑规划步」两句话都在档上可比对；不要以未落档的上抛代替裁定。 |
| 3 | thincoder-cli/src/tui/cmd-config.mjs | 🟡 | **CLI 规划模型无法回「继承会话」**：`agent.planningNextMoves.reasoningEffort` 处理器给了 `(继承会话)` → 删键的回路，但 `agent.planningNextMoves.model` 处理器只有 `pickModelForSlot()`（Esc = 不写），没有清除/继承项。按 `CONFIG.md` §5.7「`model` 空 = 继承会话模型」，CLI 上这一档一旦设定就成单向门——用户回不到继承态（桌面 ✕ 槽 / VSC 槽清空均可）。 | 在 model 处理器里加一条与本文件同族先例一致的清除项（如 effort 处理器的 `__inherit__`，或沿 `agent.goalJudgeModel` 的 `inherit` 输入形），清除时 `delete raw.agent.planningNextMoves.model`。 |
| 4 | thincoder-desktop/renderer/views/settings-agent.mjs | 🔵 | **注释点名不存在的符号/字段**：`NAMED_FIELDS` 规划两行上方的注释写「归属模型 = `section.planningModel`，见 `planningEffortTargetOf`」；实际归属模型由 `planningTargetOf(section, fields)` 从 `fields.get("agent.planningNextMoves.model")` 取，`section.planningModel` 不存在，函数名也不是 `planningEffortTargetOf`（那是 VSC 侧 `settings-agent.js` 的 helper 名）。注释教的是读不到的坐标。 | 把注释改为实际符号：`planningTargetOf(section, fields)`，字段 `agent.planningNextMoves.model`。 |
| 5 | docs/core/design/CONFIG.md §5.7 | 🟡 | **端面现状句与实际写面行为在 CLI 一支上不完整**：§5.7 写「CLI `/config` 主菜单… 一个 `model` 模型选择器与一个 `reasoningEffort` 强度档选择器（后两项 2026-12-06 增，空 = 继承会话模型 / 继承会话）」，但 CLI 这一支**无法回到「空」**（见 #3），与「空 = 继承」的键面承诺不符；文档应记 CLI 的实际可达面。 | 与 #3 一并处理：修了 CLI 的清除回路后，此句自然成立；若暂不修 #3，则 §5.7 需注明 CLI 的 model 仅可设不可清除。 |

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `settings-agent.js`「const SLOT_FIELDS = ["subagentModel", "subagentModels", "advisor", "consultModels"]」· `settings-models.js` 规划槽「onPick: ({ provider, model }) => { … fireAgentSave() }」 |
| 2 | 🔴 | New | 批档编制「2.把server端也纳入吧。」· §1「上抛项（已在 §1 报告）…待用户裁决」· `CONFIG.md` §5.7「**三端同键**」 |
| 3 | 🟡 | New | `cmd-config.mjs`「if (choice.action === "agent.planningNextMoves.model") { const picked = await pickModelForSlot()」对比 effort 分支「{ type: "item", text: `(继承会话)`…action: "__inherit__" }」 |
| 4 | 🔵 | New | `settings-agent.mjs`「归属模型 = `section.planningModel`，见 `planningEffortTargetOf`」· 实际 `planningTargetOf(section, fields)` |
| 5 | 🟡 | New | `CONFIG.md` §5.7「空 = 继承会话模型 / 继承会话」对比 CLI 无清除回路 |

VERDICT: changes-required

计数：🔴 2 · 🟡 2 · 🔵 1（共 5 条）。#1、#2 为 🔴 必修；#3、#5 为必修（must fix before approval）。

### 轮次 2（评审子代理）

| # | File | Severity | Issue | Suggestion |
|---|------|----------|-------|------------|
| 1 | docs/core/design/CONFIG.md §5.7 · docs/batches/planning-model-surfaces.md（§1/§4） | 🔴 | **用户明示的 server 端仍未纳入，也无裁定落档**（轮 1 #2 未修）：用户原话「2.把server端也纳入吧。」；交付形态只有 CLI/VSC/桌面三端。`CONFIG.md` §5.7 现行只有「**三端同键** —— CLI `/config` 主菜单、VSC 设置面板 agent 卡、桌面设置页 agent 段」，全档无 server 排除句；§4「用户批准」为空、§1 仍「进行中」，无任何用户裁定落档。server 不跑规划步的事实成立（`thincoder-server/` 对 `planningNextMoves|runPlanningStep|planning-runner|planning-step` 零命中），但「不纳入」必须是一条有理由的落档裁定，不能以未落档的上抛代替。 | 父侧就 server 排除取一次用户裁定，把结论连同理由写进 `CONFIG.md` §5.7（或需求档），使「三端」与「server 不跑规划步」两句在档上可比对。 |
| 2 | thincoder-vscode/webview/settings-agent.js · thincoder-vscode/src/extension/settings-panel-write.mjs | 🟡 | **VSC 规划强度档设了回不到「继承会话」**：`planningEffortPayload` 把 `—`/空映射为 `""`，而写面 `saveAgentSettingsFromPanel` 的 `planningNextMoves` 分支对 `""` 走「不写」（`if (typeof pn.reasoningEffort === "string" && pn.reasoningEffort.trim() !== "") fields.reasoningEffort = …`），且落盘用 `{ ...prev, ...patch.planningNextMoves }` —— 盘上旧值经 `prev` 存活。故 VSC 上一旦设过规划强度档，选 `—`（= 继承）不会删键。与同批桌面端（`namedOut` 把空选映射为 `null` ⇒ 删键）可达面不一致，也与 `docs/vsc/design/SETTINGS.md` §3「`—` = 继承会话」的承诺不符。 | 让 `planningEffortPayload` 对 `—`/空产 `null`（或让写面把空串当删键），使 VSC 可回到继承态；注意与 advisor 面三态语义（`none` = 关思考原样上送）的差口不要合流。 |
| 3 | thincoder-vscode/webview/settings-models.js | 🟡 | **VSC 规划模型槽打开面板时不渲染 ✕（清空钮）**：规划槽经 `mountSlot(planSlot, { provider: "", model: planSlot.dataset.value \|\| "", onPick, onClear })` 挂载，而 `mountSlot` 的清除钮守卫是 `if (onClear && provider && model)` —— `provider` 恒为 `""` ⇒ 初挂载永不渲染 ✕；`onClear` 内又调 `planSlot.querySelector(".model-menu-btn")`，若钮不在则抛。用户打开面板时若盘上已有规划模型，无可见清空入口（子代理槽走另一条 `mountModelMenus` 内联 `if (raw)` 分支，初挂载即渲染 ✕，两者不一致）。 | 让规划槽与子代理槽同形：初挂载按 `planSlot.dataset.value` 判是否渲染 ✕；或把 `mountSlot` 的守卫改为按 `model` 值判（当前语义下 `provider` 恒空挡掉了它）。 |
| 4 | docs/core/requirements/CONFIG.md | 🟡 | **需求档无规划模型/强度条目**：`docs/core/requirements/CONFIG.md` §2 功能需求表止于 F14（`agent.contextCaps`）与 F15（goal mode 两键），本批新增的 `agent.planningNextMoves.model` / `.reasoningEffort` 三端 UI 无对应需求行。批档 §2「设计档落点」只列设计层四档，未落需求层——「三端都提供配置界面」这条用户要求的持久载体缺位。 | 在需求档补一条 F 项（键面 + 三端 UI + 空 = 继承），或明确记录本批不走需求层并说明理由。 |

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Unfixed | `CONFIG.md` §5.7「**三端同键** —— CLI `/config` 主菜单、VSC 设置面板 agent 卡、桌面设置页 agent 段」· 批档编制「2.把server端也纳入吧。」· §5「待用户裁决（评审 #2）」 |
| 2 | 🟡 | New | `settings-agent.js`「function planningEffortPayload(v) … return s === "" \|\| s === "—" ? "" : s」· `settings-panel-write.mjs`「if (typeof pn.reasoningEffort === "string" && pn.reasoningEffort.trim() !== "") fields.reasoningEffort = pn.reasoningEffort.trim()」+「planningNextMoves: { ...prev, ...patch.planningNextMoves }」 |
| 3 | 🟡 | New | `settings-models.js`「mountSlot(planSlot, { provider: "", model: planSlot.dataset.value \|\| "",」· 同档 `mountSlot`「if (onClear && provider && model) {」 |
| 4 | 🟡 | New | `docs/core/requirements/CONFIG.md`「\| **F15** \| goal mode 两键 \|」（表止于此）· 批档 §2「**设计档落点**：…`docs/core/design/CONFIG.md` §5.7…」 |

轮 1 复核：#1 Fixed（`settings-models.js` 派 `planning-model-changed` · `settings-agent.js`「document.getElementById("planning-model-slot")?.addEventListener("planning-model-changed", () => autoSaveAgent(["planningNextMoves"]))」）· #3 Fixed（`cmd-config.mjs`「{ type: "item", text: `(继承会话模型)${curModel ? "" : "  ← 当前"}`, action: "inherit" }」）· #4 Fixed（`settings-agent.mjs`「归属模型由 `planningTargetOf(section, fields)` 从」）· #5 Fixed（随 #3）· #2 Unfixed（见本轮 #1）。

VERDICT: changes-required

计数：🔴 1 · 🟡 3 · 🔵 0（共 4 条）。#1 为 🔴 必修；#2、#3、#4 为必修（must fix before approval）。

### 轮次 3（评审子代理）

| # | File | Severity | Issue | Suggestion |
|---|------|----------|-------|------------|
| 1 | thincoder-vscode/webview/settings-agent.js · thincoder-vscode/src/extension/settings-panel-write.mjs | 🔴 | **VSC 规划模型槽清空不落盘（回不到「继承会话模型」）**：✕ 清空把 `planSlot.dataset.value = ""` 并派 `planning-model-changed` ⇒ 载荷 `model: ""`；写面 `if (typeof pn.model === "string" && pn.model.trim() !== "") fields.model = pn.model.trim()` 对空串**不写**，合并 `{...prev, ...patch.planningNextMoves}` 于是让**盘上旧值存活**。轮 2 的同类修复只落在 `reasoningEffort`（`planningEffortPayload` 产 `null`），`model` 一路未修。需求档 F16 逐字要求「三面都可回『继承』（清空 = 删键）」——VSC 这一面达不到；与桌面端（`namedOut` 空选 ⇒ `null` ⇒ 删键）可达面不一致。 | 让规划模型的清空走 `null` 删键：`planning-model-slot` 的 ✕ 派一个带「已清空」语义的载荷（或让写面把 `model: null` 当删键——写面已有 `reasoningEffort` 的 `null` 处理先例），使 VSC 可回到继承态。 |
| 2 | thincoder-desktop/renderer/views/settings-agent.mjs | 🟡 | **桌面规划强度档会把 `none` 写成字面值**：`effortOptions` 的候选集是 `["none", ...levels]`（advisor 面的「关思考」特值），而规划步的 `agent.planningNextMoves.reasoningEffort` 由核 `resolvePlanningModelParams` **按字面叠加**（`if (effort) out.reasoningEffort = effort`），没有 thinking off 形接线。用户在桌面把规划强度选成 `none` ⇒ 盘上落 `reasoningEffort: "none"`，被当作档位字面下发；VSC 的规划强度档（`effortSelectView`）却**不含** `none` 选项 ⇒ 两端可达值域不一致。设计档 `CONFIG.md` §5.7 的值域句只说「空或字符串」。 | 规划强度档不要复用 advisor 的 `none` 特值：桌面 `effortOptions` 对规划路径滤掉 `none`（与 VSC `effortSelectView` 同面），或明确写清规划面 `none` 的语义并在核里接线。 |
| 3 | thincoder-vscode/webview/settings-agent.js | 🟡 | **强度档未渲染时被当作显式删除**：`planningNextMoves.reasoningEffort: planningEffortPayload(get("ag-planning-effort"))` —— `effSelect` 未渲染（该模型 `effortEnum` 空 ⇒ `effortSelectView` 返回 null）时 `get()` 得 `undefined`，`planningEffortPayload(undefined)` ⇒ `s === ""` ⇒ 返回 `null` ⇒ 写面 `fields.reasoningEffort = null` ⇒ **删键**。故手写在 `config.json` 里的 `reasoningEffort` 会在用户改**任意**其它规划控件（开关 / 节拍 / 模型槽）时被静默删除。advisor 面对同形情况有显式守卫：`...(advEffortEl ? { reasoningEffort: … } : {})`（缺席 ≠ 清空）。 | 与 advisor 面同形：select 未渲染 ⇒ **不发**该字段（`...(effortEl ? { reasoningEffort: planningEffortPayload(effortEl.value) } : {})`），把「缺席」与「显式清空」分开。 |
| 4 | docs/core/design/CONFIG.md §5.7 | 🟡 | **设计档与需求档的「清空 = 删键」承诺在 VSC 面不成立**：`CONFIG.md` §5.7 只写「`model` / `reasoningEffort` 空串不回写」，而需求档 F16 逐字写「三面都可回『继承』（清空 = 删键）」。两条句在 VSC 面互相矛盾（本批 #1 即该矛盾的落点），同一机制两处写得不同。 | 与 #1 一并处理：修了 VSC 的 `model` 删键回路后，把 §5.7 的「空串不回写」改成与 F16 同义的「清空 = 删键（回继承）」句。 |
| 5 | docs/core/design/CONFIG.md §5.7 | 🔵 | **§5.7 端面现状句的「三端同键」未含本轮 server 事实**：该节有「**server 端不在此键面**」一段（可核对），但 §5.7 更上方「端面现状」句仍只写「**三端同键**」，与下一段「不含 server」并列而不互指；读者只读现状句会以为 server 也在内。 | 现状句补一句指向下方 server 段（或把「三端」与「不含 server」并进同一句），让两段在同一句里可比对。 |

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `settings-agent.js`「model: document.getElementById("planning-model-slot")?.dataset.value \|\| ""」· `settings-models.js` 规划槽 ✕「planSlot.dataset.value = "" … firePlanSave()」· `settings-panel-write.mjs`「if (typeof pn.model === "string" && pn.model.trim() !== "") fields.model = pn.model.trim()」+「const merged = { ...prev, ...patch.planningNextMoves }」· `docs/core/requirements/CONFIG.md` F16「三面同键同值域，且三面都可回「继承」（清空 = 删键）」 |
| 2 | 🟡 | New | `settings-agent.mjs`「return selectOptions(["none", ...levels], current, t("settings.noneMark"))」· `planning-runner.mjs`「export function resolvePlanningModelParams(agent, cfg) … if (effort) out.reasoningEffort = effort」 |
| 3 | 🟡 | New | `settings-agent.js`「reasoningEffort: planningEffortPayload(get("ag-planning-effort"))」· 同档「return s === "" \|\| s === "—" ? null : s」· 同档 advisor 面守卫「...(advEffortEl ? { reasoningEffort: advisorEffortPayloadValue(advEffortEl.value) } : {})」 |
| 4 | 🟡 | New | `docs/core/requirements/CONFIG.md` F16「三面都可回「继承」（清空 = 删键）」· `docs/core/design/CONFIG.md` §5.7「`model` / `reasoningEffort` 空串不回写」 |
| 5 | 🔵 | New | `docs/core/design/CONFIG.md` §5.7「端面现状（2026-11-29 三面补面；2026-12-06 规划模型/强度补面）：**三端同键**」对比同节「**server 端不在此键面**」 |

轮 1/轮 2 复核：#1（轮 1 VSC 模型槽不落盘）Fixed（`planning-model-changed` + `autoSaveAgent(["planningNextMoves"])` 均在位）· #2（轮 2 VSC 强度档回不到继承）Fixed（`planningEffortPayload` 产 `null` · 写面逐键 delete）· #3（轮 2 VSC 槽初挂载不渲染 ✕）Fixed（规划槽自建 `clearBtn()`，按 `raw` 判）· #4（轮 2 需求档无条目）Fixed（`requirements/CONFIG.md` F16 在位）· 轮 1 #3 CLI 无清除回路 Fixed（`mode.action === "inherit"` 分支在位，`delete next.model`）· 轮 1 #4 桌面注释 Fixed（「归属模型由 `planningTargetOf(section, fields)` 从」在位）· 轮 1 #5 随 #3 Fixed。

VERDICT: changes-required

计数：🔴 1 · 🟡 3 · 🔵 1（共 5 条）。#1 为 🔴 必修；#2、#3、#4 为必修（must fix before approval）。

### 轮次 4（评审子代理）

| # | File | Severity | Issue | Suggestion |
|---|------|----------|-------|------------|
| 1 | docs/core/requirements/CONFIG.md F16 · docs/core/design/CONFIG.md §5.7 · thincoder-server | 🔴 | **用户明示的 server 端仍未纳入，且无裁定落档**（轮 1/2/3 同一发现，Unfixed）：用户原话「2.把server端也纳入吧。」；交付形态只有 CLI/VSC/桌面三端。需求档 F16 现行逐字写「CLI `/config` 主菜单、VSC 设置面板 agent 卡、桌面设置页 agent 段三面同键同值域」，把三端写成既定需求，**未记 server 的排除与理由**；`CONFIG.md` §5.7 有「**server 端不在此键面**」一段（理由 = server 回合环不跑规划步），但 §4「用户批准」为空、§1 仍「进行中」，没有任何用户裁定落档。可见的用户原话未被做到，也未落成一条有理由的消解记录；F16 等于替用户把范围收成三端。 | 父侧就 server 排除取一次用户裁定，把结论连同理由写进 `CONFIG.md` §5.7 与需求档 F16（使「用户要求纳入 server」与「server 不跑规划步」两句在档上可比对）；不要以未落档的上抛或作者自定的三端措辞代替裁定。 |
| 2 | thincoder-vscode/webview/settings-models.js · thincoder-vscode/webview/settings-agent.js | 🟡 | **VSC 规划强度档候选不随规划模型 pick 刷新**：`mountModelMenus` 规划槽 `onPick` 只更新 `planSlot.dataset.value` / `btn.textContent` / 追加 ✕ 并 `firePlanSave()`，**不重建** `ag-planning-effort` select；而 select 的候选 = `agentCardHtml` 渲染时按 `planningEffortTarget(as)`（当时的规划模型）算出的枚举 —— `planning-model-slot` 不在 `EDIT_FIELDS` 的 change 绑定面内，`autoSaveAgent` 也不触发 `buildSettings()`（面板 push 只 fire waiter，不重绘，见 `settings.js` 的 `notifyAgentSettingsRefreshed`）。故用户先选规划模型 A（档 low/high）再选模型 B（档仅 medium）时，强度档仍列 A 的 low/high，选中即被 `planningEffortPayload` 原样上送、被核 `resolvePlanningModelParams` 字面叠加（核不校验档位）。同批桌面端经 `applyNamedField` 成功回执 `setSettings({ agent: { fields } })` 整页重绘、`planningTargetOf` 重算候选，故两端可达值域不一致；advisor 面有先例 `refreshAdvisorEffort(picked.model)`。 | 规划槽 `onPick` 内按新模型重建强度档 select（沿 advisor 面 `refreshAdvisorEffort` 同形），或在模型 pick 后触发一次面板重绘使 `planningEffortTarget` 重算候选。 |
| 3 | thincoder-desktop/renderer/views/settings-agent.mjs | 🔵 | **规划模型选择器只列激活渠道的模型**：`namedFieldNode` 对 `kind === "model"` 走 `submodelOptions(section, current)`，候选 = `${section.provider}:${id}`（激活渠），而本轮用户目标逐字是「配置使用**更强的模型**」——更强的模型常住在另一渠道，桌面上却选不到（只能改 `config.json` 手写，或先切渠道）。与子代理槽同形（先例一致），但设计档 §5.7 的值域句写「`model` 接受 `provider:model` 复合串或裸模型名」，候选面窄于值域面。 | 保持与子代理槽一致即可接受；若要让「更强的模型」真正可达，规划模型选择器需跨渠道出候选（与 `settings-model.mjs` 的 `model:list` 全渠投影同面），或在 §5.7 注明本控件只列激活渠模型。 |
| 4 | thincoder-vscode/webview/settings-models.js | 🔵 | **规划槽 `raw` 在挂载时一次性捕获**：`const raw = planSlot.dataset.value || ""` 在挂载时取值，`btn` 的 click 闭包用 `raw` 算 `sep` 与 `value`；pick 之后 `raw` 不更新，再次点开菜单会以**旧值**预选（而非当前值）。与子代理槽逐字同形（`settings-models.js` 的 subagent 分支同一写法），故是本批复制来的既有形态，非新引入。 | 与子代理槽一并处理或维持一致；如需修正，在 click 内改读 `planSlot.dataset.value`（现行值）而非闭包捕获的 `raw`。 |

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Unfixed | 批档编制「2.把server端也纳入吧。」· 需求档 F16「CLI `/config` 主菜单、VSC 设置面板 agent 卡、桌面设置页 agent 段三面同键同值域」· 设计档 §5.7「**server 端不在此键面**」· §4「用户批准」为空 |
| 2 | 🟡 | New | `settings-models.js` 规划槽「const raw = planSlot.dataset.value \|\| ""」+「onPick: ({ provider, model }) => { … firePlanSave() }」（无 select 重建）· `settings-agent.js`「const effView = effortSelectView(planningEffortTarget(as), as.planningNextMoves?.reasoningEffort)」· `settings-models.js` advisor 先例「refreshAdvisorEffort(picked.model)」 |
| 3 | 🔵 | New | `settings-agent.mjs`「const values = provider === null ? [] : ids.map((id) => `${provider}:${id}`)」· 设计档 §5.7「`model` 接受 `provider:model` 复合串或裸模型名」 |
| 4 | 🔵 | New | `settings-models.js`「const raw = planSlot.dataset.value \|\| ""」（click 闭包内用 `raw`）· 同档 subagent 分支同写 |

轮 1/2/3 复核：#1（server 端）Unfixed——本轮同判，仍 🔴。#2（轮 3 · VSC 规划模型槽清空不落盘）Fixed：`settings-agent.js`「model: (() => { const v = document.getElementById("planning-model-slot")?.dataset.value \|\| ""; return v === "" ? null : v })()」+ 写面「if (pn.model === null) fields.model = null」+ 播种面「for (const k of Object.keys(merged)) if (merged[k] === null) delete merged[k]」在位。#3（轮 3 · 桌面规划强度档写 `none` 字面值）Fixed：`effortOptions(section, current, target, withNone)` + 调用点「entry.path !== "agent.planningNextMoves.reasoningEffort"」（advisor `true` / 规划 `false`）在位。#4（轮 3 · 强度档未渲染被当显式删除）Fixed：payload「...(document.getElementById("ag-planning-effort") ? { reasoningEffort: planningEffortPayload(get("ag-planning-effort")) } : {})」在位。#5（轮 3 · §5.7 现状句未指 server 段）Fixed：§5.7「此处的「三端」不含 server（见下方『server 端不在此键面』）」在位。

VERDICT: changes-required

计数：🔴 1 · 🟡 1 · 🔵 2（共 4 条）。#1 为 🔴 必修；#2 为必修（must fix before approval）。

### 轮次 5（评审子代理）

| # | File | Severity | Issue | Suggestion |
|---|------|----------|-------|------------|
| 1 | thincoder-vscode/webview/settings-models.js（规划槽块） | 🔴 | **规划模型槽挂载抛 `ReferenceError: raw is not defined`，连带打断 consult 行与 advisor 槽挂载**：规划槽块（`planSlot.replaceChildren(btn)` 之后的 `if (raw) planSlot.appendChild(clearBtn())`）在裸块作用域内引用 `raw`，而 `raw` 只在 `mountModelMenus` 上方的 `for (const id of [...])` 子块里 `const raw = slot.dataset.value || ""`（行 46）声明——该声明随 `for` 块关闭即失效，规划块内无任何 `raw` 在作用域。行 101 的注释逐字写着「不捕获挂载时的 `raw`」，说明作者已把 `raw` 移出本块，却漏改行 137 的引用。`bindAgentControls` 里 `try { mountModelMenus(); bindConsultRows() } catch` 把两个调用放在同一条 try 体内：本行抛错 ⇒ `mountModelMenus` 从该行起中断 ⇒ 其后的 consult 行槽挂载（`#consult-rows .consult-row` 循环）与 advisor 模型槽挂载（`adv-model-slot`）全部不执行，`bindConsultRows()` 也被跳过。这是本轮引入的回归，破坏的是既有功能，不只是新槽。webview 侧无自动化测试覆盖（作者复跑的 6/6 为 node 侧写面 / 桌面渲染器单测，不经 webview）。 | 用当前值判是否需要 ✕：`if (planSlot.dataset.value) planSlot.appendChild(clearBtn())`；或在本块内 `const raw = planSlot.dataset.value || ""` 后再判。不要依赖外层 `for` 块的 `raw`。 |
| 2 | thincoder-desktop/renderer/views/settings-agent.mjs | 🔵 | **`NAMED_FIELDS` 表字面量 30 行，档头注释四处写「二十八键」**：文件头注（「具名控件**二十八键**表（`NAMED_FIELDS`，条数以表字面量为准）」）与 `NAMED_FIELDS` 声明前注释、`agentBody` 注释均写 28，并逐字声明「条数以表字面量为准」。实际表体从 `agent.mode` 到 `agent.planningNextMoves.reasoningEffort` 共 30 条（本批新增 `model` / `reasoningEffort` 两条 ⇒ 28+2=30，注释未随改）。教读者一个与表不符的数。 | 四处「二十八键」改为 30（或改为不写死数字、只留「条数以表字面量为准」）。 |

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `settings-models.js`「if (raw) planSlot.appendChild(clearBtn())」（规划块内）· 同档 `for (const id of ["global", …]) { … const raw = slot.dataset.value \|\| "" … }`（`raw` 只在 for 块内声明）· `settings-agent.js`「try { mountModelMenus(); bindConsultRows() } catch (e)」 |
| 2 | 🔵 | New | `settings-agent.mjs`「具名控件**二十八键**表（`NAMED_FIELDS`，条数以表字面量为准）」· 表体 30 条（`agent.mode` … `agent.planningNextMoves.reasoningEffort`） |

轮 4 复核：#2（VSC 规划强度档候选不随模型 pick 刷新）Fixed：`settings-models.js`「refreshPlanningEffort(model)」在规划槽 `onPick` 内、`refreshPlanningEffort("")` 在 ✕ 内均在位，`refreshPlanningEffort` 依 `buildEffortSelect` 重建 `ag-planning-effort`。#1（server 端）Unfixed——本轮同判，仍 🔴（见轮 1–4）。

VERDICT: changes-required

计数：🔴 1 · 🟡 0 · 🔵 1（共 2 条）。#1 为 🔴 必修。

### 轮次 6（评审子代理）

| # | File | Severity | Issue | Suggestion |
|---|------|----------|-------|------------|
| 1 | docs/core/requirements/CONFIG.md F16 · docs/core/design/CONFIG.md §5.7 | 🔴 | **用户明示的 server 端仍未纳入，且无裁定落档**（轮 1–5 同一发现，Unfixed）：用户原话「2.把server端也纳入吧。」；交付形态只有 CLI/VSC/桌面三端。需求档 F16 现行逐字写「CLI `/config` 主菜单、VSC 设置面板 agent 卡、桌面设置页 agent 段三面同键同值域」，**未记 server 的排除与理由**；`CONFIG.md` §5.7 有「**server 端不在此键面**」一段（理由 = server 回合环不跑规划步），但 §4「用户批准」为空、§1 仍「进行中」，没有任何用户裁定落档。可见的用户原话未被做到，也未落成一条有理由的消解记录；F16 等于替用户把范围收成三端。 | 父侧就 server 排除取一次用户裁定，把结论连同理由写进需求档 F16 与 `CONFIG.md` §5.7；不要以未落档的上抛或作者自定的三端措辞代替裁定。 |
| 2 | thincoder-vscode/webview/settings-agent.js（`planningEffortTarget`）· thincoder-desktop/renderer/views/settings-agent.mjs（`planningTargetOf`） | 🟡 | **强度档归属模型的回落链与核不同源，注释声称的「同源」不成立**：两端在规划模型缺位时回落 `advisor.model` / `section.advisorModel`，而核 `resolvePlanningProvider` 在 `cfg.model` 缺席时原样返回 `agent.provider`（会话渠），`resolvePlanningModelParams` 也只把 effort 叠加到会话 `agent.modelParams` 上——归属模型是**会话模型**，不是顾问模型。两端注释逐字写「与核 `resolvePlanningModelParams` 的叠加语义同源：未配规划模型 ⇒ 按会话/顾问链取枚举」，把两条不同的链说成同一条。后果：未配规划模型时，强度档候选列的是顾问模型的枚举，而该档会被原样发给会话模型（核不按枚举校验），用户可能选到目标模型不支持的档位。 | 归属模型的回落链改为会话模型（与核 `resolvePlanningProvider` 同源），或明确写下「本控件候选只作提示、核不校验」并把 §5.7 的「同源」措辞改掉。 |
| 3 | thincoder-vscode/webview/settings-models.js（`refreshPlanningEffort`） | 🟡 | **首帧无枚举 ⇒ 强度档永不出现**：`refreshPlanningEffort` 首行 `document.getElementById("ag-planning-effort")?.closest(".key-field")` —— 面板首帧 `effortSelectView(planningEffortTarget(as), …)` 返回 null（规划/顾问模型无枚举）时该 select 根本不渲染，`wrap` 亦为 null ⇒ 早退。用户随后在规划槽选一个**有**枚举的模型，`refreshPlanningEffort(model)` 仍早退，强度档控件不会出现；只有关开面板重建 `agentCardHtml` 才补上。与 `refreshAdvisorEffort` 同形（顾问面同样早退），故是本批复制来的既有形态，但对「三端都提供配置界面」的用户要求而言，VSC 这一面在首帧无枚举时缺控件。 | 早退改为「无 wrap 亦按新模型重建该 key-field」（沿 `setRowModel`/`refreshRowEffort` 的插入形），或明确记录该面须重开面板才出控件。 |
| 4 | thincoder-cli/src/tui/cmd-config.mjs（`agent.planningNextMoves.reasoningEffort` 分支） | 🔵 | **强度档归属模型与另两端不同**：CLI 取 `ac.planningNextMoves?.model ?? agent.activeModel ?? agent.provider?.model ?? ""`（规划模型缺 ⇒ 会话模型），而 VSC/桌面取顾问模型（见 #2）。三端同一控件的候选归属模型不同源，`CONFIG.md` §5.7 的三端同键句未记这条差口；CLI 这一支反而是与核一致的那一支。 | 三端对齐到核的会话模型链（修 #2 时同轮），或把差口记进 §5.7。 |

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Unfixed | 批档编制「2.把server端也纳入吧。」· 需求档 F16「CLI `/config` 主菜单、VSC 设置面板 agent 卡、桌面设置页 agent 段三面同键同值域」· 设计档 §5.7「**server 端不在此键面**」· §4「用户批准」为空 |
| 2 | 🟡 | New | `settings-agent.js`「return as?.advisor?.model \|\| ""」· `settings-agent.mjs`「return advisorTargetOf(section)」· `planning-runner.mjs`「export function resolvePlanningProvider(agent, cfg) … if (!rawModel && !effort) return base」+「const out = { ...(agent?.modelParams ?? {}) }」 |
| 3 | 🟡 | New | `settings-models.js`「const wrap = document.getElementById("ag-planning-effort")?.closest(".key-field")」+「if (!wrap) return」· `settings-agent.js`「if (effView) html += `<div class="key-field">…<select id="ag-planning-effort">`」 |
| 4 | 🔵 | New | `cmd-config.mjs`「const planModel = ac.planningNextMoves?.model ?? agent.activeModel ?? agent.provider?.model ?? ""」对比 #2 两端的 advisor 回落 |

轮 5 复核：#1（规划槽挂载抛 `ReferenceError`，`raw` 越界）Fixed：`settings-models.js` 规划块「if (planSlot.dataset.value) planSlot.appendChild(clearBtn())」在位（`raw` 确只在 `for (const id of […])` 块内声明）；#2（`NAMED_FIELDS` 注释 28 键）Fixed：`settings-agent.mjs` 四处「三十键」在位，表体 30 条。
轮 4 复核：#2（VSC 强度档候选不随 pick 刷新）Fixed：`refreshPlanningEffort(model)` / `refreshPlanningEffort("")` 在位。
轮 3 复核：#1（VSC 规划模型槽清空不落盘）Fixed：`settings-agent.js`「return v === "" ? null : v」+ 写面「if (pn.model === null) fields.model = null」+ 播种面逐键 delete 在位。

VERDICT: changes-required

计数：🔴 1 · 🟡 2 · 🔵 1（共 4 条）。#1 为 🔴 必修；#2、#3 为必修（must fix before approval）。

### 轮次 7（评审子代理）

### 轮次 7（独立评审 · 全范围）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `thincoder-vscode/src/extension/settings.mjs` `agentSettings()` 的 `effortEnums` 只收 `s.consultModels` 与 `s.advisor?.model`——规划模型不在内 |
| 2 | 🔵 | New | `thincoder-vscode/webview/settings-models.js` `openModelMenu({ models: SS.getModels?.() ... })`（规划槽候选 = 激活渠单档） |
| 3 | 🔵 | New | `docs/batches/planning-model-surfaces.md` §5 轮 1 实施记录行「缺则回落 `advisorModel`」（轮 6 已改会话模型） |
| 4 | 🔵 | New | `docs/core/design/CONFIG.md` §5.7 写面句未载强度档归属模型回落链（三端实现 = 会话模型） |

VERDICT: pass
计数：🔴 0 · 🟡 1 · 🔵 3

### 轮次 8（评审子代理）

### 轮 2 核验（评审子代理）

| # | Orig# | File | Severity | Status | Notes |
|---|-------|------|----------|--------|-------|
| 1 | 1 | thincoder-vscode/src/extension/settings.mjs | 🟡 | Fixed | `effortEnums` 源列已含规划模型段：`[...(s.consultModels ?? []).map((m) => m.model), s.advisor?.model, planningModelSegmentOf(s.planningNextMoves?.model)]`。离线枚举面收口——首帧 `effortSelectView`→`effortEnumFor` 回退命中该键，规划模型非 consult/advisor 时强度档行不再缺席。 |
| 2 | 2 | thincoder-vscode/webview/settings-models.js | 🔵 | Accepted | 规划槽候选仍 = `models: SS.getModels?.() || []`（激活渠模型），未改。理由成立：与子代理/advisor 槽同形（先例一致），跨渠候选是独立增强、超本批范围；批档 §5 轮 4/轮 7 两处明记「接受现状」。关闭。 |
| 3 | 3 | docs/batches/planning-model-surfaces.md | 🔵 | Fixed | §5「实施记录」桌面行现写「缺则回落**会话激活模型**——与核 `resolvePlanningModelParams` 同源」，与同节轮 6 修复行及现码一致（旧「回落 `advisorModel`」已删）。 |
| 4 | 4 | docs/core/design/CONFIG.md | 🔵 | Fixed | §5.7 已增「**强度档候选的归属模型** = `model` 已配 ⇒ 该模型；缺 ⇒ **会话激活模型**（与核同源…**不是**顾问模型）。三端取同一判据（CLI `agent.activeModel` / 桌面 `section.activeModel` / VSC `slotData.activeModel`）」。 |
| 5 | (new) | thincoder-desktop/renderer/views/settings-agent.mjs | 🔵 | New | `NAMED_FIELDS` 表头注仍写「缺则回落 `advisorModel`」，与 `planningTargetOf` 的 `return str(section?.activeModel)` 相矛盾——轮 6 改码漏改此注释。非阻塞（源码注释卫生）。 |

证据指针：
- #1：`settings.mjs` `agentSettings()` 的 `effortEnums`；`settings-state.js` `effortEnumFor` 回退行 `return (SS.agentSettings?.effortEnums?.[modelId] || []).filter((x) => x !== "enabled")`。
- #2：`settings-models.js` `mountModelMenus` 规划槽 `openModelMenu({ … models: SS.getModels?.() || [] … })`。
- #3：`docs/batches/planning-model-surfaces.md` §5「实施记录」桌面行。
- #4：`docs/core/design/CONFIG.md` §5.7「强度档候选的归属模型」段。
- #5：`thincoder-desktop/renderer/views/settings-agent.mjs` `NAMED_FIELDS` 注释现文「强度档候选 = 该规划模型的 `effortEnum`（归属模型由 `planningTargetOf(section, fields)` 从」/「`agent.planningNextMoves.model` 字段取，缺则回落 `advisorModel`）。」；对照 `planningTargetOf` 体 `return str(section?.activeModel)`。

核过无发现项：F16（要求档 §2）三端同键同值域 + 三面可回继承——CLI `spreadPlan`/`delete next.model`、VSC `pn.model === null`/`fields.model = null`、桌面 `namedOut` 空选 ⇒ null ⇒ 删键，均相符；i18n 四词键 VSC `locales/{en,zh}.json` 与桌面 `renderer/i18n-views.mjs` 齐备；server 排除落档（§5.7「server 端不在此键面」逐字在案）。

VERDICT: pass
计数：新增 1（🔵，非阻塞）· 已修 3（#1 #3 #4）· 关闭 1（#2，理由成立）· 未解决 0

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施记录（2026-12-06）

**三端界面（model + reasoningEffort 各一控件）**：

- CLI `thincoder-cli/src/tui/cmd-config.mjs`：主菜单 +2 项（`agent.planningNextMoves.model` / `.reasoningEffort`）；两个 handler（`pickModelForSlot()` 槽选择器 / `specForModel(planModel).reasoningEffortEnum` 强度档 picker）；view 行补两键现值。写经 `saveProxy` + `spreadPlan`（沿用本文件已有的摊开面）。
- 桌面 `thincoder-desktop/renderer/views/settings-agent.mjs`：`NAMED_FIELDS` +2 行（`kind:"model"` / `kind:"effort"`）；`effortFaceOf` + `planningTargetOf`（path-aware 强度档归属模型，优先取已配规划模型、缺则回落**会话激活模型**——与核 `resolvePlanningModelParams` 同源）；`effortOptions` 收 target 参数。写径**零改**——`mount-settings-segments-agent.mjs` 的 `namedOut` 已对 `model`/`effort` 两型做「空选 ⇒ null ⇒ 删键」，核 `_checkKnownKeyValue` 对 null 放行。
- VSC `thincoder-vscode/webview/settings-agent.js`：`agentCardHtml` +2 控件（`planning-model-slot` / `ag-planning-effort`）+ `planningEffortTarget` / `planningEffortPayload` 两 helper + payload 两字段 + `EDIT_FIELDS` 接线；`settings-models.js` 的 `mountModelMenus` 注册规划模型槽；`src/extension/settings-panel-write.mjs` 的 `planningNextMoves` 分支 + `model` / `reasoningEffort`（空串不回写）。

**i18n**：VSC `locales/{zh,en}.json` + 桌面 `renderer/i18n-views.mjs` 各补 4 词键（`settings.planningModel` / `.planningModelHelp` / `.planningEffort` / `.planningEffortHelp`）。

**文档同轮**：`docs/core/design/CONFIG.md` §5.7（端面现状句 + 写面句 + 值域句）、`docs/vsc/design/SETTINGS.md` §3、`docs/desktop/design/SETTINGS.md` §2。CLI 无逐项落点（`TUI-COMMANDS.md` 只说「`/config` 管理配置」），归 §5.7 三端句覆盖。

**验证读数**：
- 新单测 `docs/batches/planning-model-surfaces.unit.test.mjs` **3/3 pass**（核闸收/拒/null；VSC 写面形判；桌面具名表两行）。
- 既有相关测试：`test/integration/context-caps-config.test.mjs` 3/3、`thincoder-vscode/test/2026-11-06-vsc-settings-*.test.mjs` 3/3、`test/integration/tiny-mode.test.mjs` 7/7 —— 全绿，零回归。
- `node --check` 六档全 OK。`doc_check gate` PASS。
- **未跑集成测试** —— 集成验收归收口运行。

### 评审响应（轮 1 · changes-required）

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🔴 VSC 规划模型槽选了不落盘 | **Fixed** | `fireAgentSave()` 只派 `consult-rows-changed`，其监听者发 `SLOT_FIELDS`（不含 `planningNextMoves`）⇒ 静默不保存。改为规划槽自派 `planning-model-changed`，`settings-agent.js` 监听发 `autoSaveAgent(["planningNextMoves"])` |
| 2 | 🔴 用户明示的 server 端未纳入且无裁定落档 | **Escalated** | 见下方「待用户裁决」——server 不跑规划步，是否纳入需用户定 |
| 3 | 🟡 CLI 规划模型无法回「继承会话」 | **Fixed** | model handler 前置菜单加 `inherit` 项（与 effort 的 `__inherit__` 同形），`delete next.model` |
| 4 | 🔵 桌面注释点名不存在符号 | **Fixed** | 注释改为 `planningTargetOf(section, fields)` / 字段 `agent.planningNextMoves.model` |
| 5 | 🟡 §5.7 端面句与 CLI 可达面不符 | **Fixed** | 随 #3 修复自然成立——CLI model/effort 两键均可回「继承会话」 |

### 待用户裁决（评审 #2）

用户原话「2.把 server 端也纳入吧。」与实况冲突：`thincoder-server` **不跑规划步**——`chat.mjs:601` 是简单工具调用 `for(;;)`，第 567 行注释逐字「服务端配置面没有 `agent` 段」；全仓 `grep planningNextMoves|runPlanningStep|planning-runner` 于 `thincoder-server/` **零命中**；规划步只活在 `thincoder-core/agent/turn-loop.mjs:104,248`（CLI/桌面/VSC 三端共用的环）。给 server 配规划模型 = 配一个它永不执行的步骤。**本批只落 CLI/桌面/VSC 三端，server 取用户裁决前不落。**

### 评审响应（轮 2 · changes-required）

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🔴 server 端未纳入且无裁定落档 | **Escalated（待用户裁定）** | 见「待用户裁决」——同轮 1 #2，未变 |
| 2 | 🟡 VSC 规划强度档回不到「继承会话」 | **Fixed** | `planningEffortPayload` 改 `—`/空 ⇒ `null`（**删键**，非 `""`）；写面 `null` 键在 `{...prev}` 合并后逐键 `delete`，避免盘上留 `reasoningEffort: null` |
| 3 | 🟡 VSC 规划模型槽初挂载不渲染 ✕ | **Fixed** | 规划槽改自建按钮 + ✕（按 `dataset.value` 判有无），不再走 `mountSlot` 的 `if (onClear && provider && model)`（本槽 provider 恒空 ⇒ 永不出 ✕）；✕ 保存走 `planning-model-changed` 而非 `fireAgentSave` |
| 4 | 🟡 需求档无规划模型/强度条目 | **Fixed** | `docs/core/requirements/CONFIG.md` §2 增 F16（键面 + 三端 UI + 空 = 继承 + 三面可回继承） |

**轮 2 复跑读数**：单测 5/5 pass（含 VSC refill 回归）；`node --check` 三档 OK。

### 评审响应（轮 3 · changes-required）

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🔴 VSC 规划模型槽清空不落盘 | **Fixed** | 轮 2 只修了 `reasoningEffort`，`model` 漏网。现 webview 空槽 ⇒ `model: null`；写面 `pn.model === null` ⇒ `fields.model = null` ⇒ 播种面逐键 `delete` |
| 2 | 🟡 桌面规划强度档会写 `none` 字面值 | **Fixed** | `effortOptions` 加 `withNone` 参：advisor 传 `true`（保留 off 形特值）、规划传 `false`（核 `resolvePlanningModelParams` 按字面叠加，无 off 形接线；与 VSC `effortSelectView` 同面） |
| 3 | 🟡 强度档未渲染时被当作显式删除 | **Fixed** | 沿 advisor 面 `...(advEffortEl ? {...} : {})` 守卫：select 未渲染 ⇒ 不发 `reasoningEffort` 字段（缺席 ≠ 清空） |
| 4 | 🟡 §5.7「空串不回写」与 F16「清空 = 删键」矛盾 | **Fixed** | §5.7 写面句改为「`model` / `reasoningEffort` 清空 = 删键（`null` ⇒ 回继承）」 |
| 5 | 🔵 现状句未指向 server 段 | **Fixed** | 现状句补「此处的「三端」不含 server（见下方『server 端不在此键面』）」 |

**轮 3 复跑读数**：单测 4/4 pass（新增 ④ model null 删键 / ⑤ 桌面规划档无 `none`）；VSC refill + empty-no-write 回归 3/3 pass；`node --check` 三档 OK；`doc_check gate` PASS。

### 评审响应（轮 4 · changes-required）

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🔴 server 端未纳入且无裁定落档 | **Escalated（待用户裁定）** | 见 §1 上抛项——同一发现在轮 1–4 反复出现，根因是「server 不跑规划步」这条事实需要用户点头才能落成排除裁定 |
| 2 | 🟡 VSC 规划强度档候选不随模型 pick 刷新 | **Fixed** | 新增 `refreshPlanningEffort(model)`（沿 `refreshAdvisorEffort` 同形）；规划槽 `onPick` / `onClear` 调用它重建 select |
| 3 | 🔵 规划模型选择器只列激活渠道模型 | **接受现状** | 与子代理槽同形（先例一致）；「跨渠道出候选」是独立增强，超本批范围 |
| 4 | 🔵 规划槽 `raw` 一次性捕获（再开菜单预选旧值） | **Fixed** | click 闭包内改读 `planSlot.dataset.value` 现值，不再用挂载时捕获的 `raw` |

**轮 4 复跑读数**：单测 4/4 + VSC refill + empty-no-write = **6/6 pass**；`node --check` OK；`doc_check gate` PASS。

### 评审响应（轮 5 · changes-required）

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🔴 规划槽挂载抛 `ReferenceError`（`raw` 越界），连带打断 consult/advisor 槽挂载 | **Fixed** | 行 137 `if (raw)` 改 `if (planSlot.dataset.value)`（`raw` 属 `for` 块作用域，本块不可见）。**新增真挂载测试** `thincoder-vscode/test/2026-12-06-vsc-planning-model-slot.test.mjs`（happy-dom，`assert.doesNotThrow(mountModelMenus)` + 出钮/出 ✕）——这条能拦住该类回归，只读的 node 测试看不到 |
| 2 | 🔵 `NAMED_FIELDS` 表 30 行、注释四处写「二十八键」 | **Fixed** | 四处改「三十键」（实测表体 30 条） |

**轮 5 复跑读数**：挂载测试 1/1 pass；批单测 4/4 pass；`node --check` 全绿。

**过程教训（值得记）**：轮 4 我修 `raw` 闭包捕获时把 `const raw` 移出了本块，却漏改 `if (raw)` 的引用——**用了未确认作用域的变量**。node 侧测试全绿（它们不经 webview 挂载），是评审读源码抓到的。已补真挂载测试作为拦截网。

### 评审响应（轮 6 · changes-required）

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🔴 server 端未纳入且无裁定落档 | **Escalated（待用户裁定）** | 见 §1 上抛项 + 下方「待用户裁决」 |
| 2 | 🟡 VSC/桌面强度档归属模型回落链与核不同源（注释称「同源」不成立） | **Fixed** | 核实：核 `resolvePlanningModelParams` 未配规划模型时把 effort 叠加到 `agent.modelParams` ⇒ 生效模型 = **会话模型**（非顾问模型）。两端改回落**会话激活模型**：桌面 `planningTargetOf` ⇒ `section.activeModel`（`settings.mjs` 新增该字段 = `modelSegmentOf(settings.model.current)`）；VSC `planningEffortTarget` ⇒ `as.activeModel`（`agentSettings()` 新增 = `slotData.activeModel`）；注释改「与核同源」 |
| 3 | 🟡 VSC 首帧无枚举 ⇒ 强度档永不出现 | **Fixed** | `refreshPlanningEffort` 早退改补建：无 `ag-planning-effort` 时按新模型在规划模型槽后插入 key-field 行（沿 `refreshRowEffort` 插入形） |
| 4 | 🔵 强度档归属模型三端不同源（CLI 取会话模型） | **Fixed（随 #2）** | CLI 早已取会话模型（`agent.activeModel`）；#2 修后三端 + 核一致 |

**轮 6 复跑读数**：批单测 4/4 + VSC 挂载 1/1 = **5/5 pass**；`node --check` 五档 OK；`doc_check gate` PASS。
**基线对照**：`work-mode-renderer.test.mjs` 为**改前既存失败**（`file:///D:/rc/subblocks/state.mjs` 路径坏，与本次改动无关）——stash 掉本批桌面改动后复跑仍红，取证在案。

### 评审响应（轮 7 · pass + 3 项非阻塞）

评审 **VERDICT: pass**。另三条非阻塞项，一并处理：

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🟡 VSC `effortEnums` 离线枚举面缺规划模型 ⇒ 首帧强度档行整行缺席 | **Fixed** | `agentSettings()` 的 `effortEnums` 源列增 `planningModelSegmentOf(s.planningNextMoves?.model)`（沿既有两列的同一行形） |
| 2 | 🔵 规划模型候选只列激活渠道 | **接受现状** | 与子代理槽同形（先例一致）；跨渠增强属独立事项 |
| 3 | 🔵 §5 轮 1 实施记录行的「回落 `advisorModel`」与现码不符 | **Fixed** | 该行改为「回落**会话激活模型**——与核同源」 |
| 4 | 🔵 §5.7 未记强度档归属模型回落链 | **Fixed** | §5.7 增「**强度档候选的归属模型**」段（点名核 `resolvePlanningModelParams` 叠加到 `agent.modelParams` ⇒ 生效模型 = 会话模型；三端取同一判据） |

**轮 7 复跑读数**：单测 4/4 + VSC 挂载 1/1 + 两 VSC 回归 = **7/7 pass**；`node --check` OK；`doc_check gate` PASS。

### 收口前终态

- **server 裁定落档**：用户 2026-12-06 裁定「跳过、记技术债」。台账 **#166**（`tech_todo` · 条件触发 · 续起 = server 端接入规划步时）已建；设计档 §5.7「server 端不在此键面」段在案。
- **评审收敛**：轮 7 **VERDICT: pass**（唯一遗留 🔵 注释卫生项已修）。累计 7 轮评审，修复：VSC 规划槽静默不保存 / 清空不落盘 → 规划槽挂载 `ReferenceError` 回归 → 强度档候选不刷新 → 归属模型回落链错误 → 离线枚举缺口。
- **测试**：批单元测试 `docs/batches/planning-model-surfaces.unit.test.mjs`（4 条）+ `thincoder-vscode/test/2026-12-06-vsc-planning-model-slot.test.mjs`（1 条，真挂载拦截网）；回归 `vsc-settings-refill` / `vsc-settings-empty-no-write` / `context-caps-config` / `tiny-mode` 全绿。**未跑集成测试**（归收口运行）。
- **基线说明**：`work-mode-renderer.test.mjs` 为改前既存失败（`file:///D:/rc/subblocks/state.mjs` 路径坏），stash 对照取证在案，与本批无关。

## §6 验证与收口（父代理）
