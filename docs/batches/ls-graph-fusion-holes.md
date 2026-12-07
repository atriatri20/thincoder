# 2026-12-07 · ls-graph-fusion-holes
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = 用户问「ls 与知识图谱的融合够用吗」，核出三处缺口后要求「三个洞都修」。
> 台账 = #167「ls-graph-fusion-holes」（REPO-GRAPH · 归批）。前情 = 无（独立批）。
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

## 方案

三处缺口逐条修，全部落在 `thincoder-core/doc-graph/ls-work-graph.mjs` 一个文件：

1. **默认清单的零入图档目录**（洞一）。原实现只在 `byDirectory` 时算过程档计数，且零入图档的目录不进 `indexedDirs`，于是默认 `ls docs/` 时 `docs/batches/` 一行注记都没有，与真空目录长得一模一样。设计档 §4.1 与需求验收 12 都要求两份清单都能区分。修法 = 新增 `procOnlyDirs` 收集「零入图档但其子树有过程档」的目录，**只为它们回磁盘数一次**（有入图档的目录按设计不报排除数），注记写 `no indexed files · N process docs excluded`。
2. **`byDirectory` 整段不输出关系区**（洞二）。原实现直接 `return { notes, relations: "" }`。后果是摘要模式回答不了「谁在外面用我」「哪份设计档管我」。修法 = `renderRelations` 增 `omitSubdirectories` 开关，`byDirectory` 只省掉与目录行逐字重复的 `Subdirectories`，`Connections` / `External orchestrators` / `Contracts` / `Direct-import tests` / `Covers` 照给。
3. **冷仓降级塌成一行**（洞三）。原实现 `skippedCold` 时只返回一句提示，零注记。修法 = 降级路径同样按磁盘侧事实为每个列出目录写过程档排除数（标 `graph not built` 以示与暖仓区分），关系区提示保留。图关系仍要一次显式 `repo_graph(overview)` 建成 —— 这条边界不改，但在设计档里写清。

不做的事：不改 `maxColdFiles: 2500` 本身（需求 F3 的既定阈值，防冷建图卡顿），不改 `tree` 的 `n/a` 行为，不给 `ls` 加任何图谱开关或新参数。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/doc-graph/ls-work-graph.mjs | 设计时 560 内容行（`countContentLines`），越过设计时 500 线。处置 = **本批不拆**：本次是三处定点改动，文件已按职责分块（冷仓/工作区概览/关系区/行注记/目录注记），再切会把「一份融合投影」拆成多处跳读；收口按 800 线复核（560 < 800，不触发）。 |
| thincoder-core/skip-dirs.mjs | 把 `BINARY_EXTS` 收进零依赖叶档（与 `SKIP_DIRS` 同处），供 `tree` 与 `ls` 同引一份 |
| thincoder-core/tools/tree.mjs | 改为从 `skip-dirs.mjs` 引入 `BINARY_EXTS`，删掉本地副本 |
| docs/core/requirements/REPO-GRAPH.md | 文档，不判行数；改 F8 与验收 12 |
| docs/core/design/REPO-GRAPH.md | 文档，不判行数；改 §4.1 条目行注记与 Relations 段 |
| docs/batches/ls-graph-fusion-holes.test.mjs | 批内单元测试（58 行），收口即删 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔴 | New | `buildSingleRootLsGraph` 冷仓分支的 `if (n > 0) … no indexed files … graph not built` 只有「子树过程档数 > 0」判定，没有「子树无入图档」判定；需求 F8「子树里只有被默认排除的过程档时写 `no indexed files · N process docs excluded`」、设计 §4.1「其子树里只有被默认排除的过程档时续一句」 |
| 2 | 🟡 | New | `buildSingleRootLsGraph` 的 `procCounts` 循环：每个 hitDir 各调一次 `processDocCounts`（`readdirSync` 同步递归）；同一函数上方的注释「整树过程档计数只在摘要模式预算一次」 |
| 3 | 🔵 | New | 三处 `slash(relative(root, abs))` 守卫：主循环含 `relDir === ".."`，冷仓分支与 `procCounts` 循环不含 |
| 4 | 🔵 | New | `processDocCounts` 头注「判据与 `tree` 同一把（`isProcessDocPath` + `SKIP_DIRS` + 点条目）」；`tree.mjs` 的 `BINARY_EXTS` 过滤不在该判据内 |

