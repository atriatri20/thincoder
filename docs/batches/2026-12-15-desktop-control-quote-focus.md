# 2026-12-15 · desktop-control 引号与焦点修复
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 来源 = 用户 2026-12-15 在记事本写小作文受阻后追问「使用中发现哪些问题？应该怎么改善？」并裁定修 P0×2 + P1×1。
> 台账 = #281「desktop-control 引号与焦点修复」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 55b69533a6ff96f65a89f503b129760472b54339
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

- **用户报告（2026-12-15）**：记事本写小作文三连击——① `focus` 标题带未保存标记 `*`（`*HELLO - Notepad`）→ `FindWindowW` 精确匹配 NOTFOUND；② `type` 文本含中文引号 → PowerShell 解析 ParserError；③ 370 字长文本跨进程焦点漂移打给后台 TUI（回读图证实记事本未变）。
- **用户裁定**：追问「使用中发现哪些问题？应该怎么改善？」后裁定修 P0×2 + P1×1（引号绊倒 ∥ focus 失配 fallback ∥ 焦点链与焦点诊断）；P2 三项（高 DPI ∥ Linux/macOS ∥ 撤销）登记不修。
- **关键判据**：含引号文本能真机打出；带 `*` 的记事本标题能被 `focus` 命中；打字回执能判「字打给了谁」（`foreground` ∥ `fgAfter`），`focus` 解析出的 class 被后续键盘动作在同进程内重附。
- **授权口径**：用户直接下达执行动作（修）；安全面沿用 #278「安全后研」裁定不动。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**目的与代价链**：desktop_control 在真实窗口上撞三连击——含引号文本打不出去（ParserError）∥ 带未保存标记的窗口提不到前台（NOTFOUND）∥ 跨进程焦点漂移把字打给别的窗口却报成功。不修则「用记事本写小作文」这类真实场景直接不可用。修法全落在 `thincoder-core/tools/desktop-control.mjs` 单档内，不动注册 ∥ 不动门面 ∥ 不动其他工具。

**本批条目**：
- P0#1 引号绊倒：`text` ∥ `window` ∥ `focusClass` 三处改 base64（UTF-16LE）通道（文本永不参与 PS 解析）；INPUT 数组构建与 SendInput 移进 C# 静态方法 `TypeString`（PS 侧 `New-Object List[INPUT]` → `ToArray()` 封送为 0 事件，对照探针定性）；`Marshal.SizeOf` 走 C# 静态字段。
- P0#2 focus 失配：`FindWindowW` 精确匹配失配 → `EnumWindows` 标题子串 + class 级唯一匹配降级（命中多个 class ⇒ AMBIGUOUS 拒）。
- P1 焦点链与诊断：`lastFocusClass` 记 `focus` 解析出的 class，后续 `type`/`key`/`hotkey` 同进程内 `FindWindowW(class)` → `SetForegroundWindow` 重附（`refocus=ok|miss`）；鼠标点击族清空；发键前后 `foreground`/`fgAfter` 不一致附 `⚠ focus drift`。

**设计档落点**：`docs/core/design/TOOLS.md` §6.8（#281 段）∥ 知识主题 `thincoder-core/prompts/knowledge/tool-desktop-control.md` ∥ 需求 `docs/cli/requirements/FEATURES.md` §1。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/tools/desktop-control.mjs | 越设计时线（内容行 599）：本批不拆——四段脚本各自是独立字面串（mouseScript ∥ typeScript ∥ keyScript ∥ focusScript），按概念拆出的子档要共享同一套 C# 骨架字符串，反而制造跨档同源漂移；仍 ≤ 收口线，收安全面或补平台支时再按「鼠标 ∥ 键盘」两档拆 |
| thincoder-core/prompts/knowledge/tool-desktop-control.md | — |

