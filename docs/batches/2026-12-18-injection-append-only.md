# 2026-12-18 · 注入落线 · prompt append-only
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-18 · 来源 = 用户 2026-12-18 裁定（回答方案 A）：不按模型分开关，「要开都开」——问题与模型无关，是 Basalt 类引擎对严格续接的要求；把 A 段 turnBlock、B 段 pendingInject、planning prompt 三类临时注入落进 agent.history，使 prompt append-only，让 starts_with(live) 通过。
> 台账 = #325「注入落线 · prompt append-only」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-18
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = a9b2acf285308a3afebbd9d607345991e112b1ad
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**目的与代价链**：Basalt 等严格续接引擎按 token id 逐段比对 prompt 与 live（`starts_with(live)`）；thincoder 的尾部注入（A 段块 ∥ B 段 ∥ planning prompt）不落 `agent.history` ⇒ 下一轮同位置换成 assistant 回声，分叉点 = 上轮末条临时消息的起点（实测 `150893 of 151184 held`）。修法 = **落线**：装配时把尾部写进机读线最后一个轮元素（append-only）；代价 = 旧状态块与一次性提醒留在历史（每模型轮 ~99 token）。

**本条**：① `context-push.mjs` 新增 `commitTailMessages`；`assembleRequestMessages` 尾部改为落线（A 块按文本去重 `_committedTurnBlock`；B 段落线后清待发队；尾部消息带 `transient: true`）；② `planning-runner.mjs` 规划 prompt 落线；③ `context.mjs#applyCompression`、`session-lifecycle.mjs` 两处复位 `_committedTurnBlock`；④ 判据：`isSessionHeadAnchor` / `isRealUserMsg` 排 transient 与 `[Planning next moves`；`extractLastRealUserGoal` 加 `Planning next moves` 前缀与 transient 跳过；⑤ `token-window.mjs#faceEstimate` 从 inject 扣掉已落线块（避免双算）。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-core/context-push.mjs | — |
| thincoder-core/agent/planning-runner.mjs | — |
| thincoder-core/context.mjs | — |
| thincoder-core/agent.mjs | — |
| thincoder-core/session-lifecycle.mjs | — |
| thincoder-core/history-window.mjs | — |
| thincoder-core/agent/planning-prompt.mjs | — |
| thincoder-core/token-window.mjs | — |
```

**验收**：定向集成用例 39/39 通过；doc_check gate PASS；新语义下更新的旧断言（65-1/65-2/15-2/15-3/67-2）与 RTM 同步。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | 需求档落后于用户已裁定方向：`docs/core/requirements/CONTEXT-COMPACTION.md` §5「机读线上不出现由机制合成的任何消息：没有状态行、没有摘要式副本、没有截断重写」∥「「不出现」约束的是新写入」——而 #325 把机制尾部（A 块 ∥ B 段 ∥ 规划 prompt）落进机读线（`thincoder-core/context-push.mjs` 的 `commitTailMessages`；`test/rtm/loop.md` 15-2「#325 落线后这两条提醒随历史留在机读线上」∥ 67-2「#325 起 A 段块落线进该轮」）。裁定源 = 批档 §4「用户 2026-12-18 裁定（回答方案 A）」。修法 = 更新需求档 §5（为落线的 transient 尾部消息立例外），不回滚实现 |
| 2 | 🟡 | New | 设计档自相矛盾：`docs/core/design/CONTEXT-COMPACTION.md` §10「`agent._pendingInject` 在回合结束时清空、不是每次 `chat` 返回处」vs 同档 §1 装配线「**B 的清空时机 = 落线那一刻**（#325）」——同一机制两个清空时机，§10 那句是本批漏改的旧文 |
| 3 | 🟡 | New | `docs/core/design/AGENT-LOOP-ASYNC-POOL.md` §8.6「投递物进 B 段（`thincoder-core/context-push.mjs` 的 `pushInject`），回合收尾即离场」与域文本存活期论述滞后于落线机制——`test/rtm/loop.md` 65-1 已按新语义断言「第 2 个请求体里三族仍带本族基座句（#325 落线后随历史留在请求里）」；该档注入面单源已让渡 CONTEXT-COMPACTION §1.1，补一句同步即可 |
| 4 | 🟡 | New | 旧「注入不落线」断言注释三处未随 #325 更新：`thincoder-core/context-push.mjs` 头注「注入一条都不落 `agent.history`」∥ `thincoder-core/agent.mjs`「三段都不落 `agent.history`——线上每条都是真的用户输入 ∥ 模型回复 ∥ 工具结果」（紧邻的 `_committedTurnBlock` 行注释自证已落线）∥ `thincoder-core/session.mjs`「注入不在线上（机读线上只有真实对话）」——行为正确、陈述反向，误导下一个读者 |
| 5 | 🟡 | New | 规划 prompt 落线未带 `transient: true`：`thincoder-core/agent/planning-runner.mjs`「const planningMessage = { role: "user", content: promptMsg }」，而设计档 §1.1「注入的落线」写「规划 prompt 在**发出时落线**——写进机读线最后一个轮元素的 `messages`（`transient: true`）」。可观察后果：`thincoder-core/agent/turn-tool-process.mjs` 的 `toolSliceOf` 只跳 `transient`，回合中段的规划 prompt 会进人读 `toolProcess` 副本；三处判据（`isSessionHeadAnchor` ∥ `isRealUserMsg` ∥ `extractLastRealUserGoal`）因此要靠 `[Planning next moves` 前缀补偿。补上该标记即恢复不变量（发送前 `stripLocalMessageFields` 会剥掉，线上无感） |
| 6 | 🟡 | New | `test/rtm/loop.md` 56-1「`agent.history` 末尾仍是对话最后一条」未随 #325 同步（批验收的同步清单 = 65-1 ∥ 65-2 ∥ 15-2 ∥ 15-3 ∥ 67-2，不含 56-1）——落线之后任何一次装配都会让轮元素尾部是机制消息；用例现仍绿（39/39），疑为读取时点恰好避开，措辞需核后更新 |
| 7 | 🟡 | New | §6 在收口步骤之前已有正文（批档 §6「验证读数（2026-12-18 实跑）」段）——§6 正文只属于收口，留什么由收口定 |

VERDICT: changes-required
计数：🔴 1 · 🟡 6 · 🔵 0

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | 需求档 §5「机读线上不出现由机制合成的任何消息……——唯一例外是注入尾部落线（2026-12-18 用户裁定，#325）」；§4「发出时随 A 段块落线（2026-12-18 用户裁定，#325，§5）」 |
| 2 | 🟡 | Fixed | 设计档 §10「`agent._pendingInject` 在落线那一刻清空（发出时，§1「注入的落线」；已落线的留在历史里）、不是每次 `chat` 返回处」——与 §1「B 的清空时机 = 落线那一刻（#325）」同口径 |
| 3 | 🟡 | Fixed | AGENT-LOOP-ASYNC-POOL.md §8.6「投递物进 B 段……发出时落线进机读线（#325；待发队随即清空，内容随线留在历史里，单源 = CONTEXT-COMPACTION §1「注入的落线」）」 |
| 4 | 🟡 | Fixed | 三处点名落点均已改：context-push.mjs 头注「A 段块 ∥ B 段 ∥ 规划 prompt 在发出时落线进机读线（#325 `commitTailMessages`）」∥ agent.mjs「C 不落线；A ∥ B 在发出时经 `commitTailMessages` 落线（#325……）」∥ session.mjs「已落线的注入（#325）与旧槽带回的注入都带 `transient` 标记 ⇒……按原样装回」 |
| 5 | 🟡 | Fixed | planning-runner.mjs「const planningMessage = { role: "user", content: promptMsg, transient: true }」，随后 `commitTailMessages(agent, [planningMessage])` |
| 6 | 🟡 | Fixed | test/rtm/loop.md 56-1「`agent.history` 末尾是已落线的注入尾（#325：A 段块 ∥ B 段，`transient` 标记），对话本体未变」；15-2 ∥ 67-2 ∥ 65-1 同步在场 |
| 7 | 🟡 | Unfixed | 批档 §6「验证读数（2026-12-18 实跑）」段仍在收口步骤之前——留什么由收口定（🟡 可选，不阻断） |
| 8 | 🔵 | New | 同类陈旧注释残留两处（第 4 条同一机制、未点名档）：turn-loop.mjs 中断占位段「（§1.1 注入三段：机制合成的消息一条都不落 `agent.history`）」∥ skill.mjs「不扫机读线——注入不在线上」（该处仅指 C 段，措辞欠精确）——建议随下次触档顺手校正，非必修 |

VERDICT: pass
计数：🔴 0 · 🟡 1（可选，#7）· 🔵 1（#8）——第 1–6 条 Fixed，第 7 条 Unfixed（可选），第 8 条 New（风格）

### 轮次 3（主 agent）

评审（代码轨 · 主 agent 代记 · 两轮）：

**轮 1（changes-required → 修复）**：7 条发现逐条核实——6 条成立（需求 §5 例外缺失 ∥ 设计 §10 与 §1 矛盾 ∥ 异步池 §8.6 陈旧 ∥ 4 处代码头注陈旧 ∥ planning prompt 缺 transient ∥ RTM 56-1 陈旧），1 条不处置（§6 先于收口有正文 = 普通模式代记惯例、读数实跑）；另核出设计档 §6.1 三处「回注块不落机读线」同类陈旧，一并修。修复：需求 §4/§5 两条 + §10 前提及、设计档 4 处、异步池 §8.6、context-push/agent/session/digest-budget 头注、planning-runner 头注 + `transient: true`、RTM 56-1。验证：定向 12 档测试 35/35 绿 ∥ `doc_check gate` PASS。

**轮 2（核验修复主张）**：

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🔴 | Fixed | 需求 §5「唯一例外是注入尾部落线（2026-12-18 用户裁定，#325）」在场 |
| 2 | 🟡 | Fixed | 设计 §10「落线那一刻清空」与 §1 同口径 |
| 3 | 🟡 | Fixed | 异步池 §8.6「发出时落线进机读线……单源 = CONTEXT-COMPACTION §1」 |
| 4 | 🟡 | Fixed | context-push ∥ agent.mjs ∥ session.mjs 三处头注已改 |
| 5 | 🟡 | Fixed | planning-runner `transient: true` 在场 |
| 6 | 🟡 | Fixed | RTM 56-1 已同步 |
| 7 | 🟡 | 不处置 | §6 时机 = 普通模式代记惯例，评审亦判不阻断 |
| 8 | 🔵 | 记遗留 | turn-loop.mjs 中断占位段 ∥ skill.mjs「注入不在线上」两处注释残留——评审明示非必修，随下次触档校正 |

VERDICT: pass
（计数：轮 1 = 1 红 6 黄 1 不处置 → 全修；轮 2 = 6 Fixed ∥ 1 不处置 ∥ 1 遗留）

## §4 用户批准（主 agent）

用户 2026-12-18 裁定（回答方案 A）：不按模型分开关，全量做——「问题跟模型无关，是跟 basalt 框架相关」。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



2026-12-18（主 agent）：按 §2 开工——八份代码 + 设计档 CONTEXT-COMPACTION §1/§10 + 四份测试 + RTM 三条同步落盘。
- context-push: 新增 commitTailMessages；assembleRequestMessages 尾部改为落线（A 块文本去重、B 段清空待发队）。
- planning-runner: 规划 prompt 落线。
- 其它六档：复位、判据、计量。

修复轮（2026-12-18，收口评审驱动）：需求档 CONTEXT-COMPACTION §4/§5 补「注入尾部落线」例外（用户裁定 2026-12-18）；设计档 CONTEXT-COMPACTION §6.1 三处 ∥ §10 一处、AGENT-LOOP-ASYNC-POOL §8.6 一处同步；context-push.mjs ∥ agent.mjs ∥ session.mjs ∥ digest-budget.mjs ∥ planning-runner.mjs 五处头注收正；planning-runner.mjs 规划 prompt 补 `transient: true`（与 A/B 段落线同形）；test/rtm/loop.md 56-1 同步。验证：定向 12 档测试 35/35 绿（exit 0）∥ `doc_check gate` PASS（4 档改动区间）。

## §6 验证与收口（父代理）

验证读数（2026-12-18 实跑）：12 份相关集成用例（compaction-work-state-block ∥ context-caps-config ∥ context-overflow-guard ∥ context-percent-calibrated ∥ context-window-derivation ∥ deepseek-echo-full-history ∥ doc-injection-authority-slots ∥ provider-origin-guard ∥ review-standards-injection ∥ turn-history-projection ∥ auto-turn-domain-lifetime ∥ empty-response-retry）→ tests 39 / pass 39 / fail 0。doc_check gate → PASS。
未做：真实 pro5000x2 流量复测（等 xinbo 侧同口径看命中率是否脱离 85230）→ unverified。

复测二（2026-12-18 16:33 UTC，xinbo 侧）：加权命中 86.7% / 平均 79.8%；s2 98.2%、s5 98.0%、s6 68.1%（last 207787/207783c=100.0%）、s14 12.7%（老进程未重启）。`not continued` 行仍在，但 reuse ≈ 全量（207783/207787、702728/704419）→ 分叉只剩尾部 ~4 token。

本机 trace 对 207787 那一对（1636→1637）核对：messages 逐字相同（各 82 条）、finishReason 均 tool_calls、无 error —— 4 token 尾差来源未定（unverified）。不追到 0；若要追，需 xinbo 侧给出分叉点前 5–10 个 token 的解码原文。

收口评审遗留（轮 2 #8）：`thincoder-core/agent/turn-loop.mjs` 中断占位段注释「机制合成的消息一条都不落 `agent.history`」∥ `thincoder-core/agent-tools/skill.mjs`「不扫机读线——注入不在线上」两处措辞陈旧——评审明示非必修，随下次触档校正。digest-budget 行为备注：注入落线会动线尾 ⇒ 预算窗口在每次发出后复位（等价于「已发出过一次请求」），单条 ≤64K 的约束面不变；跨窗口累计语义随 #325 变化，如实记账。
