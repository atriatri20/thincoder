# 2026-12-03 · subagent-planning-step
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-03 · 来源 = 用户裁定（2026-12-03，三问三答：触发面=全开含 interval；角色=全部子代理；呈现=透传 meta 进三端独立块）；本会话实测依据：子代理 514 次工具调用中 repo_graph 0 次，而规划步与 passiveGraphGuard 两条机制均被 planning-step.mjs 的 depth 闸排除在子代理之外。
> 台账 = #142「subagent-planning-step」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-03
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 823bca3f480b8a3c392501b8468326ae7fa95288
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 设计与任务

### 目的与代价链

**解决谁的什么问题**：子代理的 system prompt 里早已写着图谱义务（实测：coder 的装配提示词里 `repo_graph` 出现 12 次），但两天日志（5142 次 `tool:call`）显示主 agent 调用 `repo_graph` **100 次**、子代理 **0 次**。根因不在提示词，在机制 —— 把「说的」变成「当下动作」的两条机制都只在 `depth === 0` 生效。

**不做会怎样**：子代理继续以碎片 `grep`/`read` 开场 —— 实测 coder 子代理做了 113 次 `edit`、118 次 `grep`、0 次图谱查询，即「改了代码但从没查过归属与上下游」。

**为什么不选更便宜的做法**：父侧预热（把 `repo_graph` 结果塞进 `knownFacts`）只覆盖父侧已知部分、且依赖父侧自觉；只改提示词已被本会话上一批（#141）证伪 —— 义务早就在公共槽 `common.md` 里，写了不做。

### 改前基线读数（实测，本批自证用）

| 探针 | 改前 |
|---|---|
| `resolvePlanningConfig(agent, { depth: 0 })` | 非 null（enabled=true, intervalTurns=4） |
| `resolvePlanningConfig(agent, { depth: 1 })` | **null** ← 本批要改的 |
| `{ depth: 0, upstreamTurn: true }` | null（保持） |
| `{ depth: 0 }` + `planMode: true` | null（保持） |
| `{ depth: 0 }` + `enabled: false` | null（保持） |
| `{ depth: 0 }` + 无 `planningNextMoves` 键 | null（保持） |
| `wrapChildCallbacks("coder#1/", {onReasoning}).onReasoning("chunk", {phase:"planning"})` | 回调收到 `["coder#1/chunk", undefined]` ← **meta 被丢** |

### 机制设计

**改动一（硬闸）**：`thincoder-core/agent/planning-step.mjs` 的 `resolvePlanningConfig`，解析行由 `if (depth !== 0 || upstreamTurn) return null` 改为 `if (upstreamTurn) return null`。

**改动二（呈现）**：`thincoder-core/agent/spawn-child.mjs` 的 `wrapChildCallbacks`，`onReasoning` 包装由 `mark((t) => parentCallbacks.onReasoning(relayPrefix + t))` 改为 `mark((t, meta) => parentCallbacks.onReasoning(relayPrefix + t, meta))`。

**为什么只有这两处**：逐处核过 `depth` 在 `planning-step.mjs` 与 `planning-graph-guardrail.mjs` 的全部出现 —— 只有 `:225` 是硬闸；`:526` 的 `taskTool` 已是 depth-aware（子代理自动拿不到 `task` ⇒ `canSyncTask=false`）；`:654` 仅日志；`:680` 透传；`planning-graph-guardrail.mjs` **全文零 `depth`**。

**安全前置（已逐条实测，非推断）**：

- 子代理的 `autoTurn` / `upstreamTurn` 均为 `false` —— `subagent-async.mjs:439-448` 的 `buildChildRunOpts` 不传这两个键，走 `agent.mjs` 默认值
- 任务书作为首个 `user` 消息入线 ⇒ `turn-loop.mjs` 的 `initialUserInput` 非空 ⇒ `shouldPlanOnStart` 成立 ⇒ `onStart` 触发键**真实命中**
- 子代理上 `agent.config.agent.planningNextMoves` 可达 —— `subagent-spawn.mjs:326-328` 的 `childConfig` 摊开了 `parent.config.agent`（工程角色只多加 `mode`/`engineering`）
- `extractAndApplyPlanningTaskSync` 在 `taskTool=null` 时直接返回（`task-lifecycle.mjs:199-208`）：标签仍剥离、零状态变更

### 用户裁定（三问三答，2026-12-03）

1. 触发面 = **全开**（含 `interval`，默认每 4 轮）
2. 角色 = **全部子代理**（explore / coder / tester / eng-coder / eng-designer）
3. 呈现 = **透传 meta**，进三端独立「Planning next moves」块

