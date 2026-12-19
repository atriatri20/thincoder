# 2026-12-17 · sidebar-history-load
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「sidebar重启的时候加载会话历史好像有问题，进去是空白，要切到其他会话再切回来才能显示。」。
> 台账 = #311「sidebar-history-load」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = a097ac57e8ef0118a91bb0347210be82ea060c02
- **用户要求**：用户 2026-12-17「sidebar重启的时候加载会话历史好像有问题，进去是空白，要切到其他会话再切回来才能显示。」
- **实测复现**：重启（pid 12804，20:49:45 sidebar start）3s 截图：对话区空白（会话下拉=「你好！」、模型/tokens 正常）；20s 后仍空白。切到小会话「看看我的屏幕上有什么」→ 正常显示；切回「你好！」→ 约 8s 后显示。
- **实测读数**：会话 f469dc… 960 条消息，160 条带图；图片落盘 62,012,245 B → base64 82.7M 字符 → `SendHistory` 那条 JSON ≈ 83 MB。
- **根因**：`MainWindow.OnLoaded` 在 `Navigate()` 之后立刻 `Initialize()`（SendConfig→SendSessions→SendHistory），WebView2 文档「若消息发出前发生导航，消息被丢弃」；页面加载后 JS 发 `ui_request`，C# 只回 `SendUi()`，没重发状态/历史。另 `SendHistory` 把每张图的 base64 内嵌进桥消息（83 MB），又慢又易丢。
- **本批判据**：① `ui_request` 后回全量状态（config/sessions/history + ui）；② history 的缩略图改走虚拟主机 URL `https://sidebarimg.local/<id>`（映射 images 目录），桥消息只带 URL + imageId。
- **库外 = 已查**：已查：WebView2 `PostWebMessageAsJson` 文档「The message is delivered asynchronously. If a navigation occurs before the message is posted to the page, the message is discarded.」→ relevant（Microsoft Learn / WebView2Feedback）
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：重启后历史空白，用户要切会话才显示（S-11 通过条件「重启侧栏后会话列表与消息仍在」）。

**本批条目（覆盖）**
- `MainWindow.xaml.cs`：`ui_request` 分支 → `SendUi()` + `_agent.ResendState()`；`OnLoaded` 加 `sidebarimg.local` 虚拟主机映射到 `ImageStore.Dir`；桥消息异常记日志（不再静默吞）。
- `AgentLoop.cs`：新增 `ResendState()`（SendConfig → SendSessions → SendHistory）。
- `AgentLoop.Session.cs`：`SendHistory` 的缩略图用 `ImageStore.UrlOf(imgRef)`（URL），不再 `LoadDataUrl` base64。
- `ImageStore.cs`：`UrlHost = "https://sidebarimg.local/"` + `UrlOf(id)`（校验 id + 文件在盘上）。
- `SelfTest.cs`：`image.url.*` 断言。
- 文档：设计 §3 桥（ui_request 握手 + 虚拟主机缩略图）；设计 §4 图像通路/会话图像条文；需求 S-11 通过条件。

**关键决策**：缩略图走 WebView2 虚拟主机（只读映射 images 目录），避免桥消息内嵌 base64；`ui_request` 是页面脚本挂好监听后的主动信号，拿它做状态重同步。

**验收对照**：build 0 error；selftest all passed（含 `image.url.*`）；doc_check PASS；重启侧栏不切会话就能看到历史。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/MainWindow.xaml.cs | — |
| thincoder-sidebar/Agent/AgentLoop.cs | — |
| thincoder-sidebar/Agent/AgentLoop.Session.cs | — |
| thincoder-sidebar/Agent/ImageStore.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `MainWindow.xaml.cs` `OnLoaded` 虚拟主机映射块的 `catch { }`（静默吞，无 `Log.Info`） |
| 2 | 🔵 | New | `MainWindow.xaml.cs` `OnLoaded` 的 `"sidebarimg.local"` 字面量 vs `ImageStore.UrlHost` |
| 3 | 🔵 | New | `SelfTest.cs` `TestImagePaths` 的 `Check("image.url.ok", ImageStore.UrlOf(tmpId) == ImageStore.UrlHost + tmpId)` |
| 4 | 🔵 | New | `MainWindow.xaml.cs` `OnWebMessage` 的 `ui_request` 分支（只重发 state，不重发 busy/在流内容） |

