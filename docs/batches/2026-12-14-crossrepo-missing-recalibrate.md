# 2026-12-14 · 跨仓断链消音面重校准
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-14 · 来源 = 对方会话实测复验推翻我方「26 条应消音」预测（实消 3）——订正三处假断言 + 裁决剩余 23 条真身存在引用的消音面。
> 台账 = #259「跨仓断链消音面重校准」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-14
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 83f3282bcd72de93e367ffc808262370cc934faa
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：（主 agent 写入时更新）

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `thincoder-core/doc-graph/edges.mjs` 的 `resolvesInSiblingProjects`：manifest 闸写成 `existsSync(join(parent, firstSeg, "PROJECT-MANIFEST.json"))`，而项目标记判据的单源是 `doc-graph/roots.mjs` 的 `hasProjectMarker`（设计档 §1「判据单源在 `doc-graph/roots.mjs` 的 `hasProjectMarker`」、§6「判据单源 `hasProjectMarker`（只认 `PROJECT-MANIFEST.json`；`.git` 已于批 #245 摘除）」）。同一判据两处实现，改标记名或加判据时必漂。可选修：改引 `hasProjectMarker`（`roots.mjs` 零 sqlite，不入 `node:sqlite` 闭包）。 |
| 2 | 🔵 | New | `docs/batches/2026-12-14-crossrepo-missing-recalibrate.test.mjs` 的 `mkDb` 夹具手抄 DDL，`edges` 表无 `PRIMARY KEY (src, dst, kind, detail)`（真 DDL 见 `doc-graph/schema.mjs` 的 `DDL`），而 `rebuildEdgesInTx` 靠 `INSERT OR IGNORE` + 该约束去重。夹具里约束缺席，去重语义在测试面不成立，边集断言与生产口径不同源。建议补主键或改引 `schema.mjs` 的 DDL。 |
| 3 | 🔵 | New | `edges.mjs` 的 `code-cites` 支也调 `resolvesInSiblingProjects`（「`code-cites` ∥ `doc-path` 两支同闸」，设计档 §3 跨仓预解析段），但 `code-cite` 的抽取 token 由 `doc-graph/comment-parsers.mjs` 的 `DOC_CITE_PATH_RE = /docs\/[A-Za-z0-9_.\-/]+\.md/g` 产出，首段恒为 `docs`；该闸在 code-cites 面只在「兄弟仓恰名为 `docs` 且持 manifest」时才会命中。跨仓代码引用（`.sql` ∥ `.mjs`）实际走的是文档侧 `doc-path` 支。建议在该支注释里写明这一点，免得读者以为 code-cites 面已在承接跨仓形。 |
| 4 | 🟡 | New | 批档 `§6 验证与收口（父代理）` 在本节自己的步骤之前已有正文（「**验证读数**（2026-12-14 实跑）」「**未验证声明**」两段），而本节无状态行。只记「§6 在这一步之前有正文」这一形态；那些文字是预测还是记录，留由收口定。 |

需求契合面（无发现，记指针）：`docs/core/requirements/REPO-GRAPH.md` §3「跨仓引用不算断链」条四句（首段持 manifest 兄弟项目名 ∥ 目标「是一个存在的文件」∥ 「拿目录充数不算引用成立」∥ 「无 manifest 目录的同名档不消音」∥ 「首段未点名任何兄弟仓的工作区根相对形与短尾路径照报」）与 `docs/core/design/REPO-GRAPH.md` §3「目标是文件才算数，目录不算」条，逐句对上 `resolvesInSiblingProjects` 现文；三处成文（`edges.mjs` 头注 ∥ 设计档 §3 ∥ 需求档 §3）已无「消音只限文档面」∥ 「按扩展名分类」的旧闸表述（全仓 grep 该二词仅命中本批新增的「曾试过」叙述与 `render-core` ∥ `read-work-graph` 的无关同形词）。

VERDICT: pass

计数：🔴 0 ∥ 🟡 2（均为可选，未标必修）∥ 🔵 2 ∥ 共 4。

## §4 用户批准（主 agent）

- 2026-12-14 用户裁定「修」承接 #258 轴 3 的收口结论；对方会话（D:\repos）以我方新代码 `graph rebuild` 实测复验，**推翻我方「26 条应消音」预测（实消 3）**，构成本批重开事由：既有判据在真仓上不足，且我方给出的可复验判据本身是错的。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实做**：`resolvesInSiblingProjects` 的存在性判据由「按扩展名分类」改为「目标是文件才算数」——`existsSync` → `statSync(...).isFile()`，删掉 `.md` ∥ 无扩展名那道档类闸。

