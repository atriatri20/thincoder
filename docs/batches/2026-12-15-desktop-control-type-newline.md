# 2026-12-15 · desktop-control type 换行修复
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户 2026-12-15 裁定「修吧」—— #282 收口实测发现的局限：type 文本里的 \n 走 KEYEVENTF_UNICODE 只当字符发、记事本不换行（全挤在一行，行 1 列 204）。。
> 台账 = #283「desktop-control type 换行修复」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = ea00cc03961c4bc839b4eb3eeb2feafed5028475
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

- **用户报告/裁定（2026-12-15）**：#282 收口后用户重启并让再写小作文——实测发现 `type` 的 `\n` 不变换行（203 字全挤一行、行 1 列 204），用户当场裁「修吧」。
- **关键判据**：`type` 文本里的 `\n` ∥ `\r\n` 必须真的换行（目标控件看到 Enter）；2000 字上限与既有字符通道语义不变。
- **授权**：用户本轮直接下达执行动作（修吧），本批据此开工。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**目的与代价链**：#282 收口实测：`\n` 走 KEYEVENTF_UNICODE 只是码点 0x0A，记事本不把它当换行（全挤一行，行 1 列 204）——#282 登记为已知局限。用户裁「修吧」⇒ 把换行改成发 VK_RETURN。不修的代价 = `type` 写多行文本全部揉成一行。

**本批条目（覆盖）**：① `TypeString` 把 `\n` ∥ `\r\n`（折一）改成发 VK_RETURN（0x0D，scan 0x1C）按下+松开；② **分段发**（字符蓄满一批先 SendInput，再单独发 Enter 按下+松开）——实测混编在同一数组里顺序会乱；③ 发送数校验改在 C# 内（`sent != expected` 即抛），PS 侧 `$n = $text.Length * 2` 删、`sent=` 改单值。

**设计档落点**：`docs/core/design/TOOLS.md` §6.8 新增 #283 段 ∥ 知识主题 `tool-desktop-control.md` 的 text 行 ∥ 需求 `FEATURES.md` §1 桌面控制行。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/tools/desktop-control.mjs | 越设计时线 500、未越收口线 800——不拆理由：四段 PowerShell 脚本共用 C# 骨架字符串与模块级 lastFocus 状态，拆檔会把同一组 helper（b64 ∥ encode ∥ hwndLiteral）撕开、徒增跳檔耦合。 |

**验收对照**：真机——`type` 含多行文本后剪贴板回读逐字节核对（`<CR><LF>` 位置正确）∥ 回归 10/10 绿 ∥ `doc_check gate` PASS。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | docs/core/design/TOOLS.md §6.8 #281「返回值不等于 `text.Length * 2` 即抛」vs 同节 #283「发送数校验改在 C# 内（`sent != expected` 即抛；PS 侧 `$n = $text.Length * 2` 去掉，`sent=` 字段改单值）」 |
| 2 | 🔵 | New | thincoder-core/tools/desktop-control.mjs `TypeString` 的 `sent += SendInput(2, new INPUT[]{ d, u }, Size)` vs `SendKey` 的 `Thread.Sleep(40)` |
| 3 | 🔵 | New | thincoder-core/tools/desktop-control.mjs `TYPE-OK foreground=0x{0:X} sent={1}` vs `KEY-OK foreground=0x{0:X} sent=1/1` |
| 4 | 🔵 | New | docs/core/design/TOOLS.md §6.8 #283「剪贴板回读为 `第一行<CR><LF>第二行<CR><LF><CR><LF>空行之后——换行真的换行了。<CR><LF>引号："你好，世界"`」 |

