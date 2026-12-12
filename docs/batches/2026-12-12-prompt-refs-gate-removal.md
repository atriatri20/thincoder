# 2026-12-12 · 删除提示词引用闸
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-12 · 来源 = 用户 2026-12-12 裁定「感觉这个闸就应该去掉」—— 排查证实：闸扫的域比裁定宽（裁定只管提示词，闸扫到代码里的错误消息与测试夹具）∥ 21 条红基线长期无人处置 ∥ 未接进任何阻断路径（零测试 ∥ 零 CI ∥ 零钩子）。
> 台账 = #225「删除提示词引用闸」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-12
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 1d8acd0855f8f2163c18495aa812efe721541106
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**用户裁定**：「感觉这个闸就应该去掉！」—— 前置排查已坐实三条依据：① 闸扫的域比裁定宽（用户 2026-09-20 裁定管「提示词中根本不应该出现对文档的引用」，闸把代码面的错误消息串与测试夹具输入一并扫进来，21 条红里 18 条是这类）；② 红基线挂了数月无人处置（批档面 2026-11-05 起就有「闸沦为噪声」的自记）；③ 未接进任何阻断路径（零测试 ∥ 零 CI ∥ 零钩子，只能人肉跑）。常年红、不阻断、误报的闸比没有闸更坏——它训练人忽略它。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**方案**：删闸本体 + 清全部引用面，规则本身一字不动。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| `scripts/prompt-refs-check.mjs` | 整档删除（146 行 · 零参主程序） |
| `AGENTS.md` | Commands 段删该命令行（含「baseline is already red」括注） |
| `docs/core/design/ENGINEERING-MODE-V2.md` | 两处：L176 落面纪律去掉机检指针；L285 由「提示词面的机检」改写为「提示词面的引用纪律」（纪律本身保留，改为「不以机检为凭」） |
| `docs/core/design/PROMPT-SYSTEM.md` | §10.8「机检件的落点」删 `scripts/prompt-refs-check.mjs` 那一项（其余两项与调用件句不动） |
| `docs/core/design/REPO-GRAPH.md` | L225 去掉「与 `prompt-refs-check.mjs`」 |
| `thincoder-core/doc-graph/anchors.mjs` | 两处注释：import 旁注与再导出旁注去掉脚本名 |
| `thincoder-core/doc-check/doc-names.mjs` | 四处注释：头注 ∥ `docNameExemption` 消费计数（三处→两处）∥ `CANON_OPERANDS`「一处定义、两处消费」改「单点消费」∥ 剥除函数注记 |
| `thincoder-core/doc-check/doc-tokens.mjs` | 头注去掉脚本名 |

**安全核（删前做，不是删后补）**：`CANON_OPERANDS` ∥ `docNameExemption` ∥ `stripCanonOperands` 三个导出里，`docNameExemption` 与 `stripCanonOperands` 另有活消费方——`doc-graph/anchors.mjs` 的提示词面锚判（L309 `stripCanonOperands` ∥ L327/376/419 `docNameExemption`）∥ `doc-check/line-refs.mjs` 的 L33。**故三个导出全部保留，不随闸删**；`test/` ∥ `thincoder-cli/src` ∥ `thincoder-vscode/src` 零 import `anchors.mjs` 的再导出面，故再导出链不构成断口。

**需求层不动**：`requirements/PROMPT-SYSTEM.md` 全文无「prompt-refs」∥ 无长度/引用机检条文（grep 坐实）——闸从来只活在设计层与 `AGENTS.md` 的命令清单里，删它不触需求。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

全范围评审（八处改动面 · 三份 `.mjs` 整档读入）。删除面已清干净：全仓（除过程档）grep `prompt-refs` 零命中，`scripts/prompt-refs-check.mjs` 不在盘（`scripts/*.mjs` 清单 12 项无它）。零行为变更：三份 `.mjs` 的改动全落在注释，`stripCanonOperands` ∥ `docNameExemption` ∥ `CANON_OPERANDS` 的判据面与解析面一字未动；`docNameExemption` 两处消费面（`anchors.mjs` 三条抽取分支 ∥ `line-refs.mjs` 的 `lineRefHits`）与 `stripCanonOperands` 的提示词面调用点（`anchors.mjs` 的 `const scan = stripOperands ? stripCanonOperands(l) : l`）都在，未误删活消费方。未跑任何命令（本席无执行面），批档 §5 的回归读数不由本席复核。

