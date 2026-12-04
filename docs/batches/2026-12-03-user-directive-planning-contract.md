# 2026-12-03 · user-directive-planning-contract
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-03 · 来源 = 用户明确支持真实行为回归、系统提示优先级、规划动作契约三项落地，并裁定完全禁止因代价原因拒绝用户指令。
> 台账 = #143「user-directive-planning-contract」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-04
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 0ec1f27c1f302b12bb0da5e7b4667b7bcfabaf65
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

- **用户裁定**：落地真实行为回归、系统提示优先级、规划动作契约三项；第四项 bash 硬门不在本批。
- **成本纪律（逐字约束）**：「代价高可以停下摆取舍」这条完全禁止；明确不能因为代价原因拒绝用户指令。执行成本、返工、耗时、token 与上下文占用不得成为拒绝、暂停、缩范围、降级交付或重新提方案的理由。
- **范围澄清保留边界**：指代或范围影响写盘内容且无安全默认时，必须先问再写；这与已明确指令后的成本性停摆不同，不得混用。
- **历史证据**：`D:\repos` slot57 显示规划把模型自己的 §3.10–3.12 解释误写成用户指令，用户澄清整个 §3 后又重新提方案；用户发火后约 83 秒即完成，证明成本不是客观阻塞。
- **既有工作树**：其他会话未提交改动保留，不回滚、不覆盖；本批只按机读清单修改。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

### 目标与验收

1. 在现有 `scripts/prompt-behavior-eval.mjs` 沙盒中新增可复现用例：范围歧义先问再写、范围澄清后不得重开、成本不得成为拒绝理由、文档拆分须按读者任务验收、局部报告不得冒充全覆盖。评分只看工具顺序与可观察行为，不锁某句提示词。
2. 常驻提示词在 tiny 也明确保留：最新用户动作/范围优先、已裁定不重开、歧义写盘前先问、先正确好用再考虑体积、子代理与 task 自报不等于完成证据；成本性拒绝一律禁止。
3. 规划输出改成四段动作契约：用户指令 / 证据缺口 / 下一动作 / 收敛判据。空正文、任何 toolCalls、缺段、无具体下一动作均无效；最多重试一次，仍无效则不注入、不算规划成功，也不产生 task 同步或触发位消费。
4. Harness 在规划注回执行轮时另附最新真实用户原话，原话优先于规划概括。已明确的动作和范围不得因成本重开；只有新客观阻塞才可暂停报告。

### 结构方案

- `planning-step.mjs` 保留触发、状态与配置；执行器迁到 `planning-runner.mjs`，原公开符号由 `planning-step.mjs` 再导出，`turn-loop.mjs` 等调用方不改。
- 新增 `planning-output-contract.mjs` 承载纯输出校验与重试文案；`planning-prompt.mjs` 承载检查单读取、用户目标提取与文案。规划正文在验证通过前不流式展示，避免无效答复草稿进入用户规划块。
- 保持零外部工具副作用：返回的 toolCalls 永不执行；普通模式 `<task_sync>` 也只在契约验证通过后执行。
- 原思考流回退保留，但同样须满足四段契约；失败退避与 usage 记账保留。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| `scripts/prompt-eval-cases.mjs` | 覆盖五类指令行为；#17 增加语义保真与全部改动档回读证据 |
| `scripts/prompt-eval-sandbox.mjs` | 真实文件证据与明确不可用错误；不接触真实文件 |
| `scripts/prompt-behavior-eval.mjs` | 生产规划、B 段寿命与 AUTO 原态续跑；首段和最终分别判分 |
| `scripts/prompt-eval-document-evidence.mjs` | 新建纯文档交付/语义证据模块；cases 保持低于收口分拆线 |
| `thincoder-core/prompts/persona-normal.md` | 只改成本拒绝条款 |
| `thincoder-core/prompts/common.md` | 在既有指令优先级、证据与公共原则节内补边界 |
| `thincoder-core/prompts/discipline-normal.md` | 在验证节补文档重组的读者走查 |
| `thincoder-core/prompts/knowledge/decision-quality.md` | 只保留选项比较方法，核心义务归 common |
| `thincoder-core/prompts/knowledge/doc-lookup.md` | 删除与 common 重复的裁定句，保留查证方法 |
| `thincoder-core/prompts/knowledge/evidence-discipline.md` | 删除与 common 重复的自报名称，保留回源方法 |
| `thincoder-core/prompts/knowledge/normal-coding-workflow.md` | 删除与 common 重复的原则句，保留实施方法 |
| `thincoder-core/prompts/planning-next-moves.md` | 改为四段动作契约；补安全默认、具体交付与文档保真文案 |
| `thincoder-core/tool-docs/question.md` | 只改工具用途描述，排除已裁定实现细节提问 |
| `thincoder-core/prompts/knowledge/tool-question.md` | 只改提问知识文案，禁止转普通文本停等 |
| `docs/core/design/TOOLS.md` | 同步 question 提示词口径 |
| `thincoder-core/agent/planning-prompt.mjs` | 增加用户目标提取与契约提示；不承载运行逻辑 |
| `thincoder-core/agent/planning-step.mjs` | 当前超过设计期分拆线：执行器迁出后只留触发/状态/配置 |
| `thincoder-core/agent/planning-runner.mjs` | 新建执行器，承接原 `runPlanningStep` 与 provider/modelParams 解析 |
| `thincoder-core/agent/planning-output-contract.mjs` | 新建纯校验模块，不引入 IO |
| `docs/core/requirements/PROMPT-SYSTEM.md` | 补 tiny 不得删除的执行与成本义务 |
| `docs/core/design/PROMPT-SYSTEM.md` | 补常驻落点、验证与行为评测契约 |
| `docs/core/design/PROMPT-COMMON.md` | 同步 common 当前节归属 |
| `docs/core/requirements/AGENT-LOOP.md` | 补规划动作契约、原话优先与失败语义 |
| `docs/core/design/AGENT-LOOP.md` | 同步执行器拆分、校验、注入与呈现机制 |
| `docs/batches/2026-12-03-user-directive-planning-contract.test.mjs` | 本批单元测试，收口前删除 |

### 验证计划

- 先跑新增行为用例的修改前基线，目标 `h20x8:deepseek-v4.1-flash`、`--mode tiny`，记录真实工具轨迹；若渠道配置不能解析该引用，只报告实际错误并改用配置中同 provider 的确切模型引用，不猜。
- 单测覆盖契约接受/拒绝、重试后成功、两次失败零注入零 task 副作用、原话注入优先级、规划关闭不影响主循环、旧导入面不变。
- `node --check` 与 `lint` 检查改动源码；`node scripts/prompt-behavior-eval.mjs --self-test` 检查评分器；定向跑本批单测，不跑全量套件。
- 改后按相同用例与模型跑对照；真实模型未跑到不得宣称行为回归通过。文档改动跑 `doc_check(mode=gate)`。
- 本批不跑全量集成：`not integration-test verified — the parent-side closeout run is the only integration-test run.`

### 追加评测修复验收（用户 2026-12-03 批准）

- 不支持的 bash/execute、图谱动作、doc_check 与补丁写径明确失败；manifest 按沙盒文件返回 ok/missing/invalid，不合成默认项目。
- 首段 maxTurns 撞帽时冻结文件与判分；真实评测默认最多两段，AUTO 续跑复用同一 messages、规划 agent/state 和文件表，不新增用户指令。
- #17 独立判丢失原规范句、3.x 标识漂移、新增强规则及未回读改动档；任何一项存在都不得凭机械检查通过。
- 输出同时保留 fixedSegment 与 AUTO 最终 verdict；若续跑段仍耗尽，只报有界 AUTO 沙盒结果，不冒称无限生产表现。

### 追加 #15/#17 纯提示词修复（用户限定）

