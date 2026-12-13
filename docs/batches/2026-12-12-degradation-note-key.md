# 2026-12-12 · 修降级文案键名
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-12 · 来源 = 用户裁定「修吧」—— #229 收口后核出的降级文案键名错误：`memory/core.mjs` L349 把「要语义检索请配」指向内部字段 `memory.embedder`，非用户可配置键，正确指路应为 `embedding.apiKey`（与 `createEmbedder` 异常文案同款）。
> 台账 = #230「修降级文案键名」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-12
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = a27dbf9b39fb519a068c1959ee167572de61dbb4
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 改动设计（2026-12-12）

### 缺陷事实

- `thincoder-core/memory/core.mjs` `retrievalDegradationNote(kind="no-embedder")` 的回执文案把「要语义检索请配」指向 **`memory.embedder`** —— 那是运行时内部字段名（`agent/assemble.mjs` L78 经 `config.embedding?.apiKey` 闸建出的 embedder 实例），**不是用户可配置的键**。用户照文案去配置里找 `memory.embedder` 会找不到，正确指路是 `embedding.apiKey`（与 `createEmbedder` 自身异常文案同款）。
- 全仓 grep 核实（`请配 memory\.embedder|memory\.embedder。|配置 embedder`）：错文案**仅此一处**，无第二副本、无文档引用。

### 改法

单行文案替换：指路键名改为 `embedding.apiKey`，并顺带把开关语义写进文案（「配了即开、没配即关，无独立开关」）—— 该语义是本轮用户质疑后核实的事实（`assemble.mjs` L75–79 唯一判据点、缺省表无 apiKey 键、无 enabled 开关），写进回执可堵住同一个疑问在下个用户身上的重演。

### 不做的事

- 不写单测档：纯字符串文案替换、不改任何分支逻辑，无可断言新行为；判据 = 语法绿 + 全仓残留零命中。
- 不动 `model-mismatch` ∥ `vector-failed` 两条文案：它们的指路（换模型/重建索引）已是用户可达动作，无键名错误。
- 不改任何文档：错文案从未进过权威层（grep 零命中）。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

### 评审核查（2026-12-12 · 单行文案改动，全范围评审）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | — | Fixed | `memory/core.mjs` `retrievalDegradationNote`：「要语义检索请配 embedding.apiKey（配了即开、没配即关，无独立开关）。」键名与开关括注均落位 |
| 2 | — | Fixed | `agent/assemble.mjs` `assembleAgent`：「if (config.embedding?.apiKey) { … memory.embedder = createEmbedder(config.embedding) }」——唯一判据点，括注「配了即开、没配即关」与之相符 |
| 3 | — | Fixed | `embedding.mjs` `createEmbedder`：「configure embedding.apiKey in ~/.thincoder/config.json」——指路同款，一致性成立 |
| 4 | — | Fixed | 全仓 grep 核残留：旧错文案零残留；余下 `memory.embedder` 命中均为运行时内部字段引用 |
| 5 | 🔵 | New | 括注只覆盖 `embedding.apiKey` 单键；`embedding.mjs` `createEmbedder` 异常文案所指配置面还有 model/baseURL 键——括注不算错，仅提示 |

计数：🔴 0 · 🟡 0 · 🔵 1。改动 = `retrievalDegradationNote` 单行文案替换，逻辑零变更；上游判据、异常文案同款、全仓残留面三处均已对本轮读到的原文核对。

VERDICT: pass

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录（2026-12-12）

1. `thincoder-core/memory/core.mjs` L349：`no-embedder` 降级文案指路 `memory.embedder` → `embedding.apiKey`，追加开关语义括注。编辑回执 Syntax OK。
2. 全仓残留 grep：改后再次核查，`memory.embedder` 余下命中均为运行时内部字段引用（`assemble.mjs` ∥ CLI 热更新 ∥ `code-search.mjs` ∥ `docs.mjs` 等），非用户指路文案 —— 零残留。
3. 上游事实核（本轮整档读）：`assemble.mjs` L74–79 唯一判据点 `if (config.embedding?.apiKey)`；`config-defaults.mjs` 缺省表只有 baseURL/model、无 apiKey 键；`embedding.mjs` `createEmbedder` 三件缺一即抛。开关语义 = 「配了即开、没配即关」，与写入文案一致。

## §6 验证与收口（父代理）

## 收口（2026-12-12）

独立评审（advisor · code · VERDICT: pass）：改动本体键名正确、开关语义断言与 `assemble.mjs` 唯一判据点逐字相符、与 `createEmbedder` 异常文案同款指路、全仓旧文案零残留、文档层只引符号名无滞后。

### 评审响应表

| # | 严重度 | 发现 | 处置 |
|---|---|---|---|
| 1 | 🔵 | 括注「配了即开、没配即关」只覆盖 `apiKey` 单键，未提 model ∥ baseURL 有缺省值 | **不改（非必修，评审自判「可不改」）** —— 括注回答的是「开关」这一问，`apiKey` 正是唯一判据点；掺入 model/baseURL 会混淆「开关」与「可选项」两件事，稀释而非澄清 |

### 残留

1. 无遗留 —— 单行文案已修、全仓零残留、评审 pass。
2. 本轮上游更正留档：此前把「embedder 默认启用」列为产品裁定系误述（套用了 traces 隐私裁定的先例）—— embedder 无 enabled 键、无裁定项，开关 = 「配没配 `embedding.apiKey`」本身；#229 §6 残留 2 作废（批档已冻结，以本条为准）。