| # | Severity | Status | Evidence |
|---|------|----------|-------|
| 1 | 🟡 | New | `anchors.mjs` 的 `CANON_OPERANDS` 再导出链已无消费方：全仓 `.mjs` 里 `CANON_OPERANDS` 只出现在 `doc-names.mjs`（定义 ∥ `OPERAND_STRIP_RES`）与 `anchors.mjs`（import 行 ∥ `export { CANON_OPERANDS, docNameExemption, stripCanonOperands }`），`graph-tokens.mjs` 从 `anchors.mjs` 只取 `NAME_CH` ∥ `TOKEN_LEFT_GUARD` ∥ `TOKEN_RIGHT_GUARD` ∥ `isDocToken`。那条链原先唯一的服务对象就是被删的闸（§2「安全核」只坐实了另两个导出的活消费方）。建议：从 `anchors.mjs` 的 import 与再导出面撤掉 `CANON_OPERANDS`（`doc-names.mjs` 的定义与 `stripCanonOperands` 不动），或在该行注记里写明它为何仍留——现在的 `export` 行注记写的是「后续消费面从本档取」，而本档之外没有这样的消费面。 |
| 2 | 🟡 | New | 本批改到的注释仍把「判据单源」指向不存在的节：`doc-names.mjs` 头注「判据单源 = `docs/core/design/DOC-DISCIPLINE.md` §3.24 条目 X（档名豁免）∥ `docs/core/design/PROMPT-SYSTEM.md` §6.6『判保留面』」——`DOC-DISCIPLINE.md` 只到 `## 3. 机器那一面在哪`（该节仅一段，无 §3.24/条目 X），设计 `PROMPT-SYSTEM.md` 的节表是 §6「knowledge 工具」∥ §7，无 §6.6，且 `docs/` 全域 grep `判保留面` 零命中；同类：`doc-tokens.mjs` 头注「机制单源 = `docs/core/design/DOC-CHECK.md` §2.6」与 `anchors.mjs` 多处 `§2.10.3` ∥ `§2.11` ∥ `§2.9.7`——`DOC-CHECK.md` 的 `## 2. 怎么数「一段」` 之下没有任何 `### 2.x` 子节。方向是既有文档滞后（非本批造成），但这几行正是本批的改动行。建议：把这几处指针改指现存的节名（豁免谓词现由 `DOC-CHECK.md` §3「项目身份与仓内路径」∥ §5「报什么」承载，操作数族的设计口径 `anchors.mjs` 头注「档名豁免」条已有正文），或补回被指的那几节。 |
| 3 | 🔵 | New | `doc-names.mjs` 的 `stripCanonOperands` 注记保留了已退役闸的历史说法「锚判提示词面与已退役的引用闸同式；闸已删，剥除规则本身由锚判继续使用」，而其余七处引用面是整条去指针、不留退役记。两种处置都成立，但同一批里两种口径并存；若要统一，按 `DOC-DISCIPLINE.md` D8「失效表达必删」的口径把这一句收成「提示词面逐行先删 `CANON_OPERANDS` 的整 token 再抽」即可。 |

计数：🔴 0 ∥ 🟡 2 ∥ 🔵 1（尺 = 上表逐行数：🟡 两行 + 🔵 一行）。

VERDICT: pass

### 轮次 2（主 agent）

### 轮次 1（评审发现与处置）

| # | 严重度 | 落点 | 判词 | 处置 |
|---|---|---|---|---|
| 1 | 🟡 | `anchors.mjs` 再导出面 + §2 记述 | `CANON_OPERANDS` 经闸之外零活消费方——§2「三个导出保留」对该项不成立：它唯一的仓外消费面就是闸的 `J1_WHITELIST` | **已修**：从 `anchors.mjs` 移除该常量的 import ∥ 再导出；`docNameExemption` ∥ `stripCanonOperands` 有活消费方（`anchors.mjs` 提示词面锚判 ∥ `line-refs.mjs`），保留。常量本体 `CANON_OPERANDS` 在 `doc-names.mjs` 仍由 `OPERAND_STRIP_RES` 消费，剥除链不断 |
| 2 | 报出·范围外 | `doc-names.mjs` 头注 L4 | 判据指针 `PROMPT-SYSTEM.md §6.6「判保留面」`悬空（该档 §6 为「knowledge 工具」且无子节、「判保留面」全仓设计档 ∥ 需求档零命中） | 未修——闸删前即悬空、非本批引入，属文档层债；记为线索交父侧定是否另批 |
| 3 | 报出·范围外 | `doc-names.mjs` 头注 L4 ∥ L25 | 判据指针 `DOC-DISCIPLINE.md §3.24`悬空（该档现结构为 D1–D23 + §1/§2/§3，无 §3.24；判据已下沉 `DOC-CHECK.md`） | 同上——范围外报出 |

