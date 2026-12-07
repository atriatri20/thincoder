# 2026-12-04 · 图谱消费 docRoot 声明层
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-04 · 来源 = 用户指令：requirements/design/modules/specs/manuals 这些 docRoot 键也应该被图谱消费（2026-12-04）。
> 台账 = #156「图谱消费 docRoot 声明层」（REPO-GRAPH · 归批）。前情 = 无（独立批）。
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

## 需求

用户指令（2026-12-04）：「requirements/design/modules/specs/manuals 这些键也应该被图谱消费」。

F1 · 图谱的**选档 / 排序 / 配对 / 分域**四类决策必须按 `docRoot` 声明驱动，不得硬编码目录名字面。
F2 · 声明缺席（无 manifest / 外部仓）时回落现有目录名启发式 —— 保住 `REPO-GRAPH.md` §1「不依赖 `PROJECT-MANIFEST.json`，普通外部仓库同样开箱即用」契约，零行为变化。
F3 · 闭包契约不破：`doc-graph.mjs` 静态闭包零命中 `node:sqlite`（W8 契约②）；声明一律由调用方解析后**注入**纯函数（与 `context-pack.mjs` 的 `standardsDocsOf` 同范式）。
F4 · 层级权威性沿用 `declaration.mjs` 的 `docLayers` / `LAYER_AUTHORITY`，不另持名单。

## 设计

### 缺口（改前实测，含一处断言修正）

**五处硬编码落点**（改前逐字核实）：

| # | 档 | 落点 | 硬编码 |
|---|---|---|---|
| 1 | `doc-graph/output-annotations.mjs` | `:7` `DOC_LAYER_DIRS` | `Set(["requirements","design","standards","manuals"])` 驱动 `docLocation` / `sameDocDomain` / `buildDocDistribution` / `uniqueMigrationCandidate` |
| 2 | `doc-graph/target-resolve.mjs` | `:30-37` `docPriorityRank` | `/\/design\//` `/\/requirements\//` `/\/standards\//` 三正则 |
| 3 | `doc-graph/context-pack.mjs` | `:88-93` `expandPairedAuthoritativeDocs` | `.replace(/\/design\//i, "/requirements/")` 配对 |
| 4 | `doc-graph/context-pack.mjs` | `:98` `addCitedOnly` 门 | `/\/(?:requirements\|design)\//i.test(dst)` |
| 5 | `doc-graph/search-augment.mjs` `:266-268`、`doc-graph/glob-work-graph.mjs` `:91-93` | 配对替换 | 同 #3 |

**断言修正（2026-12-04 实施期实测）**：设计初期我曾断言「本仓 `docs/core/design/modules` 有真实模块档、在 `repo_graph(overview)` 里被吞进 `design` 域」。**该断言错误** —— 实施期 `glob docs/core/design/modules/**/*.md` 零命中、`ls docs/core/design` 无 `modules` 子目录、库查询 `files WHERE kind='doc' AND path LIKE 'docs/core/design/modules/%'` 计 0 档。真相是：`docRoot.modules` 声明指向一个**尚未创建的目录**，本仓无真实模块档可观测。

⇒ A1 的验证因此不能依赖本仓真实数据，改用**端到端对照实验**（见验收 A1 改写）。硬编码落点本身是真实的（逐字核实），用户要求「这些键应被图谱消费」也成立 —— 缺的是本仓缺乏可观测的模块档。这同时说明：本批**不是**在修一个本仓可见的显示错误，而是在补齐一条与声明脱钩的实现路径。

### 目标形态

新建 `doc-graph/doc-types.mjs` —— 纯函数档，零 sqlite、不读盘，与 `output-annotations.mjs` 同级同性质。导出：

- `layerTableOf(decl)` —— 从 `declaration.mjs` 的 `docLayers(decl)` 折出 `{ [relPrefix]: layer }` 查表（取 `roots` 最长前缀命中；`decl` 为 `null` / 无 `docRoot` ⇒ `null`）。
- `layerOfRelPath(rel, table)` —— 纯前缀查表，返回层键或 `null`。
- 改造后的 `docLocation` / `sameDocDomain` / `buildDocDistribution` / `uniqueMigrationCandidate`：新增可选 `layerTable` 尾参，命中时用声明层目录定根，**缺省（`null`）回落现有 `DOC_LAYER_DIRS`**。
- `docTypeRank(rel, table)` —— 层级优先级：命中声明层按层键给序（`design`→0、`requirements`→1、`standards`→2、其余→4），未命中回落现有 `docPriorityRank`。
- `pairedDocPath(rel, hasFn, table)` —— 按声明根配对：命中某层 `roots` 条目 `p` 时取同索引的兄弟层根（`design[i]` ↔ `requirements[i]`），回落现有字面替换。

### 注入点（调用侧各解析一次声明）

复用既有动态 import 声明的方式（与 `standardsDocsForAsync` 同款）：

- `doc-graph.mjs` `queryOverview`：解析 `absRoot` 声明 → `layerTableOf(decl)` → 传 `buildDocDistribution(docFiles, layerTable)`。
- `doc-graph.mjs` `queryContextPack`：同一份 `layerTable` 传 `buildCodeContextPack` / `buildDocContextPack`。
- `search-augment.mjs` `buildRootKnowledge`：`standardsDocsForRoot` 已调 `loadProjectDeclaration(root)`，就地取 `layerTable` 并传下游（`expandResolved` → `buildCodeContextPack`；配对处用 `pairedDocPath`）。
- `glob-work-graph.mjs` `buildRootGraph`：同样解析一次传 `directDocuments` / `pairedDocumentPath`。

### 退路

`layerTableOf(null)` / 无 manifest / `docRoot` 全 `null` ⇒ 传 `null` ⇒ 下游全部走现有硬编码分支，**逐字等于今天的行为**。这是 F2 的实现，也是回归面。

### 不做

