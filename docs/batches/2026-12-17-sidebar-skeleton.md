# 2026-12-17 · sidebar-skeleton
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17 指令「开工」；承 #290/#291 已收口（需求 = docs/sidebar/requirements/PROJECT.md，设计 = docs/sidebar/design/PROJECT.md）。
> 台账 = #292「sidebar-skeleton」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：AUTO 模式已开 · 用户 2026-12-17 回「开工」授权本批
批起 sha = acdc4d7c1e04eb21927eb386d124a6dc7371540c
- **用户裁定**：按 #290/#291 已定的需求与设计写 `thincoder-sidebar/` 代码骨架（.NET Framework 4.8 + WPF + WebView2 壳、AppBar 右侧栏、.NET agent + 六件工具）。
- **本批判据**：`dotnet build` 0 error；`--selftest` 全过；真机启动 → AppBar 占 400px（工作区右缘 2560→2160、窗口 rect 2160..2560）、界面渲染、发消息与停止、退出后工作区恢复。
- **就位实读**：dotnet SDK 10.0.400；`thincoder-sidebar/` 原不存在；docs/sidebar 需求与设计已读。
- **库外 = 已查**：.NET Framework 4.8 / WebView2 / SHAppBarMessage / HttpClient SSE 四题承 #290（已查 3 / 3 / 2 relevant）；本批新查：WPF XAML 编译缺 `System.Web`（构建报 MC1000）→ 加 `Reference Include="System.Web"` 解决（本机实跑证）。
- **自动推进**：未授权 · 结束原因 = 该批收口 · 时间 = 2026-12-17
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：需求与设计已立（#290/#291），但一行代码都没有——本批把 `thincoder-sidebar/` 的骨架落成：能编译、能起窗口、AppBar 占位、WebView2 界面、agent 循环 + 六件工具。

**本批条目（覆盖）**
- `thincoder-sidebar/`：csproj（net48 + UseWPF + WebView2 ∥ ReferenceAssemblies）、app.manifest（PerMonitorV2）、App.xaml(.cs)、MainWindow.xaml(.cs)、Bridge.cs、Interop（NativeMethods ∥ AppBarHost ∥ DesktopInput）、Agent（ConfigReader ∥ StateStore ∥ OpenAiClient ∥ ToolCatalog ∥ Args ∥ ToolRunner ∥ ImageTools ∥ DesktopControlTool ∥ AgentLoop）、SelfTest.cs、wwwroot/index.html。
- `.gitignore`：加 `thincoder-sidebar/bin/` ∥ `thincoder-sidebar/obj/`。

**关键决策**
- JSON：不引 System.Text.Json；用 .NET FW 自带 `JavaScriptSerializer`（`System.Web.Extensions`）+ `System.Web` 引用（XAML 编译期解析依赖，构建报 MC1000 后补）。
- AppBar 定位：提案 = 主屏整块 → `ABM_QUERYPOS` → **只** `rc.Left = rc.Right - width` → `ABM_SETPOS` → `SetWindowPos`（第一版写成了 `right=left; left=right-width`，实测工作区变成 1760 而不是 2160 → 修）。
- `--selftest` 入口：WinExe 无控制台，重定向取 stdout。
- 工作目录 v1：`sidebar-state.json` 的 `workdir`（缺省用户主目录）；首启选目录 UI 未做。
- 视觉门：读 `sidebar-state.json` 的 `visionModel`（布尔）；工具层还没硬拦截。
- 确认门：`write_file` ∥ `run_command` ∥ `desktop_control` 走 UI 确认卡；`read_file` ∥ `read_image` ∥ `screen_capture` 不问。

**验收对照**
- `dotnet build` 0 error；`--selftest` exit 0 全过。
- 真机：AppBar 400px 占位 + 工作区减 400 + 退出恢复；界面起、消息进出、停止取消。

