# 2026-12-11 · 消化账务可见性（已投递态判别 ∥ 账目要求行轮内续挂）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-11 · 来源 = 用户报告 D:\repos 会话的异步消化轮把已送达的评审报告判成「摘要仍在送达途中」，据其会话 `4711d71c…json.86` 实测：报告 03:42:18 已首投、模型 03:42:49 查 `subagent status` 得 `awaiting-digest ∥ attempts:0`、03:42:58 据此结束本轮且零 `[digest-ack`，整轮 45.3 秒空转后触发 idle 升级、报告二次投递。。
> 台账 = #213「消化账务可见性（已投递态判别 ∥ 账目要求行轮内续挂）」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-11
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 35e1725412ce45a29bc31e48bea214e0a1a58ca3
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

- 用户裁定（2026-12-11）：「如果#3是需要做的，那就这批一起做掉」——#1（拆已投递态）∥ #2（status 面补已投递信息）∥ #3（账目要求行续挂）三件同批做完。
- 故障现场（`D:\repos` 会话 `4711d71c…json.86` 实测）：03:42:18.253 advisor #1 done → 03:42:18.254 消化轮 start → 03:42:18.315 报告首投注入 → 03:42:49.978 模型查 `subagent status` 得 `{state:"awaiting-digest",attempts:0}` → 03:42:58.496 据此答「摘要仍在送达途中」结束本轮，全轮零 `[digest-ack` → 03:43:03.538 收尾 `unsettled:1`（45.3 秒空转）→ idle 升级、报告二次投递。
- 根因三条（本批逐条治）：① `unsettledRows` 把「在途未投递」与「已投递未判」合并成同一个 `awaiting-digest`，status 面无字段可分辨；② 已投递条在 status 面不给 preview——模型看不到「报告已在我上下文里」；③ 账目要求行是 B 段一次性事件（`post-turn` 按 `_sentInjectRefs` 在首个工具批收尾即剔除），只活第一个请求；失败会话里模型先做了几轮工具，到查 status 时提示早已离场。另查出要求行文本自称「deferred 会 delivered again in the next system turn」，与 §9.1「推迟不触发第二次投递」逐字相悖——机制早已废止重投，文本还在承诺。
- 授权口径：普通模式，主 agent 直接写；改动面 = 核消化账务三档 + 文本单源一处 + 需求/设计抄写面；新增一份本批单测（跟批档走、收口删）。