**验收对照**：真机——含引号文本打字成功 ∥ focus 带 `*` 标题命中 ∥ `foreground` 诊断可用 ∥ 校验面显式拒 ∥ 既有回归 10/10 绿 ∥ `doc_check gate` PASS。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | `desktop-control.mjs` `focusScript` 末行 `Write-Output "FOCUS-OK|" + $class`（对照 `win-sign.mjs` 的 `Write-Output ('SIGNED ' + $r.SignerCertificate.Thumbprint)`） |
| 2 | 🟡 | New | `desktop-control.mjs` `execute` 的 `if (lastForeground && KEYBOARD_ACTIONS.has(action))` 与 `if (focusWarn)` 早返回（排在 `if (args?.verify !== true) return text` 之前） |
| 3 | 🟡 | New | `desktop-control.mjs` `MOUSE_FOCUS_CHANGERS`；`works[]` 一样无——drift 判据 `fg !== fgAfter`（同一调用内） |
| 4 | 🟡 | New | `desktop-control.mjs` `focusScript` 的 `FindWindowW($focusClass, $null)`；`Fallback` 的 `if (hits.Count > 1 && classes.Count > 1)` |
| 5 | 🟡 | New | `desktop-control.mjs` `Focus` / `Fallback` 的 `if (fg.ToInt64() != 0 && fgPid == selfPid)` |
| 6 | 🟡 | New | `desktop-control.mjs` `parameters.properties.action.description` 的 `"focus" (bring window by exact title to foreground)` |
| 7 | 🟡 | New | `docs/cli/requirements/FEATURES.md` §1 中「apply_patch 在 hunk 阶段全预检」起头的那一段（doc_check report：629 字 > 300，REFUSED） |
| 8 | 🟡 | New | `docs/core/design/TOOLS.md` §6.8「#279 键盘面」段 |
| 9 | 🟡 | New | `desktop-control.mjs` `desktopControlTool` 的 `readonly: true`；`thincoder-core/agent/dispatch.mjs` 相位二 `batch.push(item)` 与 `Promise.all` |
| 10 | 🔵 | New | `tool-desktop-control.md`「焦点链与诊断」条的「在同一次 PowerShell 进程内重附」 |
| 11 | 🔵 | New | `tool-desktop-control.md`「window（focus 专用）」条 |

VERDICT: changes-required
计数：11 条（🔴 0 · 🟡 9 · 🔵 2），标为必修的 🟡 = 3（#1 #2 #7）

### 轮次 2（主 agent）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | `focusScript` 末行 `Write-Output ("FOCUS-OK|" + $class)`；真机回执 `· class=Notepad` |
| 2 | 🟡 | Fixed | `text +=` 两条警示后继续 `if (args?.verify !== true) return text` 之后 |
| 3 | 🟡 | Accepted | §6.8 「已知局限」①；`MOUSE_FOCUS_CHANGERS` 清空 `lastFocusClass` |
| 4 | 🟡 | Partially fixed | `if (hits.Count > 1) return "AMBIGUOUS";`；HWND 级重附进「已知局限」② |
| 5 | 🟡 | Fixed | `Focus` / `Fallback` 的 attach 块改挂 `fgTid` |
| 6 | 🟡 | Fixed | `parameters.properties.action.description` focus 句 |
| 7 | 🟡 | Fixed | FEATURES §1 拆 6 项；`doc_check gate` PASS |
| 8 | 🟡 | Fixed | TOOLS §6.8 #279 段三处改指 #281 |
| 9 | 🟡 | Accepted | §6.8 「已知局限」③（`readonly: true` ⇒ dispatch 并发批） |
| 10 | 🔵 | Fixed | 知识主题「发键的那一次 PowerShell 调用内重附（不跨调用）」 |
| 11 | 🔵 | Fixed | 知识主题 window 条只留动作语义 |

计数：11 条（🔴 0 · 🟡 9 · 🔵 2），全部处置；必修 3 条全 Fixed。

