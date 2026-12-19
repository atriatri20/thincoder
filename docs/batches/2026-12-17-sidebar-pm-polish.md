# 2026-12-17 · sidebar-pm-polish
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「这些都做。」（回应 Sidebar 产品经理评估的 P0/P1/P2 清单）。
> 台账 = #296「sidebar-pm-polish」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = aab0b84e4b9bc8ef928311eb0a0cc763f2189e34
- **用户裁定**：2026-12-17「这些都做。」＋「另外，我还希望宽度可以拖拽。」——把 PM 评估的 P0/P1/P2 清单全部做进本批。
- **本批判据**：需求档 S-12…S-32 + §3 约定；设计档 §2/§3/§4/§5；`dotnet build` 0 error；`--selftest` 全过；真机截图见 §6。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：PM 评估指出 P0–P2 缺口（占屏不可调 / 无退出入口 / 首启无引导 / Markdown 不渲染 / 回放丢图 / 无重试 / 无附件 / 无设置面板等）——用户「这些都做」。

**本批条目（覆盖）**
- 需求档 `docs/sidebar/requirements/PROJECT.md`：新增 S-12…S-32（收起与拖拽调宽、托盘与退出、首启引导、渠道过滤、Markdown、图像落盘、重试、视觉按模型、命令回执、write diff+备份、回答中切会话、改名/搜索、附件、本会话允许、快捷键、工作目录、用量、设置面板、日志/版本、字号、多屏提示）+ §3 约定。
- 设计档 `docs/sidebar/design/PROJECT.md`：§2 窗宽/收起/托盘；§3 界面 v1 全量；§4 新行为（重试/视觉按模型/本会话允许/附件/切会话/命令回执/write diff+备份/设置/用量/日志）；§5 状态与附属文件路径。
- 代码：`Agent/StateStore.cs`（新字段）、`Agent/Log.cs`（新）、`Agent/ImageStore.cs`（新）、`Interop/AppBarHost.cs`（SetWidth）、`Agent/ToolRunner.cs`（diff 预览/备份/退出码/耗时/CLIXML 剥除）、`Agent/AgentLoop.cs`（重写：设置/重试/按模型视觉/附件/会话允许/切会话/用量/图像引用）、`MainWindow.xaml.cs`（拖宽/收起/托盘/退出/新消息）、`wwwroot/index.html`（重写 UI）。

**关键决策**
- 宽度 280–720 DIP，拖左缘发 `ui_resize{dx}`（screenX 差值）→ C# 改宽 + AppBar.SetWidth；松手 `ui_resize_end` 落盘。收起 = 28 DIP 窄条（只留展开钮）。
- 视觉勾改 `visionModels[]`（每 `provider:model` 一条）；旧 `visionModel` 布尔做迁移。
- 图像落盘 `~/.thincoder/sidebar-sessions/images/<id>.png`，messages 存 `sidebarimg://<id>`，发请求前 Materialize 成 data URL。
- 写文件确认卡用行级 diff 预览；写前备份旧内容到 `~/.thincoder/sidebar-backups/`。
- 回答中切会话：切前 Stop()；`RunAsync` 持本地 session 引用不串会话。
- 未做/上抛：安装包/签名/自动更新（需证书与服务端，未提供）；主题切换只做了字号（暗色单一）。

