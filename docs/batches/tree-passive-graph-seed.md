# 2026-12-07 · tree-passive-graph-seed
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = 用户裁定「tree当然也要被利用，否则做它干嘛？」—— 现有被动护栏种子集只收 grep/glob/ls/code_search，tree 的图列模型可见但不产生种子、不触发注入。。
> 台账 = #168「tree-passive-graph-seed」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-07
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 目标

把 `tree` 纳入被动图谱种子面：它的档行进入 `touchedCodeFiles` 采集并置 `graphPassivePending`，使「看过目录树」也带出未读必读清单，而不是只把图列摆在当场。

## 设计（判据与归属）

- **缺口事实**：`planning-graph-guardrail.mjs` 的 `GRAPH_PASSIVE_SEARCH_TOOLS = {grep, glob, ls, code_search}`；`read` 另走 `noteReadFootprint`。`tree` 两边都不在 ⇒ 它连 `usedProperLookup` 都不置，输出里的 `←N` / `hub` / `⚠环` / `入口` 只被当场读，不产生任何种子。
- **为什么不能照抄 `ls` 的解析**：`resultCodePaths` 对 `ls` 靠 `-  ` 前缀 + 行首路径；`tree` 的档行只有 **basename**，结构由 `├──` / `└──` 字形与四空格 / `│   ` 前缀表达。要还原路径必须沿缩进把祖先链拼回来 —— 只取 basename 会得到一堆同名歧义路径。
- **额度**：一次 `tree` 最多列 200 条。若全部入种子，40 档的整轮预算被一次广度纵览吃光，后续定向 `grep` / `ls` 挤不进一条。故设 `MAX_TREE_SEED_FILES = 12`（单次调用上限，按树的输出顺序取前 12 个档），保留 28 档给定向检索。判据：`tree` 回答的是「这棵树的形状」，不是「这些档都碰过」。
- **`count: true` 不产生种子**：摘要模式按设计只出目录行、不列档名，没有路径可采。这不是遗漏，是形态决定的。
- **其他行为不变**：`usedProperLookup` 由集合成员身份自动置位；`graphPassivePending` 同径；每路径两次上限、防滚雪球、按签名去重、图失败静默全部沿用，不新增分支。

## 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| thincoder-core/agent/planning-graph-guardrail.mjs | 集合加 `tree`；新增 `MAX_TREE_SEED_FILES` 与 `treeResultCodePaths`；`resultCodePaths` 按 tool 名分派。单档内改，不拆 |
| docs/core/design/REPO-GRAPH.md | §5 种子工具清单加入 `tree` 并写明单次上限 |
| docs/core/design/AGENT-LOOP.md | §7.3 同一份清单同步 |
| docs/core/design/TOOLS.md | §7.1 `tree` 条目补一句「档行进入被动种子采集、`count` 模式不产生种子」 |
| docs/core/requirements/REPO-GRAPH.md | F5② 与 F11 的清单同步 |
| docs/core/requirements/AGENT-LOOP.md | §2 被动护栏句同步 |
| docs/batches/tree-passive-graph-seed.test.mjs | 批内单测：解析还原路径、目录行不产种子、层标识剥离、单次上限、`count` 模式零种子。收口时删除 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | 严重度 | 状态 | 证据（指针） |
|---|---|---|---|
| 1 | 🔵 | New | docs/core/design/REPO-GRAPH.md §5「种子位与整体上限不与四工具区别对待。」（同节上一句已列 grep / glob / ls / tree / code_search 五项） |
| 2 | 🔵 | New | thincoder-core/agent/planning-graph-guardrail.mjs `noteReadFootprint` 文档注释「`read` 与 grep / glob / ls / code_search **同权**进入种子采集与被动待发位」 |
| 3 | 🔵 | New | thincoder-core/agent/planning-graph-guardrail.mjs「if (out.length >= MAX_TREE_SEED_FILES) break」× tools/tree.mjs `walk` 的 `kept.sort(...)` + 立即递归（DFS 序） |

计数：🔴 0 · 🟡 0 · 🔵 3（共 3 条，全部可选）
VERDICT: pass

### 轮次 2（主 agent）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔵 | 已修 | 改动文件的 `noteReadFootprint` 注释原本把成员写成 `grep` / `glob` / `ls` / `code_search`，加 `tree` 后成过期枚举；改为指向 `GRAPH_PASSIVE_SEARCH_TOOLS` 单源 |
| 2 | 🔵 | 已修 | 设计档 `REPO-GRAPH.md` §5 仍留「不与四工具区别对待」「与上述四工具走同一个种子采集」两处旧计数；改为「上述搜索工具」 |
| 3 | 🔵 | 已修 | `MAX_TREE_SEED_FILES = 12` 的**取法**只在批档写过、设计档没写；设计档 §5 补「取法 = 树的 DFS 输出序前 12 个档」 |