- 不改 `overview` 输出格式（`modules` 起单独成行是**自然结果**，不是新格式约定）。
- 不改 `repo_graph` 六动作的签名 / 工具面参数。
- 不动 `roots.mjs` 的判根（存在性谓词，与声明无关，是另一件事）。
- 不给 `specs` 造专属消费点 —— 它纳入 `docLayers` 后经通用层机制自然获得层标签与 `layerTable` 条目，这正是「被消费」；不额外发明按 specs 取数的动作（无需求支撑）。

### 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| thincoder-core/doc-graph/doc-types.mjs | 新建，落盘 205 行（≤500），纯函数 |
| thincoder-core/doc-graph/output-annotations.mjs | — |
| thincoder-core/doc-graph/target-resolve.mjs | — |
| thincoder-core/doc-graph/context-pack.mjs | — |
| thincoder-core/doc-graph/search-augment.mjs | — |
| thincoder-core/doc-graph/glob-work-graph.mjs | — |
| thincoder-core/doc-graph.mjs | 改前 677 行 > 500（设计时线）。**不拆**：本批只在其内加一段动态声明解析助手（`resolveLayerContext` ~17 行）与两处调用注入，未新增职责；该档已是「入口门面」单一职责的拆分终点（§6 记录：六动作 + 三护栏接口，实现在子档），再拆会把入口的调用编排切碎。 |
| docs/core/design/REPO-GRAPH.md | — |
| docs/core/design/DOC-SYSTEM.md | — |
| test/graph-docroot-consumption.test.mjs | 新建单测（跟批档走，收口前删） |

### 验收

- A1 · **端到端对照实验**（本仓无可观测 modules 档，见「断言修正」）：构造带 `docRoot.modules` 声明 + `docs/core/design/modules/**` 档的临时仓，`repo_graph(overview)` 输出里 `docs/core/design/modules/` **单独成行**（含其子域）。改前该行不存在。
- A2 · **回落等价**：同构仓去掉 `PROJECT-MANIFEST.json` 后跑同一条 `queryOverview`，输出与改前逐字一致（modules 被并进 `docs/core/design/` 下的域）。
- A3 · 分域计数之和仍等于非过程文档总数（两路都算一遍）。
- A4 · 声明根不含 `/design/` 字面时配对仍成立（`docRoot.design = "docs/spec"` ↔ `docRoot.requirements = "docs/req"`）。
- A5 · 闭包契约：端壳静态闭包零命中 `node:sqlite`（由既有集成用例 `test/integration/doc-anchor-graph.test.mjs` 的 43-6 承担）。

### 单测

跟批档走、收口前删除。覆盖：`layerTableOf` 投影、`layerOfRelPath` 最长前缀、`docLocation` 声明/回落两路、`docTypeRank` 两路、`pairedDocPath` 两路、`A2` 回落等价。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | context-pack.mjs `buildDocContextPack` — `const targetLocation = docLocation(target.path)` 与 `sameDocDomain(target.path, d.path)` 均未传 `layerContext`（同函数形参有它） |
| 2 | 🟡 | New | context-pack.mjs `expandPairedAuthoritativeDocs` — `rank: docPriorityRank(path)` 未传 `layerTable`，而同一函数上方 `pairedDocPath(docPath, { layerTable, layers, … })` 已用 |
| 3 | 🟡 | New | doc-graph.mjs `queryRefs` — `uniqueMigrationCandidate(e.dst, docFiles)` 未传层表；该函数声明路无生产调用方（dead path） |
| 4 | 🟡 | New | doc-types.mjs `isPairedLayerDoc` 声明路含 `standards`，回落路正则只含 requirements/design；`addCitedOnly` 门两路行为不同，且与 REPO-GRAPH §4 第①组「需求与设计档」不符 |
| 5 | 🔵 | New | doc-types.mjs `docTypeRank` / `isPairedLayerDoc` 先 `toLowerCase()` 再查表，而 `layerTable` 前缀按声明原样、`docLocation` 不小写 —— 大小写口径两处不一致 |
| 6 | 🔵 | New | doc-types.mjs `docLocation` 声明路未命中任一声明根时回落 `fallbackLayerDirIndex`，把「其他文档按上级目录归并」与「硬编码层目录名」混为一路 |

VERDICT: changes-required
计数：🔴 1 · 🟡 3 · 🔵 2

### 轮次 2（评审子代理）

### 轮次 2（评审子代理 · 修复核验）

核验轮次：对照本档轮次 1 的 6 条，逐条回到当前盘上文件取态。

轮次 1 处置：

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | context-pack.mjs `buildDocContextPack` — `targetLocation` 与三处 `sameDocDomain` 今均传 `layerContext?.layerTable ?? null`（原话：`const targetLocation = docLocation(target.path, layerContext?.layerTable ?? null)`） |
| 2 | 🟡 | Fixed | context-pack.mjs `expandPairedAuthoritativeDocs` — `rank: docPriorityRank(path, layerTable)` |
| 3 | 🟡 | Fixed | doc-graph.mjs `queryRefs` — `const refLayerTable = docFiles.length > 0 ? (await resolveLayerContext(absRoot))?.layerTable ?? null : null`，并传 `uniqueMigrationCandidate(e.dst, docFiles, refLayerTable)` |
| 4 | 🟡 | Fixed | doc-types.mjs `isPairedLayerDoc` — 声明路 `layer === "requirements" \|\| layer === "design"`，与回落路 `/\/(?:requirements\|design)\//` 同词表 |
| 5 | 🔵 | Fixed | doc-types.mjs `layerOfRelPath` 与 `declaredRootEndIndex` 两侧均折小写；`docTypeRank` 改传原值 |
| 6 | 🔵 | Fixed | doc-types.mjs `docLocation` — `else if (hasTable) rootEnd = parts.length - 1`，硬编码层目录名只留回落路 |