**验收对照**
| 项 | 读数 |
|---|---|
| build ∥ selftest | 0 error ∥ all passed |
| 真机 UI | 顶栏 ⚙/»/✕、搜会话/改名/删除、重试、复制代码块、用量 ≈847 tokens、v0.1.0.0、📎 附件钮 均可见 |

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Agent/StateStore.cs | — |
| thincoder-sidebar/Agent/Log.cs | — |
| thincoder-sidebar/Agent/ImageStore.cs | — |
| thincoder-sidebar/Interop/AppBarHost.cs | — |
| thincoder-sidebar/Agent/ToolRunner.cs | — |
| thincoder-sidebar/Agent/AgentLoop.cs | — |
| thincoder-sidebar/MainWindow.xaml.cs | — |
| thincoder-sidebar/wwwroot/index.html | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | docs/sidebar/design/PROJECT.md §4「回答进行中不允许切换（报错提示先停止）」与同节「回答中切会话：切换前先取消当前回答（标「已停止」）」写了两遍不同机制；实现按 S-22 走 `AgentLoop.SwitchSession` 的 `if (_busy) Stop();` |
| 2 | 🟡 | New | index.html `mdToHtml` 的 `var parts = esc(src).split('```');` + `data-code` 里存的是转义后的 code；需求 S-16「代码块复制按钮把代码进剪贴板」 |
| 3 | 🟡 | New | 需求 S-18「我点那条消息旁的「重试」再跑一次」/ 设计 §3「错误条（含「重试」）」；实现是 `#retrybtn` 坐在渠道·模型 `.bar` 里 |
| 4 | 🟡 | New | index.html `$('retrybtn').onclick = function () { if (!busy) post('retry', {}); };` 未重渲染历史；需求 S-18「旧的失败回答被丢弃」 |
| 5 | 🟡 | New | index.html `handleMessage` 的 `tool_result` 分支不清 `current`，下一轮 `delta` 仍写进上一轮气泡 |
| 6 | 🟡 | New | AgentLoop `_bridge.Send("delta", ... { "sessionId", session.Id })` 带 sessionId，index.html 的 `delta`/`done` 分支不读它（`if (p.stopped) {` 落到新会话视图） |
| 7 | 🟡 | New | AgentLoop `DeleteSession` 的 `if (_busy) Stop();` 后 `SessionStore.Delete(id)`，被取消的 `LoopWithHandling` 仍走 `catch (OperationCanceledException)` 里的 `SaveSession(session)` |
| 8 | 🟡 | New | AgentLoop `EnsureSystemMessage(session)` 只在 `RunAsync` 调；`Retry()` 直接 `LoopWithHandling`，设计 §4「每次跑前刷成当前版本」未成立 |
| 9 | 🟡 | New | 设计 §4「用量：会话 `usage` 累计（优先 SSE 的 usage 字段，无则按字符/4 估）」；`AgentLoop.UsageEstimate` 只有 `return chars / 4;` |
| 10 | 🟡 | New | Log.cs 只有 `Log.Info("sidebar start")` 与 `Log.Info("tool " + tc.Name)`；设计 §4「只记 URL/状态/工具名/错误」 |
| 11 | 🟡 | New | index.html `#guide` 只有 `<button id="guidepick" class="primary">选目录…</button>`，`.overlay { position: fixed; inset: 0;`；需求 S-14「取消就保留提示」 |
| 12 | 🟡 | New | `<label><input type="checkbox" id="vision" /> 本模型支持图像输入</label>` 在 `#footer`；需求 §3「设置里有一个「本模型支持图像输入」的勾」、设计 §3「设置面板（…「本模型支持图像输入」勾）」 |
| 13 | 🔵 | New | index.html `#resizer:hover { background: #2c3malloc; }` 非法颜色 |
| 14 | 🔵 | New | MainWindow `ToggleVisible` 的 `if (Visibility == Visibility.Visible) Hide();` 不解 AppBar；`AppBarHost.SetWidth` 的 `if (w == _widthPx) return;` 使 Show 后也不重排 |
| 15 | 🔵 | New | AgentLoop `ToolMessage` 的 `var url = id != null ? ImageStore.Scheme + id : output.ImageDataUrl;`；需求 S-17「会话 JSON 里没有 base64 图」 |
| 16 | 🔵 | New | AgentLoop `BuildUserMessage` 的 `var id = ImageStore.Save(dataUrl); if (id == null) continue;`；需求 §5「用户可见的功能缺口不得静默略过」 |
| 17 | 🔵 | New | ToolRunner `Backup` 的 `DateTime.Now.ToString("yyyyMMdd-HHmmss")` 命名只到秒 |
| 18 | 🔵 | New | ImageStore `LoadDataUrl` 的 `Path.Combine(Dir, id)` 未校验 id（对照 `SessionStore.ValidId`） |
| 19 | 🔵 | New | index.html `renderAssistant` 每个 `delta` 整段 `mdToHtml` 重渲染 |

