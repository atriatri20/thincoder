# 2026-12-09 · advisor-docs-path-wording
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-09 · 来源 = 用户 2026-12-09 提问「模型经常发生用相对路径 spawn advisor 不成功再改绝对路径的情况，为什么不直接在工具说明或者提示词中明确应该用绝对路径？」，并下达「修」。。
> 台账 = #202「advisor-docs-path-wording」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-09
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 46dbac2103f4a76133e3114343f6e42daeeb9813
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**裁定 · 交付形态为「工作区锚下写绝对路径」而非无条件绝对路径**（2026-12-09 · 主 agent 判、评审 #4 第 2 条要求落行）：用户原话问的是「为什么不直接在工具说明或提示词中明确应该用绝对路径」，交付按收窄形态落地 —— 单项目仓下相对形合法且更短，无条件绝对化会把合法形一并拒掉，与设计档「`resolveReviewDocPaths` 对相对路径使用会话项目根；绝对路径照用。」冲突。用户描述的现象（相对形失败再改绝对）正是收窄后的那一面，故收窄不缩水需求；是否扩写为无条件绝对路径，归用户裁定。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 现象与根因

用户观察到的现象：模型用相对路径发起 advisor 失败，再改绝对路径重试。查证结论 = 根因不是「说明里没写绝对路径」，而是**说明里那句警告点名的拒因词已从运行时退役**，模型被拒后拿到的词与说明教的词对不上，认不出这是说明警告过的情形，只能退回试错。

依据 `thincoder-core/prompts/knowledge/tool-advisor.md`「相对路径会以 `no-project-root` 被拒绝 —— 那里请写绝对路径。」

依据 `thincoder-core/agent-tools/review-facts.mjs`「拒因词 `no-project-root` 退役，拆成 `ambiguous-path`（判不出唯一基根）∥ `dangling-path`（无项目根）。」实现只产新词；全仓 prompts 下 `no-project-root` 只剩这一处，新词零命中。

## 范围收敛：原四点变三点

发起时列了四点，其中第 4 点（拒发文案建议句可达性）经整档读实现后**证伪**，本轮不改。

依据 `thincoder-core/agent-tools/advisor.mjs`「lines.push("Expected form 1 — project-root-relative: …", "Expected form 2 — absolute: D:\\repo\\docs\\<area>\\<name>.md (used as-is).")」——该句无条件 push，两个拒因支都出。原判断把可抑制的实发相容提示句（`hint` 由 `touchedCandidateHint` 把门）误当成唯一建议句，故第 4 点不成立，从范围里删除。

## 本批三点

| # | 改什么 | 判据 |
|---|---|---|
| 1 | `tool-advisor.md` 的拒因词换成实现现行的两个词 | 说明教的词与 `review-facts.mjs` 产出的词一致 |
| 2 | 同档把「工作区锚下写绝对路径」从第二段的补充条件提到祈使位 | 读者读到的是该怎么做，不是为什么会被拒 |
| 3 | `advisor.mjs` 三个路径参数的 schema 文案与实现对齐 | 三参数不再各持一套互相矛盾的解析规则 |

第 3 点的实测依据：`documents` 那句写「按会话项目根解析」而无工作区例外；`batchDoc` 那句写「cwd first, then candidate project roots」，而 `path-resolve.mjs` 的 workspace 分支在第 4 步短路、`bases` 那一级根本不被读，所以「再试候选项目根」这一级不存在；`batchDoc` 在工作区锚下真正可用的相对形是带项目目录名前缀的 `<project>/docs/batches/….md`。`paths` 对路径形式一字未提。

## 不改的边界

- 不改路径解析逻辑：`resolveReviewDocPaths` ∥ `resolvePathTarget` ∥ `resolveBatchReadResult` 的判定与拒因词零改，只改面向模型的说明与 schema 文案。
- 不把规则改成无条件「一律绝对路径」：单项目仓下相对形合法且更短，依据 `docs/core/design/ADVISOR-GUARDS.md`「`resolveReviewDocPaths` 对相对路径使用会话项目根；绝对路径照用。」
- 不新增测试：既有五处断言只锁 `Expected form 1/2` 与 `reason=` 值，不锁本批所改的任何正文，故文案改动不打红它们，也无需为新文案补锁（锁措辞即违反禁止用测试锁变更）。

## 外部面

B 类：无外部面。本批全部断言落在仓内文案与实现，不涉及外部系统行为。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/prompts/knowledge/tool-advisor.md | 不适用（提示词档，非代码） |
| thincoder-core/agent-tools/advisor.mjs | 不适用（只改参数 description 字面，判定零改；489 行未越设计时 500 线） |
| docs/core/design/ADVISOR-GUARDS.md | 不适用（设计档，无拆分义务） |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

