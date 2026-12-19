# 2026-12-17 · sidebar-resize-clamp
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「宽度有限制，拖拽器超过宽度限制以后再返回时会造成拖拽器和边框的偏离。」。
> 台账 = #298「sidebar-resize-clamp」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 3a460606e40b56fa65d2cfb63145ada7026c11ee
- **用户裁定**：2026-12-17「宽度有限制，拖拽器超过宽度限制以后再返回时会造成拖拽器和边框的偏离。」
- **根因**：C# 端按 `clamp(280..720, _widthDip - dx)` 累计，夹紧后的超限位移直接丢掉；回程时第一下就开始缩窗口，而指针还在远处→错位。
- **本批判据**：拖宽改按「未夹紧的虚拟宽度」累计（`_virtualWidthDip`），夹紧后回程先走完超出段。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：宽度夹紧后回拖时指针与边框错位（超限位移被丢弃）。

**本批条目**
- `MainWindow.xaml.cs`：加 `_dragging` ∥ `_virtualWidthDip`；`ui_resize` 累计虚拟宽度 `_virtualWidthDip -= dx`，显示宽取 clamp；`ui_resize_end` 复位 `_dragging`。
- 设计档 §2「拖宽的做法」补虚拟宽度累计口径。

**验收对照**：build 0 error；selftest 全过；逻辑上回程先走完超出段。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/MainWindow.xaml.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `MainWindow.xaml.cs` `OnWebMessage`：`_dragging = false` 只出现在 `ui_resize_end` 分支（`ui_resize` 分支只置 true） |
| 2 | 🟡 | New | `SelfTest.Run` 无宽度夹紧/虚拟宽度用例；`OnWebMessage` 内 `var next = Math.Max(280, Math.Min(720, _virtualWidthDip));` 不可被 `--selftest` 覆盖 |
| 3 | 🔵 | New | `MainWindow.xaml.cs` 注释原文「已铝在 280 ∥ 720」 |

VERDICT: pass
counts: 🔴 0 · 🟡 2（均可选） · 🔵 1

## §4 用户批准（主 agent）

用户 2026-12-17「宽度有限制，拖拽器超过宽度限制以后再返回时会造成拖拽器和边框的偏离。」——授权修夹紧后回程错位。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**代码**：`MainWindow.xaml.cs`（`_dragging` ∥ `_virtualWidthDip`；`ui_resize` 累计 `_virtualWidthDip -= dx`，显示宽 `WidthMath.Clamp`；新 `ui_resize_start` 兜底复位 `_dragging/_resizeDirty` 与 `_appBar.EndPreview()`）；新 `WidthMath.cs`（`Clamp`/`Step` 纯函数）；`SelfTest.cs` 加 4 条 `width.clamp.*` 断言；`AppBarHost.EndPreview()`；`index.html` 的 `pointerdown` 发 `ui_resize_start`。
**文档**：设计档 §2 补「未夹紧的虚拟宽度」口径。
**评审**：1 轮 pass（🔴0 🟡2 可选 🔵1），3 条可选项均已修。

## §6 验证与收口（父代理）

**验证读数**：`dotnet build` 0 error；`--selftest` all passed（含 `width.clamp.max/return/min/in-range`）；`doc_check` gate PASS；advisor pass。
**根因**：按 `clamp(280..720, _widthDip - dx)` 累计，超限位移丢弃 → 回程第一下就缩窗口，指针还在远处。
**修复**：虚拟宽度累计——超限后回程先把超出段走完；`pointerdown` 发 `ui_resize_start` 兜底复位（防上一轮 end 丢失）。
**未做实测**：真机拖拽（需人工试）。
**收口**：台账 #298 结清。
