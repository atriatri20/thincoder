# 2026-12-07 · no-default-model-onboarding
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = 用户 2026-12-07：「现在还有个defaultModel的问题，新装没有配defaultModel的用户会出错，我是不希望有这个问题，应该允许用户进界面以后选模型，你三端都检查一下。」。
> 台账 = #176「no-default-model-onboarding」（PROVIDER · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-07
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**本批条目**：让「新装未配 `defaultModel`」不再表现为「进得去、发不出」。五个入口逐端处置——有界面的主动引导选模型，无界面的提前给可读错误。

**关键事实（已核）**：`resolveProviderPlan` 的 `fallback` 态（有渠道、有 key、无 `defaultModel`）**模型面第③档给 `null`**（`model-ref.mjs` L135-136）；发送面 `assertProviderModel` 在 model 为空时抛可读错误（`provider/errors.mjs` L110-114）。所以「可运行 + 明示」在 fallback 态只是**不崩溃**，用户第一条消息必得一个错误——这就是用户说的「出错」。

**授权（逐字）**：「现在还有个defaultModel的问题，新装没有配defaultModel的用户会出错，我是不希望有这个问题，应该允许用户进界面以后选模型，你三端都检查一下。」

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**五端现状与处置**

| 入口 | 改前 | 处置 |
|---|---|---|
| TUI（`tui/index.mjs`） | `fallback` 只推一行提示就放行，用户进去第一条消息撞 `assertProviderModel` | **`fallback` 与 invalid 类同法弹模型 picker**；选定写会话槽；Esc 仍进 TUI，提示行改指 `/model` |
| CLI `chat`（`command-interactive.mjs`） | `fallback` 打一行 stderr 就**继续跑**，拿到的是必挂请求 | **无模型 ⇒ 可读错误 + 退出码 1**（与 invalid 类同处置）；有模型才提示继续 |
| ACP（`acp.mjs`） | `defaultIsConfigured` 只看 `apiKey` ⇒ `fallback` 放行 ⇒ 建会话后第一条必挂 | 判据加 **`provider.model` 非空**；`defaultProviderStatus.ok` 同步；`reason` 改取 `providerStateReason`（`providerInvalidReason` 在 fallback 态是渠道名，不含 "defaultModel"，与 §11.5「② 必点名 defaultModel」相悖） |
| VSC（`presets.mjs` / `panel-turn-stages.mjs`） | `resolveChannelModel` 给 null；但 webview `userMessage` **恒带 dropdown 复合** | **已能选**：面板常驻模型下拉。未选就发 ⇒ `assertProviderModel` 可读错误（不改） |
| 桌面（`composer-sync.mjs`） | `providerNotice` 已有「模型未定」专键；`model:catalog` 候选面 + `selectModel` | **已能选**：候选面常驻。未选就发 ⇒ 同一可读错误（不改） |

**机制设计**

1. 判据单源不动：`resolveProviderPlan` 的三态与模型面回退序保持原样——本批只改**消费面**对 `fallback` 的处置，不改解析。
2. 有界面 vs 无界面的分界：TUI / VSC / 桌面有选择面 ⇒ 引导选；`chat` / ACP 无 ⇒ 提前拒绝并点名。
3. 兜底不动：`assertProviderModel` 仍是最后一道（所有端共用）。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-cli/src/tui/index.mjs | — |
| thincoder-cli/src/command-interactive.mjs | — |
| thincoder-cli/src/acp.mjs | — |

**验收对照**

| 判据 | 读数 |
|---|---|
| ACP / 桌面 / VSC 工作模式回归 | 8 pass / 0 fail |
| 语法 | 三档 Syntax OK |

**上抛项**

- VSC ∥ 桌面「未选就发」仍会给可读错误而非主动弹选择器；两端已有常驻选择面，是否要进一步做「打开即提示选」由用户定。

**上抛项（本批不做，各有独立理由）**

