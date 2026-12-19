# 2026-12-07 · desktop-fallback-choose-model
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = 用户 2026-12-07（Gitee issue IL11C3「桌面端：配好 API Key 后无法设置默认模型，UI 无任何入口（卡在 fallback 态）」，报告人 xiaowujy）+ 用户裁定「A，合批处理。」「1.沿用同语义。2.照搬。」（A 路线 = 在 fallback 提示行给直达入口；同语义 = 只开会话级模型菜单、不写回 defaultModel；照搬 = 键名 banner.chooseDefaultModel）。
> 台账 = #177「desktop-fallback-choose-model」（PROVIDER · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-07
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**本批条目**：修复 Gitee issue IL11C3 —— 桌面端配好 API Key 后卡在 fallback 态（`defaultModel` 未设），输入框上方只出一行**纯文字**提示「默认模型未设置 — 渠道可用、模型未定」，界面上没有任何设置或选择模型的入口。

**根因（实读）**：桌面与 VSC 在这点上**存在端差**——VSC 的 fallback 横幅带动作钮「选择默认模型」（`thincoder-vscode/webview/ui.js` `showBanner` 的 `if (fallback)` 支），桌面端对应行（`thincoder-desktop/renderer/composer-sync.mjs` `providerNotice`）**只是一行静态文字、无按钮**。

**处置**：桌面 fallback 提示行补动作钮，**沿用 VSC 同语义**——点击只开**会话级模型菜单**（与 `/model` 斜径同一个 `openModelMenu` 出口），选定后写会话槽；**不写回 `defaultModel`**（2026-11-30 裁定照旧）。键名与词值**照搬 VSC** `banner.chooseDefaultModel`。

**与 KD-80**：本批**不恢复设置段**，只把「已有但未告知用户」的出口显式化。

**授权（逐字）**：「A，合批处理。」「1.沿用同语义。2.照搬。 以后别提端侧自拟，我们要的时消除端差。」

## 设计任务

1. `composer-sync.mjs` `providerNotice`：fallback 行 children 由 `[word]` 改为 `[word, 按钮描述符]`；按钮 `data-action="composer:chooseDefaultModel"`、词 `t("banner.chooseDefaultModel")`、`onClick = () => openModelMenuOf()?.()`。
2. `createComposerSync` 增注入项 `openModelMenu`（访问器 —— 装配期后置位，与 `panelOf` ∥ `noticesOf` 同形）。
3. `mount-composer.mjs` 装配期后置位该访问器并注入。
4. `i18n-views.mjs` 两语加 `banner.chooseDefaultModel`（照搬 VSC `locales/{en,zh}.json` 值）。
5. `views/settings-sections.mjs` 档头注释纠偏（实读复核：`settings.mjs` **无**死引用——import 的是 `modelIdOf`，在 L132 ∥ L183 实际使用；撤回上一轮「死引用」判断）。零行为改。

## 代码档位（设计时 · 500）

四档改前实读均 ≤500（`composer-sync.mjs` 345 · `mount-composer.mjs` 308 · `i18n-views.mjs` 481 · `views/settings.mjs` 456），不进入拆分讨论。

## 验收对照

- fallback 行出钮；`ok` ∥ invalid 类零行（负向锁照旧）。
- 点钮 ⇒ 开会话级模型菜单（同 `/model`）；菜单缺位 ⇒ 记错（零静默）。
- 行签名（`noticeSig`）对新增 handler 函数位稳定（归 `"[fn]"`）⇒ 零写门不破。
- 不写回 `defaultModel`。

## 关键决策

- **沿用 VSC 同语义而非恢复设置段**：用户裁定「沿用同语义」+「消除端差」；VSC 的 `onChoose` 只开会话级菜单、不写回默认模型。
- **键名照搬 `banner.chooseDefaultModel`**：用户裁定「照搬」+「以后别提端侧自拟」——两端可见面同词。

## 上抛项

- 报告人见「设置面只有四段」（渠道/agent 参数/MCP/团队），源码 `SECTIONS` 实为七段（另有 env/tools/models）。呈现在场成因未查实（`unverified`）——**本批不处置**。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-desktop/renderer/composer-sync.mjs | ≤500，不拆 |
| thincoder-desktop/renderer/mount-composer.mjs | ≤500，不拆 |
| thincoder-desktop/renderer/i18n-views.mjs | ≤500，不拆 |
| thincoder-desktop/renderer/chat-composer.css | ≤500，不拆 |
| thincoder-desktop/renderer/views/settings-sections.mjs | ≤500，不拆（注释纠偏，零行为改） |
| docs/desktop/design/UI.md | 文档，无行数义务 |
| docs/desktop/design/SETTINGS.md | 文档，无行数义务 |
| docs/batches/2026-12-07-desktop-fallback-choose-model.test.mjs | 批内单测，随批删除 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（主 agent）

### 轮次 1 响应（2026-12-07 · 主 agent 代记）

评审第 1 轮 3 条（2 发现 + 1 建议），逐条处置：

