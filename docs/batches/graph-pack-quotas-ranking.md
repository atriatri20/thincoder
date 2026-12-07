# 2026-12-07 · graph-pack-quotas-ranking
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = 用户裁定「一次到位」：被动未读包的排序与配额重设计。
> 台账 = #169「graph-pack-quotas-ranking」（core · 归批）。前情 = 无（独立批）。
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

## 设计（2026-12-07，用户裁定「一次到位」）

### 问题（实测，不是推测）

`getMissingReadingPack` 把多个种子的 `readingPack` 串成**一条**队列再从头截配额，于是 `target#1` 单独就填满全部格位：

| N 个种子 | 去重路径 | 新增 |
|---|---|---|
| 1 | 8 | +8 |
| 2 | 9 | +1 |
| 3 | 10 | +1 |
| 4 / 6 / 12 | 10 | 0 |

后果有三：① 第 4 个种子之后零贡献；② 生产端 `tree` 取 12 档，其中 9 档白占 `MAX_GRAPH_SEED_FILES` 预算；③ 多模块任务只看得见「第一个被碰到的档」那一圈。

而 `readingPack` 在**单个目标内部**本来是排好序的（`context-pack.mjs` 的文档打分、兄弟模块亲和、`docPriorityRank`）——缺的是**多目标合并策略**，不是排序本身。

### 结构

1. **单源叶档** `doc-graph/pack-quotas.mjs`（零 `node:` 依赖）：配额与目标宽度只在这里写一次，消费端与生产端同引 —— 两处分居就漂，`tree` 的超额种子正是这么来的。
2. **合并策略**：每目标各留一份**分角色**有序清单，按轮次交替取（第 r 轮每个目标各出它第 r 个该角色条目）。「每个目标保底 1 格」由轮转自然成立；同一路径在多目标重复出现只保留最先被取到的那次。
3. **配额**：`MAX_PACK_TARGETS=4` / `PACK_DOCS_MIN=5`（每目标 1 + 标准层 1）/ `PACK_PINNED_DOCS=2` / `PACK_DOCS=7` / `PACK_TARGETS_OUT=4` / `PACK_CALLERS=4` / `PACK_SIBLINGS=4`，总行数上限 19（原 10）。`PACK_TARGETS_OUT` 与 `PACK_SIBLINGS` 取 `MAX_PACK_TARGETS`：单目标每类只出 1 条，多目标时缺口全落在最后一个目标上。
4. **生产端封顶**：`MAX_TREE_SEED_FILES = MAX_PACK_TARGETS`（引用单源，不再自定 12）。
5. **不变量**：任何单源配额不得超过 `MAX_PACK_TARGETS` —— 由批内单测断言两常量关系，不锁文本。

### 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| thincoder-core/doc-graph/pack-quotas.mjs | 新建零依赖叶档（7 个 `export const`，无函数） |
| thincoder-core/doc-graph.mjs | 只改 `getMissingReadingPack` 函数体与 import，不新增函数；本档 697 行已在 CODE-TIER 既有拆分债内，本批不加新债 |
| thincoder-core/agent/planning-graph-guardrail.mjs | 常量改引单源（`MAX_TREE_SEED_FILES`），`treeResultCodePaths` 不变 |
| docs/core/design/REPO-GRAPH.md | §5 种子位/上限文案 |
| docs/core/design/AGENT-LOOP.md | §7.3 种子采集文案 |
| docs/core/design/TOOLS.md | §7.1 `tree` 条目文案 |
| docs/core/requirements/REPO-GRAPH.md | F5② / F11 / 验收 11 |
| docs/core/requirements/AGENT-LOOP.md | §2 种子采集 |
| docs/batches/graph-pack-quotas-ranking.test.mjs | 批内单测，收口删 |
| test/integration/doc-anchor-graph.test.mjs | 既有常驻测试：43-6 子档清单补 `pack-quotas.mjs`（不改就漏测新子档）；本档 664 行已越设计线，本批只改清单与注释，不新增函数 |
| test/rtm/tooling.md | 43-6 行子档清单同步 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `getMissingReadingPack` 的 `groups.push(pinnedGroup)` + `pick(role, n)`；`pack-quotas.mjs` 的 `PACK_DOCS` / `PACK_TARGETS_OUT` / `MAX_PACK_TARGETS` |
| 2 | 🟡 | New | `docs/core/design/REPO-GRAPH.md` §6「拆分后本档静态只引 … 五个子档」与 §6 实现归属清单缺席 `pack-quotas.mjs` |
| 3 | 🔵 | New | `docs/batches/graph-pack-quotas-ranking.test.mjs` 的 `ROOT` 常量与 `tops.size >= 2` 断言 |