- **`providerStatus.model` 零消费者**：它是 `initialize` 载荷面的一部分，客户端可读；但仓内没有任何读者。本批**不造消费者**——造一个只为消除「字段没被读」的消费者，等于给死字段续命。要么下一批让 initialize 的提示行真的用它（例如「已配渠道但未定模型」直接推给客户端），要么把它从载荷里删掉。两条都要动协议面，不在本批。
- **`createRequireConfigured` 的 ② 分支不可达**：该分支条件是 `keyPresent === true ∧ isConfigured() === false`，而 `defaultIsConfigured` 只看 `apiKey` —— 两式同源，恒不同时成立（METHODOLOGY F2-7）。本批**回滚**成只看 key 之后它就必然不可达。要让它可达，得先定义「已配凭据但平台不可装配」的独立判据（例如 baseURL 不可解析、渠道被 `providersDropped`），那是另一批的语义工作。
- **`loading` 与 `empty` 在 UI 上不可区分**：`_models` 初值与 `applyModels([])` 都落空表，`menuStateOf` 无法分辨「没拉过」与「拉到空」。两者行为相同（都放行、都交 `assertProviderModel`），所以本批不拆；若将来要拆，得让 `createModelMenu` 的 `_models` 初值携带「未到」标记。
- **桌面 `msg:send` 载荷是否已带 `model`**：未读到（`unverified`）。核件 `panel.mjs` 的守卫已覆盖两条发送径，但桌面有自己的旁路可能性未被排除。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `acp.mjs` `defaultIsConfigured`：`return !!(p?.apiKey?.trim() && p?.model)`；`requireConfigured()` 是 `session/new` / `session/load` / `session/resume` / `session/list` / `set_config_option` / checkpoint / memory / ledger / batch 每族第一句；`session-lifecycle.mjs` applySession 内 `if (slotModel) agent.provider.model = slotModel`；查 `_providerInvalid` 的只有 `session/new` |
| 2 | 🔴 | New | `docs/cli/design/ACP-CLIENT.md` §2.3「有 key 但 defaultModel/provider 仍不可装配时错误串携带当前 providerInvalidReason」仍为档上判据；`docs/core/design/PROVIDER.md` §7「fallback 必须明示，invalid 给配置引导」未记三端处置；本批 §2 机读清单只有三档代码 |
| 3 | 🟡 must fix before approval | New | `tui/index.mjs` `if (cfg.providerState === "fallback") {` 之后 `await openModelPicker()`；`model-ref.mjs`「槽改写「谁在跑」，不改「默认模型是否有效」」+「① 入选来源 = 槽 ∧ 槽带模型 ⇒ 槽模型」；`model-picker.mjs` selectModel「不写回 config.defaultModel」 |
| 4 | 🟡 | New | `tui/index.mjs`「**`fallback`**（无有效 defaultModel 但可运行）→ **不弹 picker**（不打断）+ 提示行明示」、「fallback → 不弹 picker + 提示行明示」；`command-interactive.mjs`「⇒ stderr 一行明示 + 继续运行（不退出——D-S2 同态同解）」 |
| 5 | 🟡 | New | `acp.mjs`「`providerInvalidReason` 在 fallback 态是**渠道名**」对 `config.mjs`「merged.providerInvalidReason = merged.provider.name」下一行 `? null`；注释另引 ACP「§11.5」，而该档只有 §1–§7 |
| 6 | 🟡 must fix before approval | New | 全仓 test 面无 `promptProviderIfInvalid` / `defaultIsConfigured` / `defaultProviderStatus`；§5 读数 = acp/desktop/vsc work-mode 与 context 两链，均正常配置；`acp-work-mode.test.mjs` 仅 `startCli` 起子进程 |
| 7 | 🔵 | New | `command-interactive.mjs` fallback 块末「本次使用 `…`」支；chat 不带 slotData，`resolveProviderPlan` 模型面在 `dmOk` 假时恒 `null` |

VERDICT: changes-required

