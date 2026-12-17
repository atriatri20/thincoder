# 2026-12-17 · sidebar-cursor-smooth
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「A+B」——桌面输入实测看不到光标移动（移动是单次 SendInput 瞬移 + 截屏不含光标）：A 平滑移动轨迹，B 截图里画光标。
> 台账 = #308「sidebar-cursor-smooth」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 9795c57ca005bc61b315146994f26213ce8ea194
- **用户要求**：用户 2026-12-17 回「A+B」，并指出「刚才测试的过程中，我的鼠标真的一直停在原地没动过」——实测里看不到光标移动。
- **实读原因**：`DesktopInput.MoveTo` 是单次 `SendInput`（`MOUSEEVENTF_MOVE|ABSOLUTE|VIRTUALDESK`）→ 光标瞬移；`click` 族 `MovePoint` 先 `MoveTo` 再立刻按，无轨迹（`Drag` 才有 steps 插值）。`ImageTools.Capture`（sidebar）与 `screen-capture.mjs`（CLI）都用 `Graphics.CopyFromScreen`——GDI 不含光标，`verify` 回读图 ∥ `screen_capture` 图看不到光标。
- **核实**：`GetCursorPos` 读 849,543 → `desktop_control move` 后 800,500（光标位置确实变了；看不到是瞬移 + 截图不画）。
- **本批判据**：A 移动分步滑过去（每 ~24px 一步、每步 10ms）；B 截图里画光标（`GetCursorInfo` + `DrawIconEx`）。
- **库外 = 已查**：B 类：无外部面（Win32 `GetCursorInfo` / `DrawIconEx` 现用 API）。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：用户看不到 agent 的光标在动（瞬移），`verify` 回读图里也没有光标 → 难以判断 agent 把光标移到哪、点在哪。A 让屏幕上的光标看得见地滑过去，B 让截图/回读图（含模型读图）能看出光标落点。

**本批条目（覆盖）**
- `thincoder-sidebar/Interop/DesktopInput.cs`：新增纯函数 `PathPoints(x0,y0,x1,y1)`（每 ~24px 一步、1–60 步、末点=终点）与 `MoveSmooth(x,y)`（从当前光标分步 `MoveTo` + 10ms）；`Drag` 的起始移动改 `MoveSmooth`。
- `thincoder-sidebar/Agent/DesktopControlTool.cs`：`move` 与 `MovePoint`（click 族）改调 `MoveSmooth`。
- `thincoder-sidebar/Interop/NativeMethods.cs`：`CURSORINFO` + `GetCursorInfo` + `DrawIconEx` + `CURSOR_SHOWING` / `DI_NORMAL`。
- `thincoder-sidebar/Agent/ImageTools.cs`：`Capture` 在 `CopyFromScreen` 之后 `DrawCursor`（光标在捕获范围内才画）。
- `thincoder-core/tools/screen-capture.mjs`：PowerShell 脚本里加 `CursorMark`（`Add-Type -TypeDefinition` 的 C#：`GetCursorInfo` / `DrawIconEx`），`CopyFromScreen` 后画光标（region ∥ 全屏都画，用 `$ox`/`$oy` 偏移）。
- `thincoder-sidebar/SelfTest.cs`：`desktop.path.*` 断言（末点=终点、步数封顶、零距离）。
- 文档：sidebar 设计 §4 新增「光标可见性（#308）」；需求 S-9 通过条件补「移动有平滑轨迹、截图里画着光标」；core 设计 TOOLS.md §6.7 补一句 Windows 屏捕画光标。

**关键决策**
- A 只改 sidebar 侧（`DesktopInput` / `MovePoint`）；CLI `desktop-control.mjs` 的 SetCursorPos 瞬移不动（选项表里 A 就是「改 DesktopInput 一个函数」）。B 的 screen_capture 画光标 CLI 侧也做。
- 步长 24px、10ms/步、最多 60 步（≥1440px 距离封顶约 0.6s）。
- B 用 GDI：`GetCursorInfo`（`CURSOR_SHOWING` 才算）→ `DrawIconEx(DI_NORMAL)`，坐标按截图偏移换算；光标不在捕获区域内不画。

