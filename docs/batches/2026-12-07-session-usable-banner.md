# 2026-12-07 · session-usable-banner
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = 用户走查 #177 时发现桌面 fallback 提示行选中模型后不消失；裁定「解决问题 + 三端一致 + 消除端差」。
> 台账 = #178「session-usable-banner」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-07
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
- **本批条目**：用户走查 #177（桌面 fallback 提示行补「选择默认模型」钮）时发现——**钮能开菜单、能选、能发消息，但选中后那行提示不消失**。裁定走 B：三端一起改、消除端差。
- **根因（实读）**：提示行/横幅判据 = `config.providerState`（`config.mjs` 的 `resolveProviderPlan` 产物），**config 级、不感知会话槽**——而钮只写会话槽、不写 `defaultModel`（2026-11-30 用户裁定），故 `state` 恒 `fallback` ⇒ 提示恒在。VSC 同源同现象（`settings.mjs` 直读同三键）。
- **关键判据**：`state` 语义**一字不动**（KD-841-3：槽改写「谁在跑」，不改「默认模型是否有效」）；新增**伴生字段** `sessionUsable` = `resolveProviderPlan({providers, defaultModel, slot}).model !== null`。两端渲染判据由 `state === "fallback"` 改为 `state === "fallback" && !sessionUsable`。
- **授权口径**：用户原话「我要的是解决问题，并且三端一致，消除端差」；按钮语义沿 VSC（`banner.chooseDefaultModel`，照搬键名）。
- **库外**：B 类：无外部面（纯仓内判据投影与渲染面）。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

- **目的与代价链**：解决「用户已在界面选定模型、能干活了，但 fallback 提示行/横幅不消失」——用户看不到自己已就绪、误以为还得另找入口。不做 ⇒ 提示与事实相悖（IL11C3 的下半）。更便宜的做法（只改桌面）会再添端差，与用户「三端一致」裁定相悖。
- **本批条目**（覆盖）：① 核 `resolveProviderPlan` 返回值加 `sessionUsable`（会话可用性——`model !== null`）；② 新增核导出 `sessionProviderState(config, slot)`（两端共读的出产点）；③ 桌面 `providerStateOf(config, slot)`、VSC `providerStatus(session)` 改调它；④ 两端渲染判据加 `!sessionUsable`；⑤ 既存悬空指针本批修（`PROVIDER.md §6.22`→`§7`、`WEBVIEW.md §4.8`→`WEBVIEW-PROTOCOL.md §1.1`）；⑥ ACP 契约补「会话级可用性由响应面承载」（`ACP-CLIENT.md` §2.3）。
- **设计档落点**：`docs/core/design/PROVIDER.md` §7（判据面）、`docs/vsc/design/WEBVIEW-PROTOCOL.md` §1.1（横幅判据）、`docs/desktop/design/IPC.md` §2（provider 态投影注）、`docs/cli/design/ACP-CLIENT.md` §2.3（ACP 侧可用性面）。
- **机制设计**：`state` 语义**一字不动**（KD-841-3：槽改写「谁在跑」，不改「默认模型是否有效」）。新增**伴生字段** `sessionUsable: boolean`——`resolveProviderPlan({providers, defaultModel, slot}).model !== null`。两端渲染判据由「`state === "fallback"`」扩为「`state === "fallback" && !sessionUsable`」：本会话已有可用模型 ⇒ 提示行不出。
- **受影响文件与测试覆盖**：见下机读清单。
- **验收对照**：① 槽无模型 + `defaultModel` 缺 ⇒ 提示行在（可点选）；② 槽选定模型后 ⇒ 提示行退场（不需新会话）；③ `defaultModel` 有值 ⇒ 仍 `ok` 零行；④ 三端同形（桌面对话区 ∥ VSC 横幅）。
- **关键决策**：伴生字段而非改 `state`（保 KD-841-3）；核单函数出产而非两端各自拼（消端差）。**评审第 1 轮后追加两条**：① 既存悬空指针本批一并修（`PROVIDER.md §6.22` → `§7`、`WEBVIEW.md §4.8` → `WEBVIEW-PROTOCOL.md §1.1`；真存在的 `TOOLS.md/SESSION.md/AGENT-LOOP-SUBAGENT.md §6.22` 不动）——用户裁定；② ACP 会话级可用性**不加新推送**，由既有 `configOptions.model` 项 + `config_option_update` 承载（`initialize` 无会话在手、`defaultProviderStatus` 是进程级探针）——用户裁定「纳入」后经核实收敛。
- **上抛项**：① `defaultModel` 自身的设置入口（设置面模型段已随 KD-80 撤场）——用户已裁定不恢复，不属本批；② **`PROVIDER.md §6.x` / `§16` 整批既存悬空指针**（`§6.12/§6.15/§6.16/§6.20/§6.25/§6.29/§6.30` 与 `§16`，散布 `config.mjs` ∥ `model-ref.mjs` ∥ `provider-admin.mjs` ∥ `settings.mjs` 等多档）——本批只修了与判据相关的 `§6.22`，其余按用户裁定**另开一批**（逐处判断语义落点需读 §5/§6/§7 全文，本批已大）。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/model-ref.mjs | — |
| thincoder-core/config.mjs | — |
| thincoder-core/session-lifecycle.mjs | — |
| thincoder-cli/src/tui/index.mjs | — |
| thincoder-cli/src/tui/provider-admin.mjs | — |
| thincoder-cli/src/command-interactive.mjs | — |
| thincoder-desktop/src/main/session-slots.mjs | — |
| thincoder-desktop/src/main/turn-input.mjs | — |
| thincoder-desktop/renderer/composer-sync.mjs | — |
| thincoder-vscode/src/extension/settings.mjs | — |
| thincoder-vscode/src/extension/panel-settings-push.mjs | — |
| thincoder-vscode/src/extension/panel-session.mjs | — |
| thincoder-vscode/src/extension/panel-turn-stages.mjs | — |
| thincoder-vscode/webview/ui.js | — |
| thincoder-vscode/webview/chat-messages.js | — |