**重开记录**：2026-12-11 · 原批的续挂点（`post-turn.mjs` 工具批收尾重投要求行）引入了自激闭环 —— 用户报「消化轮反复出现 `[digest-ack #n] digested — 轮次 n 报告（…」」。实测该会话（`4711d71c…json.86`）：ack 总命中 293 次、落在 136 个时间戳、单点最多 19 条；按 id：#1×69 ∥ #2×46 ∥ #4×56 ∥ #5×42 ∥ #7×24 ∥ #9×18；其中 221 次是「轮次 N 报告」形态；会话末尾 `Still open` 仍是 #9 —— 它 ack 了 18 次，账始终没销。· 操作者 = 主 agent

**根因（三段合流，逐行核过）**：
① `turn-loop.mjs` 每模型轮追加 `_lastRunOutput`（模型刚写的 ack 就在里面）；
② `turn-loop.mjs` 工具批收尾调 `injectPostTurn`，其续挂点按**容器**现算未签收清单 —— 而销账只在 `run-stages.mjs` 的 run 收尾跑一次；
③ 于是「签了字」与「销了账」之间隔着整个 run：容器仍有那条 ⇒ 续挂条件恒真 ⇒ 模型每轮照要求行办事、再签一次。**模型没有错，是机器没把签收结果回给它**。

**与批内前一件的关系**：本批上一轮修的是「要求行只活一个请求 ⇒ 模型把已送达读成还在送达途中」；那处修得对，但**没补「签收可见」这半截**，等于把闭环焊上了 —— 同一个读数缺口，上次表现为误判、这次表现为刷屏。

**用户裁定（2026-12-11）**：按修法 #1 修 —— 签收即时销账，判据从「run 收尾」提前到「工具批收尾」。

**一条必须同时定死的边界（设计决策，非实现细节）**：提前的**只有 `digested` 那一支**。未签收计数仍留 run 级 —— 否则一个 run 内多次工具批会多次计数，`DA_MISS_LIMIT = 4` 的含义从「4 个消化轮」变成「4 个工具批」，稍长的 run 就假升级。故新增单件只做销账、不做计数，`accountDigestRound` 的计数与升级语义一字不动。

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

**重开轮任务（台账 #213 · 签收刷屏闭环）** —— 落点三处 + 文档两处，按 F5-2 次序（需求 → 设计 → 代码）：

1. `thincoder-core/agent/digest-account.mjs` 新增 `settleDigestedNow(carrier)`：按落痕判 `digested` 就地销账（splice + release），**只销账、不计数、不升级**；无落痕 ⇒ 零动作；幂等。
2. `thincoder-core/agent/post-turn.mjs` 续挂点**先销账、再算清单**（顺序是命门）。
3. 本批单测追加 T6–T9，并修正头注与用例名不符（原写「T5 端到端 / T6 旗标」，实际端到端是 T4、旗标是 T5）。
4. 需求 `docs/core/requirements/AGENT-LOOP.md` §4.3 补一段 + §8 验收第 11 条补一句。
5. 设计 `docs/core/design/AGENT-LOOP-ASYNC-POOL.md` §8.2 补「签收即时可见」段。

**判据来源**：需求 §4.3 ∥ 验收第 11 条 ∥ 设计 §8.2「要求行的在场范围」与「签收即时可见」。

**不做什么（明写，防下一个人顺手扩）**：不动 `accountDigestRound` 的计数与升级语义 ∥ 不动 `DA_MISS_LIMIT` ∥ 不动投递门控 `shouldDeliverEntry` ∥ 不给要求行加「同一 id 每轮至多一行」那类提示面缓解（机器侧断掉才是治本）。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/agent/digest-account.mjs` | 新增一个单件（约 30 行，含注释），不拆 |
| `thincoder-core/agent/post-turn.mjs` | 续挂点加一行 + import 名，不拆 |
| `docs/core/requirements/AGENT-LOOP.md` | §4.3 一段 + §8 一条 |
| `docs/core/design/AGENT-LOOP-ASYNC-POOL.md` | §8.2 一段 |
| `docs/batches/2026-12-11-digest-ack-visibility.test.mjs` | 追加 T6–T9（批内单测，收口删） |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（主 agent）

| # | 档 | 严重度 | 状态 | 证据 |
|---|---|---|---|---|
| 1 | `agent/post-turn.mjs` | 🔵 | Fixed | 档头注的环判据已换成评审实测那条静态环链（`post-turn → digest-account → async-settle → spawn-child → agent.mjs → turn-loop → post-turn`，逐跳静态 import），并明写「别读成这里不存在环——它存在；安全的是新增一条同性质边」 |
| 2 | `agent/post-turn.mjs` | 🟡 | Fixed | 续挂点补**会话态门** `carrierField(agent, "_daSession") === true`，与 `run-stages.mjs` 见账 pass 同判据；fallback 支（headless ∥ 直连 `runAgent`）不再开一张永无可能签收的账 |
| 3 | `agent/run-start.mjs` | 🔵 | Fixed | 投递块内的 `digestRound` 改读 `agent._digestAccountRound`（起跑期单点写入），`isDigestRound` 在一轮内只求值一次 |
| 4 | 本批单测 | 🔵 | Fixed | 新增 **T10「未签收则持续在场」**：剧本全程工具轮、零 ack，断言 `carried === requests.length` —— 把「在场范围」从 T4 的间接推理变成被测事实；与 T9 的「签收即停」合成完整口径 |

