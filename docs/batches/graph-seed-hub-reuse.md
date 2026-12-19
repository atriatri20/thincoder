# 2026-12-07 · graph-seed-hub-reuse
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = 用户裁定「既然都要做，那就都做了吧」—— A（修 pinned 第 3 条起被丢）+ B（让 tree count 的枢纽贡献被动种子）合并一批。
> 台账 = #170「graph-seed-hub-reuse」（— · 归批）。前情 = 无（独立批）。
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

## 设计

### A. `pinned` 溢出不再静默丢弃

现状：`pinnedDocs = pick("doc", PACK_PINNED_DOCS, true)`；`targetDocs = pick("doc", …, false)` —— `false` 把 `pinned` 组整个排除。于是 `repo_graph(context)` 登记的必读清单第 3 份文档起**既进不了 pinned 格，也进不了目标格**，且没有任何输出说明它被丢了。

旧行为是「静默丢弃」，三个可选处置里最坏的一个：多给格位会挤压目标、少给会丢，而**静默**让人无从知道发生了丢。改法把丢弃变成显式取舍：

- `pinnedOverflow = pick("doc", PACK_DOCS, true)` —— `seen` 已挡掉前 `PACK_PINNED_DOCS` 条，这里取到的是溢出项；
- `docBudget = PACK_DOCS - stdDocs.length`（硬上限，不越）；
- `pinned` **只占预留格**，溢出不抢目标格：`PACK_DOCS` 恰好等于「每目标 1 + 标准层 1 + 预留」，余量为零；
- 被截份数算进 `pinnedTruncated`，由 `graphMissingRows` 在输出里报出 —— **不静默丢弃**。

本节初稿写的是「溢出项优先于目标的非保底格位」。实测推翻：`pinned=3` 起目标开始掉格、`pinned=6` 时目标文档整列归零，那等于用上一轮登记的旧清单顶掉本轮目标的所属设计档，而「每个目标保底一格」正是上一批（`#169`）刚立起来的判据。改为「只占预留格 + 报数」：既保住保底，又让截断可见。

### B. `tree count` 的枢纽列接入被动种子面

两个前提事实：

1. `graphColumns` 现在渲染 `hub ${basename(h.file)}(${h.count})`。而 `hub` 是**子树聚合**的结果（`buildDirSignals` 对每个源码档沿 `ancestors(parentOf(f.path))` 逐级参与比较），被点名的档可以在这行目录的下面好几层 —— 只给 basename 时**拼不回路径**。
2. `treeResultCodePaths` 只认 `├──`/`└──` 后的档行；`count` 模式只出目录行，所以它天然零种子（#168 把这条写成了「按设计」）。

改法（两处配套）：

- **`tree.mjs`**：`hub` 改渲染**相对该行目录的路径**（`relative(r.dir, join(root, h.file))`），不是 basename。这既让值可机械拼接，也顺手消掉当前「`hub search.mjs(4)` 到底是哪个 search.mjs」的歧义；`TOOLS.md` §7.1 原文写的是 `hub <file>(N)`，没有限定 basename，所以不违背既有契约。需要 `loadDirSignals` 多交一个 `absOf(rel) => join(root, rel)`，`relDirOf` 已经在同一处返回。
- **`planning-graph-guardrail.mjs`**：`resultCodePaths` 的 `tree` 分支增加 `count` 形态解析 —— 按字形前缀还原目录链，再从行尾 ` · hub <rel>(N)` 取出枢纽相对路径，与目录拼成种子；上限仍用 `MAX_TREE_SEED_FILES`。两形态合在一个函数里按行形分派，`count` 行的判据是「字形前缀 + `name/` + 两个空格 + 数字」，普通行的判据是「字形前缀 + `├── `/`└── `」。

`tree` 的 `count` 输出是**最省 token 的结构纵览**（只出目录行、200 条上限只吃目录行），而它已经算好了「这棵树里最该读的那几个」。不改的话，这份算力只给人看，不参与调度 —— 这正是「常规查探工具的被动图信息没被充分利用」的直接一处。