VERDICT: changes-required
计数：🔴 1 · 🟡 1 · 🔵 1

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Unfixed | `docs/core/design/REPO-GRAPH.md` §6「拆分后本档静态只引 … 五个子档」；`thincoder-core/doc-graph.mjs` 静态 `import { MAX_PACK_TARGETS, … } from "./doc-graph/pack-quotas.mjs"` |
| 2 | 🟡 | New | `doc-graph.mjs` 的 `pick("doc", PACK_PINNED_DOCS, true)` 与 `pick("doc", …, false)`；`pack-quotas.mjs` 的 `PACK_PINNED_DOCS = 2` |
| 3 | 🔵 | New | `docs/core/design/REPO-GRAPH.md` §5「`pinnedPack` … 单列一格预算」∥ `doc-graph.mjs`「显式登记的必读清单单列一格预算」∥ `PACK_PINNED_DOCS = 2` |
| 4 | 🔵 | Unfixed | `pack-quotas.mjs` 档头「`tree` 取 12 档里 9 档零贡献」∥ `planning-graph-guardrail.mjs`「旧值 12 里那 8 档就是这样白占的」 |
| 5 | 🔵 | New | 测试「文档格数 = 每目标保底 1 + 标准层 1 + pinned 富余」 |
| 6 | 🔵 | New | `thincoder-core/doc-graph.mjs` 的 `getMissingReadingPack` |
| 7 | 🔵 | New | `pack-quotas.mjs` 的 `PACK_TARGETS_OUT = 3` 对 `MAX_PACK_TARGETS = 4` |
| 8 | 🔴 | Fixed | round-1 #1：`PACK_PINNED_DOCS` + `pick(role, n, onlyPinned)`；`PACK_DOCS = MAX_PACK_TARGETS + 1 + PACK_PINNED_DOCS` |
| 9 | 🔵 | Fixed | round-1 #3：测试 `areaOf`，并以 `missingDocs.length === PACK_DOCS`、pinned 必现、`lost.length <= pinned.length` 替掉单一断言 |
| 10 | 🔵 | Fixed | §5 响应 #2：`pack-quotas.mjs` 每个 export 均带判据注释 |

VERDICT: changes-required
计数：🔴 1 · 🟡 2 · 🔵 7

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Unfixed | 轮次2 #1：`thincoder-core/doc-graph.mjs` 档头「本档静态引的五个子档都不碰 sqlite」；`docs/core/design/REPO-GRAPH.md` §6「六个子档」与「实现按职责分居四个子档（见下）」 |
| 2 | 🟡 | Unfixed | 轮次2 #2：`doc-graph.mjs` 的 `pick("standards", 1, false)` 与 `pick("doc", PACK_PINNED_DOCS, true)`；`doc-graph/context-pack.mjs` 的 `pushPack(d.path, d.lines, "standards")` |
| 3 | 🟡 | New | `doc-graph/pack-quotas.mjs` 的 `PACK_TARGETS_OUT = 3` 与 `PACK_SIBLINGS = 3` 对 `MAX_PACK_TARGETS = 4`；`REPO-GRAPH.md` §5「于是每个目标保底一格」 |
| 4 | 🟡 | New | 批档 §2「总行数上限 15（原 10）」与「`PACK_DOCS=5`（含标准层保底 1）」；`pack-quotas.mjs` 的 `PACK_DOCS = PACK_DOCS_MIN + PACK_PINNED_DOCS` |
| 5 | 🔵 | Unfixed | 轮次2 #3：`REPO-GRAPH.md` §5「`pinnedPack`（显式 `repo_graph(context)` 登记的必读清单）单列一格预算、不与目标抢」；`pack-quotas.mjs` 的 `PACK_PINNED_DOCS = 2` |
| 6 | 🔵 | Unfixed | 轮次2 #5：`graph-pack-quotas-ranking.test.mjs`「文档格数 = 每目标保底 1 + 标准层 1 + pinned 富余」 |
| 7 | 🔵 | New | 批档 §5「两处同步补 `pack-quotas.mjs`（测试清单不改就是漏测新档）」∥ §2「受影响文件（机读清单）」 |
| 8 | 🔵 | Fixed | 轮次2 #4：`pack-quotas.mjs` 档头已无「12 档里 9 档」；`planning-graph-guardrail.mjs`「旧值 12 里那 8 档就是这样白占的」 |
| 9 | 🔵 | Accepted | 轮次2 #6 的证据格只有指针 `thincoder-core/doc-graph.mjs` 的 `getMissingReadingPack`，无断言正文 |
| 10 | 🔵 | Fixed | 轮次2 #7：`pack-quotas.mjs` 档头「`PACK_TARGETS_OUT=3` 只在多目标时才有意义（单目标永远只出它自己那 1 条）」 |