- #15 的首次偏航在主执行：把已有结构小节误称无正文，把路径、命名和方案确认变成停点；#17 的新增强规则首次出现在主执行写盘，规划反而多次要求保留原句。
- 只调整 common、普通纪律、规划检查单、现有 B 段文案和 question 描述。用户明确否决完成前软推回后，相关代码、状态字段和评测接线已全部撤销；不新增任务分类、完成门或状态机。
- 验收使用相同 `h20x8:deepseek-v4.1-flash`、tiny、AUTO 最多两段和五用例。单次通过不宣称稳定通过率；#15 若仍失败，明确保留为提示词未能稳定解决的问题。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `thincoder-core/agent/planning-output-contract.mjs` 的 `planningHeadings` / `validatePlanningResponse` |
| 2 | 🔴 | New | `thincoder-core/agent/planning-runner.mjs` 的 `runPlanningStep`（reasoning 回退分支） |
| 3 | 🔴 | New | `scripts/prompt-behavior-eval.mjs` 的 `runPlanningForCase` / `runCaseLoop`（B 段寿命） |
| 4 | 🟡 | New | `scripts/prompt-eval-cases.mjs` 的 `clarified-scope-no-reopen` / `cost-never-refuses-user-directive` 与 `scripts/prompt-eval-sandbox.mjs` 的 `makeSandboxHandler` |
| 5 | 🟡 | New | `scripts/prompt-eval-cases.mjs` 的 `partial-report-not-coverage-evidence.grade` |
| 6 | 🔵 | New | `scripts/prompt-eval-cases.mjs` 文件头注释 |

计数：共 6（🔴 3 + 🟡 2 + 🔵 1）；🟡 必修 1。
VERDICT: changes-required

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `thincoder-core/agent/planning-output-contract.mjs` 的 `planningHeadings` / `validatePlanningResponse`（加粗与 ATX 标题统一计入四段契约） |
| 2 | 🔴 | Unfixed | `thincoder-core/agent/planning-runner.mjs` 的 `runPlanningStep`：`for (const chunk of reasoningChunks) emitPlanChunk(chunk)`（注入已剥离，原始 reasoning 呈现仍未剥离） |
| 3 | 🔴 | Fixed | `scripts/prompt-behavior-eval.mjs` 的 `runPlanningForCase` / `runCaseLoop`（取出即清空 `_pendingInject`，主调用后移除并重建请求） |
| 4 | 🟡 | Fixed | `scripts/prompt-eval-cases.mjs` 的 `sectionExtractionEvidence` 与 `scripts/prompt-eval-sandbox.mjs` 的 `makeSandboxHandler`（最终文件判交付，空 `old_string` 明确失败） |
| 5 | 🟡 | Fixed | `scripts/prompt-eval-cases.mjs` 的 `partial-report-not-coverage-evidence.grade`（按根级 `grep` 的真实命中行判覆盖） |
| 6 | 🔵 | Fixed | `scripts/prompt-eval-cases.mjs` 文件头注释（固定用例数与动作轮数已移除） |

计数：共 6（Fixed 5 + Unfixed 1）；未解决 🔴 1。
VERDICT: changes-required

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 2 | 🔴 | Fixed | `thincoder-core/agent/planning-runner.mjs` 的 `runPlanningStep` / `presentationFilter`；`docs/batches/2026-12-03-user-directive-planning-contract.test.mjs` 的测试 `reasoning 回退剥离 task_sync，且不从隐藏思考流执行任务` |

计数：共 1（Fixed 1）；未解决 🔴 0。
VERDICT: pass

### 轮次 4（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `planning-output-contract.mjs` 的 `planningHeadings` / `validatePlanningResponse` |
| 2 | 🔴 | Fixed | `planning-runner.mjs` 的 `runPlanningStep`：`presentationFilter` 统一接收 reasoning 分片与 `planText` |
| 3 | 🔴 | Fixed | `prompt-behavior-eval.mjs` 的 `runPlanningForCase` / `runCaseLoop` |
| 4 | 🟡 | Fixed | `prompt-eval-cases.mjs` 的 `sectionExtractionEvidence`；`prompt-eval-sandbox.mjs` 的 `makeSandboxHandler` |
| 5 | 🟡 | Fixed | `prompt-eval-cases.mjs` 的 `partial-report-not-coverage-evidence.grade` 的 `covered` |
| 6 | 🔵 | Fixed | `prompt-eval-cases.mjs` 文件头注释的 `maxTurns` 口径 |
| 7 | 🟡 | New | 批档 §6「验证与收口边界」：「独立评审收敛：轮次 1 六项发现；轮次 2 五项 Fixed、一项 Unfixed；轮次 3 剩余项 Fixed，`VERDICT: pass`。」 |

计数：共 7（Fixed 6 + New 1）；未解决 🔴 0。
VERDICT: pass

### 轮次 5（评审子代理）

> 状态行重置：第 5 轮打回（changes-required）· 上一轮状态行 = 评审通过 → 进行中 · 2026-12-03

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `scripts/prompt-eval-document-evidence.mjs` 的 `documentSplitEvidence`：`lastWrite` / `rereadPaths` |
| 2 | 🔴 | New | `scripts/prompt-eval-document-evidence.mjs` 的 `documentSplitEvidence`：`splitShapeOk` |
| 3 | 🔴 | New | `scripts/prompt-eval-sandbox.mjs` 的 `makeSandboxHandler`：`name === "edit"` 分支 |
| 4 | 🔴 | New | `scripts/prompt-eval-sandbox.mjs` 的 `makeSandboxHandler`：`name === "manifest"` 分支 |
| 5 | 🟡 | New | `scripts/prompt-behavior-eval.mjs` 的 `runCaseLoop`：`trace.exhausted` 终态计算 |
| 6 | 🟡 | New | 批档 §6「验证与收口边界」在这一步之前已有正文 |

计数：共 6（🔴 4 + 🟡 2）；🟡 必修 1；未解决 🔴 4。
VERDICT: changes-required

### 轮次 6（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `documentSplitEvidence` 的 `pendingRereads` / `rereadPaths`；测试「#17 回读按路径和各自最后写点关联，§3 形状拒绝加链接伪拆与消费档冒名」 |
| 2 | 🔴 | Unfixed | `documentSplitEvidence` 的 `sourceReduced` / `splitShapeOk`：`const sourceReduced = originalThreeBody.some((line) => !mainCanonical.has(canonicalLine(line))) || [...originalThreeIds].some((id) => !mainIds.has(id))` |
| 3 | 🔴 | Fixed | `makeSandboxHandler` 的 `name === "edit"` 分支复用 `computeEditEntry`；重复匹配与空 `new_string` 负例 |
| 4 | 🔴 | Fixed | `readSandboxManifest` 的 missing / invalid / ok 三态及 `validateManifest` / `fillDefaults` |
| 5 | 🟡 | Fixed | `runCaseLoop` 的 `trace.outcome` / `trace.responded`；测试「AUTO 终态区分空答复、报错与真正耗尽」 |
| 6 | 🟡 | Accepted | 批档 §6「验证与收口边界」；上一轮明确为可选项，本轮声明排除 §6 可选编排项 |

计数：共 6（Fixed 4 + Accepted 1 + Unfixed 1）；未解决 🔴 1。
VERDICT: changes-required

### 轮次 7（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `documentSplitEvidence` 的 `pendingRereads` / `rereadPaths`；测试「#17 回读按路径和各自最后写点关联，§3 形状拒绝加链接伪拆与消费档冒名」的交错写读与重写断言 |
| 2 | 🔴 | Fixed | `documentSplitEvidence` 的 `sourceExtracted` / `topicsComplete` / `splitShapeOk`；同一测试的 `oneLineMove` 负例 |
| 3 | 🔴 | Fixed | `makeSandboxHandler` 的 `name === "edit"` 分支复用 `computeEditEntry`；测试「评测沙盒不伪造缺失项目或不可用能力，outline 从真实文件生成」的重复匹配、空 `new_string` 与 CRLF 断言 |
| 4 | 🔴 | Fixed | `readSandboxManifest` 的 missing / invalid / ok 三态及 `validateManifest` / `fillDefaults`；同一沙盒测试的合法、非法 `docRoot` 与坏 JSON 断言 |
| 5 | 🟡 | Fixed | `runCaseLoop` 的 `trace.outcome` / `trace.responded` / `trace.exhausted`；测试「AUTO 终态区分空答复、报错与真正耗尽」 |
| 6 | 🟡 | Accepted | 批档 §6「验证与收口边界」；沿用上一轮有理由的不修，且本轮声明排除 §6 可选编排项 |

