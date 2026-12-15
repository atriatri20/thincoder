# 2026-12-15 · desktop-control type 连续换行竞态
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户 2026-12-15 裁定「我又重启了，你再试试」——重启后实测 #283 换行修复仍不可靠：输入含两处 `\n\n`，clipboard 回读 `换行\r\n现在…\r\n上\r\n一回…`（一处少一个换行、错落到「上」字后）。
> 台账 = #284「desktop-control type 连续换行竞态」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = bc1fe9fd3050fc2c23569f942c98120526b8aa61
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

- **用户报告（2026-12-15 · 重启后实测）**：`type` 输入含两处 `\n\n` 的作文，clipboard 回读 `换行\r\n现在…\r\n上\r\n一回…` —— 一处少一个换行、错落到「上」字后。
- **关键判据**：多段文本 `\n\n` 必须稳定成空行；无竞态（不是偶尔对）。
- **裁定**：用户「我再重启了，你再试试」后实测发现 → 继续修（本轮直接执行）。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**目的**：`type` 多行文本稳定换成行（#283 修复仍不可靠：连续换行竞态）。

**条目**：
- TypeString 每发一个 Enter 后 `Thread.Sleep(10)` settle（无等待 4 轮 2 错；C5/C10/B10 各 4/4 过）。
- exec 超时预算随换行数伸缩：`10_000 + nlCount * 15`（上限 2000 字符纯换行文本按固定 10s 预算被掉）。
- 文档三层同轮：TOOLS §6.8 新段 ∥ 知识主题 text 行 ∥ FEATURES §1。

**设计落点**：`docs/core/design/TOOLS.md` §6.8 #284 段。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/tools/desktop-control.mjs | 越设计时线 500、未越收口线 800——不拆理由：四段 PowerShell 脚本共用 C# 骨架字符串与模块级 lastFocus 状态，拆檔会把同一组 helper 撕开、徒增跨档耦合。 |

**验收对照**：真机直导入新模块 → 多行文本剪贴板回读逐字节对（`第一行\r\n\r\n第二行\r\n\r\n第三行\r\n\r\n第四行\r\n`）；回归 10/10 绿；`doc_check gate` PASS。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | TOOLS.md §6.8「#284 连续换行竞态」的「`10_000 + nlCount * 15`」 vs tool-desktop-control.md 注意节「10 秒超时」 |
| 2 | 🟡 | New | desktop-control.mjs `TypeString` 的 `System.Threading.Thread.Sleep(10)` |
| 3 | 🔵 | New | desktop-control.mjs `execute` 的 `const timeoutMs = 10_000 + nlCount * 15` |
| 4 | 🔵 | New | desktop-control.mjs `execute` 的 `execFileSync(argv.file, argv.args, { stdio: "pipe", timeout: timeoutMs, maxBuffer: 1024 * 1024 })` |
| 5 | 🔵 | New | tool-desktop-control.md 的 text 行「每个换行带 10ms settle」 |

VERDICT: changes-required
计数：🔴1 · 🟡1 · 🔵3

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | tool-desktop-control.md 注意节「10 秒超时（`type` 的文本含换行时预算随换行数放宽：每换行 +15ms）」与 TOOLS.md §6.8「`10_000 + nlCount * 15`」同值，不再一固定一伸缩 |
| 2 | 🟡 | Fixed | §5 评审第 1 轮处置「真机实际路径 20 轮（`hotkey Ctrl+a` → `type "甲\n\n乙\n\n丙\n\n丁"` → Ctrl+a → Ctrl+c → 剪贴板回读）**20/20 对**」（读数住批档，design 档不搬） |
| 3 | 🔵 | Fixed | desktop-control.mjs 的 `const NEWLINE_SETTLE_MS = 10`；`Sleep(${NEWLINE_SETTLE_MS})` 与 `nlCount * (NEWLINE_SETTLE_MS + 5)` 同源 |
| 4 | 🔵 | Fixed | §4「代价（评审 #4 补记）：每个换行阻塞 10ms，`type` 期进程不可中断（sync `execFileSync`）」 |
| 5 | 🔵 | Fixed | tool-desktop-control.md 的 text 行已无 settle 数字：「换行按 Enter 键发，\n ∥ \r\n 折一个」 |

VERDICT: pass
计数：🔴0 · 🟡0 · 🔵0 未解；5/5 旧条目 Fixed，无新增发现

### 轮次 3（主 agent）