**代价（已在提问时明示、用户接受）**：全开 ⇒ 子代理 100 轮预算里约 25 次规划调用；每次 = 一次完整模型调用（带全部 `tools` schema 与完整前缀）。与主 agent 同配置（`maxPerRun: 50`、`intervalTurns: 4`）。

### 不在本批范围

`turn-loop.mjs:508` 的 `passiveGraphGuard`（搜索后确定性未读包，不占模型轮）是**第二条独立护栏**，不在用户裁定的「规划步」范围内，本批不动它。共享的 `recordPlanningTurnOutcome` 会因 `planningCfg` 非 null 而在子代理上自动开始记录 —— 这是正确行为，无需改。

### 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| thincoder-core/agent/planning-step.mjs | 单档改一行判据 + 同轮改该函数注释；无跨档影响 |
| thincoder-core/agent/spawn-child.mjs | 单档改一行回调包装 + 同轮改块注释；无跨档影响 |
| thincoder-core/config-defaults.mjs | 单档改 `planningNextMoves` 的注释文字；无行为影响 |
| thincoder-core/agent/turn-loop.mjs | 单档改第 101-102 行注释文字；无行为影响 |

### 文档同步

`docs/core/design/AGENT-LOOP.md` §7.3 —— 生效面由「`depth === 0`……三档主会话」改为「全部子代理」，并同轮记入 `autoTurn`/`upstreamTurn` 默认值与 `onStart` 命中链。

### 验收

- **改后复测同一组基线探针**：`depth=1` 应变为「非 null」；其余五个探针**逐字不变**（仍为 null）；meta 探针应变为 `["coder#1/chunk", {phase:"planning",trigger:"start"}]`
- 跑既有规划面单测（`docs/batches/2026-11-2{8,9}-*planning*.test.mjs`，六档直接导入 `planning-step.mjs`）
- `node scripts/prompt-behavior-eval.mjs --self-test` 全绿
- **不写**任何断言提示词文本或判据形态的测试（项目纪律：禁止用测试锁变更）

### 上抛项

无。

### 评审后裁定（2026-12-03）

评审 #2 指出「生效面实际宽于本批提交给用户的选项」，把两件待裁一次上抛，用户当场裁定：

- **生效面 → 保持现状**：规划步对含 `step` 分叉（`agent-tools/step.mjs`）、`consult`、`escalate` 在内的**全部子代理通道**生效，不止提交选项里列的五角色。已记入设计档 §7.3「配置面与默认节拍」。
- **呈现归属 → 保持现状**：子代理的规划进子代理块；端侧「先判 relay 前缀、再判 `phase`」的优先级不改。理由（端侧核实结论）：改优先级会让用户看不出是哪个子代理在规划，而子代理规划进子代理块语义上更贴切。已记入设计档 §7.3「流式呈现」条。

两项裁定均不改代码，只落文档。