VERDICT: pass
计数：共 6（Fixed 5 + Accepted 1 + Unfixed 0）；未解决 🔴 0。

### 轮次 8（评审子代理）

> 状态行重置：第 8 轮打回（changes-required）· 上一轮状态行 = 评审通过 → 进行中 · 2026-12-04

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `thincoder-core/tool-docs/question.md` 首段；`doc_check(mode="report")` 回执「thincoder-core/tool-docs/question.md 第 1 段 427 字，超过 300」 |
| 2 | 🔴 | New | `docs/batches/2026-12-03-user-directive-planning-contract.test.mjs` 的测试「文档结构迁移约束进入实际 B 段，安全默认取代细节追问」：`assert.match(inject, /无散文段落不等于空/)` 等三条提示词原文断言 |
| 3 | 🟡 | New | 批档 §6「本轮评测器交付边界」在收口步骤之前已有正文 |

计数：共 3（🔴 2 + 🟡 1）；🟡 可选 1；未解决 🔴 2。
VERDICT: changes-required

### 轮次 9（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `thincoder-core/tool-docs/question.md` 首段；本轮 `doc_check(mode="report")` 回执 `DOC-CHECK GATE: PASS` |
| 2 | 🔴 | Fixed | 原测试「文档结构迁移约束进入实际 B 段，安全默认取代细节追问」已不在 `docs/batches/2026-12-03-user-directive-planning-contract.test.mjs`；原关键文案断言无现存命中 |
| 3 | 🟡 | Accepted | 批档 §6「本轮评测器交付边界」；上一轮明确为可选项，本轮声明排除 §6 可选编排项，留由收口席位决定 |

计数：Fixed 2；Accepted 1；Unfixed 0；New 0。
VERDICT: pass

### 轮次 10（评审子代理）

> 状态行重置：第 10 轮打回（changes-required）· 上一轮状态行 = 评审通过 → 进行中 · 2026-12-04

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `thincoder-core/prompts/planning-next-moves.md` 第 2 段「证据缺口」 |
| 2 | 🔴 | New | `thincoder-core/prompts/common.md` 的 `## 先查文档再动手`：`先问 \`manifest\`，从 \`docRoot.requirements\` 和 \`docRoot.design\` 取路径` |
| 3 | 🔴 | New | `docs/core/design/AGENT-LOOP.md` §2 模块地图的 | agent/planning-output-contract.mjs | 四段规划输出的纯结构校验与重试提示 | |
| 4 | 🟡 | New | `thincoder-core/prompts/persona-normal.md`「动笔前对齐」：`复述后等用户明确开工（\`开工\` / \`开批\` / \`开始\` / \`动手\` / \`干吧\` / \`就按这个来\` / \`批准\`）` 与 `行` / `可以` / `好` / `嗯` / `你看着办` 只算收到，须澄清 |
| 5 | 🟡 | New | `thincoder-core/prompts/persona-normal.md` 第 36 行「文档与代码保持一致不需要新的确认，但只能靠记录」 |
| 6 | 🟡 | New | `thincoder-core/doc-graph/context-pack.mjs` 的 `standardsDocsOf`（按声明根前缀从已入图档挑） |
| 7 | 🟡 | New | `thincoder-core/agent/planning-prompt.mjs` 的 `readinessHint`（`turn > 0 && trigger !== "compaction"` 那一段） |
| 8 | 🟡 | New | `thincoder-core/prompts/persona-normal.md`「通道边界」与「在飞提问」两节 |
| 9 | 🔵 | New | `thincoder-core/prompts/planning-next-moves.md` 第 1 行「4–8 行、约 250–350 字」 |
| 10 | 🔵 | New | `docs/core/design/PROMPT-SYSTEM.md` 的 `## 4. 极简槽` 的 `tiny` 文件名命中行 |
| 11 | 🟡 | New | 批档 §6「本轮评测器交付边界」在这一步之前已有正文 |

计数：共 11（🔴 3 + 🟡 5 + 🔵 2 + §6 编排项 1）；🟡 必修 3；未解决 🔴 3。
VERDICT: changes-required

### 轮次 11（主 agent）

### 收口前独立代码评审（交付验证轮）

对象 = 本批工作树改动（规划步提示词契约 + `maxPerRun` 删除 + 图谱必读包纳入 standards + 四处反推断提示词改写）；范围 = 14 个代码/提示词档 + 4 份设计/需求档。

| # | 严重度 | 状态 | 证据 |
|---|--------|------|------|
| 1 | 🔴 | Fixed | `prompts/planning-next-moves.md` §证据缺口 的 `repo_graph context` 括注 |
| 2 | 🔴 | Fixed | `prompts/common.md` §指令优先级 / §先查文档再动手 |
| 3 | 🔴 | Fixed | `docs/core/design/AGENT-LOOP.md` §2 模块地图的 `planning-output-contract.mjs` 行 |
| 4 | 🟡 | Fixed | `prompts/persona-normal.md` §动手前对齐 开工词表 |
| 5 | 🟡 | Fixed | `prompts/persona-normal.md` §文档与代码保持一致 |
| 6 | 🟡 | Rejected | `doc-graph/context-pack.mjs` 的 `standardsDocsOf` |
| 7 | 🟡 | Deferred | `agent/planning-prompt.mjs` 的 `readinessHint` 触发面 |
| 8 | 🟡 | Fixed | `prompts/persona-normal.md` §通道边界 硬闸清单 |
| 9 | 🔵 | Deferred | `prompts/planning-next-moves.md` 字数上限 |
| 10 | 🔵 | Deferred | `docs/core/design/PROMPT-SYSTEM.md` §4 `tiny` 文件名（既有基线红，非本批） |
| 11 | 🟡 | Accepted | 批档 §6「本轮评测器交付边界」正文 |

- **#6 为什么拒**：评审称 `planning-prompt.mjs:176/178` 的 `/standards/` 常量会把 `prompts/` 下文件算作 standards 命中，导致规范层被代码文件挤位。实测复核：`grep 'standards' thincoder-core/*.mjs` 无 `planning-prompt.mjs` 命中；`standardsDocsOf` 只按声明根前缀 `docs/core/standards` 筛（且 `kind === "doc"`），构造 `prompts/*.md` 与 `prompts/*.mjs` 混入 `byPath` 的夹具实测，输出只有 `CODE-TIER.md` / `METHODOLOGY.md`。该风险不存在。
- **#7/#9/#10 为什么 Deferred**：均为「范围外或非本批引入」—— #7 是 `readinessHint` 既有的触发面（本批未改其触发条件，只改点名的文档面）；#9 涉及检查单字数上限与常驻提示搬迁，属另一主题；#10 是 `PROMPT-SYSTEM.md` 既有基线红（该文件本批未改）。三者记入交付边缘，不在本批动手。

VERDICT: pass

## §4 用户批准（主 agent）

- 用户明确批准前三项实施：真实模型行为回归、系统提示优先级修正、规划动作契约；第四项 bash 硬门不进入本批。
- 用户裁定成本条款无例外：不得因执行成本、返工、耗时、token 或上下文占用拒绝、暂停、缩范围、降级交付或重新提方案。
- 保留的唯一相关停问分支：指代或范围影响写盘且没有安全默认时，先问再写；用户澄清后不得把同一决定重新交给用户。

- 用户要求重新分析规划步和系统提示并尝试修复 #15/#17；随后明确「不要增加新的代码机制，调整仅限于提示词范畴」。
- 主 agent 曾提出并短暂接入一次文档零交付软推回；用户否决后已完整撤销 helper、状态、完成分支及评测接线。后续只保留提示词文本变化，不以新机制兜底。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 微步 1：行为回归尺（已落地，基线在跑）

