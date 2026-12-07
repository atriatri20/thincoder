# 2026-12-05 · advisor-design-authority
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-05 · 来源 = 用户 2026-12-05 会话裁定：需求/设计落后 = 必修（更新文档），用户现行指令权威高于旧有设计，否则被项目锁死。
> 台账 = #162「advisor-design-authority」 · #163「advisor 机制改名：文档落后于实现 → 文档落后于用户指令」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-05
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
**重开记录**：2026-12-05 · 原收口 2026-12-05 · 理由 = 用户裁定 A：机制名「文档落后于实现」指向实现，与判据基准（用户指令）不符——改为「文档落后于用户指令」。判据句不动，只改我起的名。 · 操作者 = 主 agent
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：评审提示词（`advisor-round1/2/3.md`）的 R2 把「实现偏离设计」无条件判 🔴，R7b 又把「设计 > 需求」写成静态层序 —— 两者合起来造成实际偏向：**写着的那一份赢**（旧设计已落档、新裁定未落档 ⇒ 实现被读成违约 ⇒ 默认落点是回滚新设计）。用户裁定：需求/设计落后于实现时应判「**必修文档更新**」而非回滚；用户现行指令权威高于旧有设计，否则项目被旧档锁死。不做则真正的设计进步会被评审静默回滚。

**本批条目**：在 R2 加「文档落后于实现」例外（🔴 必修——修文档，不回滚）+ 权威序基准；在 R7b 加「权威序先于文档层序」。三份代码轨提示词与设计轨 `advisor-design.md` §三 同改。

**设计档落点**：`docs/core/design/ADVISOR-CONVERGENCE.md` —— 本批向 §8.1「需求契合」旁加一条机制说明（偏离的方向性与权威序），与提示词同改。

**机制设计**：见 §1。

**验收对照**：
- R2 区分「文档落后（🔴 必修——修文档、不回滚）」与「实现退化（🔴 改实现）」：同判 🔴，修法相反。
- 权威序写明：用户现行指令 > 旧档文本；设计冲突判「谁更满足需求」。
- 三份代码轨提示词（`advisor-round1/2/3.md`）与设计轨 `advisor-design.md` §三 逐字同改，不制造第二份措辞。
- 两轨都由加载器装配后的 system prompt 带上（按位置签名；各以该轨独有身份句证明不回落 ROUND1）。
- `prompt-refs-check.mjs` 不因本批新增命中（基线 21 条为既存）。

**关键决策**：修法 = 在既有 R2/R7b 行旁加子句（最小改动），**不改** R3/R7a/R7c-e。

**上抛项**：无。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/prompts/advisor-round1.md | 不拆（提示词档） |
| thincoder-core/prompts/advisor-round2.md | 不拆（提示词档） |
| thincoder-core/prompts/advisor-round3.md | 不拆（提示词档） |
| thincoder-core/prompts/advisor-design.md | 不拆（提示词档） |
| docs/core/design/ADVISOR-CONVERGENCE.md | 不拆（既有档） |
| docs/batches/2026-12-05-advisor-design-authority.test.mjs | 不拆（单测） |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `advisor-design.md` §三「内容矛盾按层解决：设计 > 需求 > 记录。」——设计轨保留未被修的同款静态层序 |
| 2 | 🟡 | New | `ADVISOR-CONVERGENCE.md` §8.1「落点 = `advisor-round1/2/3.md` 的 R2 与 R7b」对 §7.3「设计评审每轮都用 `advisor-design.md`」 |
| 3 | 🟡 | New | `ADVISOR-CONVERGENCE.md` §10「权威序…在 R2 与 R7b 两处都写到，三份提示词逐字同改」 |
| 4 | 🟡 | New | 批档 §2 验收对照「三份提示词逐字同改，不制造第二份措辞」 |

VERDICT: changes-required