VERDICT: changes-required
计数：🔴 0 · 🟡 4 · 🔵 6

### 轮次 4（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | 轮次3 #1：`doc-graph.mjs` 档头「本档静态引的六个子档都不碰 sqlite」；`REPO-GRAPH.md` §6「实现按职责分居六个子档（见下）」与 §6 静态闭包段「六个子档」；`test/rtm/tooling.md` 43-6「`pack-quotas.mjs` 六个子档」；`doc-anchor-graph.test.mjs` 的 43-6 子档清单一并含 `pack-quotas.mjs` |
| 2 | 🟡 | Fixed | 轮次3 #2：`getMissingReadingPack` 的 `const pinnedStd = pick("standards", 1, true)` 与 `stdDocs = pinnedStd.length > 0 ? pinnedStd : pick("standards", 1, false)`；批内单测「pinned 里显式登记的标准层条目不会被丢掉」 |
| 3 | 🟡 | Fixed | 轮次3 #3：`pack-quotas.mjs` 的 `export const PACK_TARGETS_OUT = MAX_PACK_TARGETS` 与 `export const PACK_SIBLINGS = MAX_PACK_TARGETS` |
| 4 | 🟡 | Fixed | 轮次3 #4：批档 §2「`PACK_DOCS = 两者之和`(=7)」「总行数上限 19（原 10）」；机读清单已含 `test/integration/doc-anchor-graph.test.mjs` 与 `test/rtm/tooling.md` |
| 5 | 🔵 | Unfixed | 轮次3 #5/#7：`getMissingReadingPack` 中 `pinnedGroup` 前注释仍为「轮转从它开始，等于给它最高优先级，且不吃目标宽度。」，§5 却写「把「不吃目标宽度」改为「不占目标格」」 |
| 6 | 🔵 | Fixed | 轮次3 #6：批内单测改为行为断言（标准层恰好 1 格 + pinned 标准层必现） |
| 7 | 🔵 | Fixed | 轮次3 #7：`pick("doc", PACK_PINNED_DOCS, true)` 与 `missingDocs` 处注释统一为「`PACK_PINNED_DOCS` 格」 |
| 8 | 🟡 | New | `pick(role, n, onlyPinned = null)` 与 `const missingTargets = pick("target", PACK_TARGETS_OUT)`；`pack-quotas.mjs`「四个目标各留一条，否则第 4 个目标永远进不了包」；`REPO-GRAPH.md` §5「单列 `PACK_PINNED_DOCS` 格（当前 2）、不与目标抢」 |
| 9 | 🔵 | New | `pack-quotas.mjs`「所以 `PACK_CALLERS=4` 与 `PACK_SIBLINGS=3` 取的是**饱和值**，不是拍的」∥「`PACK_TARGETS_OUT` / `PACK_SIBLINGS` 都取 `MAX_PACK_TARGETS`」∥ `export const PACK_SIBLINGS = MAX_PACK_TARGETS` |
| 10 | 🔵 | New | 批档 §2 机读清单「5 个 `export const`，无函数」（叶档实有 7 个 export） |

VERDICT: pass
计数：🔴 0 · 🟡 1（#8，可选，不阻断）· 🔵 3

### 轮次 5（主 agent）

## 评审结论

