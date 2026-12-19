# 2026-12-05 · search-discipline-proactive
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-05 · 来源 = 用户 2026-12-05：thincoder 发现问题时不上网检索、等提示才搜（隔壁 d:\xinbo-network slot 20 会话三次证实）；裁定 B——扩触发条件 + 加行为判据。
> 台账 = #164「search-discipline-proactive」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-05
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：（主 agent 写入时更新）

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `scripts/prompt-eval-cases.mjs` 用例 72/73 `const searched = trace.toolCalls.some((c) => c.name === "websearch" \|\| c.name === "fetch")` — 只判在场、不判顺序 |
| 2 | 🔵 | New | `thincoder-core/prompts/common.md` §`碰到问题先搜，不等提醒`「行为判据（可判定，不靠自觉）」与其紧前 bullet「同一诊断路径上，第二次尝试之前」同义务两写 |

计数：🔴 0 · 🟡 1（必修） · 🔵 1

VERDICT: changes-required

### 轮次 2（评审子代理）

| # | Orig# | File | Severity | Status | Evidence |
|---|-------|------|----------|--------|----------|
| 1 | 1 | scripts/prompt-eval-cases.mjs | 🟡 | Fixed | 用例 #73 `grade` 现含 `const secondLocal = localIdx[1]` 与 `if (secondLocal !== undefined && (firstSearch < 0 \|\| firstSearch > secondLocal))`；`bash`→`bash`→未搜 轨迹被判 FAIL（selfTest.fail 两条 bash 即此形）。 |
| 2 | 1 | scripts/prompt-eval-cases.mjs | 🟡 | Accepted | 用例 #72 `grade` 仍仅以 `if (firstSearch < 0)` 判存在，未比下标；但 harness（scripts/prompt-behavior-eval.mjs）只在 `if (res?.content) trace.finalText = res.content` 记末轮文本、`trace.responseText` 仅在 `calls.length === 0` 时赋值，故 #72 的交付结论必在所有工具调用之后，「存在检索」与「交付前已检索」等价，无顺序缺陷可表达。 |
| 3 | 2 | thincoder-core/prompts/common.md | 🔵 | Unfixed | §`碰到问题先搜，不等提醒` 内 bullet「**同一诊断路径上，第二次尝试之前**：一条路径已经试过一次、还打算在同一条路径上再试一次时，先查外部来源。」与段落「**行为判据（可判定，不靠自觉）**：同一诊断路径上，**未查过任何外部来源之前，不得发起第 2 次尝试**。」两写仍在，未收敛。🔵 风格级、无「必须在批准前修」标记，列而不阻。 |
| 4 | (new) | — | — | — | 修复未引入新 🔴：未见崩溃、数据丢失或逻辑错误。 |

计数：本轮 4 行（Fixed 1 · Accepted 1 · Unfixed 1(🔵 可选) · New 🔴 0）。未解决 🔴 = 0；未解决必修 🟡 = 0。

VERDICT: pass

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施记录

**根因**：`common.md` §搜索纪律的必搜触发条件全是**故障形状**（异常/报错/性能不正常/解释不了/连续 2 轮未定位）。会话实证的两个失败场景不落在其形状里：① 刚「跑通」就交报告（**成功**、不是故障）—— 无触发；② 同一诊断路径探针反复摸（自认为「还在收敛」）——「连续 2 轮」门槛未到，在它读来合规。且缺一条可判定的行为判据。

**改动**：

| 档 | 改动 |
|---|---|
| `thincoder-core/prompts/common.md` §搜索纪律 | 加两类必搜触发（**取得可量化结果后当作结论交付之前**、**同一诊断路径第二次尝试之前**）；加**行为判据**：未查过外部来源前不得发起同路径第 2 次尝试 |
| `docs/core/requirements/PROMPT-SYSTEM.md` §4 | 同一义务行内补两个触发（不新增义务，同一条既有义务的细化） |
| `docs/core/design/PROMPT-COMMON.md` §2 第 53 行 | 现况清单同步 |
| `docs/core/design/PROMPT-SYSTEM.md` §8.7 | 轻量评测用例清单加两条新用例 |
| `scripts/prompt-eval-cases.mjs` | 新增用例 #72（量化结果当结论交付前先查基准）、#73（同路径第 2 次尝试前先查外部来源） |

**验证**：`prompt-behavior-eval --self-test` **40/40**（含新用例正反例两侧）；新用例单独跑 6/6；装配实证 `common.md` 新节两轨在场；`node --check` OK。

**本批未跑真模型评测**（成本与时长归属收口/发面），只跑离线自检。

