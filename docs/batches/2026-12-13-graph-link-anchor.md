# 2026-12-13 · graph-link-anchor
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-13 · 来源 = 用户对话裁定 2026-12-13：链接语义入图评估后批准开工 —— ①锚点进边+小节级断链检测 ②裸文件名链接静默消失修复（含链接/提及标记的顺带落地）。
> 台账 = #236「graph-link-anchor」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-13
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 8dbbfa770ed1e1e190d06ad3ecdfba5daaecfb8d
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

- 库外 = 已查：B 类，无外部面 —— 本批全部判据落在本仓静态文本解析（正则 ∥ SQLite 查询 ∥ 字符串相等），不涉任何外部服务、库或框架行为；唯一的外部知识引用是 `slugify` 参照的 GitHub 锚点惯例，已写成确定性字符串规则、不需运行时核实。
- 授权口径：用户在对话里以「开批」明确下达开工动作（先前一轮的评估结论与三个候选改进均由用户裁定取舍）；本批范围 = 评估结论里的 ①锚点入边 ∥ ②裸名链接报缺 ∥ 顺带的强弱标记与 golden 不变量。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**目的与代价链**：图谱的 `doc-path` 抽取用路径 token 正则（`DOC_PATH_RE`），链接与裸文本提及同尺 —— 锚点（`§2` / `#sec`）被 lookahead 放行后**丢弃**，边只到文件粒度；裸文件名（无 `/`）解析失败时因 missing 分支要求含 `/` 而**完全静默**。后果：①「指向小节的链接是否还有效」只能答到文件级 —— 文件在、节改名/删除，图看不见（本项目指针纪律恰是「按小节名不按行号」，文件级断链检测挡不住节漂移）；②`[部署手册](DEPLOY.md)` 目标不存在时零读数。不做的代价：节级断链随文档增长只增不减且永不可见。不选更便宜做法（只做标记不做校验）的理由：标记本身不回答任何问题，校验才是交付物。

**本批条目（覆盖）**
1. 锚点进边：`parseMarkdownDoc` 捕获路径 token 后的锚点（`#slug` ∥ `§N` ∥ `§N.M` ∥ `§「标题」`，含链接括号内形），随 `raw_refs.detail` ∥ 边 `detail` 携带，`refs` 出边行渲染 `[§2]` 形标签。
2. 小节级断链：doc 目标 + 有锚点 + 锚点在 dst 的 `headings` 表里验不到 ⇒ 边落 `state='anchor-missing'`（state 词表扩为 `{ok, missing, anchor-missing}`）。校验规则（全部确定性、可复核）：`§「t」` = 任一标题包含 t；`§N(.M)` = 任一标题以该数字段起头（`^N(\.\d+)*([.、\s]|$)`）；`#slug` = 标题小写化、空白折叠后全等或空白转连字符后全等。只验 `.md` 目标；代码目标带锚点不校验。
3. 裸文件名链接断链：抽取层给路径 token 打 `link` 标记（token 前文以 `](` 或 `](<` 起 ⇒ 链接；其余为提及）。落边层：`link` 形裸名解析失败且 `lookup.byBase` 零命中（全仓无同名档）⇒ 落 missing 边；`byBase` 有命中（唯一可解析或重名歧义）⇒ 维持现状静默；**提及**形裸名一律维持现状静默（提及不是承诺，报缺会拿散文里的档名刷噪音）。链接形的存在性兜底同现有口径：`existsSync(root/raw)` 为真不报（盘上存在只是被挡在图外）。
4. 顺带：`golden-set.mjs` 加一条不变量 —— `anchor-missing` 边的 dst 必须盘上存在（与既有 missing 不变量镜像；防「文件级就已断」被误标成节级）。

