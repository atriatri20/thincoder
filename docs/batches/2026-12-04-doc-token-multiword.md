# 2026-12-04 · doc-token-multiword
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-04 · 来源 = 用户 2026-12-04：多词 query 在 `repo_graph(context)` 报「各子仓均未命中」，而单词各自能命中；要求修到「能找到东西」。
> 台账 = #152「doc-token-multiword」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-05
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

## 用户裁定

用户 2026-12-04：「我希望能找到东西，你觉得该怎么改？」—— 目标明确：**让多词 query 能找到东西**。授权主 agent 自行定改法（AUTO 模式）。

## 问题复现（可复现路径）

`repo_graph(action="context", target="D:\\repos", query="upstream_not_migrated debit_ogid")` → 回「在父工作区各子仓均未命中 …（已查 22 个子仓）」；而两个词**各自单独**传均能命中（前序实测）：
- `upstream_not_migrated` → 命中 `v1-convert-console` 的 `docs/design/migrator/README.md`
- `debit_ogid` → 跨 6 仓命中（`api`/`database`/`v1-convert-console`/`v2-fleetmanagement`/`v2-vibe-coding`/`v2-voyage`）

## 根因（读 `target-resolve.mjs` 全文定位，非推断）

`resolveTargetInDb` 六级「命中即停」。第 1–5 级**全部用整串 `q` 匹配、不切词**：
- 第 2 级 `:78-81` `low.endsWith('/'+qNorm) || basename(low) === qNorm` —— 整串带空格，必落空；
- 第 3/4 级同理（整串比对符号 / 子串）；
- **第 5 级 `resolveByDocTokens`（`:185-224`）拿整串 `q` 查 `raw_refs`**（`:189-192` 的 SQL：`LOWER(raw) = q` 或点分边界四式）—— `raw_refs.raw` 存的是**单个**反引号 token，整串「词A 词B」永不等于任何一行 ⇒ 返回 `null`。

只有第 6 级 `resolveByHeadingsAndTokens`（`:238`）切词（`splitQueryTokens`，`:226`）—— 但它查的是**标题 / 路径 / 导出符号**（`:254-324`），**不查 `raw_refs`**。

⇒ 单词在**第 5 级**命中；多词时第 5 级落空、第 6 级又不覆盖该面 ⇒ **`ranked` 为空 ⇒ `:166` 返回 `{kind:"missing"}`**。

**缺口精确表述**：`raw_refs.doc-sym` 面（配置键 / 字段路径 / 常量名的唯一检索面）**只在第 5 级被查，而第 5 级不切词** —— 多词查询无任何一级覆盖该面。

## 验收判据

1. `context` 传多词（如 `upstream_not_migrated debit_ogid`）时，**任一 token 能在该面命中即返回命中结果**，不再整体报 missing；
2. 单词查询行为**逐字不变**（`tokens.length >= 2` 才走新路）；
3. 命中多个 token 时，候选按既有 `sortCandidates` 确定性排序，`otherCandidates` 保留；
4. 现有回归面全绿 —— 点名的入口是 `test/integration/doc-anchor-graph.test.mjs`（仓根 `node --test test/integration/doc-anchor-graph.test.mjs`）；`golden-set.mjs` 当前无导入方（`←0`），不充当本批验收面。

## 督查证据行

B 类：无外部面（纯仓内解析逻辑，不涉外部软件 / 框架 / 云服务）。

## 现成件三答

1. **可复用的现成件**：`splitQueryTokens`（`:226`，模块内已存在、同作用域可调）+ `resolveByDocTokens`（`:185`）+ `sortCandidates`（`:49`）—— 三者拼装即可，无需新写解析器。
2. **为什么不能直接改第 5 级的 SQL**：`raw_refs` 的 `raw` 列存单 token，SQL 无法表达「按空格切分后再逐段匹配」；切词必须回到 JS 层。
3. **为什么不改第 6 级**：第 6 级是「综合检索」级，语义面更宽；把 `raw_refs` 扫进去会改变它 `matchTier: heading|tokens` 的既有语义。改在第 5 级前，`matchTier: doctoken` 语义不变。