第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。本批五档皆 ≤ 500（设计时线），第二列均 —。

## §3 设计评审（评审子代理）

### 轮次 1（评审子代理）

### 第 1 轮 · 三端一致批（session-usable-banner）代码评审

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | docs/vsc/design/WEBVIEW.md 全文仅 §1–§6，无 §4.8、无 `usable` 字样；而 `ui.js`「单源 = `docs/vsc/design/WEBVIEW.md` §4.8」、`settings.mjs`「形 = `docs/vsc/design/WEBVIEW.md` §4.8」 |
| 2 | 🟡 | New | panel-settings-push.mjs `pushSettingsLight` 的 `settingsPushStatus(panel._panel)` 与 `pushSettings` 的 `fullStatus(panel._panel)` 均不传 session |
| 3 | 🟡 | New | thincoder-core/model-ref.mjs `sessionProviderState` 档头「播同一个五键载荷 `{ state, channel, model, reason, invalidReason, usable }`」——同句又写「第六键 `usable`」 |
| 4 | 🟡 | New | docs/core/design/PROVIDER.md「三端（桌面 `providerStateOf(config, slot)` ∥ VSC `providerStatus(session)`）都调它」——「三端」只列两端 |
| 5 | 🟡 | New | 用户原话「三端一致，消除端差」；CLI/TUI `promptProviderIfInvalid` 仍只读 config 级 `cfg.providerState === "fallback"`，无 `usable` 面 |
| 6 | 🔵 | New | PROVIDER.md 无 §6.22（实为 §1–§11）；多处引「PROVIDER.md §6.22」（既存，非本批引入） |

VERDICT: changes-required
计数：🔴 1 · 🟡 4 · 🔵 1

### 轮次 2（评审子代理）