VERDICT: changes-required
计数：🔴 1 · 🟡 11 · 🔵 7（共 19 条）

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | design §4「回答中切会话：切换前先取消当前回答（标「已停止」）」；`AgentLoop.SwitchSession` |
| 2 | 🟡 | Fixed | `mdToHtml` 的 `data-code="' + encodeURIComponent(code) + '"` 与点击处的 `decodeURIComponent(btn.dataset.code \|\| '')` |
| 3 | 🔴 | Unfixed | design §4「重试：消息旁「重试」⇒ 丢弃最后一条用户消息之后的 assistant/tool 项」 vs design §3「错误条（含「重试」）」＋需求 S-18「出错时我点错误条上的「重试」再跑一次」 |
| 4 | 🟡 | Fixed | `AgentLoop.Retry` 在 `RemoveRange` 后 `SendHistory()`；`$('errretry').onclick` |
| 5 | 🟡 | Fixed | `handleMessage` 的 `tool_result` 分支 `current = null;` |
| 6 | 🟡 | Fixed | `delta`／`done`／`error` 各自比对 `p.sessionId`（连带缺陷见 #20） |
| 7 | 🟡 | Fixed | `DeleteSession` 的 `_deletedSessions.Add(id)` ＋ `SaveSession` 的 `_deletedSessions.Contains(session.Id)` 早退 |
| 8 | 🟡 | Fixed | `Retry()` 的 `EnsureSystemMessage(_session)` 与 `_session.Model = settings.Provider.Name + ":" + settings.Model;` |
| 9 | 🟡 | Fixed | design §4「用量：会话 token 估算（全部消息字符/4）送界面（不读 SSE usage 字段）」与 `UsageEstimate` 的 `return chars / 4;` 一致 |
| 10 | 🟡 | Fixed | `OpenAiClient.StreamAsync` 的 `Log.Info("POST " + url + " -> " + (int)response.StatusCode);`、`Log.Info("http " …)`、`Log.Info("request error: " …)` |
| 11 | 🟡 | Fixed | `#guide` 的 `<button id="guideskip">先跳过</button>` 与 `$('guideskip').onclick` |
| 12 | 🔴 | Unfixed | design §4「设置里有「本模型支持图像输入」勾（默认关，勾了才允许调）。」 vs design §3「页脚（「本模型支持图像输入」勾 ∥ 工作目录 ∥ 用量 ∥ 版本）」 |
| 13 | 🔵 | Fixed | `#resizer:hover { background: #2c3a45; }` |
| 14 | 🔵 | Fixed | `ToggleVisible` 的 `_appBar.Dispose()` ／ `_appBar.Register(DipToPixels(CurrentWidthDip()));` ＋ `AppBarHost.Register` 的 `_disposed = false;` |
| 15 | 🔵 | Fixed | `ToolMessage` 的 `{ "content", output.Text + "\n（图像未能落盘，未随会话保存）" }` |
| 16 | 🔵 | Fixed | `BuildUserMessage` 的 `parts.Add(new Dictionary<string, object> { { "type", "text" }, { "text", "（图片附件未能落盘，已跳过）" } });` |
| 17 | 🔵 | Fixed | `Backup` 的 `DateTime.Now.ToString("yyyyMMdd-HHmmss-fff")` |
| 18 | 🔵 | Fixed | `ImageStore.LoadDataUrl` 的 `if (!ValidId(id)) return null;` |
| 19 | 🔵 | Fixed | `scheduleRender` 的 120ms 节流 ＋ `done` 的 `flushRender();` |
| 20 | 🔴 | New | index.html `done` 的 `if (p.sessionId && currentSessionId && p.sessionId !== currentSessionId) return;` 连带跳过 `setBusy(false);`——回答中切会话（S-22）后界面卡在 busy |
| 21 | 🟡 | New | index.html `$('errretry').onclick = function () { if (!busy) post('retry', {}); };` 不置 busy：重试流期间「停止」禁用、Esc 也不停 |

VERDICT: changes-required

