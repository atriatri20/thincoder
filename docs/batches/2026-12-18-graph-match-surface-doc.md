# 2026-12-18 · 图谱匹配面文档缺口：源码字符串字面量不在 query 匹配面
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-18 · 来源 = 用户裁定 2026-12-18：x-session-id 查 repo_graph 落空被误判「图谱没更新」，暴露「匹配面不含代码内字符串字面量」这条边界未写进任何权威档；用户批准补写 A–F 六处（「改」）。。
> 台账 = #321「图谱匹配面文档缺口：源码字符串字面量不在 query 匹配面」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-18
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 1e84630d1fbeba614b2bea1a0cd50de107771371
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

缺口 = 「repo_graph 的 query 匹配面不含源码内字符串字面量」这条边界只在实现里成立（真源 = thincoder-core/doc-graph/target-resolve.mjs 六级解析），六处文档面全部沉默；动因 = x-session-id 查图落空被误判「图谱没更新」。

计划（用户批准的 A–F 六处）：
- A · docs/core/requirements/REPO-GRAPH.md §3 末尾新增边界条（真源指针 + grep 出路）。
- B · docs/core/design/REPO-GRAPH.md §4 补一段（字面量不进 exports / doc-sym 只抽 Markdown 反引号 + x-session-id 实测动因）。
- C ∥ D · thincoder-core/tool-docs/repo_graph.md ∥ repo_graph-read.md 英文首段末尾各加一句匹配面声明。
- E ∥ F · thincoder-core/prompts/knowledge/tool-repo-graph.md ∥ tool-repo-graph-read.md 中文首段各加一句同语义声明（F7-3 语义同源，不要求字节一致）。

验证判据：doc_check gate 只判本批改动区间，须 PASS；report 面的长段落命中是存量欠账、不在本批区间内。

自查（评审轮补，2026-12-18）：本批为纯文档批 —— 无代码档（机读清单不适用，六份档全部既存、未新建路径）∥ 无外部面（B 类：无外部面，未查库外）∥ 现成件三答 = existing（六份档均既存，无新建资产）∥ 无 RTM 功能点增量（本批不改任何用户可见行为，集成验收面无 delta）。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | 批档 §2 缺四件承载：机读清单表 ∥ 督查证据行 ∥ 现成件三答 ∥ 按 RTM 索引的集成 delta 均未落 —— 记录缺口，不是设计过错（纯文档批：无代码档、无外部面、无 RTM 增量，宜在 §2 一句写明） |

六处补写（A–F）逐字核过，语义同源一致；边界声明与 `doc-graph/target-resolve.mjs` 六级解析真值相符（`doc-sym` 仅由 Markdown 反引号抽取落库，见 `store.mjs` 的 `parsed.symbolCandidates` 入库支）；新增文本无行号锚、无修订痕、指针均可解析。

VERDICT: pass

### 轮次 2（主 agent）

### 轮次 1（主 agent 代记，评审子代理裁决）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 轻微 | 已采纳 —— §2 补自查行 | 批档 §2「自查（评审轮补）」—— 纯文档批四件不适用理由已写明 |

评审正文裁定：六处补写（A–F）逐字核过 —— 需求档 §3 边界条 ∥ 设计档 §4 专段 ∥ 模型可见面四处副本语义同源一致；与真值相符（依据 store.mjs 的 `doc-sym` 只从 Markdown 反引号候选落库 ∥ target-resolve.mjs 头注六级解析枚举）；新增文本无行号锚、无修订痕、无悬空指针。

VERDICT: pass

计数：发现 1 条（🟡×1），采纳 1，驳回 0。

## §4 用户批准（主 agent）

改动区间验证读数：doc_check mode=gate 对六份档判本批改动区间，回执 `DOC-CHECK GATE: PASS`（0 命中）。report 全档模式另有 28 条命中，逐条核对本批 diff：全部落在既有段落（如设计档第 69/90/222 段）与示意路径（db_a/∥ v2/∥ x.mjs 等头注示例），无一条命中本批新增文本 —— 属存量，不在本批区间。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施记录（2026-12-18，主 agent）：
- A：docs/core/requirements/REPO-GRAPH.md §3 末条「代码内字符串字面量不在匹配面」已写入（新增一门语言条之后）。
- B：docs/core/design/REPO-GRAPH.md §4 query 段之后新增「匹配面不含源码内的字符串字面量（2026-12-18 补）」独立段。
- C/D：thincoder-core/tool-docs/repo_graph.md 与 repo_graph-read.md 英文首段末尾各加匹配面句（string literals written in source code are not indexed; for exhaustive literal search use grep）。
- E/F：thincoder-core/prompts/knowledge/tool-repo-graph.md 与 tool-repo-graph-read.md 中文首段各加同语义句。
- 六处编辑均一次成功、逐字节落位，编辑回执上下文块已核对。

## §6 验证与收口（父代理）

验证与遗留：gate PASS（读数见 §4）；无代码改动、无测试面。存量长段落与示意路径命中不属本批，未处置；若日后要清，须另批并先裁定示意路径是否走 docCheckExcludePaths。