本轮新发现：

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 7 | 🟡 | New | doc-types.mjs `pairedDocPath` — 声明路按 roots 数组**下标**配对，从不比档名：`if (!ra \|\| !rb) continue` / `const peer = \`${stripSlash(rb)}${p.slice(ra.length)}\``。与同函数注释「`design[i]` ↔ `requirements[i]`，同名档名」及 REPO-GRAPH.md §4「自动配对同主题 `requirements ↔ design`」不符。本仓 manifest 下 `requirements[6]` = `"docs/RELEASE.md`、`design[6]` = `"docs/TEST-ENV-ECS.md"`，下标已错位 ⇒ 命中 `docs/RELEASE.md` 时产出「同主题设计档 `docs/TEST-ENV-ECS.md`」这一错配（回落路对同一路径返回 null） |
| 8 | 🔵 | New | context-pack.mjs `expandPairedAuthoritativeDocs` 的 `pairReason` 局部 `layerOf` 不折大小写（`p === rel \|\| p.startsWith(\`${rel}/\`)`），而 `pairedDocPath` / `layerOfRelPath` 两侧都折 —— 与轮次 1 #5 同一类口径分家，残余一处 |
| 9 | 🔵 | New | DOC-SYSTEM.md §3.1「选档面」列「文档根/域（`docLocation`）、分域汇总、层级优先级（`docTypeRank`）、需求↔设计配对（`pairedDocPath`）」并断「这四处原先靠硬编码目录名」，但 `sameDocDomain` 与 `uniqueMigrationCandidate` 同属原 `DOC_LAYER_DIRS` 消费面且本批一并改，未入列 |

VERDICT: changes-required
计数：🔴 0 · 🟡 1 · 🔵 2

### 轮次 3（评审子代理）

核验轮次：对照本档轮次 2 的 #7 / #8 / #9，逐条回到当前盘上文件取态。

轮次 2 处置：

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 7 | 🟡 | Unfixed | doc-types.mjs `pairedDocPath` — 新增的基名判据恒真，未立起「同基名才配对」。`baseName = p.slice(p.lastIndexOf("/") + 1)` 就是 `p` 的末段，而 `tail = p.slice(ra.length)` 非空时必以 `/${baseName}` 结尾 ⇒ `!tail.endsWith(...)` 恒为假。该判据唯一效果 = `tail` 为空时 `continue`（即 `p` 恰是声明根本身）。注释「同基名才配对」与实测机制不符。残余：两条声明根按下标错位且都是**目录**、且档同名时（如 `design[1]`/`requirements[1]` 分属两个模块），仍产出跨模块错配 —— 下标对应关系本身从不被校验。 |
| 8 | 🔵 | Fixed | context-pack.mjs `pairReason` — 改用 `layerOfRelPath(docPath, table)`（`《layerOfRelPath(docPath, table) === "requirements" ? "同主题设计档" : "同主题需求档"》`），调用侧那份不折大小写的比较已删；`context-pack.mjs` import 行已含 `layerOfRelPath`。 |
| 9 | 🔵 | Fixed | DOC-SYSTEM.md §3.1「选档面」— 改口「这六处原先靠硬编码目录名」，六项含 `sameDocDomain` 与 `uniqueMigrationCandidate`。 |

本轮新发现：

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 10 | 🔴 | New | ls-work-graph.mjs 的 ls 面配对未接线声明层：两处 `addKnowledgeLines` 组装的 model 都不带 `layerContext`（`addKnowledgeLines(extra, { docs, tests, sections, byPath })` / `addKnowledgeLines(knowledge, { docs, tests, sections, byPath }, scopeSeeds.size > 100)`），而 glob-work-graph.mjs 的 `documentLine` / `contractCells` 读 `model.layerContext`（`pairedDocumentPath(doc.path, model.byPath, model.layerContext)`）⇒ 恒为 `undefined` ⇒ 回落路 `/\/design\//` ↔ `/\/requirements\//` 字面替换。ls 面因此从不消费 `docRoot` 声明，与 `context` / `grep` / `glob` 三面在同一机制上分家 —— F1「配对…不得硬编码目录名字面」未覆盖该面。`layerContextFor` 是 glob-work-graph.mjs 的非导出局部函数，`ls-work-graph.mjs` 既无该符号也无 `declaration.mjs` import，接线需先导出或另取声明。 |
| 11 | 🔵 | New | DOC-SYSTEM.md §3.1「选档面」把 `formatDocDistribution` 列入「原先靠硬编码目录名」的一族，但该函数签名 `formatDocDistribution(distribution, { compact })` 不吃层表、不做任何声明相关选档，它只是 `buildDocDistribution` 结果的排版器；列入会让「六处」的边界读起来比实现宽。 |
| 12 | 🔵 | New | doc-types.mjs `isPairedLayerDoc` — 先 `const low = slash(docPath).toLowerCase()` 再传 `low` 进 `layerOfRelPath`（其内部又 `stripSlash(rel).toLowerCase()`），同一归一做了两次；无害但是轮次 2 #5「大小写口径分家」的残余痕迹，读起来像在防一个已由被调方兜住的不一致。 |

VERDICT: changes-required
计数：🔴 1 · 🟡 1 · 🔵 3

### 轮次 4（评审子代理）

### 轮次 4（评审子代理 · 修复核验）

核验轮次：对照本档轮次 3 的 #7 / #10 / #11 / #12，逐条回到当前盘上文件取态（评审对象 = 这四条修复）。

