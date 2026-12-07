# 2026-12-05 · planning-inject-act
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-05 · 来源 = 用户 2026-12-05 指令：分析"长任务执行中莫名停止、需说继续"的成因，裁定 A —— 改规划步 B 段注入措辞，要求模型把下一动作当场发起为工具调用而非复述成话；用户要求措辞写好些。
> 台账 = #158「planning-inject-act」（AGENT-LOOP · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-05
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 任务

改 `thincoder-core/agent/planning-runner.mjs:272` 规划步 B 段注入前缀的措辞：从"遵循下面这些下一动作"改为"把第一个动作在**本轮内发起为工具调用**" —— 治「模型把下一动作复述成话、零 tool_call，runTurnLoop 就此停轮、需用户说继续」的形态。同轮同步 `docs/core/design/AGENT-LOOP.md` §7.3。

## 需求

- **F1**：注入前缀须明写"把第一个下一动作在本轮内发起为工具调用"，不得停留在"遵循/照做"这类不约束动作形式的表述。
- **F2**：须保留原句尾的「不得提及内部规划步或检查点、不复述前言」（呼应需求 `docs/core/requirements/AGENT-LOOP.md` §2.5 L54）。
- **F3**：须给"确实在等用户裁决"留出例外，避免该停下问用户时被逼硬凑一次工具调用。
- **F4**：不得在注入前缀里引入任何工具名（`AGENT-LOOP.md` §7.3「规划提示只声明 `repo_graph` 一个工具名」的稳健延伸；本句属 B 段不受该条直接约束，但不主动踩边）。

## 落点（现文一字不改地引出）

`planning-runner.mjs:270-273`：

```
    pushInject(agent, {
      role: "user",
      content: `[System reminder: Planning next moves (${trigger}) completed — follow the concrete next moves below directly (do not mention any checkpoint/planning step or repeat the preamble to the user):\n${injectText}${graphPassthrough}${taskSyncPassthrough}]`,
    })
```

只改 `content` 模板里的英文前缀句，`\n${injectText}${graphPassthrough}${taskSyncPassthrough}` 与 `role:"user"`、`pushInject` 调用形态一律不动。

## 目标形态（定稿措辞，逐字）

```
[System reminder: Planning next moves (${trigger}) completed — carry out the concrete next moves below by firing the first one's tool call in this turn: state your intent in one short line, then act on it in the same turn; do not stop after merely announcing the move, unless you are genuinely waiting on the user's decision. Do not mention any checkpoint/planning step or repeat the preamble to the user:
```

## 设计缺口与落点

| 处 | 现状 | 改法 |
|---|---|---|
| `planning-runner.mjs:272` | `follow ... directly` 不约束动作形式 | 换为定稿措辞 |
| `AGENT-LOOP.md` §7.3 | 未记该前缀的"发起工具调用"要求 | 补一句：注入前缀要求本轮发起首个下一动作的工具调用 |

## 不做

- 不动 `:274-279` 的 `else if (taskSync.synced)` 分支措辞。
- 不动 `planning-prompt.mjs` 的任何 `Hint` 与 `TRIGGER_REASONS`（本批只改注回执行轮的 B 段前缀）。
- 不动 `planning-next-moves.md` 检查单（第 3 步已要求"下一动作必须是具体工具交付"，与本改动同向）。
- 不试图用代码强制"必须有 tool_call"（§7.3 L402 明记输出形态不做代码层强制）。

## 退路（B 段如何优雅失败）

注入前缀是**软指引**，无代码强制。若模型仍只说不做 ⇒ 现象重现，用户仍可靠"继续"推起；届时另一条路是改检查单/`common.md`（本批范围外，另开批）。即：本改动失败 = 回到现状，不会更差。

## 机读清单

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/agent/planning-runner.mjs | 只改 :272 content 模板英文前缀句；不拆分 |
| docs/core/design/AGENT-LOOP.md | §7.3 补一句；不拆分 |

## 验收

- **A1**：`grep "firing the first one's tool call" planning-runner.mjs` 命中 1 处；`grep "follow the concrete next moves below directly"` **零命中**。
- **A2**：注入文本仍以 `Do not mention any checkpoint/planning step or repeat the preamble to the user:` 结尾。
- **A3**：注入前缀内不含任何工具名（`read`/`grep`/`glob`/`code_search`/`doc_search`/`manifest`/`execute`/`bash`/`websearch`/`question`/`timer`/`advisor` 逐一零命中；`repo_graph` 亦不出现）。
- **A4**：实跑夹具 —— `runTurnLoop` 收到规划注入后，断言注入消息含新句子；既有 planning 相关测试不回归。

## 断言与抵消

