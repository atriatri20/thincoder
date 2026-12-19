# 2026-12-15 · desktop-control 焦点链三局限修复
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户 2026-12-15 裁定「修！」—— #281 §6.8 登记的三项已知局限（click→type 焦点链 ∥ HWND 级重附 ∥ readonly 并发不保序）。
> 台账 = #282「desktop-control 焦点链三局限修复」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 4fc1b421f5db862ebf25396cebd9c0df3c94dbeb
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

- **用户裁定（2026-12-15）**：「修！」—— 把 #281 §6.8 「已知局限」三条全修：① click 族清空 `lastFocusClass`（click→type 链无 class 可重附）；② 重附按 class 定位（同 class 多窗错挑）；③ `readonly: true` 使 dispatch 并发批跑（`lastFocusClass` 读写不保序）。
- **关键判据**：click 之后紧接 type，type 脚本输出必须是 `refocus=ok`；focus 解析出的窗口身份要能唯一定位（HWND 而非 class）；并发两调用（`Promise.all`）按调用序串行。
- **授权口径**：用户本轮直接下达执行动作（「修！」），本批据此开工。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**目的与代价链**：#281 收口时登记的 3 条已知局限已写进 TOOLS.md §6.8——只读—打字链断裂（click 后 lastFocus 被清空）、同 class 多窗可能重附错窗、同轮并发调用下 lastFocus 读写不保序。用户裁「修！」⇒ 三条全部落地；不修的代价 = 演示件的焦点链在最常用路径（点完就打字）上实际不工作。

**本批条目（覆盖）**：① click 族不再清空 lastFocus，改从点击回执武装（`FgInfo()` 取 GetForegroundWindow + GetClassNameW）；② HWND 身份重附（`lastFocus = { hwnd, cls }`；`focus` 输出 `FOCUS-OK|<hwnd>|<class>`；脚本先 `IsWindow(hwnd)` 命中就按 HWND，失效再 class 兑底）；③ 模块级 promise 链 `serialize()` 串行 execute（不动 dispatch 批规则）。

**设计档落点**：`docs/core/design/TOOLS.md` §6.8（焦点链 ∥ 焦点诊断两 bullet 改成当前状态 + 新增 #282 三项修复 bullet，旧「已知局限」bullet 改写成已修描述）∥ 知识主题 `tool-desktop-control.md` 焦点链行 ∥ 需求 `FEATURES.md` §1 focus 句。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/tools/desktop-control.mjs | 越设计时线 500、未越收口线 800——不拆理由：四段 PowerShell 脚本共用 C# 骨架字符串与模块级 lastFocus 状态，拆檔会把同一组 helper（b64 ∥ encode ∥ hwndLiteral）撕开、徒增跳檔耦合。 |

**验收对照**：真机探针（focus → `· class=Notepad`；click → `CLICK-OK fg=3671046|Notepad`；type → `refocus=ok` + `· fg=0x380406`；`Promise.all([focus, type])` 串行命中；错参拒后下一次照常）；既有回归 10/10 绿；`doc_check gate` PASS。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `mouseScript` 的 `Write-Output ("CLICK-OK fg=" + [DC]::FgInfo())` 无 settle 延迟；对照 `focusScript` 的 `Thread.Sleep(250)` |
| 2 | 🟡 | New | `execute` 的 `if (action === "focus")` 分支只在成功路径写 `lastFocus`，`throw` 路径不改它 |
| 3 | 🔵 | New | `focusScript` 的 `Fallback` 里 `var classes = new System.Collections.Generic.HashSet<string>();` 从不被读 |
| 4 | 🔵 | New | `MOUSE_FOCUS_CHANGERS` 注释「旧 focus class 随即作废（台账 #281）」；`parameters.properties.window.description`「the resolved class is reused by subsequent keyboard actions」 |
| 5 | 🔵 | New | 批档 §2 机读清单的 desktop-control.mjs 处置格写 `—`（CODE-TIER §2.1） |

VERDICT: pass
计数：🔴 0 · 🟡 2 · 🔵 3

## §4 用户批准（主 agent）