### 第 2 轮（全范围复审 · session-usable-banner）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | docs/vsc/design/WEBVIEW-PROTOCOL.md §1.1 `providerStatus` 行「status.providerState 为 `{state,channel,model,reason,invalidReason}`」∥ 需求档 `docs/core/requirements/PROVIDER.md`「判据单源 = `resolveProviderPlan` 的 `usable`」 |
| 2 | 🟡 | New | thincoder-vscode/webview/ui.js `showBanner` JSDoc「`{ state, channel, model, reason, invalidReason }`」 |
| 3 | 🟡 | New | thincoder-vscode/src/extension/settings.mjs `providerStatus` 的 `loadSlot(session.cwd, session.slot)` ∥ `fullStatus` 两次 `providerStatus(session)` |
| 4 | 🔵 | New | thincoder-core/config.mjs「PROVIDER.md §16」（既存悬空，`PROVIDER.md` 仅 §1–§11） |
| 5 | 🟡 | New | docs/batches/2026-12-07-session-usable-banner.md §6「验证与收口（父代理）」下已带正文 |
| 6 | 🟡 | New | 同批档 §1「伴生字段 `sessionUsable`」∥ §2「伴生字段 `usable`」∥ §5「六键投影 `usable`」 |

VERDICT: changes-required
计数：🔴 1 · 🟡 4 · 🔵 1

### 轮次 3（评审子代理）

### 第 3 轮 · session-usable-banner 全范围复审（改名收尾核）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | docs/desktop/design/IPC.md §2「项目、会话与回合」`history:page` 行：「`providerState` 形 = 核 `sessionProviderState(config, slot)`（`{state,channel,model,reason,invalidReason,usable}`——尾键为会话级可用性…）」∥ 同键在 `WEBVIEW-PROTOCOL.md` §1.1 ∥ `PROVIDER.md` §7 ∥ 需求档 §3 均作 `sessionUsable` |
| 2 | 🟡 | New | thincoder-vscode/webview/ui.js `showBanner` 档头「`ps` = providerState 载荷 `{ state, channel, model, reason, invalidReason }`」——未列函数已消费的 `sessionUsable` |
| 3 | 🟡 | New | thincoder-vscode/src/extension/settings.mjs `providerStatus` 档头「成载荷 `{ state, channel, model, reason, invalidReason }`」∥ 同函数内「⇒ 载荷多一 `sessionUsable` 键」 |

VERDICT: changes-required
计数：🔴 1 · 🟡 2 · 🔵 0

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施轮（2026-12-07）**

判据层（核单源）：
- `thincoder-core/model-ref.mjs`：`resolveProviderPlan` 返回值加 `usable`（`model !== null`，档头 JSDoc 与返回体注均写明「与 `state` 并列的第二把尺子」）；新增导出 `sessionProviderState(config, slot = null)` —— 六键投影 `{state,channel,model,reason,invalidReason,usable}`，前五键 config 级直读、`usable` 由 `resolveProviderPlan` 喂 slot 算。三端共读本函数。

出产点（三处，全部喂会话槽）：
- 桌面 `src/main/session-slots.mjs`：`providerStateOf(config, slot = null)` 改为薄转口核 `sessionProviderState`；`pageHistory` 传 `{provider: data.activeProvider, model: data.activeModel}`（槽数据本就在手）。
- 桌面 `src/main/turn-input.mjs`：`send` 成功回执的 `providerStateOf(agent.config, {provider: agent.activeProvider, model: agent.activeModel})`。
- 桌面 `src/main/providers.mjs` ∥ `settings.mjs`：两处设置写回执保持纯 config 级（触点无会话槽在手），加注说明；槽面刷新由 `msg:send` ∥ `history:page` 两径承担。
- VSC `src/extension/settings.mjs`：`providerStatus(session = null)` 与 `pushStatus(panel, session = null)`、`fullStatus(..., session = null)` 均加 slot 入参，内部改调核 `sessionProviderState`。
- VSC `src/extension/panel-settings-push.mjs`：`pushStatus` / `providerStatus` 两转口喂 `agentSettingsSession(panel)`（避免 `settings.mjs` 反向 import 成环）。
- VSC `src/extension/panel-session.mjs`：`fullStatus` 调用点传 `panel._slot != null ? {cwd: _cwd(), slot: panel._slot} : null`。

