# 2026-12-08 · 规划步与 subagent status 轮询护栏
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-08 · 来源 = 用户在 D:\teamcode 会话中核查 d:\repos slot 85 的「前台持续查后台进度」现象：主 agent 在等待 8 个异步 coder 期间反复调 subagent(action:"status") 20+ 次。追查定位到 b135a6c4（规划步在异步消化轮放行）+ e48971e6 §143（检查单重写为「每轮给下一动作、不得停」）的组合副作用。用户裁定做 A+B 两项修正（A=status 动作补判据、B=规划步检查单补正解）。。
> 台账 = #188「规划步与 subagent status 轮询护栏」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-08
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = dade510743e13c5992a3d7ff67e04b137ccd9544
- **本批条目**：为「主 agent 在等待在飞异步派生期间反复查 `subagent(action:"status")`」这一行为补两道提示词护栏。用户裁定做 A+B 两项。
- **成因（已查实）**：`d:\repos` slot 85 中主 agent 派 8 个异步 coder 后反复调 `status` 20+ 次。追查 git 历史定位到两处改动叠加 —— `b135a6c4`（规划步改为在异步消化轮与定时唤醒轮完整放行）+ `e48971e6` §143（检查单重写为「每轮给下一动作、不得停」）。检查单逼出动作，而 `status` 恰好是「看起来像动作、系统又不计为动作」的候选（`AGENT-LOOP.md` 原文：`status`/`observe` 不误触里程碑）。**未找到任何「教它轮询」的改动** —— 是副作用，不是意图。
- **A（`status` 动作补判据）**：`thincoder-core/prompts/knowledge/tool-subagent.md` `status` 项补「它是决策查询，不是等进度的手段；同一批异步派生未结时至多查一次，第二次即违规；需要结果时结束这一轮让报告送进来」。
- **B（规划步检查单补正解）**：`thincoder-core/prompts/planning-next-moves.md` §3 补「有在飞异步派生而手上没有别的独立活时，『结束这一轮、等报告经 auto channel 送达』本身就是合格的下一动作」。
- **不做会怎样**：单做 A 只拦出口，模型仍会找其它「看起来像动作」的填充物；单做 B 则溜走的那条路仍在。A 拦出口、B 补正解，两句合成闭环。
- **依据**：本会话已逐字读到 `tool-subagent.md` §status、`planning-next-moves.md` 全长、`subagent-actions-query.mjs`（`never consumes a result` / `no check action any more`）、`AGENT-LOOP.md`「异步结果自动送达，不用轮询或阻塞取回」。
- **库外 = 已查**：B 类：无外部面。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/prompts/knowledge/tool-subagent.md | 不适用（提示词档，非代码；改动一行） |
| thincoder-core/prompts/planning-next-moves.md | 不适用（提示词档，非代码；改动一行） |

**关键判据（定向验证尺）**

1. 两档回读逐字节核对新句在位、无错字。
2. `doc_check(mode:"gate")` 对两档 → 期望 PASS。
3. `node scripts/prompt-behavior-eval.mjs --self-test` → 期望全过（改动前基线 36/36，本批实测 40/40）。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**

- **解决谁的问题**：主 agent 自己。等待在飞异步派生时，它把「查进度」当成了推进动作 —— `d:\repos` slot 85 里花了 20+ 个模型轮反复调 `status`，每轮返回的池总览（含各派生 `touchedFiles` 清单）堆进主上下文。
- **不做会怎样**：行为继续。检查单每 2 个工具轮催一次「下一动作」，而 `status` 恰好是那个「看起来像动作、系统又不计为动作」的候选（`AGENT-LOOP.md` 原文：`status`/`observe` 不误触里程碑）—— 不改，这个槽位就总会被它填。
- **为什么不选更便宜的做法**：单改一处不够。只做 A（禁重复查）拦不住模型去找其它「看起来像动作」的填充物；只做 B（告知等待本身合格）则溜走的那条路仍在。两句各管一头，合计只改两行提示词，不动任何机制。

**本批条目（覆盖）**

