# 2026-12-17 · sidebar-resize-smooth
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「我实际拖拽了一下调宽，非常不跟手，体验不好。」。
> 台账 = #297「sidebar-resize-smooth」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 790673b831458b63932b1a67df645851dfae185a
- **用户裁定**：2026-12-17「我实际拖拽了一下调宽，非常不跟手，体验不好。」
- **根因**：每个 `pointermove` 一次 `SetWidth → Position()`，里面每步 `SHAppBarMessage(QUERYPOS ∥ SETPOS)`（shell 同步 + 广播全部 appbar/窗口重算工作区）；前端也把每个 pointermove 都发一条。
- **本批判据**：拖拽中只 `SetWindowPos` 预览不碰 `SHAppBarMessage`；松手才 `QUERYPOS ∥ SETPOS` 提交；前端 rAF 合并（一帧最多一条）；`Position()` 重入保护。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：调宽可用，但拖拽每帧都跑一次 SHAppBarMessage，不跟手。

**本批条目**
- `Interop/AppBarHost.cs`：`Position()` 加 `_positioning` 重入保护 + 记住上次 rect；新 `PreviewWidth(px)` 只 `SetWindowPos`。
- `MainWindow.xaml.cs`：`ui_resize` 走 `PreviewDragWidth()`（不跑 SHAppBarMessage）；`ui_resize_end` 才调 `_appBar.Position()` 提交 + 落盘 + SendUi。
- `wwwroot/index.html`：拖拽热区用 `requestAnimationFrame` 合并 `pointermove`；`pointercancel` 也给收尾。
- 设计档 §2：补「拖宽的做法」。

**验收对照**：build 0 error；selftest 全过；拖拽中不再调 SHAppBarMessage（代码面）。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Interop/AppBarHost.cs | — |
| thincoder-sidebar/MainWindow.xaml.cs | — |
| thincoder-sidebar/wwwroot/index.html | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | 需求档 S-12 通过条件「拖左边缘改宽并即时重排 AppBar（宽度范围 280–720 DIP）」 vs 设计档 §2「拖宽的做法：松手才 ABM_QUERYPOS → ABM_SETPOS 提交」+ MainWindow.OnWebMessage 的 ui_resize_end 分支 |
| 2 | 🟡 | New | MainWindow.WndProc 的 WM_WINDOWPOSCHANGED 分支 → AppBarHost.NotifyWindowPosChanged；批档 §2「验收对照：拖拽中不再调 SHAppBarMessage（代码面）」 |
| 3 | 🔵 | New | MainWindow.PreviewDragWidth（Width = dip 与 AppBarHost.PreviewWidth 的 SetWindowPos 每帧写两次几何） |
| 4 | 🔵 | New | MainWindow.OnWebMessage 的 ui_resize_end 分支（无宽度变化也调 Position） |
| 5 | 🔵 | New | index.html 拖拽热区只监听 pointerup / pointercancel，未处理 lostpointercapture |
| 6 | 🔵 | New | index.html pointerdown 监听无 e.button 判断 |

VERDICT: changes-required
计数：🔴 1 · 🟡 1（必修 1） · 🔵 4

### 轮次 2（评审子代理）

| # | Orig# | File | Severity | Status | Notes |
|---|-------|------|----------|--------|-------|
| 1 | 1 | docs/sidebar/requirements/PROJECT.md | 🔴 | Fixed | S-12 通过条件 = 「拖左边缘改宽（280–720 DIP），拖拽中窗口几何即时跟随、松手后重排 AppBar 并落盘」；与设计档 §2「拖宽的做法」一致 |
| 2 | 2 | thincoder-sidebar/MainWindow.xaml.cs ∥ Interop/AppBarHost.cs | 🟡 | Fixed | `MainWindow.WndProc` 的 `WM_WINDOWPOSCHANGED` 分支加了 `if (!_appBar.IsPreviewing) _appBar.NotifyWindowPosChanged();`；`AppBarHost.HandleCallback` 的 `ABN_POSCHANGED` 分支在 `_previewing` 时 return；`_previewing` 由 `Position()` 复位（`PreviewWidth` 置位） |
| 3 | 3 | thincoder-sidebar/MainWindow.xaml.cs | 🔵 | Unfixed | 未处理、无理由；可选建议（原建议的“保留现状”一支），不阻断。证据：`MainWindow.PreviewDragWidth` 的 `if (_appBar != null && _appBar.IsRegistered) _appBar.PreviewWidth(DipToPixels(dip));` |
| 4 | 4 | thincoder-sidebar/MainWindow.xaml.cs | 🔵 | Fixed | `MainWindow.OnWebMessage` 的 `ui_resize_end` 分支前置 `if (!_resizeDirty) return;`；`_resizeDirty` 只在 `ui_resize` 真改宽时置位 |
| 5 | 5 | thincoder-sidebar/wwwroot/index.html | 🔵 | Fixed | `r.addEventListener('lostpointercapture', end);` |
| 6 | 6 | thincoder-sidebar/wwwroot/index.html | 🔵 | Fixed | `if (e.button !== 0) return;` |

新问题：无。§6 在设计时点为空。

VERDICT: pass
计数：🔴 0 · 🟡 0（必修 0） · 🔵 1（未修，可选）

## §4 用户批准（主 agent）

用户 2026-12-17「我实际拖拽了一下调宽，非常不跟手，体验不好。」——授权修拖拽手感。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**代码**：`Interop/AppBarHost.cs`（`Position()` 重入保护 `_positioning` + 记住上次 rect；新 `PreviewWidth(px)` 只 `SetWindowPos`；`_previewing` 时 `ABN_POSCHANGED` 不重排）；`MainWindow.xaml.cs`（`ui_resize` 走 `PreviewDragWidth()`，预览期 `WM_WINDOWPOSCHANGED` 不转发；`_resizeDirty` 只在真改宽时提交；`ui_resize_end` 才 `Position()` + 落盘 + SendUi）；`wwwroot/index.html`（rAF 合并 pointermove；`pointercancel` ∥ `lostpointercapture` 收尾；左键判断）。
**文档**：设计档 §2「拖宽的做法」；需求档 S-12 通过条件改成「拖拽中窗口几何即时跟随、松手后重排 AppBar」。
**评审**：2 轮——轮 1 查 6 条（🔴1🟡1🔵4）→ 修 5、留 1 条可选 🔵（预览期 WPF Width + SetWindowPos 双写几何，评审原话「不必改」）；轮 2 pass。

## §6 验证与收口（父代理）

**验证读数**：`dotnet build` 0 error；`--selftest` all passed；`doc_check` gate PASS；advisor 2 轮 pass。
**根因**：每个 pointermove → `SetWidth → Position()` → `SHAppBarMessage(QUERYPOS ∥ SETPOS)`（shell 同步 + 广播所有 appbar 重算）；预览期 `WM_WINDOWPOSCHANGED` 还会每帧触发 `ABM_WINDOWPOSCHANGED`，`ABN_POSCHANGED` 也可能回触发 `Position()`。
**本批修完**：拖拽中只 `SetWindowPos`（且预览期跳过转发/回调），松手才一次 QUERYPOS∥SETPOS；前端 rAF 一帧一条。
**未做实测**：真机拖拽手感（需人工试）。
**收口**：台账 #297 结清。
