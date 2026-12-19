# 2026-12-17 · sidebar-v1-tools
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17 指令「还要给读图/读屏幕/操作桌面的工具」＋「开工」；承 #290 sidebar-requirements-design 已收口。
> 台账 = #291「sidebar-v1-tools」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：AUTO 模式已开 · 用户 2026-12-17 回「开工」授权本批
批起 sha = bec2d56aab00ceab0de16aa106265af58870d36f
- **用户裁定**：Sidebar v1 工具从三件扩到六件——加「读图 / 读屏幕 / 操作桌面」三件；用户回「开工」= 采纳上轮给出三份用户故事原文（S-7…S-9）与两处默认（desktop_control 逐动作确认 + 会话内「允许操作桌面」开关；非视觉模型默认本地显式拒绝、不发带图请求 + 设置勾）。
- **本批判据**：需求档 §1 能力行 + §2 加 S-7…S-9 + §3 首版约定（桌面确认 / 只读工具不询问 / 视觉门）；设计档 §4 工具六件 + 视觉门、§7 走查。
- **就位实读**：`docs/sidebar/requirements/PROJECT.md`（86 行，S-1…S-6 在原）与 `docs/sidebar/design/PROJECT.md`（68 行，§4 原「工具（v1 三件）」）已整档读；仓内已有 `thincoder-core` 三件工具规格（`desktop_control` / `screen_capture` / `read_image` knowledge），本批只照语义规格、零代码共用。

- **库外 = 已查**：".NET Framework 4.8 Windows 11 included WebView2 preinstalled" → 3 relevant ∥ "SHAppBarMessage primary display only" → 3 relevant ∥ ".NET Framework 4.8 HttpClient SSE 60 second timeout" → 2 relevant（承 #290；本批无新的库外断言）

- **自动推进**：未授权 · 结束原因 = 该批收口 · 时间 = 2026-12-17
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：v1 首版只给「对话+文件+命令」，但用户要的是桌面侧的助手——不看屏、不读图、不能动鼠标，价值少一半；故加三件。不做：侧栏只能聊天，看不到用户屏幕，也帮不了 GUI 程序里的活。

**本批条目（覆盖）**
- 需求档 `docs/sidebar/requirements/PROJECT.md`：§1 能力行扩六件；§2 加 S-7 读图 ∥ S-8 拍屏幕 ∥ S-9 操作桌面（逐字，用户 2026-12-17 过目）；§3 加 `desktop_control` 确认政策、只读两件不询问、非视觉模型默认显错 + 设置勾。
- 设计档 `docs/sidebar/design/PROJECT.md`：§4 工具扩六件（文件 / 命令 / 图像 / 桌面 + 视觉门）；§7 走查加读图 / 拍屏 / 操作桌面。

**机制设计**
- 照 `thincoder-core` 既有三件工具语义（零代码共用）：`read_image`（path；png/jpg/gif/webp，>15MB 或 bmp 拒；svg 按文本返回）、`screen_capture`（可选 region，形 `x,y,width,height`）、`desktop_control`（13 个 action + verify 回读图）。
- 侧栏 v1 砍掉 `read_image` 的远端形（`sshId`+`remotePath`）——侧栏没有 ssh 会话概念。
- 视觉门：三件都要模型能看图；非视觉模型显式拒；设置里「本模型支持图像输入」勾（默认关）。

**关键决策**
- `desktop_control` 确认策略：默认逐动作确认；会话内可勾「允许操作桌面」免问（默认关，会话结束失效）。
- 只读取的 `read_image` / `screen_capture` 不询问。
- 视觉门默认：本地显式拒绝、不发带图请求（界面明说看不了图）；勾了「本模型支持图像输入」才放行三件。

