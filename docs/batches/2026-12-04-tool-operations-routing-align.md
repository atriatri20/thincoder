# 2026-12-04 · tool-operations-routing-align
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-04 · 来源 = 用户 2026-12-04：「tool-operations.md 也要改」——承上一批（#154，清 common.md 的 ⑧ 口径矛盾 + ⑩ 重复）后，把知识主题层 `thincoder-core/prompts/knowledge/tool-operations.md` 的路由措辞收敛到与母版/运行时出口同一口径。。
> 台账 = #155「tool-operations-routing-align」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-04
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**任务**：把 `thincoder-core/prompts/knowledge/tool-operations.md` 的路由措辞收敛到与母版 `common.md` / 运行时出口 `prompt-overlays.mjs` 同一口径。

**现状（已整档 read，103 行）**：
- `:26` 探索顺序已写 `repo_graph(...) → read（完整源码/文档）→ doc_search / code_search / grep`，`:27` 已写「grep 只做定位收尾」——**与母版口径一致**，本批不动。
- `:73` 表行 `ls` / `glob` / `grep` / `tree` → 「列目录 / 按模式找文件 / 正则搜索 / 目录树」：**平列**，无「起手谁」。
- `:74` 表行 `repo_graph` / `code_search` / `doc_search` → 「全仓多语言代码+文档知识图谱与大纲 / 代码搜索 / 文档搜索」：**平列**，无「找文件与内容起手 repo_graph」。

**要改的点**：`:73–74` 两行收敛到「找文件与内容起手 `repo_graph`，`grep` 只做已知字面词的收尾定位」，使知识主题层与母版/出口**字面同口径**。

**约束（关键，已核设计档）**：`docs/core/design/PROMPT-SYSTEM.md` §8.3（`:288`）把本档 `## 工具路由 —— 写入类场景按这张表路由，不走 bash` 一节点名为**路由句的规范范例**——「一张让读者自己按工具表挑工具的分派表…点名了读者手里没有的工具也不算缺陷」。故本批**只改两行的措辞**，不改变这张表的**路由句形态**（不得把它写成义务句、不得增删行、不得动其它行）。

**边界**：只改这两行的「用它做」措辞；不动表格结构、不动 `:26–27`、不动其它 22 行、不动 `tool-docs/*.md`。

**督查证据行**：B 类：无外部面（纯仓内提示词知识主题文案）。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**方案（一句话）**：`tool-operations.md` 表内「找文件与内容」两行由平列改为「`repo_graph` 起手 + `grep` 收尾」的口径，其余 22 行与表格形态一字不动。

**改动前后（拟）**：

- `:73` 表行 ——
  - 改前：`| \`ls\` / \`glob\` / \`grep\` / \`tree\` | 列目录 / 按模式找文件 / 正则搜索 / 目录树 | bash 的 \`dir\`/\`find\`/\`findstr\`/\`grep -rn\` |`
  - 改后：`| \`ls\` / \`glob\` / \`grep\` / \`tree\` | 列目录 / 按模式找文件 / 正则搜索 / 目录树（已知字面词的收尾定位用 \`grep\`） | bash 的 \`dir\`/\`find\`/\`findstr\`/\`grep -rn\` |`
- `:74` 表行 ——
  - 改前：`| \`repo_graph\` / \`code_search\` / \`doc_search\` | 全仓多语言代码+文档知识图谱与大纲 / 代码搜索 / 文档搜索 | 临时脚本、grep 体操 |`
  - 改后：`| \`repo_graph\` / \`code_search\` / \`doc_search\` | 找文件与内容起手 \`repo_graph\`（结构 / 归属 / 位置 / 上下游）；代码搜索 / 文档搜索 | 临时脚本、grep 体操 |`