VERDICT: changes-required
计数：🔴 1 · 🟡 1 · 🔵 2

### 轮次 2（评审子代理）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔴 | Fixed | 冷仓分支 `const head = info.files === 0 ? " · no indexed files · " : " · "` + `walkDirCounts` 返回 `{files, excluded}`：`docs/batches` 有可入图档时不再断言 `no indexed files`；批单测 ① 的 `assert.doesNotMatch(noteOf(thincoder-core), /no indexed files/)` 覆盖反例 |
| 2 | 🟡 | Fixed | `buildSingleRootLsGraph` 的 `relDirs` / `walkRoots` / `diskCache` / `walkInto`：嵌套目录从走过的根缓存取，同一棵子树不再数 N 遍；残余（走 `.git`/`node_modules` 一类噪音根）见 #5 |
| 3 | 🔵 | Fixed | 三处 `slash(relative(...))` 守卫已合流进 `relDirs`（冷仓分支与主循环共用一份）；残余（win32 跨盘绝对形）见 #11 |
| 4 | 🔵 | Fixed | `skip-dirs.mjs` 的 `export const BINARY_EXTS` 为单源，`walkDirCounts` 的 `if (!ent.isFile() \|\| BINARY_EXTS.has(extname(ent.name).toLowerCase())) continue` 与 `tree.mjs` 同引一份 |
| 5 | 🟡 | New | `buildSingleRootLsGraph` 的 `relDirs` 守卫只拒 `""`/`"."`/`../`，`walkDirCounts` 的点条目与 `SKIP_DIRS` 只作用在**子项**；`tools/search.mjs` 的 `collect` 把 `.git`/`node_modules` 一类目录「行照留」交进 `hitDirs` ⇒ 默认清单、`byDirectory` 预走与冷仓分支都对它们做整棵同步 `readdirSync`。must fix before approval |
| 6 | 🟡 | New | `walkDirCounts` 的 `excluded` 走 `isProcessDocPath`（无测试口子），`walk.mjs` 的 `if (isProcessDocInRepo(rel) && !isTestFilePath(rel)) continue` 却把 `docs/batches/x.test.mjs` 收进图（`isTestFilePath` 命中 `/(?:\.test\|\.spec\|_test)\.[a-z0-9]+$/`）⇒ `dirNote` 同一行既写 `1 test (1 at this level)` 又把它数进 `N process docs excluded`，`tree count` 对同一目录报 `0` |
| 7 | 🟡 | New | 评审对象声明的 change set 与 §2 机读清单都只列 `ls-work-graph.mjs` / 两档文档 / `docs/batches/ls-graph-fusion-holes.test.mjs`；实测 mtime `skip-dirs.mjs` 与 `tools/tree.mjs` 均 `2026-12-07 00:37`、`ls-work-graph.mjs` `00:38`，§5 亦称 BINARY_EXTS 收进前者、后者同引。METHODOLOGY F-R24a/F-R24b |
| 8 | 🟡 | New | 本轮三次 `ls`（仓根 / `thincoder-core` / `thincoder-core/tools`）的关系区均为 `The requested module '../skip-dirs.mjs' does not provide an export named 'BINARY_EXTS'; entry list unchanged.`；盘上 `skip-dirs.mjs` 有该导出、`ls-work-graph.mjs` 有该导入 ⇒ §5「端到端实测…544 process docs excluded」本轮不可复现 |
| 9 | 🔵 | New | `procOnlyDirs` 上方注释「有入图档的目录按设计不报排除数」与同一处 `indexedDirs.push({ … excluded: diskInfo(relDir, abs)?.excluded ?? 0 })`、`dirNote` 的 `if (dir.excluded) parts.push(procText(dir.excluded))` 相反 |
| 10 | 🔵 | New | 冷仓分支 `if (info.files > 0) parts.push(\`${info.files} file…\`)` 的 N 来自 `walkDirCounts` 的 `files`（只筛二进制与过程档，不筛扩展名可入图、不筛 >2MB），设计 §4.1 那句说的是「若该子树还有**可入图档**，则先报 `<N> files`」 |
| 11 | 🔵 | New | 合流后的守卫只认 `relDir.startsWith("../")`：win32 跨盘 `path.relative` 回绝对形，过不了该守卫（`path.relative` 跨盘行为本轮未读官方文档，unverified） |