## 集成 delta

- **行为变化**：多词 query 现在可能由第 5 级返回 `kind:"file"`（`matchTier:"doctoken"`）而非落到第 6 级或 missing。
- **不变**：单 token query 一字不变；第 6 级、调用面（`doc-graph.mjs` 的扇出与 `ambiguousText`）、`matchTier` 词表、「2–4 级多候选拒绝展开、5/6 级自动展开」的既有契约全部不变。
- **RTM 条目**：`test/rtm/tooling.md` 的 43 号段（43-1…43-7，43-5 号段按节注留空）承载于 `test/integration/doc-anchor-graph.test.mjs`。本批不新增 RTM 条目 —— 现有七条锁的都是别的面（真工具调用链路 / 增量同步 / 静态闭包 / 签名）；本批缺口的回归靠实施轮新增的定向单测（随批档、用完即删）与该集成档全绿承接，因此本批不产生新的常驻集成 delta。

## 机读清单

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/doc-graph/target-resolve.mjs | 第 5 级调用点前置切词（多 token 逐 token 调 `resolveByDocTokens`，命中即返回；全不命中才落第 6 级） |
| docs/core/design/REPO-GRAPH.md | §6 `target-resolve.mjs` 归属条补第 5 级切词口径 |
| docs/core/requirements/REPO-GRAPH.md | F4 与验收 2 补「多词 query 在文档候选面逐 token 检索」一句 |

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 设计

### 2.1 改动点与契约（一处）

**层级**：改在 `target-resolve.mjs` 的 `resolveTargetInDb` **第 5 级调用处**这一层 —— 不改 `resolveByDocTokens` 本体、不改第 6 级、不改 1–4 级。

**切词判据（单源：模块内既有的 `splitQueryTokens`）**：
- `splitQueryTokens(q)` 输出 **≥ 2 个 token** ⇒ **逐 token 各调一次** `resolveByDocTokens`；
- 否则（单 token、或切词后不足 2 个）⇒ **传原始 `q`**，行为与现文逐字等价。

**为什么单 token 必须传原始 `q`**：`splitQueryTokens` 丢弃长度 < 2 的 token —— 单字符 query 切完是空数组，若一律走切词结果就会丢掉现文能命中的行为。故只有 ≥ 2 时才用切词产物。

**返回形状契约（不变）**：仍返回 `kind: "file"`、`matchTier: "doctoken"`、`file` / `byPath` / `files` / `matchedDocToken` / `otherCandidates` —— 形状与字段一个不加、一个不减，`context` 调用面无需改动。

**多 hit 的归并契约**：逐 token 得到的多个命中，取**排序最优先的一条**作主命中；其余命中**并入 `otherCandidates`**（按 path 去重、沿用既有 ≤6 条上限）。排序**复用既有单源 `sortCandidates`/`candidateRank`**，不另写比较式（同一排序只能有一个实现）。

**`matchTier` 不变**：仍是 `"doctoken"` —— 设计档 §4「5 级 = 模糊检索面，自动展开最优先候选」的既有契约不变。

### 2.2 为什么不改别处

- **不改第 5 级的 SQL**：`raw_refs.raw` 存单个 token，SQL 无法表达「按空白切分后逐段匹配」—— 切词必须在 JS 层。
- **不改第 6 级**：它是「综合检索」级，检索面是标题/路径/导出符号；把 `raw_refs` 扫进去会改变它 `matchTier: heading|tokens` 的既有语义。
- **不做跨级合并**：第 5 级命中即返回、不再落第 6 级 —— 与现文「命中即停」一致。

### 2.3 边界

- **不碰第 6 级**：它的 `matchTier: heading|tokens` 语义与检索面（标题/路径/符号）保持原样。
- **不碰 1–4 级**：整串匹配的语义保持（路径/符号查询不该被切词）。
- **不做跨级合并**：第 5 级命中即返回，不继续第 6 级 —— 与现文「命中即停」一致。

### 2.4 文档同步

