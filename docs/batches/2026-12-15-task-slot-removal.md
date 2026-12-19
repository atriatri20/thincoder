# 2026-12-15 · task 注入槽删除：任务表并入压缩摘要（一次性快照）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户 2026-12-15 会话指正（D:\repos 最新会话「task 清单又是压缩前旧快照」）：「如果要保留也应该一次性放在压缩摘要里啊！每轮拼不是扯淡吗！」→ 回「开工」。
> 台账 = #287「task 注入槽删除：任务表并入压缩摘要（一次性快照）」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：AUTO 模式已开 · 用户回「开工」授权本批实施
批起 sha = f60c8900c617f965255e11993e0a9107a9ad3481
- **已定决定**：删 A 段 `tasks` 注入格；任务表在压缩那一刻一次性并入压缩摘要正文（用户原话：「如果要保留也应该一次性放在压缩摘要里啊！每轮拼不是扯淡吗！」）。
- **证据**：`context.mjs` 的 `reinjectAfterCompaction` 是全仓唯一 `setInject(agent, "tasks", …)`；`task` 工具与 `clearCompletedTasks` 只改 `agent.tasks` 不刷格 ⇒ 旧快照每轮被 `turnBlockOf` 拼进末尾 user 消息（`context-push.mjs` `INJECT_SLOTS` 10 格）。
- **本批判据**：`INJECT_SLOTS` 无 `tasks`；压缩时 `agent.tasks` 非空 ⇒ compaction-summary = 摘要正文 + `- [status] title` 快照；空表 ⇒ 摘要正文逐字。
- **自动推进**：未授权 · 结束原因 = 该批收口 · 时间 = 2026-12-15
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：D:\repos 最新会话反复喊「task 清单又是压缩前旧快照」——`tasks` 格只在压缩那一刻写一次，之后 `task` 工具改 `agent.tasks` 不刷格，`turnBlockOf` 每轮把旧快照拼进末尾 user 消息。不做：模型每轮被过期清单带偏。用户 2026-12-15 裁定「如果要保留也应该一次性放在压缩摘要里啊！每轮拼不是扯淡吗！」→ 删格、压缩时一次性并入摘要正文。

**本批条目（覆盖）**
- `thincoder-core/context-push.mjs`：`INJECT_SLOTS` 去掉 `tasks`（10 格 → 9 格），计数注释 10/9 → 9/8。
- `thincoder-core/context.mjs`：删 `TASK_REINJECT_PREFIX` 与 `reinjectAfterCompaction` 的 tasks 写格；新增 `taskSnapshotBlock(agent)`；`applyCompression` 里 `summaryText = compactionSummary + taskSnapshotBlock(agent)`，写 `compaction-summary` 格与 `_compactCheckpoint.compactionSummary` 同值。
- 计数与注释对齐：`agent/setup.mjs`、`agent-tools/step.mjs`、`thincoder-vscode/src/agent/agent-state.mjs`、`scripts/prompt-behavior-eval.mjs`、`test/rtm/loop.md`、两处测试注释。
- 文档：`docs/core/design/CONTEXT-COMPACTION.md`（§1 格位表 · §6.1 文本契约 · §6.2 · §10）、`docs/core/requirements/CONTEXT-COMPACTION.md`（§4 · §10 两条原文）、`docs/core/design/STEP-FORK.md`（§2.3 · §2.5）。

**机制设计**：A 段格是「当前状态、写即覆盖、每轮重渲染」（`time` 每轮重算、`plan` 有 `syncPlanSlot`）；任务表由 `task` 工具随时改写 ⇒ 写进格即过期。压缩摘要本身就是那一刻的 handover notes，任务表快照并进去一次性交代；之后当前状态由 `task` 的 `list` 与规划步 `buildPlanningTaskHint`（读实时 `agent.tasks`）给出。

**关键决策 / 上抛项**：无上抛。不选「留槽 + 同步」/「留槽 + 渲染期现算」（用户否定每轮拼）；不靠规划步 hint 顶替（节拍稀疏：默认 4 工具轮，且 tangping ∥ naked ∥ planMode 不跑）。快照文本：`\n\nTask list at compaction (snapshot):\n- [status] title`；空表或缺 `tasks` 字段不追加。

