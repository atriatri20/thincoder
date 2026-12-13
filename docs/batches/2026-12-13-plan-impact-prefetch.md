# 2026-12-13 · plan-impact-prefetch
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-13 · 来源 = 用户裁定（2026-12-13）：图谱利用评估报出唯一实质缺口 = normal 模式规划步未绑 `repo_graph(action="impact")` 预查；用户回复「补impact就行，库不用管」。范围 = 提示词面一行纪律，不动图谱代码、不清理图库。。
> 台账 = #241「plan-impact-prefetch」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-13
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 437f4ce994063c07044b4ab4fdcc797be63b66ed
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**普查证据行**：查过的面 = 提示词面全目录 grep `impact`（11 处命中逐条读）∥ 整档 read 五份改动档（`normal-coding-workflow` ∥ `tool-repo-graph` ∥ `tool-repo-graph-read` ∥ `persona-normal` ∥ `planning-next-moves`）∥ 标准层 `METHODOLOGY.md` ∥ 需求/设计档 `REPO-GRAPH.md` 的 impact/refs 陈述。**relevant**：`METHODOLOGY.md` 开头「运行期落地 = `thincoder-core/prompts/`…本档不复制提示词正文」——所以纪律补在提示词面、标准层不动；`persona-coder` ∥ `persona-eng-coder` 已绑 impact（派子代理路径已覆盖），缺的只是主 agent 直改这一路。**irrelevant / 查过没有相关的**：标准层无「图谱预查」条目且按上引不应加；`planning-next-moves.md` 在 `prompts/` 根不在 `knowledge/`（第一次按分叉报告的路径读扑空，glob 定位纠正）。

**方案（用户裁定后范围扩为两条）**：正本 = `normal-coding-workflow.md`「做法与任务类型相配」加一条时机纪律（impact 改共享符号前 ∥ refs 删改档前，带 why）；工具档 `refs` 行补时机绑定（与 `impact` 行的「必查」同形），sibling 副本 `tool-repo-graph-read.md` 同批同步（#237 教训：副本不同步必漂）；两处引用面各补一句指回正本：`persona-normal` 能力边界条 ∥ `planning-next-moves` 第 3 条（规划步）。

**关键决策**：① 标准层不动 —— 它明说不复制提示词正文，且这是落地缺口不是标准缺失；② 需求/设计档不动 —— `REPO-GRAPH.md` 对 impact/refs 的能力陈述本来就全，缺的是「何时用」的行为绑定；③ 引用面只补短句指回正本，不复制正文（每个机制只在唯一一处详述）。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| （本批无代码档，五份改动全是提示词 .md） | — |

**上抛项**：无。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

评审对象 = 批 #241 五份提示词 .md（零代码）。用户原话两条已核在批档 §4：「补impact就行，库不用管。」∥「refs那个也该引导。」—— 交付形态与之一致：impact ∥ refs 两条时机纪律落地，无图谱代码改动。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `knowledge/tool-operations.md` §代码库探索顺序 —— 原句「`repo_graph(action="overview"\|"context"\|"impact"\|"symbol"\|"outline")` → `read`」六动作里不含 `refs`；本批已给 refs 立时机纪律（正本 §做法与任务类型相配「删改档之前拿引用面」），工具路由面却不列该动作。协同项，非本批缺陷；`prompts/common.md` §工具路由的六动作枚举是齐的。 |
| 2 | 🟡 | New | `persona-coder.md` §能力边界「改签名前查影响面」与正本新增条的 impact 半句逐字同文（「动签名、导出或共享模块之前，用 `repo_graph(action="impact", query="<目标符号>")` 查清全部跨文件/跨包调用方与关联测试」），refs 半句只住正本 ⇒ 同机制两处、覆盖面不同。批档 §2 关键决策③已定「引用面只补短句指回正本」，故记为可选：后续收敛时以正本为唯一详述处。 |
| 3 | 🔵 | New | 正本 §做法与任务类型相配新增条断言「查清全部跨文件/跨包调用方与关联测试」，未提 `depth`（工具档参数段「`depth`（1–4：`impact` 表反向跳数…）」，默认 2 跳）；`persona-eng-coder.md` 同族句写了「（必要时补 `grep`）」补这条缝。建议正本同形补一语，避免把默认 2 跳读成全部。 |
| 4 | 🔵 | New | 卫生项：`doc_check(mode:"report")` 判同批五档得 REFUSED 两条 —— 「`thincoder-core/prompts/knowledge/tool-repo-graph.md` 第 2 段 384 字，超过 300」与「`tool-repo-graph-read.md` 第 2 段 388 字，超过 300」；两段都是既有导语句，非本批改动区间（本批只动 `refs` 列表项），故与 §5 声明的 gate PASS 不冲突 —— 记此一行防下轮把 report 面读数误读成本批引入。 |
| 5 | 🔵 | New | `docs/core/design/REPO-GRAPH.md` §落点分两面 原句「改这条规则时五处一起改，否则副本分叉」—— 那份五处清单管的是「可全工作区查」策略；本批新增的 impact ∥ refs 时机纪律未登记进任何落点清单（§2 关键决策② 明写设计档不动，理由成立）。留一行给父侧：下轮改这条时机纪律时，按现有清单同步会漏时机面。 |

