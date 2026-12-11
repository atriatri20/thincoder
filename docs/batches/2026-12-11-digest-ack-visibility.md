# 2026-12-11 · 消化账务可见性（已投递态判别 ∥ 账目要求行轮内续挂）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-11 · 来源 = 用户报告 D:\repos 会话的异步消化轮把已送达的评审报告判成「摘要仍在送达途中」，据其会话 `4711d71c…json.86` 实测：报告 03:42:18 已首投、模型 03:42:49 查 `subagent status` 得 `awaiting-digest ∥ attempts:0`、03:42:58 据此结束本轮且零 `[digest-ack`，整轮 45.3 秒空转后触发 idle 升级、报告二次投递。。
> 台账 = #213「消化账务可见性（已投递态判别 ∥ 账目要求行轮内续挂）」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：进行中
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 35e1725412ce45a29bc31e48bea214e0a1a58ca3
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

- 用户裁定（2026-12-11）：「如果#3是需要做的，那就这批一起做掉」——#1（拆已投递态）∥ #2（status 面补已投递信息）∥ #3（账目要求行续挂）三件同批做完。
- 故障现场（`D:\repos` 会话 `4711d71c…json.86` 实测）：03:42:18.253 advisor #1 done → 03:42:18.254 消化轮 start → 03:42:18.315 报告首投注入 → 03:42:49.978 模型查 `subagent status` 得 `{state:"awaiting-digest",attempts:0}` → 03:42:58.496 据此答「摘要仍在送达途中」结束本轮，全轮零 `[digest-ack` → 03:43:03.538 收尾 `unsettled:1`（45.3 秒空转）→ idle 升级、报告二次投递。
- 根因三条（本批逐条治）：① `unsettledRows` 把「在途未投递」与「已投递未判」合并成同一个 `awaiting-digest`，status 面无字段可分辨；② 已投递条在 status 面不给 preview——模型看不到「报告已在我上下文里」；③ 账目要求行是 B 段一次性事件（`post-turn` 按 `_sentInjectRefs` 在首个工具批收尾即剔除），只活第一个请求；失败会话里模型先做了几轮工具，到查 status 时提示早已离场。另查出要求行文本自称「deferred 会 delivered again in the next system turn」，与 §9.1「推迟不触发第二次投递」逐字相悖——机制早已废止重投，文本还在承诺。
- 授权口径：普通模式，主 agent 直接写；改动面 = 核消化账务三档 + 文本单源一处 + 需求/设计抄写面；新增一份本批单测（跟批档走、收口删）。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

目的与代价链：解决「模型把已送达的评审报告判成还在路上」——代价是整轮空转（本例 45.3 秒 + 一次完整模型调用）+ 报告二次投递 + 台账假故障。不做的后果：只要模型在消化轮里先做工具、后查 status，就必然撞上这个合并态；提示词层无力防——它读到的状态词就是这么写的。

本批条目（三件，共用一个事实源）：

1. **拆状态词**（#1）：`digest-account.mjs` `unsettledRows` 单点——`_daDelivered === true` 的条 state 改 `awaiting-ack`（已投递待签收），未投递条仍 `awaiting-digest`；`unaccounted` ∥ `unsettled` 不变。单点改、三端读面（CLI ∥ VSC ∥ 桌面经 `unsettledCount`，status 面经 `unsettledRow` ∥ `unsettledRows`）同时受益。
2. **已投递条携 preview**（#2）：`awaiting-ack` 行附 `preview`（≤400 字符，同升级账本行的现成帽）——preview 就是报告开头本身，模型据此看见「内容已在我上下文里」，不是还在途。`report` 在销账/升级前不释放（`releaseChildHold` 只释 `childAgent`），取值现成。
3. **要求行续挂整个消化轮**（#3）：`run-start.mjs` 在会话态消化轮写 `agent._digestAccountRound`（每 run 无条件重写、单一写者）；`post-turn.mjs` 读该旗标，仍开账 ⇒ 按容器现算未签收 id 清单重投要求行——每个工具批收尾补一条，下一个请求即在场；签收后（容器清空）自然停。要求行文本同步改掉那句假承诺，并补「报告已在上面，不要重取」。

设计档落点：`AGENT-LOOP-ASYNC-POOL.md` §8.2（要求行在场范围与文本）∥ §8.4（状态字典加 `awaiting-ack` ∥ preview）∥ §8.6 末行（「同轮注入」改为「域文本只活首请求、要求行活整个消化轮」）∥ §5.1（status 面一句）。需求落点：`AGENT-LOOP.md` §4.3 补一段 ∥ §8 验收补第 11 条。

验收对照：三件各有定向断言——状态词可分辨 ∥ preview 在场 ∥ 第二个请求体仍带要求行；回归面 = `digest-empty-round.test.mjs`（投递恒一次不变——要求行不含报告标记、`pushInject` 不落人读线，计数不动）∥ `auto-turn-domain-lifetime.test.mjs`（只钉域文本基座、不钉要求行，不触）。