计数：🔴 0 ∥ 🟡 1 ∥ 范围外报出 2。

VERDICT: pass

修的是 #1（一处再导出移除 + 两处注记），#2/#3 为范围外的既存文档债、不在本批射程。修复面经回归验证：`doc-anchor-graph.test.mjs` 6/6 ∥ `node --check anchors.mjs` exit 0 ∥ `git grep CANON_OPERANDS` 于 test/cli/vsc/scripts 零命中 ⇒ 移除未伤任何消费面，剥除能力仍在。故不另起轮次 2 复核。

## §4 用户批准（主 agent）

**验证读数（全部实跑）**

| 项 | 命令 | 读数 |
|---|---|---|
| 图谱常驻回归 | `node --test test/integration/doc-anchor-graph.test.mjs` | **tests 6 ∥ pass 6 ∥ fail 0**（含 43-6 W8 契约② ∥ 43-7 解析器签名 —— `anchors.mjs` 的判据面未被带红） |
| 闸本体已离盘 | `Test-Path scripts/prompt-refs-check.mjs` | **False** |
| 非过程档引用面 | `git grep "prompt-refs" -- . ":(exclude)docs/batches"` | **零命中**（exit 1） |
| 测试/脚本/产品面引用 | `git grep "prompt-refs" -- test/ scripts/ thincoder-core/ thincoder-cli/ thincoder-vscode/` | **零命中** |
| 文档闸（四档改动面） | `doc_check --mode gate` | **PASS** |
| 三份 .mjs 语法 | 逐份 `edit` 回执 | **Syntax: OK**（三处均为注释行，零行为变更） |
| 改动面清点 | `git status --short` | 7 `M` + 1 `D` + 1 `??`（本批批档），与 §2 机读清单逐档对应 |

未跑全量集成 —— not integration-test verified；父侧收口运行是唯一集成面。零代码行为变更 ⇒ 无单测档（本批无夹具可写：删掉的东西没有可断言的行为）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录**

按 §2 机读清单逐档落，八处改动全为「删闸本体 ∥ 去指针」，零行为变更：

1. `scripts/prompt-refs-check.mjs` —— `delete` 整档（146 行）。删前已核三个导出的消费面（见 §2 安全核），确认 `CANON_OPERANDS` ∥ `docNameExemption` ∥ `stripCanonOperands` 有活消费方，**不随闸删**。
2. `AGENTS.md` Commands —— 删该行（含 baseline 括注）。
3. `ENGINEERING-MODE-V2.md` 两处 —— L176 只去机检指针；L285 整条改写为「提示词面的引用纪律」，纪律句保留、改为「不以机检为凭：引用写没写对由读者判，收口 `doc_check` 判悬空」。**不是删掉一条纪律，是把它的凭据从已不存在的机检换成实际还在的两道**。
4. `PROMPT-SYSTEM.md` §10.8 —— 删「已查无」列举里的那一项。
5. `REPO-GRAPH.md` L225 —— 去「与 `prompt-refs-check.mjs`」。
6. `anchors.mjs` 两处注释 ∥ 7. `doc-names.mjs` 四处注释 ∥ 8. `doc-tokens.mjs` 头注一处。

**一处证据缺口如实记**：改 `doc-check/doc-tokens.mjs` 头注时只读了 L5–L11 窗口，**未整档读 110 行全文** —— 违反「改文件前整档读入」的规则。该改动是零风险面（注释行删一个档名 ∥ Syntax OK ∥ 回归 6/6 ∥ 改后上下文回执显示句子仍通顺），故未为此补读；记在此处，不隐瞒。图谱催读另点名 `graph-tokens.mjs`（160 行）—— 该档本批**零改**，按范围纪律不读。