评审面：`thincoder-core/prompts/knowledge/tool-advisor.md`、`thincoder-core/agent-tools/advisor.mjs`（`documents` ∥ `batchDoc` 两处 description）。核实面：`review-facts.mjs`、`path-resolve.mjs`、`batch-paths.mjs`、`advisor/messages.mjs`、`manifest-discovery.mjs`、`docs/core/design/ADVISOR-GUARDS.md` §10、`CODE-TIER.md`。

已核为对齐的三点（无发现）：

1. 拒因词对齐成立——依据 `thincoder-core/agent-tools/review-facts.mjs`「拒因词 `no-project-root` 退役，拆成 `ambiguous-path`（判不出唯一基根）∥ `dangling-path`（无项目根）。」，与 `tool-advisor.md`「拒因 `ambiguous-path`（判不出唯一基根，回执列全部候选项目）∥ `dangling-path`（锚与其祖先都没有清单）」一致；全仓 prompts 下 `no-project-root` 零命中（余下命中住在 `compaction-work-state.mjs`，属压缩面的另一个 reason 值，非本机制）。
2. `batchDoc` 新说法经实现核实成立——依据 `thincoder-core/agent-tools/batch-paths.mjs`「if (anchoredPrefix(p, basePrefixes(base, batchDocBases(base))))」：工作区锚下 `basePrefixes` 以锚为基产出 `<project>/docs/batches` 前缀，故带项目名前缀的相对形可解析；裸相对形落 `resolvePathTarget` 工作区支 ⇒ `ambiguous` ⇒ `resolveBatchDocPath` throw。description「Under a workspace anchor a bare relative path is refused」为真。
3. `paths` 一字未改是对的——依据 `thincoder-core/advisor/messages.mjs`「const abs = p === agent.cwd || p.startsWith(agent.cwd + sep) ? p : join(agent.cwd, p)」：只按 cwd 归一，不经路径解析门。
4. CODE-TIER：`advisor.mjs` 489 行 ≤ 设计时 500 线，§2 机读清单已写「不适用」行，符合 `CODE-TIER.md`「≤ 500：不进入拆分讨论」。

| # | File | Severity | Issue | Suggestion |
|---|------|----------|-------|------------|
| 1 | thincoder-core/prompts/knowledge/project-records.md | 🟡（可选） | 同一机制在另一份提示词里仍教旧解析链。原文：「相对路径先按会话 cwd 解析，再按候选项目根解析，或者直接用绝对路径。」本批刚从 `advisor.mjs` 的 `batchDoc` description 删掉的那一级（读面候选项目根不存在），在这份档里仍在。工作区锚下裸相对形 `batchDoc` 会被拒（`batch-paths.mjs` 的 `resolveBatchDocPath` throw），照这句写的模型会再撞一次本批要修的那个失败。不在本评审面对象内（对象声明限定两档），故记为协同项。 | 父侧决定是否顺手对齐；若要改，判据同本批：读面裸相对形在工作区锚下被拒，可用形 = 绝对路径 ∥ 带项目目录名前缀。 |
| 2 | thincoder-core/prompts/knowledge/tool-advisor.md ∥ thincoder-core/agent-tools/advisor.mjs | 🟡（可选） | 用户原话是「为什么不直接在工具说明或者提示词中明确应该用绝对路径？」（批档编制行逐字）。交付形态是把绝对路径写成**工作区锚下的祈使句**（「**那里一律写绝对路径**」），不是无条件绝对路径；批档 §2 记了收窄理由（单项目仓下相对形合法且更短，据 `ADVISOR-GUARDS.md`「`resolveReviewDocPaths` 对相对路径使用会话项目根；绝对路径照用。」）。用户描述的现象（相对形失败再改绝对）正是收窄后的那一面，故不判 🔴；但收窄无用户裁定行承载。 | 若用户本意是无条件绝对路径，需父侧确认后扩写；否则在批档 §1/§4 补一行裁定，让收窄有据。 |
| 3 | thincoder-core/prompts/knowledge/tool-advisor.md ∥ thincoder-core/agent-tools/advisor.mjs | 🔵 | `dangling-path` 的注解比实现窄。文案写「（锚与其祖先都没有清单）」∥「(no manifest at the anchor or above)」；实现另有两支也产这个词：依据 `review-facts.mjs`「if (!abs && view.state !== "ok") { invalid.push({ doc, resolved: null, reason: "dangling-path" }); continue }」——工作区锚 + `./` 前缀且该形在锚上现存时走 `resolved` 后再落此支；以及末段 fail-closed「`if (r.state !== "resolved")`」。 | 若要更准，注解可写成「相对形挂不到唯一项目根」这一形，不点锚态。 |
| 4 | thincoder-core/prompts/knowledge/tool-advisor.md ∥ thincoder-core/agent-tools/advisor.mjs | 🔵 | 新文案只点两个拒因词，实现有四个：依据 `review-facts.mjs`「`reason` ∈ `ambiguous-path` / `dangling-path` / `outside-project` / `not-doc-file`」。`outside-project` ∥ `not-doc-file` 未点名。可接受——`tool-advisor.md` 已有泛化句「其余一律拒绝，并给出解析后的路径、原因与两种可接受的形式。」，且回执逐文档报 `reason=`。 | 可选：`documents` description 补一句「其余形态照报实际拒因」。 |
| 5 | docs/batches/2026-12-09-advisor-docs-path-wording.md | 🔵 | 本批变更集列三档（含 `docs/core/design/ADVISOR-GUARDS.md`），§5 实施记录只写「改了三处，全在面向模型的说明与 schema 文案层，路径解析逻辑零改」且只点两档；设计档那一笔改了什么在记录里找不到。 | 父侧在 §5 补一行说明设计档那一笔改了什么（或它并未真改）。 |