**验收对照**
- `INJECT_SLOTS` 无 `tasks`；压缩后请求里任务表只出现一处（`compaction-summary` 那条，排在对话之前）。
- `agent.tasks` 非空 ⇒ `compaction-summary` = 摘要正文 + 任务表快照，格与 `_compactCheckpoint.compactionSummary` 同值；空表 ⇒ 摘要正文逐字。
- 测试：`docs/batches/2026-12-15-task-slot-removal.test.mjs`（4 例，收口时删除）；`test/integration/compaction-work-state-block.test.mjs` 2/2；context 三档 14/14；`test/integration/session-machine-line-restore.test.mjs` 3/3（两次重跑）。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-core/context.mjs | — |
| thincoder-core/context-push.mjs | — |
| thincoder-core/agent/setup.mjs | — |
| thincoder-core/agent-tools/step.mjs | — |
| thincoder-vscode/src/agent/agent-state.mjs | — |
| scripts/prompt-behavior-eval.mjs | — |
| test/integration/compaction-work-state-block.test.mjs | — |
| test/integration/session-machine-line-restore.test.mjs | — |
| docs/batches/2026-12-15-task-slot-removal.test.mjs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | design §6.1「成功路径与降级路径的分界」条「成功路径：压缩摘要就是摘要正文，一个字都不加」 vs 同节「压缩摘要的文本 = 摘要正文（+ 压缩时刻的任务表快照）」 |
| 2 | 🔴 | New | `context.mjs` 的 `applyCompression` 的 `const summaryText = compactionSummary + taskSnapshotBlock(agent)` × design §10 旧验证行「降级压缩摘要（`FALLBACK_COMPACTION_SUMMARY`）……逐字相同」 |
| 3 | 🟡 | New | design §6.1 三问 `WORK_STATE_REINJECT_PREFIX` 条「任务表那段同样写格（§1「连带面」）」 |
| 4 | 🟡 | New | design §1「A 段逐格存这个形不变……十格的次序照旧」与 `existing but unusable:` 条「而 A 段有十格」 vs 同节「A 的闭集 = 9 格」 |
| 5 | 🟡 | New | `context.mjs` 的 `compressIfNeeded` 的 `agent._compactCheckpoint?.compactionSummary ?? null` × `SUMMARIZE_PROMPT`「no fact from it may be dropped」 |
| 6 | 🟡 | New | requirement §10「成功路径的压缩摘要 = 摘要正文（+ 任务表快照，任务表非空时）」；RTM 56-1 ∥ 56-2 只钉空表路径 |
| 7 | 🟡 | New | 批档 §5「验证读数」的「判为夹具时序抖动，与本次改动无关」 |
| 8 | 🔵 | New | STEP-FORK §2.3「附加在 `line.findLastIndex(m => m?.role === "user")` 处」+ RTM 56-1 与 `session-machine-line-restore` 注释「A 其余 8 格并成一块贴最后一条用户消息」 |

VERDICT: changes-required
计数：🔴 2 · 🟡 5 · 🔵 1

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | design §6.1「成功路径与降级路径的分界」条「**成功路径**：压缩摘要 = 摘要正文（+ 任务表快照，`agent.tasks` 非空时」 |
| 2 | 🔴 | Fixed | design §6.1「两条文本各住一处、互不借用（机制追加的任务表快照两条共用，不属借用）」+ requirement §4「降级路径同样追加」∥ `context.mjs` 的 `applyCompression`「const summaryText = compactionSummary + taskSnapshotBlock(agent)」 |
| 3 | 🟡 | Fixed | design §6.1 三问 `WORK_STATE_REINJECT_PREFIX` 条「线上已无按前缀扫旧版本的读取（任务表已不写格——§1「`tasks` 格已删」）」 |
| 4 | 🟡 | Fixed | design §1「九格的次序照旧」∥ 同节 `setInject` 条「而 A 段有九格，每格各持一份引用就是九份要各自维护的位置」；整份设计档零处「十格 / 十份」 |
| 5 | 🟡 | Fixed | design §6.2「**任务表快照不进合并摘要**：上一次摘要整段照送给 `buildCompressMessages`」∥ `SUMMARIZE_PROMPT`「A "Task list at compaction (snapshot):" block at the end of the previous note is a point-in-time state」 |
| 6 | 🟡 | Accepted | 批档 §5「评审响应（轮 1）」「🟡6 RTM 56 承载需求 §10 新条：**协同项**——集成面由用户定，本批不改 RTM，留给用户裁定」——集成面归属用户，理由成立，关闭 |
| 7 | 🟡 | Fixed | 批档 §5「验证读数」「**未定因**：判为夹具时序抖动是推断（unverified），记为待复核 flake）」+ 首跑断言原文与两次重跑读数同处 |
| 8 | 🔵 | Fixed | `agent-tools/step.mjs` 的 `buildStepDirective` 头注「作为末尾独立一条 user 消息追加在对话之后」+ `STEP-FORK.md` §2.3「并成一块、作为末尾独立一条 user 消息追加」+ RTM 56-1「首请求里 A 块作为末尾独立一条 user 消息追加」+ `session-machine-line-restore.test.mjs` 注释同句 |
| 9 | 🔵 | Fixed | `STEP-FORK.md` §2.5 现只剩契约与理由（「`buildForkedAgent` 因此另继承九个字段」），「改动前的实测形态」段已不在档 |
| 10 | 🔵 | New: design §1「压缩的切点」的步骤表仍写「写压缩摘要格（`setInject(agent, "compaction-summary", compactionSummary)`）」并把「摘要正文写进 `_compactCheckpoint`」，与同档 §6.1「整串写进 `agent._inject` 的 `compaction-summary` 格与 `agent._compactCheckpoint.compactionSummary`」及 `applyCompression` 写 `summaryText` 不同；契约以 §6.1 为准，建议把该步骤表对齐（可选） |

