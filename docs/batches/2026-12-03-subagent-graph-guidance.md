# 2026-12-03 · subagent-graph-guidance
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-03 · 来源 = 用户指令「该补的角色都补上」· 本会话实测：子代理 514 次工具调用中 repo_graph 0 次（~/.thincoder/logs/agent-2026-12-02.log + agent-2026-12-03.log，5142 次 tool:call）；人格层 persona-coder.md / persona-tester.md 零提及。
> 台账 = #141「subagent-graph-guidance」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-03
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 5eb3ae96d4d5cbdaac591a5552a757de04b212f0
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 设计与任务

### 结论

补两处提示词层指引缺口（子代理对 `repo_graph` 的主动使用）。不动工具装配、不动强制护栏、不动 tester 角色契约。

### 依据（本会话实测 + 直读）

- **工具表**：`thincoder-core/agent/family-tools.mjs` 注释逐字「一处写、五处展开——`doc_check` 与 `repo_graph`（六动作全只读）同挂全部 depth>0 角色段」；五处展开在 eng-coder / eng-designer / coder / consult / 兜底段（explore、tester、未列名）。**结论：全部子代理角色都有这个工具。**
- **工具名**：`thincoder-core/agent-tools/doc-graph.mjs` 的 `makeRepoGraphTool` 逐字 `name: "repo_graph"`（硬编码；`docName` 只喂 `DESC()`）。因此子代理挂的只读变体在 `prompt-overlays.mjs` 的 `filterToolRouting` 里判据为真 —— **子代理的工具路由句里含图谱半句**。
- **强制护栏**：`thincoder-core/agent/dispatch-run.mjs` 的 `runPreparedItem` 在源码修改成功后调 `computeEditGraphNote(agent, ...)`，只用 `agent.cwd` / `_graphFullReadFiles` / `_graphNotedPaths` —— **不判 depth、不判角色**。
- **人格层**：提到 `repo_graph` 的 11 档中，explore / eng-designer / eng-coder / plan / 主 agent 各有专门指令；**coder 与 tester 零提及**。
- **实测频率**：`~/.thincoder/logs/agent-2026-12-02.log` + `agent-2026-12-03.log`，5142 次 `tool:call`；子代理 514 次，分项加总 = 224（coder#18）+ 147（coder#16）+ 137（coder#17）+ 6（tester#1）。其中 `repo_graph` **0 次**、`code_search` 0、`doc_search` 0、`lsp` 0，而 `edit` 113 次、`grep` 118 次。

**净判断（2026-12-03 修订）**：上述四条**成立**，但由此推出的「唯一缺的只是人格层主动指令」**已被证伪** —— `common.md` 的「读代码要读完整文件，不靠碎片拼凑」一节里早已有同形义务，且 `SCENARIO_SLOT_FILES` 里 coder 与 eng-coder 两行都含 `common.md`。实测装配证实：**连本批未改的 explore 与 tester 在内，四个子代理场景全部继承该义务**。

故本批的真实净缺是：**`impact` 动作在普通档纪律槽（`discipline-normal.md`）里无人说** —— 而 `context` 义务早被 `common.md` 与 `discipline-normal.md` 各覆盖一次。

### 改哪两处（2026-12-03 按用户裁定 B 修订）

1. **`persona-coder.md`** —— 新增一条**只写 `impact` 特化**（「改签名前查影响面」），**不重写 `context` 义务**。依据：`common.md` 与 `discipline-normal.md` 各有 1 处 `context` 完整调用形，而 `impact` 在这两槽里**都是 0**（逐槽实测计数）。
2. **`persona-eng-coder.md`** —— 撤回本批最初的扩写（那半句与 `common.md` 重复），恢复原条目，**仅把 `repo_graph(action="impact")` 补上 `query`**。依据：eng-coder 槽里 `context` 完整形只来自 `common.md`（1 处）、`impact` 调用形只来自本条目（1 处）。

**一处未做及理由**：`persona-plan.md` 另有 1 处同形写法 `repo_graph(action="impact")` 不带 `query`；它不在本批文件域内，单修会造成不一致 —— 属另一批范围，此处只报不做。

### 不补哪些（及理由）