VERDICT: pass
计数：🔴 0 · 🟡 1（可选，非必修） · 🔵 3

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | `MainWindow.OnLoaded` 虚拟主机映射块现在写日志：`catch (Exception ex) { Log.Info("sidebarimg host mapping failed: " + ex.Message); }` |
| 2 | 🔵 | Fixed | `MainWindow.OnLoaded` 从 `ImageStore.UrlHost` 派生主机名：`var imgHost = new Uri(ImageStore.UrlHost).Host;`，映射处不再有第二份字面量 |
| 3 | 🔵 | Fixed | `SelfTest.TestImagePaths` 断言改为字面主机：`Check("image.url.ok", ImageStore.UrlOf(tmpId) == "https://sidebarimg.local/" + tmpId);`，并注明临时文件落进用户 images 目录 |
| 4 | 🔵 | Unfixed | 无理由不修。`AgentLoop.ResendState` 仍然只发三件：`SendConfig();` / `SendSessions();` / `SendHistory();` —— `ui_request` 路径不含 busy/流式状态 |

计数：4 条（Fixed 3、Unfixed 1、🔴 0）。第 4 条为 🔵 可选，不阻断。

VERDICT: pass

## §4 用户批准（主 agent）

- 用户 2026-12-17「sidebar重启的时候加载会话历史好像有问题，进去是空白，要切到其他会话再切回来才能显示。」——授权修启动历史加载。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（主 agent）**
- `MainWindow.xaml.cs`：`ui_request` → `SendUi()` + `_agent.ResendState()`；`OnLoaded` 加 `sidebarimg.local` 虚拟主机映射（主机名从 `ImageStore.UrlHost` 派生，失败写日志）；桥发送异常写日志。
- `Agent/AgentLoop.cs`：`ResendState()`（SendConfig → SendSessions → SendHistory）。
- `Agent/AgentLoop.Session.cs`：`SendHistory` 缩略图用 `ImageStore.UrlOf(imgRef)`（URL），不再 `LoadDataUrl` base64。
- `Agent/ImageStore.cs`：`UrlHost` + `UrlOf(id)`（校验 id + 文件在盘上）。
- `SelfTest.cs`：`image.url.traversal` / `image.url.missing` / `image.url.ok`（字面主机名）。
- 文档：设计 §3 加「启动握手（#311）」、§4 图像通路与「会话」条改 URL；需求 S-11 加「启动后直接显示，不用切会话」、S-17 加「history 桥消息也不内嵌 base64」。
- 评审 2 轮：轮 1 pass（🟡1 可选 + 🔵3）→ 修 3 条（映射失败写日志、主机名派生、SelfTest 字面主机名）；轮 2 pass（剩 1 条可选 🔵：ui_request 重发不含 busy/流式状态——正常启动不触发）。

## §6 验证与收口（父代理）

**验证与收口**
- `dotnet build`：0 warning / 0 error；`--selftest` all passed；`doc_check(mode=gate)` PASS。
- 修前复现读数：重启后 3s ∥ 23s 截图都空白（下拉=你好！、tokens 48104）；切小会话正常；切回约 8s 后显示。会话 f469dc… 960 消息、160 条带图；图片 62,012,245 B → base64 82.7M 字符 → history JSON ≈ 83 MB。
- 修后真机：重启（pid 15892，20:55:08 sidebar start）4s 截图直接显示「你好！」历史（未切会话）；Ctrl+Home 到顶正常；PageDown 后带图消息（「已拍屏幕 2560x1440 [图片]」等）缩略图正常加载；日志无 `sidebarimg host mapping failed`。
- 未做：1 条可选 🔵（ui_request 重发不含 busy 状态）。
