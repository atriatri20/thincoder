# 2026-12-05 · advisor-hint-briefing
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-05 · 来源 = 用户 2026-12-05 指令：评审后规划步应提醒模型向用户交代评审情况；裁定选 A（在 advisorHint 追加交代要求）。
> 台账 = #157「advisor-hint-briefing」（AGENT-LOOP · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-05
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 需求与设计（主 agent）

**要什么（用户原话精神）**：评审结论送达后，规划步要提醒模型把评审情况向用户交代——现在的 `advisorHint` 只说"逐条核实、判清真伪、不盲从返工"，模型核实完就直接往下干活，用户看不到"评审说了什么、哪些成立、哪些是误判或越界、各自怎么处置"。

**裁定**：用户选 A —— 只改 `advisorHint` 一处文案，同轮同步需求档与设计档。

**改动点（唯一）**：`thincoder-core/agent/planning-prompt.mjs` 的 `advisorHint`（`trigger === "advisor"` 分支）。在现行核实指令后追加交代要求。

**约束（设计档 §7.3 已定，不得违反）**：规划提示正文里**只允许出现 `repo_graph` 一个工具名**。新增句子不得含任何工具名（`advisor` / `question` / `timer` / `read` / `grep` 等一律不许），也不得要求模型提及"规划步/检查点"（`planning-runner.mjs` 注入前缀已禁止）。

**为什么放这里而不是别处**：
- `common.md` §语言旁不行 —— 那是全场景通用语言规则，评审交代是规划步 advisor 触发专属，放错层。
- 限定"只在交给下一步时"不行 —— 规划步只有触发原因，拿不到"本轮是否要交接"的可靠判据，容易漏。

**落点与措辞（定稿）**：在 `advisorHint` 现有句尾追加——「核实完成后，须在给用户的回复里交代这次评审的情况：评审类型、共几条发现、哪些成立、哪些是误判或越界、各自如何处置；不得只字不提或一笔带过。」