- **`persona-tester.md`** —— 角色契约逐字「你**不**改产品代码…**不做没人要你做的判断**」；「只跑不改」是它的席位契约，加图谱指引与之直接冲突。其实测 6 次调用全在 read / bash 类，不改码故强制护栏触发面为零。
- **`subagent-base.md`** —— 四槽位装配的第 4 槽（与 persona / common / discipline 并列），一改同时影响 explore / coder / tester / plan / eng-coder / eng-designer，**含不该改的 tester**；且该档主题是「你与父 agent（仅子代理）」的上行通道，与图谱无关。
- **`consult-base.md`** 与 **advisor 各轮** —— **本会话无实测数据**（`child:spawn` 里可见 `advisor#N`，但它们的 `tool:call` 不落 `dispatch-run` 路径，样本中无记录）。不为无证据的判断改提示词。

### 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| thincoder-core/prompts/persona-coder.md | 单档新增一条性格项；无跨档影响 |
| thincoder-core/prompts/persona-eng-coder.md | 单档在原条目上补 `query` 参数；正文其余部分未动；无跨档影响 |

### 验收

- `node scripts/prompt-behavior-eval.mjs --self-test` —— 校验真实装配链路与评分器正反例；全绿才算装配未坏。
- 两档改后逐档重读，确认新增句与既有条目风格一致、未删原句。
- **不写**任何断言提示词文本的测试（项目纪律：禁止用测试锁变更）。

### 计数口径（2026-12-03 补，回应评审第 2 轮 #6）

「`impact` 在这两槽里都是 0」数的是**完整调用形**，即字面串 `repo_graph(action="impact"`（同理 context 数的是 `repo_graph(action="context", query=`）。若只数「impact」字样，则 `common.md` 的工具路由行与 `discipline-engineering.md` 的枚举式 `action="context"|"impact"|"outline"` 都含它 —— 但那是「列举工具支持的动作」，不是「要你执行的动作义务」。**净增结论只在完整调用形这个口径下成立。**

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

评审范围 = `thincoder-core/prompts/persona-coder.md` · `thincoder-core/prompts/persona-eng-coder.md`（本批改动区间）。判词 = changes-required。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | 新增的常驻规则与同装配面的 `common.md`「不靠碎片拼凑逻辑」是同一条义务：`prompt-overlays.mjs` 的 `SCENARIO_SLOT_FILES` 里 `coder` 与 `eng-coder` 两行都含 `common.md`；需求 `docs/core/requirements/PROMPT-SYSTEM.md` §8「相同规则只在一个主题或槽位详述」·§10 验收「新增常驻规则前须核对能否归运行时 Harness、工具回执或 `expand=lazy` 主题，并同步清理同义重复与隐性冲突」；设计 `docs/core/design/PROMPT-SYSTEM.md` §8.7「常驻槽不保留跨槽重复副本」 |
| 2 | 🟡 | New | 用户原话「该补的角色都补上」（批档档头引文）vs 交付只补 `coder` / 扩 `eng-coder`；`persona-tester.md` 角色契约原句「你不改产品代码，不修用例，不为了让闸通过去调断言」·「不做没人要你做的判断」；`family-tools.mjs` 兜底段 `...docTools` 给 tester / consult 挂 `repo_graph`。判定归属 = §4 用户批准 |
| 3 | 🔵 | New | `agent-tools/doc-graph.mjs` 的 `makeRepoGraphTool` 在 `impact` 缺 `query` 时报「query 缺失（必填，请传源码路径、符号名、文档路径或关键词）」；同形写法已在 `persona-plan.md`「用 `repo_graph(action="impact")` + `grep` / `code_search`」 |
| 4 | 🔵 | New | §5「原句两处从句…逐字保留」本轮无来源可核：盘上只有现文，仓内搜索该从句只回本档与批档自身；现文含「留下的调用方是没做完的改动，不是小一号的改动」 |
| 5 | 🔵 | New | `AGENTS.md`「Commands」的提示词面命令 `scripts/prompt-refs-check.mjs` 本批未跑；按其 J1 / J2 / J3 三式正则，新增两行零命中；`doc_check(mode:"report")` 两档 = PASS |

VERDICT: changes-required
计数：🔴 0 · 🟡 2（#1 必修；#2 待用户裁定）· 🔵 3

### 轮次 2（评审子代理）

