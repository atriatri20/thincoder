# 2026-12-04 · planning-repo-graph-unconditional
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-04 · 来源 = 用户 2026-12-04：规划步检查单第 3 段对 `repo_graph` 的限定（枚举式「定位与结构问题」+ 次序叙事「不是 grep 之后的补充」）具误导性，应改为不加限定的表述。。
> 台账 = #150「planning-repo-graph-unconditional」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-04
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

## 裁定与来源

- 用户 2026-12-04（原话）：「「先手，不是 grep 之后的补充」这句话反而会误导。」「另外，不要给repo_graph加限定！」「是我说的不够明白吗？你为什么要给repo_graph加限定？！」「为啥非要加几句废话？」
- 前情：批 #145（已冻结）在检查单第 3 段加入工具次序规则，写成「定位与结构问题以 `repo_graph` **起手**（结构/归属/定位/上下游/影响面），字面词定位才用 `grep`/`glob` —— `repo_graph` 是先手，不是 grep 之后的补充」。用户裁定该写法**误导**：它给 `repo_graph` 挂了枚举式限定（「定位与结构问题」）与次序叙事（「先手 / 不是之后的补充」），而正确形态是**不加限定**。
- 用户明确：不要补「判据」之类的替代限定句（「为啥非要加几句废话？」）。本次只删限定与次序叙事，不新增任何替代句。

## 目标与验收

- 目标：检查单第 3 段中 `repo_graph` 的表述**不含前置限定**（不枚举适用问题类型）、**不含次序叙事**（不出现「先手」「不是…之后的补充」「先…才…」这类先后关系），`grep`/`glob` 不再是「之后」「补充」的下游角色。
- 验收 1：以 `read` 回读 `thincoder-core/prompts/planning-next-moves.md` 第 3 段并逐字摘录改后全文；该全文不含限定前置（不枚举 `repo_graph` 的适用问题类型）、不含次序关系（无「先手」「补充」「先…才…」这类前后序表述）。
- 验收 2：设计档 `docs/core/design/AGENT-LOOP.md` §7.3 不再登记「与 `TOOL_ROUTING` 一行『先手』同词同义」的次序表述，与检查单一致。
- 验收 3：`doc_check(mode:"gate")` PASS；`node scripts/prompt-refs-check.mjs` 命中数不高于基线。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 设计

### 2.1 落点与改法（只删，不加）

**改点 1 —— `thincoder-core/prompts/planning-next-moves.md` 第 3 段**

删去：`定位与结构问题以 `repo_graph` **起手**（结构/归属/定位/上下游/影响面），字面词定位才用 `grep`/`glob` —— `repo_graph` 是先手，不是 grep 之后的补充；`

保留该段其余部分（「列 1–3 个具体工具交付动作」与两条既有裁定句）。改后第 3 段不出现 `repo_graph`/`grep`/`glob` 的字面 —— 工具选择不在检查单里再作限定。

**改点 2 —— `docs/core/design/AGENT-LOOP.md` §7.3「检查单与输出形态」条**

删去 #145 登记的那句次序表述（「…与 `TOOL_ROUTING` 一行「先手」同词同义」整句），使设计档与检查单一致。

### 2.2 为什么不加替代句

用户裁定明确：不给 `repo_graph` 加限定，也不以「判据」等新句替代（「为啥非要加几句废话？」）。工具选型判据已存在于 `TOOL_ROUTING` 一行的分工描述（`planning-prompt.mjs`），检查单不必复述。

### 2.3 现成件三答

- `existing:` `TOOL_ROUTING`（`thincoder-core/agent/planning-prompt.mjs` 的 `const TOOL_ROUTING`，含 `repo_graph` 条目「结构/归属/定位/上下游/影响面——先手」）—— 工具选型判据的既有落点，本批不动它；以及检查单第 2 段「先用 `repo_graph` 的 `context` 动作拿齐归属与上下游清单」（无条件先用，符合用户要求，本批不动）。
- `none found:` 查过「检查单里是否已有**不挂限定**的 `repo_graph` 指令」这一面 —— 第 2 段是无条件先用（可用），第 3 段那正是本批要删的限定句；全仓 `先手` 字样穷尽清单只命中 `planning-prompt.mjs` 的 `TOOL_ROUTING` 行与 `planning-next-moves.md` 第 3 段（待删）。
- `existing but unusable:` 检查单第 3 段原句不可留 —— 它给 `repo_graph` 挂了枚举式限定（「定位与结构问题」）与次序叙事（「先手」「不是 grep 之后的补充」），用户裁定该形态误导；其残留价值（工具分工）已由 `TOOL_ROUTING` 一行承载，故删而不替换。

### 2.4 不做