VERDICT: pass
计数：🔴 0 · 🟡 2（均标可选，非必修）· 🔵 3

## §4 用户批准（主 agent）

## 验证读数

| 验证面 | 命令 | 读数 |
|---|---|---|
| 路径受理主面 | `node --test test/integration/review-doc-scope.test.mjs` | 6 pass / 0 fail（含 6-4 ∥ 6-5 两格 `ambiguous-path` 断言 —— 本批改的正是这两格拒因词所对应的说明文案） |
| 文档门与记录门 | `node --test test/integration/advisor-documents-required.test.mjs test/integration/advisor-record-gate.test.mjs` | 8 pass / 0 fail |
| 语法 | 编辑工具自带 `node --check` | `Syntax: OK`（`advisor.mjs`） |
| 文档机检 | `doc_check(mode:"gate")` 判本批改动区间 | `DOC-CHECK GATE: PASS` |
| 文案过期清理 | `grep` prompts 目录 `no-project-root\|ambiguous-path\|dangling-path` | `no-project-root` 零命中；新词命中 1 处 = `tool-advisor.md` 本批改的那一行 |

`doc_check(mode:"report")` 整档判时报 `tool-advisor.md 第 32 段 309 字，超过 300` —— 该段是 `id` ∥ `reviewId` ∥ `designId` 那段，本批未碰；`gate` 模式（只判本批改动区间）PASS 证明改动区间干净。那条属既有内容，改它就是越范围动别人的正文，故不动。

反证跑法：本批断言不新增测试。既有五处 `Expected form 1/2` 与 `reason=` 断言在改动后仍全绿，即证明文案改动未打红任何既有判据 —— 这是「没打红」的读数，不是「新行为被锁住」的读数（锁措辞即违反禁止用测试锁变更，故不补锁）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

本批为普通模式，主 agent 自任设计与实施两席，未派子代理。

改了三处，全在面向模型的说明与 schema 文案层，路径解析逻辑零改：

**一、`thincoder-core/prompts/knowledge/tool-advisor.md`** —— 拒因词从已退役的 `no-project-root` 换成实现现行的 `ambiguous-path` ∥ `dangling-path`，各带一句它意味着什么；并把「工作区锚下写绝对路径」从第二段的补充条件提到 `documents` 那条规则的正文里，写成祈使句。新增一句点破因果：这两种拒因都不是路径写错，换绝对路径即解，不要拿相对形反复试 —— 这一句直接对着用户观察到的现象。

**二、`thincoder-core/agent-tools/advisor.mjs` 的 `documents` 参数 description** —— 原文只写「按会话项目根解析」而无工作区例外，与实现不符。补上锚态分野、两种拒因词与「不是 typo」那句。

**三、同档 `batchDoc` 参数 description** —— 原文写「cwd first, then candidate project roots」，而 `path-resolve.mjs` 的 workspace 分支在消费 `bases` 之前就短路返回，那一级根本不被读。改成如实说法：裸相对形被拒，可用绝对路径或带项目目录名前缀的 `<project>/docs/batches/<file>.md`（这一形经 `batch-paths.mjs` 的锚定前缀分支确实可解析）。

## 范围收敛与两处收回

发起时列的四点，实证后收敛为三点，其中两点是**我自己先前的错判，此处如实记**：

**收回一（原第 4 点）**：我发起时判断「拒文里最有指导性的建议句可抑制，`dangling-path` 支下绝对路径建议不出现」。整档读 `advisor.mjs` 后证伪 —— `Expected form 2 — absolute` 那句是无条件 push 的，两个拒因支都出。我误把可抑制的实发相容提示句当成唯一建议句。故该点从范围删除，未做任何改动。

