# 2026-12-04 · design-id-reuse-guard
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-04 · 来源 = 用户 2026-12-04：工程模式跑评审时模型偶尔错误复用旧 designId/reviewId 产生很多问题；裁定走 A+C（提示词层防错 + 补 id 语义文档），不动代码机制。。
> 台账 = #148「design-id-reuse-guard」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-04
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

### 用户诉求
工程模式跑评审时，模型偶尔错误复用旧的 `reviewId` / `designId`，产生很多问题。用户要求：分析原因 + 防止办法。

### 用户裁定（2026-12-04）
- 路线 = **A + C**：A = 派单前按批过滤 `design-slots`；C = 补 id 语义文档。
- **不加代码机制**：不动 `advisor*.mjs` / `design-token*.mjs` / `design-slots.mjs` 任一判定逻辑。

### 勘察结论（本轮核实，据源码与文档）
1. **`reviewId` 不是模型可见概念**：`grep reviewId` 在 `docs/**` 与 `prompts/**` **零命中**；`advisor` 工具 schema 无 `reviewId` 参数。模型可见的等价物 = **`designId`**（spawn 参数 / `design-slots` 过滤 / `consume-design` 选择器）。
2. **收口自动消费已实现**（推翻我最初「B 另开批」的判断）：`DESIGN-TOKEN-SETTLEMENT.md` §7.3「收口自动消费」+ `batch-lifecycle.mjs` 的 `consumeBatchDesignTokens`（close ∥ status→已收口 两路，在写状态行**之前**消费本批全部槽）。所以「旧授权长期挂着」**已被根治**，不是本件病灶。
3. **闸已有五道**（`gateDesignToken`：missing / mismatch / expired / batch / seal / seal-unreadable），全部 keyed on **传入的 designId**——即「拿错 id」时门判的是「那个 id 的槽对不对」，**不判「那个 id 是不是当前这件活的」**。
4. **真缺口 = 模型不知道 id 语义**：`designId` 会**故意复用**（F2h：同 doc-set 复评复用同 designId），而没有任何文档告诉模型「同 doc-set 复用是设计，跨活带旧 id 是错」。模型只在 ack / `design-slots` 行里看到它。

### 生效面
- 本件只改提示词与文档，**零代码改动**，故验收以「文本落点 + 文档闸 + 引用检查不上升」判。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

### 目标
让模型在**派 `eng-coder` 之前**能机械地选对槽（A），并知道三种 id 的语义与复用边界（C）。

### A —— 派单前按批过滤 `design-slots`
落点 = `prompts/knowledge/eng-dispatch-ops.md` §2「设计凭证槽与恢复」。

要写的规则：
- 取凭证时**按 `batchDoc` 过滤 `design-slots`**（清点面每行的「批」列 = 该槽的批次归属 basename），只认与本批 `batchDoc` 同属的那一行；不可得 ⇒ 报错而非猜。
- 生成 `designId`/`designToken` **不是**凭记忆抄旧值 —— 每次从 `design-slots` 行取（token 值恒在行尾 `designToken=` 之后）。

依据：`design-slots.mjs` 清点面每行 `designId ∥ live/expired ∥ ageDays ∥ expiresAt ∥ 批 ∥ designToken`（`:9`）；批归属旁列单源 = `DESIGN-TOKEN-SETTLEMENT.md` §7.1「batchAbsPathOfRun」；spawn 门「槽有值而不符时拒绝」（§7.2）。

### C —— 补 id 语义
落点 = `prompts/knowledge/tool-advisor.md`（`advisor` 工具描述，模型读得到）。

要写的语义（三件）：
1. `advisor` 的 async ack 带 `id` 与 `reviewId`；**`id` 是池实例号、每笔发起不同**，只用于 `subagent status`/`cancel`；`reviewId` 是**实例键**，设计轨 = `designId`。
2. **`designId` 会复用**：同一被审文档集的复评**复用同一 designId**（这是设计，不是 bug）；但**跨件活**（不同 `batchDoc`/不同文档集）带旧 designId = 错。
3. **凭证不是记忆题**：压缩/重启后 token/designId 丢了，一律 `subagent(action:"design-slots")` 查回，别凭记忆抄。