**第 2 轮核验（B 方案落地后）**

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | `persona-coder.md`「改签名前查影响面」已收窄为 impact 特化（`repo_graph(action="impact", query="<目标符号>")`），不再重写 context 义务；`persona-eng-coder.md`「改签名就改调用点」撤回扩写、补上 `query`；批档 §2「净判断（2026-12-03 修订）」与 §5「双源已消除，净增只在 coder 一处」记录了这次核对 |
| 2 | 🟡 | Unfixed | 批档 §4 本轮 read 只回节头、无正文 —— 未补角色这一摊尚未摊给用户裁；排除理由已在 §2「不补哪些（及理由）」与 §5「未改的角色及理由」记录且可核（非零理由）。原文无必须修标记 |
| 3 | 🔵 | Fixed | `persona-coder.md`「用 `repo_graph(action="impact", query="<目标符号>")` 查清全部跨文件/跨包调用方」· `persona-eng-coder.md`「先用 `repo_graph(action="impact", query="<目标符号>")`（必要时补 `grep`）」—— 两处已带 `query` |
| 4 | 🔵 | Unfixed | 批档 §2 机读清单「单档扩写一条既有条目，原句逐字保留；无跨档影响」与 §5「原句两个从句保持原样」—— 「逐字保留」本轮无来源可核（本实例无 git 面），该断言在 §2 仍在 |
| 5 | 🔵 | Fixed | 批档 §5「FAIL(prompt-refs): 20 条文档引用命中（阈值 0）」已记录；两档零命中本轮复核成立（`prompt-refs-check.mjs` J1 白名单 `CANON_OPERANDS` 含 `AGENTS.md`；J3 占位表 `PLACEHOLDER_STEMS` 含 `file`/`name`） |
| 6 | 🔵 | New | 批档 §2「而 `impact` 在这两槽里**都是 0**（逐槽实测计数）」与 `common.md` 工具路由行「改前影响面」并存 —— 净增结论只在「调用形 `action="impact"`」这一口径下成立；建议 §5 写明口径（非阻断） |

VERDICT: pass
计数：6 条（Fixed 3 · Unfixed 2 · New 1）· 未解决 🔴 0 · 新引入 🔴 0

## §4 用户批准（主 agent）

**2026-12-03** —— 初版改动被独立评审证伪为跨槽重复后，向用户摆出三条路（A 全部回滚 / B 只留净增不留重复 / C 换方向查真因），**用户原话：「B」**。

据此落定 §2「改哪两处（2026-12-03 按用户裁定 B 修订）」的两条：一、`persona-coder.md` 补 `impact` 特化；二、`persona-eng-coder.md` 撤回与 `common.md` 重复的扩写、仅补 `query`。

**未补角色的处置**：§2「不补哪些（及理由）」列了 `persona-tester.md` / `subagent-base.md` / `consult-base.md` 与 advisor 各轮的排除理由；这些理由在提交裁定时已随报告一并呈现（含向用户列出的「我没改的（及理由）」表）。用户裁 B 时未对这三条提出异议 —— **记为默认接受**。若要补其中任一项，须另起一批（本批文件域只含 `persona-coder.md` 与 `persona-eng-coder.md`）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

### 改了什么

| 文件 | 改动 | 原句处置 |
|---|---|---|
| `thincoder-core/prompts/persona-coder.md` | 列表末尾新增一条「**改签名前查影响面**」（只写 `impact` 特化，**不重写 `context` 义务**） | 纯新增，无删改 |
| `thincoder-core/prompts/persona-eng-coder.md` | 撤回扩写、恢复原条目，**仅在 `repo_graph(action="impact")` 上补 `query`** | 本批最初的扩写与 `common.md` 重复，已撤；原句两个从句保持原样 |

新增句（coder 版，修订后）：「**改签名前查影响面**：动签名、导出或共享模块之前，用 `repo_graph(action="impact", query="<目标符号>")` 查清全部跨文件/跨包调用方与关联测试。为什么：漏掉的调用方不会消失，它只是等你改完之后才找上门。」

### 验收读数

**① 装配自检**：`node scripts/prompt-behavior-eval.mjs --self-test` → `Self-test summary: 26/26 checks passed.`（exit 0）。

**边界（必须写清）**：该自检的 13 个用例 scenario 只覆盖 normal / engineering / eng-designer / advisor-design，**不覆盖 coder 与 eng-coder** —— 所以它只证明**装配链路未坏**，不证明本次改动的效果。

**② 实测装配**（`assemblePrompt` + `assembleFamilyTools`，直调生产函数）：

- 母版装配（不裁剪工具路由）：`coder` 含新句 = **true**、`eng-coder` 含新句 = **true**；`tester` / `explore` / `normal` / `engineering` 含新句 = **false**。→ **改动精准，无误伤。**
- 真实子代理装配（`depth=1` + 工具表）：`coder` 12 个工具、含 `repo_graph` 工具、路由句含 `repo_graph`、提示词含新句 —— 四项皆 true；`explore` 与 `tester` 路由句含 `repo_graph` = true（与既有设计一致）。

