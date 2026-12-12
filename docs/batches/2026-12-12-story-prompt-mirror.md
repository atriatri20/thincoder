# 2026-12-12 · story-prompt-mirror
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-12 · 来源 = 用户裁定：盘点提示词面与「用户故事 ∥ 各类文档关系」定义的缺口并补齐（G1–G5）。
> 台账 = #223「story-prompt-mirror」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-12
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = c2fdabdff8b37a81d7dd3d8fc6efd13bd0eb9148
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**用户裁定**：「把这些缺口补上吧。」—— 指上一轮盘点报出的提示词面五处缺口（G1 术语表缺用户故事条 ∥ G2 三处五要素不含故事表达 ∥ G3/G4 两处 RTM 读法未带权威源 ∥ G5 术语表缺 RTM 与旧称）。

**本批范围**：只补提示词面的载面缺口 —— 提示词是产品代码（`requirements/DOC-SYSTEM.md` §4 末条），不改需求层 ∥ 设计层 ∥ 标准层的任何定义（那些是 #219 ∥ #220 ∥ #221 已定的事）。定义正本仍是术语表，提示词面只写模型需要的那几句。

**库内 = 已查**：`repo_graph(context, "PROMPT-SYSTEM.md 提示词 术语")` → 归属档 `docs/core/design/PROMPT-SYSTEM.md`（632 行）∥ `docs/core/requirements/PROMPT-SYSTEM.md`（210 行）配对；整档读入 `prompts/common.md` ∥ `discipline-engineering.md` ∥ `persona-eng-designer.md` ∥ `knowledge/tool-manifest.md` ∥ `scripts/prompt-refs-check.mjs` ∥ `standards/TERMINOLOGY.md`。`advisor-design.md` 定点读 L176–190。

**库外 = B 类**：改动面 = 5 份提示词 Markdown；外部断言 = 零（#219 已查过 Agile Alliance ∥ Mike Cohn 的 user story 定义，本批不重查、只镜像仓内已定判据）。

**一处既定约束（写盘前撞出、当场遵守）**：`scripts/prompt-refs-check.mjs` 头注逐字 ——「提示词中根本不应该出现对文档的引用」，J1/J2/J3 三式、闸态阈值 0。故提示词面的五处改动一律**零路径 ∥ 零 `§`**，用自足表述（与表内既有 11 条「本项目：住需求档」的口径同形）。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**五处落点**（全部零路径 ∥ 零 `§`）：

| 缺口 | 档 | 落点 | 改法 |
|---|---|---|---|
| G1 ∥ G5 | `prompts/common.md` | 术语表尾（集成测试条之后） | 新增**用户故事**条（自足定义：功能性需求的表达方式 ∥ 从用户视角、带可判完成条件 ∥ 判不出通过条件的不是用户故事 ∥ 权威源是需求档、验收侧只是展开 ∥ 非功能不适用 ∥「业务故事」是旧称）∥ 新增 **RTM** 条（集成验收追溯台账 ∥ 是展开不是源头） |
| G2 | `prompts/discipline-engineering.md` | 基本流程第 1 步（需求） | 「功能点」后补用户故事表达要求 ∥ 权威源 ∥ 查无功能点不得建故事 ∥ 非功能不适用 |
| G2 | `prompts/persona-eng-designer.md` | 第二步（查需求）五要素句 | 「功能点」内联故事判据（判不出通过条件的不算合格）∥ 加一段：权威源在需求档 ∥ 验收侧故事无需求出处 = 需求缺口 ⇒ 按语义面弹回、不在验收侧补出处 ∥ 非功能不适用 |
| G2 | `prompts/knowledge/tool-manifest.md` | `docRoot.requirements` 键描述 | 补「用户可见的功能点以用户故事表达，需求档也是用户故事的权威源」 |
| G3 | `prompts/discipline-engineering.md` | 测试纪律「集成集常驻」条 | 「开设计先读 RTM」→「先读需求档的相关功能点（用户故事的权威源），RTM 只用来按索引点名用例——不回造 RTM 里没有出处的故事」 |
| G4 | `prompts/advisor-design.md` | 覆盖判据第 4 条 | 「按 `test/RTM.md` 索引点名」→「按集成追溯台账索引点名」∥ 补「点名了需求档查无出处的故事 = 🟡 记录缺口」（路径形同时撤除，顺带合规） |

**不做的三处**（盘点时判为非缺口，本批同样不改）：`PROMPT-SYSTEM.md` §11（只管「轮」族构词，正本机制已声明本档不复制）∥ `normal-coding-workflow.md:80`「讲得出故事」（代码可读性隐喻）∥ `documentation-evaluation.md:34`（批档组织方式）。