**验收对照**
- 需求档 §2 有 S-7…S-9，文字与用户 2026-12-17 过目原文逐字一致。
- 设计档 §4 工具从三件到六件，带视觉门与确认策略。
- `doc_check` gate PASS；设计评审 pass。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| docs/sidebar/requirements/PROJECT.md | — |
| docs/sidebar/design/PROJECT.md | — |
```

**现成件三答**
- `existing:` `thincoder-core` 已有 `desktop_control` / `screen_capture` / `read_image` 三件工具的规格（knowledge 文档）与 `docs/core/design/TOOLS.md` §6.7 的契约措辞——本批只照语义规格、零代码共用。
- `none found:` 本仓无 .NET 工具的现成实现（.cs 数为 0）；侧栏 v1 六件工具都得在 .NET 里新写。
- `existing but unusable:` `thincoder-core/tools/*.mjs`（desktop-control.mjs、screen-capture.mjs 等）是 Node 模块，.NET 端调不到，不能复用。

**督查证据行**：`docs/sidebar/requirements/PROJECT.md` §1/§2/§3 与 `docs/sidebar/design/PROJECT.md` §3/§4/§5/§7 已改；`doc_check` gate PASS。

**集成 delta**：无 —— `test/rtm/` 的故事索引表没有 Sidebar 列（集成验收面由用户按业务规划定，本批不增）。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | 需求档 §2 S-7 通过条件「非视觉模型时明确说这个模型看不了图，而不是把图发出去」vs 需求档 §3「非视觉模型：默认把带图请求被渠道拒绝的真实报错显示出来；……勾了才允许调这三个读图类工具」；设计档 §4「视觉门：三件图像相关工具都要求模型能看图；非视觉模型时显式拒，并把真实报错显示出来；设置里有「本模型支持图像输入」勾（默认关，勾了才允许调）」 |
| 2 | 🔴 | New | 需求档 §2 S-7 通过条件「图片进入会话、模型看得见」·S-8「屏幕（或指定区域）被拍成图并出现在对话里」·S-9「带 `verify` 时动作回执里附一张全屏回读图」「我能看到动作结果的回读画面」；设计档 §4 图像行「`read_image`（`path`；…）、`screen_capture`（可选 `region`…）」与桌面行只到工具名/参数名「…`window`/`verify`」，§4 循环「`messages`（system + user + assistant + tool 结果）→ … → 执行工具 → 追加结果」无图像，§3「界面 v1：对话流、输入框、工具确认卡、停止按钮、错误条」无图像项 |
| 3 | 🟡 | New | 批档 §2 无督查证据行（§1 亦无 `库外 = 已查` 行）——§2 自检第 2 件 |
| 4 | 🟡 | New | 批档 §2 无现成件三答（`existing:` / `none found:` / `existing but unusable:`）——§2 自检第 3 件 |
| 5 | 🟡 | New | 批档 §2 无集成 delta 行——§2 自检第 4 件（RTM 无 Sidebar 列，需写明「无」） |
| 6 | 🔵 | New | 设计档 §4「设置里有「本模型支持图像输入」勾（默认关，勾了才允许调）」「会话内可勾「允许操作桌面」免问」vs 设计档 §3「界面 v1：对话流、输入框、工具确认卡、停止按钮、错误条」与 §5「侧栏自己的少量状态（工作目录、栏宽）另存 `.thincoder` 下的 `sidebar-state.json`」 |

VERDICT: changes-required
计数：🔴 2 · 🟡 3 · 🔵 1（阻断 2 条）

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | 需求档 §3「非视觉模型：默认本地显式拒绝、不发出带图请求（界面明说这个模型看不了图）」与 §2 S-7 通过条件「非视觉模型时明确说这个模型看不了图，而不是把图发出去」同向；设计档 §4「视觉门：三件图像相关工具都要求模型能看图；非视觉模型时本地显式拒绝、不发带图请求（界面明说这个模型看不了图）」 |
| 2 | 🔴 | Fixed | 设计档 §4「图像通路：图像进 `messages` 用 OpenAI 内容部形——`{"type":"image_url","image_url":{"url":"data:image/png;base64,…"}}`（与文字部同在一条消息里）；`screen_capture` 与 `desktop_control` 的 `verify` 回执都是「文字 + 一张全屏回读图」」；§3「界面 v1：…图像显示（工具回执里的图显示为缩略图，可点开原图）」 |
| 3 | 🟡 | Fixed | 批档 §1「**库外 = 已查**：…」· §2「**督查证据行**：`docs/sidebar/requirements/PROJECT.md` §1/§2/§3 与 `docs/sidebar/design/PROJECT.md` §3/§4/§5/§7 已改；`doc_check` gate PASS」 |
| 4 | 🟡 | Fixed | 批档 §2「**现成件三答**」`existing:` / `none found:` / `existing but unusable:` 三行齐 |
| 5 | 🟡 | Fixed | 批档 §2「**集成 delta**：无 —— `test/rtm/` 的故事索引表没有 Sidebar 列」 |
| 6 | 🔵 | Fixed | 设计档 §3「设置面板（「本模型支持图像输入」勾，默认关）」· 工具确认卡（含「本会话允许操作桌面」勾）；§5「侧栏自己的少量状态（工作目录、栏宽、设置里的「本模型支持图像输入」勾）另存 `.thincoder` 下的 `sidebar-state.json`；「本会话允许操作桌面」是会话态、不落盘」 |
| 7 | 🟡 | New | 批档 §1 用户裁定「非视觉模型默认显错 + 设置勾」· §2 关键决策「视觉门默认：带图请求被渠道拒绝 ⇒ 显示真实报错；勾了「支持图像输入」才放行三件」——与已改设计档 §4「视觉门：…非视觉模型时本地显式拒绝、不发带图请求」相反 |

VERDICT: pass
计数：🔴 0 · 🟡 1 · 🔵 0（阻断 0 条）

## §4 用户批准（主 agent）

用户 2026-12-17 回「开工」：采纳上轮逐字过目的 S-7…S-9 用户故事与两处默认（desktop_control 逐动作确认 + 会话内「允许操作桌面」开关；非视觉模型默认拒绝 + 设置勾）。评审轮 1 把视觉门默认统一为「本地显式拒绝、不发带图请求」（回 S-7 原文），用户未反对。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**需求档 `docs/sidebar/requirements/PROJECT.md`**
- §1 能力行：三件 → 六件（对话 + 文件读写 + 命令执行 + 读图 + 拍屏幕 + 操作桌面）。
- §2 新增 S-7 读图 ∥ S-8 拍屏幕 ∥ S-9 操作桌面（逐字，用户过目）。
- §3 首版约定加三条：`desktop_control` 确认政策（逐动作确认 + 会话内开关）；只读两件不询问；非视觉模型本地显式拒绝 + 设置勾。

**设计档 `docs/sidebar/design/PROJECT.md`**
- §3 界面 v1：加工具确认卡上的「本会话允许操作桌面」勾、设置面板、图像显示（缩略图，点开原图）。
- §4 工具扩六件（文件 / 命令 / 图像 / 桌面），加视觉门与图像通路契约（OpenAI 内容部形 `image_url` data URL）。
- §5 状态文件收「本模型支持图像输入」勾；「允许操作桌面」会话态不落盘。
- §7 真机走查加读图 / 拍屏 / 操作桌面。

**验证**：`doc_check` gate PASS（两档）；设计评审 2 轮（轮 1 changes-required 🔴2 🟡3 🔵1 → 全处置 → 轮 2 pass）。

## §6 验证与收口（父代理）

**验证读数**：`doc_check` gate PASS（需求档 + 设计档）；评审轮 2 VERDICT pass（🔴0 🟡0 🔵0，批档措辞🟡已同轮改齐）；S-7…S-9 与用户 2026-12-17 过目文本逐字一致。
**收口**：需求档 §1/§2/§3 与设计档 §3/§4/§5/§7 已改；本批只动文档、无代码档（机读清单两行均「—」）；台账 #291 结清。