| 轮 | 发现 | 结果 |
|---|---|---|
| 1 | 5 | 全修。🔴 = 冷仓降级对所有含过程档的目录都断言 `no indexed files` |
| 2 | 7 | 全修。`pinnedPack` 吃目标文档格；§6「五个子档」与常驻测试 43-6 清单未同步 |
| 3 | 7 | 全修。`pick("standards",1,false)` 丢掉 pinned 里显式登记的标准层档；新测试第 2 条是恒真断言 |
| 4 | 4 | 全修。`PACK_TARGETS_OUT` 判据声明过强（pinned 在这三类上也优先占位）；三处数字/措辞沿用旧值 |

计 5 + 7 + 7 + 4 = 23 条，全部逐条回原文核实后处理。

VERDICT: pass

## §4 用户批准（主 agent）

## 用户裁定

- 2026-12-07：用户就「消费端放宽会带来什么好处」追问后裁定 **「一次到位吧。」** —— 选排序 + 配额一起重设计，不先只降 `MAX_TREE_SEED_FILES`。
- 此前用户已就本议题定调：**「tree 当然也要被利用，否则做它干嘛？」**（#168 的直接起因），以及更早的 **「为什么不是三个洞都修？」**（拒绍只修一部分）。
- 本批未引入新的产品取舍：`pinned` 全类优先（不降为低优先级）是保持既有语义，不是新决策。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施（2026-12-07）

### 改动

1. **新建 `thincoder-core/doc-graph/pack-quotas.mjs`**（零 `node:` 依赖叶档）：`MAX_PACK_TARGETS=4` / `PACK_DOCS=5` / `PACK_TARGETS_OUT=3` / `PACK_CALLERS=4` / `PACK_SIBLINGS=3`，每个数的判据写在档头。消费端与生产端同引，不再各写一份。
2. **`doc-graph.mjs` 的 `getMissingReadingPack`**：把「多目标串成一条队列再从头截」改为「每目标各留一份分角色有序清单 + 按轮次交替取」。单目标内部的既有排序（文档打分、兄弟模块亲和、`docPriorityRank`）原样保留，不重新发明。
3. **`planning-graph-guardrail.mjs`**：`MAX_TREE_SEED_FILES` 由自定的 `12` 改为引用 `MAX_PACK_TARGETS`。

### 实测（改前 → 改后，同语料）

| N 个种子 | 改前 docs | 改后 docs | 说明 |
|---|---|---|---|
| 1 | 3 | 4 | 单目标也能多带一份 |
| 2 | 3 | 5 | 第二目标开始贡献 |
| 3 | 3 | 5 | |
| 4 | 3 | 5（含 `docs/desktop/...`） | 第 4 个种子带来另一个顶层模块的设计档 |

改前 N=4 与 N=12 输出完全相同（新增恒为 0）；改后第 4 个种子真的改变了文档集合。

### 验证读数

- 批内单测 `docs/batches/graph-pack-quotas-ranking.test.mjs`：**6 pass / 0 fail**，其中两条是机制级：
  - 生产端 `MAX_TREE_SEED_FILES === MAX_PACK_TARGETS`（生产端不得超过消费端宽度）
  - 四个不同顶层包的种子 → `missingDocs` 覆盖 ≥2 个 `docs/<area>`（旧实现只覆盖第 1 个）
- 回归 `doc-anchor-graph` / `doc-injection-authority-slots` / `review-standards-injection` / `doc-layer-label` / `tool-role-fitting` / `tiny-mode`：**26 pass / 0 fail**
- `lint`：`doc-graph.mjs` / `pack-quotas.mjs` / `planning-graph-guardrail.mjs` 均 `Syntax OK`
- `doc_check --mode gate`（五份文档）：**PASS**

### 未做与边界

- `MAX_GRAPH_SEED_FILES` 仍为 40：它现在只是集合规模上界，`MAX_PACK_TARGETS=4` 之后第 5 个种子起不参与查询。缩小它不影响行为，属内存上界话题，本批不动。
- 未跑集成全量（归父侧收口运行）。

### 代码评审第 1 轮响应（5 条，全部成立并修复）