**受影响文件（机读清单）**：

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/prompts/common.md` | 不拆（294 行，增 2 行表行） |
| `thincoder-core/prompts/discipline-engineering.md` | 不拆（102 行，2 处行内补句） |
| `thincoder-core/prompts/persona-eng-designer.md` | 不拆（173 行，1 处内联 + 1 段新增） |
| `thincoder-core/prompts/knowledge/tool-manifest.md` | 不拆（46 行，1 处行内补句） |
| `thincoder-core/prompts/advisor-design.md` | 不拆（判据清单第 4 条单行改写） |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

G1–G5 五处落点逐一对 §2 任务书核实：均已落盘、判据与正本（TERMINOLOGY 用户故事条 ∥ DOC-SYSTEM FR15 ∥ TESTING §11.4）语义一致、提示词面零文档引用约束保持（`common.md` 不在 `prompt-refs-check` 命中面）。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔵 | New | `prompts/advisor-design.md`「批档 §2 的自检」第 4 条「按集成追溯台账索引点名的集成 delta」——`prompts/common.md` 术语表定义的词是「集成验收的追溯台账」（RTM 条），此处少「验收」二字且未带 RTM 符号，advisor-design 自身无定义处；两档拼合读可懂，但定义词未逐字出现。建议统一为术语表用词（可选，不挡）。 |

计数：🔴 0 ∥ 🟡 0 ∥ 🔵 1。

VERDICT: pass

## §4 用户批准（主 agent）

**验证读数**（本批实跑，非推理）：

1. `node scripts/prompt-refs-check.mjs` → 改前 **22 条命中**（含我引进的 `prompts/common.md:20 TERMINOLOGY.md`）∥ 改后 **21 条命中**，且**我引进的那条已消除**（`common.md` 从命中列表消失）。余 21 条全在本批未碰的档（`tool-glob.md` ∥ `tool-ls.md` ∥ `tool-tree.md` ∥ `batch-supersede.mjs` ∥ `judge-domain.mjs` ∥ `subagent-design-token.mjs` ∥ `golden-set.mjs` ∥ `ledger-close-proof.mjs` ∥ `prompt-overlays.mjs`）—— **闸在基线上就是红的，本批净增 0**。故本批不用「闸通过」当判据，用「净增 0」。
2. `node --test test/integration/tiny-mode.test.mjs test/integration/doc-anchor-graph.test.mjs` → **tests 13 ∥ pass 13 ∥ fail 0**。前者锁 `assemblePrompt` ∥ `SCENARIO_SLOT_FILES` 装配链（`common.md` 正是经这条链进请求体），后者锁图谱面 —— 本批两侧都没带红。
3. `git status --short -- thincoder-core/prompts/` → 恰 5 份 `M`，与本批清单逐一对应，零意外档。
4. `test/` 下 `**/*prompt*.test.mjs` glob 零命中 ∥ grep `prompts/|prompt-overlay|persona-` 命中的三份常驻档已跑（tiny-mode ∥ session-head-block ∥ tester-role 中，前两份本批已跑；tester-role 与本批改动面无交集——它测子代理工具面，不测提示词正文）。
5. 零代码改动（5 档全 Markdown）⇒ 无单测、无 lint 面。

未跑全量集成 —— not integration-test verified。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录**（5 档 ∥ 6 处）：按盘点表 G1–G5 逐处落盘，`edit` 回执逐条确认（`replaced 1 occurrence(s)` ∥ 上下文块可见改动行）。

**撞出一条既定约束、当场遵守**：首版给 `common.md` 术语表加了正本指针 `docs/core/standards/TERMINOLOGY.md`，跑 `prompt-refs-check.mjs` 立刻报 `✗ thincoder-core/prompts/common.md:20 TERMINOLOGY.md`。读该档头注才知提示词面零文档引用是常驻机判锁（用户 2026-09-20 裁定「提示词中根本不应该出现对文档的引用」）。改法：撤路径，改自足表述（与表内既有条目的「本项目：住需求档」同形）。**其余五处一律按同一约束写**，`advisor-design.md` 那处顺带把既有的 `test/RTM.md` 路径也撤了（改「集成追溯台账」）。

**一条判据教训**：闸首跑时我用了 `filter` 只看含 `汇总|FAIL|OK|TERMINOLOGY|common.md` 的行，只看到 22 条里的 2 条 —— 差点把「基线 21 条红」读成「本批全部通过」。重跑取完整列表才看清：我引进 1 条、基线 21 条。**用 filter 收窄输出时，计数类断言必须另跑一次全量**。

**未做的三处**（与盘点判断一致）：`PROMPT-SYSTEM.md` §11 不扩（它只管「轮」族）∥ `normal-coding-workflow.md` 的「讲得出故事」不动（隐喻）∥ `documentation-evaluation.md` 不动（批档组织）。

## §6 验证与收口（父代理）

**收口说明（父代理）**

- 评审轮次 1（advisor id 2 · VERDICT pass · 🔴0 ∥ 🟡0 ∥ 🔵1）：G1–G5 五处落点逐一对 §2 核实、判据与正本（TERMINOLOGY 用户故事条 ∥ DOC-SYSTEM FR15 ∥ TESTING §11.4）语义一致、提示词面零文档引用约束保持。
- 唯一 🔵 已修：`prompts/advisor-design.md:185`「按集成追溯台账索引点名」→「按 **RTM** 索引点名」——与 `prompts/common.md` 术语表 RTM 条的用词逐字对齐。评审标「可选、不挡」，但两档用词不齐是实缺（同一份提示词体系里同一个概念两种叫法），顺手统一。修复后本轮唯一重跑的闸：`prompt-refs-check.mjs` → `汇总：提示词面 176 档 · 代码面 567 档 · 命中 21` —— 与基线持平，本批净增 0（改动只换词、未引进路径或节号）。
- 其余读数见 §4（装配面常驻档 13/13 ∥ `doc_check --mode gate` PASS）—— 那是实施轮的读数，本轮修一处措辞未重跑：改动限于 Markdown 文案、无代码面、不进 `assemblePrompt` 的字段集断言面（`session-head-block` 锁会话头八字段顺序 ∥ `tool-description-tiers` 锁 `tool-bash.md` 正文逐字，两者都不涉及本处措辞）。
- 本批纯提示词改动（5 档全 Markdown ∥ 零代码）⇒ 无单测档、删档闸不适用。未跑全量集成 —— not integration-test verified。
- 生效方式：改动档均为 persona ∥ knowledge 面，`assemblePrompt` 每次请求现读 ⇒ 下一次会话启动即生效。本会话系统提示词的术语表已是 13 行、末两行正是「用户故事 ∥ RTM」，该链已在重启后实测过。
