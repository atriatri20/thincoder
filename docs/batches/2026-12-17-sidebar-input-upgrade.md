# 2026-12-17 · sidebar-input-upgrade
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「都做了。」（应上一轮鼠标/键盘模拟缺口清单）。
> 台账 = #306「sidebar-input-upgrade」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 0d132f8c09db0db0e3edea4963d1abc1223c1d32
- **用户要求**：2026-12-17「都做了。」（承接上一轮鼠标/键盘模拟缺口清单）。
- **实读现状**：`DesktopInput` 的 move/click 走 SetCursorPos + mouse_event（只 drag 走 SendInput）；down/up 只有左键、drag 只左键；scroll 仅纵向；无 get_pos、无相对移动；`VkOf` 单字符用 `char.ToUpperInvariant` 当 VK（`-` → 0x2D=Insert 等错位）；keybd_event 与 SendInput 混用；`ModifierOf` 未知返回 0 静默跳过；`type` 不处理换行；clicks/amount 不夹。
- **本批判据**：鼠标/键盘全走 SendInput；button/modifiers/dx/dy/horizontal/get_pos；clamp 与 ReleaseAllButtons；MapVirtualKey/VkKeyScan + 自动补 Shift；未知 modifier 报错；\n 发 VK_RETURN、\t 发 Tab；>200 字符走剪贴板 + Ctrl+V。
- **库外 = 已查**：B 类：无外部面（Win32 P/Invoke 沿用既有口径）。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：模型用 desktop_control 做桌面自动化时需要 Ctrl+click 多选、右键拖、横向滚动、读光标坐标、按符号键；旧实现缺项且有 bug（符号键映射错位：`-` 按成 Insert；未知 modifier 静默无效；`type` 的 \n 不换行；drag 只左键）。

**本批条目（覆盖）**
- `Interop/NativeMethods.cs`：HWHEEL、KEYEVENTF_EXTENDEDKEY、MapVirtualKey、VkKeyScan、剪贴板 P/Invoke。
- `Interop/DesktopInput.cs`：鼠标/键盘统一 SendInput；`Click(button, clicks)`；`ButtonDown/Up(button)` + `PressedButtons` + `ReleaseAllButtons`；`Scroll(amount, horizontal)`；`Drag(..., steps, button)`；`GetCursor`/`MoveBy`；`ClampClicks`/`ClampScroll`/`ClampSteps`；`ModifiersDown/Up`+`WithModifiers`；`VkOf` 单字符走 `VkKeyScan` + `NeedsShift`；`KeyInput` 带 MapVirtualKey 扫描码与扩展键标志；`TypeText` 处理换行/Tab、>200 字符走剪贴板粘贴（`SetClipboardText`）；`PressKey` 未知 modifier 报错并自动补 Shift。
- `Interop/Uia.cs`：回退点击改 `Click("left", 1)`。
- `Agent/DesktopControlTool.cs`：`move` 支持 dx/dy、新 action `get_pos`、`button`/`modifiers`/`horizontal`、drag 传 button；catch 里 `ReleaseAllButtons`。
- `Agent/ToolCatalog.cs`：schema 加 `get_pos` 与 `dx/dy/button/horizontal`，描述更新。
- `Agent/ToolRunner.cs`：`Summarize` 加 button/modifiers。
- `SelfTest.cs`：`desktop.vk.symbol-*`、`NeedsShift`、`Clamp*`、`ModifierOf unknown` 断言。
- 文档：需求 S-9；设计 §4 桌面（action 清单 + 桌面输入补全 #306）。

**关键决策**
- 统一 SendInput（移动=虚拟桌面绝对坐标）；不再用 SetCursorPos。
- 单字符键用 `VkKeyScan` 按当前布局映射 + 自动补 Shift；未知 modifier 报错。
- `type` >200 字符走剪贴板（覆写用户剪贴板，回执/描述写明）；换行发 VK_RETURN、`\t` 发 Tab。
- `down` 未 `up`：`PressedButtons` 集合 + 出错 catch `ReleaseAllButtons`。

