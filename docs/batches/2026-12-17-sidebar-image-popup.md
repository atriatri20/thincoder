# 2026-12-17 · sidebar-image-popup
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「我希望是弹窗显示！不是在会话流里放大，我还希望能放大缩小看细节呢。在会话流里怎么做？」。
> 台账 = #303「sidebar-image-popup」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 7854e12f8f7c60655081bc01539743e3c2d45018
- **用户要求**：2026-12-17「我希望是弹窗显示！不是在会话流里放大，我还希望能放大缩小看细节呢。」（承 #302 的页面内遮罩层，宽度仍只有侧栏那一截）
- **根因实读**：`index.html` 的 `#imgviewer` 是页面内 `.overlay`（最大 = WebView2 整窗 = 侧栏宽度 ≤720 DIP），无缩放。
- **本批判据**：点缩略图 → 桥 `image_open`（带 imageId）→ C# 开独立 WPF 窗 `ImageViewerWindow`（不受侧栏宽度限制）显示原图；滚轮/按钮缩放 10%–800%、拖动平移、适应/100%、Esc 关。
- **库外 = 已查**：本批无新库外面。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：侧栏只有 280–720 DIP 宽，原图放页面内即使全屏遮罩也只有侧栏那么窄；要独立窗口 + 真缩放才能看细节。

**本批条目（覆盖）**
- 新 `thincoder-sidebar/ZoomMath.cs`（缩放夹紧 10%–800% 与 Fit 系数 pure 逻辑）。
- 新 `thincoder-sidebar/ImageViewerWindow.xaml` ＋ `.xaml.cs`（WPF 独立窗：ScrollViewer + Image + LayoutTransform；滚轮/按钮/键盘缩放、拖动平移、适应/100%、Esc）。
- `Agent/ImageStore.cs` 加 `PathOf(id)`；`Agent/AgentLoop.cs` 的 `tool_result` 带 `imageId`（`ToolMessage` 改签名接 id）；`Agent/AgentLoop.Session.cs` 的 `history` 项带 `imageId`。
- `MainWindow.xaml.cs`：`image_open` → `ImageViewerWindow.TryOpen`（找不到弹 notice）。
- `wwwroot/index.html`：删 `#imgviewer` 遮罩/函数；`appendImage(el,dataUrl,imageId)` 点击 `post('image_open',{id})`；`addMessage`/`history`/`tool_result` 传 imageId；Esc 恢复旧形。
- `SelfTest.cs`：`TestZoomMath`（5 断言）、`TestImagePaths`（3 断言）。
- 需求 S-35 改（弹窗 + 缩放 10%–800%、平移、适应/100%、Esc）；§3 图片显示一行。设计 §3 新 bullet 图片查看窗；§3 界面行、§4 图像通路口径改。

**关键决策**
- 弹窗按图 id 从 ImageStore 读盘（不把 data URL 再过桥）。
- 缩放范围 10%–800%（`ZoomMath.Clamp`）；自适应不放大过 100%。
- 平移只在视口区内左键拖动（点滚动条不抢）。

**验收对照**
- `dotnet build` 0 error；`--selftest` all passed（含 `zoom.*` 5 条与 `image.path.*` 3 条）；`doc_check` PASS。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/ImageViewerWindow.xaml.cs | — （新） |
| thincoder-sidebar/ImageViewerWindow.xaml | — （新） |
| thincoder-sidebar/ZoomMath.cs | — （新） |
| thincoder-sidebar/Agent/ImageStore.cs | — |
| thincoder-sidebar/Agent/AgentLoop.cs | — |
| thincoder-sidebar/Agent/AgentLoop.Session.cs | — |
| thincoder-sidebar/MainWindow.xaml.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
| thincoder-sidebar/wwwroot/index.html | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | `ImageViewerWindow.TryOpen` 的 `catch { return null; }` ∥ `MainWindow.xaml.cs` image_open 的「图片文件找不到，打不开」 |
| 2 | 🔵 | New | `ImageViewerWindow.OnMouseDown` 的视口判定（`pos.X > Scroll.ViewportWidth` 用 `>` 不用 `>=`） |
| 3 | 🔵 | New | `ImageViewerWindow.OnMouseDown` 的 `Scroll.CaptureMouse()`（无 `LostMouseCapture` 复位） |
| 4 | 🔵 | New | `ImageViewerWindow` 构造里的 `Pic.Width = bitmap.Width` ∥ `InfoText` 的 `bitmap.PixelWidth` |
| 5 | 🔵 | New | `ZoomMath.Fit` 的 `return Clamp(Math.Min(1.0, Math.Min(vw / w, vh / h)));` |
| 6 | 🔵 | New | `wwwroot/index.html` `appendImage` 的 `post('image_open', { id: imageId || '' })` |
| 7 | 🔵 | New | `ImageViewerWindow.TryOpen` 的 `File.ReadAllBytes(path)` 与 `b.EndInit()`（UI 线程同步解码） |

VERDICT: pass
计数：🔴 0 · 🟡 1（可选，非必修） · 🔵 6

## §4 用户批准（主 agent）

用户 2026-12-17「我希望是弹窗显示！不是在会话流里放大，我还希望能放大缩小看细节呢。」——授权按此改。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**代码**：
- 新 `ZoomMath.cs`（`Clamp` 10%–800%、`Fit` 不放大过 100% 且可低于 10%）；新 `ImageViewerWindow.xaml(.cs)`（独立 WPF 窗：ScrollViewer+Image+LayoutTransform；滚轮/＋−/键盘 +− 缩放、左键拖动平移、适应/100%、Esc；后台线程解码；找不到 vs 解码失败分开报）。
- `Agent/ImageStore.cs` `PathOf(id)`；`Agent/AgentLoop.cs`：`tool_result` 带 `imageId`（`ToolMessage` 改签名接 id）；`Agent/AgentLoop.Session.cs`：`history` 项带 `imageId`；`MainWindow.xaml.cs`：`image_open` → `ImageViewerWindow.Open`。
- `wwwroot/index.html`：删页面内 `#imgviewer` 遮罩与函数；`appendImage(el,dataUrl,imageId)` 点开弹窗（无 id 不可点）；`addMessage`/`history`/`tool_result` 传 imageId；Esc 恢复旧形。
- `SelfTest.cs`：`TestZoomMath` 6 断言 + `TestImagePaths` 3 断言。
**文档**：需求 S-35 改（独立弹窗 + 缩放/平移/适应/100%/Esc）、§3「图片显示」一行；设计 §3 新增「图片查看窗」条 + 界面行、§4 图像通路口径改。
**评审**：advisor 1 轮 pass（🟡1 🔵6），7 条全修（解码失败与找不到分开报、`>=` 边界、LostMouseCapture 复位、PixelWidth/Height、Fit 不夹下限、无 imageId 不可点、后台线程解码）。

## §6 验证与收口（父代理）

**验证读数**：`dotnet build` 0 warning / 0 error；`--selftest` all passed（exit=0，含 `zoom.*` 6 断言与 `image.path.*` 3 断言）；`doc_check` gate PASS。
**评审**：advisor code 1 轮 VERDICT pass（🔴0 🟡1 🔵6，7 条已修）。
**未实测**：真机点缩略图弹窗与缩放/平移手感（未截图）。
**收口**：台账 #303 结清。
