# 2026-12-04 · prompt-graph-routing-cleanup
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-04 · 来源 = 用户 2026-12-04：评估 v0.12.85 之后调整后，指令「可以把无意义和需要处理的部分调整掉吗？」——针对评估结论 ⑧（工具路由口径自相矛盾：common.md 保留 `grep` 收尾定位 vs tool-grep/glob/ls 删净）与 ⑩（`图谱优先` 一句在三档重复）。⑨（规划提示去工具名）经查为已实施的用户裁定（台账 #151 / 批档 2026-12-04-planning-prompt-tool-names），不在本批范围。。
> 台账 = #154「prompt-graph-routing-cleanup」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-04
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**任务**：清掉上一轮评估认定的 ⑩（无意义）与 ⑧（需处理）两处遗留。

**⑩ 图谱优先三处重复**（已核）：
- `thincoder-core/prompts/common.md:160` 的 `## 图谱优先` 整节（v0.12.85 后新增，**未登记进设计档** `docs/core/design/PROMPT-COMMON.md` §2 的现况清单——§2 只记「核心 4 条工具路由红线」，无此节）；
- `thincoder-core/prompts/persona-normal.md:4` 的 `- **图谱优先**：凡查探…`；
- `thincoder-core/prompts/persona-engineering.md:15` 的同一句。
同一条规则 3 份副本 ⇒ 改一处漏一处的漂移源。

**⑧ 工具路由口径矛盾**（已核）：
- `common.md:269`：「找文件与内容用 `repo_graph`（它答结构、归属、位置与上下游；`grep` 只作收尾定位）」——保留 `grep`；
- `prompts/knowledge/tool-grep.md`：「已知模块的归属、定义、调用方和工作方式先 `repo_graph`，按文件名找路径用 `glob`，浏览目录用 `ls`」整句被删净；
- `prompts/knowledge/tool-glob.md`、`tool-ls.md` 同类指 `repo_graph` 的句子也被删净。
同类描述两套口径：一处保留 `grep` 收尾，另三处删净。

**⑨ 不在本批（已核用户裁定）**：`docs/batches/2026-12-04-planning-prompt-tool-names.md` §1 明载用户原话「不保留。」（规划提示只允许 `repo_graph` 一个工具名），台账 #151。属已实施的用户裁定，**不得回退**。

**边界**：只改提示词母版与知识主题层的这一处不一致与重复，不动判定/执行逻辑，不动 ⑨ 的规划提示面。

**督查证据行**：B 类：无外部面（纯仓内提示词文案清理）。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**方案（一句话）**：把同一条规则的三份副本收成一份，把两套口径收成一套；改动面 = 3 份提示词母版 + 1 份设计档结构清单，零逻辑改动。

**⑩ 处置（图谱优先收成一份）**：
- 保留 `common.md` 的 `## 图谱优先` 整节（它是全部 8 个非空场景共用的槽，覆盖面最大）；
- 删 `persona-normal.md` 与 `persona-engineering.md` 各自的同一句（这两份只在各自模式装配，是 `common.md` 的子集场景）；
- 同步 `PROMPT-COMMON.md` §2 现况清单（补 19a 行）与计数行（常驻节 26 → 27）。

**⑧ 处置（口径收成一套）**：
- `common.md` §四「读写与查找」的 `repo_graph` 子句去掉尾部「；`grep` 只作收尾定位」半句，与 `tool-grep.md` / `tool-glob.md` / `tool-ls.md` 已删净的路由句对齐；
- `prompt-overlays.mjs` 的 `filterToolRouting` 早已不追加该半句（实读 `:105` 只 push「找文件与内容用 `repo_graph`」），故母版与运行时出口本就同形，无需改代码。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/prompts/common.md | — |
| thincoder-core/prompts/persona-normal.md | — |
| thincoder-core/prompts/persona-engineering.md | — |
| docs/core/design/PROMPT-COMMON.md | — |

**为什么选这一侧保留（关键决策）**：⑩ 的三处中，`common.md` 是覆盖面最大的槽（`SCENARIO_SLOT_FILES` 里 8 个非空场景全装它），persona-* 是它的子集；留大删小 = 同一条规则覆盖不减、副本降为 1。⑧ 的两侧中，`common.md` 是规则层、tool-* 是工具自述层，删规则层的 `grep` 半句使四档口径一致，且 `grep` 的能力自述仍在 `tool-grep.md`（未受影响）。

**不做**：不动 ⑨（规划提示去工具名，用户已裁定）；不改任何判定/执行逻辑；不动 `tool-*` 三档（它们的路由句已删，本轮只把 `common.md` 对齐过去）。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | PROMPT-COMMON.md §2「现况清单」：正文「24 个 `##` 节」与计数行「常驻节 27」两处写同一件事且不同；盘上 common.md `##` 节实测 27 |
| 2 | 🟡 | New | PROMPT-COMMON.md §2「行序与盘上 `common.md` 相同」被表内 19 / 19a / 19b 次序否证：盘上 `{{knowledge:batch-before-write}}` 在 `## 图谱优先` 之前 |

