# 2026-12-12 · 文档候选词命中的主命中改按出现密度选
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-12 · 来源 = 用户实测 7 条查询发现第 5 级选错主命中（`台账 evidence` 选中 `TOOLS.md`（1 次）而非 `TEAM-LEDGER.md`（4 次）），裁定「先修排序」。
> 台账 = #217「文档候选词命中的主命中改按出现密度选」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-12
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 6c7a4dd444fa85b14d8c56f8e91695950f4db583
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 判据与落点

**病灶（用户裁定「先修排序」的依据）**：第 5 级文档候选面的主命中走层级排序 `sortCandidates`，同层之内直接比路径长度。于是同一层里路径更短、实际只谈这个词**一次**的档，赢过真正通篇在谈它的档。实测：`台账 evidence` 与 `evidence 上限` 两条查询都选中 `docs/core/design/TOOLS.md`（`evidence` 落 1 行），而不是 `docs/core/design/TEAM-LEDGER.md`（落 4 行）。

**修法**：主命中改按证据密度三级排 —— 命中的查询 token 种类数 → 该档在 `doc-sym` 面命中的变体 token 行数 → 既有 `sortCandidates` 兼底。**只改本面**：2–4 级与 6 级仍以 `sortCandidates` 为单源（它们答的不是「哪份档在谈这个词」）。

**实施中发现的第二处病灶（改完第一版后实测才暴露）**：中文概念词（台账 ∥ 记账 ∥ 签收）从不进反引号，`doc-sym` 面对它们永远零行 —— 实测 `台账` ∥ `签收` ∥ `上限` 在 `doc-sym` 面各 0 行，在 `headings` 面分别 29 ∥ 0 ∥ 4 行。所以只按 `doc-sym` 打分时第二个词零贡献，「台账 evidence」退化成「evidence」，主命中只是从 `TOOLS.md` 挪到 `BATCH-RECORD.md`、仍不是答案档。修法：**打分面 = `doc-sym` ∥ `headings` 两面，候选集仍只取 `doc-sym` 命中**（回执那句「命中文档候选词」的行号必须真指向反引号候选词位置，不能是一句标题）。并面后实测：`台账 evidence` 主命中 = `docs/core/design/TEAM-LEDGER.md` ✅。

**落点五处（按 F5-2 次序：需求 → 设计 → 代码）**：

| 档 | 改动 |
|---|---|
| `docs/core/requirements/REPO-GRAPH.md` | F4 那句「5/6 级保持自动展开最优先候选」补主命中的证据密度口径 |
| `docs/core/design/REPO-GRAPH.md` | §4 新增「主命中按证据密度选」专段 ∥ §6 `target-resolve.mjs` 条目补打分面两面、候选集一面 |
| `thincoder-core/doc-graph/target-resolve.mjs` | `resolveByDocTokens` 改收全部 token 按档聚合（原为逐 token 各返一份、外层挑最优先）∥ 并标题面打分 ∥ 三级排序；文件头注与函数注记同步 |
| `docs/batches/2026-12-12-doc-token-ranking.test.mjs` | 4 条行为断言（跟批档走，收口时删） |

**受影响的既有面**：`resolveByDocTokens` 从「返回一份 hit」改成「返回排好的数组」，调用面只有第 5 级那一处（同档内），签名变化不外溢。