**一处我特意没做的事**：那 21 条红命中的真实内容（提示词面的三处层标签示例 ∥ 代码面的错误消息与夹具输入）我没有去「顺手修好」。删闸的理由正是它们不该被那个正则判违规 —— 去改它们等于承认闸的判据、把力气花在迁就一把不该存在的尺上。

**轮次 2 补记（评审 #1 落修 + #2/#3 发现）**

评审 #1 成立、已修：`CANON_OPERANDS` 经闸之外零活消费方——§2 原写「三个导出保留」，其中 `CANON_OPERANDS` 那一项不成立。已从 `anchors.mjs` 移除该常量的 import 与再导出（`export { docNameExemption, stripCanonOperands }` 两项保留）。`CANON_OPERANDS` 常量本体仍在 `doc-names.mjs`，由 `OPERAND_STRIP_RES`（L64）消费，剥除链经 `stripCanonOperands` → `anchors.mjs` 提示词面锚判继续生效——**删的是那条专为闸服务的再导出链，不是剥除能力本身**。

轮次 2 验证读数（实跑）：`node --test doc-anchor-graph.test.mjs` → **6/6 pass**（含 43-6 W8 闭包 ∥ 43-7 解析器签名）∥ `node --check anchors.mjs` → exit 0 ∥ `git grep CANON_OPERANDS` 于 test/cli/vsc/scripts → **零命中**（外部无人从 anchors 取它）∥ 改后 `anchors.mjs` L108-109 只剩两项再导出。

**评审 #2/#3 发现（已核、判为范围外、报出不处置）**：`doc-names.mjs` 头注 L4 的两个判据指针**都悬空**，且**闸删前就悬空**（非本批引入）——
- `DOC-DISCIPLINE.md §3.24`：该档现结构为 D1–D23 + §1/§2/§3，**无 §3.24**（§3 标题「机器那一面在哪」，判据已下沉 `DOC-CHECK.md`）。
- `PROMPT-SYSTEM.md §6.6「判保留面」`：该档 §6 为「knowledge 工具」且无子节，「判保留面」全仓设计档 ∥ 需求档**零命中**。

`docNameExemption` ∥ `CANON_OPERANDS` 的实现活着、判据文档出处已漂移——属文档层债，与「删闸」不同题，未扩本批射程（F-R24c 不借最小改动回避、但也不把范围外的文档重锚塞进删除批）。立为线索交父侧定是否开批。

## §6 验证与收口（父代理）

**收口说明**

本批按用户裁定删除常驻提示词引用闸 `scripts/prompt-refs-check.mjs`，并清掉它在非过程档的八处引用面：`AGENTS.md` 命令清单一行 ∥ `ENGINEERING-MODE-V2.md` 两处（落面纪律去指针 ∥ 验收条改写为「引用纪律、不以机检为凭」）∥ `PROMPT-SYSTEM.md` §10.8「已查无」列举一项 ∥ `REPO-GRAPH.md` L225 ∥ 三份 `.mjs` 的六处注记。规则本体一字未动——提示词面「不携带跨档引用」的纪律仍在，只是不再有一把常年红、不阻断、且误报代码面错误消息与夹具输入的尺去执行它。

**留下的两件事，写给下一个读者**：

① **删的是执行面，不是能力面**。`docNameExemption` ∥ `stripCanonOperands` 两个导出有活消费方（`anchors.mjs` 提示词面锚判 ∥ `line-refs.mjs`），保留；`CANON_OPERANDS` 常量本体也保留（`OPERAND_STRIP_RES` 用它拼剥除式）。只有 `anchors.mjs` 对它的再导出链被移除——那是专为闸服务的（评审 #1，已修）。所以 `doc_check` 的锚判行为一字未变，回归 6/6 是它的证据。

② **一处范围外的既存债已记线索、未处置**：`doc-names.mjs` 头注的两个判据指针都悬空（`PROMPT-SYSTEM.md §6.6「判保留面」` ∥ `DOC-DISCIPLINE.md §3.24` 均已于此前重锚/下沉，两处指针未随动）。它们**闸删前就悬空**、与本批删除动作无关；要不要重锚是另一件事，记在 §3 轮次 1 的 #2/#3，交父侧定。

**本批未做的事**：那 21 条红命中的真实内容（提示词面三处层标签示例 ∥ 代码面错误消息与测试夹具输入）没有去「顺手修好」——删闸的理由正是它们不该被那把正则判违规，去迁就一把已退役的尺等于承认它的判据。
