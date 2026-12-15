# 2026-12-15 · task 注入槽删除：任务表并入压缩摘要（一次性快照）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户 2026-12-15 会话指正（D:\repos 最新会话「task 清单又是压缩前旧快照」）：「如果要保留也应该一次性放在压缩摘要里啊！每轮拼不是扯淡吗！」→ 回「开工」。
> 台账 = #287「task 注入槽删除：任务表并入压缩摘要（一次性快照）」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：进行中
- **自动推进**：AUTO 模式已开 · 用户回「开工」授权本批实施
批起 sha = f60c8900c617f965255e11993e0a9107a9ad3481
- **已定决定**：删 A 段 `tasks` 注入格；任务表在压缩那一刻一次性并入压缩摘要正文（用户原话：「如果要保留也应该一次性放在压缩摘要里啊！每轮拼不是扯淡吗！」）。
- **证据**：`context.mjs` 的 `reinjectAfterCompaction` 是全仓唯一 `setInject(agent, "tasks", …)`；`task` 工具与 `clearCompletedTasks` 只改 `agent.tasks` 不刷格 ⇒ 旧快照每轮被 `turnBlockOf` 拼进末尾 user 消息（`context-push.mjs` `INJECT_SLOTS` 10 格）。
- **本批判据**：`INJECT_SLOTS` 无 `tasks`；压缩时 `agent.tasks` 非空 ⇒ compaction-summary = 摘要正文 + `- [status] title` 快照；空表 ⇒ 摘要正文逐字。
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

## §4 用户批准（主 agent）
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