- 不新增判据句、不加枚举、不写次序。
- 不改任何 `.mjs`（纯提示词/设计档）。
- 不改 `TOOL_ROUTING`、不改第 2 段。

### 2.5 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| thincoder-core/prompts/planning-next-moves.md | 删第 3 段的限定与次序叙事 |
| docs/core/design/AGENT-LOOP.md | 删 §7.3 登记的次序表述 |

### 2.6 督查证据行

B 类：无外部面（纯仓内提示词与设计档文本，不涉外部软件/框架/服务行为）。

### 2.7 集成 delta

无 —— 本批不改集成测试面，也不新增集成测试（纯提示词文本）。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | 批档 §1 验收 1「`planning-next-moves.md` 第 3 段不含「先手」「之后的补充」「定位与结构问题」字样」—— 三个词各是编辑前片段的字面，改后自然零命中；它验的是指定词不在场，不是 §1 目标所声明的「不含前置限定、不含次序叙事」，且属锁文本的在场锚（`planning-next-moves.md` 第 5 行现文逐字在场） |
| 2 | 🟡 | New | 批档 §2.3「现成件」缺 `existing: …` / `none found: …` / `existing but unusable: …` 三答形式，也未点名查过哪些面（同节「无外部面」写作在 §2.6，与三答不通用）；§2.5 机读清单、§2.6 督查证据行、§2.7 集成 delta 均在 |

VERDICT: pass
计数：🔴 0 · 🟡 2 · 🔵 0

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施记录（主 agent）

**改动 1 —— `thincoder-core/prompts/planning-next-moves.md` 第 3 段「下一动作」**

删除该段内的次序/限定句（原文）：

> 定位与结构问题以 `repo_graph` **起手**（结构/归属/定位/上下游/影响面），字面词定位才用 `grep`/`glob` —— `repo_graph` 是先手，不是 grep 之后的补充；

改后第 3 段全文：`3. **下一动作**：列 1–3 个具体工具交付动作；已裁定不得改成重新提方案或再次选择。待改清单、方案和做法确认只是内部工作，不得安排成写盘前停点或收尾。`

效果：第 3 段不再出现 `repo_graph` / `grep` / `glob` 任一字面。

**改动 2 —— `docs/core/design/AGENT-LOOP.md` §7.3「检查单与输出形态」**

删除 #145 登记的同款次序表述（原文）：

> **下一动作段规定工具次序：定位与结构问题（结构/归属/定位/上下游/影响面）以 `repo_graph` 起手，字面词定位才用 `grep`/`glob`，`repo_graph` 是先手而非 grep 之后的补充**（与「场景提示与工具面」的 `TOOL_ROUTING` 一行「先手」同词同义）；

**不动**：检查单第 2 段「先用 `repo_graph` 的 `context` 动作拿齐归属与上下游清单」（无条件，保留）；`planning-prompt.mjs` 的 `TOOL_ROUTING`「先手」行；任何 `.mjs` 代码。

### 验证读数

| 项 | 读数 |
|---|---|
| 回读 `planning-next-moves.md` | 第 3 段无 `repo_graph`/`grep`/`glob`；第 2 段 `repo_graph` 保留 |
| `doc_check(mode:"gate")`（两档） | PASS |
| `prompt-refs-check` | 命中 21 = 基线 21（未上升；该命令基线红，按要求只验不升） |
| 代码改动面 | 无（全批仅 2 档 `.md`） |

## §6 验证与收口（父代理）

### 收口与验证文字（主 agent）

**本批做了什么**：删除规划步检查单第 3 段对 `repo_graph` 的限定与次序叙事（#145 引入），并同步删除 `AGENT-LOOP.md` §7.3 登记的同款表述，消除两档打架。`repo_graph` 的「无条件起手」语义由其余三处承载（场景提示 `start`、`TOOL_ROUTING`「先手」行、检查单第 2 段「先用 `repo_graph` 的 `context` 动作」），本批一字未动。

**为什么改**：用户 2026-12-04 裁定 —— 该限定（枚举式「定位与结构问题」+ 次序叙事「不是 grep 之后的补充」）会被读成「先 `repo_graph` 再 `grep` 的两步次序」或「`repo_graph` 优先」的软偏好，偏离「按问题类型分流」的实际关系；且 `repo_graph` 不应被加任何前置条件。

**验证**：`doc_check(mode:"gate")` 两档 **PASS**；回读第 3 段无 `repo_graph`/`grep`/`glob` 字面；`prompt-refs-check` 命中 21 = 基线 21（未上升）。未跑全量集成 —— `not integration-test verified — the parent-side closeout run is the only integration-test run.`

**改动面**：2 档 `.md`、零代码。工作树状态，未提交。