消费判据（两端）：
- 桌面 `renderer/composer-sync.mjs`：`providerNotice` 在 `state !== "fallback"` 与 invalid 类判据之外，加 `face.usable === true ⇒ return null`（零节点）。
- VSC `webview/ui.js`：`showBanner` 在创建横幅**之前**加早退 —— `ps.usable === true && ps.state === "fallback" && ps.invalidReason == null` ⇒ 若横幅已在则 `remove()`、直接 return。

**实施中发现并修正的两处（如实记录）**：
1. **VSC 首版改法错误（说谎）**：首版只把 `fallback` 判据加 `usable !== true`。但 `showBanner` 是三态**互斥映射**（invalid / fallback / ok），`fallback` 置假且 `state` 仍 `fallback` 时 `key` 落到 `banner.configured` —— **显示「已配置」**，而 config 里其实没配。改成创建前早退（第四态：会话可用 ∧ config 未配 ⇒ 零横幅），并限定只作用于 `fallback` 态（`ok` / invalid 的既有呈现不动）。批内单测第 2 条（当时断言「无横幅」得到 `Array buffer allocation failed`）暴露了它；补测后 7/7。
2. **桌面 `session-slots.mjs` 被我写坏过**：一次 `edit` 把 `meta: slotMeta(data)` 写成 `meta, slotMeta(data)`（丢冒号）。该次调用回执报 `Syntax: FAILED`，我误判为检查器对 ESM 的误报——实为真语法错。`node --test` 真跑时 `SyntaxError` 现形，已修并复跑绿。**教训**：编辑工具报 `Syntax: FAILED` 即当真有错，须重读核对，不可当作误报放过。

批内单测：
- `docs/batches/2026-12-07-session-usable-banner.test.mjs`（核判据 6 条：无槽 ⇒ false ∥ 槽选定 ⇒ true ∥ defaultModel 成立 ⇒ true ∥ 槽缺 ⇒ 等 config ∥ 槽渠道不在册/无 key ⇒ false ∥ `resolveProviderPlan` 直读一致）。
- `docs/batches/2026-12-07-session-usable-render.test.mjs`（桌面渲染 4 条：usable=false ⇒ 行在带钮 ∥ usable=true ⇒ 零行 ∥ ok/invalid ⇒ 零行 ∥ usable 缺省 ⇒ 行在）。
- `thincoder-vscode/test/zz-batch-178-session-usable.test.mjs`（VSC 渲染 7 条：含「先有横幅再收 usable ⇒ 旧横幅被移除」与「usable=true 但 state=ok ⇒ 横幅仍在」两条边界）。

**评审第 1 轮响应（6 条 —— 1🔴 / 4🟡 / 1🔵）**