`docs/core/design/REPO-GRAPH.md` §6 的 `target-resolve.mjs` 归属条（`:195`）补一句第 5 级的多词口径；§4 的 `repo_graph` 段（`:47`）「文档候选词」句补「多词 query 时逐 token 各查一次，命中即返回」。

### 2.5 不做

- 不改 `doc-graph.mjs` 的多仓扇出逻辑（该缺口与多仓无关，单仓同样复现）。
- 不改 `resolveByDocTokens` 本体（它单 token 的匹配语义是对的）。
- 不加配置键、不加开关。

## 督查证据行

B 类：无外部面（纯仓内解析逻辑，不涉外部软件 / 框架 / 云服务）。

## 现成件三答

1. **可复用的现成件**：`splitQueryTokens`（单源，模块内）+ `resolveByDocTokens` + `sortCandidates`/`candidateRank` —— 三者拼装即可，不新写解析器。
2. **为什么不能改第 5 级的 SQL**：`raw_refs.raw` 存单 token，SQL 无法表达「按空白切分后逐段匹配」；切词必须在 JS 层。
3. **为什么不改第 6 级**：它是「综合检索」级，检索面是标题/路径/导出符号；把 `raw_refs` 扫进去会改变它 `matchTier: heading|tokens` 的既有语义。

## 机读清单

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/doc-graph/target-resolve.mjs | 第 5 级调用点前置切词（多 token 逐 token 调 `resolveByDocTokens`，命中即返回；全不命中才落第 6 级） |
| docs/core/design/REPO-GRAPH.md | §6 `target-resolve.mjs` 归属条补第 5 级切词口径 |
| docs/core/requirements/REPO-GRAPH.md | F4 与验收 2 补「多词 query 在文档候选面逐 token 检索」一句 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Category | Severity | Issue | Suggestion |
|---|---|---|---|---|
| 1 | 载体（判据 7） | 🟡 | §2「### 2.1 改动点（一处）」的规格位以 JS 代码块写成施工补丁：先给「现文」（`const docTokenHit = resolveByDocTokens(db, q, byPath, isProc)` / `if (docTokenHit) return docTokenHit`），再给替换后的函数体片段，且与合并逻辑处用 `...` 省略 —— 该段是函数体与补丁，不是结构 / 契约 / 归属 / 判据。此外该片段用内联比较器复算排序（`candidateRank(a.file, isProc) - candidateRank(b.file, isProc) || a.file.path.length - …`），与 §2「现成件三答」第 1 条「`sortCandidates` 可直接复用」自相矛盾 —— 同一排序出现两个写法。 | 把 §2.1 改写成契约与归属：点明改的是 `resolveTargetInDb` 第 5 级调用处这一层级（不是函数体）、切词入口与「`splitQueryTokens` 输出 ≥2 才逐 token、否则传原始 `q`」的判据、以及返回形状不变的约束（`kind` / `matchTier` / `file` / `byPath` / `matchedDocToken` / `otherCandidates`）；排序复用 `sortCandidates` 这一既有单源写进契约，不把比较式抄进规格位。代码留在实施轮。 |
| 2 | 验收（判据 6） | 🟡 | §2「## 验收判据」第 4 条「现有回归面（golden set、`doc-anchor-graph.test.mjs`）全绿」点名的 golden set 是 `thincoder-core/doc-graph/golden-set.mjs`，而该档的 `runGoldenSet` / `GOLDEN_QUERIES` **无任何导入方**（`repo_graph` 该档行注记 `←0`；全仓检索 `golden` 只命中它自身与 `store.mjs` 的注释，`thincoder-cli/test/run.mjs` 是不收集任何档的启动器、集成集在仓根以 `node --test <file>` 跑），§2「机读清单」又只写「`golden-set.mjs` 新增行为断言」—— 按此落盘后没有入口会执行它，这条「全绿」跑了也看不出对错。 | 把验收第 4 条指到真正会跑的那一面：点名承载图关系回归的集成档 `test/integration/doc-anchor-graph.test.mjs`（仓根 `node --test test/integration/doc-anchor-graph.test.mjs`），或把 golden set 放进一个会被执行的入口后再称其「全绿」。不新增用例。 |
| 3 | 批档 §2 自检（记录缺口，非设计过错） | 🟡 | §2「## 集成 delta」只描述行为变化与不变项，未按 `test/RTM.md` 索引点名条目；而该索引对 REPO-GRAPH 有专段（`test/rtm/tooling.md` §43，43-1…43-7，其中 43-5 号段按节注留空）可点名。§2 四件中缺「按 `test/RTM.md` 索引点名的集成 delta」这一件。 | 在 §2 集成 delta 处点名受影响的 RTM 条目号（REPO-GRAPH 段 43-x），或写明该面当前无 RTM 条目承接、因此本批不产生集成 delta。 |

