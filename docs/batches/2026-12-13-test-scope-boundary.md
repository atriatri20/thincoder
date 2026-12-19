# 2026-12-13 · 测试层级覆盖范围边界声明
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-13 · 来源 = 用户裁定（2026-12-13 会话轮）：四段测试定义核对成立；本仓当前只做组件（单元）与集成两段，system 与 UAT/acceptance 不在覆盖范围内——落进权威层。。
> 台账 = #233「测试层级覆盖范围边界声明」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-13
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 4f699ff0b78ac699b7dc688eb1cab8250dcd7e14
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**裁决**：用户裁定（2026-12-13）——四段测试定义（component → integration → system → acceptance）与仓内 TERMINOLOGY.md 引用核对成立；但本仓当前只做前两段（组件/单元 + 集成），system 与 UAT/acceptance 层不在覆盖范围内。该范围边界声明落进权威层：requirements/TESTING.md §4 范围边界新增一行。此前调研报的 T1「层级错位」据此撤回（本仓集成测试就是标准层级第二段，不存在借义）；G2 由「兼任声明」改形为「范围边界声明」。RTM 改名与 T2/G1/G3/G4 微改仍待用户单独裁定，不在本批。**追加裁定（同会话轮，2026-12-13）**：用户指示「你在术语表里把这四段的定义也都加上吧」——四段定义（单元/集成/系统/验收）落进 `docs/core/standards/TERMINOLOGY.md`，与本批范围声明同批交付。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

### 本批条目
1. docs/core/requirements/TESTING.md §4「范围边界」末尾新增一条：本仓当前覆盖标准测试层级前两段（组件/单元 + 集成），system 与 UAT/acceptance 层不在覆盖范围内，出处标注 2026-12-13 用户裁定。

### 设计档落点
无设计面改动 —— 范围边界是需求面裁定，规则条文（F6/F8/N2、§0 概念）与机制一律不动。

### 受影响文件（机读清单）
| 档 | 分拆方案 |
|---|---|
| 无代码档 | 纯文档批，无越线档 |

### 库外 = 已查
B 类：无外部面 —— 本批落的是用户裁定原文的范围声明，无仓外事实需核实。四段定义的仓外核对已在先前调研轮完成（ISTQB 官方术语站 + CTFL v4.0.1 大纲，仓内三条引文逐字成立）。

### 上抛项
无。

### 追加条目（术语表四段定义，2026-12-13 同轮用户指示）
2. docs/core/standards/TERMINOLOGY.md 表内新增四行：单元测试（ISTQB component testing 定义照抄）、集成测试（ISTQB + IEEE 610.12 照抄，并注 RTM 的 UAT 是名称非层级声明）、系统测试（ISTQB "Testing an integrated system to verify that it meets specified requirements." 逐字核自官方镜像，标注本仓当前不覆盖）、验收测试（ISTQB acceptance testing 层级定义 + 完整定义 + UAT 子形式引文，标注本仓当前不覆盖）。前两条与 requirements/TESTING.md §0 既有引文逐字一致，未改写。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

### 本轮结论（交付核验 · 全范围）

评审对象声明：type = code · target = 测试层级覆盖范围边界声明批（#233）交付档 · state = implemented · trigger = delivery verification。变更集为「无代码档」，唯一受审面为 `docs/core/requirements/TESTING.md`。

用户原话对照（来源 ① 批档 §1 授权行 + ③ 本轮对话背景）：用户原话「你刚才查标准的四段测试定义是正确的，但是system和UAT还不在我们目前的覆盖范围之内，我们目前做的主要还是前两段。」与「这个要落进权威层。」。交付形态 = `docs/core/requirements/TESTING.md` §4「范围边界」末条：「本仓当前覆盖标准测试层级的前两段——组件（单元）与集成；system 与 UAT/acceptance 层不在当前覆盖范围内（2026-12-13 用户裁定）。」——落点为需求档（权威层），两段口径与排除面与裁定逐条对齐，出处按 §2 条目要求标注。**需求契合成立，无缺口。**

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `docs/core/requirements/TESTING.md` §7 节标题「UAT 验收总表（RTM）」与 §4 新增行「system 与 UAT/acceptance 层不在当前覆盖范围内」并存，读者可能把 §7 的「UAT」读成本仓在做第四段。批档 §1 已载明「RTM 改名与 T2/G1/G3/G4 微改仍待用户单独裁定，不在本批」，故本条为已裁定的延期项，非本批缺陷 —— 🟡 可选，不阻断。建议在 §7 或新行加一处相互限定（如「§7 的 RTM 是集成验收的交付物，非标准 UAT 测试层级」）或在改名批中消解 |
| 2 | 🔵 | New | 新增行以「标准测试层级」为锚，但该词组在仓内无第二处定义（全仓检索只命中本行；`docs/core/standards/TERMINOLOGY.md` 只收 模型轮 / 会话轮 / 用户故事，无测试层级条目）。建议在行内或 §0 补一个指向 §0 ISTQB 引文的限定，使「前两段」的层级序在仓内可解析 |
| 3 | 🔵 | New | 新增行紧接 `## 5. 散文锚禁令` 标题且中间无空行，与同档其余各节（如 §3 末条与 `## 4. 范围边界` 之间有空行）的版式不一致；属本次插入位置的既有邻接形态，零风险可顺手补 |

机检：`doc_check(mode:"report", docs=["docs/core/requirements/TESTING.md"])` → `DOC-CHECK GATE: PASS`。

VERDICT: pass

计数：🔴 0 · 🟡 1（可选）· 🔵 2

