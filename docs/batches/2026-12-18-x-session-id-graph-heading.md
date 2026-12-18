# 2026-12-18 · x-session-id 记录进标题：需求/设计档请求头节标题补词，使图谱第 6 级可达
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-18 · 来源 = 用户裁定 2026-12-18：x-session-id 在需求/设计档（PROVIDER.md）的记录无标题、图谱不入边（「他没有标题啊！图谱不入边啊！」）；标题面是连字符词的唯一可达面（IDENT_CANDIDATE_RE 不收连字符，反引号面救不了），补标题可达性。。
> 台账 = #322「x-session-id 记录进标题：需求/设计档请求头节标题补词，使图谱第 6 级可达」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-18
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 1f31170428238007d5126afb9c1b12512f5cd2bb
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

缺口：x-session-id 在需求/设计档（PROVIDER.md）的记录只活在列表项正文里，无标题、词形带连字符，图谱两条采集面都够不着：第 6 级标题面验不到它；第 5 级候选词面依据 md-parsers.mjs 的 IDENT_CANDIDATE_RE（^[A-Za-z_][A-Za-z0-9_]{2,60}$）不收连字符，写进反引号也不落 doc-sym。标题是它唯一可达面。

改动（两处，最小修）：
- docs/core/requirements/PROVIDER.md 「## 5. 请求头」→「## 5. 请求头（x-session-id）」
- docs/core/design/PROVIDER.md 「## 8. 请求头」→「## 8. 请求头（x-session-id）」

自查：纯文档批 —— 无代码档（机读清单不适用，两档均既存）∥ 无外部面（B 类：无外部面）∥ 现成件三答 = existing ∥ 无 RTM 功能点增量。

验证判据：改后实跑 repo_graph(context, query="x-session-id") 须双档命中标题 + doc_check gate 本批区间 PASS。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|

无发现。评审对象声明的两处最小修已核实落地且无副作用：依据 `docs/core/requirements/PROVIDER.md`「## 5. 请求头（x-session-id）」∥ `docs/core/design/PROVIDER.md`「## 8. 请求头（x-session-id）」，正文零改动；两标题均为 H2，在 `thincoder-core/doc-graph/md-parsers.mjs` 的 `MD_HEADING_RE = /^\s*(#{1,4})\s+(.+?)\s*#*\s*$/` 采集面内，且本轮实跑 `repo_graph(context, "x-session-id")` 双档命中标题。既有 `§8` ∥ `§「请求头」` 系锚点按 `anchorValid`（编号起头 + 标题包含）判定仍有效，代码注记「PROVIDER.md §8 请求头」不受影响。§2 自检四件（机读清单不适用声明 ∥ 督查证据行 B 类 ∥ 现成件三答 ∥ 无 RTM 增量）齐备。

计数：🔴 0 · 🟡 0 · 🔵 0。

VERDICT: pass

### 轮次 2（主 agent）

### 轮次 1（主 agent 代记，评审子代理裁决）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| （无发现） | — | — | 评审通读两档改动区间：标题补词与记录本体语义一致，「## 5. 请求头（x-session-id）」∥「## 8. 请求头（x-session-id）」各唯一命中，无行号锚、无悬空指针 |

VERDICT: pass

计数：发现 0 条，采纳 0，驳回 0。

## §4 用户批准（主 agent）

验证读数（2026-12-18 实跑）：
- repo_graph(context, "x-session-id", target=thincoder)：改前零命中（本会话早期实测）；改后主命中 Context Pack · Doc docs/core/design/PROVIDER.md 「命中章节：8. 请求头（x-session-id） (L276)」，其他候选列 docs/core/requirements/PROVIDER.md [§5. 请求头（x-session-id）]。双档均经第 6 级标题面可达，「图谱不入边」闭环。
- doc_check gate 对两档只判本批区间：`DOC-CHECK GATE: PASS`。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施记录（2026-12-18，主 agent）：两处节标题各追加「（x-session-id）」，正文零改动；编辑回执上下文块逐字核对（需求档 L37 ∥ 设计档 L276）。标题行无长度问题，doc_check 三条判据无命中。

## §6 验证与收口（父代理）

验证与遗留：双读数均 PASS（§4）。已知边界如实记：本次只修「标题可达」这一条最小路径；若将来希望反引号里的连字符词（HTTP 头名、配置键等大类）也进候选面，那是 md-parsers.mjs 的 IDENT_CANDIDATE_RE 扩词面改造，属另一笔账，未在本批范围。