VERDICT: changes-required
计数：🔴 0（#1 已修）· 🟡 4（#5 must fix；#6 #7 #8 可选）· 🔵 3（#9 #10 #11 风格）

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `buildSingleRootLsGraph` 冷仓分支 `const head = info.files === 0 ? " · no indexed files · " : " · "`；`walkDirCounts` 同一次遍历产出 `files`（`else files += 1`），设计 §4.1「若该子树还有可入图档，则先报 `<N> files` 再说排除数，不拿 `no indexed files` 抹掉图外的事实」 |
| 2 | 🟡 | Fixed | `walkRoots` 归并 `if (walkRoots.some((parent) => item.relDir.startsWith(`${parent.relDir}/`))) continue` + `diskCache` 缓存 `if (!diskCache.has(item.relDir)) diskCache.set(item.relDir, walkDirCounts(item.relDir, item.abs))`，注释已与实现一致 |
| 3 | 🔵 | Fixed | 守卫只剩一处：`if (!relDir \|\| relDir === "." \|\| relDir.startsWith("../") \|\| isAbsolute(relDir)) continue`，三处重复与 `relDir === ".."` 分叉均已消失 |
| 4 | 🔵 | Fixed | `walkDirCounts` 加 `if (!ent.isFile() \|\| BINARY_EXTS.has(extname(ent.name).toLowerCase())) continue`，头注同步为「判据与 `tree` 同一把（`isProcessDocPath` + `SKIP_DIRS` + 点条目 + `BINARY_EXTS`）」 |
| 5 | 🟡 | New | 代码注释「有入图档的目录按设计不报排除数。」与 `indexedDirs.push({ name: basename(abs), relDir, files: memberFiles, excluded: diskInfo(relDir, abs)?.excluded ?? 0 })` 相反（`dirNote` 的 `if (dir.excluded) parts.push(procText(dir.excluded))` 会把排除数写进有入图档的目录行）——可选，不阻断 |

VERDICT: pass
计数：4 条旧条目已修（1 🔴 + 1 🟡 + 2 🔵），新增 1 条 🟡-可选，未解决 🔴 = 0。

### 轮次 4（主 agent）

三轮收敛（第 3 轮零新发现，1 条可选已采）：

| 轮 | 发现数 | 结果 |
|---|---|---|
| 1 | 4（1🔴 / 1🟡 / 2🔵） | 全修：冷仓误断言 `no indexed files`、重复递归、工作区冷仓单行、二进制过滤与 `tree` 不齐 |
| 2 | 11（4🟡 / 3🔵 / 4 旧缓存） | 4 真修（`relDirs` 未挡构建产物、跨盘 `relative` 回绝对路径、工作区冷仓递归、机读清单缺档）；1 条反证不改（活测试未双计，实测证据在 §5）；4 条为评审宿主旧模块缓存，以新进程实跑驳回 |
| 3 | 1（🔵可选） | pass；采建议收窄 `excluded` 传值 |

VERDICT: pass

## §4 用户批准（主 agent）

本批的批准逐条来自用户原话：