**为什么推翻旧闸（本机探针实测，不是推理）**：在 `D:\teamcode\_probe-ws259` 造两仓工作区逐形实测，旧闸**两头不靠**——
- `proj-a/docs`（目录形）→ `true`：`existsSync` 对目录返 true，而「无扩展名」恰被旧闸放行 ⇒ **它要防的目录消音根本没防住**；
- `proj-b/src/deep/thing.mjs`（代码档跨仓真身）→ `false`：被同一道闸误杀，正是对方实测那 19 条。
防误消音的真防线是**精确全路径 + manifest 闸限首段**（拼错、示意性的路径根本匹配不上），不是按扩展名分类。改后探针 8/8：目录形转 false ∥ 代码跨仓转 true ∥ 拼错 ∥ 无 manifest 兄弟 ∥ 首段非仓名照报不变。

**三条假断言已同轮订正**：
1. `edges.mjs` 头注「① 支已覆盖跨仓引用的全部已知形（移交方那 26 条逐条属之）」——**假断言**，26 条里只有 3 条属①支；
2. 设计档 §3 动因条的同一断言；
3. 需求档 §3「带目录段的**文档**裸路径…代码引用的跳仓同名档不消音」——已随新判据改写。

**过程账（如实，三条都是我的错）**：
- **预测失准**：把对方「按存在性分桶的 26 条」读成「首段 = 兄弟仓名的 26 条」，且**未在本机复现其仓**就把可复验的绝对数写进收口回执。对方实测只消 3 条。
- **夹具三处错**由报错逐个暴露：① 四条 `CREATE TABLE` 缺分号；② INSERT 声明 5 列只绑 2 个占位符却传 3 实参；③ `edges` 列名写 `anchor`，真 schema 是 `symbol`（`schema.mjs` DDL）∥ ④ 缺 `headings` 表。
- 同轮补读 `schema.mjs` 全档，夹具按真 DDL 对齐。

**评审响应轮（轮次 1 · pass · 🔴0 🟡2 🔵2）**：四条全处置，四面回归 exit 0。

- **#1 🟡 单源化**：`resolvesInSiblingProjects` 原自己拼 `existsSync(join(parent, firstSeg, "PROJECT-MANIFEST.json"))`，与 `roots.mjs` 的 `hasProjectMarker` 是同一判据两处实现（设计档 §1 ∥ §6 都写「判据单源在 `hasProjectMarker`」）。已改引单源并加注释说明取舍；`roots.mjs` 零 sqlite，不破 W8 契约②（`doc-graph.mjs` 静态闭包不达 `node:sqlite`）。改后探针 8/8 逐形不变 ⇒ 纯重构、零行为变化。
- **#2 🔵 夹具补主键**：`edges` 表原缺 `PRIMARY KEY (src, dst, kind, detail)`，而 `rebuildEdgesInTx` 靠 `INSERT OR IGNORE` + 该约束去重 —— 夹具缺它则去重语义在测试面不成立、边集断言与生产口径不同源。已按 `schema.mjs` 的 DDL 补上并注明依据。
- **#3 🔵 code-cites 支注释如实化**：评审指出该支的 token 源是 `comment-parsers.mjs` 的 `DOC_CITE_PATH_RE = /docs\/[A-Za-z0-9_.\-/]+\.md/g`，首段**恒为 `docs`** ⇒ 那道跨仓闸在本支只在「兄弟仓恰名为 `docs`」时命中；跨仓引用（`.sql` ∥ `.mjs`）实际全部走 `doc-path` 支。已在该支注释写明「两支同闸是判据同形，不是两面都在承接跨仓形」，免得下一个读者据此以为 code-cites 面已覆盖跨仓。
- **#4 🟡 §6 形态**：如实记 —— §6 在该节自身步骤之前已有正文（验证读数 ∥ 未验证声明两段），且本节无状态行。那些文字是**记录**不是预测：全部来自本批实跑（探针 ∥ 单测 ∥ 金标 ∥ 集成 ∥ doc_check），读数与本节末尾同。

**响应轮验证读数**：批内单测 4/4 ∥ 图谱金标 14/14 ∥ 集成 `doc-anchor-graph` 7/7 ∥ 探针 8/8（单源改造后逐形不变）∥ `node --check` 全绿。「未在本机复现对方仓」这条声明**维持不变** —— 那 19 条在对方库上的实际消音数仍只能由对方复验。

## §6 验证与收口（父代理）

**验证读数**（2026-12-14 实跑）：
- 本机探针（`_probe-ws259` 两仓工作区）**8/8**：目录形 false ∥ 代码跨仓 true ∥ 拼错/无 manifest/首段非仓名照报。
- 批内单测 **4/4 pass**（代码跨仓算数 ∥ 目录形仍报 ∥ 判别力三条 ∥ 越根闸先行）。
- 图谱金标 **14/14** ∥ 集成 `doc-anchor-graph` **7/7** ∥ `node --check edges.mjs` Syntax OK ∥ `doc_check` gate **PASS**。
- 未跑仓根全量集成（改动面收在 `edges.mjs` 单点，三条定向面已覆盖消费链）。

**未验证声明**：
- **对方仓 `D:\repos\v2-voyage` 不在本机可见面**——改后判据在其库上的实际消音数（预期 19 条代码类应消）只能由对方 `graph rebuild` 复验，本侧不代给绝对数。
- 无 TUI / 运行时渲染读数（纯静态 + 单测）。