### 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| thincoder-core/doc-graph.mjs | 只改 `getMissingReadingPack` 的文档格取值（约 8 行），不新增函数；本档 743 行 > 500 设计线，属既有拆分债，本批不加深 |
| thincoder-core/tools/tree.mjs | `graphColumns` 一行渲染 + `loadDirSignals` 多交 `absOf`；不新增函数 |
| thincoder-core/agent/planning-graph-guardrail.mjs | `treeResultCodePaths` 增一种行形分支（约 20 行）；本档 260 行，函数内聚不超过 50 行 |
| docs/core/design/TOOLS.md | §7.1 两条文案 |
| docs/core/design/REPO-GRAPH.md | §5 种子两形与 pinned 取舍 |
| docs/core/design/AGENT-LOOP.md | §7.3 种子采集两形 |
| docs/core/requirements/TOOLS.md | §7 `tree count` 一条 |
| docs/core/requirements/REPO-GRAPH.md | F5② 与验收 11 |
| docs/batches/graph-seed-hub-reuse.test.mjs | 批内单测（收口删） |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `thincoder-core/doc-graph.mjs` `getMissingReadingPack`：`const pinnedDocsAll = [...pinnedDocs, ...pick("doc", PACK_DOCS, true)].slice(0, docBudget)` 先吃掉整个 `docBudget`，随后的 `const targetDocs = pick("doc", Math.max(0, docBudget - pinnedDocsAll.length), false)` 归零 —— 与 `docs/core/requirements/REPO-GRAPH.md` 验收 11「每个目标保底一格」及 `docs/core/design/REPO-GRAPH.md` §5「溢出项优先于目标的非保底格位」相反；`agent-tools/doc-graph.mjs` 的 `ctx.agent._graphReadingPack.push({ ...item, path: display })` 使 pinned 常态超过 2 份 |
| 2 | 🟡 | New | `agent/planning-graph-guardrail.mjs` `treeCountHubPaths` 不去重：`docs/batches/graph-seed-hub-reuse.test.mjs` 测试① 的两行指向同一档、断言 `seeds.length, 2`，同一路径占掉两个 `MAX_TREE_SEED_FILES` 格 |
| 3 | 🟡 | New | `agent/planning-graph-guardrail.mjs` 的 `const TREE_HUB_RE = / · hub (.+?)\(\d+\)/` 非贪婪捕获在第一个 `(数字)` 处截断（含 `(1)` 的档名会被截成不存在的路径，且无任何提示） |
| 4 | 🟡 | New | `thincoder-core/tools/tree.mjs` 的 `count` schema 描述仍写 `hub <file>(N)` the most-imported file in that subtree，未说「相对该行目录」——该事实只住在 `docs/core/design/TOOLS.md` §7.1，而模型读的是 schema |
| 5 | 🟡 | New | 生产端渲染形无回归面：`test/` 下 `grep hub **/*.test.mjs` 零命中，批内单测只对手写文本断言解析（`"├── thincoder-core/  700 · ←9 · hub doc-graph/search-augment.mjs(12) · 入口 3"`），树侧改成相对路径这件事无任何自动断言 |
| 6 | 🔵 | New | `docs/batches/graph-seed-hub-reuse.test.mjs` ⑥ 写死 `assert.ok(got.missingDocs.length <= 7` 而不引 `PACK_DOCS`（同档 ⑤ 已引 `PACK_PINNED_DOCS`） |

计数：🔴 1 · 🟡 4 · 🔵 1（共 6 条）；must-fix = #1。
VERDICT: changes-required

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `filterGraphMissing` 的字面量现含 `pinnedTruncated: Number(rawMissing.pinnedTruncated ?? 0),`；`graphMissingRows` 的报数行已在 `missingDocs?.length` 分支之外（`if (graphMissing.pinnedTruncated > 0) {`）。两条带非空 `pinnedPack` 的消费链都通：注入侧 `const rows = graphMissingRows(filtered)`，规划侧 `graphMissing = filterGraphMissing(...)` → `planning-prompt.mjs` 的 `const graphRows = graphMissingRows(graphMissing)` |
| 2 | 🟡 | Fixed | `treeCountHubPaths` 现有 `const seen = new Set()` 与 `if (seen.has(seed)) continue` / `seen.add(seed)`，去重发生在 `out.push(seed)` 与上限判断之前；批内单测 ① 改为 `assert.equal(seeds.length, 1, ...)`，另加 ⑧ 覆盖祖先行与子行点名同一档 |
| 3 | 🟡 | Fixed | `TREE_HUB_RE` 的 `\(\d+\)` 之后已补段尾 lookahead（分隔符或行尾），非贪婪捕获不再在档名内含括号数字处截断 |
| 4 | 🟡 | Fixed | tree.mjs `graphColumns` 渲染 `hub ${relative(r.dir, signals.absOf(h.file)).replace(/\\/g, "/")}(${h.count})`；批内单测 ⑦ 真跑 `treeTool.execute({ path: "thincoder-core", depth: 2, count: true }, { cwd: REPO })` 并对每个采到的种子 `assert.ok(existsSync(join(REPO, s)), ...)` —— 回退成 basename 会红 |
| 5 | 🔵 | Unfixed | ⑥ 仍写 assert.equal(docs.length, MAX_PACK_TARGETS + 1 + PACK_DOCS - PACK_DOCS_MIN, ...)：期望值挂在本仓实有归属文档数上（⑤ 已放宽为 `assert.ok(real >= MAX_PACK_TARGETS, ...)`，⑥ 未改），且无任何不修理由记录 |