**收回二（原第 3 点的 `paths` 部分）**：我原本要顺手给 `paths` 参数也加工作区锚警告。核实后收回 —— `paths` 走 `messages.mjs` 的 `resolveScopeFiles`，只按 `agent.cwd` 归一，不经任何路径解析门、不拒任何形。给它加「工作区锚会拒」是错的说明。故 `paths` 一字未改。

## 顺带发现（未修，报给用户）

`thincoder-core/agent-tools/batch-paths.mjs` 头注声称其判据正文住 `docs/core/design/BATCH-RECORD.md §4.15`，但该档 §4.15 标题是「引用」，且全文搜「候选序」「near-first」「工作区锚」零命中 —— 判据正文似已迁走而指针未更新。属既有悬空指针，不属本批文案范围，未动。

### 更正（评审 #4 第 5 条）

§2 机读清单列了四行，含 `docs/core/design/ADVISOR-GUARDS.md`；本节只点得出前两行对应的两档。如实更正：**`ADVISOR-GUARDS.md` 并未真改**。当时把它列进清单是打算「设计档措辞可能要对齐」，整档读后发现它已与实现一致（「`resolveReviewDocPaths` 对相对路径使用会话项目根；绝对路径照用。」∥「工作区锚没有唯一项目根时，相对路径拒绝并给候选」），于是改为拿它当收窄的判据依据，未动一字。清单行留着是因为 `doc_check` 的 planned-path 豁免靠它，不是因为它被改过。

### 评审 #4 后的本轮补修（两条，均在原范围内）

评审裁决 `VERDICT: pass`（🔴 0 · 🟡 2 均标可选 · 🔵 3），其中两条属本批范围，已修：

- **第 3 条（`dangling-path` 注解窄于实现）**：原文案只写「锚与其祖先都没有清单」，而实现另两支也产这个词 —— `review-facts.mjs` 的 `if (!abs && view.state !== "ok")`（工作区锚 + `./` 前缀且该形在锚上现存时先走 `resolved` 再落此支），以及末段 fail-closed `if (r.state !== "resolved")`。两处文案改为按形描述：「相对形挂不到可解析的项目根」∥「a relative path with no resolvable project root」，不再只点锚态。
- **第 2 条（收窄无裁定行承载）**：已在本档 §1 补裁定行。

第 4 条（只点两个拒因词、实现有四个）评审已判可接受 —— `tool-advisor.md` 已有泛化句「其余一律拒绝，并给出解析后的路径、原因与两种可接受的形式」，且回执逐文档报 `reason=`，故不改。第 1 条（`project-records.md` 仍教旧解析链）越本批对象面，已报用户裁定，未动。

## §6 验证与收口（父代理）

## 收口小结

本批做完的是三处面向模型的说明与 schema 文案对齐，路径解析逻辑零改：`tool-advisor.md` 的拒因词与祈使句、`advisor.mjs` 的 `documents` ∥ `batchDoc` 两处 description。评审后按裁决补修两条（`dangling-path` 注解收窄 → 改按形描述；§1 补收窄裁定行），第 4 条判可接受故未动，第 1 条越对象面已报用户。

**验证读数（评审补修后重跑）**：`node --test review-doc-scope + advisor-documents-required + advisor-record-gate` ⇒ 14 pass / 0 fail（分项 6 + 4 + 4 = 14，与 `tests 14` 一致）；`advisor.mjs` 语法检查 `Syntax: OK`；`doc_check(mode:"gate")` 判本批改动区间 PASS。

**未跑集成面之外的东西**：本批只碰文案，无运行时行为变更，故未跑全仓集成与打包门。

## 移交用户裁定的一条

评审第 1 条：`thincoder-core/prompts/knowledge/project-records.md` 仍教旧解析链 ——「它的路径从 `batchDoc` 取；相对路径先按会话 cwd 解析，再按候选项目根解析，或者直接用绝对路径。」其中「再按候选项目根解析」这一级在实现里不存在（`path-resolve.mjs` 的工作区支在消费 `bases` 之前就短路返回）。本批已从 `advisor.mjs` 的 `batchDoc` description 删掉那一级，但这份提示词档里还在。它不属本批评审对象面（对象声明限定两档），故未动。照这句写的模型会再撞一次本批要修的那个失败。

## 一条已修但值得记的观察

本批收口路上我自己撞了一次活体复现：给 `batchDoc` 传相对形被拒，拒文只给 `Candidates:`，**没有** `documents` 那条拒文附带的「an absolute path is the surest form」。原因是 `batchDoc` 走 `batch-paths.mjs` 的自有路径，不经过 `review-facts.mjs` 那段拒文拼装。本批改的是 schema description（已对齐），拒文那句未动 —— 我发起评审时把它当「可达性已够」判掉了，那个判断只对 `documents` 成立，对 `batchDoc` 不成立。属新发现、越本批范围，归用户定是否另起一批。
