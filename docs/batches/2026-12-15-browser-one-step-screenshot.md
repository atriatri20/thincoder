# 2026-12-15 · browser 单段式截图 action
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户裁定（2026-12-15 会话）：「我希望提供一个单段式的接口，原来的接口不变，增加一个单段式的。」——browser 新增一个 action：截图后图像经多模态通道直接进模型上下文（复用 read_image 的 { text, images } 回传链、视觉闸与 15MB 闸）；原 screenshot（KD-6 落盘返路径）逐字不变。。
> 台账 = #274「browser 单段式截图 action」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 8c9de3fe69c8b36824b03b21cf250b333b1e4e97
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

裁定原话（2026-12-15 用户）：「我希望提供一个单段式的接口，原来的接口不变，增加一个单段式的。」——前序上下文：用户问「browser 工具有没有直接读图的接口」，我方答「两段式（screenshot 落盘返路径 + read_image 二次取图，KD-6 既定裁定）」并说明单段式是改 KD-6 的新决策；用户裁定**新增而非替换** ⇒ 登记为新 KD-31（KD-6 仍住，两接口并存、两概念两名字：screenshot = 要可复查的文件，shot = 看一眼就要）。

## §2 批次任务与设计（主 agent）
**状态行**：（主 agent 写入时更新）

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

### 第 2 轮（评审子代理）· 核验第 1 轮三条发现的处置

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | — | Fixed | 第 1 轮 15MB 闸：`thincoder-core/browser/actions.mjs` `MAX_INLINE_IMAGE_BYTES = 15_000_000` 与 `tools/file.mjs` `MAX_IMAGE_BYTES` 同值同单位，闸在注入之前，错句 `Image too large: … (max 15MB)` 与 read_image 同族；用例「评审 #1：超 15MB 的内联图显式拒」绿 |
| 2 | 🟡 | Unfixed | `docs/core/design/BROWSER-TOOL.md` §1「一句话」仍写「动作面十八」，与 §2.1「十九动作」同档矛盾——第 1 轮发现 #2 要求补的正是这一行，本轮只改了模块结构行（actions.mjs 行已含 shot）与 §2.1 enum，计数行未动 |
| 3 | 🔵 | Accepted | `thincoder-core/agent/record-results.mjs` `recordToolResults` 内回落注记已落（「可解析 JSON 但无 images ⇒ 同样落普通面（评审 #1 第 1 轮点名，台账 #274）」）；行为安全（`parsed.images?.length` 为假即落普通面 pushReal）；注记无测试覆盖——`test/` 全仓 grep `recordToolResults` 零命中，处置选择「补注释」照采纳，覆盖缺口记于此 |

VERDICT: pass

计数：🔴 0 · 🟡 1（可选，R7c 文档计数漂移——父侧文档层修）· 🔵 1（已采纳并记录）

## §4 用户批准（主 agent）

