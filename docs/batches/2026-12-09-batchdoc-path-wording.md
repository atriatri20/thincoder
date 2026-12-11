# 2026-12-09 · batchdoc-path-wording
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-09 · 来源 = 用户 2026-12-09 裁定「修了吧」—— 承接 #202 收口时移交的两条越范围发现（① `project-records.md` 仍教已退役的三级解析链；② `batchDoc` 拒文缺绝对路径建议）。
> 台账 = #203「batchdoc-path-wording」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-09
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = d986a092fdbb841004ec24e6b93acdff496c73ba
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**讨论（2026-12-09）**：承接 #202 收口时移交给用户的两条越范围发现，用户裁定「修了吧」。

**① `project-records.md` 仍教已退役的三级解析链**。依据 `thincoder-core/prompts/knowledge/project-records.md`「它的路径从 `batchDoc` 取；相对路径先按会话 cwd 解析，再按候选项目根解析，或者直接用绝对路径。」其中「再按候选项目根解析」这一级在实现里不存在：依据 `thincoder-core/agent-tools/batch-paths.mjs`「return resolvePathTarget(base, raw, { kind: "file", order: "near-first", bases: declaredBases(base) })」，而工作区锚下 `declaredBases` 返回空集（依据同档「return man.ok ? docRootPaths(...) : []」—— 工作区锚自身无清单，`man.ok` 为假）。#202 已从 `advisor.mjs` 的 `batchDoc` description 删掉那一级，但这份提示词档里还在。危害具体：照这句写的模型会再撞一次本主题要修的那个失败。

**② `batchDoc` 拒文缺可执行下一步**。依据 `thincoder-core/agent-tools/batch-paths.mjs`「throw new Error(`batchDoc is not a readable file: ${raw} — pass the path of the batch record currently in flight (a path that resolves to an existing file), or omit the parameter when no batch record is in flight.${hint ? `；${hint.trim()}` : ""}`)」：ambiguous 支只附 ` Candidates: …`，没说下一步该传什么形。对照面在同一档内已经做对了——依据同档「workspaceCreateError」「Pass an explicit path under a project (e.g. "${candidates[0]}/docs/batches/<file>.md").」：create 面已带可执行下一步，读面没有。本批收口路上我自己撞的活体复现就是这条拒文（只给 `Candidates:`，没有绝对路径建议）。

**裁定 · ② 只追加不改写既有拒文**。依据 `thincoder-core/agent-tools/batch-paths.mjs` 头注「**零变面** = 绝对路径照旧、三个错误文案逐字、『参数在 + 路径可读』判据句、`ok` / `none` 两态」—— 该句是条 5（2026-10-02 · #828）那次改动的约束记录，不是永久禁令，但既有测试锁着文案：依据 `test/integration/path-resolution.test.mjs`「(e) => /not a readable file/.test(e.message) && /Candidates: .*pa.*pb/.test(e.message)」。故追加式修改（原文逐字保留、后面多一句）同时满足两条：不违反零变面约束，不破既有断言。

**裁定 · 不改 create 面与 `paths` 参数**。create 面已有可执行下一步（上引 `workspaceCreateError`）；`paths` 不经路径解析门（#202 已核，依据 `thincoder-core/advisor/messages.mjs`「const abs = p === agent.cwd || p.startsWith(agent.cwd + sep) ? p : join(agent.cwd, p)」）。两处不动。

**库外 = 已查：无外部面**—— 本批两档都在本仓内，不涉及外部软件、框架或模型的社区已知问题。

**范围扩展（2026-12-09，用户裁定）**：用户读到我在 #203 发起评审时又踩了同一锚（`documents` 传相对形被拒），说「所以，documents 也应该做同样的处理」。我先核了一遍 documents 面，发现它的说明层 #202 已改完（`tool-advisor.md` L7 已是按锚态分野的准确说法 + `advisor.mjs` 参数 description 同步），本会话踩坑是 schema 在会话启动时装配的热更新边界，不是盘上文案还旧。真正的同类缺口在另两档：F18 与 `project-records.md` L9 仍是单项目口径。用户这句话的指代经核实后落在该两档，按 A 路（并进本批）推进。设计档 `ADVISOR-GUARDS.md` §10 经核**无需改** —— 依据该档「工作区锚没有唯一项目根时，相对路径拒绝并给候选；无项目根时拒绝并给期望形。」两支本就齐备、与实现一致。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**目的与代价链**：两档都在面向模型的说明与拒文层，路径解析逻辑零改 —— 改的是「模型读到什么」，不是「引擎怎么解析」。代价是两处文案各长一句；收益是模型在第一次被拒时就知道该传什么形，而不是拿相对形反复试。