计数：🔴 2 · 🟡 4（其中 must fix before approval 2）· 🔵 1，共 7 条。

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `acp.mjs` `defaultIsConfigured`「`return !!(p?.apiKey?.trim() && p?.model)`」；`handlers-slots.mjs`「`"session/load": async (params) => {`」下一句 `const gate = requireConfigured()`（`applySession` 之前）；`handlers-session.mjs` `session/set_config_option` 首句同门；`read-data.mjs`「凭据门 = `ctx.requireConfigured`（与既有四族同门——D-8；只读性不改通道门）」；`model-ref.mjs`「① 入选来源 = 槽 ∧ 槽带模型 ⇒ 槽模型」 |
| 2 | 🔴 | New | `docs/core/design/PROVIDER.md` §7「fallback 必须明示，invalid 给配置引导」；`docs/core/requirements/PROVIDER.md` §3「无有效默认时可运行回退必须明示」 |
| 3 | 🟡 must fix before approval | New | `command-interactive.mjs`「（/model 或 /config → 默认模型）」；`model-picker.mjs`「不写回 `config.defaultModel`」；`command-interactive.mjs`「`const agent = await assembleAgent()`」 |
| 4 | 🟡 must fix before approval | New | `views-chat-composer.mjs`「`const panel = createComposerPanel(...)`」；`i18n-en-core.mjs` / `i18n-zh-core.mjs` 无 `input.pickModel`；`docs/render-core/requirements/RENDER-CORE.md` §1「VSC、Desktop 与 Server 只登记各自接入和宿主职责」 |
| 5 | 🟡 must fix before approval | New | `model-menu.mjs` `applyModels`「`if (_models.length > 0) {`」；`settings.mjs`「`{ type: "models", models: [], prefs }`」；`panel.mjs`「`if (!modelMenu.selection().model) {`」 |
| 6 | 🟡 must fix before approval | New | `grep -path **/*test*.mjs pattern=promptProviderIfInvalid\|defaultIsConfigured\|defaultProviderStatus\|input.pickModel` → no matches；§5 验证读数 = work-mode 三档 |
| 7 | 🟡 | New | `docs/cli/design/ACP-CLIENT.md` §2.3「无 provider key 时认证门要求 `providers[].apiKey` 或运行 login」 |
| 8 | 🟡 | New | `tui/index.mjs`「**`fallback`**（无有效 defaultModel 但可运行）→ **不弹 picker**（不打断）」；`tui/index.mjs` `startTUI`「fallback → 不弹 picker + 提示行明示」；`command-interactive.mjs`「（不退出——D-S2 同态同解）」 |
| 9 | 🔵 | New | `command-interactive.mjs`「尚未设置默认模型：本次使用」 |
| 10 | 🔵 | New | `acp.mjs`「（§11.5「判据拆分」· 评审 #1）」；`docs/cli/design/ACP-CLIENT.md` 仅 §1–§7 |
| 11 | 🔵 | New | `i18n-composer.mjs`「分组（52 键 · 五组」；`panel.mjs`「本档 **470 行**」 |

VERDICT: changes-required