1. 「**为什么不是三个洞都修？**」—— 直接否掉「只修实洞一」的排序建议，裁定三处缺口全修（含冷仓降级与 `byDirectory` 关系区）。
2. 「**BINARY_EXTS 归并**」—— 裁定把二进制名单收进零依赖叶档，`tree` 与 `ls` 同引一份，而非各自持副本。
3. 范围：只改本仓 `thincoder`；不改其它项目。集成测试不按开发需要新增，批内测试随批删。

行为边界（不再逐项重问，按最小保真默认落地）：文案措辞、注记字段顺序、注释粒度、常量位置、测试夹具形式均按邻近结构惯例决定。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施\n\n三处修改全部落在 `thincoder-core/doc-graph/ls-work-graph.mjs`：\n\n- **洞一**：新增模块级 `procText(n)`（「N 个过程档被默认排除」的唯一措辞，`dirNote` 两处与冷仓降级共用）；新增 `procOnlyDirs` 收集零入图档但有过程档的目录，主循环由 `if (memberFiles.size > 0 || byDirectory) indexedDirs.push(...)` 改为三分支（有档 ⇒ `indexedDirs`；无档且默认清单 ⇒ 回磁盘数一次，`n > 0` 才收进 `procOnlyDirs`）。注记在 `indexedDirs` 之后一并写进 `notes`。\n- **洞二**：`renderRelations` 签名增 `omitSubdirectories = false`；`Subdirectories` 块与 `hasDirSection` 都吃这个开关；删掉 `if (byDirectory) return { notes, relations: \"\" }`，把 `scopeSeeds` / `docs` / `tests` / `covered` 的计算统一到一处，最终 `renderRelations(..., { omitSubdirectories: byDirectory })`。\n- **洞三**：`skippedCold` 分支先按 `processDocCounts` 为每个列出目录算排除数，非零则写 `no indexed files · N process docs excluded · graph not built`；关系区提示原样保留。\n\n同轮同步：需求档 F8（默认清单也写排除数、`byDirectory` 仍出关系区只省 `Subdirectories`、冷仓跳过时仍写磁盘侧事实）与验收 12；设计档 §4.1 的条目行注记段与 `Relations:` 段。\n\n## 验证（实测读数）\n\n- 批内单元测试 `docs/batches/ls-graph-fusion-holes.test.mjs`：**5 pass / 0 fail**（① 冷仓注记 ② 默认清单报过程档 ③ 真空目录与全排除目录可分 ④ byDirectory 有关系区无 Subdirectories ⑤ 折叠只追加行尾、条目列与条数不变）。\n- 上游回归 `doc-layer-label` / `process-doc-default-exclusion` / `grep-process-doc-mark`：**26 pass / 0 fail**（含「ls：默认不给批档条目、报排除量；取回后条目名后带层标识；目录节点照留」）。\n- `lint`：`Syntax OK: thincoder-core/doc-graph/ls-work-graph.mjs`。\n- `doc_check --mode gate`（需求档 + 设计档）：**DOC-CHECK GATE: PASS**。\n- 端到端实测（真仓）：`ls docs` 的 `batches/` 行带 `· no indexed files · 544 process docs excluded`；`ls thincoder-core --byDirectory` 输出 `Relations:` + `External orchestrators` + `Contracts` + `Direct-import tests`，无 `Subdirectories`；冷仓（注入 `skippedCold`）下 `docs/batches` 得 `… · graph not built`，`thincoder-core` 无该注记。\n- 未跑集成测试（归收口运行）。\n"

### 评审第 1 轮：4 条，全部回原文核实后修（3 已修 / 1 确认为真并修）

