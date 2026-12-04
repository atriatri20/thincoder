# 2026-12-04 · planning-tool-order
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-04 · 来源 = 用户 2026-12-04 走查 VSC 会话发现：规划步「下一动作」建议「先 grep 再 repo_graph」，与工具分工行「repo_graph 先手」相悖。用户裁定「改」。
> 台账 = #145「planning-tool-order」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-04
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

## 1. 需求背景与裁决

**现象**（用户 2026-12-04 走查 VSC 会话 `4711d71c` slot 61 发现）：规划步「下一动作」给出「grep / doc_search 并行搜关键词定位落点 → 用 `repo_graph(action="context")` 拿归属与上下游 → read 完整读入」—— 即建议**先 grep、后 repo_graph**。而工具分工行把 `repo_graph` 标为「**先手**」，两者相悖。

**取证**：该会话 `.61` 的模型 reasoning 原文「The planning reminder says: locate in workspace scope, candidates: `database`, `api`, `docs`.」—— `candidates` 是规划步注入才有的字段名，自证这是规划步产出。同会话 `.22` 段 `planning reminder` 出现 25 次，是普遍现象而非孤例。

`candidates` 原文一致，本会话收到的规划笔记同款原文「下一动作：grep / doc_search 并行搜「清库」「重跑」等关键词定位落点 → 用 `repo_graph(action="context")` 拿归属与上下游 → read 完整读入命中的脚本与文档。」已由用户在对话中逐字贴出。

**根因**（读措辞，非推断）：检查单 `planning-next-moves.md` 确有工具次序规则，但**只写在第 2 段「证据缺口」**里 —— 「先用 `repo_graph` 的 `context` 动作拿齐归属与上下游清单，再点名补读」；`planning-prompt.mjs` 的 `TRIGGER_REASONS.start` 同款「先用 `repo_graph` 定位并拿齐归属需求/设计档与上下游清单；要改代码或设计时再 `read` 完整读入目标源码后动笔」。**缺口在第 3 段「下一动作」**：现文只有「列 1–3 个具体工具交付动作；已裁定不得改成重新提方案或再次选择」，**不规定工具次序**。于是动作次序只能由「证据缺口」段的语境间接带出 —— 而模型填「下一动作」时把「定位」当独立一步、用惯用的 `grep` 起手，与「先手」相悖。

设计档 §7.3「场景提示与工具面」同款：「本仓结构或归属缺口才用 `repo_graph`」也只是**选型判据**，不是第 3 段的动作规则。

**用户裁定**：改。在检查单补工具次序规则，使「定位/结构问题以 `repo_graph` 起手」成为动作约束而非仅选型判据。

**范围框定**：只改 `thincoder-core/prompts/planning-next-moves.md` 与设计档 `AGENT-LOOP.md` §7.3 的对应句；不改代码机制、不改 `TOOL_ROUTING`、不改 `TRIGGER_REASONS`。

**验收判据**：
1. `thincoder-core/prompts/planning-next-moves.md` 第 3 段含工具次序规则（定位/结构以 `repo_graph` 起手，字面词定位用 `grep`/`glob`）—— 由 `doc_check(mode:"gate")` PASS + 落盘后 `read` 回读确认。
2. 该规则与 `工具分工` 行「先手」措辞一致 —— 用 `grep -l "先手" planning-next-moves.md planning-prompt.mjs` 确认两处同现。
3. `doc_check(mode:"gate")` 对本批两份目标档 PASS。
4. 规划面既有检查不回退 —— 命令：`node scripts/prompt-refs-check.mjs`（AGENTS.md 已点名的提示词面既有检查；基线已红，只要求本批改动**不使命中数上升**）。

**验证方式**：`doc_check(mode:"gate")` + 规划面既有集成测试；本批为提示词文本改动，无新代码机制，故以文档闸与既有测试为定向验证。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

## 2. 设计

### 2.1 落点：检查单第 3 段「下一动作」

现文（`planning-next-moves.md` 第 5 行）：

> 3. **下一动作**：列 1–3 个具体工具交付动作；已裁定不得改成重新提方案或再次选择。待改清单、方案和做法确认只是内部工作，不得安排成写盘前停点或收尾。

改后：在该段「列 1–3 个具体工具交付动作」之后插入工具次序规则 —— **定位与结构问题以 `repo_graph` 起手**（结构/归属/定位/上下游/影响面），**字面词定位才用 `grep`/`glob`**；`repo_graph` 是先手，不是 grep 之后的补充。

### 2.2 措辞单源

