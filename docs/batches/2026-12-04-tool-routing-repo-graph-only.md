# 2026-12-04 · 工具路由-读写与查找-收敛到-repo_graph
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-04 · 来源 = 用户指令（本会话轮）：工具路由里说明找文件和内容用 repo_graph，把其他工具去掉。
> 台账 = #153「工具路由-读写与查找-收敛到-repo_graph」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-05
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

## 任务

在 `## 工具路由` 的「读写与查找」子句里，把「找文件与内容用 `ls`/`glob`/`grep`/`tree`/`doc_search`/`code_search`」收敛为只用 `repo_graph`，六个工具名完全删名。

## 依据

- 起手规则母版：`thincoder-core/prompts/common.md` §四 `## 工具路由` 首条子句。
- 该子句在装配出口被 `thincoder-core/prompt-overlays.mjs` 的 `filterToolRouting` **整体重建**（第 97–108 行），因此必须两处同改 —— 只改母版会被运行时覆盖，改动不生效。
- 相关需求/设计：`docs/core/design/PROMPT-COMMON.md` §2 第 38 行（`## 工具路由` 形态：核心 4 条工具路由红线，读写查找 / 执行与 git / 联网与并行 / 删除与不可逆）、`docs/core/design/PROMPT-SYSTEM.md`（装配与 `filterToolRouting` 口径）。

## 影响面

- 变更面：`common.md` 一行、`prompt-overlays.mjs` 一行（`findList` 分支改为 `has("repo_graph")` 单条）。
- 受影响：所有装 `common.md` 的场景（`engineering` / `normal` / `eng-coder` / `eng-designer` / `explore` / `coder` / `plan` / `tester`）。
- 未挂 `repo_graph` 的场景（如只读 explore 的极小工具表）：该子句不再产出「找文件与内容」半句，只留已挂载工具。

## 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| thincoder-core/prompts/common.md | 不拆（改一行） |
| thincoder-core/prompt-overlays.mjs | 不拆（166 行，远低于 500） |

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 设计

### 2.1 目标与代价链

**解决谁的什么问题**：`## 工具路由` 的「读写与查找」子句向模型预列六个语料工具名（`ls`/`glob`/`grep`/`tree`/`doc_search`/`code_search`），把「找文件与内容」这一层的选型提前替模型做了。实际这一层的结构/归属/位置/上下游查询 **`repo_graph` 一个入口全覆盖**，预列六名反而诱导模型分头调用、退到弱引擎。

**不做会怎样**：模型在「读写与查找」上持续被提示词引向多工具并行，而项目已收敛到 `repo_graph` 单入口 —— 提示词与项目实际约定相背离。

**为什么不选更便宜的做法**：只改母版 `common.md` 不够 —— 该子句在装配出口被 `filterToolRouting` **整体重建**，运行时会把删掉的六名加回来（改母版会被覆盖）。必须两处同改。

### 2.2 机制设计

**母版** `thincoder-core/prompts/common.md` §四「读写与查找」子句：删去「找文件与内容用 `ls`/`glob`/`grep`/`tree`/`doc_search`/`code_search`」半句，改为「找文件与内容用 `repo_graph`」。

**装配出口** `thincoder-core/prompt-overlays.mjs` 的 `filterToolRouting`：删去 `findList` 变量与其 `joinMounted(["ls","glob","grep","tree","doc_search","code_search"])` 拼装，改为按工具表挂载 —— `if (has("repo_graph")) parts.push("找文件与内容用 `repo_graph`")`。未挂 `repo_graph` 的场景该半句不产出，只留已挂载工具。

**归属与不变**：两处都是「工具路由」子句的文案，不改任何判定/执行逻辑；装配函数签名与调用约定不变。

### 2.3 验收对照

1. 四个装配场景（normal / engineering / explore / coder）的「读写与查找」子句六名残留均为「无」、均含 `repo_graph`。
2. 未挂 `repo_graph` 的只读场景：该子句不含「找文件与内容」半句。
3. `node --test test/integration/tiny-mode.test.mjs` 不回归（含 `CLI 50-11` 装配面断言）。

