# 2026-12-17 · sidebar-uia-input
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「A+B」（承上一轮方案：A = 侧栏 desktop_control 加 UI Automation 动作 find/tree/invoke/set_value/toggle；B = 补 drag SendInput 绝对坐标、键盘焦点链、键名别名 left/up/right/down）。
> 台账 = #304「sidebar-uia-input」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 2efed56df6411a0628e8a11eafaa302757803b5a
- **用户裁定**：2026-12-17「A+B」（承上一轮方案：A = 侧栏 desktop_control 加 UIA 动作 find/tree/invoke/set_value/toggle；B = 补 drag SendInput 绝对坐标、键盘焦点链、键名别名 left/up/right/down）。
- **根因实读**：`DesktopInput.Drag` 用 `SetCursorPos` 插值（core 注释：Win11 画图不认）；无焦点链；`VkOf` 无 left/up/right/down；`desktop_control` 只有 13 个坐标级 action。
- **本批判据**：5 个 UIA action（tree/find/invoke/set_value/toggle）+ drag 绝对坐标 + `EnsureForeground` + 键名别名。
- **库外 = 已查**：`glm-websearch`「.NET Framework 4.8 System.Windows.Automation UIAutomationClient UIAutomationTypes reference AutomationElement FromHandle」→ 10 条相关（MS Learn「UI Automation Overview - .NET Framework」、WindowPattern 等），确认 net48 自带托管 `System.Windows.Automation`（`UIAutomationClient`/`UIAutomationTypes` 引用）。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：侧栏的桌面操作只有屏幕坐标级键鼠（drag 在 Win11 画图不工作、打字前焦点可能丢）；加 UIA 五动作后可按控件名直接调用/设值/切换，不依赖像素坐标与截图。

**本批条目（覆盖）**
- `thincoder-sidebar.csproj`：`Reference` 加 `UIAutomationClient` / `UIAutomationTypes`。
- `Interop/NativeMethods.cs`：虚拟屏 metrics、`MOUSEEVENTF_MOVE|ABSOLUTE|VIRTUALDESK`、`INPUT_MOUSE_TYPE`、`WindowFromPoint`、`GetAncestor`、`GetWindowThreadProcessId`、`GetCurrentThreadId`、`AttachThreadInput`。
- `Interop/DesktopInput.cs`：`MoveAbsolute` + `AbsoluteFromScreen`（纯函数）；`Drag` 改绝对坐标；`EnsureForeground`（`_lastTarget` + `LastFocusNote` + `ForceForeground` 用 AttachThreadInput）；`RememberPointTarget`；`VkOf` 别名 left/up/right/down/return/del/ins/pgup/pgdn。
- 新 `Interop/Uia.cs`：`WithTimeout`（Task + 8s）、`Root`（标题→hwnd→AutomationElement，缺省前台窗）、`Find`、`Describe`、`ListText`、`Tree`（ControlViewWalker，depth≤6，max 200）、`Invoke`（Invoke→Toggle→SelectionItem→ExpandCollapse→坐标点击兜底）、`SetValue`、`Toggle`。
- `Agent/DesktopControlTool.cs`：5 个新 action → `UiaDispatch`；click/double/right/middle 记目标窗；type/key/hotkey 回执带 `LastFocusNote`。
- `Agent/ToolCatalog.cs`：description + action 加 5 项；新参数 `name`/`automationId`/`controlType`/`value`/`depth`/`index`。
- `SelfTest.cs`：`TestDesktopInput`（键名别名 5 + 绝对坐标 3）。
- 文档：需求 S-9；设计 §4 桌面三条。

**关键决策**
- UIA 直接引用 net48 自带程序集（不用 NuGet）；调用一律后台线程 + 8s 超时。
- invoke 依次 Invoke/Toggle/SelectionItem/ExpandCollapse，全无则坐标点击控件中心。
- 焦点链只重附「上次 focus/点击落的顶层窗口」；重附失败回执照实说。