VERDICT: changes-required

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | `focusScript` 末行 `Write-Output` 已加括号 |
| 2 | 🟡 | Fixed | `execute`：`if (args?.verify !== true) return text` 排在两条警示之后 |
| 3 | 🟡 | Accepted | TOOLS.md §6.8「已知局限（#281 评审 #3 ∥ #4 ∥ #9，登记不改）」① |
| 4 | 🟡 | Accepted | `Fallback`：`if (hits.Count > 1) return "AMBIGUOUS";` 已修；重附按 class 定位登记为已知局限 ② |
| 5 | 🟡 | Fixed | `Focus` / `Fallback`：`AttachThreadInput(selfTid, fgTid, true);`（fgTid 取 `GetWindowThreadProcessId(fg, out fgPid)`） |
| 6 | 🟡 | Fixed | schema `action` 描述：`"focus" (bring a window to foreground by title; exact match first, then a unique-class + substring fallback).` |
| 7 | 🟡 | Fixed | FEATURES.md §1 该段拆为列表项；doc_check(report) 对 FEATURES.md 零命中 |
| 8 | 🟡 | Fixed | TOOLS.md §6.8 #279 段：`#281 起失配降级到子串 + class 级唯一匹配，attach-thread 门改为挂前台窗口线程——见下` |
| 9 | 🟡 | Accepted | TOOLS.md §6.8 已知局限 ③：`使 dispatch 把同轮多个 desktop_control 并发批跑` |
| 10 | 🔵 | Fixed | tool-desktop-control.md「焦点链与诊断」：`在**发键的那一次 PowerShell 调用内**重附（每次动作起新进程，重附不跨调用` |
| 11 | 🔵 | Fixed | tool-desktop-control.md「window（focus 专用）」只留动作语义（匹配次序归参数面） |
| 12 | 🟡 | New | `Fallback`：`if (hits.Count > 1) return "AMBIGUOUS";` 与 schema `exact match first, then a unique-class + substring fallback`、TOOLS.md §6.8「命中多个 class 即 AMBIGUOUS 拒」相反 |

VERDICT: pass
计数：12 条（🔴 0 · 🟡 10 · 🔵 2）；Fixed 8 · Accepted 3 · New 1；残留必修 🟡 = 0。

### 轮次 3（主 agent）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | `Write-Output ("FOCUS-OK|" + $class)`；回执 `· class=Notepad` |
| 2 | 🟡 | Fixed | 警示 `text +=` 后继续 verify 分支 |
| 3 | 🟡 | Accepted | §6.8 「已知局限」① |
| 4 | 🟡 | Partially fixed | `if (hits.Count > 1) return "AMBIGUOUS";` |
| 5 | 🟡 | Fixed | attach 块改挂 `fgTid` |
| 6 | 🟡 | Fixed | schema action 描述与 window 同口径 |
| 7 | 🟡 | Fixed | FEATURES §1 拆 6 项；doc_check PASS |
| 8 | 🟡 | Fixed | TOOLS #279 段三处改指 #281 |
| 9 | 🟡 | Accepted | §6.8 「已知局限」③ |
| 10 | 🔵 | Fixed | 知识主题「发键的那一次 PowerShell 调用内重附（不跨调用）」 |
| 11 | 🔵 | Fixed | 知识主题 window 条只留动作语义 |
| 12 | 🟡 | Fixed | `unique-class` 旧口径四档清干（schema 两行 ∥ FEATURES ∥ TOOLS #279）——改成「子串匹配、多处命中 AMBIGUOUS 拒」 |

计数：第 2 轮 12 条（Fixed 8 · Accepted 3 · New 1）；新发现 #12 已处置，复跑 `doc_check gate` PASS ∥ 回归 10/10 绿。

VERDICT: pass

## §4 用户批准（主 agent）