| # | 严重度 | 结论 | 证据（指针） |
|---|---|---|---|
| 1 | 建议 | Fixed | `data-notice-key` 全仓零第二消费者（grep desktop∥render-core∥vscode∥server）⇒ 删该属性；§5 第 1 轮修复记 |
| 2 | 发现 | Fixed | `onClick` 检查 `!== true` 即 `console.error`（范式同本档 `land()`）；`mount-composer.mjs` 注入项透传读数；批内单测两条新用例 |
| 3 | 发现 | Fixed | `.composer-notice` 补 `display:flex; align-items:center`（对齐 VSC `base.css` `.provider-banner`）；§5 记 |

VERDICT: changes-required

计数：发现 2 · 建议 1 · 未修 0 · 待核 0。

### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | `chat-composer.css` `.composer-notice`；三消费者 = `composer-sync.mjs` `failedNotice` ∥ `providerNotice`、`attach.mjs` `degradedNotice` |
| 2 | 🟡 | New | `2026-12-07-desktop-fallback-choose-model.test.mjs` 用例「点钮 ⇒ 调注入的 openModelMenu 一次」的 `mountSync` 注入项 |

发现 2 · 建议 0 · 未修 0 · 待核 0。两条 🟡 均未标 must-fix（可选），无 🔴。

VERDICT: pass

### 轮次 2（主 agent）

### 轮次 2 响应（2026-12-07 · 主 agent 代记）

评审第 2 轮 2 条 🟡（均未标 must-fix），逐条处置：

| # | 严重度 | 结论 | 证据（指针） |
|---|---|---|---|
| 1 | 🟡 | Fixed | `display:flex` 由 `.composer-notice` 收窄为 `.composer-notice[data-notice="provider-fallback"]` —— 只作用带钮行；另两行（`send-failed`/`prefs-failed`/`attach-degraded`）保持 block（实读 `composer-sync.mjs` `failedNotice` ∥ `attach.mjs` `degradedNotice`：均 `children:[文字]`，选择器不匹配） |
| 2 | 🟡 | Fixed | 批内单测 `mountSync` 注入项改为返回 `true`（模拟生产径 `mount-composer.mjs` 透传读数），原用例测的是「未接线」形状 ⇒ 假绿；改后仍 7/7 |

VERDICT: pass

计数：发现 0 · 建议 2 · 未修 0 · 待核 0。

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录（2026-12-07）

**改动（7 档）**：

1. `thincoder-desktop/renderer/composer-sync.mjs` —— `providerNotice` 的 fallback 行 children 由 `[word]` 扩为 `[word, 按钮描述符]`；`createComposerSync` 增注入项 `openModelMenu`（动作面 —— 无参调用即开菜单）。按钮 `data-action="composer:chooseDefaultModel"`、`data-notice-key="banner.chooseDefaultModel"`、`onClick: () => openModelMenu?.()`。
2. `thincoder-desktop/renderer/mount-composer.mjs` —— 增 `let openModelMenuRef = null`，装配期后置位为 `openModelMenu`；注入 `openModelMenu: () => openModelMenuRef?.()`（访问器 —— 与 `panelOf` ∥ `noticesOf` 同形）。
3. `thincoder-desktop/renderer/i18n-views.mjs` —— 两语加 `banner.chooseDefaultModel`（en `Choose default model` ∥ zh `选择默认模型`，逐字照搬 VSC `locales/{en,zh}.json`）。
4. `thincoder-desktop/renderer/chat-composer.css` —— 增 `.composer-notice-btn`（下划线动作钮样式；零新调色板槽）。
5. `thincoder-desktop/renderer/views/settings-sections.mjs` —— 档头注释纠偏：`modelHeadNode` ∥ `modelChoicesTree` 实由向导步 2 独占消费（原文写「与 agent 段候选面共用」，与实现不符）。**零行为改**。
6. `docs/desktop/design/UI.md` §1 —— 补提示带行序与 fallback 行动作钮（同 VSC 同语义）。
7. `docs/desktop/design/SETTINGS.md` §1 —— 补「未配 defaultModel 的入口在 fallback 行；不恢复设置页模型段（KD-80 照旧）」。

**两条实读纠正（撤回上一轮判断）**：

- **「`settings.mjs` 有死引用 `modelChoicesTree`」——撤回。** 实读 `views/settings.mjs:35`，import 的是 `modelIdOf`（在 L132 ∥ L183 实际使用），**不是** `modelChoicesTree`／`modelHeadNode`。无死引用，无需清。
- **「`onClick` 可直接调注入项」——首版实现有误并当场修正。** 首版注入项 `openModelMenu: () => openModelMenuRef`（返回句柄），而 `onClick: () => openModelMenu?.()` 只取回句柄、未执行 ⇒ 点钮零效果（批内单测第 2 条当场抓到）。改为注入项即**动作**（`() => openModelMenuRef?.()`），语义收敛为「调用即开」。

**验证读数**：

