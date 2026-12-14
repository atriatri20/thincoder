# 2026-12-14 · edit/batch 同义参数串用——统一参数名（batch 改名 old_string/new_string）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-14 · 来源 = 用户报告 2026-12-14：多次把 edit 的 old_string/new_string 与 batch 的 oldText/newText 串用。裁定两拍：建批时记为产品面对策；用户当场纠正「不！我没选描述互提！我希望是统一参数名！」⇒ 最终裁定 = 统一参数名（batch 的 oldText/newText 改名 old_string/new_string，对齐 edit）。
> 台账 = #247「edit 的 old_string/new_string 与 batch 的 oldText/newText 串用——统一参数名（batch 改名 old_string/new_string）」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-14
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 37056e2f01763c2d93d079ed521b6c2bda3877f5
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

本批事项与裁定：

- 用户报告（原话）：「在之前的会话里发生过几次模型用错工具参数，该用old_string/new_string的时候用成了oldText/newText，原因是不同工具的同义参数名称不同，模型有时会串。」
- 对策两拍：建批时问过用户，选项含「统一参数命名」∥「描述互提」；用户当场纠正（原话）：「不！我没选描述互提！我希望是统一参数名！」⇒ 最终裁定 = 统一参数名。
- 改名方向 = batch 的 oldText/newText → old_string/new_string（对齐 edit 族）。理由：old_string/new_string 已是多数面（bench、scripts、ACP 桥、permission、设计档、edit 工具本体），batch 是少数面；且本工具集内 edit/batch 是唯一高频同对的写入面。
- 匹配规则不随名统一：batch 锚仍逐字节精确一次（无模糊回退），schema 描述里已写明这层差异，防止同名误读为同语义。
- 台账 #247 同批改名与补证据。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

目的：让「替换一段文字」这个概念在工具面上只有一个名字，消除模型在 edit 与 batch 之间串参数的失败面。

条目与落点：

1. schema 面（batch.mjs）：顶层 oldText/newText ∥ entries 条目内的同名字段 ∥ PROFILE_PROPS ∥ 两处描述行全部改名；old_string 描述注明「与 edit 同名是有意的、但匹配规则更严」。
2. 执行面（batch-record-write.mjs）：参数读取（args?.old_string / entry.old_string）、entries 无歧义推断的字段名、拒文常量与错参回执全部改名；内部 applyEditInMemory 形参名保留 oldText/newText（纯内部变量，不是模型可见面）。
3. 拒文面（batch-lifecycle.mjs）：状态行歧义拒文里的修复句改名 new_string。
4. 提示词面（4 份 knowledge 档）：tool-batch / tool-batch-eng-coder / tool-batch-eng-designer / tool-batch-review 的 edit 段与 update 段全部改名；tool-batch.md 另补一句「同名有意、匹配更严」。
5. 权威档：设计档 BATCH-RECORD.md 三处（§4.1 动作表 ∥ §4.19 edit ∥ §4.26 update）；RTM guard.md 用例 7-10 一行。
6. 测试（3 份）：batch-edit-spec-section / batch-go-ahead-state / doc-write-gate 的调用参数改名。

关键决策：
- 不保留旧名兼容层：内部形参（batch.mjs 的 schema 键、PROFILE_PROPS、record-write 的读取）无外部调用方（grep 核过，dist-* 打包产物不在改动域），一次改净比双名共存干净；双名共存就是本批要消灭的那个失败面。
- 匹配语义不变：逐字节精确一次、无模糊回退 —— 只改名，不改行为。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/agent-tools/batch.mjs | 不拆（323 行 ≤ 500） |
| thincoder-core/agent-tools/batch-record-write.mjs | 不拆（383 行 ≤ 500） |
| thincoder-core/agent-tools/batch-lifecycle.mjs | 越设计时线（521 > 500），本批不拆：本批只改它一行拒文（修复句参数名），与档位线无关；拆分该档是独立重构活，不借参数改名批夹带（CODE-TIER §2.1 不拆理由） |

验收对照：改名后残留 grep（排除 dist-*）只余内部形参名与 doc-check/edit-diff 的同名局部变量（非模型可见面）；batch 系集成测试全绿；tool-description-tiers 三例全绿。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（主 agent）

独立代码评审（普通模式，主 agent 代记评审结论）——评审范围 = batch.mjs ∥ batch-record-write.mjs ∥ batch-lifecycle.mjs + 批档与本档判据。

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | 批档 §1 编制行旧裁定「描述互提 + 错参点名，不重命名」与用户纠正原话相反 → 头部三行改写为「统一参数名」两拍裁定，台账 #247 同步改名补证据 |
| 2 | 🔵 | Fixed | 批档 §2 为模板占位、实施未落档 → §1/§2/§5 同笔补齐（机读清单 + 实施记录 + 验证读数） |
| 3 | 🔵 | Accepted | tool-args.mjs 摘要行不识别 batch 的 old_string（既有缺口，非本批引入，不属本批参数名统一目标）→ 接受，不修 |