| # | 轮次 | Severity | Status | Evidence |
|---|------|----------|--------|----------|
| 1 | 1 | 🔴 | Fixed | 知识主题 L27 超时口径改「10 秒超时（type 含换行时预算随换行数放宽：每换行 +15ms）」 |
| 2 | 1 | 🟡 | Fixed | §5 真机实际路径 20 轮 20/20 对 |
| 3 | 1 | 🟡 | Fixed | `NEWLINE_SETTLE_MS = 10` 常量单源（Sleep 与 timeoutMs 同源） |
| 4 | 1 | 🔵 | Fixed | §4 补记阻塞代价 |
| 5 | 1 | 🔵 | Fixed | 知识主题 L17 删 10ms settle 实现细节 |
| — | 2 | — | pass | 核验 5/5 Fixed、零新发现 |

VERDICT: pass
计数：🔴0 · 🟡0 · 🔵0 未解（5/5 旧条目 Fixed，第 2 轮无新发现）

## §4 用户批准（主 agent）

- **用户裁定（2026-12-15）**：「我又重启了，你再试试」→ 实测发现竞态后直接执行（继续修）。
- **代价**：每换行 +10ms（上限 2000 字符纯换行 ≈ +20s；exec 超时预算随换行数伸缩）。

- **代价（评审 #4 补记）**：每个换行阻塞 10ms，`type` 期进程不可中断（sync `execFileSync`）；上限 2000 字符纯换行文本 ≈ 阻塞 20s（超时预算 10s + 2000×15ms = 40s）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



- **代码**：`TypeString` Enter 后加 `System.Threading.Thread.Sleep(10)`；execute 的 `execFileSync` timeout 改为 `10_000 + nlCount * 15`（nlCount = `type` 的文本里 `\r\n|\r|\n` 计数）。
- **探针读数**（真机，4 轮对照）：无等待（A）2/4 错位；C5/C10/B10 各 4/4 对 → 选 C10。
- **真机验证**（新模块直导入）：`hotkey Ctrl+a` → `type "第一行\n\n第二行\n\n第三行\n\n第四行"` → `hotkey Ctrl+a` → `hotkey Ctrl+c` → 剪贴板回读 `第一行\r\n\r\n第二行\r\n\r\n第三行\r\n\r\n第四行\r\n` match=true。
- **验证**：`node --check` OK ∥ 回归 10/10 绿 · exit 0 ∥ `doc_check gate` PASS。

**评审第 1 轮（changes-required · 🔴1 🟡2 🔵2）处置**：
- 🔴 #1 Fixed：知识主题 L27「10 秒超时」→「10 秒超时（`type` 的文本含换行时预算随换行数放宽：每换行 +15ms）」。
- 🟡 #2 Fixed：真机实际路径 20 轮（`hotkey Ctrl+a` → `type "甲\n\n乙\n\n丙\n\n丁"` → Ctrl+a → Ctrl+c → 剪贴板回读）**20/20 对**（前证 4 轮 → 20 轮）。
- 🟡 #3 Fixed：新增 `NEWLINE_SETTLE_MS = 10` 常量——`TypeString` 的 `Sleep(${NEWLINE_SETTLE_MS})` 与 `timeoutMs = 10_000 + nlCount * (NEWLINE_SETTLE_MS + 5)` 单源。
- 🔵 #4 Fixed：§4 补记代价（每换行阻塞 10ms、sync exec、上限 2000 字符纯换行 ≈ 20s）。
- 🔵 #5 Fixed：知识主题 L17 删「每个换行带 10ms settle」（实现细节）。
- 复跑：`node --check` OK ∥ 回归 10/10 绿 · exit 0 ∥ `doc_check gate` PASS。

## §6 验证与收口（父代理）

**收口记录（2026-12-15）**：
- 范围：desktop-control `type` 连续换行竞态修复（`TypeString` 每 Enter 后 `Thread.Sleep(NEWLINE_SETTLE_MS)` settle；exec 超时预算随换行数伸缩）+ 三层文档同轮。
- 评审：advisor 两轮——第 1 轮 changes-required（🔴1 🟡2 🔵2）→ 5 条全处置 → 第 2 轮 pass（零新发现）。
- 验证：探针 4 轮对照（无等待 2/4 错；C5/C10/B10 各 4/4 对）→ 选 C10；真机实际路径 20/20 全过；回归 10/10 绿 · exit 0；`doc_check gate` PASS；`node --check` OK。
- 批内单测：无（验证靠探针与既有回归）。
- 台账：#284 核销，记录冻结。