**验收对照**
- build 0 error；selftest all passed（含 `desktop.vk.symbol-minus`、`desktop.clicks.*`、`desktop.steps.clamp` 等）；doc_check PASS。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Interop/DesktopInput.cs | — |
| thincoder-sidebar/Interop/NativeMethods.cs | — |
| thincoder-sidebar/Interop/Uia.cs | — |
| thincoder-sidebar/Agent/DesktopControlTool.cs | — |
| thincoder-sidebar/Agent/ToolCatalog.cs | — |
| thincoder-sidebar/Agent/ToolRunner.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | docs/sidebar/design/PROJECT.md §4 原话「`click`/`double`/`right`/`middle`/`down`/`up`/`drag` 接受 `button`=left/right/middle 与 `modifiers`（按住→动作→松开）」 vs `DesktopControlTool.Dispatch` 的 `down`/`up` 分支（`DesktopInput.ButtonDown(ButtonOf(args))`），modifiers 静默丢弃 |
| 2 | 🔵 | New | `NativeMethods.mouse_event` · `NativeMethods.keybd_event` · `NativeMethods.SetCursorPos` · `DesktopInput.MoveBy` 在本批改走 SendInput 后无调用方 |
| 3 | 🔵 | New | `SelfTest.TestDesktopInput` 的 `desktop.vk.symbol-minus`（`VkOf("-") == 0xBD`）/`desktop.vk.symbol-dot` 依赖运行机器的键盘布局 |
| 4 | 🔵 | New | `DesktopInput.UnicodeInput` 逐 UTF-16 code unit 发送，短文本里的代理对（emoji）无处理分支 |
| 5 | 🔵 | New | `DesktopInput.NeedsShift` 只判 `VkKeyScan` 高字节 bit0，高字节的 Ctrl/AltGr 位被忽略 |
| 6 | 🔵 | New | `ToolRunner.Summarize` 的 `(x.HasValue ? " (" …)` —— `move` 走 `dx/dy` 时确认卡无坐标 |

计数：🔴 1 · 🟡 0 · 🔵 5
VERDICT: changes-required

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | docs/sidebar/design/PROJECT.md §4「桌面输入补全（#306）」现写「`down`/`up` 只按 `button`（带 `modifiers` 明确报错）」；`DesktopControlTool.RejectModifiersForButtonHold` 对非空 `modifiers` 抛错，`down`/`up` 分支先调它 |
| 2 | 🔵 | Unfixed | `NativeMethods.SetCursorPos` 声明仍在（`mouse_event`/`keybd_event` 与 `DesktopInput.MoveBy` 已删），全仓源码无调用方，只有 `DesktopInput` 头注提到它 |
| 3 | 🔵 | Fixed | `SelfTest.TestDesktopInput` 的 `desktop.vk.symbol-minus` / `desktop.vk.symbol-dot` 改为与 `NativeMethods.VkKeyScan` 结果比对，不再写死 0xBD/0x2E |
| 4 | 🔵 | Fixed | `DesktopInput.TypeText` 现为 `if (text.Length > 200 || HasSurrogate(text))` → 剪贴板 + Ctrl+V |
| 5 | 🔵 | Fixed | `DesktopInput.PressKey` 对 `VkScanState` 的 0x06 位抛「这个字符需要 Ctrl/Alt（AltGr）组合，当前不支持」，-1 抛「当前键盘布局打不出这个字符」 |
| 6 | 🔵 | Fixed | `ToolRunner.Summarize` 对 `move` 拼 ` dx=` / ` dy=`，`get_pos` 有「（读光标位置）」 |
| 7 | 🟡 | New: must fix before approval | 新的代理对剪贴板分支没进回执：`DesktopControlTool` 的 `type` 回执 `how` 只在 `text.Length > 200` 时写「走剪贴板粘贴，剪贴板内容被覆盖」，短 emoji 文本静默覆盖剪贴板；设计档 §4 该句为「文本 >200 字符或含代理对（emoji）走剪贴板 + Ctrl+V（会覆盖用户剪贴板，回执说明）」 |