不新造判据类别分层，直接复用 `工具分工` 行已有的「先手」措辞（`TOOL_ROUTING` 首行：`` `repo_graph` 结构/归属/定位/上下游/影响面——先手；可全工作区查 ``），使提示词内两处**同词同义**：`工具分工` 行给选型依据，检查单给动作次序，模型不会读到两个方向。

### 2.3 为什么不改代码机制

触发/注入链（`planning-runner.mjs` / `planning-prompt.mjs`）不参与本次缺陷 —— 缺陷在**检查单第 3 段文本留白**（第 2 段已有次序规则，第 3 段无）。补一句次序约束即可闭合，无需新机制、新门禁或新配置键（符合用户「不要增加新的代码机制，调整仅限于提示词范畴」的既有裁定，该裁定在本会话对 #143 批有效；本批沿用同一纪律）。

### 2.4 设计档同步

`docs/core/design/AGENT-LOOP.md` §7.3 的「检查单与输出形态」条（第 402 行）需补一句：检查单第 3 段含工具次序规则（定位/结构以 `repo_graph` 起手）。这是把新增的规范句登记到设计档，不是新增机制。

### 2.5 前置普查与现成件

- **督查证据**：仓外无外部面（本批只改仓内提示词与设计档文本，不涉及外部库/服务行为），记「B 类：无外部面」。仓内查了 `thincoder-core/prompts/planning-next-moves.md`（第 2/3 段现文）、`thincoder-core/agent/planning-prompt.mjs`（`TOOL_ROUTING` 首行、`TRIGGER_REASONS.start`）、`docs/core/design/AGENT-LOOP.md` §7.3（检查单与输出形态条）、`docs/core/requirements/AGENT-LOOP.md` §2.5（四段契约）。
- **现成件三答**：`existing: thincoder-core/prompts/planning-next-moves.md 第 2 段的次序句（本批改的是同档第 3 段，同源同文件）` / `none found: 第 3 段「下一动作」的工具次序规则（全档唯一次序句在第 2 段）` / `existing but unusable: 无`。
- **集成 delta**：本批为提示词文本改动，不新增集成用例 —— 无新可验收行为面，只是既有文本补强，由既有测试面覆盖，本批不新增集成用例。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/prompts/planning-next-moves.md` | 只改第 3 段一句，插入工具次序规则 |
| `docs/core/design/AGENT-LOOP.md` | §7.3「检查单与输出形态」条补一句登记 |


## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔵 | New | 设计前提与既有提示词原文相悖：§1 称「检查单无一句话拦它」「工具次序只藏在 `工具分工` 行的选型判据里」；但 `thincoder-core/prompts/planning-next-moves.md` 第 2 段已含「先用 `repo_graph` 的 `context` 动作拿齐归属与上下游清单」，`thincoder-core/agent/planning-prompt.mjs` 的 `TRIGGER_REASONS.start` 亦为「先用 `repo_graph` 定位并拿齐归属需求/设计档与上下游清单；要改代码或设计时再 `read` 完整读入目标源码后动笔」（判据 3 第一类 / METHODOLOGY F2-6） |
| 2 | 🟡 | New | 验收判据 1、2 是散文在场锚（「段含显式工具次序规则，点名 `repo_graph` 为…起手工具」），验不了它声称的那件事（规则生效）；判据 4「规划步相关既有测试不回退」未点名命令或测试档（判据 6；METHODOLOGY §8「不用「某句话仍在场」的散文锚代替行为验证」） |
| 3 | 🟡 | New | §2 机读清单不是声明形态：标题为编号小节 `### 2.5 受影响文件（机读清单）`，表内无命令列，且 §2 模板占位（第 41 行 `**受影响文件（机读清单）**`）未填（记录缺口，非设计过错） |
| 4 | 🟡 | New | §2 缺督查证据行（查了哪些公开来源、有无相关）（记录缺口，非设计过错） |
| 5 | 🟡 | New | §2 缺现成件三答（`existing: …` / `none found: …` / `existing but unusable: …`）（记录缺口，非设计过错） |
| 6 | 🟡 | New | §2 缺按 `test/RTM.md` 索引点名的集成 delta（记录缺口，非设计过错） |

VERDICT: pass
计数：🔴 0 · 🟡 5 · 🔵 1

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | §1「验收判据」#4 点名的命令跑不到任何测试：`node --test test/integration/planning-*.test.mjs`（「运行前先 `ls` 确认档名」）。全仓 glob `**/planning-*.test.mjs` 零命中；`test/integration/` 下 89 份 `.test.mjs` 无一 planning-*；对该目录 grep `planning-next-moves\|loadPlanningChecklist\|buildToolRouting` 零命中。命令在零匹配下空过，证不了它声称的「规划面既有测试不回退」（判据 6） |