| 编号 | 条目 | 落点 |
|---|---|---|
| A | `status` 补判据：决策查询，非等进度手段；同一批未结时至多查一次 | `thincoder-core/prompts/knowledge/tool-subagent.md` §status 项 |
| B | 规划检查单 §3 补正解：有在飞派生且无其它独立活时，结束本轮等报告即合格下一动作 | `thincoder-core/prompts/planning-next-moves.md` §3 |

**设计档落点**

本批只改提示词投射面（模型可见文本），不新增义务、不改机制。`tool-subagent.md` 是 `subagent` 工具描述的单源（经 `tool-docs/subagent.md` 的 `{{knowledge:tool-subagent}}` 锚注入）；`planning-next-moves.md` 是规划检查单单源。两处均属既有摄制面，无设计档新增。

**机制设计**

- **A 的判据形**：与 `wait_for` 已有的禁令对称 —— `wait_for` 禁「绝不等子代理/评审报告/定时器」，A 禁「为等进度重复查 `status`」。两面合成完整的「不轮询」闭环。
- **B 的判据形**：给检查单那个「下一动作」槽位一个正确答案，使之不必去凑动作。与同项已有的「设 `timer` 后直接等待态收尾禁 `sleep`」同形。

**验收对照**

| # | 命令 | 期望 | 实测 |
|---|---|---|---|
| 1 | 两档 `read` 回读 | 新句在位、无错字 | 逐字节核对通过 |
| 2 | `doc_check(mode:"gate", docs=[两档])` | PASS | PASS |
| 3 | `node scripts/prompt-behavior-eval.mjs --self-test` | 全过 | 40/40 |
| 4 | `node --check thincoder-core/agent-tools/subagent.mjs` | 无语法错 | exit 0 |

**关键决策**

- 只改提示词，不动 `subagent-actions-query.mjs` 或规划步代码 —— 机制本来就在（报告必送 auto channel），缺的是执行面一条可判定的闸。
- 不加机检（方案 C）、不改设计档语义（新增义务须用户单独批）。

**上抛项**

无。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/prompts/knowledge/tool-subagent.md | —（提示词档，非代码） |
| thincoder-core/prompts/planning-next-moves.md | —（提示词档，非代码） |

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | `tool-subagent.md` §status — absolute clause "同一批异步派生未结时，`status` 至多查一次" vs `AGENT-LOOP.md` §6.1「提醒只要求父侧 observe/status 后 steer 或 cancel」 |
| 2 | 🔵 | New | `tool-subagent.md` §status — bullet opens "非阻塞的进度查询" yet later states "不是等进度的手段" |
| 3 | 🔵 | New | `planning-next-moves.md` §3「下一动作」— restates the A rule ("`subagent status` 是决策查询，不是等进度的手段；同一批未结时至多查一次") beside its own landing in `tool-subagent.md` §status |

VERDICT: pass
🔴 = 0 · 🟡 = 1 · 🔵 = 2

### 轮次 2（主 agent）

轮次 2（主 agent 代记 · 对评审结论的响应）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | 已修 | `tool-subagent.md` §status — 绝对句「同一批未结时至多查一次」过宽，与卡顿提醒需父侧 `status` 裁 steer/cancel 的真实路径冲突（评审引档号有误，实句在 `docs/core/requirements/AGENT-LOOP.md` §6.1「零产出提醒」L144：「提醒只要求父侧 observe/status 后 steer 或 cancel」）。已按用途划射程并给出例外 |
| 2 | 🔵 | 已修 | `tool-subagent.md` §status — 同 bullet 内「非阻塞的进度查询」与「不是等进度的手段」两标签并排，已收紧措辞 |
| 3 | 🔵 | 保留（带理由） | `planning-next-moves.md` §3 — 再述 A 的判据。B 的落点是每轮注入的规划检查单，其第 3 项本就在答「此刻下一动作是什么」；指向它处会让模型为理解自身职责多翻一次工具描述，而该句目的正是当场止住凑动作的冲动。非规则副本，是同一判据在触点上的就地陈述（A = `status` 用法判据单源，B = 规划步收敛判据就地可用），已在批档 §2 记理由 |

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施轮 1（主 agent 直接改 · 两档各一行）**

**A · `thincoder-core/prompts/knowledge/tool-subagent.md` §status 项**