**上抛项 / 未做**
- 首启工作目录选择 UI 未做（暂用 `sidebar-state.json` 的 `workdir`，缺省 `%USERPROFILE%`）。
- 「本模型支持图像输入」设置面板勾未做 UI（读 `sidebar-state.json`）；工具层未按 `VisionEnabled` 硬拒。
- 渠道连不上（本机 newbox 30000 端口此刻不可达）→ 请求会挂到 OS 连接超时；`Timeout=Infinite` 下错误可能要很久才出现（实测 40s+ 未见报错）→ 待加连接阶段超时。
- 图像消息进 `messages`（`role: tool` 的 content 用部数组）未实测（端点不可达）。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/App.xaml.cs | — |
| thincoder-sidebar/Bridge.cs | — |
| thincoder-sidebar/MainWindow.xaml.cs | — |
| thincoder-sidebar/Interop/NativeMethods.cs | — |
| thincoder-sidebar/Interop/AppBarHost.cs | — |
| thincoder-sidebar/Interop/DesktopInput.cs | — |
| thincoder-sidebar/Agent/ConfigReader.cs | — |
| thincoder-sidebar/Agent/StateStore.cs | — |
| thincoder-sidebar/Agent/OpenAiClient.cs | — |
| thincoder-sidebar/Agent/ToolCatalog.cs | — |
| thincoder-sidebar/Agent/Args.cs | — |
| thincoder-sidebar/Agent/ToolRunner.cs | — |
| thincoder-sidebar/Agent/ImageTools.cs | — |
| thincoder-sidebar/Agent/DesktopControlTool.cs | — |
| thincoder-sidebar/Agent/AgentLoop.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | 设计 §4「视觉门」∥ 需求 §3「非视觉模型：默认本地显式拒绝、不发出带图请求」∥ `ToolContext.VisionEnabled`（只在 `AgentLoop.Initialize`/`Submit` 赋值，工具层无读取）∥ 批档 §2「工具层还没硬拦截」 |
| 2 | 🔴 | New | `StateStore` 只有 `Load` 无写路径 ∥ index.html `visionEl`（仅 `visionEl.checked = !!p.vision;`）∥ 需求 §3「设置里有一个「本模型支持图像输入」的勾」 |
| 3 | 🔴 | New | `AgentLoop.ResolveConfirm(id, allow)` ∥ 设计 §3「工具确认卡（含「本会话允许操作桌面」勾）」∥ 需求 §3「另给一个「本会话允许操作桌面」开关」 |
| 4 | 🔴 | New | `AgentLoop.HandleToolCallAsync` 的 `tool_result` payload（只有 `{ "hasImage", output.ImageDataUrl != null }`）∥ 设计 §3「图像显示（工具回执里的图显示为缩略图，可点开原图）」 |
| 5 | 🔴 | New | 需求 §3「工作目录：第一次打开侧栏时选一个工作目录，之后记住」∥ `StateStore.Load` 缺省 `%USERPROFILE%` ∥ 批档 §2「首启工作目录选择 UI 未做」 |
| 6 | 🟡 | New | `AgentLoop.HandleToolCallAsync`「var allow = await tcs.Task.ConfigureAwait(false);」∥ 设计 §4「取消」 |
| 7 | 🟡 | New | `OpenAiClient.StreamAsync`「if (line == null) break;」（无 [DONE] 亦正常收尾）∥ 设计 §4「错误」 |
| 8 | 🟡 | New | `MainWindow.OnLoaded`「_bridge = new Bridge(json => Web.CoreWebView2.PostWebMessageAsJson(json));」∥ `AgentLoop.Submit`「Task.Run(() => RunAsync(settings, text, ct));」（unverified：真机走查未覆盖 delta 路径） |
| 9 | 🟡 | New | `ConfigReader.FillHeaders` ∥ 设计 §5「不把空值或字面量 ${env:VAR} 发出去」 |
| 10 | 🟡 | New | `ConfigReader.Load`（未读 `proxy` ∥ `modelContext`）∥ 设计 §5「读的键」 |
| 11 | 🟡 | New | `DesktopControlTool.Dispatch` focus 分支「if (!DesktopInput.FocusWindow(title)) return ToolRunner.Error("没找到窗口：" + title);」 |
| 12 | 🟡 | New | `MainWindow.OnLoaded` catch「MessageBox.Show("WebView2 初始化失败：" + ex.Message, "ThinCoder Sidebar");」∥ 设计 §6「提示并给 Evergreen bootstrapper」 |
| 13 | 🟡 | New | `ToolRunner.WriteFile`「已写入 」∥ 需求 S-4 通过条件「显示改动」 |
| 14 | 🔵 | New | `ToolRunner.Summarize`（desktop_control 只回 action）∥ `DesktopControlTool.Dispatch` type 分支「已输入 」 |
| 15 | 🔵 | New | 设计 §5「工作目录、栏宽、设置里的「本模型支持图像输入」勾」∥ `MainWindow.SidebarWidthDip` |