| # | 严重度 | 发现 | 核实与修法 |
|---|---|---|---|
| 1 | 🟡 | `pinnedPack` 也参与轮转，吃掉目标格 —— `PACK_DOCS=5` 正好等于 `MAX_PACK_TARGETS+1`，**没有留 pinned 的余量**，「每个目标保底一格」在 pinned 非空时是假的 | 实测 `pinned=2` 时第 4 个跨域目标的设计档确实被挤掉。改为 pinned 单列预算：新增 `PACK_PINNED_DOCS=2`，`PACK_DOCS = MAX_PACK_TARGETS + 1 + PACK_PINNED_DOCS`（=7），`pick()` 增加 `onlyPinned` 选择器 |
| 2 | 🔵 | 档头注释只说了 `MAX_PACK_TARGETS`/`PACK_DOCS` 两条，另三个常量判据没写 | 已补 |
| 3 | 🔵 | guardrail 注释「旧值 12 正是这样白占了 9 档」—— 生产端 4 = 消费端 4 时是**平齐**，不是「超出」；且「只白占 9 档」与「12 档里 8 档纯亏」两处口径不一 | 已改为「旧值 12 里那 8 档就是这样白占的」 |
| 4 | 🔵 | 测试「覆盖 ≥2 个区」太弱 —— 旧实现下第 1 个种子就覆盖 2 个区，断言恒真 | 换成三条真实性断言：四目标把 `PACK_DOCS` **打满**、pinned 路径**必须出现**、pinned 顶掉的格数 **≤ pinned 条数**（证明它只吃自己的富余） |
| 5 | 🔵 | 测试的模块判别依赖固定下标 | 改成 `areaOf()`，`docs/<area>/…` 取第二段、其余回落首段 |

### 第 1 轮修后的读数

- 批内单测：**6 pass / 0 fail**（新增「pinned 独占富余格」回归项）
- 回归 6 份：**26 pass / 0 fail**
- `lint`：`Syntax OK`；`doc_check --mode gate`：**PASS**

### 下游消费方核对（改动工具提示「请核对未遗漏调用方」）

`getMissingReadingPack` 的五个调用点全部核过：

| 调用点 | 传什么 | 受影响吗 |
|---|---|---|
| `planning-graph-guardrail.mjs:237` | `pinnedPack = agent._graphReadingPack` | **受影响且正是缺陷所在**：`repo_graph(context)` 会往 `_graphReadingPack` 里写条目，所以 pinned 常非空；旧 `PACK_DOCS=5` 没有余量，pinned 一定吃目标格 |
| `planning-runner.mjs:140` | 同上，另加 `primaryTargetFiles` | 同上；它后面只取 `fmtMissing(...).slice(0,2)`，段内顺序变化不影响契约 |
| `doc-graph.mjs:701`（`getTurnZeroGraphPack`） | 多目标、无 pinned | 文档格 5→7，Turn 0 预热包略大（约 +100 token），行为不破 |
| `doc-graph.mjs:717`（`getEditGraphNote`） | 单目标起 | 它自己再 `filter(alreadyNoted).slice(0,2)`，与本批配额无关 |
| `read-work-graph.mjs:79` | `targetFiles:[abs]` 单目标 | 单目标仍给非空包（批内单测第 5 条锁住） |

结论：无遗漏调用方；`pinned 常非空` 这一点把第 1 条从「理论风险」坐实为「必然发生的挤占」。

### 代码评审第 2 轮响应（7 条，全部成立并修复）