核验主张：`GRAPH_PASSIVE_SEARCH_TOOLS` 加入 `tree` 后由集合成员身份自动置位 `usedProperLookup` 与 `graphPassivePending`，`planning-step.mjs` 无需加分支 —— 与该档现有的「谁算种子住 `planning-graph-guardrail.mjs`」单源结构一致；`count: true` 只出目录行，`treeResultCodePaths` 因无 `├──` / `└──` 行而返回空，行为与设计一致。

VERDICT: pass
计数：n=3 · pass=3 · changes-required=0

## §4 用户批准（主 agent）

用户原话：「tree当然也要被利用，否则做它干嘛？」—— 否掉「只补设计说明」的候选，要求 `tree` 真正进入被动回路。本批按该裁定实施，未把范围缩回文档层。

用户此前定下的两项约束继续适用：改写只落本仓（`thincoder`），不碰 `d:\xinbo-network`；判词对照的真模型评测归 `scripts/prompt-behavior-eval.mjs` 真实模式，本批不跑。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

**改动**（单档 + 五份文档）

- `thincoder-core/agent/planning-graph-guardrail.mjs`：
  - `GRAPH_PASSIVE_SEARCH_TOOLS` 加入 `"tree"` —— 集合成员身份自动置 `usedProperLookup` 与 `graphPassivePending`，不需要在 `planning-step.mjs` 加分支。
  - 新增 `MAX_TREE_SEED_FILES = 12`。
  - 新增 `treeResultCodePaths(args, resultText)`：按 `├──` / `└──` 字形与四空格 / `│   ` 缩进还原祖先链（`tree` 只输出 basename，直接取名字会得到同名歧义路径）；目录行只入栈不产种子；剥掉档名后的层标识；只收 `RESULT_CODE_PATH_RE` 认得的源码扩展名（与 `ls` / `grep` 同判据）；单次调用到 12 条即停。
  - `resultCodePaths` 按 tool 名分派到上述实现，其余工具走原路径零变。
- 文档同轮同步：`REPO-GRAPH.md` §5、`AGENT-LOOP.md` §7.3、`TOOLS.md` §7.1 的 `tree` 条目、需求 `REPO-GRAPH.md` F5② 与 F11、需求 `AGENT-LOOP.md` §2。

**验证读数**

- 批内单测 `docs/batches/tree-passive-graph-seed.test.mjs`：**7 pass / 0 fail**。其中 ⑥ 直接断言机制而不只是解析：一次 `tree` 结果经 `recordPlanningTurnOutcome` 后 `graphPassivePending === true` 且三个路径进 `touchedCodeFiles`；⑦ 断言 `count` 模式不置位。
- `node --check` 与 `lint`：`Syntax OK`。
- `doc_check --mode gate`（五份同步档）：**PASS**。
- 三份 planning 回归 `2026-11-28-planning-step-task-sync` / `2026-11-28-live-run-fixes-2` / `2026-11-29-distill-turnblock-cache`：各 1 条失败。**定向 `git stash push -- thincoder-core/agent/planning-graph-guardrail.mjs` 后复跑，失败数与条目完全相同** ⇒ 改动前既存基线（那条断言比的是 `prompts/planning-next-moves.md` 的文案，本批未碰该档），不是本批引入。`2026-11-29-tiny-planning-step` 1 pass / 0 fail。
- 解析面口径：`treeResultCodePaths` 交原始路径（`join` 在 Windows 上给 `\`），归一化仍在种子边界由 `normalizeRelPath` 完成 —— 与 `glob` / `ls` 同一契约，测试按那个真实消费面断言。

**未做**

- 未跑集成全量（归父侧收口运行）。
- 未给 `tree` 的 schema 描述加「会带出未读清单」之类的话：那是行为而不是参数语义，`tree` 的参数表里没有可挂的字段；说明落在 `TOOLS.md` §7.1 与需求档。
- `MAX_TREE_SEED_FILES = 12` 是取值判断（40 档总分给定向检索留 28），没有实测最优值；写进设计与需求档，便于后续按实际效果调整。

## §6 验证与收口（父代理）

收官：`tree` 已进被动图谱种子面。`GRAPH_PASSIVE_SEARCH_TOOLS` 加入 `tree`，`tree` 的档行经 `treeResultCodePaths` 沿 `├──` / `└──` 与缩进还原成真实路径进入 `touchedCodeFiles`，下一轮执行前带出未读必读清单；单次调用上限 `MAX_TREE_SEED_FILES = 12`（DFS 输出序前 12 档），`count: true` 天然零种子。

验证：批内单测 7 pass（含两条机制级断言：`graphPassivePending` 置位、`count` 模式不置位）；`lint` / `node --check` OK；`doc_check --mode gate` PASS。三份 planning 回归各 1 条失败，已用定向 `git stash push -- thincoder-core/agent/planning-graph-guardrail.mjs` 取证为**改前既存基线**（断言比的是 `prompts/planning-next-moves.md` 文案，本批未碰该档），不计入本批。

未做：集成全量未跑（归父侧收口）；`12` 是取值判断、无实测最优值。
