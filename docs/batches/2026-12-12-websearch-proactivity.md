# 2026-12-12 · 联网搜索主动性：探针累计计数与评测判据同源
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-12 · 来源 = 用户指令「可以啊，先做吧。」—— 承接「提示词系统对联网搜索主动性」评估的 ①（探针地板补 run 级累计计数）③（评测判据换 isWebSearchTool 同源）②（AGENT-LOOP.md §7.2 补 searched 永久静默代价句）。。
> 台账 = #227「联网搜索主动性：探针累计计数与评测判据同源」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-12
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 73d2c987cd6fe61ac1376f93118c66c7821210d4
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**目标**：修「提示词系统对联网搜索主动性」评估的三处 —— ① post-turn 兜底地板补 run 级探针累计计数（规则「第 2 次盲试前先搜」在运行时没有对应触发器）；③ 评测评分器判据换 `isWebSearchTool` 同源；② 设计档 §7.2 补 `searched` 永久静默的代价句。非适用路径零行为变化。

### ① `thincoder-core/agent/post-turn.mjs` · run 级探针累计计数

- state 增 `probeTotal`；`evaluateWebSearchNudge` 循环内对每条诊断探针结果 `+1`（判据复用 `isDiagnosticProbeCall` —— 常规验证命令 ∥ 切片读码 ∥ ssh 传输动作均不计入）。
- 新常量 `DIAG_PROBE_TOTAL_NUDGE_AT = 6`：累计达到且未搜网 ⇒ 注入一条 B 段轻提醒（reason 为累计计数形）。
- 既有两触发（连续 3 探针 ∥ 连续 2 报错）逐字保留；`probeStreak` 清零语义不变 —— 新计数**不随非探针轮清零**（只被搜索调用或 `sent` 静默）。
- 阈值 6 的理由：run 级计数无法归因「同一路径」，须高于连续线才不误伤正常交错作业（探针之间穿插 read/grep 是常态）；一个 run 内 6 次诊断探针且零次搜网已是可观的盲探。

### ③ `scripts/prompt-eval-cases.mjs` ∥ `scripts/prompt-behavior-eval.mjs` · 评分判据同源

- 三处 grade（case 7 ∥ 72 ∥ 73）由 `name === "websearch" || name === "fetch"` 改为经 `isSearchCall(c, ctx)` —— 判据单源 = `setup-reminders.mjs` 的 `isWebSearchTool`（与运行时 nudge ∥ 规划步 ∥ 会话头同一函数）。
- MCP 判据要看 `_mcpName`，而 trace 只带工具名 ⇒ eval runner 在 grade ctx 增 `toolByName`（由 `surface.tools` 建）；缺席时按名字回退。
- 沙盒（无 MCP 工具）行为零变化：内置两名仍命中，正/反例轨迹判定不变。

### ② `docs/core/design/AGENT-LOOP.md` §7.2 · 代价句与新阈值

- 「两类触发阈值」改「三类触发阈值」，补第 ③ 条累计线及其存在理由（连续线被交错读改清零、规则侧判据是本线条的出处）。
- 「作用域与静默」补代价句：任一搜索调用即永久静默本 run ⇒ 同 run 后续不相关外部问题不再获提醒 —— 防打扰优先的有意取舍，非缺陷。

### 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| thincoder-core/agent/post-turn.mjs | 无需（改动面小，改后仍远低于设计线） |
| scripts/prompt-eval-cases.mjs | 不拆：现长越过设计时线，但本批只换三处谓词行 + 一处 import；该档是数据表（用例 + 评分器同驻），拆它是与本批行为无关的纯重构，且会触碰用例身份面（id/slug 被 `--case` 过滤与发布检查引用）；理由记档、不做 |
| scripts/prompt-behavior-eval.mjs | 无需（改动面小） |
| docs/core/design/AGENT-LOOP.md | 文档档，无拆分义务 |
| docs/batches/2026-12-12-websearch-proactivity.test.mjs | 单元测试档（用毕即删），短小 |

### 验证计划