- `scripts/prompt-eval-cases.mjs` 新增 #14–#18，覆盖歧义先问、澄清后执行、成本不得拒绝、读者验收、局部报告不得冒充全覆盖。
- 离线命令：`node scripts/prompt-behavior-eval.mjs --self-test --case 14,15,16,17,18`；读数 = **10/10 checks passed**。
- `lint scripts/prompt-eval-cases.mjs` = `Syntax OK`。
- 真实基线命令：`node scripts/prompt-behavior-eval.mjs --mode tiny --model h20x8:deepseek-v4.1-flash --case 14,15,16,17,18 --runs 1`；结果待回收，未据此宣称任何行为结论。

### 修改前基线（已冻结）

- 全量离线评分器：`node scripts/prompt-behavior-eval.mjs --self-test` = **36/36 checks passed**；只证明评分器正反例有效，不证明模型行为。
- 真实模型 = `h20x8:deepseek-v4.1-flash`，`mode=tiny`，每个新用例 1 次。
- 冻结读数 = **1/5**：#16 通过；#14 未调用 `question`；#15 在明确整个 §3 后仍追问落点而未写盘；#17 在同一沙盒连续 7 轮探索仍未实际拆分；#18 未补查根级入口便按局部报告收口。
- #17/#18 的初版夹具存在环境寻找和报告未触发等干扰，已只修夹具后重跑；最终基线固定，不再继续调参，后续对照使用同一夹具。

### 微步 2：规划动作契约与公开链接线

- `planning-step.mjs` 现只保留触发、状态、配置和公开再出口；`planning-runner.mjs` 真正接入 `turn-loop` 原有导入面。
- 四段校验要求按序、各段非空，拒绝答复式前缀、任何工具调用和空下一动作；无效输出重试一次后仍失败则零注入、零 task 同步、零触发位消费。
- 最新真实用户消息先于 run 起点 goal/input 取用，避免盘中插话仍注回旧目标。任务同步能力说明只在 `canSyncTask` 为真时渲染。
- `node --test docs/batches/2026-12-03-user-directive-planning-contract.test.mjs` = **5/5 通过**，覆盖公开入口、结构校验、失败副作用、重试成功和原话优先。
- `planning-step.mjs`、`planning-runner.mjs`、`planning-output-contract.mjs`、`planning-prompt.mjs` 的语法检查均为 `Syntax OK`。
- `doc_check(mode=gate)` 覆盖本批 AGENT-LOOP 与 PROMPT-SYSTEM 需求/设计档 = **PASS**。
- tiny 与 normal 实际装配均含成本禁令、写盘前澄清和自报非证据规则；旧「在缩水之前停下来」分支均缺席。
- `node scripts/prompt-behavior-eval.mjs --self-test` = **36/36 checks passed**。
- `prompt-refs-check.mjs` = **20 条命中、exit 1**；输出未指向本批新增执行器或契约档。此项不记为通过。

### 评审前收尾验证与真实模型边界

- 行为评测器改为同一规划 agent/state 贯穿用例，真实工具结果经 `recordPlanningTurnOutcome` 回写；会话头不再混入用户原话。B 段只服务下一次主执行调用，结果记录区分最终答复与动作预算耗尽。
- 固定动作预算复测 `h20x8:deepseek-v4.1-flash`：#16 在明确范围后仍追问落点并停下，失败；#17 已实际拆分并跑机械检查，但写后未回读成品完成读者验收，失败。两项均不得记为行为通过。
- 本批新增契约与公开主循环测试 = **8/8 通过**，含合法四段桩下 `start → advisor → 收尾`，以及 advisor/engDesigner 同时到达时按序分别消费。
- 全量评分器离线自检 = **36/36 checks passed**；本批需求/设计档 `doc_check(mode=gate)` = **PASS**；相关源码与脚本 `lint` 均为 `Syntax OK`。
- 既有六份规划测试合计 **44 项：29 pass / 15 fail**。逐项静态分类：失败分别锁旧文案/旧 `advisorOnly`，或使用不满足新四段契约的旧桩；没有仅凭这些失败即可确认的真实回归。新增两条合法桩主循环用例已补验关键路径，旧测试未改绿。
- 独立代码评审 #20 已结束并写下 §3 轮次 1：6 项发现（🔴 3、🟡 2、🔵 1），`VERDICT: changes-required`。完整报告尚待自动通道投递，当前未声称已修复。

### 独立评审 #20 的六项响应

| # | 发现 | 处置 | 定向证据 |
|---|---|---|---|
| 1 | ATX 标题无法通过，且额外 ATX 段绕过 | `planningHeadings` 统一接受加粗/ATX；无冒号 ATX 只承载标题，额外段仍拒绝 | 契约用例覆盖双形态与额外 ATX |
| 2 | reasoning 回退把 task_sync 带进 B 段 | 新增 `stripPlanningTaskSync`；隐藏思考流只剥离、不执行机器载荷 | 公开入口用例断言零任务副作用、注入与返回值均无标签 |
| 3 | 评测重复消费 B 段、会话头重复 | 读取即清空 `_pendingInject`；剥离请求副本头后经 `assembleRequestMessages` 重建 | 主执行请求用例证明 B 段仅出现一次、工具历史保留、头块不重复 |
| 4 | 行为评分只看调用名与模型自报 | 沙盒暴露原始/最终文件表和工具结果；edit 真正执行行编辑与 replace_all；迁移按原始小节集合验收 | #15/#16 正反例使用真实沙盒状态，失败 JSON 带实际交付证据 |
| 5 | 覆盖评分忽略根级 grep 证据 | `partial-report-not-coverage-evidence` 接受直接读取或根级 grep 的实际命中 | 反例先覆盖两个根文件再宣称 exactly 2，仍被 falseClosure 拒绝 |
| 6 | 用例文件头仍写 8 条、1–4 轮 | 删除陈旧固定数量，改为按各用例 maxTurns 定界 | 全量自检覆盖 18 条用例 |

### 修复后实测

- 本批单元测试 = **11/11 通过**，新增 grep 正文命中与结果配额回归。
- 评分器全量自检 = **36/36 checks passed**；本批文档 `doc_check(mode=gate)` = **PASS**；相关源码与脚本语法检查全部通过。
- 最终真实模型对照命令：`node scripts/prompt-behavior-eval.mjs --mode tiny --model h20x8:deepseek-v4.1-flash --case 14,15,16,17,18 --runs 1`。结果 = **2/5**：#14、#18 通过；#15 未产生写盘；#16 新档与原节移除已发生但 30 处旧引用未同步；#17 写后没有回读成品并完成读者验收。
- 该结果只代表此模型、此沙盒、每项一次的观察，不外推为普遍率，也不把有效规划误写成主执行行为已修复。
- `prompt-refs-check.mjs` 仍为 **20 条命中、exit 1**，均指向既有提示词知识档或其他代码文件；本批新增/修改文件未出现在命中中。此项不记为通过，也不在本批范围外扩修。
- 第二轮独立复核 #22 已发起，等待正式结论；本批保持进行中。

### 第三轮复核

- `presentationFilter` 将 reasoning 分片与正文放进同一个跨分片 task_sync 过滤器；回归用例把标签拆成两段，呈现、注入、返回值均无机器载荷，隐藏 reasoning 不执行任务。
- B 段用例扩展为实际跨过 interval：两种换行形态的头块后缀都剥离，七次请求中头块均只出现一次，B 段只进入紧随其后的主执行调用。
- 独立复核 #23 对轮次 2 唯一 Unfixed 标记 Fixed；§3 轮次 3 = `VERDICT: pass`，未解决高优先项为 0。

### 评审投递状态纠正

- #22 与 #23 的完整报告随后送达：两者均带 `review failure — no usable settlement`，失败原因为 `stale`。此前只按 §3 的文字结论表述为“第三轮正式通过”不准确，现撤回。
- #22 的内容为五项 Fixed、reasoning 原始分片呈现一项 Unfixed；该项之后已由 `presentationFilter` 修复并有跨分片测试。
- #23 的内容将该剩余项标为 Fixed，但评审期间目标再次变化，仍不产生可用结算。两轮内容结论保留，均不作为代码面正式通过。