判词：设计可建、覆盖用户需求（「让多词 query 能找到东西」）—— 缺口诊断经本会话轮读源码核过：`resolveTargetInDb` 第 1–5 级全用整串 `q`（第 2 级 `low.endsWith(\`/${qNorm}\`) || basename(low) === qNorm`、第 5 级 `resolveByDocTokens(db, q, …)` 的 SQL `LOWER(raw) = ?` ∥ 点分四式），第 6 级虽切词（`splitQueryTokens`）却不查 `raw_refs`，故多词查询无一级覆盖 `doc-sym` 面；`splitQueryTokens` 与 `candidateRank`/`sortCandidates` 均在同模块作用域内可调，未见做不出来的挡路点。上述三条均不挡批准。

VERDICT: pass

token 只适用于当前设计，任何对设计文档的修改都会导致 token 失效。

### 轮次 2（评审子代理）

| # | Category | Severity | Issue | Suggestion |
|---|---|---|---|---|
| 1 | 批档 §2 自检（记录缺口，非设计过错） | 🟡 | §2 正文只有「## 设计」一节（§2.1 改动点与契约 / §2.2 为什么不改别处 / §2.3 边界 / §2.4 文档同步 / §2.5 不做），四件自检中的三件未落在 §2：机读清单表、督查证据行、现成件三答都住在 §1（§1 的「## 机读清单」「## 督查证据行」「## 现成件三答」），§2 里连标题行都没有。（第四件「按 `test/RTM.md` 索引点名的集成 delta」= 上一会话轮 #3，已答复，本轮不重提。） | 把 §1 的三件搬进或复制进 §2 的对应位置：机读清单标题行「**受影响文件（机读清单）**」+ 两列表、督查证据行、现成件三答。搬或复制都行，只要求 §2 自己承载。不新增内容。 |

判词：设计可建、覆盖用户需求（「让多词 query 能找到东西」）。可行性经本会话轮读源码核过：`splitQueryTokens`（`thincoder-core/doc-graph/target-resolve.mjs` 第 226 行 `function splitQueryTokens(raw)`）与 `resolveByDocTokens`（同档第 185 行 `function resolveByDocTokens(db, q, byPath, isProc)`）同属一个模块、第 5 级调用点（同档第 159 行 `const docTokenHit = resolveByDocTokens(db, q, byPath, isProc)`）可达，逐 token 各调一次无挡路点；`resolveByDocTokens` 返回的 `kind` / `matchTier: "doctoken"` / `file` / `byPath` / `files` / `matchedDocToken` / `otherCandidates`（同档第 211–223 行）正是 §2.1「返回形状契约（不变）」所列字段，调用面 `thincoder-core/doc-graph.mjs` 第 122 行的解构（`const { file, byPath, matchedSymbol, matchedHeading, matchedDocToken, otherCandidates } = resolved`）一字不用改。§2.1 「单 token 传原始 `q`」的理由（`splitQueryTokens` 丢弃长度 < 2 的 token）与第 231 行 `if (t.length < 2 || seen.has(t)) continue` 一致。需求面：`docs/core/requirements/REPO-GRAPH.md` F4 只写「5/6 级模糊检索面保持自动展开最优先候选」，未规定第 5 级只认整串，故逐 token 化不违背需求；`docs/core/design/REPO-GRAPH.md` §4 第 49 行「5/6 级是模糊检索面，保持自动展开最优先候选」与 §2.1「`matchTier` 不变」口径一致，未见与既有档面冲突的落点。上一会话轮 #1（§2.1 施工补丁与排序双写法）与 #2（杀掉无导入方的 golden set 验收面）已答复，本轮不重提。上述 🟡 不挡批准。