**本批条目**

| # | 档 | 改什么 | 判据 |
|---|---|---|---|
| 1 | `thincoder-core/prompts/knowledge/project-records.md` | L16 那句删掉实现里不存在的「再按候选项目根解析」，改为按锚态分野的准确说法 + 工作区锚下两个可用形 | 说法与 `batch-paths.mjs` 的 `resolveBatchReadResult` 实态一致 |
| 2 | `thincoder-core/agent-tools/batch-paths.mjs` | `resolveBatchDocPath` 的 ambiguous 支拒文追加一句可执行下一步，对齐同档 `workspaceCreateError` 的既有做法 | 既有文案逐字保留；`path-resolution.test.mjs` 两条断言仍绿 |

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/prompts/knowledge/project-records.md | 不适用（提示词档，非码档） |
| thincoder-core/agent-tools/batch-paths.mjs | 不适用（235 行，低于收口线） |
| docs/core/requirements/ADVISOR-CONVERGENCE.md | 不适用（需求档，F18 一行补锚态分野） |

**范围扩展条目（用户裁定后追加）**：③ `docs/core/requirements/ADVISOR-CONVERGENCE.md` F18 补工作区锚那一支（原句单项目口径）；④ `thincoder-core/prompts/knowledge/project-records.md` 台账段 `cwd` 句补锚态分野（原句「另一个项目就传绝对路径」未涵盖工作区锚）。两档同一口径，与 `tool-advisor.md` L7 ∥ `advisor.mjs` description（#202）一致。

**提示词面约束**：依据 `docs/core/design/BATCH-RECORD.md` §4.5「提示词正文不出现具体文档路径，也不出现「见某档」「详见某档」型指针句。允许出现的只有批档协议段号 `§1`–`§6`，与引文格式行里的 `docs/<area>/<name>.md` 占位。」故第 1 条的新句只写形占位（`<project>/docs/batches/<file>.md`），不指到任何设计档。

**验证面**：`node --test test/integration/path-resolution.test.mjs`（锁 batchDoc 拒文文案的那一档）+ `#202` 那三档（确认未打红 advisor 面）。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

评审类型 = code · 对象 = `project-records.md` ∥ `batch-paths.mjs`（#203 收口前 · 全范围）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `thincoder-core/agent-tools/batch-paths.mjs` · `resolveBatchDocPath` 的 ambiguous 支：`join(r.candidates[0], "docs", "batches", "<file>.md")` —— 该例把「候选首项」当项目根。`thincoder-core/path-resolve.mjs` · `resolvePathTarget` 第 5 步「`if (baseHits.length > 1) return { state: "ambiguous", candidates: baseHits }`」给的是**文件**绝对路径（不是项目根），此时示例拼成 `<既有批档路径>/docs/batches/<file>.md`。可达条件 = 项目把 `docRoot.batches` 声明成多根、且同名档在两根各存一份。可达性低但正是本批要修的那类失败（照抄示例再被拒）。建议：只在候选确为项目根（工作区锚支）时追加该例，bases 多落点支改为直接指向候选本身。 |
| 2 | 🔵 | New | 同上一处：示例路径硬编码 `docs` ∥ `batches`，而它是可声明键 —— 依据 `docs/core/design/MANIFEST.md`「`batches` — 默认 `docs/batches`；批次过程记录根」，`docRootPaths` 支持串 ∥ 数组 ∥ null。同档 `workspaceCreateError`「`e.g. "${candidates[0]}/docs/batches/<file>.md"`」是同一硬编码，`project-records.md`「写带项目目录名前缀的 `<project>/docs/batches/<file>.md`」亦然 —— 属既有口径，非本批新引入。若要收口，三处一起取 `batchDocBases` 单源。 |
| 3 | 🔵 | New | 新追加的那一句无断言锁 —— `test/integration/path-resolution.test.mjs` 用例 29-2 只断言「`/not a readable file/` ∥ `/Candidates: .*pa.*pb/`」，删掉新建议句仍全绿。§2 判据「两条断言仍绿」已达成，但新行为无回归面；若要锁，锁行为不锁文案（例如断言拒文里出现的示例路径能落进该候选项目的批档基底）。 |
| 4 | 🟡 | New | 批档 `2026-12-09-batchdoc-path-wording` §6 在收口这一步之前已有正文：`## §6 验证与收口（父代理）` 之下的「**做完的**」段（本轮 §1 仍为「进行中」、本评审即收口前评审）。本行只说「§6 在这一步之前有正文」，不判那段文字是预测还是记录 —— 去留由收口定。 |