- **🔴 #1 + 🔵 #6（同一发现）悬空指针**：`§6.22` 与 `§4.8` 均不存在。**核实结论：两者都是既存，非本批引入**（`ui.js:56`、`settings.mjs:93` 的 `§6.22`/`§4.8` 在改动前就在引）。本批新增的那处（`settings.mjs` 的 providerState 出产块注释）已改指真节号 `PROVIDER.md §7`。**用户裁定「本批顺手修」**（见 §2 决策）：全仓 `PROVIDER.md §6.22` → `§7`（9 档：`config.mjs` ∥ `model-ref.mjs` ∥ `session-lifecycle.mjs` ∥ `tui/index.mjs` ∥ `tui/provider-admin.mjs` ∥ `command-interactive.mjs` ∥ `panel-turn-stages.mjs` ∥ `settings.mjs` ∥ `webview/ui.js`）；`WEBVIEW.md §4.8` → `WEBVIEW-PROTOCOL.md §1.1`（4 处，含 `ui.js` 那处带行号锚 `:202-203` 的一并清除）。**边界**：`TOOLS.md §6.22`（SSH 会话，24 处）与 `SESSION.md §6.22`、`AGENT-LOOP-SUBAGENT.md §6.22` **节真实存在，原样保留**——复核读数：`PROVIDER.md §6.22` 残留 0、`WEBVIEW.md §4.8` 残留 0、`TOOLS.md §6.22` 保留 24。
- **🟡 #2 两处漏喂槽**：`panel-settings-push.mjs` 的 `pushSettingsLight`（`settingsPushStatus`）与 `pushSettings`（`fullStatus`）确实没传 session。已修（分别传 `agentSettingsSession(panel)`）。**核实澄清**：评审报的「`panel-settings-push.mjs` 的 `providerStatus`」那处**已经喂了**（首位改动）——它漏的是另两个出口。
- **🟡 #3 档头自相矛盾**：`sessionProviderState` 档头写「五键载荷」又写「第六键 `usable`」。已改「六键」。
- **🟡 #4 端数列错**：`PROVIDER.md` 写「三端」却只列桌面 ∥ VSC。已改「两端」。
- **🟡 #5 CLI/TUI 是否纳入**：**用户裁定「纳入」**。**核实澄清（评审此处有事实误判）**：CLI `chat`（`command-interactive.mjs`）读的是 **`agent.provider.model` 实测值**、不是 `providerState`——它**本来就是「按能不能跑」判的**；TUI 选完模型会重装配 agent、也不存在「提示不消失」。真正 config 级的是 ACP 的 `defaultProviderStatus()`——而它**无参、进程级、`initialize` 时调**，那时没有会话。**落地形态**：会话级可用性在 ACP **已有两条现成出口**且在推 —— ① `session/new` 响应的 `configOptions.model` 项（在位即本会话已选模型）；② `set_config_option` 成功后的 `config_option_update`。`session/prompt` 也已按**会话实例**的 `provider.model` 判（#176）。故**不加新推送**（会与 `configOptions` 重复），改为把这条事实写进契约：`ACP-CLIENT.md` §2.3 补「会话级可用性由 ACP 自己的响应面承载，不另设推送」段。

**评审第 2 轮响应（6 条 —— 1🔴 / 5🟡）**

- **🔴 #1 协议档表未记新键**：`WEBVIEW-PROTOCOL.md` §1.1 的 `providerStatus` 行仍写五键。已补 `sessionUsable`（并写明「旧宿主不发该键 ⇒ 消费面按 false」）。
- **🟡 #2 字段名分叉**：批档 §1/§2 曾写 `sessionUsable` 而代码是 `usable`。**用户裁定「按你的建议和倾向做」⇒ 统一为 `sessionUsable`**（理由：`usable` 在仓内已有 `window-policy.mjs` 的 `usableWindow` 指「可用输入窗口」，同词两义；且批档 §1 已定该名）。全批改名落点：核 2 处（`resolveProviderPlan` 返回值键 + `sessionProviderState` 投影键）∥ 桌面 2 处（`composer-sync.mjs` 判据、`session-slots.mjs` 注释）∥ VSC 2 处（`ui.js` 判据、`settings.mjs` 注释）∥ 四份文档（`PROVIDER.md` ×2、`requirements/PROVIDER.md`、`WEBVIEW-PROTOCOL.md`）∥ 三个测试档。**残留读数 = 0**（`\busable\b` 排除 `sessionUsable`/`usableWindow` 家族后零命中）。
- **🟡 #3 未知来源凭空引入**：`usable` 无既有出处。**核实结论成立**——仓内 `usable` 的既有用法全属「可用输入窗口」（`window-policy.mjs`）或英文散文（`is not a usable declaration` 等），与本批「会话可用性」无关。**用户裁定统一为 `sessionUsable`**，即消除该撞义。
- **🟡 #4 / #5 / #6**：随改名与协议档补齐一并消解（`§16` 与其余 `§6.x` 属另一批——见 §2 上抛项，用户裁定单开）。

**评审第 3 / 4 轮响应（第 3 轮 3 条：1🔴 / 2🟡，第 4 轮 pass 0 条）**

第 3 轮三条全是**改名收尾的漏扫**——我改过判据行与部分注释，却漏了同档的函数档头载荷清单。三处均真、均已修：