- **用户分派（2026-12-15）**：用户报告记事本写小作文受阻后追问「使用中发现哪些问题？应该怎么改善？」，并下达动作与范围：修 P0×2 + P1×1。
- **授权范围**：仅 `desktop-control.mjs` 单档内的缺陷修复 + 同轮文档（设计 §6.8 ∥ 知识主题 ∥ 需求 FEATURES）；不扩动作面 ∥ 不接审批闸（#278「安全后研」原话「先有这个，再研究怎么做安全了，别一开始就为了安全，损失功能」继续适用）。
- **P2 三项登记不修**：高 DPI 机 ∥ Linux/macOS 支 ∥ 撤销能力。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**代码（`thincoder-core/tools/desktop-control.mjs` 单档）**：
- `b64` + base64 通道：`text` ∥ `window` ∥ `focusClass` 全走 UTF-16LE base64 进 PS 脚本（原 `csString` 的 `\"` 转义在 PS 双引号串里不是转义——含引号文本必 ParserError）。
- `typeScript`：C# 静态 `TypeString(string)` 内构建 INPUT 数组并调 SendInput（`r != text.Length*2` 即抛）；`static int Size = Marshal.SizeOf(typeof(INPUT))`（`[DK]::SizeOf` 参数位被 PS 绑错重载）；`$refocus` 重附；`foreground=` ∥ `fgAfter=` 回执字段。
- `vkScript`：同形 `$focusClass` 重附 + `$refocus`；`key` ∥ `hotkey` 共用。
- `focusScript`：`Focus(title)` 精确匹配 → 失配走 `Fallback(title)`（EnumWindows 标题子串 + 可见窗口；多 class ⇒ AMBIGUOUS）；返回 `FOCUSED|<class>`，PS 末行 `FOCUS-OK|<class>`。
- `execute`：`lastFocusClass` 模块级焦点链（focus 记 class，鼠标族 click/double/right/middle/down/up 清空）；`foreground`/`fgAfter` 命中 → `lastForeground` → 回执附 `⚠ focus drift`；`refocus=miss` → `focusWarn`。

**文档**：`docs/core/design/TOOLS.md` §6.8 加 #281 段五条 ∥ `prompts/knowledge/tool-desktop-control.md` 两处（window 参数行 ∥ 焦点链与诊断注意行）∥ `docs/cli/requirements/FEATURES.md` §1 补句。

**验证读数（实跑）**：
- 真机探针三项：focus 带 `*` 标题走 fallback 成功 ∥ 含引号文本 type 成功（原 ParserError 场景，`typed 49 char(s)`）∥ key 单键回执 `KEY-OK`。
- 屏捕回读（记事本画面）：文本完整落定——含 `"你好"` ∥ `$HOME` ∥ `C:\tmp` 原样，无 ParserError。
- `node --check` OK；回归 `tool-description-tiers` + `tool-role-fitting` + `work-mode-parity` = 10/10 绿 · exit 0。

### 评审第 1 轮（changes-required · 11 条：🟡9 🔵2）处置

- **#1 🟡必修 Fixed**：`focusScript` 末行加括号 `Write-Output ("FOCUS-OK|" + $class)`——真机复验回执出现 `· class=Notepad`（精确与子串两形）。
- **#2 🟡必修 Fixed**：两条警示改 `text +=` 并进后继续走 verify 分支（不再早返回）。
- **#3 🟡 Accepted**：click 族清 `lastFocusClass`、drift 判据同调用内——登记进 §6.8「已知局限」。
- **#4 🟡 部分 Fixed**：`Fallback` 多处命中（`hits.Count > 1`）一律 AMBIGUOUS 拒；HWND 级重附登记为已知局限。
- **#5 🟡 Fixed**：attach-thread 门改挂前台窗口线程（`GetWindowThreadProcessId(fg)` 返回的 `fgTid`），去掉 `fgPid == selfPid` 错门。
- **#6 🟡 Fixed**：schema `action` 描述 focus 行改成与 `window` 行同口径（exact first, then unique-class + substring fallback）。
- **#7 🟡必修 Fixed**：FEATURES §1 那段拆为 6 个列表项（每项 < 300 字）；`doc_check gate` 复跑 PASS。
- **#8 🟡 Fixed**：TOOLS §6.8 #279 段三处旧口径改为指向 #281 当前状态。
- **#9 🟡 Accepted**：`readonly: true` 使 dispatch 并发批跑（`lastFocusClass` 不保序）——登记进 §6.8「已知局限」。
- **#10 🔵 Fixed**：知识主题改「在发键的那一次 PowerShell 调用内重附（不跨调用）」；FEATURES 改成「发键回执（type ∥ key ∥ hotkey）」。
- **#11 🔵 Fixed**：知识主题 window 条删复述、只留动作语义（匹配次序归 schema 参数行）。