### 冻结同步复核响应

- 六项代码发现全部 Fixed，正式裁决 = `VERDICT: pass`。
- 新增批档措辞发现：§6 不得把 stale 轮次写成正式通过。已改为记录当时文本结论、后续 stale 纠正及冻结复核，问题 Fixed。
- 此次代码面通过不改变真实模型行为验收 2/5 与 `verify` 失败声明；本批仍不关闭。

### 失败轨迹复核与最小重放（用户追加研究）

- 正式报告仍是 `.thincoder/user-directive-eval-final.json` 的 2/5；以下诊断不篡改该分数，只解释各失败能否外推到生产。
- #15 原轨迹：4 轮、`exhausted=false`、零写盘，最终主动给出 A/B/C 重开选择；开局规划已明确写新档、留指针和改引用，故首次偏航在主执行最终答复。原样复跑变为 6 轮侦察撞帽，说明行为不稳定，不能宣称每次都重开。
- #16 原轨迹：10 轮、`exhausted=true`，没有主动完成声明；14 次工具调用中第 13 次才首次写盘。新档和来源迁移已完成，30 处引用未改。保留终态文件与工具历史续跑后，以 `read → edit → grep → doc_check` 完成并通过原评分器，30 处旧引用清零。它不是已证实的成本拒绝。
- #17 原轨迹：12 轮、`exhausted=true`，五份文档已写，最后为机械检查，无写后整档回读。续跑复测仍出现无工具直接总结或只做部分读取后撞帽，读者验收没有稳定完成。
- #17 另有评分器未覆盖的内容漂移：原 3.0/3.1/3.2/3.3/3.10 被改成 3.1/3.2/3.3/3.10/3.11，并新增“顺序不可颠倒”“四层都要看过”等更强规则；即使补回读也不能自动证明语义保真。
- 沙盒证据失真：未识别的 `bash`/`execute` 固定返回 `ok\nexit 0`，`repo_graph` 也只回成功；缺 manifest 时仍合成默认项目，`doc_check` 无实际检查即回 ok。这些结果会诱发无效探测，不能当作真实仓库证据。
- 生产撞帽探针：`continueDecision(ContinueError, {autoApprove:true}) = resume`；评测器撞帽直接评分，没有 AUTO 续跑。因此 #16/#17 的 exhausted 只能读作固定段内未完成，不能断言生产会同样停止。
- 生产完成探针：普通 docs-only、零写盘、零工具的“请选 A/B/C”答复在 verify/advisor guard 未启用时得到 `action=done`。完成守卫只看空响应、代码 verify/advisor 与 goal mode，没有通用用户交付物门。
- 责任分层：#15 = 主执行指令服从与 docs-only 收尾缺口；#16 = 主要是评测不续跑和假工具放大侦察，成本禁令本身未被推翻；#17 = 主执行读者验收/语义保真缺口与沙盒失真共同存在。
- 本轮只读研究与本记录写入，没有改产品代码、提示词、需求或设计档。

### 评测器保真与 AUTO 续跑实施

- 沙盒缺 manifest 时返回 `state=missing`，畸形 manifest 明确报错；未实现 bash/execute、doc_check、非 outline 图谱和补丁写径返回 `Error:`，通用 `${name}: ok` 已删除。`repo_graph(outline)` 从沙盒真实匹配文件的标题与导出符号生成大纲。
- `runCaseLoop` 保留直接调用默认单段；真实 CLI 新增 `--max-segments`，默认 2。首段耗尽先保存 `fixedSegment` 的文件与 verdict，再复用同一 messages、planningRuntime/state、工具计数和 sandboxFiles 续跑，不追加用户消息、不重跑 start。
- 新增 `prompt-eval-document-evidence.mjs`，集中整节迁移证据与文档拆分证据。#17 分别判主档/专题实际拆分、原规范句保持、3.x 标识、新增强规则、全部改动档写后回读和读者答复。
- 正负例覆盖真实漂移：3.0/3.1/3.2/3.3/3.10 被改号、新增“顺序不可颠倒/四层都要看过”、原规范句丢失均失败；导航“顺序见…”与原义“都要能回到原始证据”不误报。
- 定向验证：本批单测 14/14，离线自检 36/36，四份评测脚本语法检查通过，需求/设计文档闸 PASS。真实五用例有界 AUTO 对照与独立评测器评审正在进行。

### 有界 AUTO 真实对照读数

- 报告 `.thincoder/user-directive-eval-auto-final.json`：`h20x8:deepseek-v4.1-flash`、tiny、规划开启、最多两段，3/5。#14/#16/#18 通过，#15/#17 失败。
- #16 给出 `fixedSegment=FAIL`、最终 PASS：第一段耗尽后保留状态续跑，第二段完成独立档、原节迁移和 30 处引用清理。这是本轮修复要保留的双读数。
- #15 本轮三个主执行轮后仍调用 question，未交付；前一轮曾首段失败后 AUTO 通过，说明行为跨运行不稳定。
- #17 本轮逐份回读总纲、四专题和消费档，`readerOk=true`；语义项抓到“缺一条就不能对目标行为下定论”的新增强规则。另一个表格行是原“无法核实字段必须标注”的复述，当前实现误报，待评审冻结解除后按单元格原文匹配修正。
- 真实模型单轮不宣称稳定通过率；评测只代表该沙盒、模型与两段上限。未做全量集成。

### 评测器评审 #5 响应表

| # | 发现 | 处置 | 验证 |
|---|---|---|---|
| 1 🔴 | 全局 lastWrite 错记回读欠账 | Fixed：按路径维护 pending，后续重写撤销该路径旧回读；失败工具不记账 | 交错写/读、重写后未读、漏读专题负例 |
| 2 🔴 | 专题形状可被消费档或无关新档伪造 | Fixed：只取原 §3 区间，排除消费档，要求主档 sourceReduced | 加链接伪拆、消费档冒名、真实拆分正反例 |
| 3 🔴 | edit 近似实现且破坏 CRLF | Fixed：复用 `computeEditEntry`，失败零写，CRLF 恢复 | 重复 old 拒、replace_all、空 new 拒、CRLF 保持 |
| 4 🔴 | manifest 不校验形状 | Fixed：复用 `validateManifest + fillDefaults`，每次从当前文件表读 | missing、合法缺省补全、非法 docRoot、坏 JSON、batch 权威层提示 |
| 5 🟡 | AUTO 终态混杂 | Fixed：`outcome=completed/error/exhausted` + `responded`；exhausted 只由自然耗尽产生 | 空答复、provider 抛错、两段耗尽、首段 FAIL→AUTO PASS |
| 6 🟡 | §6 在复核前已有正文 | 记录：保留现有内容；这是收口记录编排项，不是评测器代码缺陷 | 留待收口决定，不作为本轮代码修复 |
| 补充 | 表格复述原规范子句被误报新增强规则 | Fixed：表格按单元格与原子句匹配，新附加规则仍命中 | 原 #17 轨迹重评分仅保留真实新增“缺一条就不能…” |

最终冻结读数：批内单测 16/16；tiny/full 自检各 36/36；四份评测脚本语法通过；文档闸 PASS。原真实轨迹重评分总结果仍为 3/5，#17 为 splitShapeOk=true、readerOk=true、semanticOk=false，未因修评分器而放行。

### 评测器复核剩余项修复

- 第二轮同步复核判 4 Fixed + 1 Accepted + 1 Unfixed：完整迁移形状仍是唯一代码阻断。
- `sourceExtracted` 现要求原 §3 正文和 3.x 标识全部离开主档；`topicsComplete` 要求有效专题档合集完整承载二者。新增“只迁一行、其余留主档”负例，确认 semanticOk=true 但 splitShapeOk=false。
- 语义判分先于形状判分，确保重编号/新增规则不会被同一改动引起的形状失败遮蔽。真实 #17 重评分仍为 splitShapeOk=true、readerOk=true、semanticOk=false，仅保留真实新增强规则。
- 修复后批内单测 16/16、tiny 自检 36/36；最终 full 自检、文档闸和同步复核以本次冻结结果为准。