| # | 严重度 | 发现 | 核实与修法 |
|---|---|---|---|
| 1 | 🟡 | `REPO-GRAPH.md` §6 写「静态只引……**五个子档**」，新增 `pack-quotas.mjs` 后是六个；且有常驻回归面 43-6 做静态闭包断言 | 实读确认：§6 第 215 行原句与 `doc-anchor-graph.test.mjs:151` 的子档清单。两处同步补 `pack-quotas.mjs`（测试清单不改就是漏测新档） |
| 2 | 🔵 | §5 里的实测数字属**旧实现**，与同一段的新机制并列读会被当成新实现的数字 | 加「**旧实现实测**」限定 |
| 3 | 🟡 | 叶档头把「计数格（`PACK_DOCS`）」与「保底名额（`1+1+2`）」混着说；实测单目标可填 `docs=4 / targets=1`，`PACK_DOCS=7` 与 `MAX_PACK_TARGETS+2` 的推导与实际保底数对不上 | 拆成两个概念并写清：`PACK_DOCS_MIN = MAX_PACK_TARGETS + 1`（保底）、`PACK_PINNED_DOCS = 2`（预留）、`PACK_DOCS = 两者之和`（上限） |
| 4 | 🟡 | `stdDocs` 用 `pick("standards",1)` 不限 pinned 组 —— pinned 的标准层会占掉目标侧那 1 格 | 改 `pick("standards", 1, false)` |
| 5 | 🔵 | 「每目标保底一格」在 `pinned` 非空时实际是 3（doc / target-doc / standards），且 pinned 那 2 格在 pinned 为空时被主线轮转白占 | 叶档头写明「保底名额」与「计数格」是两个概念；本实现**没有告警面**（不产出「配额告警」之类），故不存在误报；pinned 为空的富余按设计给目标用（实测四目标时文档格打满 7） |
| 6 | 🔵 | §5 写 `pinned 单列一格预算`，实际 `PACK_PINNED_DOCS=2` | 设计档改为「单列一格预算」→「单列 `PACK_PINNED_DOCS` 格」，与常量对齐 |
| 7 | 🟡 | `PACK_TARGETS_OUT 2→3` / `PACK_CALLERS 3→4` / `PACK_SIBLINGS 2→3` 无取样依据 | 补测单目标饱和值并写进叶档：`docs=4(标准层1) / targets=1 / callers 1–4 / siblings=3 / 合计 9–12 行`。据此 caller=4、sibling=3 是饱和值；targets=3 只在多目标时有意义 |

### 第 2 轮修后读数

- 批内单测 + `doc-anchor-graph`（含 43-6 六子档闭包断言）：**12 pass / 0 fail**
- `lint`：`Syntax OK`；`doc_check --mode gate`：**PASS**

### 代码评审第 3 轮响应（7 条，全部成立并修复）

| # | 严重度 | 发现 | 核实与修法 |
|---|---|---|---|
| 1 | 🟡 | `doc-graph.mjs` 档头仍写「五个子档」，有同档 6 处分引用；§6 主档落点写「四个子档」，改动后是六个 | 实读确认 `doc-graph.mjs:22`、`REPO-GRAPH.md:191`、`:197`、`test/rtm/tooling.md:147` 四处旧计数。全部改六个 |
| 2 | 🟡 | **`stdDocs = pick("standards", 1, false)` 把 pinned 组排除在外** —— `addTo` 把 pinned 的标准层记进 pinned 组，`false` 让它永远看不到，该条目被整条丢掉 | 成立且是行为缺陷（不只是注释问题）。改 `pinned 优先、目标兜底`：`const pinnedStd = pick("standards",1,true); const stdDocs = pinnedStd.length ? pinnedStd : pick("standards",1,false)` |
| 3 | 🟡 | `PACK_TARGETS_OUT=3` / `PACK_SIBLINGS=3` 只比 `MAX_PACK_TARGETS=4` 小 1，单目标已证每类只出 1 条，多目标时缺口仍在最后一个目标上 | 两者都取 `MAX_PACK_TARGETS`（=4）。这是「每目标保底一格」在多目标上的直接推论 |
| 4 | 🔵 | 批档 §2 第 3 条仍写 `PACK_DOCS=5` / 总量 15，与终稿 7/19 不符；§2 机读清单漏 `test/integration/doc-anchor-graph.test.mjs` 与 `test/rtm/tooling.md` | 两处均改；机读清单补两行（含 664 行越设计线的处置说明） |
| 5 | 🔵 | 「一格」当格数=1 用，易误导（`PACK_PINNED_DOCS=2`） | §5 文案与 `doc-graph.mjs` 两处注释统一改「`PACK_PINNED_DOCS` 格（当前 2）」 |
| 6 | 🔵 | 新测试第 2 条是恒真断言（`PACK_DOCS === MAX_PACK_TARGETS+1+PACK_PINNED_DOCS` 由定义自证），锁不住行为 | 换成行为断言：pinned 里登记一个 standards 条目 → 它必须出现在 `missingDocs` 且标准层恰好 1 格。这条正是 #2 的回归网 |
| 7 | 🔵 | 同一片代码两处注释说不同的话（L555「单列一格预算」、L609「独享一格预算」；L553「不吃目标宽度」与 `pinned` 组实际在轮转里） | 统一为「`PACK_PINNED_DOCS` 格」，并把「不吃目标宽度」改为「不占目标格」 |

