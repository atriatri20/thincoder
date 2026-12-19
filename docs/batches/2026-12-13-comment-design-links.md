# 2026-12-13 · comment-design-links
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-13 · 来源 = 用户裁定（2026-12-13）：本会话注释指路评估给出三条建议，用户回复「我觉得1/2/3都应该做」—— ① 注释指路约定进标准层与提示词 ② 注释抽取扩到七支非 JS/TS 语言 ③ code-cites 取锚点（镜像文档侧节级断链）。。
> 台账 = #238「comment-design-links」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-13
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 6e51523a28727214cba9c28d20e12c12050cfe6c
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**普查证据行**：查过的面 = `docs/core/standards/METHODOLOGY.md`（F3-3 是标准层唯一注释条目，管质量不管指路）∥ `docs/core/standards/CODE-TIER.md`（档位线 500 ∥ 800，量法 `countContentLines`）∥ `docs/core/standards/TERMINOLOGY.md`（无相关条目）∥ `docs/core/design/REPO-GRAPH.md` §2 ∥ §3 ∥ §6 ∥ `docs/core/requirements/REPO-GRAPH.md` F1 ∥ 验收 1 ∥ 验收 14 ∥ `thincoder-core/prompts/knowledge/normal-coding-workflow.md` ∥ `prompts/common.md` ∥ `prompts/persona-eng-coder.md` ∥ `prompts/knowledge/normal-work-management.md` ∥ `prompts/knowledge/project-records.md`。**relevant**：`extractJsDocCites` → `code-cite` → `code-cites` 机制链已在（批 #236 前建成）∥ 设计档 §2 的「新增语言四落点」∥ 需求 F2 与验收 1 的「注释与字符串不当作引用、不产生伪边」∥ golden-set 的 `code-cite-reaches-design-doc` 常驻面。**irrelevant / 查过没有相关的**：提示词面**没有**任何「注释里怎么写才能被机器读到」的约定（无标记词表 ∥ 无位置要求 ∥ 无格式规范）—— 四条命中全是行为要求；`docs/core/design/DOC-CHECK.md` §8 只讲档位线判法，不讲注释。

**本批条目**

| # | 条目 | 落点 |
|---|---|---|
| ① | 注释指路约定进标准层 | `METHODOLOGY.md` §3 表新增 F3-5（要求 + 验收两格） |
| ① | 同一约定的提示词面 | `prompts/knowledge/normal-coding-workflow.md`「做法与任务类型相配 · 通用」条补一句 |
| ② | 注释抽取扩到七支非 JS/TS 语言 | 新增 `doc-graph/comment-parsers.mjs`（语言 → 注释语法表 + 共享抽取器）；八支 `parse*` 各加 `docCites` |
| ③ | `code-cites` 取锚点 | 锚点抽取器从 `md-parsers.mjs` 提到共享档；`code-cite` 行的 `detail` 带 `anchor:`；`edges.mjs` 的 `code-cite` 支加节级断链 |

**受影响的既有机制（三条，都会改行为，逐条写明）**

1. **SQL 注释形 `#`**：`stripSqlComments` 的注释词表含 `#[^\n]*`（L409），所以 `#` 打头的行在 SQL 里是注释、不是行内字符串。新增的语言支必须**把「该语言的行注释符表」一起判**，否则会去 SQL 字符串字面量里抽 `docs/…md` —— 那正是需求验收 1「字符串不当作引用」明令禁止的。设计档 §2 已记过这个坑（`SELECT '#'` 一类）。
2. **Python `#` 的双重身份**：同上，Python 的 `#` 是行注释符，抽 `#` 面天然安全；但 `"""` docstring 内的 `#` 是字符串内容，不是注释 —— docstring 按整块抽，不再二次判 `#`。
3. **块注释重叠**：既有 `extractJsDocCites` 用两条独立正则（块 ∥ 行），一行里 `// 见 docs/a.md 与 docs/b.md` 只走行注释支。新抽取器保持同口径（每支各扫自己的面），不引入「行注释嵌在块注释里」的重叠去重 —— 现有 `seen` 键（`raw\0line`）已挡住重复落边。