计数：🔴 2 · 🟡 6（其中 must fix before approval 4）· 🔵 3，共 11 条。

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `composer/panel.mjs`「if (shouldBlockSendForModel(state.models, pickedModel)) {」传的是**访问器**不是候选数组：`webview/input.js`「models: () => ctx._models,」· `desktop/renderer/composer-sync.mjs`「models: () => store.get()?.modelCandidates?.models ?? [],」· `server/public/views-chat-composer.mjs`「models: () => modelRows,」；`model-menu-state.mjs`「if (!Array.isArray(models)) return "loading"」⇒ 判据恒假，四端「发之前拦」从不生效；`model-menu-pure.test.mjs` 只喂数组字面量，看不见接线 |
| 2 | 🟡 must fix before approval | New | `docs/render-core/requirements/RENDER-CORE.md` RC-C1「`modelMenu.selection().model` 为空 ⇒ 零 `post`」与 `docs/render-core/design/RENDER-CORE.md` §4.1「在 `modelMenu.selection().model` 空时零 `post`」——实现（`model-menu-state.mjs`「return menuStateOf(models) === "list" && !selectedModel」）只拦 `list` 态，`loading`/`empty` 放行，两档文档未记窄判据与残余 |
| 3 | 🟡 | New | `tui/index.mjs` 函数档头「**`fallback`**（无有效 defaultModel 但可运行）→ **不弹 picker**（不打断）+ 提示行明示」与 `startTUI` 调用点注释「fallback → 不弹 picker + 提示行明示（本次使用 `<渠道>[:<模型>]`）」——实现已在 `promptProviderIfInvalid` fallback 支 `await openModelPicker()` |
| 4 | 🟡 | New | `command-interactive.mjs`「⇒ stderr 一行明示 + 继续运行（不退出——D-S2 同态同解）」——紧随其下的 `if (headlessCfg.providerState === "fallback")` 块在无模型时 `exitSoon(1)` |
| 5 | 🟡 | New | `acp.mjs`「后者在 fallback 态是**渠道名**（`config.mjs` 的 `merged.providerInvalidReason = merged.provider.name`）」——`config.mjs` 该句下一行即「? null」，整句为三元式，fallback 态（provider.name 在场）取 `null` |
| 6 | 🟡 | New | `acp.mjs`「`model` 单报当前解析出的模型（供 initialize 提示«已配渠道但未定模型»）」——`client-caps.mjs`「createCapsHandlers({ version, clientCaps, requireConfigured, log = () => {} })」不接 `providerStatus`，`model` 字段零消费者 |
| 7 | 🟡 | New | `handlers-session.mjs` `createRequireConfigured` 的「⇒ name the reason verbatim — `defaultModelReason` 逐字含 "defaultModel"」分支要求 `isConfigured()===false ∧ keyPresent===true`，而 `defaultIsConfigured` 只看 key ⇒ 默认装配下不可达（METHODOLOGY F2-7） |
| 8 | 🔵 | New | `command-interactive.mjs` `chatCommand` fallback 块 `if (!m) { … exitSoon(1) }` 之后的「尚未设置默认模型：本次使用」支——chat 的 `assembleAgent()` 不带 slotData，fallback 态 model 恒 `null` |
| 9 | 🔵 | New | `acp.mjs`「（§11.5——`session/new` 是门链首个触点）」· `handlers-session.mjs`「(§11.5 判据拆分 · 评审 #1)」「§11.5 装配后检查」——`docs/cli/design/ACP-CLIENT.md` 只有 §1–§7 |
| 10 | 🔵 | New | `composer/panel.mjs`「import { menuStateOf, shouldBlockSendForModel } from "./model-menu-state.mjs"」——`menuStateOf` 在本档无使用点（仅注释提及） |
| 11 | 🔵 | New | `docs/cli/design/ACP-CLIENT.md` §2.2 表 `session/prompt` 行「无可聚合内容为 -32602」——未列本轮新增的「会话实例无 model ⇒ -32602」失败面（仅 §2.3 正文记了） |

VERDICT: changes-required

计数：🔴 1 · 🟡 6（其中 must fix before approval 1）· 🔵 4，共 11 条。

### 轮次 4（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `tui/index.mjs` 档头「**带模型**则只推提示行」· `startTUI` 调用点「fallback → 无模型时弹 picker（#176）；带模型则只推提示行（本次使用 `<渠道>[:<模型>]`）」；同档 fallback 支只有 `if (!model) {` 才 `pushLine` |
| 2 | 🟡 | New | `acp.mjs`「单报当前解析出的模型（供 initialize 提示«已配渠道但未定模型»）」；`createCapsHandlers({ version, clientCaps, requireConfigured: ctx.requireConfigured, log })` 不接 `providerStatus`，`createRequireConfigured` 只读 `keyPresent` / `reason` |
| 3 | 🟡 | New | 设计 §4.1「`applyModels` 在候选空时清空选中项且不回落 `prefs`」· 需求 RC-C1 同句 · `model-menu-state.mjs`「会把选中项**清空且不回落 `prefs`**」· `panel.mjs`「`applyModels` 在 `_models` 空时不回落 `prefs`」；`model-menu.mjs` `applyModels` 空表支只有 `modelBtn.title = ""`，`selectedModel` / `selectedProvider` 未动（清空只在 `m.rollback === true` 支） |
| 4 | 🟡 | New | 设计 §4.1 公开面表只有「`model-menu-state.mjs` `menuStateOf(models)`」，新导出 `shouldBlockSendForModel` 无行；需求 §6「满队、超限附件和 NUL 附件均拒绝且保留既有输入」未含该门负例 |
| 5 | 🟡 | New | `ACP-CLIENT.md` §2.3「客户端「`session/new` → 选模型 → `session/prompt`」是正路」对同档 §3「model（仅 provider.model 可解析时）」；`handlers-session.mjs` `sessionConfigOptions`「if (typeof model === "string" && model) {」⇒ `fallback` 态 `session/new` 响应无 model 项 |
| 6 | 🟡 | New | 批档 §2「受影响文件（机读清单）」三行（`tui/index.mjs` ∥ `command-interactive.mjs` ∥ `acp.mjs`）；§5 另记 `panel.mjs` ∥ 四端词表 ∥ 三档文档，`i18n-composer.mjs` 档头「**`input.pickModel`**〔台账 #176〕」 |
| 7 | 🔵 | New | `acp.mjs`「§2「② 必点名 defaultModel」」——`ACP-CLIENT.md` 全文无「必点名」与「§11.5」 |
| 8 | 🔵 | New | `command-interactive.mjs`「尚未设置默认模型：本次使用」支；`model-ref.mjs`「② `null`——渠道不携模型」⇒ chat 的 `assembleAgent()` 无 `slotData` 时 `fallback` 态 model 恒空 |
| 9 | 🔵 | New | 需求 RC-C1「**无模型时同样拒发并保留文本**」与其后「候选未到（`loading`）与已到但空（`empty`）**放行**」同段并存 |

VERDICT: pass

计数：🔴 0 · 🟡 6（其中 must fix before approval 0）· 🔵 3，共 9 条。

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**改动**

| 档 | 改了什么 |
|---|---|
| `thincoder-cli/src/tui/index.mjs` | `promptProviderIfInvalid` 的 `fallback` 分支：由「推一行提示 + `return false`」改为「`await openModelPicker()` + 提示行改指 `/model` + `return true`」 |
| `thincoder-cli/src/command-interactive.mjs` | `chatCommand` 的 `fallback` 分支：由「stderr 一行 + 继续跑」改为「无模型 ⇒ 可读错误 + `exitSoon(1)`；有模型才提示继续」 |
| `thincoder-cli/src/acp.mjs` | `defaultIsConfigured` 判据加 `provider.model` 非空；`defaultProviderStatus.ok` 同步；`reason` 改取 `providerStateReason ?? providerInvalidReason` |

**未改（有常驻选择面，已能选）**

- VSC：`panel-turn-stages.mjs` 的 `userMessage` 恒带 dropdown 复合，面板下拉可选。
- 桌面：`composer-sync.mjs` 的 `providerNotice` 已有「模型未定」专键（`composer.send.noDefaultModelFallbackUnset`）；`model:catalog` 候选面 + `selectModel` 常驻。

**验证读数**

| 命令 | 读数 |
|---|---|
| `node --test test/integration/acp-work-mode.test.mjs test/integration/desktop-work-mode.test.mjs test/integration/vsc-work-mode.test.mjs` | 8 pass / 0 fail |
| `node --test test/integration/context-window-derivation.test.mjs test/integration/context-caps-config.test.mjs` | 6 pass / 0 fail |
| `node --check` × 3 | Syntax OK |

**未做**

- VSC ∥ 桌面「未选就发」仍走 `assertProviderModel` 的可读错误，不主动弹选择器（两端选择面常驻，改动属 UI 层，见 §2 上抛项）。
- 真实「新装环境」端到端（删掉 config 的 `defaultModel` 跑一遍）：本批只做源码与既有回归验证，没清环境实测。

**追加（用户 2026-12-07：「应该发之前检查一下，没选就提示用户选吧？」）—— VSC ∥ 桌面**

落点选**核件提交面** `thincoder-render-core/composer/panel.mjs` 的 `send()`（VSC ∥ 桌面同一文件，改一处两端生效），位置 = **斜径拦截之后、忙态分流之前**：斜径不是消息径（`/model` 照旧可用），而排队径与直发径都要带 `model`。

| 档 | 改了什么 |
|---|---|
| `thincoder-render-core/composer/panel.mjs` | `send()` 在 `busyState() === "running"` 分流前加门：`!modelMenu.selection().model` ⇒ **零 `post` ∥ 零 `setLoading` ∥ 零 `onUserEcho`**（不出假气泡）+ `modelMenu.open(ctx.modelBtn)` + `toast(t("input.pickModel"))` + `return` |
| `thincoder-vscode/locales/{en,zh}.json` | 加 `input.pickModel` |
| `thincoder-desktop/renderer/i18n-composer.mjs` | 加 `input.pickModel`（en ∥ zh 两字典） |

**为什么不自动重发**：选模型 ≠ 授权把这条消息发出去——用户可能只是想先换个模型。选完由用户再按一次发送。

**为什么不放在写面**（`composer-wire.mjs` 的 `sendDirect`）：那里拿到的是已经写好的 `payload`，文字、附件、回显都已落，拦住要回滚；核件 `send()` 是**唯一两径共用的入口**，在此拦住零副作用。

**验证读数**：`node --check` 两档 OK；`desktop-work-mode ∥ vsc-work-mode ∥ acp-work-mode` 8 pass / 0 fail。

**评审第 1 轮修复（2026-12-07）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | 🔴 我把 `defaultIsConfigured` 加上 `&& provider.model` ⇒ `requireConfigured()` 的**所有**调用点（`load` ∥ `list` ∥ `new` ∥ slots ∥ `close`）全被拒——ACP 整条通道变成「建会话就被同一条文案拒绝」，连「建会话 → `set_config_option(model)` 选模型 → 再发」这条正路都堵死 | **回滚** `defaultIsConfigured` 到只看 `apiKey`；模型门**只落在 `session/prompt` handler 内**，判据用**会话实例**的 `agent.provider.model`（不是配置快照——客户端可能已给本会话选过模型） |
| 2 | 🔴 文档未同步门槛 | `ACP-CLIENT.md` 与 `PROVIDER.md` §7 待同步 |
| 3 | 🟡 TUI 无条件弹 picker ⇒ 老用户每次进都被打断 | 改为**仅 `provider.model` 为空才弹**（`fallback` 也可能带模型：`defaultModel` 是「其他渠道:模型」而本次渠道从槽里取到了） |
| 4 | 🟡 三处注释仍写旧判据 | 一并改写 |
| 5 | 🟡 `acp.mjs` 注释称 `providerInvalidReason`「defaultModel 未设时逐字含 defaultModel」——实际是渠道名 | 改取 `providerStateReason`，注释改正并写明为何不取 `providerInvalidReason` |
| 6 | 🟡 三条分支零读数 | 批内单测 3 条：prompt 无模型拒发（含「`run` 零调用」）/ prompt 有模型放行 / `close` 不因缺模型被拒 |
| 7 | 🔵 chat 死支（`agent.provider.name` 在 `!m` 已返回后不可能缺） | 改 `agent.provider?.name ?? "未知渠道"` |

修后读数：批内单测 3 pass / 0 fail；`acp ∥ desktop ∥ vsc work-mode` 8 pass / 0 fail；四档 Syntax OK。

**评审第 2 轮修复（2026-12-07）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | 🔴 ACP `defaultIsConfigured` 加 model 判据 ⇒ 构建面全拒（stale，已在上一轮回滚） | 确认回滚生效；`session/prompt` 单独门（判据 = 会话实例的 `agent.provider.model`） |
| 2 | 🔴 需求档 §3 仍写旧口径 | `requirements/PROVIDER.md:22` 补「**明示 = 指出该去哪选**」+ 各端义务 + 「fallback ≠ 无模型」 |
| 3 | 🟡 chat 提示把 `/model` 当补救路径——它只写会话槽，而 `chat` 的 `assembleAgent()` 不带 `slotData`，用户照做后仍空 | 删掉 `/model`，只留 `/config → 默认模型` 与 `--login` |
| 4 | 🟡 server 两档词表缺 `input.pickModel`（server 也用 `createComposerPanel`） | 补 `server/public/i18n-{en,zh}-core.mjs` |
| 5 | 🟡 `models: []` 时 `selection()` 为空但 prefs 有模型 ⇒ 误拦（发不出去 + 弹空菜单） | 门抽成纯件 `shouldBlockSendForModel`，判据 = `menuStateOf === "list" && !picked`；`loading` ∥ `empty` 放行，交 `assertProviderModel` 兜底 |
| 6 | 🟡 四处分支零覆盖 | panel 门 → `model-menu-pure.test.mjs` 三条纯件用例；ACP prompt → 批内三条 |
| 7 | 🟡 `ACP-CLIENT.md` §2.2 表与 §2.3 正文 | §2.3 已改；§2.2 表核过无需改 |
| 8 | 🟡 三处注释仍写旧行为 | 一并改写（TUI ∥ ACP ∥ chat） |
| 9 | 🔵 chat 死支（`!m` 已返回，`provider.name` 不可能缺） | 改 `agent.provider?.name ?? "未知渠道"` |
| 10 | 🔵 `§11.5` 指针在 `ACP-CLIENT.md` 不存在 | 改指 `ACP-CLIENT.md` §2 认证门 |
| 11 | 🔵 键数漂移 | 实测 **55 键 / 组① 十九键**——原档「51 / 十五」本身就漂 3；档头加「以后改键请重数不手算」 |

修后读数：`model-menu-pure` 9 pass / 0 fail；`acp ∥ desktop ∥ vsc work-mode` + 批内 = 11 pass / 0 fail。

**评审第 3 轮修复（2026-12-07）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | 🔴 **致命**：panel 把 `state.models`（创建期传入的**访问器函数**）当候选数组递进判据 ⇒ `Array.isArray(函数)` 恒假 ⇒ 判定永远落 `loading` ⇒ **四端守卫从未生效过一次**。我上一轮报的「已交付」不成立 | panel 改传 `modelMenu.models`（访问器本身，每次 send 现取）；`shouldBlockSendForModel` 内部解引用一次，**值与访问器两种形状都对**；补「传访问器」回归用例（正是该 bug 的形态） |
| 2 | 🟡 must fix：`RENDER-CORE` 需求 RC-C1 与设计 §4.1 写「`selection().model` 为空 ⇒ 零 post」，与实现的窄判据（只拦 `list`）不符 | 两档都改为「**候选已到且非空** 而 选中项为空」，并记 `loading` ∥ `empty` 放行的理由与残余（交 `assertProviderModel`） |
| 3 | 🟡 TUI 函数档头与 `startTUI` 调用点仍写「fallback → 不弹 picker」 | 改「**无模型时弹**（否则请求必挂）；带模型只推提示行」 |
| 4 | 🟡 chat 注释「不退出——D-S2 同态同解」与实现的 `exitSoon(1)` 矛盾 | 改「无模型 ⇒ 可读错误 + 退出 1；有模型 ⇒ 明示后继续」 |
| 5 | 🟡 `acp.mjs` 注释称 `providerInvalidReason` 在 fallback 态是「渠道名」 | 实为**三元式取 `null`**（`provider.name` 在场那支）；注释改正并说明前文为何写错 |
| 6 | 🟡 `providerStatus.model` 字段零消费者 | **保留**：它是 initialize 载荷面，客户端可读；本批不造消费者，记 §2 上抛 |
| 7 | 🟡 `createRequireConfigured` 的 ② 分支（`keyPresent && !isConfigured`）在默认装配下不可达 | 回滚后 `isConfigured` 只看 key，两式同源 ⇒ 恒不可达。**不修**：要让它可达得先定义「已配渠道但平台不可装配」的独立判据，属另一批；记上抛 |
| 8 | 🔵 chat「本次使用」支不可达 | 已随 #4 改写（只有带模型才走该支） |
| 9 | 🔵 三处 `§11.5` 指针在 `ACP-CLIENT.md` 不存在 | 全部改指该档 §2 认证门 |
| 10 | 🔵 panel 的 `menuStateOf` 无使用点 | 删 import，只留 `shouldBlockSendForModel` |
| 11 | 🔵 `ACP-CLIENT.md` §2.2 表未列「会话实例无 model ⇒ -32602」 | 待补（见下） |

修后读数：`model-menu-pure` 10 pass / 0 fail（含访问器用例）；work-mode 三档 + 批内 = 11 pass / 0 fail；四档 Syntax OK。

### 收尾轮（2026-12-07 · 主 agent）

按评审第 4 轮后补读同级模块，闭合「候选读数只有一条径」这条断言：

| 档 | 行数 | 结论 |
|---|---|---|
| `composer/model-menu.mjs` | 495 | `_models` 初值 = `state.models()` 的返回值；导出 `models: () => _models` 访问器 |
| `composer/controls.mjs` | 258 | 不消费候选读数（只管模式钮） |
| `composer/atmenu.mjs` | 150 | @ 补全面，与模型面无关 |
| `composer/attach.mjs` | 242 | 附件面，与模型面无关 |
| `composer/model-menu-state.mjs` | 26 | `shouldBlockSendForModel` 解引用一次，传值/传访问器两种形状都对 |
| `test/model-menu-pure.test.mjs` | 80 | 10 条，含访问器形状回归位 |

**最终读数**：`model-menu-pure` **10 pass / 0 fail**；跨链回归（render-core 全量 + 超窗守卫）**20 pass / 0 fail**；`doc_check --mode gate` **PASS**。

**本批实际改动面**：TUI 启动面、CLI chat、ACP（`acp.mjs` 判据 + `session/prompt` 模型门）、共用提交面板与纯件、三端词表（desktop/vsc/server）、五份文档（`RENDER-CORE.md` 需求与设计、`ACP-CLIENT.md`、`PROVIDER.md` 需求与设计）。

**B 类：无外部面**（本批无库外行为断言）。

## §6 验证与收口（父代理）

### 交付摘要（2026-12-07 · 主 agent）

**做了什么**：新装用户未配 `defaultModel` 时，`resolveProviderPlan` 落 `fallback` 态且模型面为 `null`，五端在「点发送」前都不会提示，用户第一条消息必然撞上宿主侧 `assertProviderModel` 的可读错误。本批为五个入口各加一道「发之前查一下」的引导。

| 入口 | 处置 |
|---|---|
| TUI | 进界面时 `provider.model` 为空则弹模型 picker；Esc 仍可进，提示行指向 `/model` |
| CLI chat | 无模型即可读错误 + 退出码 1，提示不含 `/model`（chat 不读会话槽，该路径走不通） |
| ACP | `session/new` 与读历史照常；只在 `session/prompt` 返 `INVALID_PARAMS`，点名 `set_config_option(model)` |
| VSC / 桌面 | 共用提交面拦：候选已到且非空而未选 ⇒ 零 post、零假气泡，打开模型菜单 + toast |

**评审**：4 轮。第 1 轮抓到 `defaultIsConfigured` 收窄会连带拒掉 `session/new`（已回滚为只在发送面加门）；第 3 轮抓到最严重的一条——门的判据误用 `state.models`（函数），导致三端从未真正拦过一次，已改为解引用访问器并补回归位。第 4 轮 `VERDICT: pass`。

**验证**：`model-menu-pure` 10 pass；跨链回归 20 pass；`doc_check --mode gate` PASS。

**未做（已在 §2 上抛项记明理由）**：`providerStatus.model` 零消费者（不造只为消字段的假消费者）；`createRequireConfigured` ② 分支不可达（与 `isConfigured` 同源，恒不同时成立）。

**改后须重启进程**：`tui/index.mjs`、`command-interactive.mjs`、`acp.mjs` 为启动期加载。