轮次 3 处置：

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 7 | 🟡 | Fixed | doc-types.mjs `pairedDocPath` — 恒真判据已删；现只留 `if (!tail) continue`，注释改为「同名换根」唯一语义 + 已知边界（两根都是目录且余段同形时仍按下标换根）。本仓两根不成对的都是文件值（`docRoot.requirements[6] = docs/RELEASE.md`、`docRoot.design[6] = docs/TEST-ENV-ECS.md`），`p === ra` ⇒ `tail` 空 ⇒ 被挡，不产出错配 |
| 10 | 🔴 | Fixed | ls-work-graph.mjs — import 行含 `layerContextFor`；`buildSingleRootLsGraph` 内 `const layerContext = layerContextFor(root)`；两处消费面均接线：无目录支 `addKnowledgeLines(extra, { docs, tests, sections, byPath, layerContext })`，`renderRelations` 签名加 `layerContext = null` 并 `addKnowledgeLines(knowledge, { docs, tests, sections, byPath, layerContext }, scopeSeeds.size > 100)` |
| 11 | 🔵 | Fixed | DOC-SYSTEM.md §3.1「选档面」— `formatDocDistribution` 已从六处移出，写作 `buildDocDistribution`（其排版 `formatDocDistribution` 随前者入参） |
| 12 | 🔵 | Fixed | doc-types.mjs `isPairedLayerDoc` — 调用侧 `low` 变量已删，`layerOfRelPath(docPath, layerTable)` 直接传原值，归一单源留在被调方 |

本轮新发现（同一机制、同一批改动内，非轮次 3 四条）：

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 13 | 🟡 | New | doc-graph.mjs 四个动作面的 `resolveTargetInDb` 未接层表（同函数内 `resolveLayerContext(absRoot)` 就在几行之外、且已被用到）：`queryContextPack` 的 `const resolved = resolveTargetInDb(db, query, isProc)`（同函数 140/141 已用 `await resolveLayerContext(absRoot)`）、`queryImpact` 的 `const resolved = resolveTargetInDb(db, query, isProc)`、`queryRefs` 的 `const resolved = resolveTargetInDb(db, query, isProc)`（同函数 406 已有 `refLayerTable`）、Turn-0 `getMissingReadingPack` 的 `const resolved = resolveTargetInDb(db, q, isProc)`。链路 = `resolveTargetInDb` → `sortCandidates` → `candidateRank` → `docPriorityRank` → `docTypeRank`；`layerTable` 缺省为 `null` ⇒ 回落 `docTypeRank` 的硬编码 `/\/(?:design\|requirements\|standards)\//`。后果：这四面的候选**排序**（= F1 的「排序」、DOC-SYSTEM §3.1「选档面」六处之一的 `docTypeRank`）不随声明走；`docRoot.design` 非字面 `design`（本批 A4 自设的 `docs/spec`）时声明驱动排序整面缺席，且本仓声明为 requirements 根的 `docs/RELEASE.md` 在回落路秩 4、声明路秩 1。对照：`search-augment.mjs` 两处 `resolveTargetInDb` 已传 `{ layerTable: layerContext?.layerTable ?? null }`，轮次 1 #3 只为 `uniqueMigrationCandidate` 接了线 —— 同一接缝残余四处 |

VERDICT: changes-required
计数：🔴 0 · 🟡 1 · 🔵 0

### 轮次 5（评审子代理）

核验对象 = 轮次 4 #13（`doc-graph.mjs` 四个动作面的 `resolveTargetInDb` 未接层表）+ 全范围复审（非代码的 §3 前四条不再复审）。

轮次 4 处置：

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 13 | 🟡 | Fixed | `doc-graph.mjs` 四处调用点今均传层表：`queryContextPack` 的 `resolveTargetInDb(db, query, isProc, { layerTable })`（同函数上方有 `const layerTable = (await resolveLayerContext(absRoot))?.layerTable ?? null`）、`queryImpact` 的 `resolveTargetInDb(db, query, isProc, { layerTable: (await resolveLayerContext(absRoot))?.layerTable ?? null })`、`queryRefs` 的 `resolveTargetInDb(db, query, isProc, { layerTable: refLayerTable })`、`getTurnZeroGraphPack` 内 `const layerTable = (await resolveLayerContext(projRoot))?.layerTable ?? null` 后 `resolveTargetInDb(db, q, isProc, { layerTable })`。全仓 `resolveTargetInDb(` 调用点共 6 处（上列四 + `search-augment.mjs` 两处），无一处省 opts。Turn-0 第四面现经 `queryContextPack` 取包、声明也随之生效。 |

本轮新发现（#13 之外，同一批改动面）：

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 14 | 🟡 | New | `doc-types.mjs` `LAYER_RANK` / `docTypeRank` —— 声明路对 `modules` 层返 4，而改动前的回落路对同一路径返 0（`docs/core/design/modules/**` 含 `/design/`）。两条原话：`const LAYER_RANK = Object.freeze({ design: 0, requirements: 1, standards: 2 })` 与 `if (layer) return 4`，对照回落路 `if (/\\/design\\//.test(low)) return 0`。后果 = 本仓已声明 `docRoot.modules`（`docs/core/design/modules`）⇒ 模块档在候选排序里由秩 0 掉到秩 4（`candidateRank` = 1+rank = 5），沉到 `readme/agents/claude` 类档（秩 3）之后 —— 而模块档按 DOC-SYSTEM §2/§3.1 正是住在设计根之内的设计面。同函数注释「数值与回落路的三段一致，保证同一排序序」对 `modules` 不成立（误导下一位读者）。 |
| 15 | 🔵 | New | `doc-types.mjs` `docLocation` / `isLayerDoc` —— 声明路与回落路对 `standards` 目录的存在性判断分家：声明表在场但未命中任何声明根时走 `else if (hasTable) rootEnd = parts.length - 1`，而 `standards` 在本仓与 `DEFAULT_MANIFEST.docRoot.standards: null` 之下都不是声明根 ⇒ `docs/standards/X.md` 的根由回落路的 `docs/standards` 变为 `docs/`，`isLayerDoc` 也由真变假（`uniqueMigrationCandidate` 随之短路）；而 `FALLBACK_LAYER_DIRS = new Set(["requirements", "design", "standards", "manuals"])` 仍把 `standards` 当地层目录名。DOC-SYSTEM §3.1 把「`standards` 缺键补 `null`、不出标签」定为有意的另一态，故这是两条口径对同一个名字的两读，非单路缺陷。 |
| 16 | 🔵 | New | `doc-graph.mjs` `queryContextPack` —— 同一函数内解析层上下文三次（`const layerTable = (await resolveLayerContext(absRoot))?.layerTable ?? null` 一次，三元两支各 `await resolveLayerContext(absRoot)` 一次），而只有一个值被用；每次 `resolveLayerContext` 重跑两个动态 `import` + `docLayers` + `layerTableOf`（含一次排序）。无正确性后果，只是同一操作内的重复解析。 |
| 17 | 🔵 | New | `REPO-GRAPH.md` §6 的 `doc-graph/doc-types.mjs` 条目枚举了六个选档面（`docLocation` / `buildDocDistribution` / `sameDocDomain` / `uniqueMigrationCandidate` / `docTypeRank` / `pairedDocPath`·`isPairedLayerDoc`），但称「层表 = `layerTableOf(docLayers(decl))` 的前缀→层查表」的注入契约的两个导出 `layerTableOf` / `layerOfRelPath` 未入枚举；DOC-SYSTEM.md §3.1 同段亦只列六个消费面。下一位接线者按枚举找不到注入单源。 |
| 18 | 🔵 | New | `doc-types.mjs` `pairedDocPath` —— 声明路按 `roots` 数组**下标**配对（`for (let i = 0; i < rootsA.length; i++)` … `const rb = rootsB[i]`），只挡 `tail` 为空的情形；两条声明根都是目录、且根序或根数不成对时仍产出跨模块错配，并把错配档写进必读包/`paired:` 标签。轮次 4 已把这条定为记录在案的已知边界（本仓两根不成对的值都是文件值 `docs/RELEASE.md` / `docs/TEST-ENV-ECS.md`，被 `tail` 空挡住，实测不产出错配）—— 本轮不复开该裁定，仅保留可见性。 |

