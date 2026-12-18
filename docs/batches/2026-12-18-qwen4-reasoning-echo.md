# 2026-12-18 · qwen4-35b-a3b 补 reasoningEcho 声明
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-18 · 来源 = 用户裁定「先修1」：给 qwen4-35b-a3b 的 MODEL_SPECS 行补 reasoningEcho: "required"，让回传的 assistant 消息逐字带回 reasoning_content，使 Basalt 会话续接匹配通过（xinbo-network 会话诊断：回传缺 reasoning → token 分叉 → 命中冻结 85189）。
> 台账 = #324「qwen4-35b-a3b 补 reasoningEcho 声明」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-18
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = c7f3d76dfa490fcc85f8ffca70e2000e4f972b58
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**目的与代价链**：xinbo-network 会话诊断显示 Basalt 的会话续接按 token id 逐段比对「本 prompt」与「上一条 prompt + 生成」；thincoder 回传的 assistant 消息从不带 reasoning_content（trace 实测 0/28803 条），而引擎 chat_template 把 reasoning_content 渲染进 `<think>` 块 → 渲染成空 think 与生成串对不上 → 续接失败、命中率冻结在共享前缀 85189。修法 = MODEL_SPECS 的 qwen4-35b-a3b 行声明 reasoningEcho: "required"，走既有回声取值次序；代价 = 该族请求带 reasoning_content，并启用 required 族的既有兜底（缺键补空串、异源工具轮退轮）。

**本批条目**：① `thincoder-core/model-specs.mjs` 的 qwen4-35b-a3b 行增 `reasoningEcho: "required"`、行注补依据、assistantEchoMessage docstring 族举例补名；② `docs/core/design/AGENT-LOOP.md` §5.4 的 required 族举例补 qwen4-35b-a3b。需求 `docs/core/requirements/AGENT-LOOP.md` §7 不分族名，无改。

**验收对照**：specForModel('qwen4-35b-a3b').reasoningEcho === 'required'；assistantEchoMessage / assistantTextMessage 有原文逐字写 reasoning_content、思考开无原文写空串、非思考不带；既有 echo / origin-guard 集成用例全绿；doc_check gate PASS。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-core/model-specs.mjs | — |
```

**关键决策**：不改写面判据（不动 assistantEchoMessage 逻辑），只把该模型声明为 required —— 复用既有 required 路径的最小改动。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | test/integration/reasoning-echo-tool-round.test.mjs 注释「思考族声明（`reasoningEcho: "required"` 的行 = deepseek / kimi / mimo）」——族枚举未随本批补 qwen4-35b-a3b，跨文件滞后（R7a 报而不改；该文件不在本批改动集，测试本身不受影响，§6 读数 6/6 绿） |
| 2 | 🔵 | New | thincoder-core/model-specs.mjs `qwen4-35b-a3b` 行注——reasoningEcho 依据只记 Basalt 自托管基座；该声明宿主无关，换到百炼宿主同样生效（required 路径：有原文逐字回传 / 思考开无原文写空串），行注未像 `thinkOffVia` 那样写明非 Basalt 宿主上的行为边界（对照同档 qwen3.7-flash 行注「DashScope 不强制跨轮回声，故不声明 required」的口径） |

三处交付逐字核过：`model-specs.mjs` 行「["qwen4-35b-a3b", … reasoningEcho: "required" }」在场；行注「**reasoningEcho = "required"**（2026-12-18 批 #324）」记依据；`assistantEchoMessage` docstring「required` 族（deepseek / kimi / mimo / qwen4-35b-a3b）」补名；设计档 AGENT-LOOP.md §5.4「`spec.reasoningEcho === "required"` 的族（deepseek / kimi / mimo / qwen4-35b-a3b）」补名。需求档 AGENT-LOOP.md §7 不分族名，无改（与批档 §2 条目②一致）。`thincoder-server/public/model-specs-snapshot.mjs` 的展示子集只含 context ∥ maxOutput ∥ multimodal，不携 reasoningEcho，无需同步。`isThinkingRequest`（think-off.mjs）对该行 `thinking === null && usesEnableThinkingOff(spec)` 判假 ⇒ 非思考模式不带键的分支成立；`lookupSpec` 前缀匹配无邻行碰撞。用户裁定「先修1」= 给该行补 reasoningEcho: "required"，交付与裁定逐字相符。