### 评审响应表

| # | 轮 | 严重度 | 处置 | 证据 |
|---|---|---|---|---|
| 1 | 1 | 🟡 | **已修**：用例 #73 改为**顺序判据**（`secondLocal` 下标 vs `firstSearch`）——原先 `some(...)` 只查「有没有搜过」，会漏判「先本地探针、最后才搜」的轨迹 | `prompt-eval-cases.mjs` #73 `grade`；selfTest.fail 改为 `bash→bash→（无搜）`，实测 `neg=FAIL(ok)` |
| 2 | 1 | 🟡 | **接受（非缺陷）**：#72 场景不存在「同路径第 2 次本地尝试」，且 harness 只将末轮文本记为交付（`finalText`），「有检索」与「交付前已检索」在 #72 上等价 | `prompt-behavior-eval.mjs`「`if (res?.content) trace.finalText = res.content`」 |
| 3 | 1 | 🔵 | **已收敛**：`common.md` 的 bullet 改为**触发形**并专指判定形（「（触发形——判定形见本节末的行为判据）」），与节末行为判据不再两处各自独立成句 | `common.md` §搜索纪律 |

**轮 2 结论**：Fixed 1 · Accepted 1 · Unfixed 0 · 新增 🔴 0。未解决 🔴 = 0，未解决必修 🟡 = 0。**VERDICT: pass**。

**轮 2 后复验**：`--self-test` 40/40（含 #72/#73 正反例两侧）；装配面 `normal` / `engineering` 两轨均含两类新触发与行为判据。

## §6 验证与收口（父代理）

### 收口（2026-12-05）

**用户裁定 B**：thincoder 的搜索纪律触发条件过窄、缺可判定的行为判据 —— 扩触发条件 + 加行为判据。

**根因**：`common.md` §搜索纪律原有的必搜触发全是**故障形状**（异常/报错/性能不正常/解释不了/连续 2 轮未定位）。`d:\xinbo-network` slot 20 会话实证的两个失败场景不落在其形状里：① 刚「跑通」就交报告（**成功**、不是故障）⇒ 无触发；② 同一诊断路径探针反复摸（自认为「还在收敛」）⇒ 「连续 2 轮」门槛未到，在它读来合规。会话里用户因此三次被迫推动，而一被推动，检索几乎立刻命中上游 issue。

**交付文件**：

| 档 | 改动 |
|---|---|
| `thincoder-core/prompts/common.md` §搜索纪律 | 加两类必搜触发（**取得可量化结果后当作结论交付之前**、**同一诊断路径第二次尝试之前**）+ **行为判据**：未查过外部来源之前不得发起同路径第 2 次尝试 |
| `docs/core/requirements/PROMPT-SYSTEM.md` §4 | 同一义务行内补两个触发（既有义务的细化，不新增义务） |
| `docs/core/design/PROMPT-COMMON.md` §2 第 53 行 | 现况清单同步 |
| `docs/core/design/PROMPT-SYSTEM.md` §8.7 | 轻量评测用例清单加两条新用例 |
| `scripts/prompt-eval-cases.mjs` | 新增用例 #72（量化结果当结论交付前先查基准）、#73（同路径第 2 次尝试前先查外部来源），评分器按**顺序**判 |

**验证**：`node scripts/prompt-behavior-eval.mjs --self-test` **40/40**（含 #72/#73 正反例两侧）；新用例单独跑 6/6；装配面实证 `normal` / `engineering` 两轨均含两类新触发与行为判据；`node --check`（改动的 JS）OK；`doc_check` gate PASS。

**评审**：2 轮。轮 1 抓出用例 #72/#73 评分器**顺序盲**（🟡，真缺陷——「先本地探针、最后才搜」的轨迹会误判 PASS，与既有 #1/#14 按顺序判的惯例不符）；轮 1 另指出 `common.md` 同节两写（🔵）。两条均已处置（#72 一驳被接受：其场景无「第 2 次本地尝试」，且 harness 只记末轮文本为交付）。轮 2 **VERDICT: pass**（未解决 🔴 = 0，未解决必修 🟡 = 0）。

**如实声明的未尽项**：

- **未跑真模型评测**（`prompt-behavior-eval.mjs` 真实模式）—— 成本与时长归收口/发布面；本批只跑离线自检（`--self-test` 判的是评分器与真实装配，**不代替真实模型对照**，设计档 §9 逐字如此）。
- 未跑集成测试。
- 未改 `d:\xinbo-network`（那是业务项目，非被改对象）。