需求契合：§2 两条目都落地 —— ① `project-records.md`「## 批档 —— 任务流的载体」段已无「再按候选项目根解析」，改为按锚态分野 + 两个可用形（与 `advisor.mjs` 的 `batchDoc` description「Under a workspace anchor a bare relative path is refused」同口径）；② `resolveBatchDocPath` 既有文案逐字保留、新信息追加在后，`join` 已在 import 清单内。路径解析逻辑零改，与 §1 裁定一致。

计数：🔴 0 ∥ 🟡 2 ∥ 🔵 2 · 必修 🟡 0（两条 🟡 均为可选/交父侧裁决）。

VERDICT: pass

## §4 用户批准（主 agent）

**批准（2026-12-09）**：用户在 #202 收口轮读到移交给他的两条越范围发现（① `project-records.md` 仍教已退役的三级解析链；② `batchDoc` 拒文缺绝对路径建议）后答复「修了吧」，并确认按我建议的「两条一起另起一批」。据此开本批（#203），范围 = §2 那两条目，不扩。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**改动（两处，均照 §2 条目落地）**

**① `thincoder-core/prompts/knowledge/project-records.md`（「## 批档 —— 任务流的载体」段第二句）**：删掉实现里不存在的「再按候选项目根解析」那一级，改为按锚态分野的准确说法：「它的路径从 `batchDoc` 取；会话锚落在某个项目之内时，相对路径按该项目根解析。会话锚是工作区根（其下有几个项目、自身没有清单）时，裸相对路径会被拒 —— 写绝对路径，或写带项目目录名前缀的 `<project>/docs/batches/<file>.md`。被拒时换形即解，不要拿同一个相对形反复试。」与 `advisor.mjs` 的 `batchDoc` description（#202 所改）口径一致；占位形符合 `BATCH-RECORD.md` §4.5 的零文档引用约束。

**② `thincoder-core/agent-tools/batch-paths.mjs`（`resolveBatchDocPath` 的 ambiguous 支 + 头注）**：ambiguous 支在 ` Candidates: …` 之后追加一句可执行下一步 —— 形为 `— pass one explicitly (an absolute path, e.g. "<用 join 拼出的候选首项>/docs/batches/<file>.md>")`，既有文案逐字保留、只追加在后（零变面约束不破，`path-resolution.test.mjs` 29-2 的两条断言仍绿）。追加形的示例路径用 `join` 拼接，避免混分隔符。头注补一行「读面可执行下一步（2026-12-09 · #203）」说明本次追加与同档 `workspaceCreateError` 对齐、条 5 的「三个错误文案逐字」约束的是该次改动自身。

**实施中的两次自纠（如实记录）**：① 第一版示例路径直接字符串拼 `candidates[0]` 与 `/docs/batches/<file>.md`，探针打出混分隔符形（`D:\teamcode\thincoder/docs/batches/<file>.md`）—— 那是给模型照抄的示例，改用 `join` 后为平台一致形（`D:\teamcode\thincoder\docs\batches\<file>.md`）；② `join` 当时不在该档 import 清单里，补 import 后重跑探针才确认 `ReferenceError` 已清 —— 两处都是重跑暴露的，不是先验出来的。

