# 2026-12-17 · sidebar-thinking-markdown
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「sidebar用了一下，有两个问题：1. 思考没有输出，他在想的时候像死了一样。2. markdown支持很差，表格都不能显式。」。
> 台账 = #301「sidebar-thinking-markdown」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 11b99d7ba7f93105d5f3737f72739c66f8cda483
- **用户报告**：2026-12-17「sidebar用了一下，有两个问题：1. 思考没有输出，他在想的时候像死了一样。2. markdown支持很差，表格都不能显式。」
- **根因实读**：`OpenAiClient.Accumulate` 只收 `delta.content` 与 `delta.tool_calls`，不认 `delta.reasoning_content` / `delta.reasoning` ⇒ 思考期间界面无一字输出；`index.html` 的 `mdToHtml` 只有标题/无序列表/粗体/行内码/围栏代码块，无表格、有序列表、斜体等。
- **库外 = 已查**：`glm-websearch`「OpenAI compatible SSE streaming delta reasoning_content field DeepSeek Qwen reasoning」→ 10 条相关（vLLM Reasoning Outputs、LiteLLM reasoning_content、Verda「When streaming, it arrives in delta.reasoning_content」），确认 `delta.reasoning_content` 是 OpenAI 兼容流的事实字段；`delta.reasoning` 亦被部分网关使用（一并收）。
- **本批判据**：思考增量经桥 `thinking` 实时显示于气泡顶部折叠块；Markdown 出表格（窄栏可横向滚动）、有序列表、斜体/删除线/引用/分隔线。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：模型思考时侧栏一字不出（用户以为死了）；Markdown 表格等不渲染（pipe 原文露出），长答难读。修后思考流实时可见、表格真表。

**本批条目（覆盖）**
- 需求档：S-16 加表格（横向滚动）；新增 S-34「思考过程有输出」；§3 首版约定补「思考显示」。
- 设计档：§3 界面（Markdown 渲染面 + 思考块）；§4 新增「思考流」条。
- 代码：`OpenAiClient.cs`（`ChatResult.Reasoning`、`onReasoningDelta` 参数、`Accumulate` 读 `reasoning_content`/`reasoning`、改 `internal` 供 selftest）；`AgentLoop.cs`（传 reasoning 回调→桥 `thinking`）；`index.html`（`thinking` 消息、`renderAssistant` 思考块、Markdown 渲染器扩充 + CSS）；`SelfTest.cs`（`TestReasoningDelta` 4 断言）。
- 单测（批内）：`docs/batches/2026-12-17-sidebar-thinking-markdown.test.mjs`（3 例：表格、有序列表/斜体/引用/分隔线、围栏代码块）。

**关键决策**
- 思考内容不落盘、不回发（不写进会话 `messages`，免思考回声键 400）；只当轮显示。
- `<details>` 思考块：正文未到前默认展开，正文开始后折叠（仍可展开）。
- 表格包 `.tablewrap` 横向滚动（侧栏 280–720 DIP，宽表放不下）。
- 单测从 `index.html` 原样抽出 `esc…mdToHtml` 函数直驱行为断言（不复制实现）。

**验收对照**
- `dotnet build` 0 error；`--selftest` all passed（含 `sse.reasoning.*` 4 断言）；node 单测 3/3；`doc_check` gate PASS。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/wwwroot/index.html | — （748 内容行） |
| thincoder-sidebar/Agent/OpenAiClient.cs | — |
| thincoder-sidebar/Agent/AgentLoop.cs | — （717 内容行） |
| thincoder-sidebar/SelfTest.cs | — |
| docs/batches/2026-12-17-sidebar-thinking-markdown.test.mjs | — （批内单测，收口前删除） |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

第 1 轮 · 全范围评审（4 文件 + 批内单测）· 无 🔴

| # | 严重级 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | New | index.html · `renderAssistant` 的 `(raw ? '' : ' open')` |
| 2 | 🔵 | New | index.html · `tool_result` 分支的 `current = null`（无 `flushRender`） |
| 3 | 🔵 | New | index.html · `isTableSep` 的 `-{2,}` 量词 |
| 4 | 🔵 | New | index.html · `mdToHtml`（~83 行） |

计数：🔴 0 · 🟡 1（可选，未标必须修）· 🔵 3
VERDICT: pass

## §4 用户批准（主 agent）

用户 2026-12-17 报告两个问题（思考无输出、Markdown 表格不显示），授权修。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**代码**：
- `OpenAiClient.cs`：`ChatResult.Reasoning`；`StreamAsync` 加 `onReasoningDelta`（可选）；`Accumulate` 读 `delta.reasoning_content` / `delta.reasoning` 并回调（改 `internal` 供 selftest）。
- `AgentLoop.cs`：`StreamAsync` 传 reasoning 回调 → 桥 `thinking`（带 sessionId）。
- `index.html`：`thinking` 消息处理；`renderAssistant` 渲染 `<details class="think">`（用户折叠选择存 `dataset.thinkOpen`，`toggle` 事件持久化；无选择时正文未到展开、正文到后折叠）；Markdown 渲染器扩：表格（`tableHtml`，`.tablewrap` 横向滚动，分隔行 `-{1,}`，对齐）、有序列表、斜体/删除线、引用、分隔线；`tool_result`/`confirm`/`error` 分支补 `flushRender()`；CSS 补表/思考块样式。
- `SelfTest.cs`：`TestReasoningDelta`（4 断言）。
**文档**：需求 S-16（表格 + 横向滚动）、新增 S-34（思考过程有输出）、§3 首版约定加「思考显示」；设计 §3 界面 + §4 思考流。
**单测**：`docs/batches/2026-12-17-sidebar-thinking-markdown.test.mjs`（3 例）——收口前删。
**评审**：advisor 1 轮 pass（🟡1 🔵3），4 条全修（thinkOpen 持久化、flushRender 补齐、分隔行 `-{1,}`、抽 `tableHtml`）。

## §6 验证与收口（父代理）

**验证读数**：`dotnet build` 0 error（0 warning）；`--selftest` all passed（exit=0，含 `sse.reasoning.*` 4 断言）；`node --test` 批内单测 3/3；`doc_check` gate PASS。
**评审**：advisor code 1 轮 VERDICT pass（🔴0 🟡1 🔵3，4 条已修）。
**未实测**：真机跑一个会思考的模型看思考流实时出现（需用户试）；真机看表格渲染（未截图）。
**收口**：台账 #301 结清。