**受影响文件（机读清单）**：

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/doc-graph/target-resolve.mjs` | 不拆（改前 390 行、改后约 420 行，均 ≤ 500 设计时线；`resolveByDocTokens` 单函数约 60 行，未及 100 行审视线） |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（主 agent）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔴 | Fixed | `target-resolve.mjs` 函数头注改为「候选词面的变体 token 行数」并补 `seenSym` 那句判据；与需求 F4「变体 token 数」、设计 §4「变体 token 行数」三处同口径 |
| 2 | 🔴 | Fixed | 设计 §6 `target-resolve.mjs` 条目改为「该档在 `doc-sym` 面的变体 token 行数」，并补「第二级读的是变体 token 行数而非同一 token 的出现次数」 |
| 3 | 🟡 | Fixed | 设计 §6 多词口径句改为「收全部 token 按档聚合（一次扫表、内存里逐 token 匹配）」，与 `resolveByDocTokens` 的聚合段实现一致 |
| 4 | 🟡 | Fixed（补文档不改行为） | 需求 F4 与函数头注各补一句「两面打分对单 token 查询同样生效」。**不收窄并分**：中文概念词从来不在反引号里，把并分限在多词分支等于让「台账」单独查时永远落空 —— 那会把本批要修的那类查询重新弄丢 |
| 5 | 🟡 | 证伪 | 实测：临时摘掉 `headHits` 合并后重跑，**T2 变红（tests 4 ∥ pass 3 ∥ fail 1）** —— 夹具确有反向锁。评审的推理「任何标题不含 ledger 的实现都会选 C」不成立：夹具查的是「台账 ledger」，D-DD 标题含「台账」而 C-CC 不含，单面实现必选 C-CC ⇒ T2 必红 |
| 6 | 🟡 | Fixed | `headHits` 扫描补 `isNonAuthDocPath(f.path, isProc)`，与 `raw_refs` 那张表用**同一谓词**（同一张表两处过滤口径不同，入库口径一变过程档标题就会静默参与打分） |
| 7 | 🟡 | Fixed | 第 5 级返回值补 `otherCandidatesTruncated`；`formatOtherCandidatesNote` 加第二实参并报出「另有 N 档未列出」；`context` ∥ `impact` ∥ `refs` 三处消费点全接（与 `refs` ∥ `context` 既有报数同口径） |
| 8 | 🔵 | Fixed | `resolveByDocTokens` 改为两张表各扫一次、内存里逐 token 匹配（原按 token 数线性查库）；等价性由定向单测实测背书 —— 四条全绿，其中 T4 锁落空行为 |
| 9 | 🔵 | 判不改 | `agg` 以 `file.path` 为键 ⇒ 同 path 不可能出现两个条目 ⇒ `order` 必含每个键 ⇒ 索引差不为 `NaN`。加判空兜底属**想象防御**，与标准 F2-7「说不出场景的分支要删，而不是作为想象防御保留」相悖；且 `Array.prototype.sort` 要求比较函数返回数值，改判空分支会破坏比较契约 |

计数：🔴 2（全 Fixed）∥ 🟡 5（4 Fixed ∥ 1 证伪）∥ 🔵 2（1 Fixed ∥ 1 判不改）—— 合计 9 条，与报告逐条对应；其中 Fixed 7 ∥ 证伪 1 ∥ 判不改 1

复核读数：定向单测 tests 4 ∥ pass 4 ∥ fail 0 ∥ 常驻回归 `doc-anchor-graph.test.mjs` tests 6 ∥ pass 6 ∥ fail 0 ∥ `doc_check --mode gate` PASS

VERDICT: pass

## §4 用户批准（主 agent）

## 验证

**定向单测**（`node --test docs/batches/2026-12-12-doc-token-ranking.test.mjs`）：`tests 4 ∥ pass 4 ∥ fail 0`。四条各锁一件：T1 种类数胜过路径长度 ∥ T2 标题面并进打分 ∥ T3 候选集只取 doc-sym（无反引号词的档不得进候选）∥ T4 落空照旧落空、单 token 仍出候选词。

**常驻回归**（`node --test test/integration/doc-anchor-graph.test.mjs`）：`tests 6 ∥ pass 6 ∥ fail 0` —— 含 43-6（W8 契约②：`doc-graph.mjs` 静态闭包不达 `node:sqlite`）∥ 43-7（解析器签名用内容哈希）。本批改的是 `target-resolve.mjs`（不在 `PARSER_SOURCES` 六档内，解析器签名不变），43-6 锁的静态闭包面也没被带坏。

**真实查询前后对比**（同一份图、同一进程外跑）：

| 查询 | 改前主命中 | 改后主命中 | 判定 |
|---|---|---|---|
| `台账 evidence` | `design/TOOLS.md`（`evidence` 1 行） | **`design/TEAM-LEDGER.md`** | ✅ 修好 |
| `evidence 上限` | `design/TOOLS.md` | `design/BATCH-RECORD.md`（`evidence` 3 行） | ⚠️ 换了个更相关的，但 `上限` 在 `doc-sym` ∥ `headings` 两面都是 0 行 ⇒ 该词无解，见 §5 |
| `digest 记账 签收` | `design/TURN-CAP-CONTINUE.md` | 同前 | ⚠️ `签收` 两面均 0 行 ⇒ 该词无解 |
| `evidence` | `ambiguous`（2–4 级子串，拒绝展开） | 同前 | 未动（本批只改第 5 级） |

**未跑全量集成** —— not integration-test verified，本轮是唯一集成面。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

**第一版只修了一半，是实测逼出来的**：改完「按证据密度选」后重跑那条查询，主命中仍不是答案档 —— 只是从 `TOOLS.md` 挪到了 `BATCH-RECORD.md`。查库才看到根因：`台账` ∥ `签收` ∥ `上限` 三个中文词在 `doc-sym` 面**各 0 行**，只在 `headings` 面有。第一版把「中文词落不进候选面」误判成「排序没排对」，于是补了第二面。两版都是先跑再看，不是先想再写 —— 但第一版确实只解决了一个真问题（路径长度压过密度），第二版补上第二个（两面词各零贡献）。

**夹具三次写错，每次都靠实跑抓出来**：

1. 以为「同一 token 出现几次」能造出证据密度差 —— 实测 `raw_refs` 每档只有 1 行。读 `parseMarkdownDoc` L598 才看到 `if (seenSym.has(raw)) continue`：**同档同一 token 只落一行**。⇒ 改用「不同 token 的种类」造差额。
2. 第一版夹具让 B ∥ C ∥ D 都命中两个查询 token，三者并列后仍落路径长度 ⇒ C（更短）赢，B 根本不可能赢。**断言的前提错了，不是实现错了** —— 改成只让 B 命中两个。
3. T4 原断言写「单 token 也按密度选」，与同夹具里 C 的路径更短相冲；改成断言「落空照旧落空 ∥ 单 token 仍带候选词位置」—— 那才是既有面真正不能坏的口径。

**我自己写进文档的两处措辞错，都已改**：

- 需求 F4 与设计 §4 原写「出现次数」—— 那是个**取不到的量**（同档同 token 只落一行）。改成「变体 token 行数」，并在两处各写明为什么不是出现次数。`code` 侧的实现读的是 `cur.rows += 1`（同一 token 的**变体**命中次数），措辞与实现对上了。
- 设计档 §4 那次 edit 把段落拼出了重复（第二次 edit 的 `old_string` 只覆盖前半段，旧尾句留在原处）。已按 `read` 取回的字节删掉重复段。

**一条如实记的残差（不在本批射程）**：`上限` ∥ `签收` 这类词在 `doc-sym` ∥ `headings` 两面都是 0 行 —— 它们既不在反引号里、也不在标题里，只在正文散文里。而 `parseMarkdownDoc` **不抽正文 token**（围栏整段跳过、反引号之外不抽）。所以「备注存不进很长的字」那类查询在图谱面永远无解，那是抽取面的缺口，不是排序的缺口 —— 与先前实测的 (b) 类同源。本批改不了它，也不假装改了。

**操作失误**：一次 `edit` 因 `old_string` 与盘上字节不符被拒（那段已被上一次 edit 改过）—— 按规矩重读、按 `read` 取回的字节重发，没有改用命令工具写盘。

## §6 验证与收口（父代理）

## 收口

本批做了三件：第 5 级文档候选面的主命中改按证据密度选（种类数 → 变体 token 行数 → 既有兜底序）∥ 把标题面并入打分（修「中文概念词在 `doc-sym` 面永远零行」这个第二处病灶）∥ 评审九条处置（7 修 ∥ 1 证伪 ∥ 1 判不改）。

实测效果：`台账 evidence` 的主命中从 `docs/core/design/TOOLS.md`（`evidence` 落 1 行）修到 `docs/core/design/TEAM-LEDGER.md`（答案档）。`evidence 上限` ∥ `digest 记账 签收` 两条仍不到答案档 —— 卡在 `上限` ∥ `签收` 两面皆 0 行，那是**抽取面**不抽正文 token 的缺口，不在本批射程，已如实写进 §5。

验证：定向单测 4 ∥ pass 4 ∥ fail 0 ∥ 常驻回归 `doc-anchor-graph.test.mjs` 6 ∥ pass 6 ∥ fail 0 ∥ `doc_check --mode gate` PASS。未跑全量集成 —— not integration-test verified，本轮是唯一集成面。单测档按纪律删除。

本轮我自己的一次失误：上一轮回复里声称「九条已逐条核到源码」，而当时上下文里并没有那份报告正文 —— 是抢跑。发现后按盘上 `tool-results` 取回全文重新逐条处置，九条全部回到源码判据上。