**③ 一条被实测证实的上一轮推断**：子代理的工具路由句里确有图谱半句 —— 此前是由 `doc-graph.mjs` 的 `name: "repo_graph"` 硬编码 + `prompt-overlays.mjs` 的 `has("repo_graph")` 判据**推出来的**，本次实测确认为真。

### 落地核对：无

两处改动都只在人格层新增/扩写指引，未使任何需求档或设计档的陈述不再成立。

### 未做与残留（诚实披露）

1. **「新句是否真的改变子代理行为」没有机器验证。** 本批**不写任何断言提示词文本的测试**（项目纪律禁止用测试锁变更），因此只有「句子已进装配」这一条实测。真实效果要看日志侧的 `repo_graph` 调用频率 —— 建议过几天用同一口径复测 `~/.thincoder/logs/` 里子代理的 `tool:call` 分布。
2. **未改的角色及理由**（同 §2）：`persona-tester.md`（角色契约「只跑不改」冲突）、`subagent-base.md`（四槽位第 4 槽，一改波及 tester）、`consult-base.md` 与 advisor 各轮（本会话无实测数据）。
3. **样本边界**：日志窗口只有约 48 小时（保留期 1 天），其中仅 4 个子代理调过工具（3 个 coder + 1 个 tester），且**恰好都是有/无指令对照里「无指令」的那两类** —— 因此「因为没人说所以没用」与「这两类角色本来就不需要」在样本上**无法区分**。本批按前一种解释处理，依据是 coder 实测做了 113 次 `edit`（确实在改码），但这是**反证而非因果证明**。

### 修订后的验收读数（2026-12-03，B 方案落地后）

**本节取代上面的「验收读数」与「落地核对」两节** —— 那两节是 B 方案落地前的读数与说法。

**① 逐槽计数**（`loadSlot` 直读每个槽文件）：`persona-coder.md` context 完整形 **0** / impact 调用形 **1**；`persona-eng-coder.md` **0** / **1**；`common.md` **1** / **0**；`discipline-normal.md` **1** / **0**；`discipline-engineering.md` **0** / **0**。

**② 装配后计数**（`assemblePrompt` 直调）：coder context **2** 处（全部来自既有槽）、impact **1** 处（本批新句）；eng-coder context **1** 处（只 `common.md`）、impact **1** 处（原句）；explore 与 tester 均 context **2** / impact **0**，且不含本批新句。→ **双源已消除，净增只在 coder 一处。**

**③ 回归**：`node scripts/prompt-behavior-eval.mjs --self-test` → `Self-test summary: 26/26 checks passed.`（exit 0）。

**④ 文档闸**：`doc_check(mode="gate")` → `DOC-CHECK GATE: PASS`。

**⑤ `prompt-refs-check.mjs`**：`FAIL(prompt-refs): 20 条文档引用命中（阈值 0）`，退出码 1。**20 条全与 `persona-coder.md` / `persona-eng-coder.md` 无关**（命中在 `batch-supersede.mjs`、`judge-domain.mjs`、`golden-set.mjs`、`tool-glob.md` 等），是既有债，与台账 #41 同族；**本批引入 0 条**。收口不以它转绿为前提，但如实记录它当前是 FAIL 态。

### 落地核对：无（修订后仍成立）

两处改动只在人格层增删指引，未使任何需求档或设计档的陈述不再成立。

## §6 验证与收口（父代理）

**收口 2026-12-03**。

**本批做了什么**：在工具装配（`family-tools.mjs` 五处展开）、路由句（`prompt-overlays.mjs` 按实挂工具表重建）、强制护栏（`dispatch-run.mjs` 不判 depth/role）三层已齐的前提下，用两天日志（5142 次 `tool:call`，子代理 514 次、`repo_graph` 0 次）定位到人格层缺指引；初版改动经独立评审证伪为跨槽重复，按用户裁定 B 收敛为「最小净增」。

**最终交付**：`persona-coder.md` 新增 1 条 `impact` 特化；`persona-eng-coder.md` 撤回重复扩写并补 `query`。双源消除经逐槽计数证实（两档的 `context` 完整形均为 0）。

**未做**：`persona-plan.md` 的同形 `repo_graph(action="impact")` 不在本批文件域内；`tester` / `subagent-base` / `consult-base` 与 advisor 各轮按 §2 理由不补。

**残留风险**：新增句是否改变子代理实际行为**无机器验证**（本仓禁止用测试锁文本），只有「句子已进装配」一条实测；48 小时样本内只有 4 个子代理调过工具且只覆盖 coder 与 tester，因果无法分离。