🔴 1 · 🟡 0 · 🔵 3 — #1 必修（改文档，不回滚实现）；#2 #3 #4 可选。
VERDICT: changes-required

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | docs/core/design/TOOLS.md §6.8 #281「发送数校验在 C# 内（#283 起：`sent != expected` 即抛；#281 时为“返回值不等于 `text.Length * 2` 即抛”）」——旧式已标注为 #281 历史值，与 #283 段及 `TypeString` 的 `if (sent != (uint)expected) throw` 一致 |
| 2 | 🔵 | Fixed | thincoder-core/tools/desktop-control.mjs `typeScript`「Enter 的 down+up 同批发（不插 `SendKey` 那样的 Thread.Sleep(40)）：那 40ms 是为单键设计，探针证实同批 down+up 已能落新行；多换行文本每行都睡 40ms 会被 10s 超时掉。」 |
| 3 | 🔵 | Fixed | thincoder-core/tools/desktop-control.mjs `keyScript`「KEY-OK foreground=0x{0:X} sent=1 fgAfter=0x{1:X} refocus={2}」同形于 CHORD-OK：三处 `sent=` 均为单值，`.mjs`/文档内 `sent=1/1` 零命中 |
| 4 | 🔵 | Unfixed | docs/core/design/TOOLS.md §6.8 #283「实测（真机）：`第一行\n第二行\n\n空行之后——…\n引号："你好，世界"` 剪贴板回读为 `第一行<CR><LF>第二行<CR><LF><CR><LF>空行之后——换行真的换行了。<CR><LF>引号："你好，世界"`。」—— 本轮无处置亦无理由；🔵 非阻断 |

🔴 0 · 🟡 0 · 🔵 1 — #1 已修（文档改到 `sent != expected`，与实现一致）；#2 #3 已修；#4 仍在（🔵 可选）。本轮无新 🔴。
VERDICT: pass

## §4 用户批准（主 agent）

- 用户裁定（2026-12-15）：「修吧」——直接开批实施。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（2026-12-15）**：
- `thincoder-core/tools/desktop-control.mjs`：`TypeString` 改为循环处理 `\r\n` 折一 + 换行发 VK_RETURN 按下/松开；**分段发**（字符蓄满一批 SendInput，再单独发 Enter）——实测混编在同一数组时顺序会乱（第一次实测 `第二行\n\n空行之后…` 变成「空」后落一个换行）；校验移入 C#（`sent != expected` 即抛）；PS 侧 `sent=` 改单值；头部注释、schema `text` 描述同步。
- 文档：TOOLS §6.8 #283 段 ∥ 知识主题 text 行 ∥ FEATURES §1 行。
- 验证读数：真机探针（新模块直导入）——`focus` → `· class=Notepad`；`type` 多行文本 → 剪贴板回读 `第一行<CR><LF>第二行<CR><LF><CR><LF>空行之后——换行真的换行了。<CR><LF>引号："你好，世界"`（逐字节对）；回归 10/10 绿 · exit 0；`doc_check gate` PASS；`node --check` OK。
- 过程插曲：第一次 `type` 没生效是因为**运行中的 CLI 进程仍用旧模块**（工具表进程启动时装配，改盘后未重启）——用新模块直导入探针才验到真行为。

- **评审第 1 轮（changes-required · 🔴1 🔵3）处置**：#1 🔴 Fixed —— TOOLS §6.8 #281 段的旧口径「返回值不等于 `text.Length * 2` 即抛」改为「#283 起 `sent != expected` 即抛」并保留历史注记；#2 🔵 Fixed —— 补代码注释说明 Enter down+up 同批发不插 `SendKey` 的 40ms sleep 之理由（探针证实同批可行；多换行 ×40ms 会撞 10s 超时）；#3 🔵 Fixed —— `KEY-OK` ∥ `CHORD-OK` 的 `sent=1/1` 统一为 `sent=1`（与 `TYPE-OK sent={n}` 同形）；#4 🔵 Accepted —— 设计档里的一次性实测读数属既有惯例，留档不改。复跑：`node --check` OK ∥ 回归 10/10 绿 · exit 0 ∥ `doc_check gate` PASS。

## §6 验证与收口（父代理）

**收口记录（2026-12-15）**：`type` 文本里的 `\n` ∥ `\r\n` 改为发 VK_RETURN（分段发——字符蓄满一批先 SendInput，再单独发 Enter 按下+松开；混编在同一数组顺序会乱已实测）。评审两轮：第 1 轮 changes-required（🔴1 🔵3）→ 全处置；第 2 轮 pass（🔵1 一次性读数留档不改）。真机验证：新模块直导入——`type` 多行文本剪贴板回读逐字节正确（`<CR><LF>` 位置对）、`focus` 回执 `· class=Notepad`；回归 10/10 绿 · exit 0；`doc_check gate` PASS；`node --check` OK。文档三层同轮：TOOLS §6.8 #283 段 ∥ 知识主题 text 行 ∥ FEATURES §1。无批内单测（验证靠真机探针 ∥ 既有回归）。台账 #283 核销，记录冻结。
