# 2026-12-04 · task-stale-sync
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-04 · 来源 = 来源 = 用户 2026-12-04：「那应该让规划步检查一下task的执行情况，然后给清理提示。」。
> 台账 = #146「task-stale-sync」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-04
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：（主 agent 写入时更新）

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## §3 设计评审（评审子代理）
## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施（2026-12-04，主 agent）

用户裁定后实施，仅改提示文本、不动机制（`<task_sync>` 解析/执行、清表、记账全未动）。

- `thincoder-core/agent/task-lifecycle.mjs` 的 `buildPlanningTaskHint` 三处分支改写：
  - 非 `start` 触发（第 107 行）：从「**可**在末尾附标签……若状态准确则不输出」改为「**请先对照你可得的会话上下文逐条核对**哪些条目实际已完成、哪些已开始而未标 `in_progress`；凡与实际不符**必须**附 `<task_sync>` 静默更正，**不得以「状态准确」为由跳过**；无从判断的条目留原状，不得臆造完成」。
  - `start` 触发（第 104 行）与全员 done 分支（第 96 行）：同样前置「先对照上下文核对」句，保持三处一致。
- `docs/core/design/AGENT-LOOP.md` §7.4（第 418 行）：把「清单非空时由规划模型结合上下文**决定是否**输出」改写为「**先对照会话上下文与实际进展逐条核对清单**……凡与实际不符即须输出标签静默更正，不得以『状态准确』为由跳过；无从判断的条目留原状、不得臆造完成」，并补「清单为空时不注入该提示行（规划步不代建清单）」。

**验证读数**：`node --check` SYNTAX OK；四分支渲染实测（非 start / start / 全 done / 空）均含评估要求、空清单仍返回 `""`；`node --test test/integration/pending-task-no-pushback.test.mjs` **1/1 pass**；`doc_check(mode:"gate")` **PASS**。

## §6 验证与收口（父代理）

### 验证与收口（2026-12-04，主 agent）

**改动面**（2 档）：`thincoder-core/agent/task-lifecycle.mjs`（`buildPlanningTaskHint` 三分支提示文本）、`docs/core/design/AGENT-LOOP.md` §7.4（同步行为描述）。

**验证读数**：

| 项 | 命令 | 读数 |
|---|---|---|
| 语法 | `lint task-lifecycle.mjs` | SYNTAX OK |
| 四分支渲染 | `node -e "buildPlanningTaskHint(...)"` | 非 start / start / 全 done 三分支均含「先对照上下文核对」要求；空清单返回 `""` |
| 相关集成 | `node --test test/integration/pending-task-no-pushback.test.mjs` | 1/1 pass |
| 文档闸 | `doc_check(mode:"gate", docs=["docs/core/design/AGENT-LOOP.md"])` | PASS |

未跑全量集成：`not integration-test verified — the parent-side closeout run is the only integration-test run.`

**未做**：不改 `task-lifecycle.mjs` 的机制面（标签解析、`taskTool.execute` 调用、`clearCompletedTasks`、记账），不改签名与调用约定，调用方无需跟进；未新增测试文件（提示文本非行为锁对象，按「禁止用测试锁文本」纪律不加文本断言）。

**收口**：本批全部工作完成，无在途未闭项。改动未提交（工作树状态）。