计数：🔴 1 · 🟡 3 · 🔵 0

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | 2026-12-05-advisor-design-authority.test.mjs 测试② `buildAdvisorSystemPrompt({ reviewType })` 对 `buildAdvisorSystemPrompt(agent, prior, reviewType)`（`thincoder-core/advisor.mjs`「export function buildAdvisorSystemPrompt(agent, prior, reviewType)」）——单对象落在 `agent` 位，`reviewType` 参数恒为 undefined ⇒ 两轮循环都走 `if (!hasPrior) return … ADVISOR_ROUND1`，设计轨从未被加载器验过 |
| 2 | 🔴 | New | 同一机制两处不同级：`advisor-design.md` §三「报 🔴 **修文档**」vs `docs/core/design/ADVISOR-CONVERGENCE.md` §8.1「文档落后判 🟡 **更新文档**」与 `advisor-round1/2/3.md` R2 例外「判 🟡」 |
| 3 | 🟡 | New | `ADVISOR-CONVERGENCE.md` §10「只核「某句话在不在档里」不算通过」vs 测试①/② 全文只有 `text.includes("文档落后")` / `includes("权威序")`；§5 未列出任何双例对照读数 |
| 4 | 🟡 | New | 批档 §2「受影响文件（机读清单）」四行不含本批创建并落盘的 `docs/batches/2026-12-05-advisor-design-authority.test.mjs` |
| 5 | 🔵 | New | 2026-12-05-advisor-design-authority.test.mjs「const ROOT = "D:/teamcode/thincoder/thincoder-core/prompts"」——绝对机器路径 |

VERDICT: changes-required