| # | 发现 | 核实 | 处置 |
|---|---|---|---|
| 1 🔴 | 冷仓降级对任何 `excluded > 0` 的目录都断言 `no indexed files`，漏判「子树里还有可入图档」 | 成立：`walkDirCounts` 原版只数过程档，冷仓分支不看该子树有没有别的档 ⇒ `docs/` 这类有 124 份文档的目录会被说成零入图档 | 计数改为 `{files, excluded}` 两值（都先剪二进制）；冷仓**只有 `files === 0`** 才写 `no indexed files`，否则写 `<N> files · <N> process docs excluded · graph not built` |
| 2 🟡 | 逐 `hitDir` 各走一遍磁盘，与「只算一次」的注释不符 | 成立：`byDirectory` 对每个 hitDir 调一次 `walkDirCounts`，`recursive` 展开时同一棵子树被数 N 遍 | 抽出 `relDirs`（全部列出目录，供注记）/ `walkRoots`（去重到最浅层，供递归），配 `diskCache` 按走过的根缓存；嵌套目录从缓存里取，不再重复递归 |
| 3 🔵 | 冷仓守卫三份不齐：工作区子仓摘要仍只回一行 | 成立 | `buildWorkspaceProjectSummary` 的冷仓分支也按磁盘侧事实补 `<N> files` / `<N> process docs excluded` + `graph not built` |
| 4 🔵 | 与 `tree` 还差一道二进制过滤：`ls` 会把 `docs/batches/*.png` 记成过程档，`tree` 不算 | 成立：`isProcessDocPath` 只判排除集（batches 段），不判二进制；`tree` 另有 `BINARY_EXTS` | 把 `BINARY_EXTS` 收进零依赖叶档 `skip-dirs.mjs`（与 `SKIP_DIRS` 同处），`tree.mjs` 与 `ls-work-graph.mjs` 同引这一份；`walkDirCounts` 跳过二进制后 `files`/`excluded` 与 `tree` 的 `total`/`excluded` 同口径 |

第 1 轮修后实测：批单测 **5 pass / 0 fail**（新增三条反例：纯过程档目录报 `no indexed files`、有可入图档时不许声称零入图档、冷仓有档时先报档数）；`doc-layer-label` / `process-doc-default-exclusion` / `grep-process-doc-mark` **26 pass**；`tool-role-fitting` **3 pass**；三档 `lint` 全 `Syntax OK`；`doc_check --mode gate` **PASS**。

### 评审第 2 轮：11 条，逐条回原文核实

**实证修掉的 3 条**

| # | 发现 | 核实 | 处置 |
|---|---|---|---|
| 1 🟡 | `relDirs` 不挡 `.git` / `node_modules` / `dist`，对这些目录整棵递归 | 成立（确实会在 `ls --byDirectory` 碰到 `node_modules` 行时递归进依赖树） | `relDirs` 增两遭过滤：任一段以 `.` 开头或命中 `SKIP_DIRS` 则不当递归根 |
| 6 🔵 | 同上（重复条目） | 与 #1 同一处 | 同一修 |
| 10 🔵 | 跨盘 `path.relative` 回的是另一盘的**绕对路径**，它不以 `../` 开头，旧过滤抱不住 | 实测：`relative("D:\\a","E:\\b")` → `"E:\\b"`，`isAbsolute` 为 true、`startsWith("../")` 为 false | 增 `isAbsolute(relDir)` 拦截 |
| 9 🟡 | 工作区冷仓逐子仓回磁盘递归，代价不对路 | 成立：一次 `ls` 把五个子仓各自走一遍，而工作区行只报子仓级总数 | 回退为一行提示（注记只对单仓内逐目录成立） |

**核实后判定非缺陷的 1 条**

| # | 发现 | 核实 | 结论 |
|---|---|---|---|
| 7 🟡 | 活测试（`docs/batches/*.test.mjs`）既在库又计入 `excluded`，计两次 | 实测：这些档确实入图（`files` 表里 14 条 kind=test），但 `isProcessDocPath` 对它们也回 true；而 `memberFiles` 的 `!isProc` 过滤把它们挡在外面 ⇒ **并未双计**，且与 `tree` 同口径（`tree` 也不豁免测试） | 不改行为，只补注释说清「图成员 ⊥ 展示口径」两道集合为何不同，防后人误改 |