- 单测 `node --test docs/batches/2026-12-12-websearch-proactivity.test.mjs`：累计触发 ∥ 阈值下不触发 ∥ 搜索即静默 ∥ 每 run 一次帽 ∥ 连续线与报错线保留 ∥ 评分器认 MCP 工具名 ∥ 内置名兼容 ∥ 无搜索判败。
- `node scripts/prompt-behavior-eval.mjs --self-test`：全部用例自检正反例全绿（含 7 ∥ 72 ∥ 73）。
- `doc_check` gate：AGENT-LOOP.md ∥ 批档。

### 第二轮（用户裁定 2026-12-12「C 也是需要的，我希望的就是搜索密度上升」⇒ A+B+C+D 全上，续记本批）

目标：把规划步从「提醒有、推动力不足」改为「持续搜索推动姿态」。四处改动：

- **A · searchHint 文案升级为默认姿态**（`thincoder-core/agent/planning-prompt.mjs`）：从「没把握、准备断言时查」的条件式，改为「训练记忆经常过时 —— 断言外部行为前先搜」的默认式。纯文案。
- **B · 检查单 §2 证据缺口加硬条款**（`thincoder-core/prompts/planning-next-moves.md`）：未经核实的外部事实不得直接采信为结论；未搜则标「需联网核实」并把搜一手来源排为下一动作。纯文案；四段格式仍是引导不是准入门（需求 §2.5 既有裁定不破）。
- **C · searchHint 衰减重武装**（行为变化，本批最大杠杆）：`searched` 不再永久静默 —— state 增 `turnsSinceSearch` 计数（搜索命中归 0，此后每工具轮 +1），达 `PLAN_SEARCH_HINT_REARM_TURNS`（6，住 `planning-prompt.mjs` 导出）且活工具表仍有联网工具时，searchHint 重新出现在每次规划提示。长 run 里新的外部问题重新获得提醒；搜索密度上升 = token/耗时上升，这正是用户要的。probe 触发键的 `!searched` 门不动 —— 它回答的是「还在不在盲探」，与「要不要持续查一手」是两个问题。
- **D · milestone 触发文案加核验句**（`thincoder-core/agent/planning-prompt.mjs`）：子代理/异步报告里对外部软件行为、版本、限额的断言，采信前用一手来源核验一次。纯文案。

接线：`planning-runner.mjs` 向 `buildPlanningPromptMessage` 透传 `turnsSinceSearch`；`planning-step.mjs` 的 `createPlanningState` 建字段、`recordPlanningTurnOutcome` 维护计数（搜索归零 ∥ 其余轮含空结果轮 +1）。

设计档同步：`docs/core/design/AGENT-LOOP.md` §7.3「检查单与输出形态」补证据缺口外部事实条款、「场景提示与工具面」补 searchHint 衰减重武装语义；需求 `docs/core/requirements/AGENT-LOOP.md` §2.5 补一段规划步搜索建议面（行为与取舍记账）。

第二轮受影响文件：`thincoder-core/agent/planning-prompt.mjs` ∥ `thincoder-core/agent/planning-step.mjs` ∥ `thincoder-core/agent/planning-runner.mjs` ∥ `thincoder-core/prompts/planning-next-moves.md` ∥ `docs/core/design/AGENT-LOOP.md` ∥ `docs/core/requirements/AGENT-LOOP.md` ∥ 批档同名单测档扩展。均无需分拆（改动面小、单档短）。

验证计划：单测扩展（searchHint 四态：未搜在场 ∥ 搜后未达阈值缺席 ∥ 达阈值再现 ∥ 无联网工具永不出；计数维护：搜索归零 ∥ 每轮递增 ∥ 空结果轮也递增）；`prompt-behavior-eval --self-test` 全绿；`doc_check` gate 判两份 AGENT-LOOP。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

### 评审轮（代码轨 · 全范围）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔵 | New | post-turn.mjs `evaluateWebSearchNudge` 循环对同一 `r` 调 `isDiagnosticProbeCall` 两次（`if (isDiagnosticProbeCall(r)) state.probeTotal += 1` 与 `if (FILE_MUTATORS.has(name) \|\| !isDiagnosticProbeCall(r))`），bash/ssh 结果各被 `parseToolArgs` JSON.parse 两遍；纯冗余，无行为影响，可选合并为一次求值 |

**核对记录**（均本轮整档读原文核过）：