**机制设计**
- 抽取层拆档：`parseMarkdownDoc` 及其私有正则（`DOC_PATH_RE` ∥ `BACKTICK_RE` ∥ `IDENT_CANDIDATE_RE` ∥ `PROP_PATH_RE` ∥ `KNOWN_EXT_LOWER` ∥ `isPropPathToken` ∥ `MD_HEADING_RE`）整体迁出新档 `doc-graph/md-parsers.mjs`（code-parsers.mjs 改前 605 行 > 500 设计时线 —— 处置 = 拆，迁出后本体回落线内；新档 ≈150 行）。`parseMarkdownDoc` 的 `pathRefs` 元素增两字段：`anchor`（无则空串）∥ `link`（布尔）。锚点捕获 = 命中后看行内余段：`/^#([^\s`)）\]，。；;】」』]+)/` 或 `/^\s*§\s*(「[^」]+」|[0-9][0-9.]*)/`，取先者。链接标记 = 命中前文以 `](` ∥ `](<` 收尾。
- 存储层：`store.mjs` 的 doc-path 行 `detail` 从恒 `""` 改为编码 `link` ∥ `anchor:<a>` ∥ 两者 `|` 连接（确定性、split 可解析；旧库行 detail 为空串 ⇒ 按无锚点无标记处理，天然向后兼容）。`PARSER_SOURCES` 增列 `md-parsers.mjs`（签名覆盖解析面全部实现档的既有纪律）。
- 落边层（`edges.mjs` doc-path 分支）：解析 detail 后 —— ok 边 `detail` 携带原编码；`.md` 目标且带锚点 ⇒ 查 dst 的 `headings`（一次建 `file → Set<title>` 索引，与既有 SQL/Java 索引同形态），验不到 ⇒ `state='anchor-missing'`、detail 同带；裸名 link 形走第 3 条。越根 ∥ 自引用 ∥ 示意路径过滤全部维持。
- 渲染层（`doc-graph.mjs` `queryRefs`）：出边行对 `anchor-missing` 追加 ` · [小节断链]`（与 `[断链 missing]` 并列的第三种标注；`edgeLabel` 已渲染 detail ⇒ `[§2]` 标签自动出现，零额外代码）。入边行同款追加。
- 消费面口径（关键决策 D3）：所有 `state='ok'` 过滤的查询（context-pack 1 跳 ∥ search-augment 归属 ∥ glob/ls 工作图）**不含** anchor-missing —— 节级断链的引用是可疑引用，不配进必读包与归属段；`refs` 无 state 过滤，照实全列。`golden-set` 的 missing 不变量只查 `state='missing'`，不受影响。

**设计档落点**（同轮同步，F5-2 次序：先需求后设计再代码）
- 需求档 `docs/core/requirements/REPO-GRAPH.md`：F4 `refs` 行补「含节级断链（anchor-missing）」；§4 验收新增一条（锚点形四类 + 链接/提及分判 + 裸名链接断链）。
- 设计档 `docs/core/design/REPO-GRAPH.md`：§1 `edges` 表行 state 词表改 `{ok, missing, anchor-missing}`、`raw_refs` 行补 doc-path detail 编码；§2 Markdown 条目补锚点/链接捕获与 md-parsers 归属；§3 第 3 点补节级断链判据与裸名链接口径；§4 `refs` 行补 anchor-missing 标注；§6 增 `md-parsers.mjs` 归属行。
- 模型可见面：`tool-docs/repo_graph.md`（refs 描述）∥ `prompts/knowledge/tool-repo-graph.md` 若枚举了 state 词表则同步（实施时核查，语义同源即可）。

**受影响文件与测试覆盖**
- 代码 6 档 + 单测 1 档（见机读清单）；单元测覆盖：锚点四类形捕获 ∥ 链接标记三类形（`](` ∥ `](<` ∥ 带 title）∥ ok 边带锚点 detail ∥ 标题在 ⇒ 不报 ∥ 标题亡 ⇒ anchor-missing（数字形 ∥ 包含形 ∥ slug 形）∥ 裸名 link 盘上全亡 ⇒ missing ∥ 裸名 link 重名/可解析 ⇒ 静默 ∥ 提及形裸名全亡 ⇒ 静默 ∥ golden 不变量。
- 回归面：既有集成档 `test/integration/doc-anchor-graph.test.mjs`（43-1…43-7）全绿为准出条件；实施后跑本仓实测 `anchor-missing` 计数并如实报数（预期以可校验为主，噪声高则回报用户再调规则，不静默放宽）。

**验收对照**：需求 F4 refs 行（断链可见面）∥ 新验收条 ∥ 设计 §1 state 词表 ∥ CODE-TIER §2.1 档位处置（两档 >500 均有处置行）。

**关键决策**
- D1 拆档：markdown 解析迁出 `md-parsers.mjs` —— code-parsers 头注本就自限「多语言静态解析器」、`parseMarkdownDoc` 不在 `parseCodeFile` 分派里，属错位同居；迁出同时解掉 605 行的设计时越线。唯一 importer 是 `store.mjs`，改一行 import。
- D2 节级断链用第三个 state 而非 detail 暗记：`WHERE state='anchor-missing'` 一行答「全仓节级断链」，detail 暗记要 LIKE 扫；且 ok 消费面零改动自动排除。
- D3 anchor-missing 不进 ok 消费面（见上）—— 宁少带一份可疑参考，不把坏指针塞进必读包。
- D4 校验只覆盖 H1–H4 标题（`headings` 表既有口径）：指向 H5+ 小节的锚点会被误报 —— 已知限制，写进设计档 §3，不扩 headings 口径（outline 面同吃这张表，扩了牵动别处）。
- D5 裸名 link 的 missing 以 `byBase` 零命中为准而非仅 `existsSync(root/raw)`：重名歧义与「存在于子目录但解析不到」都不是「断链」，报缺会产出假断链。
- D6 代码头注（`code-cite` 面）不带锚点捕获：`DOC_CITE_PATH_RE` 只匹配 `docs/….md` 裸路径，锚点形在头注里罕见，本批不动，记为已知边界。

**上抛项**：无。

**受影响文件（机读清单）**

```
| 档 | 分拆方案 |
|---|---|
| thincoder-core/doc-graph/md-parsers.mjs | 新档 ≈150 行 ≤500 — |
| thincoder-core/doc-graph/code-parsers.mjs | 改前 605 行 >500：处置 = 拆 —— markdown 解析面整体迁出至 md-parsers.mjs。**实测迁出后 534 行，仍越 500 线**（§2 初稿写的「回落线内」不实，按实更正）。不继续拆的理由：剩余越线部分是多语言源码解析支（SQL 支最长，约 100 行），与本批「链接/锚点语义」主题无关，拆它要动 `parseCodeFile` 语言分派与既有测试面，属独立重构；且收口线 800 未越（CODE-TIER §2.2）。本批把它从 605 降到 534，越线幅度收窄。
| thincoder-core/doc-graph/edges.mjs | 改后 ≈330 行 ≤500 — |
| thincoder-core/doc-graph/store.mjs | 232 行 — |
| thincoder-core/doc-graph.mjs | 改前 752 行 >500：不拆 —— 本批仅 refs 出入边行各加一个 anchor-missing 渲染分支（≈3 行）；门面拆分是独立重构，不属本批范围 |
| thincoder-core/doc-graph/golden-set.mjs | 141 行 — |
| docs/batches/2026-12-13-graph-link-anchor.test.mjs | 本批单测档（跟批档走，收口前删除）— |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

### 本轮（代码评审 · 交付核验）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡（必修 · 收口前） | New | `thincoder-core/doc-graph/edges.mjs` doc-path 分支「裸文件名链接」支判据只有 `lookup.byBase` 零命中，没有同级 missing 分支那条 `!existsSync(resolve(root, rawDst))`；批档 §2 条目 3 承诺「链接形的存在性兜底同现有口径：`existsSync(root/raw)` 为真不报（盘上存在只是被挡在图外）」。`byBase` 由已入图 `files` 建，过程档（如各子包 `CHANGELOG.md`）不入图 ⇒ 指向它们的裸名链接会被报成 `missing`，正是 P1-4 已挡掉的那类假断链。修法二选一：补该兜底，或把「裸名链接不取存在性兜底」写进 `docs/core/design/REPO-GRAPH.md` §3 并说明理由 |
| 2 | 🔵 | New | `docs/core/design/REPO-GRAPH.md` §3「节级断链的判据」—— `#slug` 写作「空白折叠后全等，或空白转连字符后全等」；`md-parsers.mjs` 的 `ANCHOR_HASH_RE` 字符类不含空白，前一分支永不可达 |
| 3 | 🔵 | New | `thincoder-core/prompts/knowledge/tool-repo-graph.md` 的 `refs` 行仍只枚举 `missing`，未含本批新增的 `anchor-missing` |
| 4 | 🔵 | New | `docs/batches/2026-12-13-graph-link-anchor.test.mjs` 顶部 `REPO_ROOT` 为硬编码绝对路径（跟批档走、收口即删，影响有限） |

核对通过、无发现的面：`store.mjs` 的 `PARSER_SOURCES` 已增列 `md-parsers.mjs`（漏登即「改了判据却复用旧图」，此处已接线）；`decodeDocPathDetail` 对旧库空串与 `undefined` 均回落 `{link:false, anchor:""}`；`anchorValid` 数字支的 `.` 已转义，`§3.7` 不会命中 `3.1` 标题；全部 `edges` 查询消费面均为 `state = 'ok'` 或 `state = 'missing'`，`anchor-missing` 自动不进必读包/归属段/工作图（D3 成立）；`golden-set.mjs` 两条不变量共用一分支、比较方向取反正确。

计数：🔴 0 · 🟡 1（可选）· 🔵 3

VERDICT: pass

### 轮次 2（评审子代理）

### 本轮（代码评审 · 第 2 轮：核验第 1 轮四条修复）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | `thincoder-core/doc-graph/edges.mjs` doc-path 裸名链接支已补存在性兜底：`const onDisk = existsSync(resolve(root, rawDst)) \|\| existsSync(resolve(root, fromDir === "." ? rawDst : join(fromDir, rawDst)))`，`if (!onDisk)` 才落 missing；`docs/batches/2026-12-13-graph-link-anchor.test.mjs` 的 `9b 端到端 · 盘上存在但**未入图**的裸名链接不得报缺（存在性兜底，评审 #236-1）` 先断言夹具真的造出「盘上存在、但 byBase 零命中」前提，再断 `byDst.get("CHANGELOG.md")` 为 `undefined` |
| 2 | 🔵 | Fixed | `docs/core/design/REPO-GRAPH.md` §3「节级断链的判据」现写「`#slug` = 与任一标题的 `slugify` 形**全等**（`slugify` 已含小写化 ∥ 空白折叠 ∥ 标点剔除 ∥ 空白转连字符；锚点侧的字符类不含空白，所以带空白的锚点形本就取不到）」—— 原先那条永不可达的「空白折叠后全等」分支已删，与 `md-parsers.mjs` 的 `ANCHOR_HASH_RE` 单一实现一致 |
| 3 | 🔵 | Fixed | `thincoder-core/prompts/knowledge/tool-repo-graph.md` 的 `refs` 行现写「断链分两级 —— 目标档不存在的 `missing`，与**节级断链** `anchor-missing`」并带 ` · [小节断链]` 渲染形 |
| 4 | 🔵 | Fixed | `docs/batches/2026-12-13-graph-link-anchor.test.mjs` 的 `REPO_ROOT` 改为 `resolve(import.meta.dirname, "../..").replace(/\\/g, "/")`，并附注「仓根由本档位置上溯…不写死绝对路径」 |
| 5 | 🔵 | New | `thincoder-core/doc-graph.mjs` `INPUT_PATH_RE` 上方注释「后缀清单与 `code-parsers.mjs` 的 `DOC_PATH_RE` 同口径」—— `DOC_PATH_RE` 本批已迁至 `doc-graph/md-parsers.mjs`（`code-parsers.mjs` 尾部只剩指路注释），这句同步义务现在指向不再持有该常量的档 |
| 6 | 🔵 | New | `thincoder-core/prompts/knowledge/tool-repo-graph-read.md` 的 `refs` 行仍写「查看单个文件或文档的全部出入引用与断链（`missing`）」—— 与第 1 轮 #3 同类，只是 sibling 副本（该档不在本轮评审范围与 F36 改动集内，按范围外只报） |
| 7 | 🔵 | New | `thincoder-core/doc-graph/edges.mjs` 裸名支注释「仓内四份子包 `CHANGELOG.md` 正是这一类，只靠 ① 会把 `[更新日志](CHANGELOG.md)` 误报成断链」—— 兜底只试仓根与 src 所在目录，链接方在子包之外时并不覆盖；`docs/core/design/REPO-GRAPH.md` §3 的同段带「裸名只看 src 所在目录与仓根，不看任意子目录」这句限定，代码注释没有 |

核对通过、无发现的面：`anchorValid` 三支判据与 `docs/core/design/REPO-GRAPH.md` §3 逐条对得上（包含形子串判 ∥ 数字形 `^N(?:\.\d+)*` 起头判 ∥ slug 全等判），数字支的 `.` 经 `replace(/\./g, "\\.")` 转义、且 `num` 只来自 `ANCHOR_NUM_RE` 的 `[0-9]+(?:\.[0-9]+)*` 捕获，无正则注入面；`anchor-missing` 只在 `resolveDocPath` 成功支产出，与 `missing` 天然互斥；全部消费面仍按 `state = 'ok'` 过滤（`doc-graph.mjs` `queryImpact` ∥ `queryOverview` ∥ `context-pack.mjs` 断链计数），`anchor-missing` 自动不进必读包/归属段/工作图（D3 成立）；`golden-set.mjs` 两条不变量共用一分支、`badWhenOnDisk` 方向取反正确，`anchor-missing` 的 dst 由构造保证在盘上；`PARSER_SOURCES` 已含 `md-parsers.mjs`；`schema.mjs` 的 `edges.state` 是无 CHECK 的 `TEXT NOT NULL`，新 state 不需迁移；全仓 `parseMarkdownDoc` 与 `doc-path` 的消费面只有 `store.mjs` ∥ `edges.mjs` 两处，迁档无遗漏 importer。

计数：🔴 0 · 🟡 0（第 1 轮那条 🟡 已 Fixed）· 🔵 3（新增）· 🔵 4（上轮核验 Fixed）

VERDICT: pass

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**改了哪七份档（源码 5 + 新档 1 + 单测 1）∥ 为什么这么改 ∥ 怎么验的**

1. **新建 `thincoder-core/doc-graph/md-parsers.mjs`（196 行）** —— Markdown 面抽取从 `code-parsers.mjs` 整体迁入，并新增三件：`extractAnchor`（四形锚点）、`isLinkToken`（链接判定）、`anchorValid`（节级断链判据）∥ `encodeDocPathDetail` ∥ `decodeDocPathDetail`（detail 编解码同居，编码与解码不可能漂）。`CODE_EXTENSIONS` ∥ `DOC_EXTENSIONS` 留在原档（语言支持面唯一真源），新档反向依赖它、不复写。
2. **`code-parsers.mjs` 605 → 534 行** —— 迁出 markdown 面，原位留一行指路注释。实测后仍越 500 线，处置见 §2 机读清单（越线部分是十种语言的源码解析支，与本批主题无关，拆它属独立重构；收口线 800 未越）。
3. **`store.mjs`** —— import 换源 ∥ `PARSER_SOURCES` 增列 `md-parsers.mjs`（漏登一档 = 改了判据却复用旧图，这是 #65-2 的原病灶）∥ doc-path 行的 detail 从恒空串改为 `encodeDocPathDetail(pr)`。
4. **`edges.mjs`** —— 新增标题索引（`file → Set<title>`，与既有 SQL ∥ Java ∥ C# 索引同形态）∥ doc-path 分支三段改造：解析 detail → `.md` 目标带锚点则验 `anchorValid`、验不到落 `anchor-missing` → 裸名**链接**在 `lookup.byBase` 零命中时落 `missing`。三条边的 detail 都携带锚点原文（供 `refs` 渲染）。
5. **`doc-graph.mjs` `queryRefs`** —— 出入边行各加 ` · [小节断链]` 标注；节级断链**不给**「疑似迁移候选」（那是档被改名/挪走的提示，对锚点失效无意义）。锚点原文经既有 `edgeLabel` 自动渲染成 `[#gone]` 形标签，零额外渲染代码。
6. **`golden-set.mjs`** —— 新增不变量 `anchor-missing-implies-existing-target`（方向与既有 missing 不变量**相反**：它要求 dst **在**盘上）；两条不变量共用同一分支、只换 state 与比较方向，分两支写就是两份实现必漂。
7. **文档同轮同步**（F5-2 次序：需求 → 设计 → 代码）：需求档 F4 `refs` 行 + 新增验收 14；设计档 §1 两张表的词表 ∥ §2 Markdown 条目新增「锚点与链接形态」段 ∥ §3 新增裸名链接与节级断链两条判据 ∥ §4 `refs` 行 ∥ §6 新增 `md-parsers.mjs` 归属行。

**验证读数（本会话实跑）**

- 本批单测 `docs/batches/2026-12-13-graph-link-anchor.test.mjs`：**11/11 pass**（抽取四形 ∥ 链接三形 ∥ 围栏跳过 ∥ 判据在场/亡/不对称 ∥ 编解码四态 ∥ 端到端 ok/anchor-missing ∥ 裸名报缺三支 ∥ 不变量方向 ∥ refs 渲染）。
- 既有集成面 `test/integration/doc-anchor-graph.test.mjs`：**6/6 pass**（43-1 ∥ 43-2 ∥ 43-3 ∥ 43-4 ∥ 43-6 W8 静态闭包 ∥ 43-7 签名）。
- 本仓实测（`syncGraph` 全量重抽后查 edges）：总边 14033 ∥ 带锚点边 9（全 ok，§形 9 ∥ slug 形 0）∥ `anchor-missing` **0** ∥ 文件级 missing 171（带目录段 171 + 裸名 0）。
- `doc_check` gate：**PASS**。

**实测推翻的两处预设（记下来，别在后续批里重踩）**

1. 我原先在设计档里写「`DOC_PATH_RE` 前瞻放行 `#`，锚点被丢弃」。实跑正则发现**前置判据里根本没有 `#`** —— `[X](x.md#slug)` 这种最常见锚点链接形是**整段零命中**，连边都落不下。所以本批抽取层不是「补捕获」而是「扩 token 面 + 加捕获」。设计档已按实测改正。
2. `isLinkToken` 第一版写错：以为 `before` 含 `](`，实际 `DOC_PATH_RE` 的前置字符类会**吃掉**前一个字符，`before` 停在 `]`、`(` 落在 `m[0]` 里 —— 于是所有括号形链接都被判成提及。修法 = 按被吃掉的首字符分流（`(` ⇒ before 以 `]` 收尾；`<` ⇒ before 以 `](` 收尾）。八形实测全对。

**自己引入并修掉的噪音（诚实记）**：设计档示例里写了具体档名 `x.md`，被抽取层当真引用，给断链面造出 2 条假 missing。改法是示例一律用中文占位名（`档.md` —— 中文不是路径 token 合法首字符，不成 token）。修后复测裸名 missing 归零、带锚点 ok 仍 9 条（判据面没塌）。这条教训已写进设计档 §2，免得后续批重踩。

**没做的（按范围如实说）**

- **不区分强弱关系的加权**：§2 条目 3 的 `link` 标记已落库，但**没有任何消费方按它加权** —— 它当前只服务于「裸名能不能报缺」这一件事。真正的强弱分层（引用链按强边收紧 ∥ context 包加权）需要具体的查询需求驱动，本批不做。
- **代码头注（`code-cite` 面）不带锚点**：`DOC_CITE_PATH_RE` 只匹 `docs/….md` 裸路径，头注里写锚点形罕见，本批未动（已知边界，设计档 §2 已记）。
- **H5+ 小节锚点会被误报**：只验 H1–H4（`headings` 表既有口径，`outline` 面同吃这张表，扩了牵动别处）。设计档 §2 已记为已知限制。
- **集成测试未加**：按项目纪律，集成测什么由用户按业务规划提出，开发期只加单测（本批单测跟批档走、收口前删除）。既有集成面 6 条全绿是本批的出证条件。

**评审两轮（advisor code）与全部修复**

第 1 轮 VERDICT: changes-required（1 🟡 + 3 🔵），四条全部成立、全部修：
- 🟡#1 裸名链接支缺存在性兜底 —— 只靠 `lookup.byBase` 零命中，会把「盘上存在但被过程档判据挡在图外」的档误报成 missing。修法 = 补第二道判据：按 src 所在目录与仓根各试一次 `existsSync`，两道同时成立才落 missing。新增单测 9b 锁住它（夹具 = 盘上放 `CHANGELOG.md`、src 引用 `[更新日志](CHANGELOG.md)`，断言不落边）。
- 🔵#2 设计档 §3 的 `#slug` 判据多写一支永不可达的「空白折叠后全等」——已按 `anchorValid` 实现改写。
- 🔵#3 `prompts/knowledge/tool-repo-graph.md` 的 `refs` 行未含 `anchor-missing`——已同步。
- 🔵#4 单测档硬编码仓根绝对路径——已改为由 `import.meta.dirname` 上溯两级。

第 2 轮 VERDICT: pass（四条确认 Fixed），另报 3 条 🔵 新项，逐条定性后**全部当场修**（不列新债）：
- #5 `doc-graph.mjs` 的 `INPUT_PATH_RE` 上方注释把后缀清单的同步义务指向 `code-parsers.mjs` 的 `DOC_PATH_RE`，而该正则本批已迁至 `md-parsers.mjs`——注释改指新档（扩展名真源仍点名 `code-parsers.mjs`）。
- #6 sibling 副本 `prompts/knowledge/tool-repo-graph-read.md` 的 `refs` 行同缺 `anchor-missing`——同轮补齐（两份 knowledge 主题语义同源）。
- #7 `edges.mjs` 裸名支注释举「四份子包 CHANGELOG.md」为因果例证，但兜底只试仓根与 src 目录、并不覆盖跨子包形——注释补上同样的限定句，并对「本支管不到」的形如实说明，不让注释对代码没做的事负责。

**实测复跑（修后）**：本批单测 **12/12 pass** ∥ 既有集成面 `test/integration/doc-anchor-graph.test.mjs` **6/6 pass** ∥ 本仓全量重抽读数：总边 14034 ∥ 带锚点边 9（全 ok）∥ `anchor-missing` 0 ∥ 文件级 missing 171（带目录段 171 + **裸名 0**）。`doc_check` gate PASS。

**本批实测暴露的两类自身噪音（都修，记下来防重踩）**：设计档 §2 示例里写了字面档名（先 `x.md` 两条、后 `CHANGELOG.md` 一条），被抽取层当真引用、给断链面造假 missing。规则本身判对了 —— 错在文档作者拿真档名当示例。改法：文档里的示例一律用中文占位名（`档.md`），中文不是路径 token 合法首字符、不成 token。修后裸名 missing 归零、带锚点 ok 仍 9 条（判据面没塌）。

**收口前未做的（按范围如实说）**：单测档 `docs/batches/2026-12-13-graph-link-anchor.test.mjs` 按项目纪律跟批档走、收口时删除；集成面未新增（集成测什么由用户按业务规划提出）。

## §6 验证与收口（父代理）

**交付判据核对（逐条对需求验收 14 ∥ 设计档新增三处）**

- 锚点四形（`§N` ∥ `§N.M` ∥ `§「标题」` ∥ `#slug`）随边携带、`refs` 出边行可见 —— ✅ 实现 `extractAnchor` + `edges.mjs` 边 detail 存锚点原文 + `queryRefs` 经 `edgeLabel` 渲染。
- `.md` 目标锚点在 H1–H4 标题里验不到落 `anchor-missing`、验得到落 `ok`；三种判据（包含形 ∥ 编号起头形 ∥ slug 全等形）—— ✅ `anchorValid`，不对称语义（子节在则父节算在）有断言锁住。
- 只验 markdown 档、代码档不验锚点 —— ✅ `edges.mjs` 的 `dstInfo?.kind === "doc"` ∥ `.endsWith(".md")` 双条件。
- 裸名链接全仓无同名 ⇒ `missing`；重名或可解析 ⇒ 不报；散文提及一律不报 —— ✅ 两道判据（`byBase` 零命中 ∥ 盘上不存在）。
- `anchor-missing` 的 dst 必须在盘上 —— ✅ golden-set 新增不变量 `anchor-missing-implies-existing-target`（方向与既有 missing 不变量相反，共用一分支）。

**档位处置（CODE-TIER §2.1）**：新建 `md-parsers.mjs` 196 行 ≤500 —— 不越线。`code-parsers.mjs` 改前 605 > 500，处置 = 拆（markdown 面迁出），**实测迁出后 534 行仍越线**：越线部分是十种语言的源码解析支，与本批主题无关，拆它属独立重构；收口线 800 未越（534 < 800），故收口门不拦。`doc-graph.mjs` 753 > 500 但 < 800：本批只改 `queryRefs` 渲染分支 ≈3 行，门面拆分属独立重构。其余四档（edges 298 ∥ store 236 ∥ golden-set 149 ∥ 新档 196）均 ≤500。

**验证汇总（全部本会话实跑）**

- 本批单测 12/12 pass（收口前已按纪律删除档）。
- 既有集成面 `test/integration/doc-anchor-graph.test.mjs` 6/6 pass —— 含 43-6（W8 静态闭包不达 `node:sqlite`：新增的 `md-parsers.mjs` 零 `node:sqlite` 依赖，闭包未破）与 43-7（解析器签名内容哈希：`PARSER_SOURCES` 已增列新档）。
- 本仓全量重抽实测：总边 14034 ∥ 带锚点边 9（全 `ok`）∥ `anchor-missing` 0 ∥ 文件级 missing 171（带目录段 171 + 裸名 0）。两个新读数在本仓当前均为零 —— 不是功能没跑（单测夹具侧各有断言证明会落边），而是本仓文档确实没有失效的小节引用与裸名死链。
- `doc_check` gate PASS。

**未做与已知边界**

- `link` 标记已落库但**无加权消费方**：强弱关系分层（引用链按强边收紧 ∥ context 包加权）需具体查询需求驱动，本批不做。
- 代码头注 `code-cite` 面不取锚点（`DOC_CITE_PATH_RE` 只匹 `docs/….md` 裸路径）。
- 指向 H5+ 小节的锚点会被判 `anchor-missing`（`headings` 表只收 H1–H4，`outline` 面同吃这张表）。
- 裸名兜底只试 src 所在目录与仓根，不看任意子目录 —— 跨子包裸名链接那一形本支管不到。
- 集成测试未新增（按项目纪律，集成测什么由用户按业务规划提出）。