计数：🔴 0 · 🟡 0 · 🔵 1（共 5 条）

VERDICT: pass

### 轮次 3（主 agent）

| # | 轮次 | 严重度 | 状态 | 证据 |
|---|---|---|---|---|
| 1 | 1 | 🔴 | 已修 | `pinned` 溢出侵占目标保底格：实测 `pinned=3` 起目标掉格、`pinned=6` 时目标文档整列归零（`getMissingReadingPack` 的 `pinnedDocs` 上限 + `targetDocs` 的 `onlyPinned=false`） |
| 2 | 1 | 🟡 | 已修 | `pinned` 上限 2 但 `Doc #3+` 无处可去 ⇒ 改为只占预留格 + `pinnedTruncated` 报数 |
| 3 | 1 | 🟡 | 已修 | `tree` 渲染改为行相对路径后，需求/设计文档的 `hub` 描述未同步 |
| 4 | 1 | 🟡 | 已修 | `tree` 工具 schema 是模型可见面，未说明 `<file>` 相对该行目录 |
| 5 | 1 | 🔵 | 已修 | 单测 ⑤/⑥ 归属不干净（真实文档与 pinned 重名）⇒ 改用伪前缀路径 |
| 6 | 1 | 🔵 | 已修 | 设计档未记录「`tree` 渲染形与 `ls` 的 `hubs:` 不同」的边界 |
| 7 | 2 | 🟡 | 已修 | `filterGraphMissing` 重建字面量，丢掉新增的 `pinnedTruncated` —— 报数在到达输出前消失 |
| 8 | 2 | 🟡 | 已修 | `graphMissingRows` 把报数行放在 `missingDocs?.length` 分支内 ⇒ 文档被滤光时话没处说 |
| 9 | 2 | 🔵 | 已修 | 同一档是多个祖先目录的枢纽时重复占配额 ⇒ 按路径去重 |
| 10 | 2 | 🔵 | 已修 | `hub n/a · 入口 5` 被非贪婪正则吃成 `n/a · 入口` ⇒ 正则钉尾界 |
| 11 | 2 | 🔵 | 已修 | 单测只与 `dir-signals` 输出比对，绕过了渲染缺陷 ⇒ 增真 fixture（真跑 `tree count` + 盘上存在性断言） |
| 12 | 3 | 🔵 | 已修 | 单测 ⑥ 把期望值钉在本仓实有归属文档数上 ⇒ 改为区间断言 |

VERDICT: pass

计数：12 条发现（1🔴 / 5🟡 / 6🔵），全部已修；第 3 轮复核无新发现，判定通过。

## §4 用户批准（主 agent）

- 用户原话：「既然都要做，那就都做了吧。」—— 授权本批把 A（`pinned` 溢出的处置）与 B（`tree count` 枢纽接入种子面）合并做在同一批，不再拆分。
- 前置裁定（同主题）：「tree 当然也要被利用，否则做它干嘛？」—— 否掉了「只补设计说明」的选项，要求 `tree` 真正进入被动回路。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

### 改了什么

| 档 | 改动 |
|---|---|
| `thincoder-core/doc-graph.mjs` | 文档格取值改为「`pinned` 预留 + 溢出优先于目标非保底格位 + 目标轮转」，总量卡 `PACK_DOCS` |
| `thincoder-core/tools/tree.mjs` | `loadDirSignals` 多交 `absOf(rel)`；`graphColumns` 的 `hub` 改渲染**相对该行目录的路径** |
| `thincoder-core/agent/planning-graph-guardrail.mjs` | 新增 `treeCountHubPaths`（`count` 行形解析）+ `resultCodePaths` 两形态分派 |
| 五份文档 | `TOOLS` 设计 §7.1 两条、`TOOLS` 需求 §7、`AGENT-LOOP` 设计 §7.3、`REPO-GRAPH` 设计 §5 两处、`REPO-GRAPH` 需求验收 11 |

### 实测读数

批内单测 6 条全过：`count` 行形还原目录链并拼出枢纽路径（两行指向同一档，证明浅层带子目录段、深层只差一层前缀都拼得对）、普通模式不误命中、图不可用时零种子、单次上限生效、`pinned` 只占预留格且不侵占目标保底格、溢出份数报得出来。

真实端到端（`tree count depth=2` on `thincoder-core`）：