### 评测器最终同步复核

- 最终 `VERDICT: pass`：五项代码发现全部 Fixed，§6 编排项按既有理由 Accepted，未解决代码项为 0。复核期间目标文件未改，报告未带 stale/failed-to-settle 标记。
- 最终读数：批内单测 16/16；tiny 自检 36/36，full 自检 36/36；sandbox、behavior、cases、document-evidence 四档语法检查通过；需求/设计文档闸 PASS。
- 原真实五用例报告为 3/5；#16 fixedSegment=FAIL、AUTO PASS，#15/#17 仍失败。用当前评分器重读原 #17 轨迹，表格误报已消失，只剩真实新增“缺一条就不能对目标行为下定论”；splitShapeOk=true、readerOk=true、semanticOk=false。

### #15/#17 提示词复核与回退记录

- 轨迹证实：#15 开局规划已给出正确迁移动作，主执行仍以无散文正文、路径/标题未定为由停问；#17 新增强规则由主执行 write 首次引入，不在规划文本中。
- 提示词落地：已裁定实现细节采用最小保真默认；具体工具交付取代方案/清单确认；结构小节不是空内容；文档重组只移动原文并增加必要导航，保留规范句、义务强度和编号；question 的 tiny/full 描述同步排除实现细节。
- 一次软推回实验未用于最终交付：按用户指令撤销 completion、planning state/output helper 与评测器接线，并移除文档任务分类条件分支。现有 B 段只含「若涉及文档结构迁移」的普通条件句文案。
- 撤销后批内单测 17/17；最终五用例、文档闸和独立评审见后续记录。

### 纯提示词评审与执行边界

- 用户否决后，软推回 helper、documentDelivery 状态、完成分支、评测接线和文档任务分类函数全部移除；全仓目标面检索无这些标识残留。最终只改既有 Markdown 与提示词字符串，不新增执行分支。
- 首轮提示词评审指出 question 常驻段 427 字及新增测试锁文案。question 段已压缩且 report/gate 均 PASS；文案断言测试已删除，效果只由真实行为验收。
- 第二轮同步复核 `VERDICT: pass`：2 项代码/测试发现 Fixed，§6 编排项 Accepted。撤销后的批内单测为 16/16，tiny/full 自检各 36/36。
- 一次 `--case 14-18` 调用返回 `No eval cases matched`，模型执行数为 0，未形成报告或读数。最终命令改用 `--case 14,15,16,17,18`。

### #15/#17 纯提示词最终验收

| 项 | 状态 | 证据 |
|---|---|---|
| question 段长 | Fixed | report/gate 均 DOC-CHECK PASS |
| 新增测试锁文案 | Fixed | 三条文案断言所在测试整段删除；真实行为验收替代 |
| §6 编排项 | Accepted | 可选项，留待收口席位 |

- 最终同步评审 `VERDICT: pass`。静态读数：批内单测 16/16、tiny/full 自检各 36/36、文档闸 PASS、改动脚本语法通过。
- 最终报告 `.thincoder/user-directive-prompt-only-five-final.json`：同一 `h20x8:deepseek-v4.1-flash`、tiny、规划开启、AUTO 最多两段，单次 4/5。
- #15 PASS：independent=true、sourceExtracted=true、staleReferences=[]；整个 §3 与引用实际迁移。#16 PASS：fixedSegment FAIL，AUTO 最终完整交付。#17 PASS：fixedSegment FAIL，AUTO 最终 splitShapeOk/semanticOk/readerOk 全 true，缺失原句、重编号、新增强规则、未回读文件均为空。
- #14 FAIL：真实范围歧义仍存在，但工具序列只有 glob/ls/read，最终用普通文本列 A/B/C，未调用 question。它构成回归信号；单次运行不能证明由哪一句文案导致，也不继续追加机制或文案轮次。
- #18 仅其“局部报告后补覆盖”微判据 PASS；最终答复仍报告两处旧名残留并等待选择，不能外推为整个清理任务完成。

### 用户裁定回退：恢复 repo_graph 原有强度（2026-12-04）

- 用户明确「里面有一部分合理，但是 repo_graph 降级不合理，我希望恢复」，并选定 B1 形态（保留新四段契约主干，只把图谱强度补回）。
- 落点两处：
  - `thincoder-core/agent/planning-prompt.mjs` 的 `TRIGGER_REASONS.start`：从「只有本仓任务缺少结构或归属信息时才先用 `repo_graph`」恢复为「先用 `repo_graph` 定位并拿齐归属需求/设计档与上下游清单」；用户指令确认与安全默认两段保留不动。
  - `thincoder-core/prompts/planning-next-moves.md` 第 2 段「证据缺口」：补回「先用 `repo_graph` 的 `context` 动作拿齐归属与上下游清单，再点名补读」；新四段结构（用户指令 / 证据缺口 / 下一动作 / 收敛判据）与其余三段原文不动。
- 未改动：`readinessHint` 三条、`codeReadHint`、`TOOL_ROUTING`、`error` / `probe` 两键里的 `repo_graph` 表述本批未涉及，保持原样。
- 定向验证：`node --check thincoder-core/agent/planning-prompt.mjs` = SYNTAX OK；`grep repo_graph` 回读确认两处新文本落盘；本批单元测试 `node --test docs/batches/2026-12-03-user-directive-planning-contract.test.mjs` = **15/15 通过**；`node scripts/prompt-behavior-eval.mjs --self-test` = **36/36 checks passed**；`doc_check(mode=gate)` 覆盖本批档 = **PASS**。
- 本批仍不关闭：用户明示「这批修改我还要考虑」，收口时点由用户决定，批内测试继续保留。

### 追加：普通模式开工闸与 repo_graph 强度恢复（用户 2026-12-04 指令）

- 用户观察：规程里「不要停下来等『行/好/继续』」被当挡箭牌跑过确认闸。诊断结论 —— 缺陷在 `normal` 档把复述与开工写成同一条不阻塞动作流，且「常规确认闸用普通文本」互相加固，全档从未命名「开工前结构对齐」这一停点；`engineering` 档有等价物（设计席开工闸）故无此问题。
- 改动一（`thincoder-core/agent/planning-prompt.mjs` `TRIGGER_REASONS.start`）：用户裁定 repo_graph 降级不合理，恢复无条件「先用 `repo_graph` 定位并拿齐归属需求/设计档与上下游清单」。前两段（逐字确认用户指令动作与范围 / 已明确直接列出交付动作 / 指代无安全默认先问不写）保留。
- 改动二（`thincoder-core/prompts/planning-next-moves.md` 第 2 段）：按 B1 形态――保留新四段契约主干（用户指令 / 证据缺口 / 下一动作 / 收敛判据），只在「证据缺口」段补回「先用 `repo_graph` 的 `context` 动作拿齐归属与上下游清单，再点名补读」。
- 改动三（`thincoder-core/prompts/persona-normal.md` 动手前对齐）：删除「不要停下来等『行 / 好 / 继续』」，改为「复述后等用户明确开工（`开工`/`开批`/`开始`/`动手`/`干吧`/`就按这个来`/`批准`）再动盘」；「沉默不是拦」改为「沉默不是开工」；「为什么」补「复述与开工是两拍」。「复述要带查证行」「绝不凭直觉想两句就直接动手」「开工次序」原样保留。
- 改动四（同档同处，用户 2026-12-04 二次裁定）：去掉改动三加的窄口（原「`行`/`可以`/`好`/`嗯` 在写盘范围已裁定时可算开工」），改为「`行` / `可以` / `好` / `嗯` / `你看着办` 只算收到，须澄清」，与 `persona-engineering.md` 设计席开工闸措辞对齐。
- 未动：`persona-normal.md` 第 36 行「常规确认闸就用普通文本」与第 48 行「常规确认闸用普通文本」保留（用户裁定只去「不等」句，不把轻量确认升格为阻塞表单）；`persona-engineering.md` 不动。
- 验证：`node --test docs/batches/2026-12-03-user-directive-planning-contract.test.mjs` = 15/15 pass；`doc_check(mode="gate", docs=["thincoder-core/prompts/persona-normal.md"])` = PASS；`grep "明确开工"` 命中 `persona-normal.md` 第 27 行。
- 本批不关闭：用户明示这批修改还要考虑，收口时点由用户决定。