**验收对照**
- `dotnet build` 0 error；`--selftest` all passed（含 `desktop.vk.*` / `desktop.abs.*`）；`doc_check` PASS。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Interop/Uia.cs | — （新） |
| thincoder-sidebar/Interop/DesktopInput.cs | — |
| thincoder-sidebar/Interop/NativeMethods.cs | — |
| thincoder-sidebar/Agent/DesktopControlTool.cs | — |
| thincoder-sidebar/Agent/ToolCatalog.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
| thincoder-sidebar/thincoder-sidebar.csproj | — |
```

## §3 设计评审（评审子代理）

### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 must fix before approval | New | `Uia.WithTimeout` 的 `if (!task.Wait(timeoutMs))` 后接 `if (task.IsFaulted)` |
| 2 | 🟡 | New | `Uia.WithTimeout` 的超时分支 `throw new TimeoutException` |
| 3 | 🟡 must fix before approval | New | `DesktopControlTool.UiaDispatch` 的 `Uia.SetValue(el, value)` ∥ `Uia.SetValue` 的 `value ?? ""` |
| 4 | 🟡 | New | `DesktopInput.Drag` 的 `for (int i = 1; i <= steps; i++)` |
| 5 | 🟡 | New | `Uia.Invoke` 的「没有可用 UIA pattern，已回退为坐标点击控件中心」 |
| 6 | 🟡 | New | `DesktopInput.MoveAbsolute` 的 `NativeMethods.SendInput(1, new[] { input }, Marshal.SizeOf(typeof(NativeMethods.INPUT)));` |
| 7 | 🟡 | New | `ToolRunner.Summarize` 的 `操作桌面：` 分支 |
| 8 | 🔵 | New | `DesktopControlTool` 的「desktop_control 的 13 个 action」 |
| 9 | 🔵 | New | `DesktopControlTool.UiaDispatch` 的 `"匹配 " + els.Count + " 个：\n"` |
| 10 | 🔵 | New | `DesktopInput.TypeText` 的 `if (string.IsNullOrEmpty(text)) return;` |
| 11 | 🔵 | New | `docs/sidebar/design/PROJECT.md` §6「发行」的「框架引用」 |

VERDICT: changes-required
计数：🔴 0 · 🟡 7（must fix 2：#1 #3）· 🔵 4

## §4 用户批准（主 agent）

用户 2026-12-17「A+B」（选 A = UIA 五动作，B = drag 绝对坐标/焦点链/键名别名）——授权按此改。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**代码**：
- `thincoder-sidebar.csproj` 加 `UIAutomationClient`/`UIAutomationTypes` 引用。
- `Interop/NativeMethods.cs` 加虚拟屏 metrics / 绝对坐标鼠标标志 / `WindowFromPoint` / `GetAncestor` / 线程 id / `AttachThreadInput`。
- `Interop/DesktopInput.cs`：`MoveAbsolute`+`AbsoluteFromScreen`（纯函数，`SendInput` 返回不足 1 就抛）；`Drag` 改绝对坐标、`steps` 夹 2–100、long 插值；`EnsureForeground`+`ForceForeground`（AttachThreadInput）+ `RememberPointTarget` + `LastFocusNote`；`VkOf` 别名 left/up/right/down/return/del/ins/pgup/pgdn。
- 新 `Interop/Uia.cs`：`WithTimeout`（8s，`AggregateException` 解包回原异常，超时文案提示可能仍在后台）、`Root(title, out hwnd)`、`Find`、`Describe`、`ListText`、`Tree`、`Invoke(el, hwnd)`（四 pattern → 提窗后坐标点击兜底）、`SetValue`（拒绝 null）、`Toggle`。
- `Agent/DesktopControlTool.cs`：5 新 action → `UiaDispatch`（`set_value` 缺 value 拒；`find` 注明最多 20 个）；点击族记目标窗；type/key/hotkey 回执带 `LastFocusNote`。
- `Agent/ToolCatalog.cs`：action 枚举 + `name`/`automationId`/`controlType`/`value`/`depth`/`index` 参数；description 补 UIA 一句。
- `Agent/ToolRunner.cs`：`Summarize` 的桌面分支补 UIA 参数（name/automationId/window/value）。
- `SelfTest.cs`：`TestDesktopInput`（键名别名 5 + 绝对坐标 3）。
- 文档：需求 S-9；设计 §4 桌面三条 + §6 框架引用。
**评审**：advisor 1 轮 **changes-required**（🟡7 🔵4）→ 11 条全部修完。
**需求点表**：UIA 五动作 / drag 绝对坐标 / 焦点链 / 键名别名 — 均 Done。

## §6 验证与收口（父代理）

**验证读数**：`dotnet build` 0 warning / 0 error；`--selftest` all passed（exit=0，含 `desktop.vk.*` 5 + `desktop.abs.*` 3）；`doc_check` gate PASS。
**评审**：advisor 1 轮 changes-required（🔴0 🟡7 🔵4）→ 11 条全修，build/selftest/doc_check 重跑全过。
**未实测**：真机 UIA 五动作（对真实窗口）、drag 在 Win11 画图、焦点重附——未跑。
**收口**：台账 #304 结清。

**真机实测追加（sidebar 侧 · 2026-12-17）** — 补 §6「未实测」的前三项，实测环境 = 本机 Win11（2560x1440 缩放后 1920x1080 逻辑屏），被测窗 = 画图 mspaint `little_duck.png`、Windows Terminal、Chrome、微信、设置。

| 项 | 动作 | 结果 | 读数 |
|---|---|---|---|
| `tree` | 侧栏 / 画图 / Terminal / 设置，depth 2-4 | ✅ | 画图 depth3 出 TitleBar+MenuBar+Button×3；Terminal depth4 出 TabView/TabItem×5/ScrollBar/TitleBar/Button×3；侧栏（WebView）仅 `[Pane] #Web` 一层（正常） |
| `find` | name=`保存` / `直线` / `文字` / `文本` | ✅ | `保存`→1 个 `[Button] (178,42 32x32)`；`直线`→2 个（ListItem+Button）；`文字`→「UIA 失败：没找到控件：文字」（如实报错）；`文本`→1 个 |
| `find` 参数校验 | 只给 controlType=Button | ✅ 按设计拒 | 「UIA 失败：find 需要 name 或 automationId」 |
| `invoke` | 画图 `直线`（index=1）/ `文本` | ✅ | 回执「已切换（Toggle）：[Button] ...」——四 pattern 链落到 Toggle；index 能精确挑中 2 个同名匹配里的 Button |
| `drag`（本批重点） | Win11 画图，直线工具，拖 (150,230)→(650,230)，steps=30 | ✅ **修好了** | 画布上真画出蓝色直线、两端控制点可见；Ctrl+Z 撤销后画布恢复，标题无星号，文件未被改写 |
| 键名别名 | `left` / `pgup` | ✅ | 旧版报「未知按键：Left」，现均正常接受并执行 |
| 焦点链 | 画图文本框点选后 `type` "hello" | ✅ | 回执带「（**焦点已重附到上次的目标窗口**）」；文字确实进到画图文本框；Ctrl+Z 撤销，文件未被改写 |
| `focus` | 切 Chrome ×3 / 管理员 PowerShell / ThinCoder Sidebar / 微信 / 画图 | ⚠️ **偶发** | 首次连 3 失败：「找到窗口但没能提到前台：Google Chrome」等（含侧栏自身）；此时 chrome iconic=False、WindowsTerminal iconic=False（**不是最小化导致**）。稍后重试 Chrome ✅、微信 ✅、画图（已在前台）✅。疑点：`ForceForeground` 的前台锁 + AttachThreadInput 那条路时灵时不灵 |
| `set_value` / `toggle`（独立 action） | 找 Edit 控件 | ⏭ 未测 | 「设置」UIA 只返回一个空 Pane；Terminal 输入区是 Custom/Text 非 Edit；全程未拿到可写 Edit 控件，两项未覆盖 |
| 最小化窗口的等价物 | Edge（iconic=True） | ⏭ 未测 | 未对最小化窗口跑 focus/tree 验证 |

**结论**：A（UIA 五动作）中 tree/find/invoke 实机通过，set_value/toggle 未覆盖；B（drag 绝对坐标 / 键名别名 / 焦点链）三项全部实机通过，`drag` 在 Win11 画图可画线确认旧 bug 已消。遗留 1 条：`focus` 偶发「找到窗口但没能提到前台」，非最小化所致，建议复查 `DesktopInput.ForceForeground` 对前台锁（AllowSetForegroundWindow / 前景进程输入队列）的处理。