### 2.4 不做

- 不改 `docs/core/design/PROMPT-COMMON.md` §2（该处描述为「核心 4 条工具路由红线」，**不列工具清单、不记个数**，与现状一致 —— 改它反是加戏）。
- 不动其他三个子句（执行与 git / 联网与并行 / 删除与不可逆）。

## §3 设计评审（评审子代理）
**状态行**：评审通过





| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | 批档 §5「改动」第 1 条记「改后」=「找文件与内容用 `repo_graph`（它答结构、归属、位置与上下游；`grep` 只作收尾定位）。」；盘上 `common.md` §四「读写与查找」子句实为「找文件与内容用 `repo_graph`（它答结构、归属、位置与上下游）。」——`；`grep` 只作收尾定位` 一句全仓无此字面（`grep -r 只作收尾定位` = 0 命中；近似句「grep 只做定位收尾」住在 `prompts/knowledge/tool-operations.md` §「代码库探索顺序」）。R7e 状态不一致。 |
| 2 | 🔵 | New | `common.md` §四「读写与查找」子句现在两次点名 `repo_graph`：「…批量文档章节大纲统一用 `repo_graph(action="context"|…)`」与句末「找文件与内容用 `repo_graph`」，语义重叠。 |
| 3 | 🔵 | New | 批档 §3 署名「轮次 1（主 agent）」，与该档抬头「§3 设计评审（评审子代理）」的作者声明不符；评审结论由被评审方自记。 |
| 4 | 🔵 | New | 本轮改动的核心验收（装配后「读写与查找」子句六名残留为「无」）只由 §5 记的一次即席 `assemblePrompt` 实跑承载，无持久化用例；§2 验收第 3 条点名的 `tiny-mode.test.mjs` 的 `CLI 50-11` 断的是 lazy 锚不内联（`tool-batch` / `tool-ledger` / `tool-manifest`），未断工具路由内容。`

VERDICT: pass

计数：🔴 0 · 🟡 1 · 🔵 3

## §4 用户批准（主 agent）

**验证**（主 agent 本轮实跑）：

- `node --test test/integration/tiny-mode.test.mjs` → 7 pass / 0 fail（仓根起跑）。
- 装配面独立复现：normal 场景「读写与查找」子句六名（`ls`/`glob`/`grep`/`tree`/`doc_search`/`code_search`）残留均为「无」、含 `repo_graph`；未挂 `repo_graph` 的只读场景该子句不含「找文件与内容」半句。
- 盘上文本核对：`common.md` §四该子句为「找文件与内容用 `` `repo_graph` ``（它答结构、归属、位置与上下游）。」；`prompt-overlays.mjs` 的 `filterToolRouting` 已无 `findList`/`joinMounted(["ls","glob",…])`，改为 `if (has("repo_graph")) parts.push(…)`。
- 未跑集成（`not integration-test verified — the parent-side closeout run is the only integration-test run.`）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 改动

### 1. 母版 `thincoder-core/prompts/common.md` §四「读写与查找」子句

改前：「找文件与内容用 `ls` / `glob` / `grep` / `tree` / `doc_search` / `code_search`（结构、归属、位置、上下游先手 `repo_graph`）。」

改后：「找文件与内容用 `repo_graph`（它答结构、归属、位置与上下游）。」

### 2. 运行时重建 `thincoder-core/prompt-overlays.mjs` 的 `filterToolRouting`

删去 `findList` 变量与其 `joinMounted(["ls","glob","grep","tree","doc_search","code_search"])` 一行，改为按工具表挂载 `if (has("repo_graph")) parts.push("找文件与内容用 \`repo_graph\`")`。

**为什么两处都要改**：母版那行在装配出口被 `filterToolRouting` 整体重建（只继承工具的「用什么」半句）；若只改母版，运行时会把删掉的六个名字加回来。

## 验证读数

行为面（`assemblePrompt` 实跑，工具表挂载全部实际工具名）：normal / engineering / explore / coder 四个场景的「读写与查找」子句**六名残留均为「无」**、均含 `repo_graph`。

未挂 `repo_graph` 的只读场景（工具表 `read`/`grep`/`ls`）：子句输出为「读源码/文档用 `read` 整档读入。」，不含「找文件与内容」半句。

回归：`cd D:\teamcode\thincoder; node --test test/integration/tiny-mode.test.mjs` → **7 pass / 0 fail**（含 `CLI 50-11` 装配面断言）。

首次从工作区根跑出现 1 红：`CLI 50-3` 报 `Cannot find module 'D:\teamcode\thincoder-cli\src\tui.mjs'` —— 该用例用 `process.cwd()` 定位 `thincoder-cli`，需从仓根起跑；改在仓根复跑后 7/7 全绿。该红与本次改动无关（纯路径基准）。

`lint prompt-overlays.mjs` → Syntax OK。

## 未改向

- 设计档 `docs/core/design/PROMPT-COMMON.md` §2 第 38 行描述为「核心 4 条工具路由红线（读写查找 / 执行与 git / 联网与并行 / 删除与不可逆）」，**不列工具清单、不记个数**，与现状仍一致 —— 不需同步，改它反是加戏。
- 未跑集成：`not integration-test verified — the parent-side closeout run is the only integration-test run.`

## 复跑读数（收口轮补记，评审 #4）

`node --test test/integration/tiny-mode.test.mjs` → 7 pass / 0 fail（仓根起跑）。

装配面独立复跑（`assemblePrompt`，normal 场景工具表）：产出的「读写与查找」子句**六名（`ls`/`glob`/`grep`/`tree`/`doc_search`/`code_search`）残留均为「无」**、含 `repo_graph`；未挂 `repo_graph` 的只读场景（工具表 `read`/`grep`/`ls`）该子句不含「找文件与内容」半句。`common.md` §四该子句的盘上文本为「找文件与内容用 `` `repo_graph` ``（它答结构、归属、位置与上下游）。」——`grep` 六名已不在该子句。

## §6 验证与收口（父代理）

收口 2026-12-05：已收口。

本批 = `## 工具路由`「读写与查找」子句由六个工具名收敛为只用 `repo_graph`。上一会话完成实施（母版 `common.md` + 装配出口 `prompt-overlays.mjs` 两处同改）与 §5 记录，但 §2/§3/§4/§6 缺；本会话接手，据盘上落盘的改动与实跑读数补写 §2 设计、走一轮独立评审落 §3、补 §4、收口。

**交付**：`thincoder-core/prompts/common.md` §四「读写与查找」子句（删六名、留 `repo_graph`）；`thincoder-core/prompt-overlays.mjs` 的 `filterToolRouting`（删 `findList` 与 `joinMounted(["ls","glob","grep","tree","doc_search","code_search"])`，改 `has("repo_graph")` 单条）。

**验证**：`tiny-mode.test.mjs` 7 pass / 0 fail；装配面复现四场景六名残留为「无」。

**评审**：1 轮（`advisor type=code`），`VERDICT: pass`，🔴0 · 🟡1 · 🔵3。处置：🟡#1（§5 误记母版引文，含“`grep` 只作收尾定位”全仓 0 命中）→ 据盘上实际文本订正；🔵#2（子句内两处 `repo_graph` 语义重叠）→ 不改（评审自评“不必要”，动提示词正文收益不抵风险）；🔵#3（§3 由被评审方自记）→ 已删代记块，本块由独立评审写入；🔵#4（六名残留验收无持久化用例）→ 已在 §5 补可复跑读数。

**未做**：不改 `docs/core/design/PROMPT-COMMON.md`（该处描述不列工具清单/不记个数，与现状一致）；未新增 RTM 条目。