**关键决策**

- **`DOC_PATH_RE` 的 `docs/` 前缀限定保留，不扩到仓内任意 `.md`**：`code-cite` 面答的是「这个源码档归哪份设计档」，而仓内 `.md` 含 README ∥ 各子包 CHANGELOG ∥ RTM 表 —— 扩了会把「提到」当「归属」。批 #236 已实测过这个噪音形态（写 `x.md` 时凭空长出 missing 边）。本批只扩**语言覆盖**与**锚点**，不扩**路径面**。
- **锚点抽取器搬家，不复制**：`extractAnchor` ∥ `ANCHOR_TITLE_RE` ∥ `ANCHOR_NUM_RE` 从 `md-parsers.mjs` 提到共享档，两侧同一实现。复制成两份必漂（批 #236 的 `#slug` 教训就是同一判据写在两处、改一处漏一处）。`anchorValid` 留在原处不动 —— 它是判据面不是抽取面，且 `edges.mjs` 已按此引用。
- **`code-cite` 的 `detail` 从恒空串改为携带 `anchor:`**：旧库行 `detail = ""` ⇒ 读作无锚点，与 `doc-path` 面同一向后兼容形（批 #237 已核过这条机制）。

**受影响文件（机读清单）**

```
| 档 | 分拆方案 |
|---|---|
| thincoder-core/doc-graph/comment-parsers.mjs | 新建（本批落盘长度即设计时长度；纯注释面抽取，不接 `parseCodeFile` 分派） |
| thincoder-core/doc-graph/md-parsers.mjs | 移出 `extractAnchor` 与两条 `ANCHOR_*` 正则到共享档，本档改为导入（净减） |
| thincoder-core/doc-graph/code-parsers.mjs | 改前 535 行、越设计时线 500 —— 处置：**本批内拆**，把 `DOC_CITE_PATH_RE` ∥ `extractJsDocCites` 移入新建的 `comment-parsers.mjs`，八支只留 `docCites` 一行调用；拆后回落 500 线内 |
| thincoder-core/doc-graph/edges.mjs | `code-cite` 支加锚点解码与节级断链（+约 12 行，改前 312 行） |
| thincoder-core/doc-graph/store.mjs | `code-cite` 行改写 detail（+约 3 行，改前 237 行） |
| docs/batches/2026-12-13-comment-design-links.test.mjs | 单元测试档，收口时删 |
```

**测试覆盖**：本批单测住 `docs/batches/`、`node --test` 直达、收口时删 —— 锁八条行为：Python `#` 形 ∥ C#/Go/Rust 的 `//` 与 `///` 形 ∥ C/C++ 块形 ∥ Java Javadoc 形 ∥ SQL 的 `--` 形 ∥ SQL 字符串里的 `docs/` 不成边 ∥ 注释带 `§N` 抽得出锚点 ∥ 无 `docs/` 前缀的 `.md` 不成边。常驻面 `test/integration/doc-anchor-graph.test.mjs` 六条同轮跑绿（含 43-7 签名 —— 本批改了三个解析档，签名必须变）。

**验收对照**：需求验收 1「注释与字符串不当作引用、不产生伪边」—— 对八支语言逐一实测（含 SQL 字符串反例）；验收 14 的节级断链能力镜像到代码→文档方向；F2 的语言清单不变（注释抽取不是新语言，是既有语言的既有面补齐）。

**上抛项**：① 约定只进标准层与提示词，**不进 doc_check 的机器闸** —— 机器判「这个源码档有没有归属设计档」需要判据「什么算归属」（新档 ∥ 脚本 ∥ 一次性探针算不算），而那个判据项目里没有；发明它等于替用户定范围。落为上抛。② 八支语言的注释抽取对外部仓的指路习惯**无数据**（本仓外部仓样本 0）—— 做了才知道有没有人用，如实报。

## §3 设计评审（评审子代理）
## §4 用户批准（主 agent）

**用户裁定（2026-12-13）**：本会话注释指路评估给出三条建议 —— ① 约定进标准层与提示词 ② 注释抽取扩到十支语言 ③ code-cites 取锚点（镜像文档侧节级断链）。用户回复逐字：「我觉得1/2/3都应该做。」