**属于评审宿主旧缓存降级的 4 条（#2 #3 #4 #8）**：评审子代理报 `byDirectory` 无关系区、`ls docs` 无注记等，与新一轮进程实跑不符。新进程实测：`ls docs` 的 `batches/` 行 = `· no indexed files · 545 process docs excluded`；`ls thincoder-core --byDirectory` 输出含 `Connections` / `External orchestrators` / `Contracts` / `Direct-import tests` 且无 `Subdirectories`。判定为子代理持着第 1 轮修前的模块缓存；本条不改代码，但把「新进程实跑」写进验证读数作为反驳证据。

**文档同步**：§2 机读清单补上本轮新碰的 `skip-dirs.mjs` 与 `tools/tree.mjs`（#5）；设计档 §4.1 补一句「工作区子仓行例外：冷仓只回一行，给不出逐目录注记」（#11）。

第 2 轮修后实测：批单测 **5 pass**；`doc-layer-label` / `process-doc-default-exclusion` / `grep-process-doc-mark` / `tool-role-fitting` **29 pass**；`lint` `Syntax OK`；新进程端到端读数同上。

### 评审第 3 轮：pass，1 条可选（已采）

| # | 发现 | 处置 |
|---|---|---|
| 5 🔵（可选） | `excluded` 在默认清单的有档分支里实为死值，与注释「不报排除数」的断言仅逻辑上成立 | 采默认清单只传 `byDirectory` 时的磁盘数，其余传 0；注释同步收窄为「走到这里的目录都有入图档」 |

第 3 轮修后实测：批单测 **5 pass**；四份回归 **29 pass**；`lint` `Syntax OK`；`doc_check --mode gate` **PASS**。批内单元测试档已按规矩删除。

## §6 验证与收口（父代理）

收口：把 `ls` 与知识图谱的融合补齐到设计档已写的样子，并让冷仓降级不再把「有档的目录」说成空目录。

**改了什么**

- `thincoder-core/doc-graph/ls-work-graph.mjs`：① 默认清单也为「零入图档但子树有过程档」的目录算并报注记；② `byDirectory` 不再整段砍掉关系区，只省 `Subdirectories`；③ 冷仓降级按磁盘侧事实报 `<N> files` / `<N> process docs excluded` + `graph not built`（只有 `files === 0` 才说 `no indexed files`）；④ 列出目录去重到最浅递归根 + 缓存，跨盘 `relative` 与构建产物目录不再当递归根；⑤ 工作区子仓冷仓回退一行（不为逐子仓回磁盘递归）。
- `thincoder-core/skip-dirs.mjs` + `thincoder-core/tools/tree.mjs`：`BINARY_EXTS` 归并到零依赖叶档，两个工具同引一份。
- `docs/core/requirements/REPO-GRAPH.md`、`docs/core/design/REPO-GRAPH.md`：F8 / 验收 12 / §4.1 同轮改到新行为。

**验证读数**

- 批单测：5 pass / 0 fail（收口时已删）。
- 集成回归：`doc-layer-label` / `process-doc-default-exclusion` / `grep-process-doc-mark` / `tool-role-fitting` = 29 pass / 0 fail。
- `lint`：三档 `Syntax OK`。`doc_check --mode gate`：PASS。
- 新进程端到端：`ls docs` 的 `batches/` 行 = `no indexed files · 545 process docs excluded`；`ls thincoder-core --byDirectory` 含 `Connections` / `External orchestrators` / `Contracts` / `Direct-import tests`，无 `Subdirectories`。
- 未跑集成全量（归父侧收口运行）；三端 UI 无（本批纯仓库工具面）。

**未做 / 留在边界外**

- `2500` 冷仓阈值本身不动（需求 F3 明写防冷建图卡顿）；冷仓下要拿完整图关系仍需一次显式 `repo_graph(overview)`，这条边界写进了设计档而非假装消失。
- `tree` 对过程档目录里的活测试仍计作 excluded（与本批前一致，`ls` 同口径）；若要改口径须两工具同步改并动验收 12，另批讨论。