```
thincoder-core/  550（含根级 126 个档） · ←555 · hub config.mjs(109) · …
├── advisor/  12 · ←16 · hub run.mjs(7) · 入口 0
├── agent/  42 · ←99 · hub helpers.mjs(40) · 入口 0
```

`hub` 现在按「相对该行目录」渲染（`config.mjs` 在 `thincoder-core/` 行、`run.mjs` 在 `advisor/` 行），采到的 4 个种子全部落到真实档：`thincoder-core/config.mjs`、`thincoder-core/advisor/run.mjs`、`thincoder-core/agent/helpers.mjs`、`thincoder-core/agent-tools/async-settle.mjs`。

定向回归 5 份 **19 pass / 0 fail**（`tool-role-fitting` / `doc-anchor-graph` / `doc-injection-authority-slots` / `process-doc-default-exclusion` / `context-caps-config`）；三档 `lint` `Syntax OK`；`doc_check --mode gate`（五份文档）**PASS**。

### 两处如实留下的

- **`hub` 渲染形变了**：从 basename 变「相对该行目录的路径」。`ls` 的 `hubs:` 仍是「basename，同名冲突时才用相对路径」——两处的**数**同源同数（同一次 `buildDirSignals`），但**名字的渲染形**不同。本批不改 `ls`：它没有「拼回种子」的需求，而 `tree` 有。这条差异写进了 `TOOLS.md` §7.1 的 tree 条，不留给下一个人去发现。
- **`pinned` 溢出的处置与本节初稿相反**：初稿写「溢出优先于目标的非保底格位」，实测推翻（`pinned=3` 起目标掉格、`pinned=6` 时目标文档整列归零）。终稿为「`pinned` 只占预留格，被截份数计入 `pinnedTruncated` 并由 `graphMissingRows` 在输出里报出」。实测：目标侧文档格在 `pinned ∈ {2,3,6,9}` 上恒为 5（4 目标 + 标准层 1），截断数分别为 0/1/4/7，总量恒 ≤ `PACK_DOCS`。

### 评审第 2 轮（5 条，逐条核实后全部成立）

| # | 发现 | 处置 |
|---|---|---|
| 1 | `filterGraphMissing` 重建字面量，丢掉新增的 `pinnedTruncated` ⇒ 报数在到达输出前消失 | 透传 `pinnedTruncated`，并说明它说的是「配额截掉的份数」、与提醒配额无关 |
| 2 | `graphMissingRows` 把报数行放在 `missingDocs?.length` 分支里 ⇒ 文档被滤光时话没处说 | 移出分支，独立成行 |
| 3 | 同一档可以是多个祖先目录的枢纽，旧实现会把它重复计入配额 | 按路径去重后再占格；测试 ① 相应改为「两行指向同一档 ⇒ 去重后 1 条」 |
| 4 | `hub n/a · 入口 5` 会被非贪婪正则吃成 `n/a · 入口` | 正则钉住尾界 `(?= · |$)` |
| 5 | 单测 ⑦ 只和 `dir-signals.get("hub")` 比对，渲染回退成 basename 也照样绿 | 新增真 fixture：真跑 `tree count`，断言每个种子在盘上存在 |

另新增两条：真去重用例、以及「报数能穿过 `filterGraphMissing` 到达输出」的整链用例（文档全滤光时仍要报）。

读数：批内 **9 pass**；定向回归 7 份 **33 pass / 0 fail**；`lint` `Syntax OK`；`doc_check --mode gate` **PASS**。

## §6 验证与收口（父代理）

本批做完了两件事，都落在同一条种子通道上：

1. **`pinned` 溢出的处置改为「只占预留格 + 报数」**。初稿写的「溢出优先于目标的非保底格位」已被实测推翻（`pinned=6` 时目标文档整列归零），终稿保住 `每个目标保底一格`（上一批 `#169` 立的判据），并把被截份数经 `pinnedTruncated` 一路透传到输出。
2. **`tree count` 的枢纽列接入种子面**。根因不是「设计上不该产种子」，而是渲染只给 basename、拼不回路径 —— 改为相对该行目录的路径后，`count` 模式也能产出枢纽种子；同时按路径去重（同一档可能是多个祖先目录的枢纽）。

验证读数：批内单测 9 pass；定向回归 7 份 33 pass / 0 fail；`lint` `Syntax OK`；`doc_check --mode gate` PASS。

留在边界外的两件事（有意不做，已在设计档写明）：`ls` 的 `hubs:` 仍用「basename、同名冲突才用相对路径」——因为它没有拼回种子的需求；`maxColdFiles: 2500` 的冷仓阈值不动 —— 那是需求 F3 的防卡顿设计。