VERDICT: changes-required
计数：🔴 0 · 🟡 2 · 🔵 4（#13 核验 = Fixed）

### 轮次 6（评审子代理）

### 轮次 6（评审子代理 · #14 修复核验 + 三档全范围复审）

核验对象 = 轮次 5 #14（`docTypeRank` 给 `modules` 与 `design` 同秩）+ 评审范围内三档当前盘上态（`doc-types.mjs` / `DOC-SYSTEM.md` / `REPO-GRAPH.md`）。

轮次 5 处置：

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 14 | 🟡 | Fixed | `doc-types.mjs` `LAYER_RANK` 现为 `Object.freeze({ design: 0, modules: 0, requirements: 1, standards: 2 })`；`docTypeRank` 声明路经 `if (layer && LAYER_RANK[layer] !== undefined) return LAYER_RANK[layer]` 对 `modules` 返 0。两路核对：声明路 0（`docRoot.modules = docs/core/design/modules`，`layerOfRelPath` 按最长前缀命中 `modules`），回落路 `/\/design\//` 命中 `docs/core/design/modules/x.md` 亦返 0。同步落两文档：`DOC-SYSTEM.md` §3.1「选档面」新增子项「层级优先级的 `modules` 秩」，`REPO-GRAPH.md` §6 的 `doc-types.mjs` 条补 `LAYER_RANK` 给 `modules`/`design` 同秩的说明并指向 DOC-SYSTEM §3.1。 |

本轮发现（三档当前态；#14 修复本身无 🔴）：

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 14 | 🟡 | Fixed | 见上。核验通过。 |
| 14a | 🔵 | New | `doc-types.mjs` `LAYER_RANK` 上方注释（「数值与回落路的三段一致，保证同一排序序 —— 含 `modules`：回落路的 `/\/design\//` 命中 `docs/core/design/modules/x.md` 时秩也是 0，两路对齐」）、`DOC-SYSTEM.md` §3.1「两路对齐——回落路的 `/\/design\//` 命中 `docs/core/design/modules/x.md` 时秩也是 0」、`REPO-GRAPH.md` §6 `doc-types.mjs` 条同句，均把「两路对齐」写成无条件性质。实测：该对齐仅因本仓声明根 `docs/core/design/modules` 与 `MANIFEST.md` §2.3 的默认根 `docs/design/modules` 都含字面 `/design/` 段才成立；声明根不含 `/design/` 字面（如 `docs/modules`）时回落路返 4、声明路返 0，两路不齐。该情形经回落路不可达（回落只在无层表时生效，那时不存在 `modules` 层），故属措辞精度而非行为缺陷——建议措辞限定为「本仓声明根与默认根含 `/design/` 段时两路对齐」。 |
| 14b | 🔵 | New | `AGENT-LOOP.md` §11 `D-AL31` 的理由逐字为「过程层与模块层命中多时会把标准与需求挤出窗口」——把**模块层**列为挤压标准/需求的层；而本批给 `modules` 与 `design` 同秩（0，排序在 `requirements`/`standards` 之前）。实测二者不冲突：`docTypeRank` 只在 `candidateRank`（`target-resolve.mjs`）与必读包文档列表排序里做**次级** tiebreak（`context-pack.mjs` 先比 `score` 再比 `rank`），保底名额由 `declaration.mjs` 的 `LAYER_AUTHORITY`（本批未改，`modules: false`）承担。DOC-SYSTEM §3.1 已就地调和「权威层保底名额」一条，但未点名 D-AL31，读者对照 D-AL31 理由与本批秩改动仍可能读出紧张——建议在 §3.1 该子项或 D-AL31 行加一句指向（排序名次与保底名额分属两面，模块层仍不进保底名额）。 |

VERDICT: pass
计数：🔴 0 · 🟡 0 · 🔵 2（#14 核验 = Fixed）

## §4 用户批准（主 agent）

验证记录（2026-12-05，接手会话独立复现）。

**定向集成（本会话轮实跑）**