## §3 设计评审（评审子代理）
**状态行**：评审通过（第 4 轮（呈现面主张残留面复核）：第 3 轮五条修复逐条在盘上核过、与端侧代码一致；新发现仅 2 条 🔵（同主张的措辞残留与一句精度），无需必修）



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `docs/core/design/AGENT-LOOP.md` §7.3「子代理经 `wrapChildCallbacks` 透传第二参 `meta`，故其规划同样进独立块而不混入普通推理流」；`thincoder-cli/src/tui/tool-events.mjs`「if (routeSubReasoning(state, t, scheduleRender)) return」；`thincoder-vscode/src/extension/panel-callbacks.mjs`「if (relaySubagentContentChunk(panel, "think", r)) return」；`thincoder-desktop/src/main/agent-bridge.mjs`「const piece = subChunkOf("think", text)」；批档 §5 ④「补的 meta 透传对子代理呈现**零可见效果**」 |
| 2 | 🟡 | New | `thincoder-core/agent/turn-loop.mjs`「const planningCfg = resolvePlanningConfig(agent, {」；`thincoder-core/agent-tools/step.mjs`「depth: (ctx.depth ?? 0) + 1」；`thincoder-core/agent-tools/subagent-async.mjs`「export function buildChildRunOpts(ctx)」 |
| 3 | 🟡 | New | 批档 §5 验收读数（`resolvePlanningConfig` 探针 ∥ `wrapChildCallbacks` 探针 ∥ 既有单测 stash 对照）——无一条真实/桩驱动的子代理运行读数 |
| 4 | 🔵 | New | `thincoder-core/agent/planning-step.mjs`「形参 `depth` 保留以兼容既有调用方（`turn-loop.mjs`）；判据自本批起不再读它。」 |
| 5 | 🔵 | New | `docs/batches/2026-11-29-tiny-planning-step.test.mjs`「子代理应返回有效规划步配置（2026-12-03 批 #142）」 |

VERDICT: changes-required

计数：🔴 1 · 🟡 2 · 🔵 2

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `docs/core/requirements/AGENT-LOOP.md` §2.5「生效面限于主会话：子代理与计划模式不触发；`tiny` / `normal` / `engineering` 三档主会话均开启」∥ `docs/core/design/AGENT-LOOP.md` §7.3「`tiny` / `normal` / `engineering` 三档主会话与**全部子代理**均开启」 |
| 2 | 🔴 | New | `thincoder-core/agent/spawn-child.mjs` `wrapChildCallbacks` 块注释「补齐后三端按 `phase` 分流进独立「Planning next moves」块」与同段「此前 meta 被丢弃 ⇒ 子代理的规划内容会混进普通推理流」∥ `thincoder-cli/src/tui/tool-events.mjs`「if (routeSubReasoning(state, t, scheduleRender)) return」∥ `docs/core/design/AGENT-LOOP.md` §7.3「故**子代理的规划仍进它自己的子代理块**，不进主会话的规划块」 |
| 3 | 🟡 | New | `thincoder-core/config-defaults.mjs` `planningNextMoves` 注释「仅 plan 模式跳过」∥ `thincoder-core/agent/planning-step.mjs` `resolvePlanningConfig`「if (upstreamTurn) return null」 |
| 4 | 🔵 | New | `docs/batches/2026-12-03-subagent-planning-step.test.mjs`「await runTurnLoop(agent, {」+「depth: 1,」∥ `thincoder-core/agent-tools/subagent-spawn.mjs`「? { ...parent.config, agent: { ...parent.config.agent, mode: "engineering", engineering: true } }」 |

VERDICT: changes-required

计数：🔴 2 · 🟡 1 · 🔵 1

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `docs/core/requirements/AGENT-LOOP.md` §2.5「三档主会话与**全部子代理**（含 `step` 分叉、`consult`、`escalate` 等共用 spawn 通道）均开启」 |
| 2 | 🔴 | Fixed | `thincoder-core/agent/spawn-child.mjs` `wrapChildCallbacks`「子代理的规划仍进它自己的子代理块」 |
| 3 | 🟡 | Fixed | `thincoder-core/config-defaults.mjs` `planningNextMoves`「非 planMode、非子代理上行问询轮 upstreamTurn 时生效」 |
| 4 | 🔵 | Unfixed | `docs/batches/2026-12-03-subagent-planning-step.test.mjs`「await runTurnLoop(agent, {」+「depth: 1,」——批档 §5 第 2 轮响应 ④ 已如实记录该测试不跨 spawn 入口 |
| 5 | 🔴 | New | `docs/core/requirements/AGENT-LOOP.md` §2.5「规划过程本身仅在三端专用规划块呈现」∥ `docs/core/design/AGENT-LOOP.md` §7.3「故**子代理的规划仍进它自己的子代理块**，不进主会话的规划块」 |
| 6 | 🔵 | New | `thincoder-core/agent/planning-step.mjs`「实时流向三端独立「Planning next moves」块」∥ `thincoder-core/agent/turn-loop.mjs`「输出流向三端 Planning next moves 块」 |

VERDICT: changes-required

计数（本轮新发现）：🔴 1 · 🔵 1；核第 2 轮四条：Fixed 3 · Unfixed 1（🔵）

### 轮次 4（评审子代理）

第 4 轮：只复核第 3 轮修复主张（呈现面主张的全部残留出现点）。核法 = 逐档读盘上现文 + 全仓 `grep`（`规划块` / `三端` / `独立块|专用规划块|「Planning next moves」块` / `Planning next moves` / `resolvePlanningConfig` / `wrapChildCallbacks|makeRelay|allocRelay`）后再判。

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `docs/core/requirements/AGENT-LOOP.md` §2.5「生效面：`tiny` / `normal` / `engineering` 三档主会话与**全部子代理**（含 `step` 分叉、`consult`、`escalate` 等共用 spawn 通道）均开启；仅计划模式与子代理上行问询轮（`upstreamTurn`）不触发」 |
| 2 | 🔴 | Fixed | `thincoder-core/agent/spawn-child.mjs` `wrapChildCallbacks`「前缀命中时读 `meta` 那一支不执行 ⇒ **子代理的规划仍进它自己的子代理块**」 |
| 3 | 🟡 | Fixed | `thincoder-core/config-defaults.mjs` `planningNextMoves`「非 planMode、非子代理上行问询轮 upstreamTurn 时生效」 |
| 4 | 🔵 | Unfixed | `docs/batches/2026-12-03-subagent-planning-step.test.mjs`（在盘）——未驱动 `subagent-spawn.mjs` 入口；§5「第 2 轮响应」④ 已如实记录，父侧已裁定不补 |
| 5 | 🔴 | Fixed | `docs/core/requirements/AGENT-LOOP.md` §2.5「呈现面：主会话的规划进三端专用规划块；子代理的规划进它自己的子代理块（端侧先按 relay 前缀分流、再判 `phase`），不混入普通推理流」 |
| 6 | 🔵 | Fixed | `thincoder-core/agent/planning-step.mjs` 文件头「实时流向三端独立「Planning next moves」块（**主会话**；子代理的规划进它自己的子代理块…）」；`thincoder-core/agent/turn-loop.mjs` 环内注释「输出流向三端 Planning next moves 块（主会话）或子代理块（子代理：端侧先按 relay 前缀分流）」 |
| 7 | 🔵 | New | `thincoder-core/agent/planning-step.mjs` `runPlanningStep`「- 实时流式把思考流与规划正文经 `callbacks.onReasoning(chunk, { phase: "planning", trigger })` 送到三端；」——同主张的第四次残留：第 3 轮 grep 模式（`规划块|流向三端|三端独立`）不含「送到三端」这一措辞，故漏 |
| 8 | 🔵 | New | `docs/core/requirements/AGENT-LOOP.md` §2.5「不混入普通推理流」∥ `thincoder-cli/src/tui/subagent-blocks.mjs`「appendSubBlock(sub, "think", path.rest)」（前缀命中即 `return`，`meta` 未用）——子代理**子块内部**不做 planning ∥ thinking 区分，该句只在「主会话推理流」这一读法下成立 |

核过并确认成立的对立面（本轮读到的原文）：CLI `thincoder-cli/src/tui/tool-events.mjs`「if (routeSubReasoning(state, t, scheduleRender)) return」在「const phase = meta?.phase === "planning" ? "planning" : "thinking"」之前；VSC `thincoder-vscode/src/extension/panel-callbacks.mjs`「if (relaySubagentContentChunk(panel, "think", r)) return」在「meta?.phase === "planning" ? …」之前；desktop `thincoder-desktop/src/main/agent-bridge.mjs`「const piece = subChunkOf("think", text)」+「return piece !== null ? chunkOut(piece) : at("ev:reasoning", …)」；四条 spawn 通道全部带前缀（`agent-tools/subagent-spawn.mjs` / `consult.mjs` / `escalate-async.mjs` / `step.mjs` 各有 `wrapChildCallbacks(relayPrefix, …)`），CLI `SUBAGENT_ROLES` 含 `step` / `step-ro`。故第 3 轮修复主张（① ② ③ ⑤ ⑥）与盘上行为一致，无「用文档换绿色」。

VERDICT: pass

计数（本轮新发现）：🔴 0 · 🟡 0 · 🔵 2；核第 3 轮六条：Fixed 5 · Unfixed 1（🔵，已裁定）

### 轮次 5（评审子代理）

第 5 轮：只核第 4 轮 §7/#8 两条建议对应的 4 处措辞修正（`planning-step.mjs` 两处 jsdoc ∥ `spawn-child.mjs` 的 `wrapChildCallbacks` 块注释 ∥ 设计档 §7.3 ∥ 需求档 §2.5）。核法 = 逐档读盘上现文 + 读三端消费点（CLI `thincoder-cli/src/tui/tool-events.mjs` / VSC `thincoder-vscode/src/extension/panel-callbacks.mjs` / desktop `thincoder-desktop/src/main/agent-bridge.mjs`）+ 全仓 grep 同主张残留（`规划块` / `三端独立` / `混入` / `推理流` / `端侧不读` / `再判 phase`）+ `doc_check(mode:"report")` 两份 AGENT-LOOP.md（PASS）。

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔵 | New | `docs/core/requirements/AGENT-LOOP.md` §2.5「（端侧先按 relay 前缀分流、再判 `phase`）」与同句「（端侧不读 `phase`）」∥ `thincoder-cli/src/tui/tool-events.mjs`「if (routeSubReasoning(state, t, scheduleRender)) return」+「const phase = meta?.phase === "planning" ? "planning" : "thinking"」 |
| 2 | 🔵 | New | `thincoder-core/agent/planning-step.mjs` 文件头「端侧先按 relay 前缀分流、再判 `phase`」∥ 同档 `runPlanningStep` JSDoc「端侧不读 `phase`」 |
| 3 | 🔵 | New | `thincoder-core/agent/spawn-child.mjs` `wrapChildCallbacks` 块注释「（与设计档 AGENT-LOOP.md §7.3 同措辞）」 |

四处现文与三端代码逐条对上（「先按 relay 前缀分流、再判 `phase`」「前缀命中时读 `meta` 那一支不执行」「子代理的规划仍进它自己的子代理块…thinking 格」）；旧主张残留已清零（`turn-loop.mjs` / `task-lifecycle.mjs` / 设计档 §7.3 引言均带限定）。本轮无行为变更，无 🔴。

VERDICT: pass

计数：🔴 0 · 🟡 0 · 🔵 3

## §4 用户批准（主 agent）

## 用户批准

**2026-12-03** —— 用户对「给子代理开规划步」的三项裁定：

1. **触发面 = 全开**（含 `interval`，默认每 4 轮）—— 超出父侧推荐的「只开 `onStart`」；用户知悉代价（子代理 100 轮预算里约 25 次规划调用，每次 = 一次完整模型调用）后仍选全开。
2. **角色 = 全部子代理**（`explore` / `coder` / `tester` / `eng-coder` / `eng-designer`）。
3. **呈现 = 透传 `meta`** —— 该选项经核实**不成立**（端侧前缀优先，见 §5），已在 §5 如实上报；用户随后裁定 **保持现状**（子代理规划进子代理块）。

同轮另裁：**生效面保持全通道**（含 `step` 分叉、`consult`、`escalate`，宽于提交选项里列的五角色）—— 用户知悉后决定不收窄。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

### 改了什么

| 文件 | 改动 |
|---|---|
| `thincoder-core/agent/planning-step.mjs` | `resolvePlanningConfig` 判据由 `if (depth !== 0 \|\| upstreamTurn) return null` 改为 `if (upstreamTurn) return null`；同轮改函数注释（形参 `depth` 保留以兼容调用方，已不参与判据） |
| `thincoder-core/agent/spawn-child.mjs` | `wrapChildCallbacks` 的 `onReasoning` 包装补上第二参：`mark((t, meta) => parentCallbacks.onReasoning(relayPrefix + t, meta))`；同轮改块注释 |
| `thincoder-core/config-defaults.mjs` | `planningNextMoves` 注释：生效面改为「三档主会话与全部子代理均生效，仅 plan 模式跳过」 |
| `thincoder-core/agent/turn-loop.mjs` | 第 101-103 行注释同步；第 509-510 行给 `passiveGraphGuard` 加注，说明它与规划步生效面不同 |
| `docs/core/design/AGENT-LOOP.md` | §7.3「配置面与默认节拍」改写生效面并记入代价；「流式呈现」条记入 meta 透传 |
| `docs/batches/2026-11-29-tiny-planning-step.test.mjs` | 第 26 行断言由「子代理 → null」更新为新行为；标题同步；新增「`depth:1` + `upstreamTurn` 仍为 null」的断言 |

### 验收读数

**① 基线探针（同组，改前 → 改后）**

| 探针 | 改前 | 改后 |
|---|---|---|
| `{ depth: 0 }` | 非 null | 非 null ✓ |
| `{ depth: 1 }` | **null** | **非 null** ✓ 本批目标 |
| `{ depth: 2 }` | 未测 | 非 null ✓ |
| `{ depth: 0, upstreamTurn: true }` | null | null ✓ |
| `{ depth: 1, upstreamTurn: true }` | 未测 | null ✓ |
| `planMode: true` | null | null ✓ |
| `enabled: false` | null | null ✓ |
| 无 `planningNextMoves` 键 | null | null ✓ |
| `wrapChildCallbacks` 的 meta | `["coder#1/chunk", undefined]` | `["coder#1/chunk", {phase:"planning",trigger:"start"}]` ✓ |

**② 既有测试对照（同一棵树，改动 stash 前后各跑一次同一命令）**

- 改前：`tests 44 · pass 35 · fail 9`
- 改后：`tests 44 · pass 35 · fail 9`
- **同一批 9 个失败，逐条相同** ⇒ 本批引入 **0 个新失败**。那 9 个是既有红（含两个直接断言 `planning-next-moves.md` 的提示词金标，而本批未碰该文件）。
- 唯一被本批改变结果的断言 = `tiny-planning-step.test.mjs:26`（专锁「子代理被排除」），已按新行为更新，属「改检查不改内容」。

**③ `node scripts/prompt-behavior-eval.mjs --self-test`** → `26/26 checks passed` ✓

**④ 一处被证伪的呈现假设（重要，须上报）**

用户裁定的第 3 项是「透传 meta，**进三端独立块**」。核实端侧后此项**不成立**：三端**都先判 relayPrefix、再判 phase** ——

| 端 | 消费点 | 优先级 |
|---|---|---|
| CLI | `thincoder-cli/src/tui/tool-events.mjs:140` | `if (routeSubReasoning(...)) return` 在 `meta?.phase === "planning"` 之前 |
| VSC | `thincoder-vscode/src/extension/panel-callbacks.mjs:190` | `if (relaySubagentContentChunk(...)) return` 在前 |
| desktop | `thincoder-desktop/src/main/agent-bridge.mjs:219-222` | 三元，`piece !== null` 优先 |

带 `coder#1/` 前缀的 chunk 在前缀分流那一步即被截走 ⇒ **meta 那一行从未被执行** ⇒ 补的 meta 透传对子代理呈现**零可见效果**。

**根因是本批在向用户提交选项时未先核端侧行为**，把一个不成立的选项描述成「推荐第一项」交给用户裁定。这是本批的过程缺陷，如实记下。

**处置**：`spawn-child.mjs` 那处改动**保留** —— 它客观修掉了「meta 被丢弃」，无回归风险（三端读 meta 都在前缀分流之后，子代理的 meta 到不了 phase 判定），且端侧将来若改为 phase 优先即自动生效。「子代理的规划呈现在哪个块」是**独立的呈现设计问题**（改优先级会让用户看不出是哪个子代理在规划，而子代理规划进子代理块语义上更贴切）——本批不改，留用户裁定。

### 落地核对：无

设计档 `AGENT-LOOP.md §7.3` 已同轮同步；未使任何其他档的陈述不再成立。

### 未做（及理由）

- **`turn-loop.mjs` 的 `passiveGraphGuard`** —— 第二条独立护栏（搜索后确定性未读包，不占模型轮），不在用户裁定的「规划步」范围内；行为未变，仅加注释区分两条机制。
- **端侧路由优先级** —— 见 ④ 的处置。

### 独立评审（id 39）响应与二次改动

评审 VERDICT: changes-required（🔴1 · 🟡2 · 🔵2）。逐条处置：

**#1 🔴（成立，本批过程缺陷）** —— 设计档 §7.3「流式呈现」条原写「子代理经 `wrapChildCallbacks` 透传第二参 `meta`，故其规划同样进独立块」，**与盘上行为相反**（端侧前缀优先，见本 §5「④」）。已回改为如实描述，并点名三端各自的优先级判据所在。**根因：核端侧之前先写了结论、核完又没回改** —— 等于用一句文档换绿色。

**#2 🟡（成立，已上抛用户裁）** —— 生效面实际含 `step` 分叉（`agent-tools/step.mjs`）、`consult`、`escalate`（共用 spawn 通道），**宽于**本批提交给用户的「五角色」选项，可能超出用户接受的成本口径。不擅自收窄 —— 收窄需新机制（按 `agent._role` 判据）。

**#3 🟡（成立，已补）** —— 核心主张「子代理真触发规划步」原缺执行读数。已补桩驱动测试并做阴性对照（见下）。

**#4 🔵（成立，已修）** —— `depth` 成死参。已删除解构项与唯一调用点的实参（`resolvePlanningConfig` 全仓仅 `turn-loop.mjs:104` 一处调用）。

**#5 🔵（成立，已补）** —— 原测试只锁 resolver 返回值。已补行为级断言。

#### 补的验收：桩驱动执行读数 + 阴性对照

新增临时单元测试 `docs/batches/2026-12-03-subagent-planning-step.test.mjs`（随本批走，收口时删除）。以本地 SSE mock 驱动 `runTurnLoop`，**同一棵树上 stash 前后各跑一次**：

| 断言 | 改动前（stash 后） | 改动后 |
|---|---|---|
| `depth:1` 子代理首轮：模型被调用 **2 次**（规划 + 执行） | ✖ 红 | ✔ 绿 |
| 首轮 `pickPlanningTrigger` = `"start"` | ✖ 红 | ✔ 绿 |
| `depth:1` + `upstreamTurn` 仍为 `null` | ✔ 绿 | ✔ 绿（锁「不该变的东西」） |
| `wrapChildCallbacks` 透传 `meta` | ✖ 红 | ✔ 绿 |

**改后 4/4 绿；改前 3 红 1 绿** ⇒ 断言非恒真，新行为被锁住，且「应保持」的边界同时成立。

#### 上文验收条目的补正

本 §5「④ 一处被证伪的呈现假设」与验收 ②③ 仍然成立；但「验收读数」当时**只有进程内纯函数探针**，其强度不足以支撑「子代理真会跑规划步」这一主张 —— 那是评审 #3 的实质缺口，现由上表的桩驱动读数补足。不回改上文，在此如实标注。

### 独立评审（id 40）第 2 轮响应

第 2 轮 VERDICT: changes-required，4 条**全 New** —— 都是第 1 轮修复的**残留面**（改了最先想到的那处、没改同一主张的另几处）：

**①🔴 需求档未同步** —— `docs/core/requirements/AGENT-LOOP.md` §2.5 原写「生效面限于主会话：子代理与计划模式不触发」。本批 §2「文档同步」只列了设计档，**漏了需求档**。已改为「三档主会话与全部子代理（含 `step` 分叉、`consult`、`escalate`）均开启；仅计划模式与子代理上行问询轮不触发」。

**②🔴 代码注释里的同句反向断言** —— `spawn-child.mjs` 块注释原写「补齐后三端按 `phase` 分流进独立块」—— 与我从设计档回改掉的那句**是同一句**，但当时只改了设计档、没改代码注释。已按设计档同措辞改写。

**③🟡 `config-defaults.mjs` 注释漏 `upstreamTurn`** —— 已补为「非 planMode、非子代理上行问询轮 `upstreamTurn` 时生效」。

**④🔵 测试不跨 spawn 入口 —— 未补，如实记下**：临时测试只锁到 `runTurnLoop` 一层，未驱动 `subagent-spawn.mjs` 全链。该跳（任务书的 config 真的到达子代理）当前证据是**代码级阅读**（`subagent-spawn.mjs:326-328` 的 `childConfig` 摊开 `parent.config.agent`），不是测试。补真 spawn 需驱动整条 spawn 链，成本高于本批收益，留用户决定是否另批。

**①②③ 与第 1 轮 #1 是同一类错**（只改最先想到的那一处，同一主张的另几处不动）—— 本批在这一点上连着犯了两次，记下。

### 独立评审（id 41）第 3 轮响应 —— 换方法

第 3 轮 VERDICT: changes-required（🔴1 · 🔵1，全 New）。**这是同一主张残留面的第三次**，本轮换方法：不再逐个改评审点出的处，而是**全仓 grep 出该主张的全部出现点，再逐处改**。

grep：`规划块|流向三端|Planning next moves」块|三端独立`（全仓）+ `Planning next moves`（`thincoder-core/` 全部 `.mjs`）。

| 处 | 原主张 | 处置 |
|---|---|---|
| `requirements/AGENT-LOOP.md` §2.5 | 「规划过程本身仅在三端专用规划块呈现」 | 改为「主会话进三端专用规划块；子代理进它自己的子代理块」 |
| `design/AGENT-LOOP.md` §7.3 引言 | 「统一呈现到三端独立的块」 | 加限定（主会话；子代理见「流式呈现」） |
| `agent/planning-step.mjs` 文件头 | 「实时流向三端独立块」 | 同上加限定 |
| `agent/turn-loop.mjs` 环内注释 | 「输出流向三端块」 | 同上加限定 |
| `agent/task-lifecycle.mjs` 的过滤函数注释 | 「避免原始 JSON 闪现到三端规划块」 | 改为「呈现面（主会话三端规划块 / 子代理块）」 |

复扫 `thincoder-core/` 全部 `.mjs`：余下 3 处提 `Planning next moves` 的（`config-defaults.mjs` 生效面注释 / `config.mjs` 配置归一 / `i18n.mjs` 状态文案）**均不涉及「呈现到哪个块」**，无残留。

**教训**：前三轮每轮只改「最先想到的那一处」，同一主张的另几处留着不动 —— 连着被评审抓三轮。本轮起改为「先 grep 列全，再逐处改」。

### 独立评审（id 43）第 5 轮响应 —— 统一措辞

第 5 轮 VERDICT: pass（🔴0 · 🟡0 · 🔵3）。三条 🔵**全是我自己改出来的文本不一致**：需求档 §2.5 同句两个括注自相矛盾（「再判 `phase`」 vs 「端侧不读 `phase`」）、`planning-step.mjs` 同档两套说法（文件头 vs `runPlanningStep` JSDoc）、`spawn-child.mjs` 的「与设计档 AGENT-LOOP.md §7.3 同措辞」是不可核的 parity 断言。

处置 = **统一为一套措辞**（照盘上三端实际顺序）：「先按 relay 前缀分流，前缀命中时读 `meta` 那一支不执行」。共 6 处：需求档 §2.5、`planning-step.mjs` 文件头与 `runPlanningStep` JSDoc、`spawn-child.mjs` 块注释（含删去「同措辞」）、设计档 §7.3；并删去两处绝对化的「端侧不读 `phase`」（`spawn-child.mjs` 与设计档），代以「与它自己的普通推理同一格」。

**这一轮修的仍是同一类错**：我把「不可核的 parity 断言」这类措辞改出多个变体，下一轮评审逐条抓出彼此矛盾。**「统一措辞」与「先 grep 列全」是同一件事的两半** —— 前者治「表述漂移」，后者治「漏改」。本批在这两点上连犯五次。

## §6 验证与收口（父代理）

## 收口

**收口 2026-12-03**：本批放开「子代理不跑规划步」的 depth 硬闸，并把子代理规划内容的 `meta` 透传到端侧。

### 最终交付

| 文件 | 改动 |
|---|---|
| `thincoder-core/agent/planning-step.mjs` | `resolvePlanningConfig` 判据由 `if (depth !== 0 || upstreamTurn) return null` 改为 `if (upstreamTurn) return null`；删除已成死参的 `depth` 解构项；注释同步 |
| `thincoder-core/agent/spawn-child.mjs` | `wrapChildCallbacks` 的 `onReasoning` 补上第二参 `meta`；块注释如实描述端侧优先级 |
| `thincoder-core/agent/turn-loop.mjs` | 调用点同步去除 `depth` 实参；两处注释更新（含给 `passiveGraphGuard` 加注区分生效面） |
| `thincoder-core/agent/task-lifecycle.mjs` | 一处注释措辞 |
| `thincoder-core/config-defaults.mjs` | `planningNextMoves` 注释同步生效面 |
| `docs/core/design/AGENT-LOOP.md` | §7.3 生效面、代价、呈现归属全部改写 |
| `docs/core/requirements/AGENT-LOOP.md` | §2.5 生效面与呈现面改写 |
| `docs/batches/2026-11-29-tiny-planning-step.test.mjs` | 一条专锁「子代理被排除」的断言按新行为更新（**别的批的测试文件：本批改其断言、不删它**） |

### 验证读数

- **桩驱动执行读数**（临时测试，本地 SSE mock 驱动 `runTurnLoop`）：`depth:1` 子代理首轮模型被调用 **2 次**（规划 + 执行）—— 改后 4/4 绿，**改前 3 红 1 绿**（阴性对照成立；该临时测试已按收口要求删去）
- **基线探针**：`depth:1` / `depth:2` 由 `null` → 非 null；`upstreamTurn` / `planMode` / `enabled:false` / 无键 四个探针逐字不变
- **既有测试对照**（同树 stash 前后各跑一次）：`tests 44 · pass 35 · fail 9`，**同一批 9 个既有红、逐条相同** ⇒ 本批引入 0 个新失败
- `prompt-behavior-eval --self-test` → **26/26**
- 独立评审 **5 轮**：changes-required → changes-required → changes-required → **pass** → **pass**；累计 15 条（🔴4 · 🟡3 · 🔵8），处置 14 条、1 条（测试不跨 spawn 入口）如实记未补

### 未做

- `turn-loop.mjs` 的 `passiveGraphGuard`（第二条独立护栏，不占模型轮）—— 不在用户裁定的「规划步」范围内，行为未变，仅加注释区分
- 临时测试不跨真实 spawn 入口（`subagent-spawn.mjs` 全链）—— 该跳证据是代码级阅读而非测试
- 端侧路由优先级不改（用户裁定保持现状）

### 残留风险

子代理每次派单多一轮规划模型调用（全开时 100 轮预算约 25 次）—— 这是用户知悉后选择的量级。规划步是否真的提高了子代理的图谱使用率，**本批没有答案**：它只接通了机制；效果要看后续日志侧的 `repo_graph` 调用频率变化。本批起因那个问题（「义务早已写在公共槽里、实测子代理仍 0 次」）至此有了机制层的一步，**但尚未验证它是否解决了那个问题**。

### 过程教训（本批最该记住的）

同一主张的出现点，本批**连犯五次「只改最先想到的那一处」**：第 1 轮改设计档、第 2 轮改代码注释、第 3 轮改需求档与另三处、第 4 轮改 jsdoc 与两处精度、第 5 轮统一 6 处措辞漂移。直到第 4 轮才换成「**先 grep 列全，再逐处改**」，第 5 轮又发现还需配上「**统一措辞**」。**改一个主张时，第一步该是找出它的全部出现点。**