VERDICT: pass
计数：🔴 0 · 🟡 0 · 🔵 1（本轮 10 条：Fixed 8 · Accepted 1 · New 1）

### 轮次 3（主 agent）

> 状态行重置：第 3 轮打回（changes-required）· 上一轮状态行 = 评审通过 → 进行中 · 2026-12-15

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔴 | 已修 | 设计档 §6.1「成功路径」句与 §10 验证行仍写「摘要正文一个字都不加」——改成本批新契约 |
| 2 | 🔴 | 已修 | `applyCompression` 无分支追加 ⇒ 降级路径也带快照；需求 §4 与设计 §6.1 / §10 同步说「降级路径同样追加」「快照不属借用」 |
| 3 | 🟡 | 已修 | §6.1 三问的 `WORK_STATE_REINJECT_PREFIX` 条指向不存在的「§1 连带面」写格——改成「任务表已不写格」 |
| 4 | 🟡 | 已修 | 设计档 §1 两处「十格 / 十份」→ 九格 / 九份 |
| 5 | 🟡 | 已修 | 上一次快照会进合并摘要：§6.2 增「任务表快照不进合并摘要」段；`SUMMARIZE_PROMPT` 加一条边界 |
| 6 | 🟡 | 协同项 | RTM 56 承载需求 §10 新条：集成面由用户定，本批不改 RTM |
| 7 | 🟡 | 已修 | 批档 §5 flake 判据从「与本次改动无关」改为未定因、待复核 + 附首跑断言与重跑读数 |
| 8 | 🔵 | 已修 | 四处「贴最后一条用户消息」旧说法对齐为「末尾独立一条 user 消息追加」 |
| 9 | 🔵 | 已修 | STEP-FORK §2.5 删「改动前的实测形态」过程叙述 |

VERDICT: changes-required
计数：🔴 2 · 🟡 5 · 🔵 2

### 轮次 3（主 agent）

| # | 原# | 严重度 | 状态 | 证据 |
|---|---|---|---|---|
| 1 | 1 | 🔴 | 已修 | §6.1「成功路径」句 + §10 验证行已改新契约 |
| 2 | 2 | 🔴 | 已修 | 需求 §4「降级路径同样追加」∥ §6.1「两条共用」∥ `applyCompression` 实现三处一致 |
| 3 | 3 | 🟡 | 已修 | `WORK_STATE_REINJECT_PREFIX` 条已改 |
| 4 | 4 | 🟡 | 已修 | 全文零处「十格 / 十份」 |
| 5 | 5 | 🟡 | 已修 | §6.2 新段 + `SUMMARIZE_PROMPT` 新条都在 |
| 6 | 6 | 🟡 | 接受 | 协作项交用户 |
| 7 | 7 | 🟡 | 已修 | §5 改为「未定因、待复核 flake」+ 读数 |
| 8 | 8 | 🔵 | 已修 | 四处描述已对齐 |
| 9 | 9 | 🔵 | 已修 | STEP-FORK §2.5 过程叙述已不在档 |
| 10 | — | 🔵 | 已修 | 设计档 §1「压缩的切点」步骤表改为 `summaryText`（§6.1）与两段回注 |

VERDICT: pass
计数：🔴 0 · 🟡 0 · 🔵 1（已修）

## §4 用户批准（主 agent）

用户门已开：2026-12-15 会话轮用户回「开工」授权本批（裁定原文见 §1）。本批无新增用户门。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