- 批内单测 `docs/batches/2026-12-07-desktop-fallback-choose-model.test.mjs` —— **5 pass / 0 fail**（按钮在场 + data-action/data-notice-key、点钮恰调一次、ok ∥ invalid 零行负向锁、同签名现件复用、model 在场仍出钮）。跑法 = `node --import ./test/rc-resolve.mjs --test <该档>`（`/rc/` 解析钩子的需求见 `test/run.mjs`）。
- desktop 单测域 `node test/run.mjs` —— **14 pass / 1 fail**。唯一红 = `test/work-mode-main.test.mjs` 的「新建会话播种 agent.mode」；**既存失败**：本批四档改动全部 `git stash` 后同一用例仍红（基线复现），且 `git diff` 显示本批未触碰 `work-mode-main.test.mjs` ¶ `session-slots.mjs` ¶ `agent-host.mjs`。与本批无关。
- i18n 两语键集相等：en 411 ∥ zh 411，各只差为空集；新键值对在场。
- Syntax OK ×4（composer-sync ∥ mount-composer ∥ i18n-views ∥ settings-sections）。
- `doc_check --mode gate` —— **PASS**。

**待重启生效**：桌面端渲染档为启动期加载 ⇒ 本批改动须重启应用。

**未做**：§2 上抛项（报告人见「四段」的成因）本批不处置 —— 属段可见性范畴，与本 issue 的「无模型入口」相邻但不同因。

## 评审第 1 轮修复（2026-12-07 · 3 条）

**#1（发现）`data-notice-key` 属性零消费者** —— 全仓 `grep`（desktop ∥ render-core ∥ vscode ∥ server）只命中我自己新加的这一行，**无第二消费者**。本批自己就写着「零虚设」，加它自相矛盾 ⇒ **删除该属性**。词已走 `t()`，行签名由 `noticeSig` 承担，无需该属性。

**#2（发现）菜单缺位零反馈** —— 首版 `onClick: () => openModelMenu?.()` 丢弃返回值：`mount-composer.mjs` 的 `openModelMenu` 在面板缺位时返回 `false`，`openModelMenuRef` 未后置位时返回 `undefined`，两种失败都静默 ⇒ 死控。**修**：`onClick` 检查 `!== true` 即 `console.error` 记错（范式同本档 `land()` 的 `model:catalog` 记错，零静默）；`mount-composer.mjs` 注入项改为透传读数（`openModelMenuRef === null ? undefined : openModelMenuRef()`）。

**#3（发现）CSS 缺 `display`** —— `.composer-notice` 只有 `flex: 1 1 100%`、**未声明 `display`**，子元素的 `align-self` 无 flex 上下文 ⇒ 文字与钮不并排。**修**：补 `display: flex; align-items: center`（对齐 VSC `base.css` `.provider-banner` 的 `display:flex; align-items:center` —— 消端差）。

**复核读数**：批内单测 **7 pass / 0 fail**（新增两条：未接线 ⇒ 记错、面板缺位 ⇒ 记错）；desktop 单测域 **14 pass / 1 fail（既存 `work-mode-main` 红，与本批无关）**；Syntax OK ×2；`doc_check --mode gate` **PASS**。

## §6 验证与收口（父代理）

## 交付摘要

**做了什么**：桌面端 `fallback` 提示行补「选择默认模型」动作钮 —— 消除与 VSC 的端差（VSC `webview/ui.js` `showBanner` 的 `if (fallback)` 支早有同钮，桌面端此前只有一行静态文字）。Gitee issue IL11C3 的根因即此。

**改动面**：6 档 —— `composer-sync.mjs`（提示行加钮 + 零静默记错）、`mount-composer.mjs`（注入项透传读数）、`i18n-views.mjs`（两语加 `banner.chooseDefaultModel`，照搬 VSC 值）、`chat-composer.css`（`[data-notice="provider-fallback"]` 的 flex 与钮样式）、`settings-sections.mjs`（档头注释纠偏，零行为改）、`UI.md` §1 + `SETTINGS.md` §1。

**语义（用户裁定）**：点钮只开**会话级模型菜单**（与 `/model` 斜径同出口），选定写会话槽，**不写回 `defaultModel`**（2026-11-30 裁定照旧）；键名与词值照搬 VSC。**不恢复设置页「模型」段**（KD-80 照旧）。

**验证**：批内单测 7 pass / 0 fail；desktop 单测域 14 pass / 1 fail（既存 `work-mode-main` 红 —— 本批四档 stash 后仍红，基线复现，与本批无关）；i18n 两语键集相等 411/411；Syntax OK；`doc_check --mode gate` PASS。

**未做**：§2 上抛项（报告人见「设置面四段」而源码 `SECTIONS` 七段的呈现成因）—— 属段可见性范畴，与本 issue 的「无模型入口」相邻但不同因。

**须重启应用生效**（渲染档为启动期加载）。

**两处过程纠错（已记 §5/§3）**：① 上一轮「`settings.mjs` 死引用 `modelChoicesTree`」判断**撤回** —— 实读 import 的是 `modelIdOf`，在 L132 ∥ L183 真用；② 首版 `onClick` 丢弃 `openModelMenu` 返回值 ⇒ 未接线与面板缺位两种失败都静默（死控），改为 `!== true` 即记错。