计数：🔴 1 · 🟡 1 · 🔵 0。

VERDICT: changes-required

### 轮次 2（主 agent）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔴 | Fixed | `PROMPT-COMMON.md` §2 同一节两值不同：正文「24 个 `##` 节」vs 计数行「常驻节 27」；本批只改计数行、漏改正文。已把正文改 27，两处同值（实测 `## ` 计数 = 27）。 |
| 2 | 🟡 | Fixed | §2 表序把 `19a 图谱优先` 排在 `19b batch-before-write` 前，与盘序（`batch-before-write`(158) 在 `图谱优先`(160) 前）相反，使「行序与盘上相同」不成立。已把表序改为 `19 → 19a(batch-before-write) → 19b(图谱优先)`。 |

计数：🔴 1 · 🟡 1 · 🔵 0

VERDICT: changes-required

### 轮次 2（主 agent）

### 轮次 2 复核（评审子代理）

| # | 原# | 严重度 | 状态 | 证据 |
|---|---|---|---|---|
| 1 | 1 | 🔴 | Fixed | §2 正文与计数行均 27；独立实测 `common.md` = 27 个 `##`、15 条独占锚，两处一致。 |
| 2 | 2 | 🟡 | Fixed | §2 表序 `19 → 19a → 19b` 与盘序一致；其余行未见倒置。 |

计数：🔴 0 · 🟡 0 · 🔵 0

VERDICT: pass

## §4 用户批准（主 agent）

- 用户原话「**开工，按你的默认改**」= 明确开工词，授权按最小保真默认执行本批（⑩ + ⑧）。
- 范围边界：⑨（规划提示去工具名）经查为用户已裁定（台账 #151），不在本批，用户选项单亦未含它。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**落地（按序）**

1. `persona-normal.md` §能力边界：删 `- **图谱优先**：凡查探…` 一行。
2. `persona-engineering.md` §身份与能力边界：删同名一行。
3. `common.md` §四`## 工具路由`「读写与查找」：`找文件与内容用 \`repo_graph\`（它答结构、归属、位置与上下游；\`grep\` 只作收尾定位）。` → `…（它答结构、归属、位置与上下游）。`
4. `PROMPT-COMMON.md` §2 现况清单：补 `| 19a | \`## 图谱优先\` | 常驻节 | … | 同左 |`；计数行 `常驻节 26` → `常驻节 27`。

**验证读数**

- 装配面实跑（`assemblePrompt`，normal / engineering / coder 三场景，工具表挂全）：`图谱优先` 计数 **1/1/1**（改前 3）；`grep\` 只作收尾定位` = **false**；`找文件与内容用 \`repo_graph\`` = **true**（路由未丢）。
- `node --test test/integration/tiny-mode.test.mjs`：**7 pass / 0 fail**（含 `CLI 50-11` 装配面断言）。
- `doc_check(mode="gate")` 对 `docs/core/design/PROMPT-COMMON.md`：**PASS**。
- 全仓 `图谱优先` 残留检查：只剩 `common.md:160` 一处；`只作收尾定位` 零命中。
- `## ` 节计数实测 = **27**（与更新后的计数行一致）。

**未跑**：`not integration-test verified — the parent-side closeout run is the only integration-test run.`

**本批单元测试**：未新增（改动为提示词文案，靠既有装配面集成断言 `tiny-mode` 与实跑 probe 承接）。

## §6 验证与收口（父代理）

**收口面（本批 = 提示词文案一致性清理）**

- **交付**：⑩ 图谱优先三副本 → 一（保留 `common.md` §三「图谱优先」节，删 persona-normal / persona-engineering 各一行）；⑧ 工具路由口径 → 一套（`common.md` 去掉 `grep` 收尾定位半句，与 tool-* 三档对齐）；`PROMPT-COMMON.md` §2 结构清单同步（补 19b 行、正文与计数行均 27、表序修正）。
- **验**：装配面实跑 normal/engineering/coder 三场景 `图谱优先`=1（改前 3）、`grep 只作收尾定位`=false、`找文件与内容用 repo_graph`=true；`node --test test/integration/tiny-mode.test.mjs` = 7 pass / 0 fail；`doc_check(mode="gate")` 对 `PROMPT-COMMON.md` = PASS；全仓 `只作收尾定位` 零命中、`图谱优先` 仅剩 1 处。
- **独立评审**：轮次 1 = changes-required（🔴1 文档双值 + 🟡1 表序倒置，两处均由本轮改动引入），轮次 2 复核 = pass（2/2 Fixed）。
- **本批单元测试清理**：未新增任何 `.test.mjs`；`docs/batches/` 下本批零测试档。
- **集成集规模**：提示词文案改动，无代码逻辑改动进入集成面，**未跑集成**；集成由父侧收口运行（`not integration-test verified — the parent-side closeout run is the only integration-test run.`）。
- **未做 / 例外**：⑨（规划提示去工具名）不在本批（用户已裁定，台账 #151）；未跑全量集成。
- **收口语句**：⑩ 与 ⑧ 两处一致性问题已清，装配面读数证明口径收成一套、副本降为一处；一处独立评审通过。