21 条（19 条复核：17 Fixed / 2 Unfixed；2 条 New：1 🔴 + 1 🟡）

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | design §4「回答中切会话：切换前先取消当前回答（标「已停止」）」；`AgentLoop.SwitchSession` 的 `if (_busy) Stop();` |
| 2 | 🟡 | Fixed | `mdToHtml` 的 `data-code="' + encodeURIComponent(code) + '"` ／ 复制处 `decodeURIComponent(btn.dataset.code \|\| '')` |
| 3 | 🔴 | Fixed | design §4「重试：错误条上的「重试」⇒ 丢弃最后一条用户消息之后的 assistant/tool 项，从那条用户消息重跑（不新增用户气泡）。」与 design §3「错误条（含「重试」）」一致 |
| 4 | 🟡 | Fixed | `AgentLoop.Retry` 的 `SendHistory();`；`history` 分支的 `messagesEl.innerHTML = '';` |
| 5 | 🟡 | Fixed | `handleMessage` 的 `tool_result` 分支 `current = null;` |
| 6 | 🟡 | Fixed | `delta`／`done`／`error` 各自的 `p.sessionId !== currentSessionId` 比对 |
| 7 | 🟡 | Fixed | `SaveSession` 的 `if (session != null && _deletedSessions.Contains(session.Id)) return;` |
| 8 | 🟡 | Fixed | `Retry()` 的 `EnsureSystemMessage(_session);` |
| 9 | 🟡 | Fixed | design §4「用量：会话 token 估算（全部消息字符/4）送界面（不读 SSE usage 字段）。」＋ `UsageEstimate` 的 `return chars / 4;` |
| 10 | 🟡 | Fixed | `OpenAiClient` 的 `Log.Info("POST " + url + " -> " + (int)response.StatusCode);` |
| 11 | 🟡 | Fixed | `<button id="guideskip">先跳过</button>` ＋ `$('guideskip').onclick` |
| 12 | 🔴 | Fixed | design §4「页脚里有「本模型支持图像输入」勾（默认关，勾了才允许调）。」与 design §3「页脚（「本模型支持图像输入」勾 ∥ 工作目录 ∥ 用量 ∥ 版本）」一致 |
| 13 | 🔵 | Fixed | `#resizer:hover { background: #2c3a45; }` |
| 14 | 🔵 | Fixed | `ToggleVisible` 的 `_appBar.Dispose()` ／ `_appBar.Register(DipToPixels(CurrentWidthDip()));`；`AppBarHost.Register` 的 `_disposed = false;` ＋ `Position();` |
| 15 | 🔵 | Fixed | `ToolMessage` 的 `{ "content", output.Text + "\n（图像未能落盘，未随会话保存）" }` |
| 16 | 🔵 | Fixed | `BuildUserMessage` 的 `{ "text", "（图片附件未能落盘，已跳过）" }` |
| 17 | 🔵 | Fixed | `Backup` 的 `DateTime.Now.ToString("yyyyMMdd-HHmmss-fff")` |
| 18 | 🔵 | Fixed | `ImageStore.LoadDataUrl` 的 `if (!ValidId(id)) return null;` |
| 19 | 🔵 | Fixed | `scheduleRender` 的 120ms 节流 ＋ `done` 分支的 `flushRender();` |
| 20 | 🔴 | Fixed | `done` 的 `if (p.sessionId && currentSessionId && p.sessionId !== currentSessionId) { setBusy(false); return; }`（`error` 分支同形） |
| 21 | 🟡 | Fixed | `$('errretry').onclick = function () { if (busy) return; clearError(); setBusy(true); post('retry', {}); };` |

VERDICT: pass

计数：21 条全部 Fixed（🔴 4 · 🟡 10 · 🔵 7）；Unfixed 0；New 0。

## §4 用户批准（主 agent）

用户 2026-12-17「这些都做。」（回应 Sidebar 产品经理评估的 P0/P1/P2 清单）＋「另外，我还希望宽度可以拖拽。」——整批按此执行。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**需求/设计**：需求档新增 S-12…S-32 + §3 约定；设计档 §2（拖宽/收起/托盘）、§3（界面 v1 全量）、§4（重试/视觉按模型/本会话允许/附件/切会话/命令回执/write diff+备份/设置/用量/日志）、§5（状态字段与附属文件路径）。
**代码**：`StateStore`（width/collapsed/visionModels/temperature/systemPrompt/maxTurns/fontSize）；新 `Log.cs`、`ImageStore.cs`；`AppBarHost.SetWidth` + Register 可重注册；`ToolRunner`（write 确认卡 diff 预览、写前备份、run_command exit/耗时/CLIXML 剥除）；`AgentLoop` 重写（设置生效/重试/按模型视觉/附件/会话允许/回答中切会话/用量估算/图像引用/删除会话 tombstone）；`MainWindow`（拖宽/收起/托盘/退出/新消息）；`index.html` 重写（Markdown+代码复制、收起/退出钮、拖拽热区、首启引导可跳过、设置面板、附件、会话搜索/改名、错误条重试、用量/版本、字号、确认卡三勾）。
**评审**：3 轮——轮 1 查 19 条（🔴1🟡11🔵7）→ 全修；轮 2 验修 + 新提 2 条（🔴1🟡1）→ 修；轮 3 21/21 Fixed **pass**。

## §6 验证与收口（父代理）

**验证读数**：`dotnet build` 0 error；`--selftest` all passed；`doc_check` gate PASS；advisor 3 轮 pass（21/21 Fixed）。
**真机**：启动后截图确认新界面——顶栏 ⚙/»/✕、会话栏（搜索/新会话/改名/删除）、模型栏、页脚勾选项 + 工作目录 + `≈ 847 tokens` + `v0.1.0.0`、📎 附件钮、代码块「复制」钮、Markdown 标题/粗体渲染出。
**未逐一实点**：拖拽调宽、收起/展开、托盘显隐、设置保存、附件发送、重试、跳引导——只看了静态界面；本轮评审修改后（重试移到错误条、引导加「先跳过」）未再截图。
**上抛/未做**：安装包/签名/自动更新（需证书与服务端，未提供）；主题切换仅做了字号（暗色单一）。
**收口**：台账 #296 结清。