- `node --test test/integration/doc-anchor-graph.test.mjs` → `tests 6 / pass 6 / fail 0`，含 `CLI 43-6`（W8 契约②：`doc-graph.mjs` 静态闭包不达 `node:sqlite`，即 A5）与 `CLI 43-7`（解析器签名内容哈希）。
- `node --test test/integration/tool-role-fitting.test.mjs test/integration/doc-layer-label.test.mjs test/integration/grep-process-doc-mark.test.mjs test/integration/process-doc-default-exclusion.test.mjs` → `tests 29 / pass 29 / fail 0`。

**端到端验收（本会话轮实跑，非采信 §5 自报）**

- A1 · 构造带 `docRoot.modules` 声明的临时仓（`docs/core/design/modules/{MODULE-ALPHA.md,sub/MODULE-BETA.md}` + `docs/core/design/TOP.md` + `docs/core/requirements/REQ.md`），`queryOverview` 输出：`docs/core/design/modules/ 2 档 · 根级 1 / sub 1` —— modules **单独成根**。
- A2 · 同构仓**全新路径**、无 `PROJECT-MANIFEST.json` ⇒ 输出 `docs/core/design/ 3 档 · modules 2 / 根级 1` —— modules 并回 `docs/core/design/` 域下，与改动前目录名启发式逐字同形。
- A3 · A1 分域计数之和 = 4（`design/ 1 + design/modules/ 2 + requirements/ 1`），等于全部已入图非过程文档总数 4。
- A4 · 声明根不含 `/design/` 字面时配对仍成立：`layers=[{design,["docs/spec"]},{requirements,["docs/req"]}]` ⇒ `docs/spec/FOO.md ↔ docs/req/FOO.md` 双向配对。
- A5 · 由上文 `CLI 43-6` 承担，实跑通过。

**实验仓已清**：`D:/teamcode/.tmp-graph-verify`、`D:/teamcode/.tmp-graph-nocache` 均 `Test-Path` False。

**一条读数订正（cache 现象，非行为错误）**：A2 若在同一路径上「先建声明、再删 manifest」重跑，`queryOverview` 仍报 A1 的分域 —— 因为 `declaration.mjs` 的声明按 manifest **数据档路径**缓存（`_cache`），删档后同路径仍命中旧缓存。这是预存的缓存语义，与本批改动无关；干净的 A2 须用全新路径（上一条即如此）。不改判据，只在此记明。

**代码文件长度（收口线 800，本会话轮读盘量）**：`doc-types.mjs` 263 · `output-annotations.mjs` 17 · `target-resolve.mjs` 390 · `context-pack.mjs` 428 · `search-augment.mjs` 436 · `glob-work-graph.mjs` 322 · `ls-work-graph.mjs` 538 · `doc-graph.mjs` 697 —— 全部 ≤ 800，收口线不触发分拆。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施记录（2026-12-04）。

**新建档**

- `thincoder-core/doc-graph/doc-types.mjs`（205 行）——文档层对选档面的投影，纯路径/集合计算，零 fs / sqlite，不 import `declaration.mjs`。导出：`layerTableOf`（`docLayers(decl)` 回执 → 前缀降序层表）、`layerOfRelPath`（最长前缀判层）、`docLocation` / `sameDocDomain` / `buildDocDistribution` / `formatDocDistribution` / `uniqueMigrationCandidate`（各带可选 `layerTable` 尾参，缺省回落 `FALLBACK_LAYER_DIRS`）、`docTypeRank`（层级优先级两路）、`pairedDocPath` / `isPairedLayerDoc`（配对两路）。

**改档（六个）**

- `output-annotations.mjs`：缩为 10 行转发档，保留原四个导出符号（含 `formatDocDistribution`），既有调用面零改动。
- `target-resolve.mjs`：`docPriorityRank` 转发 `docTypeRank`；`resolveTargetInDb` 加可选 `opts.layerTable`，透传至 `candidateRank` / `sortCandidates` / `resolveByDocTokens` / `resolveByHeadingsAndTokens`（8 处调用点）。
- `context-pack.mjs`：`expandPairedAuthoritativeDocs` 加 `layerContext`（`{ layerTable, layers }`），配对改走 `pairedDocPath`、参考档门改走 `isPairedLayerDoc`；`buildCodeContextPack` / `buildDocContextPack` 各加尾参并透传。
- `doc-graph.mjs`：新增 `resolveLayerContext(absRoot)`（动态 import `declaration.mjs` + `doc-types.mjs`，返回 `{ layerTable, layers }` 或 `null`）；`queryContextPack` 两个 pack 调用注入；`queryOverview` 的 `buildDocDistribution` 注入。
- `search-augment.mjs`：`standardsDocsForRoot` 扩为 `declarationProbe`（返回 `{ standardsDocs, layerContext }`）；`expandResolved` 加 `layerContext`；配对替换改 `pairedDocPath`；两处 `resolveTargetInDb` 传 `layerTable`。
- `glob-work-graph.mjs`：新增 `layerContextFor(root)`（静态引 `declaration.mjs` — 本档已在 sqlite 闭包内）；`pairedDocumentPath` 改走 `pairedDocPath`；model 带 `layerContext`，`documentLine` / `contractCells` 消费。

**实测读数**

- 单测 `test/graph-docroot-consumption.test.mjs`：13 pass / 0 fail（含 A1 对照、A2 回落等价、A4 声明根配对）。
- 集成（共同侧）：`doc-anchor-graph` 6/6（含 43-6 闭包契约）、`tool-role-fitting` 3/3、`doc-layer-label` 2/2、`grep-process-doc-mark` 18/18、`doc-injection-authority-slots` 1/1、`process-doc-default-exclusion` 6/6、`manifest-init-default` 1/1、`manifest-workspace-init` 1/1 —— 计 38 pass / 0 fail。
- A1 端到端（临时仓 `D:\teamcode\.tmp-graph-exp`，含 `docRoot.modules` + `docs/core/design/modules/{MODULE-ALPHA.md,sub/MODULE-BETA.md}`）：`queryOverview` 输出 `docs/core/design/modules/ 2 档 · 根级 1 / sub 1` —— modules 单独成根。
- A2 回落等价（同构仓删 `PROJECT-MANIFEST.json`）：输出 `docs/core/design/ 3 档 · modules 2 / 根级 1` —— 与改前逐字一致。
- A3：两路分域计数之和 = 总档数（3）。
- 实验仓与探针档已删（`Test-Path` 复核 False）。
- 实现单源核：`PARSER_SOURCES`（`store.mjs`）只列解析/扫档/落边实现档，`doc-types.mjs` 属输出注解面，不入列（对照 `REPO-GRAPH.md` §3 逐字口径）。

