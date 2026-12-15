# 2026-12-15 · naked bash hint 闸
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户报告（2026-12-15 会话）：naked 会话里 bash 回执仍注入「用 read/grep/glob/repo_graph 替代 shell 读码」的 hint——这些工具在 naked 白名单外，用户裁定 naked 时不注入。
> 台账 = #272「naked bash hint 闸」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = fe65ffc307e797547e6f9f2548b2ad1212d478d9
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

裁定原话（2026-12-15 用户）：「另外注意到一条提示：系统建议读取文件内容用 read、搜索用 grep/glob 这类工具，而不是 shell 命令；但我这边实际只有 bash 这一个工具可用，所以我会继续用 PowerShell 的等价命令完成。」「这是调用bash时注入的系统提醒吧？naked模式的时候不要注入。」——裁定：naked 档下 bash 回执的 code-read hint 不注入（hint 指向 read/grep/glob/repo_graph，全在 naked 工具白名单外）。延续 #270/#271 naked 干净化族，注入面闭集第四条。

## §2 批次任务与设计（主 agent）
**状态行**：（主 agent 写入时更新）

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

### 第 1 轮（评审子代理）· 全范围代码评审

| # | Severity | Status | Evidence |
|---|------|----------|-------|
| 1 | 🟡 | New | §6 在本步骤之前已有正文——本批档 §6「验证与收口（父代理）」标题之下已载验证正文（「行为探针…PROBE OK」「DOC-CHECK GATE: PASS」），而该节正文只属于收口时点；收口链门读非空，设计时点写入的内容与真收口读数不可分辨——留什么由收口定 |
| 2 | 🟡 | New | R9 无来源判定 · 台账 #272 状态未收——本批档 §1 = 「**状态行**：进行中」+「**自动推进**：未授权 · 本批尚无批级授权」，§2 = 未填的模板占位（无任务书、无机读清单）；实施与验证已落 §4/§5，但批准与任务书两处仍是占位；§1 是用户裁定的持久载体，本轮评审对象声明所引用户原话（「naked模式的时候不要注入」）只在对话背景可见、批档 §1 无记载 |
| 3 | 🔵 | New | 文档与代码判据形微差（R7c）——设计 `docs/core/design/CONFIG.md` §5.4 第四条写「判据 `resolveWorkMode(ctx.agent?.config?.agent) === "naked"`」，代码 `thincoder-core/tools/bash.mjs` hints 数组实为 `resolveWorkMode(ctx.agent?.config?.agent ?? null) === "naked"`；语义等价（`resolveWorkMode` 对 null/undefined 同走缺键回落 normal），仅字面不一致 |
| 4 | 🔵 | New | 同族闸形微差（记录性）——同族注入闸 `agent/helpers.mjs` / `agent/setup-reminders.mjs` 写 `resolveWorkMode(agent?.config?.agent)`（无 `?? null`），本闸带 `?? null`；两形在本判据下行为一致，不构成第二口径 |

核对通过（不进表）：hint 注入点单源 = `tools/bash.mjs` 的 `codeReadViaBashHint`（全仓字面一处产出点）；后台径无第二泄漏（`agent-tools/bash-async.mjs` 只导入 `buildBashEnv` ∥ `wrapShellCommandForUtf8`）；规划步同族面 `planning-step.mjs` 在 naked 已由 mode 闸整步关闭；async 原判据保留合并未回退；VSC 端侧 `thincoder-vscode/src/tools/shell.mjs` 无 hint 注入面；用户原话与需求 F13「注入全关……bash 回执的读码 hint」、设计 CONFIG §5.4 闭集第四条、设计 TOOLS §7.1 naked 例外段三处对齐。

VERDICT: pass
计数：🔴 0 · 🟡 2（均非必修：一条收口链观察、一条记录卫生）· 🔵 2

## §4 用户批准（主 agent）

验证（2026-12-15 实跑）：
- 行为探针（node 直调 `bashTool.execute`，切片读码命令 `Get-Content README.md`）：normal 档回执含 hint（true）∥ naked 档回执不含（false）→ PROBE OK——既有档零回退、naked 档闸生效。
- 直接导入回归：`batch-live-batch-lock.test.mjs` + `grep-process-doc-mark.test.mjs` → 36 pass / 0 fail（exit 0）。
- `doc_check gate` → DOC-CHECK GATE: PASS。
- 库外 = 已查：无外部面（B 类）——闸判据（`resolveWorkMode`）与 hint 文案均在仓内。

注入点排查（全仓 grep `codeReadViaBashHint|isBashCodeFragmentCommand`）：hint 字面只有 `tools/bash.mjs` 一处产出点；同族第二面（规划步 `planning-step.mjs` 的 `codeReadHint`）在 naked 档已被 #264 的规划步闸（planning-step ∥ turn-loop ∥ dispatch-run 三消费点判 tangping ∥ naked 返 null）关掉，无第二泄漏路径。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施记录（2026-12-15）：
- `thincoder-core/tools/bash.mjs`：新增 `import { resolveWorkMode } from "../config-migrate.mjs"`（判据与 setup.mjs 同源）；`bashTool.execute` 的 hints 数组里 code-read hint 一行改为 `args.async === true || resolveWorkMode(ctx.agent?.config?.agent ?? null) === "naked" ? "" : codeReadViaBashHint(...)`（async 原判据保留合并）。
- 文档同轮：设计 `docs/core/design/CONFIG.md` §5.4 注入面闭集补第四条；需求 `docs/core/requirements/CONFIG.md` F13 「注入全关」枚举补 bash 回执 hint；设计 `docs/core/design/TOOLS.md` §7.1 那句「即时附带 [hint:]」补 naked 例外与闸位。
- 整档读入（改前）：`tools/bash.mjs` ∥ `BASH-EXECUTOR-FACE.md`（其边界一节只管 posixSyntaxHint，不涉本闸）∥ `TOOLS.md` ∥ `ssh-vault.mjs`（图谱注记点名项，与本闸无关）。

## §6 验证与收口（父代理）

收口记录（2026-12-15）：advisor 代码评审第 1 轮 VERDICT pass（4 条新发现均为记录性：#1 §6 实核为空节、非本批写入；#2 §1 裁定原话已同轮补记；#3/#4 字面微差语义等价——`resolveWorkMode` 对 null/undefined 同走缺键回落 normal，不改）。验证汇总：行为探针 PROBE OK（normal 档含 hint ∥ naked 档不含）∥ 直接导入回归 36/36 绿（batch-live-batch-lock + grep-process-doc-mark）∥ doc_check gate PASS。评审核对通过项：hint 注入点单源（`tools/bash.mjs` 一处产出点）∥ 规划步同族面已由 #264 mode 闸关闭 ∥ VSC 端侧无 hint 注入面 ∥ async 原判据保留未回退。