VERDICT: pass
计数：🔴 0 · 🟡 1 · 🔵 0

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔵 | Accepted | 验收判据 #4 的修法已验证成立：`scripts/prompt-refs-check.mjs`（零参主程序 · `README` 域 = `thincoder-core/prompts/**` + `tool-docs/**`）实存，AGENTS.md「prompt ∥ doc face — document references (baseline is already red: keep the hit count from rising)」与判据 #4 的「基线已红，只要求不使命中数上升」同义。该检查的提示词域含本批改动档，判据 #4 有效 |
| 2 | 🔵 | Accepted | 判据 #1/#2 仍为在场锚（`doc_check(mode:"gate")` PASS + `read` 回读 / `grep -l "先手"`），但本交付物即「检查单第 3 段新增一句规则文本」，无运行期行为可验：`docs/core/design/AGENT-LOOP.md` §7.3「检查单与输出形态」明写「**输出形态不做代码层强制**：Harness 不校验四段结构…也不对无效输出重试」。在场锚是本交付物可用的验收形态，不构成缺口 |
| 3 | 🔵 | Accepted | 新增规则文本不含 `.md` 档名与 `§N`：`planning-next-moves.md` 现文仅第 2 段含 `repo_graph`（工具名），设计 §2.1 拟插入句用 `repo_graph` / `grep` / `glob`（皆工具名，非档名非节号），不触发 `prompt-refs-check.mjs` 的 J1/J2/J3 三式，与判据 #4 的「不使命中数上升」自洽 |

判据 2 复核：设计拟改两处落点实存 —— `thincoder-core/prompts/planning-next-moves.md` 第 5 行「3. **下一动作**：列 1–3 个具体工具交付动作；已裁定不得改成重新提方案或再次选择。」与 `docs/core/design/AGENT-LOOP.md` §7.3「检查单与输出形态」条，均可做，无挡路项。
判据 4 复核：设计只修订既有 `planning-next-moves.md`（AGENT-LOOP.md §7.3 已声明其为「检查单单源」）与既有设计档 §7.3，不另立新档，无覆盖重合。
批档 §2 自检四件齐备：机读清单（两列 `| 档 | 分拆方案 |` · 一路径一列）、督查证据行（「B 类：无外部面」）、现成件三答、集成 delta。轮次 1 的 #3–#6 记录缺口已闭合。

VERDICT: pass
计数：🔴 0 · 🟡 0 · 🔵 3

### 轮次 4（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔵 | Accepted | 判据 2 落点复核仍成立：`thincoder-core/prompts/planning-next-moves.md` 第 5 行「3. **下一动作**：列 1–3 个具体工具交付动作；已裁定不得改成重新提方案或再次选择。」与 `docs/core/design/AGENT-LOOP.md` §7.3「检查单与输出形态」条（「检查单单源为 `thincoder-core/prompts/planning-next-moves.md`」）均可做，无挡路项 |
| 2 | 🔵 | Accepted | 验收判据 #2 为可失败检查：`grep -l "先手" planning-next-moves.md planning-prompt.mjs` 当前在 `planning-next-moves.md` 零命中、只在 `thincoder-core/agent/planning-prompt.mjs` 的「`["repo_graph", "结构/归属/定位/上下游/影响面——先手；可全工作区查，不必先知道在哪个子项目"]`」命中；设计 §2.2 拟复用该「先手」措辞后两处同现，检查由红转绿，判据有效 |
| 3 | 🔵 | Accepted | 验收判据 #4 的修法复核成立：`scripts/prompt-refs-check.mjs` 实存，其 `PROMPT_DIRS = ["thincoder-core/prompts", "thincoder-core/tool-docs"]` 含本批改动档；设计 §2.1 拟插入句只用工具名（`repo_graph` / `grep` / `glob`），不含 `.md` 档名与 `§N`，不触发 J1/J2/J3，与「不使命中数上升」自洽 |
| 4 | 🔵 | Accepted | 判据 4 复核无覆盖重合：设计只修订既有单源档 `planning-next-moves.md` 与既有设计档 `AGENT-LOOP.md` §7.3，不另立新档 |