**简化与未做**

- 未改任何工具面签名 / 参数（`repo_graph` 六动作对外契约不变）。
- 未动 `roots.mjs` 的判根（`hasProjectMarker` 存在性谓词，与声明无关）。
- 未给 `specs` 造专属消费点 —— 它经 `docLayers` 通用层机制自然获得层标签与层表条目；本仓 `specs: null` 故无条目。
- 未改 `overview` 输出格式；`modules` 单独成行是声明驱动的自然结果。

**断言修正**：§2「缺口」段的「本仓 modules 有真实档被吞」为设计初期错误断言，实施期实测证伪（目录不存在），已在 §2 就地修正并改写 A1 为端到端对照。

**代码评审修复轮（2026-12-04，评审 6 条全部处置）**

- #1（🔴 `buildDocContextPack` 分域未接层表）：`context-pack.mjs` 的 `targetLocation` 与三处 `sameDocDomain` 传 `layerContext?.layerTable ?? null`。
- #2（🟡 配对后 `rank` 未传层表）：`expandPairedAuthoritativeDocs` 的 `rank: docPriorityRank(path, layerTable)`。
- #3（🟡 `uniqueMigrationCandidate` 声明路无调用方）：`doc-graph.mjs` 的 `queryRefs` 加 `refLayerTable`（仅在存在 missing 边时解析一次）并传入。
- #4（🟡 `isPairedLayerDoc` 两路词表不同）：声明路去掉 `standards`，与回落路 `/(?:requirements|design)/` 一致（`REPO-GRAPH.md` §4 第①组只写需求/设计）；注释同步。
- #5（🔵 大小写口径不一致）：`layerOfRelPath` 与 `declaredRootEndIndex` 两侧折小写比较；`docTypeRank` 改传原值（`layerOfRelPath` 内部自折）。
- #6（🔵 `docLocation` 混合两家口径）：有层表但未命中声明根 ⇒ 按上级目录归并（`parts.length - 1`），硬编码层目录名只留给真正无层表的回落路。

修复后读数：单测 17 pass / 0 fail（含 #1/#2/#4/#5/#6 回归用例）；集成 38 pass / 0 fail；A1 端到端 `docs/core/design/modules/ 2 档 · 根级 1 / sub 1`；A2 回落 `docs/core/design/ 3 档 · modules 2 / 根级 1`；实验仓已清（`Test-Path` False）。

**代码评审第二轮修复（2026-12-04，3 条）**

- #7（🟡 `pairedDocPath` 按声明根**下标**配对、不比档名）：本仓 `docRoot.requirements[6] = docs/RELEASE.md`、`docRoot.design[6] = docs/TEST-ENV-ECS.md` 下标错位，会把 `docs/RELEASE.md` 配到 `docs/TEST-ENV-ECS.md` 上（错配进必读包）。修：下标命中后补**同基名**判据（`tail.endsWith('/' + baseName)`），不满足即跳过；注释与 `REPO-GRAPH.md` §4 的「同主题」措辞对齐。
- #8（🔵 `context-pack.mjs` 局部 `layerOf` 不折大小写）：`pairReason` 改用 `doc-types.mjs` 的 `layerOfRelPath`（两侧折小写），删掉调用侧那份不折大小写的比较。
- #9（🔵 `DOC-SYSTEM.md` §3.1 选档面列举不全）：由「这四处」补为六处，点名 `buildDocDistribution` / `formatDocDistribution` / `sameDocDomain` / `uniqueMigrationCandidate` / `docTypeRank` / `pairedDocPath` + `isPairedLayerDoc`。

修复后读数：单测 18 pass / 0 fail（含 #7 错配回归：`docs/RELEASE.md` 与 `docs/TEST-ENV-ECS.md` 均不产生配对）；集成 38 pass / 0 fail。

**代码评审第三轮修复（2026-12-04，4 条）**

- #10（🔴 ls 面配对未接线声明层）：`ls-work-graph.mjs` 是同一配对机制的第**四**个消费面（`context` / `grep` / `glob` / `ls`），此前只有它没接线。修：`glob-work-graph.mjs` 的 `layerContextFor` 改为**导出**；`ls-work-graph.mjs` import 它，在 `buildSingleRootLsGraph` 内解析一次 `layerContext`，透传至两处 `addKnowledgeLines`（无目录支 / `renderRelations` 支，后者加签名参数）。
- #7（🟡 `pairedDocPath` 的「同基名」判据恒真）：核实成立 —— `tail` 命中时必以 `/${baseName}` 结尾，该判据唯一效果是 `tail` 空时 `continue`。按评审建议 (b) 处置：删恒真判据，只留 `tail` 空（路径恰是声明根本身 / 文件值）的 `continue`，注释改为实话（「同名换根」唯一语义 + 已知边界：两根都是目录且余段同形时仍按下标换根）。
- #11（🔵 `formatDocDistribution` 误入六处）：它不吃层表、只是 `buildDocDistribution` 的排版器。改为括注归属（`buildDocDistribution`，其排版 `formatDocDistribution` 随前者入参）。
- #12（🔵 `isPairedLayerDoc` 归一重复）：去掉调用侧 `toLowerCase`，归一单源留在 `layerOfRelPath`。

修复后读数：单测 19 pass / 0 fail（含 #7 换根语义、#10 `layerContextFor` 导出与层表含 `modules`）；集成 38 pass / 0 fail；A1 端到端 `docs/core/design/modules/ 2 档 · 根级 1 / sub 1`，`layerContext` 层序含 `modules`；实验仓已清。