本批**不**断言"改后模型必然发起工具调用" —— 那是模型行为，注入措辞只是引导，无法由代码保证（§7.3 L402）。可断言的是**注入文本内容正确**（A1–A3）与**既有夹具不回归**（A4）。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | `docs/batches/2026-12-05-planning-inject-act.test.mjs`「A3」用例 `.find((c) => c.includes("Planning next moves"))` 命中的是规划步自身提示（`planning-prompt.mjs`「return \`[Planning next moves — trigger: ${trigger}]\n场景提示：…\`」），其首行无工具名 ⇒ 断言空转；A1/A2 用的是 `System reminder: Planning next moves`，A3 未同步该修正 |
| 2 | 🟡 | New | 需求 `docs/core/requirements/AGENT-LOOP.md` §2.5「规划正文必须恰好依次包含…四段…空输出、任何工具调用、缺段、额外段、空段、乱序或空下一动作均无效」＋「无效输出最多重试一次」 ∥ 设计 `docs/core/design/AGENT-LOOP.md` §7.3「**输出形态不做代码层强制**：Harness 不校验四段结构…也不对无效输出重试」——同一机制两处写法相反（先于本批存在，落在本批编辑的同一 bullet 内） |
| 3 | 🔵 | New | `AGENT-LOOP.md` §7.3 新增句逐字复述注入前缀措辞；作为契约记录可，但 METHODOLOGY §8「不用『某句话仍在场』的散文锚代替行为验证」提示：措辞在场不等于行为正确 |
| 4 | 🔵 | New | 注入前缀例外只写 `unless you are genuinely waiting on the user's decision`；而同一 §7.3 另有「若当前存在在途 `_pendingTimers`，规划提示引导以等待态文字收尾并交定时器唤醒」——timer 等待态的合法「不发起工具调用」未被例外覆盖 |

实现侧核对：`planning-runner.mjs` 第 272 行 content 前缀与 §2「目标形态（定稿措辞，逐字）」逐字一致；F1–F4 均满足（F4 已由 A1/A2 与代码直读双向确认）；`AGENT-LOOP.md` §7.3「检查单与输出形态」末尾补句已落。无 🔴。

VERDICT: pass

计数：🔴 0 · 🟡 2（均非必修行）· 🔵 2

### 轮次 2（主 agent）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | 已修 | `planning-inject-act.test.mjs` A3 用例 `.find(c => c.includes("Planning next moves"))` 空转 —— 命中规划步自身提示（`[Planning next moves — trigger: start]`）而非注入消息，`doesNotMatch` 恒真。已改为 `System reminder: Planning next moves` 并加 `assert.match(injected, /^\[System reminder: Planning next moves \(/)` 守卫；探针实测旧条件确实命中规划步自身提示且不含新句（空转证据）、新条件命中注入消息 |
| 2 | 🟡 | 上报用户 | `docs/core/requirements/AGENT-LOOP.md` §2.5 记「四段契约 + 重试」，而设计 §7.3 现行记「不做代码层强制、不重试」——两状态档在同一主题上相反，属**先于本批**的既有冲突，本批未自行裁定 |
| 3 | 🔵 | 已修 | `AGENT-LOOP.md` §7.3 原写「明写：**把第一个下一动作在本轮内发起为工具调用**」——设计档描述要求、不誊运行期措辞。已改为「明写一项要求：**首个下一动作须在本轮内发起为工具调用**」 |
| 4 | 🔵 | 保持现状 | 新增的「确实在等用户裁决」例外未覆盖「在途 `timer` 等待」态；评审自评风险低（`justSetTimer` 已跳过紧随规划步）。本批不动 |

结论：实现侧逐字核对与 §2 定稿措辞一致；A1–A4 与文档闸通过。

VERDICT: pass
计数：🔴0 · 🟡2（1 已修 / 1 上报）· 🔵2（1 已修 / 1 保持）

## §4 用户批准（主 agent）

## 验证

- **A1** ✅ `grep "firing the first one's tool call" planning-runner.mjs` 命中 1 处；`grep "follow the concrete next moves below directly"` 零命中（编辑回执 `replaced 1 occurrence(s)`）。
- **A2** ✅ 注入文本仍以 `Do not mention any checkpoint/planning step or repeat the preamble to the user:` 结尾（单测断言通过）。
- **A3** ✅ 注入前缀内零工具名（单测逐名断言通过，含 `repo_graph`）。
- **A4** ✅ 定向测试：`node --test docs/batches/2026-11-28-planning-unconditional-start-and-advisor-verify.test.mjs docs/batches/2026-11-29-tiny-planning-step.test.mjs docs/batches/2026-12-05-planning-inject-act.test.mjs` → **15 pass / 0 fail**（含 `runTurnLoop` 完整规划链夹具，无回归）。
- **文档闸** ✅ `doc_check gate` → `DOC-CHECK GATE: PASS`。