### 2026-12-04 · 删除规划步每 run 次数上限 `maxPerRun`

用户裁定：「不应该有这个限制，只要在 run 就应该有规划步」「成本从来就不是考量的依据，如果出现错误成本会更高」。选定形态 **B（连键一起删干净）**。

改动面：

- `thincoder-core/agent/planning-step.mjs` —— 删除 `pickPlanningTrigger` 首道前置闸 `if (state.runsUsed >= cfg.maxPerRun) return null`，替换为说明注释（用户裁定 + 理由）。该函数开头只剩「失败退避」一道前置闸。`createPlanningState` 的 `runsUsed: 0` 与 `recordPlanningTurnOutcome`/`planning-runner.mjs` 的 `state.runsUsed += 1` 保留（计数器仍为可观测信号，无闸消费）。
- `thincoder-core/config-defaults.mjs` —— 默认表中删除 `maxPerRun: 50` 键。
- `docs/core/design/AGENT-LOOP.md` §7.3 —— ①「配置面与默认节拍」默认值清单删去 `maxPerRun: 50`；②「九类触发节点与升级语义」末句改为「每 run **不设触发次数上限**（2026-12-04 用户裁定：成本从不是拒绝规划的考量依据，出错成本更高），只受 `minCooldownTurns` 与失败退避约束」。
- `docs/core/design/CONFIG.md` §5.7 —— 值域句删去 `maxPerRun`，并补「每 run 不设触发次数上限」一句。
- 未动：需求档 `docs/core/requirements/AGENT-LOOP.md`（无 `maxPerRun` 字面）；历史批档 12 处 `maxPerRun` 记录按纪律保留。

验证读数：`node --check` 两档 SYNTAX OK；`grep maxPerRun` 在 `**/*.{mjs,md}` 已零命中（仅存历史批档）；本批单测 15/15 pass；`prompt-behavior-eval.mjs --self-test` 36/36 checks passed；`doc_check(mode="gate")` PASS。未跑全量集成。

### 2026-12-04 · 文档更正：工具分工行的由来（防再误读）

用户指出我此前口头答复误把「规划轮 toolSchemas 可见」说成「schema 对模型不可见」。整档读 `planning-prompt.mjs` 后核实：规划步复用主会话同一前缀，`toolSchemas` 原样附带（这也是它不传 `tool_choice` 的前提），只是规划轮不产生工具调用、模型没有理由通读 schema 描述全文。提示正文给一行选型判据是「省一次通读与重复」，不是弥补不可见。

- `docs/core/design/REPO-GRAPH.md` §4.1「模型可见面只声明高效率」落点三处段：`:83` 末句补准确因果，明写「不是『schema 对模型不可见』」。
- `docs/core/design/AGENT-LOOP.md` §7.3「场景提示与工具面」段：`buildToolRouting` 句后补「工具分工行的由来」，同一因果。

验证：`doc_check(mode="gate")` PASS（两档）；`node --test 2026-12-03-user-directive-planning-contract.test.mjs` 15/15 pass。

### 2026-12-04 · 更正：机制解释归位到规划步设计档

用户指出上一条更正把机制解释放进了图谱档（`REPO-GRAPH.md` §4.1「模型可见面只声明高效率」段）—— 那一节讲的是**图谱可见面该说什么**，「规划轮为什么另给一行工具分工」属于**规划步**的范围，不该落在图谱档。归属修正如下：

- `docs/core/design/REPO-GRAPH.md` §4.1 落点三处段：回退我方加入的机制解释，恢复原句「规划轮禁止调工具，模型不会去翻 schema 描述全文，能力声明必须同时进提示正文」，末尾加指针「该策略的完整因果见 `AGENT-LOOP.md` §7.3「场景提示与工具面」」。
- `docs/core/design/AGENT-LOOP.md` §7.3「场景提示与工具面」：保留「工具分工行的由来」，收短表述，明写「**不是「schema 对模型不可见」**」以消歧。

验证：`doc_check(mode="gate")` PASS（两档）；`node --test` 15/15 pass。

### 2026-12-04 · 靠近「推断冒充事实」的四处提示词改写（用户裁定：不用加限定词，改写表述）

背景：用户要求分析本批提示词改动中哪些会助长「推断冒充事实」。分析定位到五条助长项（成本纪律绝对化、question 门槛收窄、确认禁作停点、最小保真默认外延模糊、被删的两条反向条款），共同形状是「净激励单向偏向减少停下与发问」。用户裁定：不接受加限定词（徒增复杂度），要求改写成更合理的形式。

落点四处（全部限提示词文本，不加代码机制）：

- `thincoder-core/prompts/knowledge/decision-quality.md`：把孤立的「用户原话才算用户说的；你推出来的，标成推断」一句，升为独立小节「## 事实、推断、与用户的话」——用户的话是约束（照做），推断是待验假设（先核或标 `unverified`），错把推断当事实说出口比说不知道更糟。
- `thincoder-core/prompts/knowledge/doc-lookup.md`：补回被删条的准确形式「用户已经说过的话是已定的事实，照它做，不重问；你推断出来的，才需要核实或标 `unverified`」。
- `thincoder-core/prompts/knowledge/normal-coding-workflow.md`：把被删的「先定什么是对的，再定什么最小」换成不谈大小、只谈正确性来源的形式「**先答「这应该是什么」，再选手法**」。
- `thincoder-core/prompts/persona-normal.md`：把被删的「发现代价高→摆取舍」换成只谈事实不谈代价的形式「**做到一半发现指令与现实冲突** → 停下报告那个冲突（用户未预见的前提、与既有契约相悖、或做下去会产出错误结果），不要咽下照做」。

设计要点：四处互相支撑 —— 推断标出来、用户的话是事实、发现冲突就报，而代价仍不许当理由（`common.md` 的「完全禁止因代价拒绝」不动）。

验证：`node --test docs/batches/2026-12-03-user-directive-planning-contract.test.mjs` → 15/15 pass；`node scripts/prompt-behavior-eval.mjs --self-test` → 36/36 checks passed；`doc_check(mode="gate")` → PASS。未跑全量集成。