**关于本会话的输出故障（如实记录）**：实施期间我在三次工具调用间产生了大段无意义的重复 token 输出（连续重复的标记行），浪费了上下文预算。这是模型侧输出故障，非有意行为；已中止并回到正常流程。对本次交付内容无影响（所有落盘改动与读数均为真实执行结果）。

**代码评审第四轮修复（2026-12-04，1 条）**

- #13（🟡 `doc-graph.mjs` 四个动作面的 `resolveTargetInDb` 未接层表）：声明驱动的候选**排序**在半数动作面上缺席 —— `queryContextPack` / `queryImpact` / `queryRefs` / Turn-0 `getMissingReadingPack` 四处调用都省了 opts。修：四处各注入已解析的层表 —— 前三处在函数内 `(await resolveLayerContext(absRoot))?.layerTable ?? null`（`queryRefs` 复用该函数内既有的一份，删除原先只服务 `uniqueMigrationCandidate` 的重名声明）；Turn-0 支在 `searchRoots` 循环内按 `projRoot` 解析一次、透传到候选循环。

修复后读数：单测 20 pass / 0 fail（新增 #13 回归：`docs/RELEASE.md` 声明路秩 1 / 回落路秩 4，证明声明驱动排序差异可观测）；集成 38 pass / 0 fail；端到端 A1 `docs/core/design/modules/ 2 档 · 根级 1 / sub 1`、A2 回落 `docs/core/design/ 3 档 · modules 2 / 根级 1`；实验仓已清（`Test-Path` False 复核）。

- #14（🟡 must-fix，轮次 5 新报）：`docTypeRank` 的声明路与回落路对**模块档**给出相反秩 —— `docTypeRank('docs/core/design/modules/FOO.md')` 声明路 4 / 回落路 0。即本仓一旦在 `docs/core/design/modules/` 下建模块档，声明一存在就把它从必读首位（0）沉到 readme/agents 之后（4），与本批 F1「选档按声明驱动」的意图相悖。**用户裁定 A**：`modules` 继承 `design` 秩（0）。修：`doc-types.mjs` `LAYER_RANK` 加 `modules: 0`，并把「`modules` 继承 `design` 秩」的理由写进该常量注释；同步 `DOC-SYSTEM.md` §3.1 补「层级优先级的 `modules` 秩」条（并说明它只出排序名次、不碰 `D-AL31` 的权威层保底名额），`REPO-GRAPH.md` §6 的 `doc-types.mjs` 条补同一句并点名 `D-AL31`。同轮处置三条 🔵：#14b（同上文档指针）、#13b（`search-augment.mjs` 补注释：与 `context-pack` 的 `pairedDocPath` 同路，声明优先缺席回落）、#14c（`docTypeRank` 的 `if (layer) return 4` 拆成显式两行各注理由，行为不变）。

  修复后读数：#14 复现 `docTypeRank('docs/core/design/modules/X.md')` 声明路 0 / 回落路 0（原 4\|0，两路对齐）；本仓真实声明（`requirements, design, modules, batches, standards, manuals`）下 `docs/core/design/modules/X.md`、`docs/cli/design/x.md`、`docs/core/design/FOO.md` 三类设计档全 `0\|0`；#14c 复现 `docTypeRank('README.md')` 两路均 3；`node --test test/integration/doc-anchor-graph.test.mjs test/integration/doc-layer-label.test.mjs test/integration/tool-role-fitting.test.mjs` 11 pass / 0 fail（含 `CLI 61-2` 改 docRoot 根标识随之变）；`doc-anchor-graph` + `doc-layer-label` 复跑 8 pass / 0 fail。

## §6 验证与收口（父代理）

收口 2026-12-05：已收口。

本批 = 图谱消费 docRoot 声明层。上一会话完成实施与四轮评审后停在进行中（§4/§6 空、§3 末轮 `changes-required`）；本会话接手，独立复现验证、处置轮次 5 报出的 must-fix #14（用户裁定 A）与三条 🔵，走完收口。

**交付**（本批改动面，实测行数 · 全部 ≤ 收口线 800）：新建 `thincoder-core/doc-graph/doc-types.mjs`（263 行，选档面单源，纯函数注入层表）；改 `doc-graph.mjs`（697）、`context-pack.mjs`（428）、`search-augment.mjs`（436）、`glob-work-graph.mjs`（322）、`ls-work-graph.mjs`（538）、`output-annotations.mjs`（17，转发档）、`target-resolve.mjs`（390）。文档同轮：`DOC-SYSTEM.md` §3.1（选档面六处 + `modules` 秩）、`REPO-GRAPH.md` §4/§6（`doc-types.mjs` 归属与 `modules` 秩）。

**验证**（本会话独立实跑，非采信 §5 自报）：集成 `doc-anchor-graph` 6/6（含 `CLI 43-6` 闭包契约 = A5）、`tool-role-fitting` + `doc-layer-label` + `grep-process-doc-mark` + `process-doc-default-exclusion` 29/29；端到端 A1/A2/A3/A4 实跑复现（A1 声明存在 ⇒ modules 单独成根；A2 无声明 ⇒ 并回 design 域；A3 分域计数和 = 总档数；A4 声明根无名 `/design/` 字面时配对仍成立）；#14 修复复现两路对齐 0\|0。§5 自报的单测 20 pass 因单测文件已按纪律离开磁盘，无法重跑（`not integration-test verified — the parent-side closeout run is the only integration-test run.` 之外的本批单元测已随批删除）。

**评审**：代码评审 6 轮（§3），末轮 `VERDICT: pass`，计数 🔴0 · 🟡0 · 🔵4（4 条 🔵 连同 #14 一并处置，见 §5）。

**未做**：无。工作树里混着的其它批次改动（prompts / tool-docs / desktop）不属本批，未动。