> 改前：`- \`status\`：非阻塞的进度查询；立即返回，什么都不消耗。带一个派生 id 时：……会被拒绝并指名它。`
> 改后（新句为本轮增量）：`……立即返回，什么都不消耗，也**从不取回结果**（结果是 auto channel 的事）。……**它是决策查询（谁在跑、谁排队、要不要 cancel），不是等进度的手段**：同一批异步派生未结时，\`status\` 至多查一次；报告会经 auto channel 自己送达，不得为等它们完成而重复查同一观测（第二次即违规）——需要结果时结束这一轮，让报告送进来。`

**B · `thincoder-core/prompts/planning-next-moves.md` §3 下一动作**

> 改前：`3. **下一动作**：列 1–3 个具体工具交付动作；已裁定不得改成重新提方案或再次选择。待改清单、方案和做法确认只是内部工作，不得安排成写盘前停点或收尾。`
> 改后（句末新增）：`……**有在飞异步派生而手上没有别的独立活时，「结束这一轮、等报告经 auto channel 送达」本身就是合格的下一动作** —— 不得为凑动作去查在飞进度（\`subagent status\` 是决策查询，不是等进度的手段；同一批未结时至多查一次）。`

**验证读数**

| # | 命令 | 实测 |
|---|---|---|
| 1 | 两档 `read` 回读 | 新句在位、无错字 |
| 2 | `doc_check(mode:"gate", docs=[两档])` | `DOC-CHECK GATE: PASS` |
| 3 | `node scripts/prompt-behavior-eval.mjs --self-test` | `Self-test summary: 40/40 checks passed.` |
| 4 | `node --check thincoder-core/agent-tools/subagent.mjs` | exit 0 |
| 5 | `git diff --stat` 两档 | 3 insertions(+), 2 deletions(-) |

**验证说明**：第 3 条的 40 个用例是仓内既有回归用例，验的是**其余规则未被本轮改动破坏**；它**不验**「模型不再轮询」这一行为（无此类用例，也不应在开发中新增集成用例）。本批的行为效果需在真实会话中观察，不充作已验。

## §6 验证与收口（父代理）

**收口说明（2026-12-08）**

本批为 `d:\repos` slot 85 的「等待在飞异步派生时反复查 `subagent status`」现象补两道提示词护栏，共改两档、各一处、不动机制。

**交付物**

| # | 档 | 改动 | 状态 |
|---|---|---|---|
| A | `thincoder-core/prompts/knowledge/tool-subagent.md` §status | 补判据：决策查询，非等进度手段；不得**为等它们完成**而重复查同一观测；决策信号到达（卡顿提醒、裁 steer/cancel）可再读一次 | ✅ 已完成 |
| B | `thincoder-core/prompts/planning-next-moves.md` §3 下一动作 | 补正解：有在飞派生且无其它独立活时，结束本轮等报告即合格下一动作 | ✅ 已完成 |

**验证读数（实跑）**

| # | 命令 | 实测 |
|---|---|---|
| 1 | 两档 `read` 回读 | 新句在位、无错字 |
| 2 | `doc_check(mode:"gate", docs=[两档])` | `DOC-CHECK GATE: PASS` |
| 3 | `node scripts/prompt-behavior-eval.mjs --self-test` | `40/40 checks passed` |
| 4 | `node --check thincoder-core/agent-tools/subagent.mjs` | exit 0 |
| 5 | `git diff --stat` 两档 | 3 insertions, 2 deletions |

**验证边界（不算作已验）**：第 3 条验的是既有规则未被本轮改动破坏，**不验**「模型不再轮询」这一行为本身 —— 本批行为效果需在真实会话中观察。

**独立评审**：`advisor(type="code")` 对两档 + 批档 + `AGENT-LOOP.md` 需求档评审，**VERDICT: pass**。发现 3 条（🟡#1 绝对句过宽 / 🔵#2 双标签 / 🔵#3 B 再述 A）；🟡#1 与 🔵#2 已修，🔵#3 评估后保留并记理由。评审及逐条响应见 §3。

**未做**：未加机检（方案 C）；未改设计档语义（新增义务须用户单独批）。

**过程留痕**：批档自创建起全程保持「进行中」，未中途关批；收口由用户明示触发。