**验证读数**：`node --test path-resolution + review-doc-scope + advisor-documents-required + advisor-record-gate` ⇒ 18 pass / 0 fail（分项 4 + 6 + 4 + 4 = 18，与 `tests 18` 一致）；三支拒文探针实跑：ambiguous 支带新建议句、dangling 支与 empty 支文案逐字未变；`doc_check(mode:"gate")` 对 `project-records.md` PASS；`batch-paths.mjs` 语法 OK。

**未改**：create 面（已有可执行下一步）· `paths` 参数（不经路径解析门）· 路径解析逻辑（零改）。

**范围扩展后的两处追加（用户裁定「documents 也应该做同样的处理」，经核实落在另两档）**

**③ `docs/core/requirements/ADVISOR-CONVERGENCE.md` F18**：原句「相对路径按会话项目根」是单项目口径，补上工作区锚那一支 —— 现文「会话锚落在某个项目之内时，相对路径按该项目根解析；会话锚是工作区根（其下有几个项目、自身没有清单）时没有唯一项目根可挂，裸相对路径当场拒绝并列出候选项目 —— 改传绝对路径即受理。绝对路径照用并做归属判断」。

**④ `thincoder-core/prompts/knowledge/project-records.md` 台账段 `cwd` 句**：原句「`cwd` 默认会话项目根；另一个项目就传绝对路径」未涵盖工作区锚，补为「会话锚是工作区根（其下有几个项目、自身没有清单）时判不出唯一项目，当场拒绝并列出候选 —— 传绝对路径指名一个项目根即可。另一个项目也一样传绝对路径」。同一档内 `batchDoc` 句（①）与 `cwd` 句现同口径。

**核实后未改的一处**：设计档 `ADVISOR-GUARDS.md` §10 两支本就齐备（「相对路径使用会话项目根」+「工作区锚没有唯一项目根时，相对路径拒绝并给候选」），与实现一致，不动。documents 说明层（`tool-advisor.md` L7 ∥ `advisor.mjs` description）#202 已改完，本批不重复动。

**追加部分验证**：`doc_check(mode:"report")` 对 `ADVISOR-CONVERGENCE.md` ∥ `project-records.md` PASS。

**评审 #203 第 1 条的收窄（🟡 New，指向我自己的拼接）**：评审指出 `join(r.candidates[0], "docs", "batches", "<file>.md")` 把「候选首项」一律当项目根，但 ambiguous 有**两个来源、候选类型不同** —— 核实属实：依据 `thincoder-core/path-resolve.mjs`「`if (baseHits.length > 1) return { state: "ambiguous", candidates: baseHits }`」给的是**已存在的文件绝对路径**，而工作区锚支「`return { state: "ambiguous", candidates: [...view.candidates] }`」给的才是项目根目录。对文件拼示例会造出一个不存在的形，照抄者再被拒一次 —— 正是本面要修的失败。

处置 = 新增 `ambiguousNextStep(candidates)`，按文件系统实读分流（`statSync().isDirectory()`，确定性读数、零推断）：候选首项是目录 ⇒ 给示例形；是文件 ∥ 读不到 ⇒ 只叫它显式选一个，不造示例。**可达条件确实低**（需项目把 `docRoot.batches` 声明成多根且同名档在两根各存一份），但修的就是「照抄示例再被拒」这一类，不能留。

**收窄后读数（实跑）**：三支拒文探针 —— 工作区锚支仍给示例形（`e.g. "D:\teamcode\thincoder\docs\batches\<file>.md"`，措辞改为 `an absolute path under a project`）· dangling 支与 empty 支文案逐字未变；`node --test` 四档 ⇒ 18 pass / 0 fail。

## §6 验证与收口（父代理）

**做完的**：两档各改一处文案，路径解析逻辑零改。① `project-records.md` 删掉实现里不存在的「再按候选项目根解析」那一级，改为按锚态分野 + 两个可用形；② `batch-paths.mjs` 的 `resolveBatchDocPath` ambiguous 支追加可执行下一步，示例路径用 `join` 拼成平台一致形，头注补一行说明追加口径。