- **context-push.mjs**：`INJECT_SLOTS` 从 10 格删到 9 格（去掉 `tasks`），注释里「10 格 / 9 格」计数随之改「9 格 / 8 格」。
- **context.mjs**：删 `TASK_REINJECT_PREFIX` 常量与 `reinjectAfterCompaction` 里 `setInject(agent, "tasks", …)` 那段；新增 `taskSnapshotBlock(agent)`（`Array.isArray(agent.tasks)` 读，空表返回 `""`）；`applyCompression` 写 `summaryText = compactionSummary + taskSnapshotBlock(agent)` 给 `compaction-summary` 格与 `_compactCheckpoint`。`reinjectAfterCompaction` 现在只做 `syncPlanSlot(agent)` + `setInject(agent, "work-state", workState)`。
- **对齐**：`agent/setup.mjs` 注释 8 格；`agent-tools/step.mjs` 注释 8 格 + 压缩面读点的说明改为 `taskSnapshotBlock`；`thincoder-vscode/src/agent/agent-state.mjs` 注释去 `tasks`；`scripts/prompt-behavior-eval.mjs` `_inject` 数组 10 → 9；两处测试注释、`test/rtm/loop.md` 56-1 描述同步。
- **文档**：设计档 `CONTEXT-COMPACTION.md`（§1 闭集 9 格 + 删格说明 · §6.1「压缩摘要的文本 = 摘要正文（+ 压缩时刻的任务表快照）」 · §6.2 引用 · §10 新增验证行）；需求档 `CONTEXT-COMPACTION.md` §4 与 §10 两条原文；`STEP-FORK.md` §2.3 / §2.5；本档 §6.1 需求落点引文同步。
- **本批单元测试**：`docs/batches/2026-12-15-task-slot-removal.test.mjs`（4 例，收口时删除）。

**验证读数**：本批单测 4/4 pass；`test/integration/compaction-work-state-block.test.mjs` 2/2 pass；`context-overflow-guard` ∥ `context-window-derivation` ∥ `context-percent-calibrated` 三档 14/14 pass；`session-machine-line-restore.test.mjs` 3/3（首跑 CLI 57-1 断言 ⑤ 失败：`AssertionError: 重开这一程落盘后线上多出本回合的消息`（file:217，该次 45.9s）；重跑两次均 3/3（21.5s ∥ 7.0s）。**未定因**：判为夹具时序抖动是推断（unverified），记为待复核 flake）；`doc_check` gate PASS。

**评审响应（轮 1 · advisor code: changes-required → 已处理）**：
- 🔴1 设计档 §6.1「成功路径」句与 §10 验证行改成本批新契约（摘要正文 + 任务表快照）。
- 🔴2 决定：降级路径同样追加快照（`applyCompression` 一处拼）→ 需求 §4 与设计 §6.1 / §10 措辞同步（「降级路径同样追加」「快照不属借用」）。
- 🟡3 §6.1 三问的 `WORK_STATE_REINJECT_PREFIX` 条去「任务表那段同样写格」。
- 🟡4 设计档 §1 两处「十格 / 十份」改九格 / 九份。
- 🟡5 §6.2 增「任务表快照不进合并摘要」段；`SUMMARIZE_PROMPT` 加一条边界（快照是时间点状态、不得折进新笔记）。
- 🟡6 RTM 56 承载需求 §10 新条：**协同项**——集成面由用户定，本批不改 RTM，留给用户裁定。
- 🟡7 §5 验证读数把 flake 判据改为「未定因、待复核」并附首跑断言与重跑读数。
- 🔵8 STEP-FORK §2.3、rtm 56-1、session-machine-line-restore 注释、step.mjs 注释的贴法描述对齐现机制（末尾独立一条 user 消息）。
- 🔵9 STEP-FORK §2.5「改动前的实测形态」过程叙述删除（历史留 git）。

## §6 验证与收口（父代理）

**验证读数**：本批单元测试 `docs/batches/2026-12-15-task-slot-removal.test.mjs` 4/4 pass（收口时删除）；`test/integration/compaction-work-state-block.test.mjs` 2/2 pass；`context-overflow-guard` ∥ `context-window-derivation` ∥ `context-percent-calibrated` 三档 14/14 pass；`session-machine-line-restore.test.mjs` 3/3（首跑 57-1 一例失败记待复核 flake，两次重跑绿）；`doc_check` gate PASS；`lint` Syntax OK。

**评审**：轮 1 changes-required（🔴2 · 🟡5 · 🔵2）→ 全部处置（🟡6 协作项交用户）→ 轮 2 pass（余 🔵10 已对齐 §1 步骤表）。

**收口**：A 段 `tasks` 格已删（10 格 → 9 格）；压缩时 `agent.tasks` 非空 ⇒ `compaction-summary` 正文尾追加快照（成功 / 降级同处追加，空表不追加），与 `_compactCheckpoint.compactionSummary` 同值；`SUMMARIZE_PROMPT` 加边界防旧快照折进合并摘要；设计档 ∥ 需求档 ∥ STEP-FORK ∥ RTM 56 描述对齐。未做：RTM 集成新用例（协作项，用户定）。