代码面核实（评审记录）：三个执行档改名完整、无残留、无逻辑回归；拒文、schema、profile 参数面、update 条目推断、设计档与提示词面均已统一；匹配语义未变。

VERDICT: changes-required

### 轮次 1（主 agent）

核验轮（普通模式，主 agent 代记评审结论）——核验轮 1 修复主张：头部裁定行改写、§1/§2/§5 补齐、台账 #247 同步。

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔵 | Fixed | 批档 §2 机读清单 batch-lifecycle 行「521 行 ≤ 500」自相矛盾 → 已改为「越设计时线（521 > 500），本批不拆 + 真实理由（只改一行拒文、拆分是独立重构活）」 |

评审核实记录：改名完整性（schema 键 ∥ entries 条目 ∥ PROFILE_PROPS ∥ 拒串常量 ∥ 提示词 ∥ 设计档 ∥ 测试）逐面核过、无残留；匹配语义未变（逐字节精确一次、无模糊回退）；「同名有意、匹配更严」在 schema 描述与四份提示词、设计档 §4.1 均在场。代码本体无正确性、安全性、一致性缺陷。

VERDICT: pass

## §4 用户批准（主 agent）

用户裁定（2026-12-14）：原话「不！我没选描述互提！我希望是统一参数名！」——推翻建批时的互提方案，裁定统一参数名（batch 改名对齐 edit）。后续轮次勘察出 A-1/A-2/C 三项同类可修项，用户裁定「A-1 + A-2 + C 全部修」——该三项属新范围，另开新批，不在本批。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



2026-12-14 主 agent 实施（普通模式，兼任实施席）：

改动清单（全部经编辑工具落盘，node --check 逐档 OK）：
- batch.mjs：PROFILE_PROPS 两键 ∥ 顶层 old_string/new_string schema 键 ∥ entries 条目两键 ∥ op 描述行 —— 4 处。
- batch-record-write.mjs：上限注释 ∥ 锚未命中拒文 ∥ editBatchRecord 参数读取 ∥ resolveEntryOp 字段名 ∥ update 拒文 ∥ updateBatchRecord 条目读取 ∥ 三条拒串常量 —— 7 处。
- batch-lifecycle.mjs：STATUS_LINE_AMBIGUOUS_ERROR 修复句 —— 1 处。
- 提示词 4 档：tool-batch.md（edit 段 + update 段，另补「同名有意、匹配更严」句）∥ tool-batch-eng-coder.md ∥ tool-batch-eng-designer.md ∥ tool-batch-review.md 各 1 处。
- 设计档 BATCH-RECORD.md：§4.1 动作段 ∥ §4.19 ∥ §4.26 —— 3 处；RTM guard.md 7-10 一行。
- 测试 3 份 5 处调用参数。

验证读数：
- 残留核查：grep oldText|newText（排除 dist-*）—— 剩余命中均为纯内部形参名（applyEditInMemory 形参、doc-check changedRegionOf、edit-diff applyPatchLines、vscode applyEditorRangeEdit），全部不是模型可见参数面。
- 定向测试：batch-edit-spec-section + batch-go-ahead-state + doc-write-gate = 9/9 pass；全量 test/integration/batch-*.test.mjs = 67/67 pass；tool-description-tiers = 3/3 pass。
- not integration-test verified — the parent-side closeout run is the only integration-test run.

## §6 验证与收口（父代理）

收口核验（主 agent）：

- 定向测试 9/9 pass（batch-edit-spec-section ∥ batch-go-ahead-state ∥ doc-write-gate）；全量 test/integration/batch-*.test.mjs 67/67 pass；tool-description-tiers 3/3 pass（schema 描述面 CJK 保留面判据不踩）。
- 残留核查：grep oldText|newText（排除 dist-*）剩余命中均为纯内部形参名（applyEditInMemory 形参 ∥ doc-check changedRegionOf ∥ edit-diff applyPatchLines ∥ vscode applyEditorRangeEdit），零模型可见面残留。
- node --check 三执行档 OK。
- 独立评审两轮：轮 1 changes-required（🔴 批档旧裁定行 ∥ 🔵 §2 未落档 ∥ 🔵 tool-args 可选观察 Accepted）；修后轮 2 追出机读清单「521 ≤ 500」矛盾行，修后 VERDICT: pass。
- not integration-test verified — the parent-side closeout run is the only integration-test run.
- 本批未建单元测试文件（改动面由既有集成测试覆盖）。