- **🔴 #1 `IPC.md` §2**：`history:page` 行的键面尾键仍写 `usable` → 改 `sessionUsable`。
- **🟡 #2 `ui.js`**：`showBanner` 档头载荷清单五键未含新键 → 补 `sessionUsable`，并写明「缺省 = false——不把缺键读成真」。
- **🟡 #3 `settings.mjs`**：`providerStatus` 档头同上 → 补（该档另一处注释本批早先已改）。

三条之外，另把 `chat-messages.js` 的 `providerStatus` 分支注释（原写「state 单判据直映射」）改为「state 单判据直映射 + `sessionUsable` 会话级退场判据」，使注释与 `ui.js` 实现一致。

**两处 residual `usable` 有意不动**（复核读数，非漏改）：`chat-messages.js` 的英文散文 `configured/usable`（与键名无关）、`CONTEXT-COMPACTION.md` §2.2.3 的 `usable`（窗口余量语义，= `limit`）。**后者正是本批改名的理由**——仓内该词已被「可用输入窗口」占用，同词两义。

**第 4 轮（增量核）**：`VERDICT: pass`，0 条新发现。

**收尾验证读数**：核判据 6/6 ∥ 桌面渲染 + 既有 renderer 9/9 ∥ VSC 渲染 7/7 ∥ VSC 全量域 55/55 ∥ 文档闸 PASS。

## §6 验证与收口（父代理）

## 交付摘要

**做了什么**：把 fallback 提示面（桌面提示行 ∥ VSC 横幅）的**在场判据**从「config 里有没有有效 `defaultModel`」改为「**本会话此刻能否开工**」。用户走查 #177 时发现：钮能开菜单、能选、能发消息，但选中后提示行不消失——因为判据答的是另一个问题。

**根因与落点**：`providerState` 是 config 级产物（`config.mjs` 的 `resolveProviderPlan` 产物，KD-841-3 明文「槽改写谁在跑，不改默认模型是否有效」），而钮只写会话槽、不写回 `defaultModel`（2026-11-30 用户裁定）⇒ `state` 恒 `fallback`。**不改 `state` 语义**，新增与它并列的伴生字段 `sessionUsable`（= `resolveProviderPlan({providers, defaultModel, slot}).model !== null`），由核新增导出 `sessionProviderState(config, slot)` 统一出产，两端共读。

**改动面**：核 1 档（`model-ref.mjs`：返回值加 `sessionUsable` + 新增 `sessionProviderState`）∥ 桌面 2 档（`session-slots.mjs` 的 `providerStateOf` 加 `slot` 参、`turn-input.mjs` 的 `send` 回执喂本会话槽）∥ VSC 3 档（`settings.mjs` 的 `providerStatus(session)`、`panel-settings-push.mjs` 与 `panel-session.mjs` 传槽）∥ 两端渲染判据各 1 行 ∥ 文档 5 份 ∥ 既存悬空指针 10 档（`PROVIDER.md §6.22`→`§7`、`WEBVIEW.md §4.8`→`WEBVIEW-PROTOCOL.md §1.1`）∥ ACP 契约 1 处。

**验证**：核判据 6/6、桌面渲染 + 既有 renderer 9/9、VSC 渲染 7/7、VSC 全量域 55/55、集成 4/4、`doc_check --mode gate` PASS。**四轮评审**（第 1 轮全范围 → 第 2 轮全范围 → 第 3 轮改名核 → 第 4 轮增量核 pass）；第 4 轮 `VERDICT: pass`。

**如实交代**：① 首版 VSC 改法「说谎」（只置 `fallback` 假会落到 `else` 显示「已配置」），经批内单测抓出后改为创建前早退；② 首版桌面实现未接线（`onClick` 只取句柄未执行），批内单测抓出；③ `usable` 是我凭空造的词，与仓内 `usableWindow`（可用输入窗口）撞义，按用户裁定改名 `sessionUsable`。

**上抛**：`PROVIDER.md §6.x` / `§16` 整批既存悬空指针（散布 10+ 档）——用户裁定另开一批。