用户 2026-12-15 裁定：「修！」—— 修 #281 §6.8 登记的三项已知局限（click→type 焦点链 ∥ HWND 级重附 ∥ readonly 并发不保序）。本批据此开工。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施（thincoder-core/tools/desktop-control.mjs 单档）**：
- 状态：`lastFocusClass` 字符串 → `lastFocus = { hwnd, cls }` 对象（模块级）；新增 `hwndLiteral()` 纯数字串守卫。
- mouseScript：DC 类加 `GetForegroundWindow` ∥ `GetClassNameW` ∥ `FgInfo()`；click 族尾部改 `Write-Output ("CLICK-OK fg=" + [DC]::FgInfo())`（非点击族仍 `CLICK-OK`）。
- typeScript ∥ vkScript：新增 `IsWindow` 导入与 `$focusHwnd` 参数；重附先 `IsWindow(hwnd)` 命中就按 HWND，失效再 `FindByClass` class 兑底；加了 `$refocus = "denied"`（ SetForegroundWindow 后 GetForegroundWindow 不像机时）。
- focusScript：C# Focus / Fallback 返回值加 `|<hwnd>`；PS 输出改 `FOCUS-OK|<hwnd>|<class>`。
- execute：解析 `FOCUS-OK|<hwnd>|<class>` 与 click 族 `fg=<hwnd>|<class>`；`refocus=denied` 给 focusWarn；键盘回执常带 `· fg=0x…`；`focusClass` ∥ `focusHwnd` 两参随键盘动作传入。
- 串行队列：`desktopControlCore`（原对象）+ 导出面 `desktopControlTool = { ...desktopControlCore, execute: (args, ctx) => serialize(() => desktopControlCore.execute(args, ctx)) }`。
- 文档三层同轮：TOOLS.md §6.8（焦点链 ∥ 焦点诊断两条改当前状态 + 新 #282 bullet，旧已知局限 bullet 改正）∥ 知识主题焦点链行 ∥ FEATURES §1 focus 句。

**验证读数（全实跑）**：`node --check` OK ∥ 真机探针：`focus` 回执 `· class=Notepad`（`FOCUS-OK|3671046|Notepad`）∥ `click` 原始输出 `CLICK-OK fg=3671046|Notepad` → `type … refocus=ok` ∥ 键盘回执 `· fg=0x380406` ∥ `Promise.all([focus, type])` 串行命中（B 票带 fg）∥ 错参拒后下一次 hotkey 照常（队列不被拒掐死）∥ 探针打字已 Ctrl+Z 撤回（notepad 标题无 `*`）∥ 回归 10/10 绿 · exit 0 ∥ `doc_check gate` PASS。

**评审第 1 轮（pass · 5 条：🟡2 🔵3）处置**：
- #1 🟡 Fixed：mouseScript 点击族尾部加 `Start-Sleep -Milliseconds 150` 再取 `FgInfo()`（与 focusScript 的 250ms 同调）。
- #2 🟡 Fixed：`execute` 的 catch 里 `if (action === "focus") lastFocus = null`——半败不留 stale 目标。
- #3 🔵 Fixed：Fallback 删掉从不被读的 `classes` HashSet。
- #4 🔵 Fixed：四处陈旧注释/描述改口径（MOUSE_FOCUS_CHANGERS 注释 ∥ actionCommand 头注 ∥ vkScript 头注 ∥ window description「the resolved window」）。
- #5 🔵 Fixed：§2 机读清单补了越线处置（不拆理由）。
- 复跑：`node --check` OK ∥ 回归 10/10 绿 · exit 0 ∥ `doc_check gate` PASS ∥ 真机：click 原始输出 `CLICK-OK fg=394572|CASCADIA_HOSTING_WINDOW_CLASS`（150ms settle 后照取）∥ focus 失败后 type 照常（无警示）∥ focus 重试回到 `· class=Notepad`（首次 DENIED 是点击后 Windows 前台锁的瞬态，非回归）。

## §6 验证与收口（父代理）

**收口记录（2026-12-15）**：
- 范围：desktop-control 三项已知局限修复（click 族武装 lastFocus ∥ HWND 身份重附 ∥ 串行队列 serialize）+ 文档三层同轮（TOOLS §6.8 ∥ 知识主题 ∥ FEATURES §1）。
- 评审：advisor 第 1 轮 VERDICT pass（🟡2 🔵3）→ 五条全处置（见 §5）。
- 验证：真机探针（`FOCUS-OK|3671046|Notepad` → `focus · class=Notepad` ∥ `CLICK-OK fg=…` → `type … refocus=ok` ∥ 键盘回执 `· fg=0x380406` ∥ `Promise.all([focus, type])` 串行 ∥ 错参拒后调用照常）∥ 回归 10/10 绿 · exit 0 ∥ `doc_check gate` PASS。探针打字已 Ctrl+Z 撤回（notepad 标题无 `*`）。
- 批内单测：无（验证靠真机探针 ∥ 既有回归；无待删测试档）。
- 台账：#282 核销，记录冻结。