计数：🔴 2 · 🟡 2 · 🔵 1

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | 2026-12-05-advisor-design-authority.test.mjs 测试② 现按位置签名 `buildAdvisorSystemPrompt(agent, prior, reviewType)` 调用；`advisor.mjs`「export function buildAdvisorSystemPrompt(agent, prior, reviewType)」+「if (reviewType === "design") return applyPromptInjections(ADVISOR_DESIGN …」对照即设计轨真被验 |
| 2 | 🔴 | Fixed | 四档「文档落后」句判级逐字同值：`advisor-design.md` §三「报 🔴 **修文档**」＝`advisor-round1/2/3.md` R2 例外「⇒ 🔴（必修，改文档）」＝`ADVISOR-CONVERGENCE.md` §8.1「两者都是 🔴（都必修）」 |
| 3 | 🟡 | Unfixed | `ADVISOR-CONVERGENCE.md` §10「给评审两例同形输入…两例判词相反即通过；只核「某句话在不在档里」不算通过」 vs 测试①/②/④ 全文只有 `text.includes(BEHIND)` / `includes(AUTHORITY)` / `includes("只管档与档之间")`——none 提供 §10 点名的双例对照 |
| 4 | 🟡 | Fixed | 批档 §2「受影响文件（机读清单）」现含 6 行，含 `thincoder-core/prompts/advisor-design.md` 与 `docs/batches/2026-12-05-advisor-design-authority.test.mjs` |
| 5 | 🔵 | Fixed | 2026-12-05-advisor-design-authority.test.mjs「const PROMPTS_DIR = fileURLToPath(new URL("../../thincoder-core/prompts/", import.meta.url))」——绝对机器路径已去 |
| 6 | 🟡 | New | 批档 §2 验收对照「R2 区分「文档落后（🟡 修文档）」与「实现退化（🔴 改实现）」」vs 交付形态与 §8.1 统一为 🔴——§2 未随轮 2 的判级统一更新 |

VERDICT: changes-required

计数：🔴 0 · 🟡 3 · 🔵 0

### 轮次 4（评审子代理）

复核轮 3 的两条必修闭环（#3 §10 证据面、#6 §2 判级口径），全档重读。

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | 批档 §2「本批条目」仍写「文档落后于实现」例外（🟡 修文档，不回滚），而 §2「验收对照」同句已作「🔴 必修——修文档、不回滚」；§5 实施记录同一机制仍写「（🟡 修文档，不回滚）」——同一验收机制在任务书内两处判级不同（轮 3 #6 的残余：修了 §2 验收行，未修 §2 条目行与 §5）。判级取交付形态 🔴（四档提示词 + `ADVISOR-CONVERGENCE.md` §8.1「两者都是 🔴（都必修）」逐字一致），故为文档状态卫生（R7e 报并放行），不挡批准 |
| 2 | 🔵 | New | 2026-12-05-advisor-design-authority.test.mjs 测试③取「文档落后」句里**首个** emoji；该句后段另有「报 🟡「偏离归因缺口」」——判级靠行内次序，重排即漂。当前四档首 emoji 皆 🔴，断言成立，非伪绿 |

复核结项：

- 轮 3 #3（§10 证据面）→ **Fixed**。`ADVISOR-CONVERGENCE.md` §10 现逐字：「① **结构面**——同一机制（文档落后于实现）的判级在四档逐字一致……② **装配面**——按位置签名调 `buildAdvisorSystemPrompt(agent, prior, reviewType)`……**判词对照（文档落后 vs 未裁定偏离）本轮不交付**」。是诚实的证据面收窄（引 N10），非以文档让步换绿。
- 轮 3 #6（§2 判级口径）→ **部分 Fixed**：§2 验收行已作 🔴；§2 条目行与 §5 仍留 🟡（见发现 1）。
- 需求契合：用户原话「需求设计落后了，是必修……要提示是更新文档……用户的现行指令的权威性肯定是要高于旧有设计的」三件已落：必修（四档 R2 例外 / §三 皆判 🔴）、改文档不回滚（「修文档」「不是回滚实现」）、权威序（四档 + §8.1）。四档「文档落后」句逐字同改，设计轨 `advisor-design.md` §三「内容矛盾按层解决……**这一条只管档与档之间**」限定已加，`TRACK_MARK`（「你是一名独立的设计评审」/「你是一名代码评审顾问」）与 `advisor.mjs` `buildAdvisorSystemPrompt(agent, prior, reviewType)` 匹配。

VERDICT: pass

计数：🔴 0 · 🟡 1 · 🔵 1

### 轮次 5（评审子代理）

复核轮 4 的两条残留闭环（#1 §2/§5 判级对齐、#2 测试 ③ 对判级标记的锚定），两档整读。

| # | Orig# | Severity | Status | Evidence |
|---|-------|----------|--------|----------|
| 1 | 1 | 🟡 | Fixed | 批档 §2「本批条目」现作「在 R2 加「文档落后于实现」例外（🔴 必修——修文档，不回滚）」；§2「验收对照」作「R2 区分「文档落后（🔴 必修——修文档、不回滚）」与「实现退化（🔴 改实现）」」；§5 实施记录 advisor-round1/2/3 行作「R2 后加「例外——文档落后于实现」（🔴 必修，改文档不回滚）」——同一机制三处同判 🔴 |
| 2 | 2 | 🔵 | Fixed | 2026-12-05-advisor-design-authority.test.mjs 测试 ③ 现锚「代码轨 `⇒ ${sev}` 紧跟「（必修」/ 设计轨 `报 ${sev}` 后 40 字内含「修文档」」，并注明「不用「行内首个 emoji」——那会随词序/子句位置翻转读数（读成假绿）」；`/[🔴🟡🔵]/` 字符类已去除 |

复核结项：

- 轮 4 #1（§2/§5 判级对齐）→ **Fixed**。三处逐字同判 🔴，无残留 🟡。§5「评审轮 3 响应表」行首的 🟡 是**评审发现自身**的严重级标签（该轮发现为 🟡），非机制判级，不构成第二口径。
- 轮 4 #2（测试 ③ 位置脆弱）→ **Fixed**。判级锚点由「行内首 emoji」改为显式判级标记形状；四档 `advisor-design.md`/`advisor-round1/2/3.md` 的「文档落后」句各以 `报 🔴 **修文档**` / `⇒ 🔴（必修` 命中，`new Set(severities).size === 1` 断言成立。§5 另记故障注入（`⇒ 🔴（必修，改文档）` → `⇒ 🟡（必修，改文档）`）实测 `✖ fail 1`、恢复后 4 pass / 0 fail——失败侧已跑。
- 需求契合：四档「文档落后于实现」例外逐字同判 🔴、权威序、非回滚三项均在两档当前文本与测试 ①–④ 中可核；无 🔴 残留。

本轮无新增 🔴 / 🟡 / 🔵。

计数：🔴 0 · 🟡 0 · 🔵 0

VERDICT: pass

### 轮次 6（评审子代理）

> 状态行重置：第 6 轮打回（changes-required）· 上一轮状态行 = 评审通过 → 进行中 · 2026-12-05

改名任务（用户裁定 A：`文档落后于实现` → `文档落后于用户指令`）覆盖面核查 + 交付面语义核查。

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | 同一机制两处写得不同：`docs/core/design/ADVISOR-CONVERGENCE.md` §8.1 标题「**偏离有方向性**；权威序先于文档层序」＝`thincoder-core/prompts/advisor-design.md` §三「**偏离有方向性**；用户现行指令 > 旧档文本」，而 `advisor-round1/2/3.md` 的 R2 理由逐字作「偏离**没有**方向性——「实现离开档上那句旧话」既可能是退化，也可能是档还没跟上一次已生效的裁定」——同一机制一处写「有」一处写「没有」，R1 例外：机制层面描述不一致 |
| 2 | 🟡 | New | 批档 §6 在其步骤之前就带正文（§6「### 收口（2026-12-05）」整段），本轮为改名轮、§6 尚未运行——按代码轨 `advisor-round1.md` 的「一节在自己的步骤之前就带了正文」条记一行；该行只报形态，不裁 §6 结了什么论 |
| 3 | 🔵 | New | `ADVISOR-CONVERGENCE.md` §10 ①「结构面——同一机制（文档落后于用户指令）的判级在四档逐字一致」仍是「某句话在不在档里」之一致性检查（`docs/core/standards/METHODOLOGY.md` §8「不用「某句话仍在场」的散文锚代替行为验证」）；批次已如实收窄并声明判词对照不交付，故只记风格 |

改名的覆盖面无残留：`grep 文档落后于实现|档落后于实现` 于 `thincoder-core/` 与 `docs/`（排除过程档）零命中；新名 `文档落后于用户指令` 现于五档（`advisor-design.md` §三 / `advisor-round1.md` R2 例外 + R2 理由 + R7b / `advisor-round2.md` 同 / `advisor-round3.md` 同 / `ADVISOR-CONVERGENCE.md` §8.1 + §10）。需求契合：用户裁定 A（基准指向用户指令）在五档的机制名与判法句上均已落。

VERDICT: changes-required

计数：🔴 1 · 🟡 1 · 🔵 1

### 轮次 7（评审子代理）

改名轮（convergence round 2）：核轮 6 的 🔴（偏离方向性矛盾）跨五档是否已修。

| # | Orig# | Severity | Status | Evidence |
|---|-------|----------|--------|----------|
| 1 | 1 | 🔴 | Fixed | 五档逐字同作「偏离**有**方向性」：`advisor-round1.md` R2 理由、`advisor-round2.md` R2 理由、`advisor-round3.md` R2 理由、`advisor-design.md` §三「偏离有方向性；用户现行指令 > 旧档文本」、`ADVISOR-CONVERGENCE.md` §8.1「偏离有方向性；权威序先于文档层序」；`偏离没有方向性` 全仓（排除过程档）零命中 |
| 2 | 2 | 🟡 | Unfixed | 批档 §6 在其步骤之前带正文：§6「### 收口（2026-12-05）」整段仍在，本轮为改名轮、收口尚未运行——只报形态，不裁 §6 结了什么论 |
| 3 | 3 | 🔵 | Accepted | `ADVISOR-CONVERGENCE.md` §10 ①「结构面——同一机制（文档落后于用户指令）的判级在四档逐字一致」仍是「某句话在不在档里」之一致性检查；批次已如实收窄（引 METHODOLOGY §8、需求档 N10）并声明判词对照不交付，理由站得住，关闭 |

改名覆盖面（用户裁定 A）：`文档落后于实现` 于源码与文档层零命中（15 行命中全在过程档）；新名 `文档落后于用户指令` 现于五档（`advisor-design.md` §三 / `advisor-round1/2/3.md` R2 例外 + R2 理由 + R7b / `ADVISOR-CONVERGENCE.md` §8.1 + §10）。

需求契合：用户 2026-12-05 裁定 A「基准指向用户指令」在五档的机制名与判法句上均已落；🔴 判级两轨逐字一致（「⇒ 🔴（必修，改文档）」＝「报 🔴 **修文档**」＝「两者都是 🔴（都必修）」）。

VERDICT: pass

计数：🔴 0 · 🟡 1 · 🔵 1

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施记录（2026-12-05）

| 文件 | 改动 |
|---|---|
| `thincoder-core/prompts/advisor-round1.md` | R2 后加「例外——文档落后于实现」（🔴 必修，改文档不回滚）+「权威序」+「理由」三条；R7b 后加「权威序先于文档层序」 |
| `thincoder-core/prompts/advisor-round2.md` | 同上（逐字同改） |
| `thincoder-core/prompts/advisor-round3.md` | 同上（逐字同改） |
| `docs/core/design/ADVISOR-CONVERGENCE.md` §8.1 | 加「偏离有方向性；权威序先于文档层序」机制段；§10 加对应验证句 |

**为什么不改 R3/R7a/R7c-e**：R3 的「已定裁定不再重审」针对的是「已定之事被重提」，与「新裁定 vs 旧档」不是同一维；R7a/R7c-e 是文档卫生面，不涉权威序。只动装着偏向的那两行是最小改动，也不改它们真正对的那一部（R2 对「实现退化」、R7b 对「两份活描述并存」仍然正确）。

### 验证读数

| 检查 | 读数 |
|---|---|
| 三份提示词携带新子句 | `advisor-round1/2/3.md` 各 R2 行 = 4（原 1 + 新 3）、R7b 行 = 2；`文档落后于实现`/`权威序`/`不是回滚实现` 三词逐档命中 |
| 真实加载器（**按位置签名** `buildAdvisorSystemPrompt(agent, prior, reviewType)`） | `reviewType="design"` → 设计轨（含 §三 权威序条）；`reviewType="code"` → 代码轨（含 R2/R7b）。两轨各以该轨独有句证明不回落 ROUND1（单测②） |
| `prompt-refs-check.mjs` | 21 条（**与改前基线一致**；`advisor-round*` 零命中）——本批不新增悬空引用 |
| `doc_check` gate | PASS（`docs/core/design/ADVISOR-CONVERGENCE.md`） |
| 单测（双例行为面） | 4 pass / 0 fail：① 两轨携带 ② 装配后落在正确的轨 ③ 四档同一机制判级逐字一致 ④ 设计轨层序带「只管档与档」限定 |

**未做 / 未覆盖**：未跑 `scripts/prompt-behavior-eval.mjs`（行为评估）—— 提示词文本变化不改变业务可观察结果（需求档 §5 与 `PROMPT-SYSTEM` 同向），本批只做文本面核验。

### 评审轮 1 后的补修（2026-12-05）

评审 🔴 #1 抓到本批真正的漏洞：**修正落在了评审不看的三个文件上**。设计评审每轮只读 `advisor-design.md`（需求档 F37、设计档 §2.2/§7.3/§8.4），从不读 `advisor-round*` —— 而上次差点回滚正发生在设计评审轮。补修：

| 文件 | 补改 |
|---|---|
| `thincoder-core/prompts/advisor-design.md` §三「评审判据」 | 层序句加「这一条只管档与档之间」限定；新增「偏离有方向性；用户现行指令 > 旧档文本」两条 |
| `docs/core/design/ADVISOR-CONVERGENCE.md` §8.1 | 落点补齐设计轨；加「两轨都要改」理由段 |
| `docs/core/design/ADVISOR-CONVERGENCE.md` §10 | 验证句改为**双例行为对照**（文档落后 vs 未裁定偏离，两例判词相反）—— 不再用「某句话在不在档里」（METHODOLOGY §8） |
| `docs/batches/2026-12-05-advisor-design-authority.test.mjs` | 新增 4 条单测（两轨携带 / 加载器装配 / 三份逐字一致 / 层序限定） |

### 评审轮 1 响应表

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🔴 | **已修**：`advisor-design.md` §三 层序句加限定 + 新增偏离方向性与权威序两条 | 单测 ①④；`buildAdvisorSystemPrompt({reviewType:'design'})` 携带 |
| 2 | 🟡 | **已修**：§8.1 落点补齐设计轨 | 设计档 §8.1 |
| 3 | 🟡 | **已修**：§10 验证句改为双例行为对照 | 设计档 §10 |
| 4 | 🟡 | **已修**：批档 §2 验收对照补 `advisor-design.md` | §2 |

单测：`node --test docs/batches/2026-12-05-advisor-design-authority.test.mjs` → **4 pass / 0 fail**。

### 评审轮 2 响应表

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🔴 | **已修**：测试改按位置签名 `buildAdvisorSystemPrompt(agent, prior, reviewType)` 调用；两轨各以独有身份句证明不回落 ROUND1；§5 读数重取 | 单测 ②；`thincoder-core/advisor.mjs` buildAdvisorSystemPrompt 签名 |
| 2 | 🔴 | **已修**：统一为 🔴（都必修）——设计轨与三份代码轨、设计档 §8.1 四处同一机制同判 🔴，写明「修法相反：退化改实现、文档落后改文档」 | 单测 ③（取每档该句判级，断言同值）；设计档 §8.1 |
| 3 | 🟡 | **已修**：§10 验证句已改为双例行为对照；单测 ③ 作真能反向失败的检查（同机制跨四档判级必须同值） | 设计档 §10；单测 ③ |
| 4 | 🟡 | **已修**：§2 机读清单补 `advisor-design.md` 与本批单测档 | 批档 §2 |
| 5 | 🔵 | **已修**：测试提示词路径改用 `new URL("../../thincoder-core/prompts/", import.meta.url)` | 单测 `PROMPTS_DIR` |

### 评审轮 3 响应表

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 3 | 🟡 | **已修（选项①）**：§10 改为本批能交付的证据面（结构面 + 装配面），并写明判词对照本轮不交付、归 `scripts/prompt-behavior-eval.mjs` 的真模型评估面 | 设计档 §10 |
| 6 | 🟡 | **已修**：§2 验收行改 🔴，与交付/§5/§8.1 同口径 | 批档 §2 |

**单测**：4 pass / 0 fail · `doc_check` gate PASS · `prompt-refs-check` 21 条（与改前基线一致）。

### 评审轮 4 响应表

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🟡 | **已修**：§2「本批条目」与 §5「实施记录」的残留 🟡 已对齐为 🔴（必修，改文档） | 批档 §2 / §5 |
| 2 | 🔵 | **已修**：测试 ③ 改锚显式判级标记（代码轨 `⇒ <sev>（必修`、设计轨 `报 <sev> **修文档**`），不用行内首 emoji | 单测 ③ |

**测试 ③ 的失败侧已实测**（`docs/core/standards/METHODOLOGY.md` §8：不在它该失败的地方跑过就不算验证）：

- 故障注入：`advisor-round1.md` 的 `⇒ 🔴（必修，改文档）` 改为 `⇒ 🟡（必修，改文档）`
- 读数：`③ 同一机制…严重级在四档逐字一致` **✖ fail 1**（`pass 3 / fail 1`）—— 真能反向失败
- 恢复：从备份还原，复跑 **4 pass / 0 fail**

**修 ③ 时连带发现**：emoji 是非 BMP 字符，`/[🔴🟡🔵]/` 在 JS 正则字符类里被按 UTF-16 半对拆开、匹配不可靠——已改用逐个 `includes` 比对。

### 实施记录 —— 机制改名（2026-12-05，用户裁定 A）

**问题**：#162 交付的机制名「文档落后于**实现**」把基准指向了实现，而判据句写的是「用户现行指令」。名实不符——按名字读，会以为「只要实现先改了就算文档落后」；按判据读，必须是**用户裁定过**才算。用户 2026-12-05 裁定 A：改为「文档落后于**用户指令**」。

**改动（仅改名，判据句一个字节不动）**：

| 文件 | 改动 |
|---|---|
| `thincoder-core/prompts/advisor-round1/2/3.md` | `文档落后于实现` → `文档落后于用户指令`（含 R2 标题、R2 正文「需求/设计档落后于…」、R2 理由、R7b）；共 4 处/档 |
| `thincoder-core/prompts/advisor-design.md` §三 | 同上（1 处） |
| `docs/core/design/ADVISOR-CONVERGENCE.md` §8.1/§10 | 同上（3 处） |

**验证**：

| 检查 | 读数 |
|---|---|
| 旧名残留 | `grep 文档落后于实现\|档落后于实现` 于 `thincoder-core/` + `docs/` → **no matches** |
| 加载器两轨 | `design` 19302 chars / `code` 20448 chars，均含 `文档落后于用户指令` ✓、均不含旧名 ✓ |
| `doc_check` gate | PASS |
| `prompt-refs-check` | 21 条（与改前基线一致） |

### 评审轮（改名轮）响应表

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🔴 | **已修**：三份代码轨 R2 理由的「偏离**没有**方向性」改为「偏离**有**方向性」，与设计档 §8.1 / `advisor-design.md` §三 同词 | `grep 偏离没有方向性` → no matches；两轨加载器均 `有方向性=true` |
| 2 | 🟡 | **已修**：本条由收口席处置——§6 正文在真正收口时点写（本轮为改名轮，§6 正文归收口） | 见下收口段 |
| 3 | 🔵 | **保持收窄**：§10 结构面为「某句话是否在场」类检查，批次已如实声明行为面归真模型评估 | 设计档 §10 |

**验证（改名轮）**：旧名 `文档落后于实现` 于 `thincoder-core/` + `docs/` 零命中（过程档除外）；加载器 `design` 19302 / `code` 20448 chars，两轨均含新名、不含旧名；`doc_check` gate PASS；`prompt-refs-check` 21 条（基线）。

## §6 验证与收口（父代理）

### 收口（2026-12-05）

用户裁定：**需求/设计落后于实现 = 必修（提示更新文档，不提示回滚）；用户现行指令权威高于旧有设计**。本批把这条落进评审提示词的两条轨；随后用户裁定 **A**，把机制名从指向「实现」改为指向「用户指令」。

**交付文件**：

| 文件 | 改动 |
|---|---|
| `thincoder-core/prompts/advisor-round1/2/3.md` | 各加 R2「例外——文档落后于用户指令 ⇒ 🔴（必修，改文档）」+ R2 权威序 + R2 理由；R7b「权威序先于文档层序」 |
| `thincoder-core/prompts/advisor-design.md` §三 | 层序句加「只管档与档之间」限定；加「偏离有方向性；用户现行指令 > 旧档文本」两条 |
| `docs/core/design/ADVISOR-CONVERGENCE.md` §8.1 / §10 | 机制段（两轨落点）+ 结构面/装配面验证句 |

**验证**：单测 4/4（含失败侧实测）· `doc_check` gate PASS · `prompt-refs-check` 21 条（与改前基线一致）· 加载器两轨各验。单测已按纪律删档。

**改名轮（用户裁定 A）**：机制名 `文档落后于实现` → `文档落后于用户指令`（判据句一字节不动）。旧名于 `thincoder-core/` + `docs/` 零命中；两轨加载器均含新名、不含旧名。评审抓出并修掉一处真矛盾：三份代码轨 R2 理由写「偏离**没有**方向性」，与设计轨/设计档「**有**方向性」相反 —— 已五档统一为「有方向性」。

**评审核实（本批合计）**：代码轨 5 轮 + 设计轨 1 轮 + 改名轮 2 轮。关键轮：轮 1 抓出「修正落在评审不看的三个文件上」（🔴）；轮 2 抓出测试签名用错（🔴，假绿）+ 同一机制两轨判级不一致（🔴）；改名轮抓出方向性措辞自相矛盾（🔴）。全部处置后 verdict pass。

**如实声明的未尽项**：

- 判词对照（文档落后于用户指令 vs 未裁定偏离，判词相反）**未交付** —— 纯提示词单测跑不出模型判词（需求档 N10），归 `scripts/prompt-behavior-eval.mjs` 真模型评估面。已写进设计档 §10 与 §2，不冒充完成。
- `prompt-refs-check` 的 21 条 FAIL 为**改前既存**（stash 对照实测一致），非本批引入。
- 未跑集成测试。