**判据**：
1. `advisorHint` 含交代要求句，且全句**不含任何工具名**。
2. 非 advisor 触发的规划提示**不出现**该句（其他触发键零污染）。
3. 需求档与设计档同轮写入对应条目。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/agent/planning-prompt.mjs` | 单点：`advisorHint` 分支尾部追加一句 |
| `docs/core/requirements/AGENT-LOOP.md` | §2.5 加一条评审交代要求 |
| `docs/core/design/AGENT-LOOP.md` | §7.3 的 `advisorHint` 描述加同一句 |

**不做**：不动 `TRIGGER_REASONS.advisor`（那是核实指令的正面）；不动 `planning-runner.mjs` 注入前缀；不动 `common.md`；不引入配置开关；不加重试或格式强制。

**库外**：B 类：无外部面（纯仓内文案与文档）。

**验收**：定向跑规划步相关单测；核 `advisorHint` 全文无工具名；核非 advisor 触发无该句。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔵 | New | 无发现；改动为 `advisorHint` 尾部一句交代要求，`planning-prompt.mjs` 的 `advisorHint`（`trigger === "advisor"` 分支） |

范围与判据（逐条核过）：
- 需求契合：`docs/core/requirements/AGENT-LOOP.md` §2.5 与 `docs/core/design/AGENT-LOOP.md` §7.3「场景提示与工具面」两处落点均与实现同五元口径，实现文本「评审类型、共几条发现、哪些成立、哪些是误判或越界、各自如何处置；不得只字不提或一笔带过」与两档逐项对齐。
- 约束：`planning-prompt.mjs` 的 `advisorHint` 全文无任何工具名，符合设计 §7.3「规划提示只声明 `repo_graph` 一个工具名」。
- 触发隔离：该句在 `trigger === "advisor"` 三分支内，非 advisor 触发的 hint 为空串，其他触发键零污染。
- 文档面：`doc_check(mode:"report")` 对两份改动档 = PASS（无悬空指针、无行号锚、无超长段）。
- 缺 find 项：代码三面同轮一致，无缺失调用方或后继改动。

VERDICT: pass
counts: 🔴 0 · 🟡 0 · 🔵 1（范围声明行，无缺陷）

### 轮次 2（主 agent）

| # | 严重度 | 状态 | 证据 |
|---|--------|------|------|
| 1 | 🔵 | New | 无缺陷记录：改动面 = `planning-prompt.mjs` 的 `advisorHint`（`trigger === "advisor"` 分支）；评审核过非 advisor 触发零污染、全句无工具名、与需求 §2.5 / 设计 §7.3 口径逐项对齐 |

**计数**：🔴 0 · 🟡 0 · 🔵 1（"无缺陷"记录，非待修项）

VERDICT: pass

## §4 用户批准（主 agent）

**验证读数（本会话轮实跑）**

- `node .tmp-hint-check.mjs`（临时探针，已删）：`advisor contains briefing: true`；`start / milestone / interval contains briefing: false`；`banned tool names in advisorHint: []`；`only repo_graph tool name: []`。即交代句只在 advisor 触发面出现、全句零违禁工具名。
- `node --test test/integration/tiny-mode.test.mjs` → `tests 7 / pass 7 / fail 0`（规划面装配无回归）。
- `doc_check gate`（target = `D:\teamcode\thincoder`）→ `DOC-CHECK GATE: PASS`。

**未覆盖**：`advisorHint` 无既有单测（探索已确认 `test/` 下 `advisorHint` 零命中），故本改为无护栏文案改动 —— 已用上述直接探针断言其行为（含/不含/零违禁名），此为本次唯一护栏，随批删除。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（主 agent）**

1. `thincoder-core/agent/planning-prompt.mjs` —— `advisorHint`（`trigger === "advisor"` 分支）尾部追加：`核实完成后，须在给用户的回复里交代这次评审的情况：评审类型、共几条发现、哪些成立、哪些是误判或越界、各自如何处置；不得只字不提或一笔带过。` 未动 `TRIGGER_REASONS.advisor`、未动 `planning-runner.mjs` 注入前缀。
2. `docs/core/design/AGENT-LOOP.md` §7.3「场景提示与工具面」—— `advisorHint` 描述补同一要求，并写明「用户由此看到评审发现与处置而非只见后续动作」。
3. `docs/core/requirements/AGENT-LOOP.md` §2.5 —— 在触发面段后补一段：评审结论送达时规划提示另要求交代评审情况，列明口径，并声明「交代内容落在回复正文，不属于提及内部规划步或检查点」「只走评审触发面」。

三面同轮改完（代码 + 设计档 + 需求档）。

## §6 验证与收口（父代理）

**收口记录（主 agent）**

用户 2026-12-05 指令：评审结论送达后，规划步要提醒模型向用户交代评审情况；裁定选 A（在 `advisorHint` 追加交代要求，同轮同步需求/设计档）。

已交付：
- `thincoder-core/agent/planning-prompt.mjs` —— `advisorHint` 追加交代要求句（含五元口径：评审类型、发现条数、成立/误判或越界、各自处置）。
- `docs/core/design/AGENT-LOOP.md` §7.3 —— `advisorHint` 描述同步。
- `docs/core/requirements/AGENT-LOOP.md` §2.5 —— 补评审交代要求段。

验证：探针断言交代句只在 advisor 触发面出现、全句零违禁工具名；`tiny-mode` 7/7；`doc_check gate` PASS；独立代码评审 `VERDICT: pass`（🔴0·🟡0·🔵1 无缺陷记录）。

未做/边界：不动 `TRIGGER_REASONS.advisor`、注入前缀、`common.md`；不引入开关；不加重试或格式强制。`advisorHint` 无既有单测覆盖，本次用随批临时探针断言，探针已删。

**not integration-test verified — the parent-side closeout run is the only integration-test run.**
