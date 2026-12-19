# 2026-12-15 · desktop-control drag 动作
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户 2026-12-15 裁定「修！」—— desktop_control 的 down/move/up 用 SetCursorPos，Win11 画图不认（画不出线），需要 SendInput 绝对坐标的单进程拖拽动作。
> 台账 = #285「desktop-control drag 动作」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 5b8354e3115811b4274b4ab98cd4954186edfe35
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

- **用户裁定（2026-12-15）**：画鸭子演示后报了「鼠标拖拽（down → move → up）对 Windows 11 画图无效」——那三动作用的 `SetCursorPos` 生成的移动，画图不认（只有 `SendInput` 的绝对坐标移动才被当作拖笔）。我问修不修，用户答「修！」。
- **关键判据**：`drag` 动作在 Win11 画图拖出一条可见线（真机）∥ 缺 toX/toY 显式拒 ∥ 既有动作零回归。
- **授权**：用户本轮直接下达执行动作（「修！」），本批据此开工。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**目的与代价链**：`desktop_control` 的 `down`/`move`/`up` 用 `SetCursorPos`——Win11 画图不把合成移动当拖笔（实测只画出起点一个点、画不出线）。补一个 `drag` 动作：同一 PowerShell 进程内用 `SendInput` 的 `MOUSEEVENTF_MOVE|ABSOLUTE` 走完「移到起点 → 按下 → steps 步插值 → 松开」。
代价：新增一个动作（ACTIONS 12→13）与三个参数（toX ∥ toY ∥ steps）；steps 默认 10、钳 2–50；无新依赖、无端侧改动（VSC 端只 import core 工具对象）。

**本批条目**：
- `drag` 动作（`x,y` 起点 → `toX,toY` 终点，`steps` 默认 10）∥ 通道 SendInput 绝对坐标
- 回执 `DRAG-OK fg=<hwnd>|<class>`；`drag` 进 `MOUSE_FOCUS_CHANGERS`（焦点链照旧）
- 文档四层：设计 TOOLS §6.8 ∥ 知识主题 ∥ tool-docs 母版 ∥ FEATURES

**设计落点**：`docs/core/design/TOOLS.md` §6.8。

**越线处置**：`desktop-control.mjs` 越设计时线、未越收口线——不拆理由：四段 PowerShell 脚本共用同一组 C# 骨架与模块级 `lastFocus` / `serialize`，拆档会把同一组 helper 撕开、徒增跨档耦合。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/tools/desktop-control.mjs | 未越收口线，无需拆分方案 |

**验收对照**：真机在画图画出一条可见线 ∥ 缺 toX/toY 显式拒 ∥ 回归三档 10/10 绿 ∥ `doc_check gate` PASS。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `dragScript` 的 `Init`/`MoveTo`：`GetSystemMetrics(0)`、`GetSystemMetrics(1)` 归一成 0..65535，`dwFlags` 只置 `0x0001` 与 `0x8000`（无 VIRTUALDESK）；对照参数行 `x` 的「virtual-desktop origin; may be negative for screens left/above the primary」与 `screen-capture.mjs` 的 `SystemInformation::VirtualScreen` |
| 2 | 🟡 | New | `toX` 参数行「Drag end X coordinate in physical pixels (drag action only).」缺必填与错值规则，对照知识主题「toX / toY（drag 必填）」与设计 TOOLS §1.4「缺一条就是极简档缺规则」 |
| 3 | 🔵 | New | `actionCommand` 的 JSDoc 参数列 `{ x, y, clicks, amount, text, key, modifiers, window, focusClass, focusHwnd }` 与 `lastFocus` 注释「focus 与鼠标点击族（click ∥ double ∥ right ∥ middle ∥ down ∥ up）都会更新它」均未含 drag/toX/toY/steps |
| 4 | 🔵 | New | `MOUSE_ACTIONS` 常量定义：已只是 `mouseScript` 分派名单（drag 不在内，由 `actionCommand` 前置短路），名与注释仍称鼠标动作集 |
| 5 | 🔵 | New | 知识主题 action 行的「down（按下保持，配合 up 做拖放）」未指向本批新增的 `drag` |
| 6 | 🔵 | New | `Drag` 的 `Btn(0x0002)` 之后无 finally 释放（`Btn(0x0004)` 只在正常路径发出），既有 `SendChord` 同形 |

