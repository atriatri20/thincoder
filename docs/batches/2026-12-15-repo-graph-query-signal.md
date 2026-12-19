# 2026-12-15 · repo_graph 查询信号面改进
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 隔壁会话（D:\repos · 20 项目工作区）实测反馈 P1–P8 九条，经本侧两个只读分叉逐条核证。
> 台账 = #260「repo_graph 查询信号面改进」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 3a09eee769ece808e371a322c4a3d77bc3e29412
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 方案（五条做 ∥ 三条不做）

做：P1 路径形未命中闸 ∥ P2 零命中文案给出路 ∥ P3 语义候选带 origin ∥ P5 outline 标题判据声明 ∥ P6 glob 少命中提示。
不做：P4（需求 F4 成文「父工作区 overview 只列子仓清单」∥「绝不跨仓建一张图」，聚合表的跨项目边列与架构冲突）∥ P7（与 A-⑥ 同族，上轮已裁「等两个以上仓的数据」）∥ P8（`resolvesInSiblingProjects` 已实现，对方自测到 19 条消音）。

### P1 路径形未命中闸（target-resolve.mjs ∥ doc-graph.mjs）

第 1–4 级（精确∥后缀∥子串∥符号）全落空后、落第 5/6 级模糊面前：query 末段带已知代码/文档扩展名 ⇒ 返回 `{kind:"path-miss", query, candidates}`，candidates = 图内同名（basename 后缀命中、非过程档）至多 8 条，只作定位不自动展开。

resolver 是纯 DB 函数（知「图里无」不知「盘上无」），调用方分流：盘上有 ⇒「图可能过期，跑 graph rebuild」∥ 盘上无 ⇒「路径未命中 + 同名候选」。caller 带 `pathMiss:true` 旗，工具面不为它附语义候选段（路径写错时语义候选是噪音）。impact∥refs 落既有通用零命中文案（真实、不改），context 独享分流（对方投诉面）。

### P2/P3/P5/P6

- P2：`queryContextPack` 零命中文案补「文件 ∥ 导出符号 ∥ 章节标题三面已查；本动作不查文档正文——正文检索用 doc_search」。
- P3：`semanticCandidates` 打印行补 `[origin]` 前缀（docSearch 每行已盖 origin，打印时丢了）；不滤除跨 origin 候选（滤除丢真线索，标注即可）。
- P5：outline 的 sectionQuery 零命中时 metaParts 补「query 仅匹配章节标题；正文检索用 doc_search」。
- P6：outline glob 支加树总数计数；零命中回执补「树内共 N 档；含 / 的模式锚定全路径，递归用 **」。语义本身是 #256 裁定，只补提示。

### 测试与回归

批内单测：stub-db 锁 path-miss 四面（跨仓候选∥概念词不误拦∥精确路径仍一级命中∥无候选空数组）+ queryOutline 两支（P5∥P6 文案断言）。
回归：图谱金标 ∥ doc-anchor-graph 集成 ∥ lint ∥ doc_check gate。

## §3 设计评审（评审子代理）
**状态行**：评审通过（轮次 1 · 全范围评审 P1/P2/P3/P5/P6 五条改动，🔴 0 ∥ 🟡 0 ∥ 🔵 2（均为可选提示））



### 轮次 1（评审子代理）

### 本轮评审（全范围 · 五条改动逐档整读）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔵 | New | `target-resolve.mjs` §4.5 同名候选只按 `isProc` 过滤、未套 `isNonAuthDocPath` —— 第 5/6 级候选面经 `isNonAuthDocPath` 排除测试档，此处测试档可入候选（与 `ambiguousText`/`formatAmbiguousNote` 收测试档的既有先例一致，属排序垫底级差异，可选） |
| 2 | 🔵 | New | `doc-graph.mjs` `queryContextPack` path-miss 盘上分支文案只给 `graph rebuild` 一条出路；设计 §4 专段对两条真话的记述与实现一致，无文档矛盾，仅提示重建不是唯一出路（懒增量亦可） |

核过的正面判据（逐档整读后成立，不另列行）：P1 闸两限定（含 `/` ∥ 表内扩展名）与 `code-parsers.mjs` 的 `CODE_EXTENSIONS` ∥ `DOC_EXTENSIONS` import 面一致、未改表；`search-augment.mjs` `expandResolved` 的 `resolved.kind !== "file" || !resolved.file` 接住 path-miss，零改动结论属实；P3 前提成立 —— `memory/docs.mjs` `docSearch` 经 `stamp` 给每行盖 `origin`，打印行 `[origin]` 有源；P5/P6 两条声明只在零命中出现且各有命中侧回归锁；工具面 `!res?.pathMiss` 兜底判据与设计 §4「路径形未命中不走语义兜底」段逐字对齐；`getTurnZeroGraphPack` 只采纳 `kind==="file"` 高置信档，path-miss 新 kind 不扰动预热面；impact/refs 落既有通用零命中文案（与设计 §4「不为本闸另写措辞」一致）。

计数：🔴 0 ∥ 🟡 0 ∥ 🔵 2。

VERDICT: pass

### 轮次 2（主 agent）

### 响应轮（主 agent 代记 · 轮次 1 两条 🔵 处置）