🔴 5 · 🟡 8 · 🔵 2 = 15
VERDICT: changes-required

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `ToolRunner.ExecuteAsync` 视觉门「未启用视觉：这个模型看不了图（先在设置里勾「本模型支持图像输入」）」 |
| 2 | 🔴 | Fixed | `wwwroot/index.html` 的 `visionEl.addEventListener('change', …)` → `MainWindow.OnWebMessage`「type == "setting"」→ `AgentLoop.SetVision` → `StateStore.Save` |
| 3 | 🔴 | Fixed | `AgentLoop.ResolveConfirm`「if (allow && allowDesktopSession) _desktopSessionAllowed = true;」+ 确认卡 `desktopOption` 勾 |
| 4 | 🔴 | Fixed | `AgentLoop.HandleToolCallAsync` 的 `tool_result` payload「{ "image", output.ImageDataUrl }」∥ index.html `.img-thumb` 缩略图 + 点击切原图 |
| 5 | 🔴 | Fixed | index.html `pickdir` → `MainWindow.OnWebMessage`「type == "pick_folder"」→ `AgentLoop.SetWorkDir` → `StateStore.Save`（首启提示仍缺 → 见 #16） |
| 6 | 🟡 | Fixed | `AgentLoop.HandleToolCallAsync`「using (ct.Register(() => { _pending.Remove(id); tcs.TrySetResult(false); }))」+ 执行前 `ct.ThrowIfCancellationRequested()` |
| 7 | 🟡 | Fixed | `OpenAiClient.StreamAsync`「if (!sawDone && !ct.IsCancellationRequested)」→「流中断：没有收到 [DONE]」 |
| 8 | 🟡 | Fixed | `MainWindow.OnLoaded`「_bridge = new Bridge(json => Dispatcher.BeginInvoke(new Action(() =>」 |
| 9 | 🟡 | Fixed | `ConfigReader.FillHeaders`「ResolveEnvRef(kv.Value.ToString(), providerName, "header " + kv.Key, ref error)」 |
| 10 | 🟡 | Fixed | 设计 §5「v1 **不读** `proxy` 与 `modelContext`（没有代理实现、没有压缩面）」（新增的「界面明示」义务未实现 → 见 #18） |
| 11 | 🟡 | Fixed | `DesktopControlTool.Dispatch` focus 分支「找到窗口但没能提到前台：」 |
| 12 | 🟡 | Fixed | `MainWindow.OnLoaded` catch「没有找到 WebView2 运行时。请先安装 Evergreen Runtime」（该 catch 自身会抛 → 见 #19） |
| 13 | 🟡 | Fixed | `ToolRunner.WriteFile` 回执带 `DiffSummary` ∥ `ToolRunner.Summarize` 写文件确认卡带 160 字预览 |
| 14 | 🔵 | Fixed | `DesktopControlTool.Dispatch` type 分支「已输入 " + text.Length + " 个字符：\"" + snippet」∥ `ToolRunner.Summarize` type 带片段 |
| 15 | 🔵 | Fixed | 设计 §5「栏宽是常量；「本会话允许操作桌面」是会话态、不落盘」∥ `StateStore.Save` 写 `workdir` 与 `visionModel` |
| 16 | 🟡 | New | 需求 §3「工作目录：第一次打开侧栏时选一个工作目录，之后记住。」∥ `StateStore.Load`「WorkDir = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),」（无首启选择，入口只有页脚「选目录」按钮） |
| 17 | 🟡 | New | `AgentLoop.HandleToolCallAsync` 取消后仍先 `_bridge.Send("confirm", …)` 再 `ct.Register`，且记下「{ "content", "用户拒绝了该工具调用。" }」（停止后界面再弹确认卡 + 假拒绝入 messages） |
| 18 | 🟡 | New | 设计 §5「provider 带 `proxy:true` 时界面明示「v1 不代理」（不静默略过）」∥ `thincoder-sidebar` 内 grep 无 `proxy`/`modelContext`，`SendConfig` 只送 provider/model/workdir/vision |
| 19 | 🔴 | New | `MainWindow.OnLoaded` 的 `async void` catch 内「var runtime = CoreWebView2Environment.GetAvailableBrowserVersionString();」——该 API（Microsoft.Web.WebView2 1.0.4402.50）声明 `<exception cref="T:Microsoft.Web.WebView2.Core.WebView2RuntimeNotFoundException"> WebView2 Runtime installation is missing.`，缺运行时这一支必抛；`App.xaml` 无 DispatcherUnhandledException 处理 |
| 20 | 🔵 | New | 设计 §6 框架引用只列 System.Web ∥ System.Web.Extensions ∥ System.Net.Http ∥ System.Drawing，csproj 另加「<UseWindowsForms>true</UseWindowsForms>」（`pick_folder` 用 FolderBrowserDialog） |

🔴 1（#19，新）· 🟡 3（#16 #17 #18，新）· 🔵 1（#20，新）；上轮 15 条全部 Fixed
VERDICT: changes-required

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `ToolRunner.ExecuteAsync`「未启用视觉：这个模型看不了图（先在设置里勾「本模型支持图像输入」）」 |
| 2 | 🔴 | Fixed | index.html `visionEl.addEventListener('change', …)` → `MainWindow.OnWebMessage` `type == "setting"` → `AgentLoop.SetVision` → `StateStore.Save` |
| 3 | 🔴 | Fixed | `AgentLoop.ResolveConfirm`「if (allow && allowDesktopSession) _desktopSessionAllowed = true;」∥ index.html `p.desktopOption` 勾 |
| 4 | 🔴 | Fixed | `AgentLoop.HandleToolCallAsync` `{ "image", output.ImageDataUrl }` ∥ index.html `.img-thumb` |
| 5 | 🔴 | Fixed | `MainWindow.OnWebMessage` `type == "pick_folder"` → `FolderBrowserDialog` → `AgentLoop.SetWorkDir` → `StateStore.Save` |
| 6 | 🟡 | Fixed | `AgentLoop.HandleToolCallAsync`「using (ct.Register(() => { _pending.Remove(id); tcs.TrySetResult(false); }))」 |
| 7 | 🟡 | Fixed | `OpenAiClient.StreamAsync`「if (!sawDone && !ct.IsCancellationRequested)」 |
| 8 | 🟡 | Fixed | `MainWindow.OnLoaded`「_bridge = new Bridge(json => Dispatcher.BeginInvoke(new Action(() =>」 |
| 9 | 🟡 | Fixed | `ConfigReader.FillHeaders`「ResolveEnvRef(kv.Value.ToString(), providerName, "header " + kv.Key, ref error)」 |
| 10 | 🟡 | Fixed | 设计 §5「v1 **不读** `proxy` 与 `modelContext`（没有代理实现、没有压缩面）」 |
| 11 | 🟡 | Fixed | `DesktopControlTool.Dispatch`「找到窗口但没能提到前台：」 |
| 12 | 🟡 | Fixed | `MainWindow.OnLoaded` catch「没有找到 WebView2 运行时。请先安装 Evergreen Runtime」 |
| 13 | 🟡 | Fixed | `ToolRunner.WriteFile` 带 `DiffSummary` ∥ `ToolRunner.Summarize`「（" + content.Length + " 字符）：\n" + preview」 |
| 14 | 🔵 | Fixed | `DesktopControlTool.Dispatch`「已输入 " + text.Length + " 个字符：\"" + snippet + "\""」 |
| 15 | 🔵 | Fixed | 设计 §5「栏宽是常量；「本会话允许操作桌面」是会话态、不落盘」 |
| 16 | 🟡 | Fixed | index.html「if (p.needWorkDir) statusEl.textContent += ' · 还没选工作目录（点「选目录」）';」∥ `AgentLoop.SendConfig` `{ "needWorkDir", !_workDirChosen }` |
| 17 | 🟡 | Fixed | `AgentLoop.HandleToolCallAsync` 首行「ct.ThrowIfCancellationRequested();」+「ct.ThrowIfCancellationRequested();」在「用户拒绝了该工具调用。」之前 |
| 18 | 🟡 | Fixed | `ConfigReader.Load`「v1 不代理：provider " + providerName + " 的 proxy:true 未生效」→ `SendConfig` `{ "warning", … }` → index.html status |
| 19 | 🔴 | Fixed | `MainWindow.OnLoaded`「try { runtime = CoreWebView2Environment.GetAvailableBrowserVersionString(); }」catch 内已包 try/catch |
| 20 | 🔵 | Fixed | 设计 §6「∥ `System.Windows.Forms`（UseWindowsForms，仅目录选择对话框）」 |

VERDICT: pass
20 条（20 fixed / 0 accepted / 0 unfixed），新 🔴 0。

## §4 用户批准（主 agent）

用户 2026-12-17 回「开工」→ 授权按 #290/#291 需求与设计写 `thincoder-sidebar/` 代码骨架（.NET Framework 4.8 + WPF + WebView2 + AppBar + .NET agent + 六件工具）。本批未改需求口径。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**新建 `thincoder-sidebar/`（20 档）**：csproj ∥ app.manifest ∥ App.xaml(.cs) ∥ MainWindow.xaml(.cs) ∥ Bridge.cs ∥ Interop（NativeMethods ∥ AppBarHost ∥ DesktopInput）∥ Agent（ConfigReader ∥ StateStore ∥ OpenAiClient ∥ ToolCatalog ∥ Args ∥ ToolRunner ∥ ImageTools ∥ DesktopControlTool ∥ AgentLoop）∥ SelfTest.cs ∥ wwwroot/index.html。`.gitignore` 加 `bin/` ∥ `obj/`。

**构建 / 自检**：`dotnet build` 0 error（首次 MC1000：XAML 编译要 `System.Web` → 加 `Reference`）；`--selftest` exit 0 全过。

**实现中修正的两处**：AppBar 定位（第一版 `right=left; left=right-width` 导致工作区 2560→1760；改 MS 样例的「整屏提案→QUERYPOS→只设 Left=Right-width」，实测 2160）；视觉门/确认门/设置写回按评审补齐。

**评审修复**：轮 1 🔴5🟡8🔵2 → 全修（视觉门硬拒、视觉勾接桥并落盘、本会话允许操作桌面、图像缩略图回显、选目录、取消解卡、[DONE] 检测、桥上 UI 线程、headers 的 `${env:VAR}`、focus 两分、WebView2 缺运行时提示、写文件 diff、type 摘要等）；轮 2 🔴1🟡4🔵1 → 全修（`GetAvailableBrowserVersionString` 会抛→套 try/catch；取消后不发确认卡不记假拒绝；`proxy:true` 明示不代理；首启选目录提示；§6 补 WinForms）；轮 3 VERDICT pass。

## §6 验证与收口（父代理）

**验证读数**：`dotnet build` 0 error；`--selftest` exit 0（Json ∥ config 子集 6 组 ∥ catalog 6 件 ∥ args）；`doc_check` gate PASS（设计档 ∥ 需求档）；代码评审 3 轮 pass。
**真机走查**（本机 2560×1440）：启动 → AppBar 占 400px（窗口 rect 2160..2560，工作区右缘 2560→2160）、退出后恢复 2560；界面渲染（状态行 `newbox · qwen4-35b-a3b`、工作目录、视觉勾、输入框）；输入一句 → 用户气泡出现，「停止」可点；点停止 → 回到空闲。
**未实测**：SSE 全流程（本机 newbox 端点 10.0.10.59:30000 不可达 → 请求挂到 OS 连接超时，40s+ 未见报错）；工具执行 ∥ 确认卡 ∥ 图像回路同理未走（需模型）。
**收口**：本批 20 个代码档均 ≤500 行（最大 AgentLoop.cs 301 行）；台账 #292 结清。