VERDICT: pass

计数：🔴 0 · 🟡 1（可选，不阻断）· 🔵 1

### 轮次 2（主 agent）

评审（代码轨 · 主 agent 代记）：被审集 = `thincoder-core/model-specs.mjs` ∥ `docs/core/design/AGENT-LOOP.md` §5.4；判据档 = 需求档 AGENT-LOOP §7 ∥ 设计档 MODEL-SPECS。

| # | 发现 | 严重度 | 处置 | 证据 |
|---|---|---|---|---|
| 1 | `test/integration/reasoning-echo-tool-round.test.mjs` 注释的 required 族枚举未含 qwen4-35b-a3b | 可选（🟡） | 不改，记本批 §6 遗留（该档不在本批改动集，测试逻辑不受影响） | 评审原文「跨文件滞后（R7a 报而不改）」 |
| 2 | qwen4 行注未写非 Basalt 宿主上 required 的边界说明 | 可选（🔵） | 不改，记 §6 遗留（声明宿主无关、行为面已由 §5.4 取值次序覆盖） | 评审原文「行注未像 thinkOffVia 边界注那样写明」 |

评审核实：行与两处 docstring/§5.4 补名逐字在场；`isThinkingRequest` 保证非思考模式不带键；查表前缀匹配无邻行碰撞；用户裁定「先修1」与交付形态相符。

VERDICT: pass
（计数：0 阻塞 ∥ 2 可选遗留）

## §4 用户批准（主 agent）

用户 2026-12-18 裁定「先修1」：按方案 1 给 MODEL_SPECS 的 qwen4-35b-a3b 行补 reasoningEcho: "required"。范围限此一行 + 文档同步；尾部注入块那一条（方案 B）不在本批。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



2026-12-18（主 agent）：
- `thincoder-core/model-specs.mjs`：qwen4-35b-a3b 行加 `reasoningEcho: "required"`；行注把 reasoningEcho 从「未探」清单移出并记依据（Basalt 会话续接按 token 比对、模板渲染 think 块）。
- 同档 `assistantEchoMessage` docstring 的 required 族举例补 qwen4-35b-a3b。
- `docs/core/design/AGENT-LOOP.md` §5.4：required 族举例（deepseek / kimi / mimo）补 qwen4-35b-a3b。
- 需求档 `docs/core/requirements/AGENT-LOOP.md` §7 不分族名，无改。

## §6 验证与收口（父代理）

验证读数（2026-12-18 实跑）：
- `node --test test/integration/reasoning-echo-tool-round.test.mjs test/integration/provider-origin-guard.test.mjs test/integration/deepseek-echo-full-history.test.mjs` → tests 6 / pass 6 / fail 0。
- execute 探针：specForModel('qwen4-35b-a3b').reasoningEcho = required；assistantEchoMessage（reasoning='THINK-ORIGINAL'）→ reasoning_content === 'THINK-ORIGINAL'；assistantTextMessage 有推理 → 带原文；thinking 开 + reasoning null → reasoning_content = ''；qwen3.8-flash 仍 undefined、deepseek-flash 仍 required。
- `doc_check` gate（docs/core/design/AGENT-LOOP.md）→ DOC-CHECK GATE: PASS。
- 未做：真实 Basalt 流量的命中率复测（要动服务端/生产流量）→ unverified。

跨会话复测（2026-12-18 16:08，xinbo-network 会话实读 pro5000x2）：命中率仍 41.1% / 加权 23.6%，cached 恒 85230（root）。诊断行：`the prompt diverges from the live conversation at token 150893 of 151184 held`（另 167989 of 171199、616110 of 616510）。

实查 trace：150893 = 150992 − 99（pt 150992 的 1572 请求，其末条是 A 段 turn block，263 字符 ≈ 99 token）；167989 = 169202 − 1213（1575 的末条是 planning prompt，2098 字符 ≈ 1213 token）。

→ 修 1 把分叉点从 241021 推到 150893；剩余分叉点 = 上一轮 prompt 末条**临时注入消息**的起点（`assembleRequestMessages` 的 turnBlock / planning prompt / B 段不落 agent.history）。