计数：🔴 1 · 🟡 1 · 🔵 5（未解决：🔴 0 · 🟡 1 · 🔵 1）
VERDICT: changes-required

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | docs/sidebar/design/PROJECT.md §4「桌面输入补全（#306）」现写「`down`/`up` 只按 `button`（带 `modifiers` 明确报错）」；`DesktopControlTool.RejectModifiersForButtonHold` 对非空 `modifiers` 抛错，`down`/`up` 分支先调用它；`ToolRunner.Summarize` 对 down/up 不拼 `+modifiers`；`ToolCatalog` 的 `modifiers` 描述含「down/up reject it」 |
| 2 | 🔵 | Fixed | `NativeMethods` 已无 `SetCursorPos` 声明（`mouse_event`/`keybd_event` 亦无）；全仓仅剩文档与 `DesktopInput` 头注提到「SetCursorPos 生成的移动 Win11 画图不认」 |
| 3 | 🔵 | Fixed | `SelfTest.TestDesktopInput`：`desktop.vk.symbol-minus` / `desktop.vk.symbol-dot` 与 `NativeMethods.VkKeyScan` 结果比对，不再写死 0xBD/0x2E |
| 4 | 🔵 | Fixed | `DesktopInput.TypeText` 走 `UsesClipboard(text)`，其判据为「（>200 字符或含代理对的 emoji）」的 `text.Length > 200 || HasSurrogate(text)` |
| 5 | 🔵 | Fixed | `DesktopInput.PressKey` 对 `VkScanState`：`-1` 抛「当前键盘布局打不出这个字符」，`(scanState & 0x06) != 0` 抛「这个字符需要 Ctrl/Alt（AltGr）组合，当前不支持」 |
| 6 | 🔵 | Fixed | `ToolRunner.Summarize`：`get_pos` → 「（读光标位置）」，`move` 带 dx/dy 时拼 ` dx=` / ` dy=` |
| 7 | 🟡 | Fixed | `DesktopControlTool` 的 `type` 回执改用 `DesktopInput.UsesClipboard(text)`：`"（走剪贴板粘贴，剪贴板内容被覆盖）"`，与代理对剪贴板分支同源 |

计数：🔴 0 · 🟡 0 · 🔵 7（残留未解决：🔴 0 · 🟡 0 · 🔵 0）
VERDICT: pass

## §4 用户批准（主 agent）

用户 2026-12-17「都做了。」——批准把上一轮盘点的鼠标/键盘模拟缺口整批做完（统一 SendInput、button/modifiers、get_pos 与相对移动、横向滚动、夹紧与松键兜底、键盘符号键/未知 modifier/type 换行/长文本剪贴板）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施**：`NativeMethods.cs`（加 HWHEEL / EXTENDEDKEY / MapVirtualKey / VkKeyScan / 剪贴板 P/Invoke；删无调用方的 mouse_event / keybd_event / SetCursorPos）；`DesktopInput.cs`（鼠标键盘全走 SendInput；Click(button,clicks)、ButtonDown/Up+PressedButtons+ReleaseAllButtons、Scroll(amount,horizontal)、Drag(...,steps,button)、GetCursor/Clamp*、ModifiersDown/Up+WithModifiers、VkOf 单字符走 VkKeyScan + VkScanState + NeedsShift、KeyInput 带 MapVirtualKey 扫描码与扩展键标志、TypeText 处理换行/Tab 与 UsesClipboard（>200 或代理对走剪贴板+Ctrl+V，SetClipboardText）、PressKey 未知 modifier/布局不可打/Ctrl-Alt 位报错并自动补 Shift）；`Uia.cs`（回退点击 Click("left",1)）；`DesktopControlTool.cs`（move 支持 dx/dy、新 action get_pos、button/modifiers/horizontal、down/up 带 modifiers 报错、catch 里 ReleaseAllButtons）；`ToolCatalog.cs`（schema + 描述）；`ToolRunner.cs`（Summarize 加 button/modifiers/dx/dy/get_pos）；`SelfTest.cs`（新增 vk.symbol/NeedsShift/Clamp*/ModifierOf 断言）。
**文档**：需求 S-9；设计 §4 桌面 action 清单 + 「桌面输入补全（#306）」条。
**评审**：advisor 3 轮（轮 1 changes-required 🔴1🔵5 → 全修；轮 2 changes-required 🟡1🔵1 → 修；轮 3 pass 7/7）。

## §6 验证与收口（父代理）

**验证**：`dotnet build` 0 warning / 0 error；`--selftest` all passed（exit 0）；`doc_check` gate PASS。
**评审**：3 轮，最终 VERDICT pass（🔴0 🟡0 🔵7 均已修）。
**未实测**：真机跑 modifier 组合点击/拖动、横向滚动、get_pos、符号键、type 换行/剪贴板粘贴（未点测）。
**收口**：台账 #306 结清。
