# 2026-12-17 · sidebar-prompt-interaction
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「你再提示词里告诉他，多使用软件，别老是执行命令，用户喜欢看到互动，不是只要结果的。」。
> 台账 = #319「sidebar-prompt-interaction」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = c1f3c92d842f6fd43e1dc9cf4f92a617c88143ce
- **用户要求**：用户 2026-12-17「你再提示词里告诉他，多使用软件，别老是执行命令，用户喜欢看到互动，不是只要结果的。」
- **现状（已读）**：`AgentLoop.Session.cs` 的 `SystemMessage()` 默认系统提示（用户自定义 `_systemPrompt` 为空时用）无「多用软件界面」这一条；工具 `desktop_control` 的 action 含鼠标/键盘与 UIA 的 `tree`/`find`/`invoke`/`set_value`/`toggle`；`run_command` 是 PowerShell。
- **本批判据**：在默认系统提示里加一句：做本机上的活优先用 `desktop_control`（鼠标/键盘 + UIA + 截图回读）直接操作软件界面，别动不动就 `run_command`——用户喜欢在侧栏里看到与软件一步一步的互动过程，不是只要一个结果；命令行只在必须时才用。设计 §4 同步加「偏好互动（系统提示，#319）」。
- **库外 = 已查**：B 类：无外部面。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：系统提示里加一条偏好——多用软件界面做互动，少动不动就执行命令。

**本批条目**
- `Agent/AgentLoop.Session.cs`：`SystemMessage()` 默认提示加一段（放在「需要确认 / 视觉」之后、「工具返回错误…」之前）。
- 文档：设计 §4 加一条「偏好互动（系统提示，#319）」。

**验收对照**：build 0 error；selftest all passed；doc_check PASS；反射调 `SystemMessage()` 的默认文本包含该句（检查「desktop_control」「run_command」关键字）。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Agent/AgentLoop.Session.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | `AgentLoop.Session.cs` `SystemMessage()` 新句「做本机上的活时优先用软件界面本身」 × `ToolRunner.IsVisionGated`（含 `desktop_control`） |
| 2 | 🔵 | New | `AgentLoop.Session.cs` `SystemMessage()` 的 `var content = _systemPrompt;` |

计数：🔴 0 · 🟡 1（可选，不阻断）· 🔵 1
VERDICT: pass

### 轮次 2（评审子代理）

| # | Orig# | File | Severity | Status | Evidence |
|---|-------|------|----------|--------|----------|
| 1 | 1 | thincoder-sidebar/Agent/AgentLoop.Session.cs | 🟡 | Fixed | `SystemMessage()` 现含条件句「未启用视觉时 desktop_control 会被本地拒，走 run_command」；设计 §4「偏好互动（系统提示，#319）」同步为条件措辞 |
| 2 | 2 | thincoder-sidebar/Agent/AgentLoop.Session.cs | 🔵 | Unfixed | `var content = _systemPrompt;` 未改，自定义系统提示用户仍拿不到该偏好（🔵 可选，不阻断） |

计数：🔴 0 · 🟡 0 · 🔵 1（Unfixed，可选不阻断）

VERDICT: pass

## §4 用户批准（主 agent）

- 用户 2026-12-17「你再提示词里告诉他，多使用软件，别老是执行命令，用户喜欢看到互动，不是只要结果的。」；随后两次纠正：「你别瞎几把加限制」（不要写「未启用视觉时走 run_command」的条件句）、「我的意思是你不用，用户为什么要开门啊…直接把门拆了」（收回误改，视觉门保留）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（主 agent）**
- `Agent/AgentLoop.Session.cs`：默认系统提示加一句「做本机上的活时多使用软件：能用 desktop_control（鼠标 / 键盘、UI Automation 的 tree / find / invoke / set_value / toggle、截图回读）直接操作窗口和控件就多用它，别老是执行命令（run_command）——用户喜欢看到你和软件一步一步的互动，不是只要一个最后的结果。」
- `docs/sidebar/design/PROJECT.md` §4 加「偏好互动（系统提示，#319）」条。
- **过程记录（同批修正，已回退）**：①首稿在提示词里加了「已启用视觉时…未启用视觉时 desktop_control 会被本地拒，走 run_command」条件句 → 用户「你别瞎几把加限制」→ 改成无条件；②我把「用户没启用你也要用！用了就启用了！」误读为拆掉视觉门（改了 AgentLoop / ToolRunner / ScannerTool / CameraTool / 需求 / 设计，自动 `SetVision(true)`）→ 用户纠正「直接把门拆了」→ 全部还原到 #318 时的视觉门原样（`git diff` 确认仅剩提示词句 + 设计一条）。

## §6 验证与收口（父代理）

**验证与收口**
- `dotnet build`：0 warning / 0 error；`--selftest` all passed；`doc_check(mode=gate)` PASS。
- `git diff`（相对 `d96bb370`）：`thincoder-sidebar/Agent/AgentLoop.Session.cs` +1 行（提示词句）、`docs/sidebar/design/PROJECT.md` +1 行（偏好互动条）；无其它改动（视觉门/附件门与 #318 时一字不差）。
- 反射：默认 `SystemMessage`（520 字符）含「多使用软件」「别老是执行命令」「图像类工具需要用户已启用视觉」，不含「自动启用视觉」。