计数：🔴 1 · 🟡 1 · 🔵 4

VERDICT: changes-required

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | `dragScript` 的 `Init`：`VX = GetSystemMetrics(76)` 起四行取 `SM_XVIRTUALSCREEN`/`SM_YVIRTUALSCREEN`/`SM_CXVIRTUALSCREEN`/`SM_CYVIRTUALSCREEN`；`MoveTo` 先 `x - VX` 再归一，`dwFlags` 含 `0x4000`（`MOUSEEVENTF_VIRTUALDESK`）；对照 `screen-capture.mjs` 的 `SystemInformation::VirtualScreen` |
| 2 | 🟡 | Fixed | 参数 `toX`：「Drag end X coordinate in physical pixels (drag action only; required for drag).」；`toY` 同形 |
| 3 | 🔵 | Fixed | `actionCommand` 的 `@param {object} o — { x, y, clicks, amount, steps, toX, toY, text, key, modifiers, window, focusClass, focusHwnd }`；`lastFocus` 注释「focus 与鼠标点击族（click ∥ double ∥ right ∥ middle ∥ down ∥ up ∥ drag）都会更新它」 |
| 4 | 🔵 | Fixed | `const MOUSE_ACTIONS` 之后的「`drag` 不走 `mouseScript`（SetCursorPos 通道）—— 走 `dragScript`（SendInput 绝对坐标）」注释（位置问题见 #8） |
| 5 | 🔵 | Fixed | 知识主题 action 行「拖画请用 drag（Win11 画图不认 SetCursorPos 的 down/move/up 合成移动，画不出线）」 |
| 6 | 🔵 | Fixed | `Drag` 的 `try { … } finally { Btn(0x0004); }` |
| 7 | 🔵 | New | 文件头 `- 拖拽（#285 \`drag\`）` 一条的旗位只列到 `MOUSEEVENTF_MOVE` 与 `ABSOLUTE`（无 `VIRTUALDESK`），与同一功能 `MoveTo` 的 `0x4000`、TOOLS §6.8 #285 段与 `dragScript` JSDoc 的 `MOUSEEVENTF_MOVE`∥`ABSOLUTE`∥`VIRTUALDESK` 不一致（处置 #1 的头注残留） |
| 8 | 🔵 | New | 「`drag` 不走 `mouseScript`（SetCursorPos 通道）—— 走 `dragScript`（SendInput 绝对坐标）」注释排在 `const MOUSE_ACTIONS` 之后、紧贴 `/** 键盘动作集（焦点链与焦点诊断的判据）。 */` 与 `const KEYBOARD_ACTIONS`，版式上读作 `KEYBOARD_ACTIONS` 的说明 |
| 9 | 🔵 | New | `steps` 的钳 2–50 只在 `execute` 的 `Math.min(50, Math.max(2, args.steps))`；导出的 `actionCommand("drag", …)` → `dragScript({ x, y, toX, toY, steps = 10 })` 不校验不钳（参数 `steps` 描述写 `clamped 2-50`），`steps: 0` 时 `for (int i = 1; i <= steps; i++)` 零次，按下与松开落在同一点且不报错 |
| 10 | 🔵 | New | TOOLS §6.8 的 #281 段「鼠标点击族（`click` ∥ `double` ∥ `right` ∥ `middle` ∥ `down` ∥ `up`）从 `CLICK-OK fg=<hwnd>|<class>` 回执武装新焦点目标」未含 `drag`，与同节 #285 段「`drag` 也在 `MOUSE_FOCUS_CHANGERS` 里」及知识主题已含 drag 的焦点链行两处不一致（文档滞后） |

计数：🔴 0 · 🟡 0 · 🔵 3（新 3；第 1 轮 6 条已核：🔴1 Fixed · 🟡1 Fixed · 🔵4 Fixed）

VERDICT: pass

## §4 用户批准（主 agent）