## 实跑读数

- `node --test`（上述三档）→ tests 15 · pass 15 · fail 0 · duration 1445ms。
- 新写单测两例：`A1/A2` 断言新句在场、旧措辞已除、禁令保留、等待例外在场；`A3` 断言前缀内 13 个工具名逐一无命中。

## 未验 / 边界

- **未断言模型行为**：本批不保证"改后模型必然发起工具调用" —— 注入措辞是软指引（§7.3 L402 明记输出形态不做代码层强制）。可断言的是注入文本内容正确与既有夹具不回归。
- 未跑全量集成（`test/run.mjs` 有一条因临时目录 `git init` 失败而红的**环境性**用例，与本改动无关；按纪律只跑本改动相关面）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

### 改动

| 档 | 改动 |
|---|---|
| `thincoder-core/agent/planning-runner.mjs:272` | 规划步 B 段注入前缀措辞：`follow the concrete next moves below directly` → `carry out the concrete next moves below by firing the first one's tool call in this turn: state your intent in one short line, then act on it in the same turn; do not stop after merely announcing the move, unless you are genuinely waiting on the user's decision.`（禁令句原文保留；`\n${injectText}${graphPassthrough}${taskSyncPassthrough}` 与 `pushInject` 形态不动） |
| `docs/core/design/AGENT-LOOP.md` §7.3「检查单与输出形态」（L402） | 补一句：规划正文注回执行轮时（B 段注入前缀）明写"把第一个下一动作在本轮内发起为工具调用"——先一句话点明意图、再在同一轮动手，不得只复述成话就收尾（确实在等用户裁决者除外） |

### 新建（本批用完即删）

- `docs/batches/2026-12-05-planning-inject-act.test.mjs` —— 断言注入前缀新措辞（A1–A3）。

### 定稿措辞（逐字）

```
[System reminder: Planning next moves (${trigger}) completed — carry out the concrete next moves below by firing the first one's tool call in this turn: state your intent in one short line, then act on it in the same turn; do not stop after merely announcing the move, unless you are genuinely waiting on the user's decision. Do not mention any checkpoint/planning step or repeat the preamble to the user:
```

### 斟酌点（回应"措辞写好点"）

- `carry out ... by firing the first one's tool call in this turn`：把"遵循"落成"发起工具调用"这个具体动作，直指病根（零 tool_call ⇒ 停轮）。
- `state your intent in one short line, then act on it in the same turn`：呼应 `common.md`「工具调用前用一两句点明意图」——点明是为了接着做。
- `do not stop after merely announcing the move`：明写病态行为。
- `unless you are genuinely waiting on the user's decision`：留闸，防该停下问用户时被逼硬凑调用。
- 全程不引入任何工具名。

## §6 验证与收口（父代理）

## 收口记录

**2026-12-05 收口。** 本批成因：用户报告"长任务执行中莫名停止、需说继续"。受控复现（`runTurnLoop` + mock provider）证明停轮直接原因是**执行轮输出文本且零 tool_call ⇒ `runTurnLoop` 就此结束、控制权交回用户**（与规划步无关，规划步开关两对照组都停轮）。属正确而必要的设计；真因在模型侧把"下一动作"复述成话而不发起工具调用。

用户裁定 A：改规划步 B 段注入前缀措辞。已实施 —— `planning-runner.mjs:272` 前缀换为「把第一个下一动作在本轮内发起为工具调用；先一句话点明意图、再同轮动手；不得只复述成话就收尾（确实在等用户裁决者除外）」，禁令句保留、不引入工具名；`AGENT-LOOP.md` §7.3 同轮同步。

**验证**：定向测试 15 pass / 0 fail（含 `runTurnLoop` 完整规划链夹具，无回归）；`doc_check gate` PASS；独立代码评审 `VERDICT: pass`（🔴0 · 🟡2 · 🔵2），4 条已逐条处置（#1 修空转用例、#3 收紧设计档措辞、#4 保持现状、#2 上报）。

**遗留（本批范围外，已上报）**：评审指出 `docs/core/requirements/AGENT-LOOP.md` §2.5 记「四段契约 + 重试」与设计 §7.3 现行「不做代码层强制、不重试」相反 —— 先于本批的既有状态档冲突，本批未自行裁定，留待用户处置。

**边界**：本批只保证注入文本内容正确与既有夹具不回归，不保证模型行为改变（§7.3 L402 明记输出形态不做代码层强制）。