**授权口径** = §2 四条：约定落点两处 ∥ 新建 `comment-parsers.mjs` ∥ `extractAnchor` 搬 `anchor-tokens.mjs` ∥ `code-cite` 落边加锚点。**未越界项**：不动 `DOC_PATH_RE` 的 `docs/` 前缀判据 ∥ 不自行给存量源码档补指路注释（那是全仓 447+ 档的重写，超出本批授权面）∥ 不进 doc_check 机器闸（§2 上抛项①）∥ 不动 `markdown.mjs` 的同名 `slugify`。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**改动面（全部主 agent 直接实施，未派子代理）**

新建两档 —— `doc-graph/comment-parsers.mjs`（133 行；十支语言的注释语法表 + `extractDocCites`）、`doc-graph/anchor-tokens.mjs`（35 行；`extractAnchor` 单源）。

改六档 —— `code-parsers.mjs`（删 `DOC_CITE_PATH_RE` ∥ `extractJsDocCites` 共 45 行，十支 `parse*` 各加 `docCites` 一行；**535 → 493 行，回落设计时线 500 内**，拆法按 §2 承诺）∥ `md-parsers.mjs`（锚点两形搬出，200 → 177 行）∥ `edges.mjs`（`code-cite` 支解锚点 + 节级断链，312 → 320）∥ `store.mjs`（`code-cite` 行写 detail 编码 ∥ `PARSER_SOURCES` 补两新档，237 → 240）∥ `golden-set.mjs`（一条 expect 文案补语言覆盖面）。

文档面四处 —— `METHODOLOGY.md` F3-5 新行 ∥ `normal-coding-workflow.md`「注释指路」条 ∥ 设计档 §2（推翻「代码头注不取锚点」旧文）∥ §6 三条归属行 ∥ 需求档验收 14 尾句。

**实施期两个真错（都是实现错、不是测试错，逐条记）**

① **正则共享 `lastIndex` 挂死**：`extractDocCites` 第一版让 `push` 内部自己扫段，与外层循环共用同一个 `DOC_CITE_PATH_RE` —— push 的 `exec` 落空把 `lastIndex` 归零，外层于是从 0 重找同一匹配，**无限循环**。表现是 `execute` 探针与单测都静默超时、stdout 空、exit 1；靠同步落盘的日志文件定位到「卡在 go 支」才确诊（三档 import 探针全 OK 证明不是加载期问题）。修法：`push` 改为直接收 token 原文与余段，内部不做第二次正则扫描。教训写进函数注释。

② **py 剥串吞掉 docstring**：第一版对声明了 `stringsRe` 的语言**整档**先剥串，而 Python 的三引号 `"""` 被串正则按空串匹配吃掉两个引号，docstring 块因此不存在、块注释支扫不到 —— 单测 1 报「应两条实得一条」。修法：块注释相扫**原文**，剥串只作用于**行注释相**。这条同时暴露了另一个已避开的坑：C 系八支若也剥串，注释里的撇号（`// don't`）会吞掉后半行真指路 —— 所以剥串按语言声明、不做全局。

**验证读数（全部本会话实跑）**

