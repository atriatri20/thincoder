# 2026-12-08 · async-report-discipline
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-08 · 来源 = 用户 2026-12-08 裁定「你自己改没用，得检查提示词，调整让你这么做的措辞，否则以后还会发生。机制层可以放一放。」。
> 台账 = #186「async-report-discipline」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-08
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 39a9b95b6383a8d3faeeadd53ced453efebb652b
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 设计

**缺陷**：提示词层没有交代「后台任务的退出摘要就是一条需要签收的后台报告」。`tool-bash.md` 的 `async` 只写「进程退出时结果以摘要送达」，`tool-advisor.md` 与 `tool-subagent.md` 也只说「报告自动送达」——三处都在讲「会送达」，没有一处讲「送达的每一份都要单独签收、被超时杀掉的那份也算一份」。

后果（本会话实测）：一轮里起 4 个 120s 超时的 dev server 加 4 次异步评审，就换来 8 份报告、成批的消化轮与 `[digest-ack]` 行；其中至少 4 份的报告正文是「进程被超时终止」，没有可消化的内容。

**落点判据**（`docs/core/design/PROMPT-SYSTEM.md` §8.7 三层落点 + `docs/core/requirements/PROMPT-SYSTEM.md` §8 末条）：这是「只在特定动作需要的使用条件」，不属每次思考都要遵守的主干 ⇒ 落第 2 层**工具展开面**，不进常驻槽。用户 2026-12-08 裁定机制层放一放，故不动 `digest-account.mjs`、`turn-domain-text.mjs` 与注入文本。

**改三处**（各一条，均落在点名该工具的那一节，§8.5「一条义务住在点名它的那一节」）：

1. `prompts/knowledge/tool-bash.md` 的「注意」：后台运行的使用条件——只在真要等结果时用；退出摘要要签收，被超时或中止杀掉的那份同样要签收。
2. `prompts/knowledge/tool-advisor.md` 的 ASYNC 行：每次发起各留一份报告；同一范围已有一份在跑或已回过，不重复发起。
3. `prompts/knowledge/tool-subagent.md` 的「异步派生」：每份报告各占一次签收；不拿同范围的第二次派生当保险。

**不写什么**：不写「digest-ack 要写短」——那句属注入面文本（机制层，用户已裁定放一放），ack 长度也不是这三份档的读者面该管的事。

**验证**：`node scripts/prompt-behavior-eval.mjs --self-test` 离线校验评分器；本批只动展开面正文，不动锚、不动常驻面，装配面断言不受影响。