### 轮次 2（主 agent）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | 已消解 | §7「UAT」与 §4 新行并存的误读风险——已在 §4 新行内加限定「§7 的 RTM 是集成验收的交付物，『UAT』是名称，不代表本仓已覆盖第四段」；评审原定改名延期项随本行限定消解 |
| 2 | 🔵 | 已修 | 「前两段」层序仓内可核——补 §0 ISTQB 引文指针（component → integration → system → acceptance） |
| 3 | 🔵 | 已修 | §4 末条与 §5 标题间补空行，版式与全档一致 |

VERDICT: pass

### 轮次 2（评审子代理）

### 本轮结论（交付核验 · TERMINOLOGY 四行新词条 + TESTING.md §4 新行复核）

评审对象声明：type = code · target = #233 交付档（TESTING.md §4 新行 + TERMINOLOGY.md 四行新词条）· state = implemented · trigger = delivery verification。变更集为「无代码档」，纯文档批。

用户原话对照（来源 ① 批档 §1 追加裁定行 + ③ 本轮对话背景）：①「这个要落进权威层。」→ §4 新行已落需求档；②「你在术语表里把这四段的定义也都加上吧」→ TERMINOLOGY.md 表内单元 ∥ 集成 ∥ 系统 ∥ 验收四行已落，四段齐全。**需求契合成立，无缺口。** 单元 ∥ 集成两行英文引文与 `docs/core/requirements/TESTING.md` §0 既有引文逐字一致（§5 声称「照抄未改写」，盘上核verifiable）。上一轮三条发现（RTM 误读限定、层序指针、版式空行）均已在盘上核实修入。

机检：`doc_check(mode:"report", docs=[TESTING.md, TERMINOLOGY.md])` → `DOC-CHECK GATE: PASS`。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | 轮 1 #1 RTM 误读风险——已消解：§4 新行含限定「§7 的 RTM 是集成验收的交付物，『UAT』是名称，不代表本仓已覆盖第四段」；TERMINOLOGY 验收测试行判据同步该限定 |
| 2 | 🔵 | Fixed | 轮 1 #2 层序仓内可核——已修：§4 新行加层级序锚（唯指针精度见本表 #4） |
| 3 | 🔵 | Fixed | 轮 1 #3 §4 末条与 `## 5. 散文锚禁令` 标题间空行已补，版式与全档一致 |
| 4 | 🔵 | New | `docs/core/requirements/TESTING.md` §4 新行「层级序指 §0 所引 ISTQB component testing → integration testing → system testing → acceptance testing」——§0 实际只引 component testing 与 integration testing 两条定义，未出现 system testing / acceptance testing 字样；四段层序现由该行自身与本批 TERMINOLOGY 四行承载。建议把锚改指 `docs/core/standards/TERMINOLOGY.md`（该档自称「项目术语的唯一正本」且现已四段齐全），使指针落在真正承载全层序的档上 |
| 5 | 🔵 | New | 批档 §5 实施记录称「系统测试与验收测试两行判据列标注『本仓当前不覆盖（2026-12-13 用户裁定）』并回指需求档 §4」——盘上 TERMINOLOGY 验收测试行判据仅注「**本仓当前不覆盖**（2026-12-13 用户裁定）。」加 RTM 名称限定，未回指 §4（系统测试行有回指）。记录与盘上不符，文档卫生，顺手补一处回指或修记录措辞即可 |

VERDICT: pass

计数：🔴 0 · 🟡 0（New）· 🔵 2（New）· 上一轮 3 条均已核为 Fixed

## §4 用户批准（主 agent）

- 用户裁定（2026-12-13 会话轮）：四段定义核对成立；本仓当前只做前两段，system 与 UAT/acceptance 不在覆盖范围——落进权威层。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



- docs/core/requirements/TESTING.md §4「范围边界」末尾新增一行（2026-12-13 用户裁定原文规范化）：「本仓当前覆盖标准测试层级的前两段——组件（单元）与集成；system 与 UAT/acceptance 层不在当前覆盖范围内」。规则条文与机制零改动。doc_check report 待机检。

- docs/core/standards/TERMINOLOGY.md 术语表新增四行（追加条目）：单元 ∥ 集成 ∥ 系统 ∥ 验收，逐词带 ISTQB 官方英文定义（系统测试与验收测试定义本轮从官方镜像页逐字取回：istqb-glossary.page 的 system-testing ∥ user-acceptance-testing ∥ acceptance-testing 三面）；单元与集成两行的既有定义照抄 requirements/TESTING.md §0，未改写。系统测试与验收测试两行判据列标注「本仓当前不覆盖（2026-12-13 用户裁定）」并回指需求档 §4；集成行判据注 RTM 的「UAT」是名称非层级声明。doc_check report：DOC-CHECK GATE: PASS（范围 1 档）。

## §6 验证与收口（父代理）

- 机检：doc_check report 该档 DOC-CHECK GATE: PASS（范围 1 档，2026-12-13）。
- 独立评审：advisor code 评审 VERDICT: pass；三条发现（🟡 RTM 误读风险、🔵 层序不可核、🔵 版式）均已修入。
- 交付：docs/core/requirements/TESTING.md §4 范围边界新增一条。未动规则条文与代码，无单测面。

- 第二轮评审（含 TERMINOLOGY.md 四行新词条）：advisor code · VERDICT: pass；两条 🔵（§4 层序锚改指 TERMINOLOGY 正本、验收测试行补 §4 回指）均已修入并复检。
- 终态机检：doc_check report 两档（TESTING.md ∥ TERMINOLOGY.md）DOC-CHECK GATE: PASS（范围 2 档）。
- 交付终态：需求档 §4 一条范围边界声明（含层序指针与 RTM 名称限定）；术语正本新增四段词条（单元 ∥ 集成 ∥ 系统 ∥ 验收，ISTQB 官方定义逐字，系统/验收两段标注本仓当前不覆盖）。规则条文与代码零改动。
