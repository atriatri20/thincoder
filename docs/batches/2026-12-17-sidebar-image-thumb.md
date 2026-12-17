# 2026-12-17 · sidebar-image-thumb
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「图片现在显示太大了，能显示小小点的缩略图，点开再弹窗显示原图吗？」。
> 台账 = #302「sidebar-image-thumb」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 7d219dcfaf8abaaad60e03e3b53f5e9a7f2ca477
- **用户报告**：2026-12-17「图片现在显示太大了，能显示小小点的缩略图，点开再弹窗显示原图吗？」
- **根因实读**：`index.html` 的 `.img-thumb { max-width: 100% }`（图片按气泡满宽显示），`appendImage` 点击只是 `classList.toggle('full')` 把 `maxWidth` 在 `100%/none` 之间切换——不是缩略图 + 弹层。
- **本批判据**：图片以小缩略图（≤96×72）显示；点开弹层看原图（视口内缩放）；点遮罩或 Esc 关。
- **库外 = 已查**：本批无新库外面。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：对话流里图片按气泡满宽显示（截图/回读图会撑满整条回答，长对话被图占满），点一下只在 100%/原大 之间来回。改成小缩略图 + 弹层原图。

**本批条目（覆盖）**
- 代码：`thincoder-sidebar/wwwroot/index.html`（`.img-thumb` 改为 ≤96×72、删 `.img-thumb.full`、新增 `#imgviewer` 覆盖层（HTML+CSS）、`openImageViewer`/`closeImageViewer`、`appendImage` 点击开弹层、Esc 先关弹层）。
- 需求档：新增 S-35「图片是缩略图，点开看原图」；§3 首版约定加「图片显示」。
- 设计档：§3 界面「图像显示」与 §4 图像通路改口径（≤96×72 缩略图 + 弹层原图）。

**关键决策**
- 缩略图用 max-width/max-height（保持长宽比，不裁剪）。
- 弹层为全屏 `.overlay`，原图 `max-width:94vw; max-height:90vh`；点遮罩或 Esc 关。
- Esc 优先级：先关图片弹层 → 再停止/关设置。

**验收对照**
- 缩略图渲染尺寸 ≤96×72；点击打开 `#imgviewer`；点击遮罩/Esc 关闭；history 仍显示缩略图。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/wwwroot/index.html | — |
| docs/batches/2026-12-17-sidebar-image-thumb.test.mjs | — （批内单测，收口前删除） |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | docs/batches/2026-12-17-sidebar-image-thumb.test.mjs「assert.ok(!/classList\.toggle\('full'\)/.test(html), "点击不再切换内联全宽")」 |
| 2 | 🔵 | New | thincoder-sidebar/wwwroot/index.html「imgviewerEl.onclick = closeImageViewer;」 |
| 3 | 🔵 | New | thincoder-sidebar/wwwroot/index.html「imgviewerImgEl.src = '';」 |

VERDICT: pass
🔴 0 · 🟡 1（可选，不阻断）· 🔵 2

## §4 用户批准（主 agent）

用户 2026-12-17「图片现在显示太大了，能显示小小点的缩略图，点开再弹窗显示原图吗？」——授权按此改。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**代码**：`thincoder-sidebar/wwwroot/index.html`——`.img-thumb` 改 `max-width:96px; max-height:72px`（保长宽比），删 `.img-thumb.full`；新增全屏 `.overlay#imgviewer`（内含 `#imgviewerimg`，「原图 `max-width:94vw; max-height:90vh`」）；`openImageViewer/closeImageViewer`（close 用 `removeAttribute('src')`）；`appendImage` 点击开弹层；遮罩点击仅在 `ev.target === imgviewerEl` 时关；Esc 先关弹层。
**文档**：需求新增 S-35、§3 首版约定加「图片显示」；设计 §3 界面「图像显示」与 §4 图像通路改口径（≤96×72 小缩略图 + 弹层原图）。
**单测**：`docs/batches/2026-12-17-sidebar-image-thumb.test.mjs`（2 例）——收口前删除。
**评审**：advisor 1 轮 pass（🟡1 可选 🔵2）；2 条 🔵 已修（遮罩判等、removeAttribute），🟡（单测是源码匹配式、建议算行为）不改测法——该文件批内删。

## §6 验证与收口（父代理）

**验证读数**：`node --test` 批内单测 2/2；`dotnet build` 0 warning / 0 error；`--selftest` all passed（exit=0）；`doc_check` gate PASS。
**评审**：advisor code 1 轮 VERDICT pass（🔴0 🟡1 🔵2）。
**未实测**：真机看缩略图尺寸与弹层交互（未截图）。
**收口**：台账 #302 结清。