- ① run 级累计线：`createWebSearchNudgeState` 增 `probeTotal: 0`；`evaluateWebSearchNudge` 判据复用 `isDiagnosticProbeCall`；合取守卫 `state.probeTotal < DIAG_PROBE_TOTAL_NUDGE_AT`；reason 三分支（报错线 > 连续线 > 累计线）；「不随非探针轮清零、只被搜索调用或 sent 静默」与 §7.2 设计档「该计数不随非探针轮清零（只被搜索调用或发条帽静默）」一致。`turn-loop.mjs` 的 `searchNudgeState: planningCfg ? null : searchNudgeState` 既有接线未动，「规划步关闭时的兜底」定位成立。
- ③ 评测判据同源：`prompt-eval-cases.mjs` `isSearchCall = (c, ctx) => isWebSearchTool(ctx?.toolByName?.get?.(c?.name) ?? { name: c?.name })`，case 7 ∥ 72 ∥ 73 三处 grade 均改 `(trace, ctx = {})` 并经 `isSearchCall`；`prompt-behavior-eval.mjs` `runCaseLoop` 建 `gradeToolByName` 并在 snapshot 与终判两处 ctx 传入。`isWebSearchTool` 判据单源 = `setup-reminders.mjs`（内置 `websearch`/`fetch` 直命中，MCP 名要 `_mcpName`）——缺席回退时 MCP 名判败有单测钉住。
- A：`planning-prompt.mjs` searchHint 文案「训练记忆经常过时 …… 断言前先用一手来源核实」在场；判定 `preferredSearch && (!searched || turnsSinceSearch >= PLAN_SEARCH_HINT_REARM_TURNS)`。
- C：`PLAN_SEARCH_HINT_REARM_TURNS = 6` 导出；`createPlanningState` 建 `turnsSinceSearch: 0`；`recordPlanningTurnOutcome` 循环内 `hitSearch` 标记、尾部 `hitSearch ? 0 : … + 1`、空结果早退支也 +1——实施记录所述「反推缺陷」修复形态与代码逐字吻合；`planning-runner.mjs` 透传 `turnsSinceSearch: state.turnsSinceSearch ?? 0`；`mergePlanningContinuationState` 不重置该计数（续跑沿用），与「累计语义」一致。
- B：`planning-next-moves.md` §2 证据缺口段「外部事实（外部软件的行为、版本、限额、报错码）不得凭训练记忆或印象直接采信为结论——未核实者标『需联网核实』，把搜一手来源排为下一动作」在场。
- D：`TRIGGER_REASONS.milestone`「报告中对外部软件行为、版本、限额、报错码的断言，采信前用一手来源核验一次」在场。
- 文档：设计档 §7.2「三类触发阈值」第 ③ 条 + 永久静默代价句、§7.3「外部事实核验条款」与「searchHint 衰减重武装」条在场；需求档 §2.5「规划提示持续携带联网搜索建议面……距上次搜索过 PLAN_SEARCH_HINT_REARM_TURNS 个工具轮即再现——用户裁定搜索密度优先于防打扰（2026-12-12）」在场。用户原话「C也是需要的，我希望的就是搜索密度上升」已由 C 项（衰减重武装）承载。
- 单测档 14 条覆盖面与 §2 验证计划逐条对应（累计触发 ∥ 阈值不触发 ∥ 搜索即静默 ∥ 每 run 一次帽 ∥ 连续线/报错线保留 ∥ 评分器 MCP 名/内置名/无搜索判败 ∥ searchHint 四态 ∥ 文案默认姿态 ∥ 计数维护）。

VERDICT: pass

计数：🔴 0 · 🟡 0 · 🔵 1（可选，不阻断）

## §4 用户批准（主 agent）

- 2026-12-12：用户指令「可以啊，先做吧。」——批准第一轮三处改动（① 探针累计线 ∥ ③ 评测判据同源 ∥ ② 代价句落档）。
- 2026-12-12：用户指令「可以啊，先做吧。」后接提案裁定「C 也是需要的，我希望的就是搜索密度上升」——批准第二轮 A+B+C+D 全上（searchHint 默认姿态 ∥ 检查单硬条款 ∥ 衰减重武装 ∥ milestone 核验句），并确认 C 的行为代价（token/耗时上升）是期望方向。
- 2026-12-12：用户指令「收口」——批准走独立评审与冻结。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（2026-12-12）**：四处代码/文档改动全部落盘，与 §2 设计逐条一致：