**复验中新抓到并自纠的两个实现缺陷（评审未提，探针抓到的）**：
- `Fallback` 里匿名委托参数 `h` 与局部 `IntPtr h = hits[0]` 撞名 → C# **CS0136 编译错**、整个 `DF` 类编译失败（`focus` 返 null，脚本拿 $null 继续跑还打出 `FOCUS-OK|`）——局部改名 `tgt`。
- `[DK]::FindWindowW($focusClass, $null)`：PowerShell 把 `$null` 绑成 string 参数的 `""`（非 null）⇒ `refocus=miss`——C# 加 `FindByClass(cls) { return FindWindowW(cls, null); }`，`type`/`vk` 两处改调它。
- 顺带：`encode()` 前置 `$ErrorActionPreference = 'Stop'`，让这类非终止错误变非零退出，不再伪装成功。

**修后复验读数（全实跑）**：focus 精确 → `· class=Notepad` ∥ focus 子串 → `· class=Notepad` ∥ type+f`focusClass` → `TYPE-OK … refocus=ok` ∥ move → `CLICK-OK` ∥ key → `KEY-OK` ∥ hotkey Ctrl+Z（撤回探针打字）→ `CHORD-OK`；记事本回滚、文件未变（长 1079、mtime 19:55）∥ `node --check` OK ∥ 回归 10/10 绿 · exit 0 ∥ `doc_check gate` PASS。

### 评审第 2 轮（pass · 12 条：Fixed 8 · Accepted 3 · New 1）
- 核查确认前 11 条处置到位（#1 回执 class=Notepad ∥ #5 fgTid ∥ #2 verify 继续等）。
- **#12 🟡 Fixed**：fallback 歧义判据改严后，模型可见三处文案的旧口径（`unique-class`）清干——schema 的 action ∥ window 两行、FEATURES §1、TOOLS §6.8 #279 段；另两处注释（档头 JSDoc ∥ focusScript 注）同轮改净。改成「子串匹配、多处命中 AMBIGUOUS 拒」。
- 修后复跑：`doc_check gate` PASS ∥ `node --check` OK ∥ 回归 10/10 绿 · exit 0。
- 注：本批代码行数从 599 → 约 608（越设计时线 500，未越收口线 800），§2 机读清单的不拆理由仍成立。

## §6 验证与收口（父代理）

**收口记录（2026-12-15）**：
- 范围：`thincoder-core/tools/desktop-control.mjs` 单档内的引号与焦点修复（base64 通道 ∥ C# TypeString ∥ focus fallback ∥ 焦点链 ∥ 焦点诊断）+ 文档三层同轮（TOOLS §6.8 ∥ 知识主题 ∥ FEATURES §1）。
- 评审：advisor 两轮——第 1 轮 changes-required（11 条：🟡9 🔵2，必修 3）→ 全部处置 → 第 2 轮 pass（Fixed 8 · Accepted 3 · New 1）。#12 已修。
- 验证：真机探针（focus 精确/子串 → `· class=Notepad` ∥ type+f`focusClass` → `refocus=ok` ∥ move/key/hotkey → 成功标记全绿）∥ 回归 10/10 绿 · exit 0 ∥ `doc_check gate` PASS。
- 登记不改（已入 §6.8 「已知局限」）：click 族清空 `lastFocusClass`（click→type 链）；重附按 class 定位可错窗；`readonly: true` 让 dispatch 并发批不保序。
- 批内单测：本批无（验证靠真机探针 ∥ 既有回归；无待删测试档）。
- 台账：#281 核销，记录冻结。