doc_check 复核：`doc_check(mode:"report", docs=["thincoder-core/prompts/planning-next-moves.md","docs/core/design/AGENT-LOOP.md"])` → `DOC-CHECK GATE: PASS`。
批档 §2 自检四件齐备：机读清单（两列 `| 档 | 分拆方案 |` · 一路径一列）、督查证据行（「B 类：无外部面」）、现成件三答、集成 delta。
本轮新提无：验收判据四条均可执行、已逐条实存复核；无未决 🔴。

VERDICT: pass
计数：🔴 0 · 🟡 0 · 🔵 4

### 轮次 5（主 agent）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔵 | 已修 | 设计称「检查单无一句话拦它」与盘上不符 —— 第 2 段已有次序句；已改写 §1 根因（缺口缩到第 3 段） |
| 2 | 🟡 | 已修 | 验收判据 1/2/4 不可执行；已改为 `doc_check(gate)` + `grep` 同现 + `prompt-refs-check.mjs` |
| 3 | 🟡 | 已修 | §2 机读清单非声明形态；已改为 `**受影响文件（机读清单）**` + 两列表 |
| 4 | 🟡 | 已修 | §2 缺督查证据行；已补「B 类：无外部面」 |
| 5 | 🟡 | 已修 | §2 缺现成件三答；已补 existing/none found/unusable |
| 6 | 🟡 | 已修 | §2 缺集成 delta；已补 |

结论：通过


| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | 已修 | 验收 #4 点名的 `node --test test/integration/planning-*.test.mjs` 零匹配空过；已改为 `node scripts/prompt-refs-check.mjs` |

结论：通过


| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔵 | 不改（判词不挡） | §2.3 沿用的用户裁定为设计自述；本交付物即文本增补、无新机制，尺度一致 |

结论：通过（复核确认判据 1/2/4 均可执行、落点实存、无覆盖重合）

## §4 用户批准（主 agent）

## 4. 用户批准（主 agent）

用户于 2026-12-04 就「规划步下一动作先 grep 再 repo_graph」这一缺陷明示裁定：**「改」**。即批准在检查单补工具次序规则、使 `repo_graph` 成为定位/结构问题的起手工具。

后续用户以 `改` 一词确认执行（AUTO 模式，工具调用自动批准）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 5. 实施记录（主 agent）

两处文本增补，无代码机制改动：

1. `thincoder-core/prompts/planning-next-moves.md` 第 3 段「下一动作」：在「列 1–3 个具体工具交付动作」之后插入 —— 「定位与结构问题以 `repo_graph` **起手**（结构/归属/定位/上下游/影响面），字面词定位才用 `grep`/`glob` —— `repo_graph` 是先手，不是 grep 之后的补充」。
2. `docs/core/design/AGENT-LOOP.md` §7.3「检查单与输出形态」条：补「**下一动作段规定工具次序：定位与结构问题（结构/归属/定位/上下游/影响面）以 `repo_graph` 起手，字面词定位才用 `grep`/`glob`，`repo_graph` 是先手而非 grep 之后的补充**（与「场景提示与工具面」的 `TOOL_ROUTING` 一行「先手」同词同义）」。

**验证读数**：
- `doc_check(mode:"gate")` 三档（含本批档）→ **PASS**。
- 验收 #2 `grep "先手"`：两处同现（`planning-next-moves.md:5`、`planning-prompt.mjs:100`）。
- 验收 #4 `node scripts/prompt-refs-check.mjs`：改动前基线 **21** 命中，改动后仍 **21**（不高升）；命令本身基线红（阈值 0），按 AGENTS.md 只要求命中数不上升。
- 本批为提示词文本改动，无新代码机制；`AGENT-LOOP.md` §7.3 明写「输出形态不做代码层强制」，故无运行期行为面需单测覆盖。

**未做**：未改 `TOOL_ROUTING`、未改 `TRIGGER_REASONS`、未新增测试、未改代码。

## §6 验证与收口（父代理）

## 6. 验证与收口（父代理）

**交付**：规划步检查单第 3 段新增工具次序规则 + 设计档 §7.3 同条登记。两处文本增补，无代码机制。

**验收对照**：
1. ✅ 第 3 段含次序规则 —— `doc_check(gate)` PASS + 落盘回读。
2. ✅ 与「先手」同词同义 —— `grep "先手"` 两处同现。
3. ✅ `doc_check(mode:"gate")` 三档 PASS。
4. ✅ `prompt-refs-check.mjs` 命中数 21→21 未上升。

**未跑全量集成**：`not integration-test verified — the parent-side closeout run is the only integration-test run.`

**本批性质**：纯提示词文本改动，无新代码机制、无新配置键、无新测试。

**遗留**：本批改动未提交（工作树状态）；用户对「是否提交」另行裁定。