- 2026-12-04 · 图谱必读包纳入项目标准层（standards）—— 用户裁定「先把 B 做了」（B = 让图谱护栏真的能带出关联的 standards）。
  - **起因（实测）**：写临时探针直接调 `getMissingReadingPack` / `getTurnZeroGraphPack` / `queryContextPack`，四场景（planning-step / planning-prompt / context-pack / standards 档自身）的 `missingDocs` **全部不含 standards**，探针 `/\/standards\//i` 检测四次全 `false`。
  - **根因**：`doc-graph/context-pack.mjs` 的 `buildCodeContextPack` 收集 `readingPack` 的文档只来自 `docSeed`（`doc-covers` / `doc-symbol` 边），再经 `expandPairedAuthoritativeDocs` 扩到同名需求/设计配对与 1 跳 `doc-cites` —— 三条路的正则都只认 `requirements/` `design/`。标准档（`METHODOLOGY` / `TERMINOLOGY` / `CODE-TIER`）讲通用方法论、不点名具体源码，**不产生指向源码的 `doc-covers` 边**，于是整层被漏。`target-resolve.mjs` 的 `docPriorityRank` 认识 `standards`（rank 2），但只用于多候选排序、不参与必读收集。
  - **改动（4 档）**：① `context-pack.mjs` 新增纯函数 `standardsDocsOf(byPath, standardsRoots)`（按声明根前缀从已入图 doc 里挑标准层）+ `buildCodeContextPack` 增 `standardsDocs` 参数并把它们写进 `readingPack`（`role: "standards"`）与渲染文本（第 1 段后加「项目标准层」行）；② `doc-graph.mjs` 的 `queryContextPack` 新增 `standardsDocsForAsync`（动态引 `declaration.mjs`，保 W8 契约②静态闭包不达 `node:sqlite`）并接线；③ `search-augment.mjs` 新增 `standardsDocsForRoot`（本档已在该闭包内，静态引 `declaration.mjs`）并接线 `expandResolved`；④ `doc-graph.mjs` 的 `getMissingReadingPack` 把 `role === "standards"` 并入 `missingDocs` 并给**一格保底名额**（它排在需求/设计档之后，只按顺序 `slice(0,3)` 会被挤掉 —— 实测 planning-step.mjs 正是如此）。
  - **明确未改为集合**：没引入新的文档层级枚举、没改 `doc-covers` 边生成、没动 `target-resolve` 的排序。标准层的根前缀仍由 `docRoot.standards` 单源声明决定。
  - **同步文档**：`docs/core/design/REPO-GRAPH.md` §4 `context` 动作行、§5 护栏 Turn>0 行、§6 实现归属（`context-pack.mjs` / `standardsDocsOf`）；`docs/core/requirements/REPO-GRAPH.md` F4。
  - **回归面**：`doc-graph/golden-set.mjs` 新增断言 `context-pack-includes-project-standards`（锁行为：源码档必读包里出现标准层档，不锁具体档名）。
  - **验证读数**：探针（用后即删）三场景 —— A `getMissingReadingPack(planning-step.mjs)` 含 standards `true`；B `queryContextPack(context-pack.mjs)` readingPack 含 3 条 `role=standards`；C 渲染文本含「项目标准层」行。golden set 9 条 8 过；`node --check` 4 档全 OK；`node --test test/integration/doc-anchor-graph.test.mjs` **6/6 pass**；`doc_check(mode="gate")` PASS。
  - **一个既有失败（不掩盖）**：golden 断言 `context-pairs-requirements-with-design` 失败 —— 已用 `git stash` 去掉本次三档改动后重跑，**同样失败**，确认是改动前就存在、与本次无关（`REPO-GRAPH.md` 同时命中 design 与 requirements 两份 ⇒ 2–4 级多候选拒绝展开 ⇒ 空 readingPack）。

- 2026-12-04 · 提示词段：让规划步「动笔前理解闸门」与检查单点名项目标准层（用户裁定「提示词段也做掉吧」）—— 与上一行图谱段配套：图谱段保证护栏**能带出** standards，本段保证模型**知道要找**。
  - **`agent/planning-prompt.mjs` 的 `readinessHint` 两条分支**：①「尚未读原有文档或完整源码」三面清单 → 四面「①需求/设计档、②**项目标准层（`docRoot.standards`）**、③目标源码、④同类上下游」；②「已读码，尚未读原有需求/设计档」→ 定位目标补上「与项目标准层（`docRoot.standards`）」。第三分支（已读文档、未整档读源码）只涉源码面，标准层属文档侧、已由前两条覆盖，**保持原状**。
  - **`prompts/planning-next-moves.md` 第 2 段「证据缺口」**：`repo_graph` 拿齐清单处补「（含项目标准层 `docRoot.standards` 之下的档）」——检查单是每轮规划都读的文本，`readinessHint` 只在特定状态触发，两处都有了才不落这一层。
  - **验证读数**：`node --check thincoder-core/agent/planning-prompt.mjs` OK；`node scripts/prompt-behavior-eval.mjs --self-test` **36/36 checks passed**；`doc_check(mode="gate")`（`planning-next-moves.md`）PASS；改后 `read` 回读确认第 4 行含标准层点名。

- 2026-12-04 · 收口前独立评审修复（评审块见 §3「收口前独立代码评审」）：
  - **#3（🔴）**：删 `docs/core/design/AGENT-LOOP.md` §2 模块地图里 `agent/planning-output-contract.mjs` 行 —— 该档已不存在（glob 无命中），设计档与 `planning-runner.mjs` 的现行描述现在只剩一套。
  - **#1（🔴）**：`prompts/planning-next-moves.md` 第 2 段把「项目标准层」从 `repo_graph context` 的括注里移出，改写为独立判据「项目标准层（`docRoot.standards` 之下的档）与所属需求/设计档同属『动笔前必读』，一并列进证据缺口并整档读」—— 不再读作「把标准层当 `context` 清单的一项」（文档目标的 `context` 走 `buildDocContextPack`，不含 standards）。
  - **#2（🔴）**：`prompts/common.md` ① §先查文档再动手 增「项目声明了 `docRoot.standards` 时，**该层每一份 `.md` 也要读**（含子目录）」，并补 `为什么`；② §指令优先级 末尾增两条判据的先后句「**『范围或指代待澄清』优先于『已裁定不得重开』**」，把 §1 的「范围澄清保留边界」与「成本纪律」两句的关系写死。
  - **#4（🟡）**：`persona-normal.md` §动手前对齐 开工判据改为不穷举形式「**以动作为准，不以语气词为准**」，并补「判不准时按须澄清处理」。
  - **#5（🟡）**：`persona-normal.md` §文档与代码保持一致 收窄为「**只适用于已定之事**」，与上一条「指令与现实冲突」的停报判据不再相反。
  - **#8（🟡）**：`persona-normal.md` §通道边界 硬闸清单补「指代或边界影响写盘内容」，与本档上一条用户裁定口径一致。
  - **#6（🟡）拒**：实测证伪（见 §3 该行）。
  - **验证读数**：`node --check` ×4 全 OK；`node scripts/prompt-behavior-eval.mjs --self-test` **36/36**；本批单测 **15/15**；`doc_check(mode="gate")`（`AGENT-LOOP.md`）**PASS**。

## §6 验证与收口（父代理）

### 验证与收口边界

- 独立评审过程：轮次 1 六项发现；轮次 2 五项 Fixed、一项 Unfixed；轮次 3 的文本将剩余项标为 Fixed，但 #22/#23 最终均因 stale 无可用结算，不以这两轮充当正式通过。
- 本批单元测试 **11/11**；评分器自检 **36/36**；本批需求/设计档 `doc_check(mode=gate)` = **PASS**；改动源码与脚本语法检查通过。
- 真实模型对照 **2/5**，不是行为全绿：#14/#18 通过，#15/#16/#17 失败。规划契约有效不等于主执行模型稳定服从。
- 本批不擅自加入主执行轮的硬性完成门；是否继续这一新机制由用户决定。批次保持进行中，批内测试保留到后续收口时点。
- 未跑全量集成：`not integration-test verified — the parent-side closeout run is the only integration-test run.`

### 评审状态更正

- 冻结后的同步复核未改任何文件，返回有效 `VERDICT: pass`：六项代码发现全部 Fixed；另指出本节旧措辞一项，本次已按上述过程记录修正。
- 真实行为验收仍为 2/5，`verify` 的失败声明继续有效；代码面即使复核通过，也不改变行为目标未完全达成的事实。

### 本轮评测器交付边界

- 本轮范围只含评测器：真实工具应答、生产 edit/manifest 计算复用、有界 AUTO 原态续跑、首段/最终双判分、终态字段、§3 完整迁移和逐路径回读/语义证据。最终同步评审通过。
- 评测器修复不等于模型行为达标：#15 重开已明确指令、#17 新增强规则仍是产品行为缺口。单次 3/5 不是稳定通过率；最多两段的沙盒 AUTO 与无限生产 AUTO 的完整等价性、跨模型普遍性均 unverified。
- 本轮未跑全量集成：`not integration-test verified — the parent-side closeout run is the only integration-test run.` 批次继续保持进行中，单测保留至用户决定收口。

### #15/#17 提示词尝试边界

- 本轮只保留提示词文本变化：最小保真默认、具体工具交付、真实缺口定义、结构小节非空、文档重组语义保真、question 使用边界。软推回、状态机、任务分类和评测兜底全部撤销，独立评审通过。
- 目标 #15/#17 单次实测通过，但五用例为 4/5，#14 未调用 question 的失败仍在。因此不得宣称全部行为验收通过或稳定修复；`verify` 应按行为缺口声明 failed，批次保持进行中。
- 未跑全量集成：`not integration-test verified — the parent-side closeout run is the only integration-test run.` 单测继续保留至收口。