1. `thincoder-core/agent/post-turn.mjs` —— 新增导出常量 `DIAG_PROBE_TOTAL_NUDGE_AT = 6`（带注释说明连续线被交错读改清零的漏洞与本线条理由）；`createWebSearchNudgeState` 增 `probeTotal: 0`；`evaluateWebSearchNudge` 循环内 `isDiagnosticProbeCall(r)` 命中即 `state.probeTotal += 1`；三触发合取判据加 `state.probeTotal < DIAG_PROBE_TOTAL_NUDGE_AT`；注入 reason 三分支（报错线 > 连续线 > 累计线，累计线文案 `accumulated N diagnostic probe calls this run without searching the web`）；函数 JSDoc 触发条件从 2 条扩为 3 条并注明「读改不清 `probeTotal`」。
2. `scripts/prompt-eval-cases.mjs` —— 新增 import `isWebSearchTool`；模块级 `isSearchCall(c, ctx)` 单点（`ctx?.toolByName?.get?.(c?.name) ?? { name: c?.name }`，缺席按名字回退）；case 7 ∥ 72 ∥ 73 三处 grade 的签名改 `(trace, ctx = {})`、搜索谓词改 `isSearchCall`。
3. `scripts/prompt-behavior-eval.mjs` —— `runCaseLoop` 建 `gradeToolByName`（`surface.tools` → Map）；两处 `evalCase.grade` 调用（snapshot 与终判）的 ctx 增 `toolByName`。
4. `docs/core/design/AGENT-LOOP.md` §7.2 —— 「两类触发阈值」改「三类触发阈值」补第 ③ 条累计线与出处；「作用域与静默」补永久静默代价句。

**验证读数**：
- 单测 `node --test docs/batches/2026-12-12-websearch-proactivity.test.mjs` → **11 pass / 0 fail**（首跑 10/1：一处测试自身断言写错——拿占位串 `"fired"` 与真实提醒串严格相等，改为真值判断后全绿；产品代码零返工）。
- `node scripts/prompt-behavior-eval.mjs --self-test` → **40/40 checks passed**（20 用例 × 正反例，含改动过的 7 ∥ 72 ∥ 73 —— 沙盒内置名路径判定零变化）。
- `doc_check(mode:gate)`（AGENT-LOOP.md ∥ 批档）→ **DOC-CHECK GATE: PASS**。
- 三处改动档 `node --check` 随编辑回执语法 OK。

**零行为变化面**：非适用路径（搜过网 ∥ 无联网工具 ∥ depth>0 ∥ 已发条 ∥ 常规验证命令为主）逐条有测试钉住；规划步开启时本机制本就不参与（`planningCfg ? null : searchNudgeState`，turn-loop 既有接线未动）。

**第二轮实施记录（2026-12-12 · A+B+C+D 全上，用户裁定「搜索密度上升」）**：七处改动全部落盘，与 §2 第二轮设计一致：

1. `thincoder-core/agent/planning-prompt.mjs`（A+C+D）—— 新导出常量 `PLAN_SEARCH_HINT_REARM_TURNS = 6`（带裁定出处注释）；`buildPlanningPromptMessage` 新形参 `turnsSinceSearch = 0`；searchHint 判定改 `preferredSearch && (!searched || turnsSinceSearch >= PLAN_SEARCH_HINT_REARM_TURNS)`，文案从条件式升级为默认姿态（「训练记忆经常过时 —— 断言外部软件/框架/引擎的行为、版本、限额、默认值、报错码与排障，断言前先用一手来源核实」）；`TRIGGER_REASONS.milestone` 补核验句（子代理/异步报告的外部断言采信前一手核验）。
2. `thincoder-core/agent/planning-step.mjs`（C 状态机）—— `createPlanningState` 建 `turnsSinceSearch: 0`；`recordPlanningTurnOutcome` 三处维护：循环内搜索命中置本轮 `hitSearch` 标记、空结果轮（早退支）也 +1、尾部按「本轮是否命中」归零或 +1。
3. `thincoder-core/agent/planning-runner.mjs`（C 接线）—— `buildPlanningPromptMessage` 调用透传 `turnsSinceSearch: state.turnsSinceSearch ?? 0`。
4. `thincoder-core/prompts/planning-next-moves.md`（B）—— §2 证据缺口段末补硬条款：外部事实不得凭训练记忆/印象直接采信为结论，未核实者标「需联网核实」、把搜一手来源排为下一动作。
5. `docs/core/design/AGENT-LOOP.md` §7.3 —— 新增「外部事实核验条款」条与「searchHint 衰减重武装」条（含与 §7.2 post-turn 旧语义的分工界线）。
6. `docs/core/requirements/AGENT-LOOP.md` §2.5 —— 新增规划步搜索建议面一段（行为 + 用户裁定出处 + 检查单承载关系）。
7. 批档同名单测档 —— 扩 3 条用例：searchHint 四态 ∥ 文案默认姿态 ∥ 计数维护（搜索归零 ∥ 逐轮 +1 ∥ 空结果轮 +1 ∥ 二次搜索再归零）。