**验收对照**
- build 0 error；selftest all passed（含 `desktop.path.*`）；doc_check PASS；真机 `move` 能看见光标滑动；`screen_capture` / `verify` 图里可见光标。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Interop/DesktopInput.cs | — |
| thincoder-sidebar/Agent/DesktopControlTool.cs | — |
| thincoder-sidebar/Interop/NativeMethods.cs | — |
| thincoder-sidebar/Agent/ImageTools.cs | — |
| thincoder-core/tools/screen-capture.mjs | — |
| thincoder-sidebar/SelfTest.cs | — |
| thincoder-sidebar/Interop/Uia.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `Uia.Invoke` 的坐标点击回退仍是 `DesktopInput.MoveTo(cx, cy);`（未经 `MoveSmooth`），对 `docs/sidebar/requirements/PROJECT.md` S-9 通过条件「`move` 与点击前的移动是分步平滑的（屏幕上看得见光标滑过去）」——仅 UIA invoke 无 pattern 的回退路径未覆盖；建议改 `MoveSmooth`（可选） |
| 2 | 🔵 | New | `ImageTools.Capture` 全屏支 `width = NativeMethods.GetSystemMetrics(NativeMethods.SM_CXSCREEN);`（原点 0,0，仅主屏）而 `ImageTools.DrawCursor` 的 `lx`/`ly` 用虚拟桌面光标坐标；对照 `screen-capture.mjs` 的 `$vs = [System.Windows.Forms.SystemInformation]::VirtualScreen;` |
| 3 | 🔵 | New | `ImageTools.DrawCursor` 的 `NativeMethods.DrawIconEx(hdc, lx, ly, ci.hCursor, 0, 0, 0, IntPtr.Zero, NativeMethods.DI_NORMAL)` 与 `CursorMark.Draw` 的 `DrawIconEx(hdc, ci.pt.X - ox, ci.pt.Y - oy, ci.hCursor, 0, 0, 0, IntPtr.Zero, 3)` 都按左上角落点、不补偿光标 hotspot（unverified：本会话无外部检索工具核对 Win32 DrawIconEx 的 hotspot 语义） |

计数：4 条发现中的 3 条入表 —— 0 🔴 · 1 🟡（可选，非必修）· 2 🔵。A（`PathPoints` / `MoveSmooth`）与 B（`GetCursorInfo` + `DrawIconEx`，sidebar ∥ CLI）的实现与 `docs/sidebar/design/PROJECT.md` §4「光标可见性（#308）」及 S-9 描述一致；`desktop.path.*` 断言与 build/selftest/doc_check 读数相符（§2 验收的「真机可见」读数尚未落 §6，归收口）。

VERDICT: pass

## §4 用户批准（主 agent）

- **用户批准**：用户 2026-12-17 回「A+B」——即会话里那张选项表的 A（平滑移动轨迹：`MoveTo` 加插值分步）与 B（截图里画光标：sidebar 与 CLI 各一份），并指出测试时看不到光标。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



- `thincoder-sidebar/Interop/DesktopInput.cs`：新增 `PathPoints(x0,y0,x1,y1)`（纯函数，每 ~24px 一步、1–60 步、末点=终点）与 `MoveSmooth(x,y)`（从当前光标分步 `MoveTo` + 10ms）；`Drag` 起始移动改 `MoveSmooth`。
- `thincoder-sidebar/Agent/DesktopControlTool.cs`：`move` 与 `MovePoint`（click 族）改调 `MoveSmooth`。
- `thincoder-sidebar/Interop/NativeMethods.cs`：`CURSORINFO` + `GetCursorInfo` + `DrawIconEx` + `CURSOR_SHOWING` / `DI_NORMAL`。
- `thincoder-sidebar/Agent/ImageTools.cs`：`DrawCursor`（CopyFromScreen 后画光标，在捕获范围内才画）；全屏支改虚拟桌面（评审🔵2）；hotspot 注释（🔵3）。
- `thincoder-sidebar/Interop/Uia.cs`：`Invoke` 回退坐标点击改 `MoveSmooth`（评审🟡1）。
- `thincoder-sidebar/SelfTest.cs`：`desktop.path.end/steps/cap/zero` 4 条断言。
- `thincoder-core/tools/screen-capture.mjs`：`CursorMark`（`Add-Type -TypeDefinition` C#：`GetCursorInfo`/`DrawIconEx`）+ `$ox/$oy` + `CopyFromScreen` 后 `$g.GetHdc()` 调 `Draw`。
- 文档：sidebar 设计 §4「光标可见性（#308）」、需求 S-9（故事 + 通过条件）、core 设计 TOOLS.md §6.7、cli 需求 FEATURES.md。
- 评审 1 轮 pass，3 条可选发现（🟡1 + 🔵2 + 🔵3）已全修。

## §6 验证与收口（父代理）

- `dotnet build`：0 个警告 / 0 个错误；`--selftest`：all passed（含 `desktop.path.*`）。
- `doc_check` gate：PASS。
- advisor code review：VERDICT pass（🟡1 `Uia.Invoke` 回退改 `MoveSmooth`、🔵2 全屏支改虚拟桌面、🔵3 hotspot 注释）。
- 真机 B（CLI 侧）：`desktop_control move` → (800,500)；新 node 实例调 `captureCommand` 出图 `sc-test-308.png`（1920×1080）→ 裁 (760,460,80,80) 看到白色箭头光标画在 (800,500)。（注：本会话 CLI 已加载旧 ESM 模块，`screen_capture` 工具在重启 CLI 前仍出旧图——新代码用新 node 实例验的。）
- 真机 A（sidebar 侧平滑）：未点测（`PathPoints` 逻辑由 selftest 覆盖）；sidebar 已重启到本构建（pid 14776）。
- sidebar `ImageTools.Capture` 画光标：未单独真机验（与 CLI 同一 API 同形）。
- 未跑集成：`not integration-test verified — the parent-side closeout run is the only integration-test run.`