关键决策：① 不新增 A 段格位——`INJECT_SLOTS` 是闭集，为一句话开一格牵压缩设计档与三端；`post-turn` 重投有现成先例（`designTurnReminder` ∥ `evaluateWebSearchNudge` 同点同形）。② 旗标住 agent 字段不落槽——每 run 由 `deliverSettledAsync` 无条件重写，续跑段同判，无持久化需求。③ 要求行重投不算重投报告——它只含 id 清单不含报告正文，「同一报告只投一次」的用例 18-1 ∥ 18-2 计数不触。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/agent/digest-account.mjs | — |
| thincoder-core/agent/run-start.mjs | — |
| thincoder-core/agent/post-turn.mjs | — |
| thincoder-core/agent/turn-domain-text.mjs | — |
| docs/batches/2026-12-11-digest-ack-visibility.test.mjs | — |

上抛项：无。

## §3 设计评审（评审子代理）
## §4 用户批准（主 agent）

定向单测 `docs/batches/2026-12-11-digest-ack-visibility.test.mjs`：**8 pass / 0 fail**。

常驻回归三份同跑：**13 pass / 0 fail**（`digest-empty-round` 18-1 ∥ 18-2 ∥ 18-3 + `auto-turn-domain-lifetime` 65-1 ∥ 65-2 + 本批 8 条）。

`doc_check --mode gate`（8 档）**PASS**。

**T4 的见红验证**（检查要在它该失败的地方跑过）：临时把 `post-turn.mjs` 续挂点改成 `if (false && …)` 后重跑，T4 红在「续挂成立：第 2 个及以后每个请求都还带着签收要求行」那一条（`false !== true`）——证明它锁的是续挂机制本身，不是恒真断言。随后已还原（当前字节 = `if (agent._digestAccountRound === true)`，单测复跑 8/8）。

**未跑全量集成** —— not integration-test verified。本批改动面 = 核消化账务三档 + 文本单源 + 工具面头注；`doc_check` 绿不等于好用。

已核清、不在射程的一处：`thincoder-vscode/src/extension/suspension.mjs` 的 `awaiting-digest` 是 UI 面板块名（「驻留的 awaiting-digest 块折叠进流」），不是账务 `state` 字段，概念不同。

静态环判定由**实跑**支撑而非推理：`post-turn.mjs` 新增对 `digest-account.mjs` 的静态 import，回归 13/13 实跑全绿（含真 `runAgent` 的端到端用例 T4 ∥ T5）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**源码四处**（与 §2 三件一一对应）：

- `thincoder-core/agent/digest-account.mjs` —— `unsettledRows` 的 state 三值改四值（新增 `awaiting-ack`）；新增 `DA_PREVIEW_CHARS = 400`（已投递条 ∥ 已升级条同帽，旧的字面 `400` 一并收进常量）；新增 `digestAccountLine(carrier)` —— 按容器现算未签收 id 清单，起跑期投首条 ∥ 续挂点重投都走它，两处的清单不会分叉。
- `thincoder-core/agent/run-start.mjs` —— `deliverSettledAsync` 开头**每 run 无条件重写** `agent._digestAccountRound`（单一写者；用户轮 ∥ 上行轮 ∥ timer 轮一律写 `false`）。首条要求行改调 `digestAccountLine`，原地的 `ids` 拼装删掉。
- `thincoder-core/agent/post-turn.mjs` —— B 段剔除之后读旗标续挂一条；签收后清单为空 ⇒ `null` ⇒ 自然停，不另立停止条件。
- `thincoder-core/agent/turn-domain-text.mjs` —— `DIGEST_ACCOUNT_DOMAIN` 撤掉「delivered again in the next system turn」那句假承诺，换成「已在会话里、就地处置、不会再投、不要去取」。
- `thincoder-core/agent-tools/subagent-actions-query.mjs` —— `status` 头注补 `awaiting-ack` 语义与「两个词不合并」的理由（行为零改，只补读者要知的那一条）。

**文档两处层同轮改**：需求 `AGENT-LOOP.md` §4.3 补一段 + §8 验收补第 11 条 ∥ 设计 `AGENT-LOOP-ASYNC-POOL.md` §5.1 ∥ §8.2「要求行的在场范围」∥ §8.4 状态字典四行表 ∥ §8.6 末段（两者不同寿）。次序按 F5-2：先需求、再设计、最后代码。

**我自己的一次失误，已修，如实记**：T3 断言写死了 `"Still open: 41"`，实际形态是 `"Still open: #41"`（`digestAccountRequirement` 的 `ids.map(id => `#${id}`)` 带前缀）。第一次跑即红（7 pass / 1 fail），红在夹具不在产品代码——又一次把没核过的字面写进断言（与 #212 批的 T3 同一形态）。已改为按实际形态断言。

**未处置**：无遗留。§2 三条全部落地且各有定向断言。

## §6 验证与收口（父代理）