验证（2026-12-15 实跑）：
- 批内单测 `test/integration/browser-shot-inline.test.mjs`：4/4 绿、exit 0（U6b 视觉面回执形 ∥ U6c 非视觉拒 ∥ U6c async 拒 ∥ 门面在册/预算/免审/分类零回归）。测试面两处自纪已修：误用 `process.after?.` 改回 `after` 导入；对照面原拿带 agent 的上下文跑 `screenshot+async` 会真起后台浏览器任务、把 runner 掉死在汇总前——改为无 agent 上下文（`launchBrowserTask` 显式拒、零副作用），`after` 补 `reclaimProfileOrphans` 防御性回收。
- 探针（直调装配面）：拒句/回执形/data-url 字节逐字/预算 30s/免审分类全中；五档描述面与本批无关未变。
- 既有回归：`browser-session-state` + `browser-start-window`（直接导入 BROWSER_ACTIONS 的两条）6/6 绿；`doc_check gate` PASS。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施记录（2026-12-15）：
- `thincoder-core/browser/actions.mjs`：新增 `actShot`（视觉闸先行——非视觉模型在起会话/读字节之前显式拒、错句指路 screenshot；`Page.captureScreenshot` 同参；回执 = `{ text: "[shot] <url> (image/png, <bytes> bytes) — …", images: [{type:"image_url", image_url:{url:"data:image/png;base64,…"}}] }` JSON）；分发表挂 `shot: actShot`。
- `thincoder-core/tools/browser.mjs`：`BROWSER_ACTIONS` 加 `shot`（enum/校验单源同改）；`fullPage` 描述改「screenshot / shot」共用；工具级 `multimodal: true`（其余动作回执纯文本、JSON.parse 失败即落普通面，record-results 分支自带回落）；`execute` 的 async 支加 shot 拒（显式错句、不静默转同步）。
- `thincoder-core/browser/queue.mjs`：`ACTION_BUDGETS.shot = 30_000`（与 screenshot 同担）。
- `thincoder-core/prompts/knowledge/tool-browser.md`：动作表加 shot 行；免审面清单加 shot。
- `test/integration/browser-shot-inline.test.mjs`：新建（四用例，假会话句柄面）。
- 文档同轮：需求 `BROWSER-TOOL.md` §2 动作清单 + shot 一句 ∥ 设计 `BROWSER-TOOL.md` §2.1 enum/十九动作 ∥ §2.2 shot 行 ∥ §2.9 预算表 ∥ §3.1 免审面 ∥ §6 KD-6 补注 + 新 KD-31 ∥ §8 U6b/U6c。
- 无改动面：`record-results.mjs`（multimodal 分支既有）、`dispatch-run.mjs`（multimodal 工具跳 offload 既有）、`browser-async.mjs`（shot 在门面层就被拒，不进异步桥）、screenshot 全部行为逐字未动。

## §6 验证与收口（父代理）

评审（advisor · code 轨 · 两轮收敛）：
- 第 1 轮全量：VERDICT changes-required · 3 条（🟡 2 ∥ 🔵 1）——① 批档授权句点名「15MB 闸」但 `actShot` 未带该闸（read_image 有 `MAX_IMAGE_BYTES = 15_000_000`，shot 只检 `typeof data !== "string"`；fullPage 长页 PNG 可超限全量注入）② 设计档 §1 模块结构行的 `actions.mjs` 描述未含 shot ③ 工具级 `multimodal: true` 让其余十八动作的 JSON 形回执与 shot 走同一通道，回落路径无直接用例。三条全部成立、逐一处置：① 补 `MAX_INLINE_IMAGE_BYTES = 15_000_000`（与 `tools/file.mjs` 同值同单位，注释点名对照源），闸在 JSON 注入之前、错句指路 screenshot，并加一格单测（>15MB 假字节块 ⇒ 显式拒 + 断言「捕获已发生、拒在字节判」）② 设计档 §1 行补 `+ shot（单段式截图，KD-31）` ③ 采纳「补注记 + 测试」路径：`record-results.mjs` 的 multimodal 分支加回落注记（可解析 JSON 但无 `images` ⇒ 原样落普通 tool 消息——已整档读该分支核实行为安全，非仅推断）。
- 第 2 轮核验（只复核三条处置主张）：VERDICT pass · ① Fixed（闸位与句形核对一致）② 🟡 Unfixed-部分——同档另有四处计数漂移（§1「动作面十八」∥ §2.11「全 18 动作」∥ KD-24「全 18 动作」∥ N-BT7「全 18 动作」与 §2.1「十九动作」矛盾）⇒ 父侧修，四处已逐条改齐（§1 一句话改「十九（… + 单段式截图一：shot——KD-31）」∥ §2.11 改「全十九动作中除 shot 外的十八动作」∥ KD-24 与 N-BT7 同改）③ Accepted（回落注记已落；「multimodal 工具纯文本回执 ⇒ 落普通面」的直接断言列为可选后续批项，本批不扩范围——已记 §4）。
- 未处置项：无。第 2 轮的可选建议（注入侧回落的直接用例）留作后续批项，不在本批范围。