**实施中发现并修复的真缺陷（1 处，单测抓到）**：尾部计数初版用 `!(searched && turnsSinceSearch === 0)` 反推「本轮未搜」—— 但搜索后下一轮里这两个条件同样成立，会把该 +1 的轮误归零，重武装被无限推迟。改为循环内显式 `hitSearch` 标记、尾部按本轮命中判。这是本轮唯一的产品代码返工，测试断言本身无误。

**验证读数（第二轮终态）**：
- 单测 `node --test docs/batches/2026-12-12-websearch-proactivity.test.mjs` → **14 pass / 0 fail**（11 条第一轮 + 3 条第二轮）。
- `node scripts/prompt-behavior-eval.mjs --self-test` → **40/40 checks passed**（改动后复跑，检查单与文案变化未破坏任何用例正反例）。
- `doc_check(mode:gate)`（design/AGENT-LOOP.md ∥ requirements/AGENT-LOOP.md）→ **DOC-CHECK GATE: PASS**。
- 四处代码改动档语法检查随编辑回执均 Syntax OK。

**行为变化面**：规划步开启（默认）时 searchHint 从「一搜整程消失」变为「衰减 6 轮再现、可反复重武装」；§7.2 post-turn 轻提醒语义不变（规划步开启时它本就不参与）；probe 触发键 `!searched` 门未动；规划步关闭时全部改动不生效（`resolvePlanningConfig` 返回 null）。

## §6 验证与收口（父代理）

- 验证汇总（两轮终态）：单测 14 pass / 0 fail（含修后复跑）∥ `prompt-behavior-eval --self-test` 40/40 checks passed ∥ `doc_check(mode:gate)` PASS ∥ 四处代码改动语法 OK。
- 独立评审（advisor 代码轨 · 轮次 1）：VERDICT: pass · 🔴 0 ∥ 🟡 0 ∥ 🔵 1（`evaluateWebSearchNudge` 对同一结果两次调用 `isDiagnosticProbeCall` 致 bash/ssh 参数被重复 JSON.parse）。评审八条核对记录（累计线 ∥ 判据同源 ∥ A/B/C/D 文案与机制 ∥ 两份 AGENT-LOOP 同步 ∥ 单测覆盖面）逐条成立。
- 评审发现处置：🔵 1 条已修——循环内单次求值 `const probe = isDiagnosticProbeCall(r)` 复用（`post-turn.mjs`），修后单测重跑 14/14 全绿。
- 残留（带理由，不路过）：① `PLAN_SEARCH_HINT_REARM_TURNS = 6` 为代码常量、不进配置面——与 `probeThreshold` 一类用户可调行为不同，它是提示行衰减的内部节律参数，首版不给旋钮；用后若需调参另批。② §7.2 post-turn 轻提醒仍保持「一搜永久静默本 run」旧语义，衰减只在规划步面——规划步默认开启时 §7.2 本就不参与，两面的分工已写进设计档 §7.3；若用户要求兜底面同衰减另批。③ 未跑集成测试——not integration-test verified，收口即本批唯一集成面读数来源。
- 台账：#227 在途 → 本 close 结清。