| # | 严重度 | 状态 | 处置 |
|---|--------|------|------|
| 1 | 🔵 | 已修 | 闸内候选面 `isProc` → `isNonAuthDocPath`（同档 5/6 级候选集同口径）。评审「大小写归一」半句核证**不成立**：`lastSeg` 取自 `qNorm`（normKey 已小写）、候选侧 `.toLowerCase()`，两侧都已归一。补专锁一例；夹具返工两次——首版拿 `docs/batches/` 测试档测不出口径差（`isProc` 本就判 true 两边都排除），真差异面是 `test/` 下测试档（只被 `isTestFilePath` 排除），已写进夹具注释。 |
| 2 | 🔵 | 已修（订正成文侧） | 代码文案本就带两条出路（「跑 `graph rebuild`（或重开 CLI 让它懒增量）」），漂移在设计档专段那句只写了 rebuild——补「（或重开 CLI 让它懒增量）」半句，文案与成文对齐。 |

核后读数：批内单测 11/11 ∥ lint OK。

VERDICT: pass

## §4 用户批准（主 agent）

## 用户批准

- 2026-12-15 · 隔壁会话（D:\repos · 20 项目工作区）实测反馈 P1–P8 九条改进意见，本侧逐条核证后裁定做 P1∥P2∥P3∥P5∥P6 五条、不做 P4∥P7∥P8（三条各有成文依据）。用户在「继续」指令下批准按此范围实施。
- 范围裁定依据：P4 触需求 F4「父工作区 overview 只列子仓清单」∥「绝不跨仓建一张图」∥ P7 与上一轮已裁「等两个以上仓数据」的 A-⑥ 同族 ∥ P8 的跨项目解析已由 #258/#259 的 `resolvesInSiblingProjects` 实现（对方自测到 19 条消音）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

### P1 路径形未命中闸（target-resolve.mjs ∥ doc-graph.mjs）

- `target-resolve.mjs` 第 4 与第 5 级之间插闸：query 含 `/` 且末段带 `CODE_EXTENSIONS` ∥ `DOC_EXTENSIONS`（只 import 不改表）内扩展名，前四级全落空 ⇒ 回 `kind:'path-miss'` + 同名候选（basename 后缀命中、非过程档、≤8 条、截断报数）。
- `doc-graph.mjs` `queryContextPack` 加 `path-miss` 分支：`existsSync` 分流两条真话（盘上有⇒图库过期跑 rebuild ∥ 盘上无⇒路径未命中+同名候选），带 `pathMiss:true` 旗。
- P2：missing 文案补「文件∥导出符号∥章节标题三面已查；正文检索用 doc_search」。
- P3：`agent-tools/doc-graph.mjs` 的 `semanticCandidates` 打印行补 `[origin]` 前缀（不滤除）；兜底条件加 `&& !res?.pathMiss`（路径写错时语义候选是噪音）。
- P5/P6：`outline.mjs` 加 `globTreeTotal` 计数器，glob 零命中报树内总数并给 `**` 递归写法 ∥ 标题 query 零命中补「仅匹配章节标题；正文检索用 doc_search」。
- `search-augment.mjs` 两个调用面经核零改动（`expandResolved` 首行 `kind !== 'file'` 已接住 path-miss）。

### 成文同轮更新

- 设计档 `REPO-GRAPH.md`：§4 加「路径形未命中闸」专段 + outline 两条零命中声明 + pathMiss 不走语义兜底 + §6 两行归属。
- 需求档 `REPO-GRAPH.md`：§3 加三条边界（路径写错不得回无关必读包 ∥ 零命中回执说清判据面 ∥ 落空兜底排除 pathMiss）。

### 过程账（如实）

- 首轮 P1 实现多加了未使用的 `statSync` import（只用了 `existsSync`），当场删除。
- P3 首发编辑打错档（`semanticCandidates` 在 `agent-tools/doc-graph.mjs` 而非门面 `doc-graph.mjs`），当场改正。

## §6 验证与收口（父代理）

## 验证与收口

- 批内单测 10/10 pass（`docs/batches/2026-12-15-repo-graph-query-signal.test.mjs`：P1 六例锁 path-miss 两侧限定与四条回归 ∥ P5/P6 四例锁两支文案含命中侧回归锁）。
- 图谱金标 `graph golden` 14/14（含 `ambiguous-refuses-auto-expand` ∥ `no-missing-edge-pointing-at-existing-file` 171 条方向全成立）。
- 集成 `doc-anchor-graph` + `tool-role-fitting` 10/10（含 43-6 W8 静态闭包 ∥ 49-2 六动作只读）。
- lint 四档全 Syntax OK（target-resolve ∥ doc-graph ∥ agent-tools/doc-graph ∥ outline）。
- doc_check gate PASS（设计档 ∥ 需求档改动区间）。
- 未跑仓根全量集成（改动面窄，消费链已定向覆盖：search-augment 零改动经核、context-pack 取 docPriorityRank 不受影响）。
- 对方仓（D:\repos 两仓）不在本机可见面——P1 判据在其库上的实际行为只能由对方复验，批内单测用 stub-db 夹具、未在真实图库实跑两条分流分支。