- **用户批准（2026-12-15）**：用户答「修！」——授权修 drag。
- **验证读数**（实跑）：真机 drag(600,300→820,300) 在白底拖出黑色横线（可看到）∥ 缺 toX/toY 显式拒（`desktop_control: toX and toY must be integers (received undefined, undefined)`）∥ 回归 `tool-description-tiers` + `tool-role-fitting` + `work-mode-parity` 10/10 绿 · exit 0 ∥ `doc_check gate` PASS。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施：`thincoder-core/tools/desktop-control.mjs` 13 处编辑——`ACTIONS` 加 `drag` ∥ `MOUSE_FOCUS_CHANGERS` 加 `drag` ∥ `actionCommand` 分派 `dragScript` ∥ 新增 `dragScript`（C# `DD`：`Init`/`MoveTo`/`Btn`/`Drag`/`FgInfo`，SendInput 绝对坐标）∥ schema action 描述 + toX/toY/steps 属性 ∥ `steps` 整数校验 + 钳 2–50 ∥ `actionCommand` 传参（toX/toY/steps）∥ `receipt` 的 drag 分支。
文档四层：`docs/core/design/TOOLS.md` §6.8 加 #285 段 ∥ `prompts/knowledge/tool-desktop-control.md`（action 列表 ∥ x/y 说明 ∥ toX/toY/steps ∥ 平台行 ∥ 焦点链行加 drag）∥ `tool-docs/desktop_control.md`（drag between two points）∥ `docs/cli/requirements/FEATURES.md` L10 ∥ L20。
验证：`node --check` OK ∥ 回归 10/10 绿 ∥ `doc_check gate` PASS ∥ 真机探针：drag(600,300→820,300) 黑线可见 ∥ drag(200,750→400,750) 当时看不见——实为白铅笔在白画布上（调色板当前色是白），换黑色即见；测试笔迹已 Ctrl+Z 撤回。

**评审第 1 轮（changes-required · 🔴1 🟡1 🔵4）处置**：
- #1 🔴 Fixed：坐标归一改虚拟桌面——`Init` 取 `GetSystemMetrics(76/77/78/79)`（`SM_XVIRTUALSCREEN`/`SM_YVIRTUALSCREEN`/`SM_CXVIRTUALSCREEN`/`SM_CYVIRTUALSCREEN`），`MoveTo` 先减原点再归一，dwFlags 加 `0x4000`（`MOUSEEVENTF_VIRTUALDESK`）——左侧副屏的负坐标落点不再全错（与 `screen_capture` 的 `SystemInformation::VirtualScreen` 同系）。
- #2 🟡 Fixed：`toX`/`toY` 描述加「required for drag」。
- #3 🔵 Fixed：JSDoc 参数表补 `steps, toX, toY`；`lastFocus` 注释的鼠标族加 `drag`。
- #4 🔵 Fixed：`MOUSE_ACTIONS` 上方补注释——`drag` 走 `dragScript`（SendInput），不在该表。
- #5 🔵 Fixed：知识主题 down/up 行改为「拖画请用 drag（Win11 画图不认 SetCursorPos 的 down/move/up 合成移动，画不出线）」。
- #6 🔵 Fixed：`Drag` 内 `Btn(0x0002)` 之后改 try/finally，异常也能 `Btn(0x0004)` 保证松开。
- 复跑：`node --check` OK ∥ 回归 10/10 绿 · exit 0 ∥ `doc_check gate` PASS ∥ 真机探针 drag(210,310→330,310) 白底黑线可见（VirtualDesk 归一后），已 Ctrl+Z 撤回。

## §6 验证与收口（父代理）

**收口记录（2026-12-15）**：
- 范围：`desktop_control` 新增 `drag` 动作（单进程 `SendInput` `MOUSEEVENTF_MOVE|ABSOLUTE|VIRTUALDESK` 拖拽）+ 文档四层同轮（设计 TOOLS §6.8 #285 段 ∥ 知识主题 ∥ tool-docs 母版 ∥ FEATURES L10/L20）。
- 评审：advisor 第 1 轮 changes-required（🔴1 🟡1 🔵4）→ 全部处置；第 2 轮 pass（新增 🔵3 已修，🔵1 已修）。
- 验证（实跑）：`node --check` OK ∥ 真机探针 `drag(600,300→820,300)` 白底黑线可见（`(210,310→330,310)` 用 VirtualDesk 归一后也可见）∥ 缺 toX/toY 显式拒（`toX and toY must be integers`）∥ steps 999 钳 50、1 钳 2、2.5 拒 ∥ 回归 `tool-description-tiers` + `tool-role-fitting` + `work-mode-parity` 10/10 绿 · exit 0 ∥ `doc_check gate` PASS。测试拖线已 Ctrl+Z 撤回。
- 批内单测：无（验证靠真机探针 ∥ 既有回归）。
- 台账：#285 核销，记录冻结。