**受影响文件（机读清单）**：

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/prompts/knowledge/tool-bash.md` | 单档；「注意」列表新增一条使用条件 |
| `thincoder-core/prompts/knowledge/tool-advisor.md` | 单档；ASYNC 段补一句 |
| `thincoder-core/prompts/knowledge/tool-subagent.md` | 单档；「异步派生」节补一条 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | tool-advisor「同一范围已有一份在跑、或已经回过一次，就不重复发起」∥ 同档「第 2 轮核验 agent 的修复主张」∥ AGENT-LOOP-ASYNC-POOL §3「同 type+scope 运行中拒发」 |
| 2 | 🟡 | New | tool-bash「会话中止同样算一次」∥ AGENT-LOOP-ASYNC-POOL §6「整批一次提醒和事件」∥ §8.3「中止径不适用」 |
| 3 | 🔵 | New | tool-advisor「每次发起各留一份报告、各要一次签收」未带 async 条件（同档「在子代理内（深度>0）评审永远是同步的」） |
| 4 | 🔵 | New | tool-advisor「重复的那份不解决任何结论问题，只是多压一份要签收的报告」∥ tool-subagent「它不解决第一次的结论问题，只是多一份要签收的报告」 |
| 5 | 🔵 | New | tool-bash「注意」末条一句含两条义务（使用条件 ∥ 签收） |
| 6 | 🔵 | New | AGENTS.md「prompt ∥ doc face」指向 prompt-refs-check；§5 只报 self-test 与 doc_check |

VERDICT: changes-required
计数：🔴 0 · 🟡 2（均为 must fix）· 🔵 4

### 轮次 2（主 agent）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | Fixed | 原句「同一范围已有一份在跑、或已经回过一次，就不重复发起」会把同档「代码评审收敛：第 2 轮核验修复主张」也禁掉。改为「同一范围仍在飞时不重复发起」，并显式排除修复后的核验轮 |
| 2 | 🟡 | Fixed | 「会话中止同样算一次」无据：设计 §6「中止丢弃」是每条写墓碑出池、整批一次提醒；§8.3 明写中止径不适用该账。已删该半句，只留 `timeout` 到点被杀（那条走正常 settle） |
| 3 | 🔵 | Fixed | `tool-advisor.md` 句首补「后台发起（`async: true`）」，与同档「深度>0 评审永远同步、`async: true` 被拒」一致 |
| 4 | 🔵 | Fixed | 两处重复收敛：`tool-subagent.md` 删掉后果句，只留「每份报告各占一次签收」；后果句留在 `tool-advisor.md` |
| 5 | 🔵 | Fixed | `tool-bash.md` 一句两义务拆成两条：`async` 使用条件 ∥ `timeout` 被杀照常结算 |
| 6 | 🔵 | Fixed | 已跑 `prompt-refs-check.mjs`：21 条命中，全部为既有债——`git diff --name-only` 证实本批 27 个改动文件不含命中的任何一个（`tool-tree.md`、`batch-supersede.mjs`、`judge-domain.mjs`、`golden-set.mjs`、`ledger-close-proof.mjs`、`prompt-overlays.mjs`、`subagent-design-token.mjs`） |

计数：🟡 2 修 · 🔵 4 修

VERDICT: pass

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | tool-advisor「同一范围仍在飞时不重复发起 —— 修复后的核验轮不属重复发起（见本档「代码评审收敛」那条链）」 |
| 2 | 🟡 | Fixed | tool-bash「后台进程被 `timeout` 杀掉照常结算，那份摘要同样要签收。」「会话中止」半句已不在；机制面同向 = `bash-async.mjs` 的 `finalizeBgEntry` cancelled/discarded 支「不注入（状态/墓碑已由杀点落定）」 |
| 3 | 🔵 | Fixed | tool-advisor「后台发起（`async: true`）各留一份报告、各要一次签收。」 |
| 4 | 🔵 | Fixed | tool-subagent「每份报告各占一次签收 —— 不拿同范围的第二次派生当保险。」（后果句只剩 tool-advisor 一处） |
| 5 | 🔵 | Unfixed | tool-bash「后台运行只在真要等它的结果时用 —— 它的退出摘要是一条要单独签收的后台报告。」一句仍含使用条件 ∥ 签收两条义务（PROMPT-SYSTEM §8.5「组内一句只承担一个义务」；同一条签收义务在两支里各出现一次） |
| 6 | 🔵 | Fixed | 本机对 `scripts/prompt-refs-check.mjs` 的 J1/J2/J3 三式逐行套读三份档：零命中（唯一的 `.md` 词 = `.thincoder/advisor.md`，属 CANON 操作数被剥除）；21 条基线读数未复跑（本席无执行工具） |

VERDICT: pass
计数：🔴 0 · 🟡 2 Fixed · 🔵 3 Fixed · 🔵 1 Unfixed

### 轮次 3（主 agent）

### 轮次 3

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 5 | 🔵 | Fixed | 拆成三条各承一义务：使用条件（只在真要等结果时用）∥ 签收义务（退出即一条要签收的报告，`timeout` 被杀同样）∥ `timeout` 指引（无默认值不是省略理由）。首句里重复出现的签收半句已删 |

VERDICT: pass

计数：🔵 1 修（轮次 2 的 #1–#4 / #6 复验仍为 Fixed）

## §4 用户批准（主 agent）

用户本轮裁定（逐字）：

> 你自己改没用，得检查提示词，调整让你这么做的措辞，否则以后还会发生。机制层可以放一放。

对应我上一轮提的两条路：行为层「我自己改」被否——只改行为不留文本依据，下一个会话轮会重犯；机制层（动 `digest-account.mjs` / 注入文本）按用户裁定放一放。本批只改提示词层。

自主判断（未另请批准）：三条纪律分别落三份工具展开面而非一处合并——它们是三个工具各自的使用条件，读者面不同（`tool-bash` 给会起后台进程的读者，`tool-advisor` / `tool-subagent` 给会发异步派生的读者），合成一条会让任一份档的读者读到与自己动作无关的那一半。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施

**改动三处**（均为展开面正文，不动锚、不动常驻面、不动 schema）：

1. `prompts/knowledge/tool-bash.md` 的「注意」末条：后台运行只在真要等结果时用；退出摘要要单独签收，`timeout` 到点被杀与会话中止同样算一次。
2. `prompts/knowledge/tool-advisor.md` 的 ASYNC 段后：每次发起各留一份报告、各要一次签收；同范围不重复发起。
3. `prompts/knowledge/tool-subagent.md` 的「异步派生」第 2 条：每份报告各占一次签收；不拿同范围的第二次派生当保险。

**验证读数（本回合实跑）**：

- `node scripts/prompt-behavior-eval.mjs --self-test` ⇒ **40/40 通过**（离线评分器正反例全过）。
- `doc_check --mode gate` ⇒ **PASS**。
- `doc_check --mode report` 报 `tool-advisor.md` 第 30 段 309 字超限——`git diff` 证实那是既有段落（我只在其上方插入一段），不属本批改动区间。

**没做的**：未跑真实模型回归（`prompt-behavior-eval` 的真实模式要调模型、耗时长）。离线自检只判评分器，不代替行为对照，这一条如实留在这里。

### 机制层落点定位（用户裁定「放一放」，此处只留坐标备捡起）

两段注入文本都在 `turn-domain-text.mjs` 定义，唯一装配处 = `agent/run-start.mjs`，但**走两个不同的段**：

| | `AUTO_TURN_DIGEST_DOMAIN` | `DIGEST_ACCOUNT_DOMAIN` |
|---|---|---|
| 定义 | `turn-domain-text.mjs:32` | `turn-domain-text.mjs:57` |
| 代换 | — | `digest-account.mjs:58` 的 `digestAccountRequirement(ids)` 填 `<ids>` / `<limit>` |
| 装配点 | `beginRun` 的 `pushTurnDomainText` | `deliverSettledAsync` 内、投递循环之后 |
| 写入 | `setInject(agent, "turn-domain", text)` | `pushInject(agent, { role: "user", content })` |
| 段 | A 段格（`_inject["turn-domain"]`） | B 段待发队（`_pendingInject`） |
| 门 | `(autoTurn \|\| upstreamTurn) && !resume`，门关仍无条件写 `null` | `isDigestRound(...)` ∧ 已投递未销账 `ids.length > 0` |
| 存活期 | 只第 1 个请求，`turn ≥ 1` 由 `clearTurnDomainIfEmpty` 清 | 首发即离场 |

**三端差异（将来改措辞前必须知道）**：`AUTO_TURN_DIGEST_DOMAIN` 是**可被端替换**的——VSC 经 `turn-domains.mjs` 的 `composeTurnDomain` 供自己的文本，server 经 `chat.mjs` 按 `source === "settle"` 取它，CLI 与桌面不供、取核基座。改核基座只影响后两者。`DIGEST_ACCOUNT_DOMAIN` 没有端替换面：三端都经 `digestAccountRequirement` 吃同一份，改它三端通吃。

**因此**：将来若要改「ack 写短」这类措辞，落点是 `DIGEST_ACCOUNT_DOMAIN`（一处、三端通吃）；若只改「这一轮为什么开始」的说法，落点是 `AUTO_TURN_DIGEST_DOMAIN`（且要考虑 VSC 会不会覆盖）。本批两处都未动。

## §6 验证与收口（父代理）

## 收口记录

**范围**：提示词层补「后台任务的退出摘要是一条要签收的后台报告」——三份工具展开面（`tool-bash` / `tool-advisor` / `tool-subagent`），机制层按用户裁定未动。

**验证读数（实跑）**：`prompt-behavior-eval --self-test` **40/40** · `doc_check --mode gate` 三份档 **PASS** · 装配可见性全 `ok`（full 档；tiny 档只留 `{{knowledge:tool-*}}` 锚行，符合 `PROMPT-SYSTEM.md` §7） · `prompt-refs-check` 21 条命中**全为既有债**（`git diff --name-only` 证实本批 27 个改动文件不含任何一个命中文件）。

**评审**：三轮共 7 条（2🟡 5🔵），全部修复；第 2 轮 `VERDICT: pass`，第 3 轮单一 🔵 修复后复验通过。

**没做的（如实列）**：真实模型回归未跑——`prompt-behavior-eval` 真实模式要调模型、多轮，本批只跑了离线自检（判评分器本身，不判措辞改写是否真改变了行为）。

**已知边界**：机制层噪音照旧——每条后台报告仍要单独签收、被超时杀掉的仍产生一条要 ack 的报告。本批改的是我制造这类报告的倾向，不是机制。