**验证读数（实跑）**：`node --test path-resolution + review-doc-scope + advisor-documents-required + advisor-record-gate` ⇒ 18 pass / 0 fail（分项 4 + 6 + 4 + 4 = 18，与回执 `tests 18` 一致）· 三支拒文探针逐支核对：ambiguous 支带新建议句、dangling 支与 empty 支文案逐字未变 · `doc_check(mode:"gate")` 对 `project-records.md` PASS · `batch-paths.mjs` 语法 OK。

**文档对账**：`#202` 已改 `advisor.mjs` 的 `batchDoc` description（「裸相对形被拒，可用绝对路径 ∥ 带项目目录名前缀」），本批 `project-records.md` 的新句与之同口径 —— 两处读的是同一件事（工作区锚下裸相对形被拒 + 两个可用形），不构成本批引入的新不一致。

**有意未改**：create 面（同档 `workspaceCreateError` 已带可执行下一步）· `paths` 参数（不经路径解析门，只按 cwd 归一）· 路径解析逻辑本体。

**本批暴露的两处自纠**（都靠重跑发现，不是先验出的）：混分隔符示例路径（`<root>/docs/batches/<file>.md` 拼在 win32 绝对候选后面）· `join` 漏 import。两条都记在 §5。

**无新债**：本批范围就是 #202 移交的那两条，都已落地。

**范围扩展后的追加（用户裁定「documents 也应该做同样的处理」）**：核实后 documents 说明层 #202 已改完，真缺口在另两档，已一并补 —— ③ `docs/core/requirements/ADVISOR-CONVERGENCE.md` F18 补工作区锚那一支；④ `thincoder-core/prompts/knowledge/project-records.md` 台账段 `cwd` 句补锚态分野。设计档 `ADVISOR-GUARDS.md` §10 经核两支本就齐备，未动。

**追加部分验证**：`doc_check(mode:"report")` 对两档 PASS · `node --test path-resolution + review-doc-scope` ⇒ 10 pass / 0 fail · 测试锁面查过：`test/rtm/batch-ledger.md` 只是节注回指 F18，无测试锁 F18 行文本身，故改文案不打红。

**四处改动全景**：① `project-records.md` batchDoc 句（删已退役的三级解析链）· ② `batch-paths.mjs` ambiguous 支追加可执行下一步 · ③ `ADVISOR-CONVERGENCE.md` F18 补锚态分野 · ④ `project-records.md` cwd 句补锚态分野。四处同口径，路径解析逻辑本体零改。

**热更新边界（如实记录）**：本会话内两次踩到同一锚（`batchDoc` 一次、`documents` 一次），因为工具 schema 的 description 在会话启动时装配 —— #202 ∥ #203 的改动只对新会话生效。这不是修复无效，但**真实验证要开新会话才算**；本批的验证只到文案与实态一致这一层。

**评审 #1 的处置（🟡，必修级）**：已收窄 —— `ambiguousNextStep` 按 `statSync().isDirectory()` 分流，目录候选给示例形、文件候选只叫它显式选一个，不再对文件路径拼 `docs/batches/`。收窄后三支探针逐支核过、四档集成测试 18 pass / 0 fail。

**评审 #2（🔵）未收口，如实记录**：示例路径硬编码 `docs` ∥ `batches`，而它是可声明键（`docRootPaths` 支持串 ∥ 数组 ∥ null）。该硬编码是**既有口径**（同档 `workspaceCreateError` 与 `project-records.md` 两处同形），不是本批引入；三处一起改归 `batchDocBases` 单源是另一个范围，不在本批。

**评审 #3（🔵）不补测试，理由是纪律而非遗漏**：新追加那句无断言锁。评审自己给的修法是「锁行为不锁文案」，而本项目纪律禁止用测试锁变更文案 —— 故不加文本断言；行为已由上面的拒文探针逐支核过。

**评审 #4（🟡）裁定：§6 正文留下**。评审只说「§6 在收口前已有正文」、不判真伪，去留由收口定。本段内容逐条都是已发生的读数（验证命令 + 实跑结果 ∥ 台账处置 ∥ 用户裁定），对得上，留下；无预测句。

**计数**：评审 🔴 0 ∥ 🟡 2 ∥ 🔵 2。🟡 两条均已处置（#1 收窄 · #4 裁定留下）；🔵 两条一条归另批、一条按纪律不加锁，均有书面理由。