### 不做什么
- 不改任何 `.mjs`（不加闸、不加参数、不改 schema）。
- 不做「按时间戳挑最新槽」的启发式 —— 那正是要治的猜测。
- 不把 id 值写进设计档/批档（凭证纪律已有）。

### 验收判据
1. `eng-dispatch-ops.md` §2 出现「按 `batchDoc` 过滤 `design-slots`」的规则句。
2. `tool-advisor.md` 出现 `reviewId` 的语义句与「跨活带旧 designId = 错」的边界句。
3. `doc_check(mode:"gate")` = PASS。
4. `scripts/prompt-refs-check.mjs` 命中数**不高于**改动前基线（该基线已红）。

### 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| thincoder-core/prompts/knowledge/eng-dispatch-ops.md | A：§2 补按批过滤规则 |
| thincoder-core/prompts/knowledge/tool-advisor.md | C：补 id 语义与复用边界 |
| docs/batches/2026-12-04-design-id-reuse-guard.md | 本批记录 |

### 督查证据行
B 类：无外部面 —— 本件无外部系统断言（不涉外部软件/框架/模型行为），只改仓内提示词文本与文档。

### 现成件
- existing: `eng-dispatch-ops.md` §2「设计凭证槽与恢复」已有 `design-slots` 查回句（`压缩或重启丢掉 token / designId 时，调 subagent(action:"design-slots") 查回完整凭证`）—— 本件 A 在此句上补「按批过滤」。
- existing: `design-slots.mjs` 清点面每行已携「批」列与行尾 `designToken`（`:9`）；`DESIGN-TOKEN-SETTLEMENT.md` §7.1 已定批归属单源——A 不新增机制，只把既有列写进提示。
- none found: 任何文档或提示词未写 `reviewId`（`grep reviewId docs/** prompts/**` 零命中）—— C 的补白对象不存在，本件新增。

### 集成 delta
无集成 delta —— 本件零代码改动（不改任何 `.mjs`），无业务行为面可进 `test/RTM.md`；验收以文本落点 + 文档闸 + 引用检查不上升判。

## §3 设计评审（评审子代理）
## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施记录

零代码改动。两处提示词文本：
1. `thincoder-core/prompts/knowledge/eng-dispatch-ops.md` §2「设计凭证槽与恢复」新增一条：「取凭证按批过滤、不凭记忆」（清点面行形 / 只认与本批 `batchDoc` 同属的行 / 跨件活带旧 designId = 错 / 多槽或归属不可得不猜）。
2. `thincoder-core/prompts/knowledge/tool-advisor.md` ASYNC 段后新增一段：`id` ∥ `reviewId` 两种 id 的语义、`designId` 同 doc-set 故意复用、跨活带旧 id = 错、丢失一律 `design-slots` 查回。

### 验证读数（实测）
| 项 | 命令 | 读数 |
|---|---|---|
| 文档闸 | `doc_check(mode:"gate")` | **PASS** |
| 引用检查 | `node scripts/prompt-refs-check.mjs` | 命中 **21**（与改动前基线同——未上升） |
| 回读 | `read tool-advisor.md:28` / `eng-dispatch-ops.md:14` | 两处新句均在盘 |

未跑全量集成：`not integration-test verified — the parent-side closeout run is the only integration-test run.`

### 设计评审
第 1 轮 1🟡（§2 缺督查证据行 / 现成件 / 集成 delta 三件）→ 已补齐 → `VERDICT: pass`。

## §6 验证与收口（父代理）

### 收口记录

本批零代码改动（两处提示词文本），无批内单测件需清理；无集成 delta（不改任何 `.mjs`）。

交付：`eng-dispatch-ops.md` §2 按批过滤规则（A）+ `tool-advisor.md` id 语义与复用边界（C）。

验证：文档闸 PASS；引用检查 21 不高于基线 21；两处落点已回读确认。批档 §5 已记实施与读数。