用户原话对照：三条来源都盘过 —— 批档 §4 载逐字裁定两条、§1 载范围声明「提示词面一行纪律，不动图谱代码、不清理图库」、对话背景载追加裁定。落点核过五处：正本 §做法与任务类型相配 新条在场 ∥ 工具档 `refs` 行「**删文件、改档名、改小节号前必查**」与 `impact` 行同形 ∥ sibling 副本 `tool-repo-graph-read.md` 两行逐字同 ∥ `persona-normal.md` §能力边界含 impact ∥ refs 两句并指回正本 ∥ `planning-next-moves.md` §下一动作含两条「必含一次」。无 🔴。

计数：🔴 0 · 🟡 2（均标可选，无 must-fix）· 🔵 3。

VERDICT: pass

## §4 用户批准（主 agent）

**用户裁定（2026-12-13，两条）**：图谱利用评估报出「normal 模式规划步未绑 impact」后，用户裁定逐字：「补impact就行，库不用管。」实施中途追加第二条，逐字：「refs那个也该引导。」

**授权口径** = 提示词面的时机纪律（impact ∥ refs 两条），正本 + 工具档 + sibling + 两处引用面。**未越界项**：不动图谱代码（用户明说库不用管）∥ 不动标准层与需求/设计档（普查判定不该动，理由落 §2）∥ 不新增第三种引导机制。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**改动面（五处，全部提示词文本，零代码）**：

1. `prompts/knowledge/normal-coding-workflow.md`「做法与任务类型相配」新增一条：**改共享符号之前拿影响面，删改档之前拿引用面** —— impact（签名/导出/共享模块前）∥ refs（删文件/改档名/改小节号前，回执里 `missing` 与 `anchor-missing` 是现成断链清单），带 why（「漏掉的调用方不会消失」与正本既有的 persona-coder 句同族；后半句是本批新写的理由）。
2. `prompts/knowledge/tool-repo-graph.md` 的 `refs` 行补时机绑定：**删文件、改档名、改小节号前必查**（与 `impact` 行的「改签名、删文件、重构前必查」同形）。
3. `prompts/knowledge/tool-repo-graph-read.md`（sibling 副本）同步同一标记。
4. `prompts/persona-normal.md` 能力边界条补一句：动签名/导出/共享模块前 `impact` 拿全调用方，删文件/改档名/改小节号前 `refs` 反查，落点指回正本。
5. `prompts/planning-next-moves.md` 第 3 条（下一动作）补一句：本轮含改签名/导出/共享模块则下一步必含一次 impact；含删文件/改档名/改小节号则必含一次 refs。

**验证读数（全部本会话实跑）**：grep 回原文核五处落点全在场（`action="refs"` 字面两处命中 persona-normal ∥ planning-next-moves；工具档两处命中 `- \`refs\`（**删文件、改档名、改小节号前必查**）` —— 两种形制各自 grep 确认）∥ `doc_check mode=gate` **PASS**（五档受检）。

**评审（advisor code 第 1 轮，VERDICT: pass；🔴0 ∥ 🟡2 ∥ 🔵3）与处置**：#1（`tool-operations.md` 探索顺序枚举缺 `refs`）→ **当场补**（与 `common.md` 口径对齐）；#2（`persona-coder` 与正本逐字同文、且只绑 impact 不绑 refs）→ **当场收敛**（改为指回正本 + 补齐 refs 半句，正本保持唯一详述处）；#3（正本断言「全部调用方」未提默认 2 跳）→ **当场补**（「默认 2 跳，够不着就抬 `depth` 或补 `grep`」，与 `persona-eng-coder` 同族）；#4（两份工具档导语句超 300 字 —— 既有内容、非本批引入）→ **记档不改**（拆句属既有内容整治，另批处理）；#5（设计档「五处一起改」清单不含时机面）→ **父侧知悉**（本批未改设计档；下轮改时机纪律时需补登落点）。改动面由 5 处增至 7 处（+`tool-operations.md` ∥ `persona-coder.md`）。

## §6 验证与收口（父代理）

**收口读数（终轮，评审修复后复跑）**：grep 回原文核落点 —— 顶层五档全部在场（`persona-coder` 已改为指回正本 ∥ `persona-normal` ∥ `planning-next-moves` ∥ `common.md` 六动作枚举 ∥ `advisor-round1`）∥ `doc_check mode=gate` **PASS**（七档受检）∥ 改动面七份全是提示词 `.md`，零代码、零逻辑改动（无需单测与集成面；行为验证 = 下一轮实跑时下一动作里出现 impact ∥ refs，那是使用面读数，不是本批可声明的）。

**外部核实行**：B 类：无外部面（本批只动仓内提示词文本，零外部系统断言）。

**未做（如实报）**：① 两份工具档导语句超 300 字的既有整治未做（评审 #4，非本批引入）；② 设计档落点清单未登记时机面（评审 #5，本批判设计档不动，理由在 §2 关键决策②）；③ 本批改的是行为引导，**机器不判它** —— `doc_check` 只管段落长度/行号锚/悬空指针，不判「模型是否真的跑了 impact」；那是使用面读数，靠下一轮实跑观察。