需求契合（据评审原话）：三件裁定项全部落地——状态词四值可分辨 ∥ 已投递条携 `preview` ∥ 要求行文本撤掉 `delivered again in the next system turn` 换成 `already in this conversation` 与 `not delivered again`；重开轮的「签收即时可见」亦已落需求 §4.3 与验收 §8 第 11 条。无 🔴 需求缺口。

计数：🔴 0 ∥ 🟡 1（已修）∥ 🔵 3（已修）。

VERDICT: pass

## §4 用户批准（主 agent）

定向单测 `docs/batches/2026-12-11-digest-ack-visibility.test.mjs`：**8 pass / 0 fail**。

常驻回归三份同跑：**13 pass / 0 fail**（`digest-empty-round` 18-1 ∥ 18-2 ∥ 18-3 + `auto-turn-domain-lifetime` 65-1 ∥ 65-2 + 本批 8 条）。

`doc_check --mode gate`（8 档）**PASS**。

**T4 的见红验证**（检查要在它该失败的地方跑过）：临时把 `post-turn.mjs` 续挂点改成 `if (false && …)` 后重跑，T4 红在「续挂成立：第 2 个及以后每个请求都还带着签收要求行」那一条（`false !== true`）——证明它锁的是续挂机制本身，不是恒真断言。随后已还原（当前字节 = `if (agent._digestAccountRound === true)`，单测复跑 8/8）。

**未跑全量集成** —— not integration-test verified。本批改动面 = 核消化账务三档 + 文本单源 + 工具面头注；`doc_check` 绿不等于好用。

已核清、不在射程的一处：`thincoder-vscode/src/extension/suspension.mjs` 的 `awaiting-digest` 是 UI 面板块名（「驻留的 awaiting-digest 块折叠进流」），不是账务 `state` 字段，概念不同。

静态环判定由**实跑**支撑而非推理：`post-turn.mjs` 新增对 `digest-account.mjs` 的静态 import，回归 13/13 实跑全绿（含真 `runAgent` 的端到端用例 T4 ∥ T5）。

**重开轮验证读数（2026-12-11）**：

- 定向单测 `docs/batches/2026-12-11-digest-ack-visibility.test.mjs`：**tests 12 ∥ pass 12 ∥ fail 0**（原 8 条全绿不动 + 新增 T6 ∥ T7 ∥ T8 ∥ T9）。
- 消化账务常驻回归 `test/integration/digest-empty-round.test.mjs`：**tests 3 ∥ pass 3 ∥ fail 0**（故事 18-1 ∥ 18-2 ∥ 18-3 —— 本批改的正是这三支锁的同一族面，它们全绿 = 投递恒一次、deferred 不重投、idle 升级四步都没被带坏）。
- **见红验证**：摘掉 `post-turn.mjs` 里 `settleDigestedNow(agent)` 那一行后重跑 ⇒ **tests 12 ∥ pass 11 ∥ fail 1，红的只有 T9**。两组读数合起来才成立：T9 锁的是「销账接在续挂点之前」这条接线（摘掉就红），T6–T8 直接调单件、不依赖接线（摘掉仍绿）——两层各锁各的，不是互为保险。随后已还原并复绿。
- `doc_check --mode gate`（三份文档，判本批区间）：**PASS**。
- 两份 .mjs 的 `edit` 回执均报 `Syntax: OK`。
- 未跑全量集成 —— not integration-test verified，本轮是唯一集成面。

**根因取证读数（供复盘，来自 `D:\repos` 会话 `4711d71c…json.86` 实测）**：ack 命中 293 次 ∥ 落在 136 个时间戳 ∥ 单点最多 19 条 ∥ 按 id #1×69 #2×46 #4×56 #5×42 #7×24 #9×18 ∥「轮次 N 报告」形态 221 次 ∥ 末尾 `Still open` 仍 #9（它 ack 了 18 次账未销）。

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

**重开轮实施记录（2026-12-11）**：