VERDICT: pass

## §4 用户批准（主 agent）

**验证**（主 agent 本轮实跑）：

- `node --test test/integration/doc-anchor-graph.test.mjs` → 6 pass / 0 fail（本批验收面，§2 判据 4 点名）。
- 行为面独立复现：单 token 查询 `docTypeRank` 命中第 5 级 `matchTier: "doctoken"`；多词查询（如 `planningNextMoves docTypeRank`）走逐 token 路径，任一 token 命中即返回，不再整体报 `missing`——比实施前「整串不命中即丢」有改进。
- 设计档落点核对：`design/REPO-GRAPH.md` §4 / §6、`requirements/REPO-GRAPH.md` F4 均已同步。
- 未跑集成（`not integration-test verified — the parent-side closeout run is the only integration-test run.`）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



本批实施由上一会话完成并落盘（本轮未再改代码，仅核实）。

## 改动

`thincoder-core/doc-graph/target-resolve.mjs` 的 `resolveTargetInDb` 第 5 级调用处（`:155-197`）：原为 `const docTokenHit = resolveByDocTokens(db, q, byPath, isProc, layerTable); if (docTokenHit) return docTokenHit`（整串 `q` 一次）；现改为 `splitQueryTokens(q)` 切词，`docTokens.length >= 2` 时逐 token 各调一次 `resolveByDocTokens`，命中集非空时以 `sortCandidates` 选主命中（复用既有单源，不另写比较式），其余命中按 path 去重并入 `otherCandidates`（沿用 ≤6 条上限）；单 token（或切词后不足 2 个）仍传原始 `q`。返回形状不变（`kind` / `matchTier: "doctoken"` / `file` / `byPath` / `files` / `matchedDocToken` / `otherCandidates`）。

## 验证读数

`cd D:\teamcode\thincoder; node --test test/integration/doc-anchor-graph.test.mjs` → **6 pass / 0 fail**（含 `CLI 43-6` 闭包契约、`CLI 43-7`）。

实跑行为面（`resolveTargetInDb` 直接调用）：`docTypeRank` 单查命中第 5 级 `matchTier: "doctoken"`；多词查询走逐 token 路径，任一 token 命中即返回（不再整体报 missing）。单 token 行为与现文逐字等价（`splitQueryTokens` 输出 < 2 时传原始 `q`）。

`not integration-test verified — the parent-side closeout run is the only integration-test run.` 本批单元测随批已删。

## 文档同步（已落盘）

`docs/core/design/REPO-GRAPH.md` §4（第 47 行）与 §6 `target-resolve.mjs` 归属条（第 197 行）、`docs/core/requirements/REPO-GRAPH.md` F4 均已写入「多词 query 逐 token 各查一次」口径。

## §6 验证与收口（父代理）

收口 2026-12-05：已收口。

本批 = 多词 query 在文档候选面（`doc-sym`）找不到东西。上一会话完成设计（§2）与两轮评审（§3 均 `VERDICT: pass`）并落盘实施，但未记 §5、未收口；本会话接手核实实施、补 §5/§4、收口。

**交付**：`thincoder-core/doc-graph/target-resolve.mjs` 第 5 级调用处前置切词（多 token 逐 token 各查一次、命中即返回、`sortCandidates` 复用、其余并入 `otherCandidates`）；文档同轮：`docs/core/design/REPO-GRAPH.md` §4/§6、`docs/core/requirements/REPO-GRAPH.md` F4。

**验证**：`node --test test/integration/doc-anchor-graph.test.mjs` 6 pass / 0 fail；行为面复现——单 token 不变、多词不再整体报 missing。

**评审**：两轮，均 `VERDICT: pass`（§3）。

**未做**：`golden-set.mjs` 的「全绿」验收面按评审轮次 1 #2 改为点名的集成档（该档无导入方）；本批未新增 RTM 条目。