- 本批单测 **8/8 pass**（`docs/batches/2026-12-13-comment-design-links.test.mjs`）∥ 常驻集成面 `doc-anchor-graph.test.mjs` **6/6 pass**（含 43-7 签名 —— 本批改三个解析档 + 新增两档，签名确实变了）。
- 全仓重抽（`forceRebuild`，3429ms）：`code-cites` **ok 857 ∥ missing 111 ∥ anchor-missing 16**；`raw_refs` 的 `code-cite` 行 1369、其中带锚点 **104**；文档向边 ok 2297 ∥ missing 64（与批 #237 收口读数逐条相同 —— 本批未动文档侧判据，这是回归证据）。
- **16 条 `anchor-missing` 逐条抽查为真**：`LEDGER.md` 标题表实读（有 `3.1`–`3.4`、无 `3.8`）∥ `TUI.md` 标题表实读（只到 `6. 验证`，无 `6.8` ∥ `6.8.2`）∥ `SESSION.md` ∥ `SESSION-OBSERVABILITY.md` 同样核过。模式一致：全是「父节号在、子节号漂了」的既有文档债 —— 新能力抓到的第一份真实清单，此前 `code-cites` 把它们一律记成 `ok`。
- 七档 `node --check` 全 OK ∥ `doc_check mode=gate` **PASS**（设计档 ∥ 需求档 ∥ 标准层 ∥ 提示词 ∥ 两份新建档）。
- `code-cite by lang` 全 js —— 本仓 1255 份 code/test 档全是 js（1101 + 154），**不是**别的语言抽取断了：单测 2 逐支验过 cs ∥ go ∥ rs ∥ java ∥ c，单测 3 ∥ 4 验过 sql。外部仓与非 JS 仓的用量仍无数据（§2 上抛项②）。

## §6 验证与收口（父代理）

**验证读数（全部本会话实跑，收口前最终一轮）**

- 本批单测 **9/9 pass**（9 条：8 条既有 + 评审 #5 修复后新增的 7b「同行同目标不同节号两条都在」）∥ 常驻集成面 `doc-anchor-graph.test.mjs` **6/6 pass**（含 43-7 签名 —— 本批新增两档、改三档，签名变化被它锁住）。
- 全仓重抽（`forceRebuild`）：`code-cites` **ok 857 ∥ missing 110 ∥ anchor-missing 16** ∥ `raw_refs` 的 `code-cite` 行 1368、带锚点 **105**；文档向边 **ok 2299 ∥ missing 64**（missing 与批 #237 收口基线逐条同 —— 本批未动文档侧判据；ok 2297→2299 的两条增量 = 去重键带锚点后同行同目标不同节号新落的两条真引用，7b 单测锁的就是它）。
- **自产噪音清零过程**（本批自己的示例 token 曾被自己的抽取器抽成真引用，批 #236 同款、第二次踩）：四档注释与需求档验收 14 的示例改中文占位名后复测 —— `code-cite` raw 1375→1368、missing 112→110、doc-facing missing 65→64，`x.md` 相关自产行归零。剩余 `x.md` missing 行（`doc-names.mjs` ∥ `DOC-SYSTEM.md` ∥ `doc-types.mjs` 等）全部是本批之前的存量债，不在本批改动面。教训已写进 `comment-parsers.mjs` 头注（「本档注释里的示例一律用中文占位名」）。
- **16 条 `anchor-missing` 逐条抽查为真**（`LEDGER.md` ∥ `TUI.md` ∥ `SESSION.md` ∥ `SESSION-OBSERVABILITY.md` 四份标题表实读）：全是「父节号在、子节号漂了」的既有文档债 —— 此前 `code-cites` 把它们一律记成 `ok`，新能力抓到的第一份真实清单。
- 七档 `node --check` 全 OK ∥ `doc_check mode=gate` **PASS**（设计档 ∥ 需求档 ∥ 标准层 ∥ 提示词 ∥ 两份新建档）。
- `code-cite by lang` 全 js：本仓 1255 份 code/test 档全是 js —— 非 JS 支由单测 2 ∥ 3 ∥ 4 逐支验过（cs ∥ go ∥ rs ∥ java ∥ c ∥ sql），外部仓用量无数据（§2 上抛项②）。

**评审**：第 1 轮 `advisor(type=code)` VERDICT **pass**（🔴0 ∥ 🟡3 ∥ 🔵4）。处置：#1（§1 边种词表补 `code-cites`）∥ #2（§6 归属行去 `extractAnchor` 所有权）∥ #3（头注残留 `preCleaned` 旧文）∥ #4（恒真断言改锁真实既有行为）∥ #5（去重键带锚点 + 7b 单测）∥ #7（越根判据含中段 `/../`，两支同修）全部修完；#6（行中块注释漏扫）被本批探针**证伪** —— `blockRe` 是全文扫描、不锚行首，实测 `size_t n = 0; /* 见 … */` 抽得到。修后复跑三条验证面全绿（上文读数即修后读数）。
