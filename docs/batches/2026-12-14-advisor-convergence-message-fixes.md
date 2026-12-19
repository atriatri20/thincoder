# 2026-12-14 · advisor 收敛消息三修（legacy 指令双发 / 括号约定 / 参数守卫）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-14 · 来源 = advisor 代码评审实测三条发现，主 agent 逐条核实成立（2026-12-14 用户裁定「修」）。
> 台账 = #246「advisor 收敛消息构建三处修复（legacy 指令双发 / 括号约定 / 参数守卫）」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-14
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 9ab1f8f5cb9d49c4585b314eae29353e34721c8a
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 任务清单

来源 = 2026-12-14 advisor 代码评审（对 convergence.mjs）三条发现，主 agent 逐条核实成立后用户裁定「修」。

1. 发现 1（🟡）：messages.mjs legacy 收敛分支双重发射 Instructions——buildConvergenceBody 已内嵌完整收敛指令，re-review 分支再 push 一遍；且两处 scope 操作数不一致（resolveScopeFiles vs 裸 pathList）。修法：re-review 路径不再另发 Instructions（单一来源 = buildConvergenceBody，其操作数即 resolveScopeFiles，两处自然对齐）；删除未再使用的 buildConvergenceInstructions import。
2. 发现 2（🔵）：convergence.mjs 的 [System reminder:…] 方括号行与 advisor.mjs 声明的 plain-prefix 传输约定相悖。修法：去括号，改 plain 形，注明裁定日期与理由。
3. 发现 3（🔵）：buildConvergenceBody 无参数守卫，与 messages.mjs 显式抛错纪律（buildDesignApprovalBlock / requireBatchBrief）不一致。修法：p 非空字符串、round 为 ≥2 整数，违反即 TypeError 抛错点名。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/advisor/convergence.mjs | 不拆（120 行，低于设计时线） |
| thincoder-core/advisor/messages.mjs | 不拆（365 行，低于设计时线 500） |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（主 agent）

独立代码评审（普通模式，主 agent 代记评审结论）——评审范围 convergence.mjs + messages.mjs，判据 = 批档 §2 任务清单与本批三修授权。

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | convergence.mjs §`buildPriorReviewBlock` 无守卫（评审新发现）→ 同批补同族守卫，p 非空字符串即抛 |
| 2 | 🔵 | Fixed | messages.mjs §`buildAdvisorUserMessageInner` 内层 `scopeFiles` 同名遮蔽（评审新发现）→ 改名 `convergenceScope` |

核实记录：三修逐条核实落地——① legacy 路径 Instructions 单一来源 = `buildConvergenceBody`，`buildConvergenceInstructions` 在活源码无 messages.mjs 侧残留引用；② 收敛横幅已 plain 形，与 `buildAdvisorFollowUp` 先例一致；③ 两道守卫与两调用方相容（`buildAdvisorFollowUp` 前置挡 `!p` 与 round<1，legacy 以 `p && _advisorRound > 0` 前置），不改任何现行可达路径行为。回归：关联单测 37/37 pass。两条新发现均同批修复，原三修无残留项。

VERDICT: pass

## §4 用户批准（主 agent）

用户裁定（2026-12-14，原话）：「修」——针对上一轮 advisor 评估中经三处核实成立的三条发现（legacy 指令双发 🟡 / 方括号约定 🔵 / 参数守卫 🔵）。范围含评审追出的同族小修（F-R24c 当场修）；用户另裁定本批「先留着，不收」。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

2026-12-14 主 agent 实施（普通模式，兼任实施席）：

- convergence.mjs：buildConvergenceBody 头部加两道显式守卫（p 非空字符串 ∥ round ≥2 整数，TypeError 抛错点名），注释注明 2026-12-14 与同族纪律出处；方括号 System reminder 行去括号改 plain 形，注释注明传输约定出处（advisor.mjs prepareAdvisorMessages）。
- messages.mjs：legacy 收敛路径的 Instructions 段改为仅在非 re-review（首轮）时构建；re-review 时收敛指令单一来源 = buildConvergenceBody（操作数 = resolveScopeFiles，与正文内同源，消除双发与操作数漂移）；import 面同步删除 buildConvergenceInstructions。

验证读数：
- 关联单测：advisor-design-message + review-standards-injection 13/13 pass；advisor-citation-fence + documents-required + guard-reminder-cap + record-gate + sync-stale 24/24 pass（共 37/37）。
- 行为探针（node 实跑）：守卫 p=null ∥ round=1 均抛 TypeError；方括号形零命中、plain 形在场；legacy 消息（prior + round>0）「## Instructions」恰 1 次、scope 列表恰 1 份（a.mjs）；首轮消息 Instructions 仍为 1 次。
- not integration-test verified — the parent-side closeout run is the only integration-test run.

独立评审后的同族修复（评审 VERDICT: pass，两条新发现当场修，F-R24c 不列新债）：
- 发现 1（🟡）：buildPriorReviewBlock 补同族守卫（p 非空字符串即抛 TypeError，注明设计分支 p 同源推导）。
- 发现 2（🔵）：messages.mjs 内层 `scopeFiles`（resolveScopeFiles）改名 `convergenceScope`，消除与外层 pathList+docList 的同名遮蔽。
- 回归读数：重跑全部关联单测 37/37 pass（advisor-design-message、review-standards-injection、advisor-citation-fence、advisor-documents-required、advisor-guard-reminder-cap、advisor-record-gate、advisor-sync-stale）。

## §6 验证与收口（父代理）

收口核验（主 agent）：

- 定向测试 37/37 pass（advisor-design-message ∥ review-standards-injection ∥ advisor-citation-fence ∥ advisor-documents-required ∥ advisor-guard-reminder-cap ∥ advisor-record-gate ∥ advisor-sync-stale；三修后与评审修复后各跑一遍）。
- 行为探针：守卫对 p=null ∥ round=1 均抛；方括号形零命中、plain 形在场；legacy re-review 消息 `## Instructions` 恰 1 次、scope 列表恰 1 份；首轮路径不受影响。
- node --check 两档 OK。
- 独立评审 VERDICT: pass（轮次表见 §3）；评审确认两道守卫与两调用方相容。
- not integration-test verified — the parent-side closeout run is the only integration-test run.
- 本批未建单元测试文件（改动面由既有集成测试 + 探针覆盖）。