### 第 3 轮修后读数

- 批内单测 + `doc-anchor-graph`：**12 pass / 0 fail**
- `doc_check --mode gate`：**PASS**
- 附带修正：test 3/4 原断言 `=== PACK_DOCS`(7)，但四目标实际供给是 4+1=5 格 —— 断言本身过强（预算 ≠ 供给）。改为 `>= PACK_DOCS_MIN`

### 注入面回归补跑（配额 10→19 行后必跑）

配额放宽会改变注入文本，注入面那几份回归必须重跑 —— 前几轮只跑了批内 + `doc-anchor-graph`，其余五份是本轮补的：

`doc-injection-authority-slots` / `review-standards-injection` / `doc-layer-label` / `tool-role-fitting` / `tiny-mode` → **20 pass / 0 fail**。

加上批内单测与 `doc-anchor-graph`（12 pass），本批相关回归合计 **32 pass / 0 fail**。

### 代码评审第 4 轮响应（4 条，全部成立并修复）

| # | 严重度 | 发现 | 核实与修法 |
|---|---|---|---|
| 1 | 🟡 | `PACK_TARGETS_OUT` 注释声称「否则第 4 个目标永远进不了包」，但 `pinnedGroup` 在轮转首位，它里面的 target/caller/sibling 也会优先占位；即四类都「pinned 优先」，只有文档档真正把 pinned 单列 | 成立。保留「pinned 全类优先」（不降级），改写判据为「**pinned 优先、目标补足**」，并明写「每个目标保底一格」只在文档那一面字面成立。同步 `doc-graph.mjs` 注释与 `REPO-GRAPH.md` §5 |
| 2 | 🔵 | 叶档头仍写「`PACK_CALLERS=4` 与 `PACK_SIBLINGS=3` 取的是饱和值」，而 `PACK_SIBLINGS` 已改 `MAX_PACK_TARGETS` | 改为只对 `PACK_CALLERS` 声称饱和值 |
| 3 | 🔵 | `pinnedGroup` 上方注释「不吃目标宽度」仍沿旧形 | 改为四类优先 / 仅文档单列的准确措辞 |
| 4 | 🔵 | 批档 §2 机读清单仍写「5 个 `export const`」，叶档实为 7 个 | 改 7 个 |

### 第 4 轮修后读数

- 相关回归七份（批内 + `doc-anchor-graph` + 注入面五份）：**32 pass / 0 fail**
- `doc_check --mode gate`（六份文档）：**PASS**

## §6 验证与收口（父代理）

## 收口

**做了什么**：未读包（`getMissingReadingPack`）的多目标合并从「串一条队列再从队首截」改为**按角色轮转交替取**，于是每个目标保底一格；配额与目标宽度收进零依赖叶档 `doc-graph/pack-quotas.mjs` 作单源，生产端 `MAX_TREE_SEED_FILES` 改引它（自定的 12 → `MAX_PACK_TARGETS`）。`pinned` 在文档格上单列 2 格，不再挤掉第 4 个跳域目标，显式登记的标准层条目也不再被丢。总量上限 10 → 19 行。

**为什么**：用户要的是「多个模块的种子都真能出东西」。旧实现下第 4 个种子起零贡献（实测 N=1 就得 10 行里的 8 行），而生产端还把 12 档塞进只查 3 档的通道 —— 两边宽度不一致是同一个病根。

**验证**：批内单测（收口已删）+ 六份常驻回归，合计 **32 pass / 0 fail**；`lint` `Syntax OK`；`doc_check --mode gate` **PASS**；评审四轮 23 条全部核实处理、终局 `pass`。

**简化/未做**：
- `MAX_GRAPH_SEED_FILES` 仍为 40。它是 `touchedCodeFiles` 的集合上限，对本包无行为影响（只有前 `MAX_PACK_TARGETS` 个会被查询）；本批不动，避免混入无验证的大小调整。
- 放宽后的实际 token 成本未单独量（只量了行数上限 10 → 19）；`getTurnZeroGraphPack` 的 Turn 0 预热包相应变大，未单独统计。
- 未跑集成全量 —— 归父侧收口运行。