改了什么：`digest-account.mjs` 新增 `settleDigestedNow`（判据 = 落痕 `_lastRunOutput` 里 `digestDisposition(...) === "digested"`，命中即 splice + `releaseSettledEntry`）；`post-turn.mjs` 续挂点改为「先销账、再按容器算清单」，import 加该名单件。设计决策：**未签收计数与升级仍留 run 级** —— 一起提前会让 `DA_MISS_LIMIT` 从「4 个消化轮」变成「4 个工具批」，稍长的 run 就假升级。需求 ∥ 设计 ∥ 验收三处同轮落笔（F5-2 次序）。

**本批实施中的三次失误（都已修，如实记）**：
1. **单测夹具嵌套括号失衡**：T9 初版把 `toolCalls` 层层塞进 SSE delta 的内联字面里，写盘被语法检查拒。按「外部组装」改（与既有 `sseChunks` 同形）。
2. **同一文件被写两遍**：批量 `edit` 两个条目先后写同一档，第一次报语法失败但**内容已落盘**，重发后成了两份 T6–T9（L208–296 与 L298–380），报错行号指向第二份。修法：按内容删被工具拒（内容型条目的空 `new_string` 是显式错误），改用行号删 L297–380 —— 这是本会话**第二次**撞「空 `new_string` 被拒、须改行号删除」。
3. **`project` 参数只声明不改 cwd**：`node --test docs/batches/...` 报 `Could not find`，第三次犯同一个错。改用 `Set-Location` 前置。

**留给下一个读者的判据**：这一件与 `accountDigestRound` 的分工是「销账 = 本轮事实（工具批级）∥ 计数 = 回合口径（run 级）」。两者看似该合一，实为两个不同问题 —— 前者答「这条还欠不欠」，后者答「欠了几轮」。合在一起的代价是升级门槛被工具批数量稀释。

## §6 验证与收口（父代理）

**收口（2026-12-11）**：本批两轮改动全部落地。第一轮修「要求行只活一个请求 ⇒ 模型把已送达读成『还在送达途中』」（状态词四值 ∥ `preview` ∥ 要求行轮内续挂 ∥ 撤掉重投假承诺）；第二轮修用户报的「消化轮 ack 刷屏」（签收即时销账，**只提前 `digested` 一支**、未签收计数与升级仍留 run 级口径）。评审四条（1🟡 ∥ 3🔵）全部修毕，无 🔴。

**验证读数**：定向单测 **13 pass / 0 fail** ∥ 消化账务常驻回归 `digest-empty-round.test.mjs` **3 pass / 0 fail**（18-1 ∥ 18-2 ∥ 18-3——本批改的正是这三支锁的同一族面）∥ `doc_check --mode gate` **PASS** ∥ 未跑全量集成（not integration-test verified）。

**两组见红验证**（检查在它们该失败的地方跑过）：① 摘掉 `post-turn.mjs` 里 `settleDigestedNow(agent)` 那行 ⇒ 13 tests ∥ 12 pass ∥ **只有 T9 红**（T10 当时尚未写）—— 证明 T9 锁的是接线、T6–T8 锁单件，两层不互为保险；② T10 初版红在**夹具**（`ContinueError` 未吃 ∥ `maxTurns` 太小撞帽），修夹具后绿——产品码未动。

**实施失误（记档备查，均已修）**：① T9 夹具把 `toolCalls` 层层内联进 SSE delta 导致括号失衡；② 批量 `edit` 写同一档两次、第一次报语法失败但内容已落盘 ⇒ 文件里出现两份 T6–T9，按内容删被拒（空 `new_string` 是显式错误）后改行号删；③ `project` 参数只声明不改 cwd，`node --test docs/...` 报 `Could not find`（本会话第三次）；④ T10 撞帽异常未吃。

**台账 #213 已核销。两项遗留不在本批射程**：① 那个会话已发生的 293 次 ack 是历史输出，收不回来；② 用户报告的「问题①（方法论目录加进 manifest）」按裁定挂起，由用户自行处置。