**为什么这一侧**：母版 `:269` 与出口 `:105` 已定「找文件与内容用 `repo_graph`」；知识主题层的探索顺序 `:26–27` 已写「grep 只做定位收尾」。本批只把表内两行补上同一口径，**使三层字面一致**，且不触碰 `:26–27` 与其余行。

**不做**：不动 `:25–27`（已一致）；不动表格结构；不写义务句（`PROMPT-SYSTEM.md` §8.3 要求本表保持路由句形态）；不动设计档（§8.3 只引用表名与形态，不引这两行措辞，改后不冲突）。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/prompts/knowledge/tool-operations.md | — |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔵 | New | `tool-operations.md` 路由表 `repo_graph` 行单元格由能力描述（原「全仓多语言代码+文档知识图谱与大纲 / 代码搜索 / 文档搜索」）改为带指令动词的「找文件与内容起手 `repo_graph`（结构 / 归属 / 位置 / 上下游）；代码搜索 / 文档搜索」；`PROMPT-SYSTEM.md` §8.3 只要求该节保持「读者自己按表挑工具」的**路由句**形态，不含义务句。判据：`PROMPT-SYSTEM.md` §8.3「把工具名从句子拿掉，句子还在命令读者做同一件事，就是义务句；拿掉之后读者只剩「按自己的表挑」，就是路由句」——本格拿掉工具名后「找文件与内容起手」不成句、读者只剩按表挑，仍属路由句，未违反 §8.3。此条为已核通过项的记录，非缺陷。 |

结论：本批唯一改动落在 `thincoder-core/prompts/knowledge/tool-operations.md` 路由表的两行单元格内，与 §2 任务书逐字一致；与母版 `common.md` `## 工具路由` 的「读写与查找」子句（「找文件与内容用 `repo_graph`（它答结构、归属、位置与上下游）」）及本档 `### 代码库探索顺序` 的「`repo_graph` 起手 / grep 只做定位收尾」同一口径，三层字面一致。设计档 `PROMPT-SYSTEM.md` §8.3 按**节标题**引用该节（`## 工具路由 —— 写入类场景按这张表路由，不走 bash`），节标题未改，引用仍成立。无 🔴，无 must-fix 🟡。

VERDICT: pass

计数：发现 1（🔴 0 · 🟡 0 · 🔵 1）；must-fix 0。

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**落地（1 处，2 行）**

`thincoder-core/prompts/knowledge/tool-operations.md:73–74` 表内「用它做」列措辞：
- `:73`：`列目录 / 按模式找文件 / 正则搜索 / 目录树` → `… / 目录树（已知字面词的收尾定位用 \`grep\`）`
- `:74`：`全仓多语言代码+文档知识图谱与大纲 / 代码搜索 / 文档搜索` → `找文件与内容起手 \`repo_graph\`（结构 / 归属 / 位置 / 上下游）；代码搜索 / 文档搜索`

其余 22 行、表格结构、`:25–27` 探索顺序一字未动（`:26–27` 已写「grep 只做定位收尾」，与母版一致，无需同步）。

**验证读数**

- `git diff`：仅 2 行变化（`+2 / -2`），落在 `:73–74`，无越界。
- 装配面实跑（normal / engineering）：`{{knowledge:tool-operations expand=lazy}}` 锚行在场 = **true**（该主题按设计为 lazy 锚，主题正文经 `knowledge get` 取回，故不在装配文本内联——这是既有设计，非本批引入）。
- `node --test test/integration/tiny-mode.test.mjs`：**7 pass / 0 fail**。
- `doc_check(mode="gate")` 对 `thincoder-core/prompts/knowledge/tool-operations.md`：**PASS**。
- 设计档不冲突核对：`docs/core/design/PROMPT-SYSTEM.md` §8.3（`:288`）只引用本表**表名与路由句形态**，不引这两行措辞；改后未改变表格形态与行数，§8.3 的引用仍成立。

**未跑**：`not integration-test verified — the parent-side closeout run is the only integration-test run.`

## §6 验证与收口（父代理）
