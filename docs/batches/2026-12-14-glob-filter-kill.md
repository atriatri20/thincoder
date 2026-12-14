# 2026-12-14 · glob 过滤误杀修复：无分隔符模式任意深度 ∥ 裸词排除目录段
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-14 · 来源 = 用户 2026-12-14 转报：另一会话称「glob 过滤在这套工具里会误杀命中（之前的探索也遇到过），去掉它再查一次」——主 agent 探针实证两个确定性缺口（无分隔符模式 × 目录目标静默零命中 ∥ 裸词排除不排目录段）。
> 台账 = #256「glob 过滤误杀修复：无分隔符模式任意深度 ∥ 裸词排除目录段」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-14
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 998a98047eafafb187df73c4f5247ded9acebb17
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

- 自动推进：未授权 · 本批只读取证阶段，未改任何源码。

探针实证（直打真实 `glob-dialect.mjs`，三个确定性行为）：
1. **无路径分隔符模式只匹配搜索根顶层**——`*.mjs` 对 `tools/agent.mjs` 为 false、对根级 `agent.mjs` 为 true；只有 `**/*.mjs` 形任意深度命中。与报障「误杀命中、去掉再查」完全吻合（模型按 ripgrep/git 直觉写 `*.mjs`，嵌套命中被静默丢弃）。
2. **前导斜杠模式静默零命中**——`/README.md` 对任何 rel 路径都为 false（rel 恒不以 `/` 起首），违反工具自述「无静默零匹配」原则。
3. **裸词排除不排目录段**——`!dist` 只排文件名含 dist 的档，不排 `dist/` 目录内文件（此为「漏排」非「误杀」，与报障症状不同向）。

归属判定：行为 1 是 **by-design**——`docs/core/design/REPO-GRAPH.md`「glob-dialect 保持 shell 通配符语义」、`docs/core/requirements/REPO-GRAPH.md` F9「其他 glob 过滤调用方保持原语义」、`docs/core/design/TOOLS.md`「仅 glob 开启裸词任意深度，其他调用方保持原方言」三处成文。故不得径改匹配语义（那是设计契约变更）。助长因素 = `tool-grep.md` 知识档示例恰为 `'*.mjs'`，在工具自身语义下只匹顶层，示例本身训练错误直觉。

路线待用户裁定：A 改语义（无 `/` 模式任意深度 + 前导 `/` 根锚定，ripgrep 惯例，需同轮改三处设计档）∥ B 仅修文档（示例改 `**/*.mjs` + 加注）∥ C 无分隔符模式用于目录目标时给提示行。

- 裁定落点（评审 #3 补记）：路线最终 = A（方言修订 + 设计变更链同轮走完），依据 = 用户报障原话与 PORTABILITY §4「需要改设计语义……在同一批里走设计变更」；B（仅改文档）不能消症状、C（提示行）不解决静默丢命中——指针 = §4 用户门原话。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

方案：方言修订落在 `compileGlobMatchers` 单点（三消费面——glob 工具 ∥ grep 的 glob 参数 ∥ repo_graph(outline)——同走一处判据）：

1. **不含 `/` 的模式 → 文件名任意深度**（编译为 `**/<part>`）：修报障主面。依据 = ripgrep/git 惯例（无 `/` 模式按文件名匹配任意深度）；工具自身知识档曾以 `'*.mjs'` 为示例，训练的行为与实现相反。
2. **前导 `/` 的模式 → 锚定搜索根**（剥 `/` 后全路径匹配）：修探针实证的静默零命中面。
3. **含 `/` 的模式 → 锚定全路径（零变）**：既有语义不动，`docs/*.md` 不任意深度化。
4. 裸词支（bareWord）不受影响：其改写形自带 `/`，不进前两条分支；排除侧同方言。

同轮收正三处成文契约（F9 ∥ REPO-GRAPH 设计 ∥ TOOLS 设计）+ 两份模型可见知识档（tool-glob ∥ tool-grep）+ search.mjs 两条 schema 描述。消费面核过：`ls` filter 走 `globToRegex` 按名过滤不经本函数；仓内零测试锁旧行为。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/tools/glob-dialect.mjs | 不拆（193 行 ≤ 500） |
| thincoder-core/tools/search.mjs | 不拆（描述面两处） |
| docs/batches/2026-12-14-glob-filter-kill.test.mjs | 批内单测，收口删 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | REPO-GRAPH 设计 §4「绝对 `glob` 明确拒绝」与 `glob-dialect.mjs` 的 `firstAbsoluteGlobPattern`「an absolute pattern can never match anything」经前导 `/` 分支修订后失效：`/thincoder-core/README.md` 类 POSIX 绝对形不再零命中、可真的命中根内档，而 `agent-tools/doc-graph.mjs` 与 `doc-graph/outline.mjs` 的两处拒绝未随之更新——同一机制两处描述与现行行为不一致 ⇒ R1 例外 🔴 级候选，判 🟡（行为良性、拒绝面与注释过时）；必修，批准前处置 |
| 2 | 🔵 | New | `grepTool` 的 `glob` 参数 schema 描述（search.mjs）与 `tool-grep.md` 的 `glob` 参数行均漏写「含 `/` 的模式保持锚定全路径」——`tool-glob.md` 与 glob schema 都写了；grep 面独缺 ⇒ 模型可期待 `docs/*.md` 任意深度 |
| 3 | 🔵 | New | 批档 §1「路线待用户裁定：A ∥ B ∥ C」未记录最终选择（A），§4 才出现结论——流程记录缺口 |

用户裁定原话（§4 逐字引）「『glob 过滤在这套工具里会误杀命中（之前的探索也遇到过），去掉它再查一次。』」对交付形态：报障主面（`*.mjs` 静默丢嵌套命中）实测修复，相邻缺口（前导 `/` 静默零命中）一并修掉，与需求 F9 修订文本一致。

VERDICT: changes-required
计数：🔴 0 · 🟡 1（必修）· 🔵 2

### 轮次 2（评审子代理）

第二轮 = 轮次 1 三条处置的核验轮（轮次 1 记录仍在本文 §3 上方，本轮只核其条目，不重开发布）。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | `glob-dialect.mjs` 的 `firstAbsoluteGlobPattern` 现为 `isAbsolute(p) \|\| isPosixAbsolute(p)`，注释「judged on BOTH platforms」；两处消费方（`agent-tools/doc-graph.mjs` 的 `runWorkspaceFanout` 预检、`doc-graph/outline.mjs` 的 `effectiveGlob` 支）仍走同一谓词 `absoluteGlobRejection`，判据文本单源未分叉；`docs/core/design/REPO-GRAPH.md` §4「绝对 `glob` 明确拒绝」段已收严为「前导 `/` 或盘符形」并点明方言层锚根语义只作用过滤面 —— 轮次 1 的 R1 例外（同一机制两处描述不一致）已消 |
| 2 | 🔵 | Fixed | `search.mjs` 的 `grepTool` `glob` schema 现含三段形「a pattern without a slash …, a leading / …, a pattern containing / stays anchored to the search root」；`prompts/knowledge/tool-grep.md` 的 `glob` 参数行同为三段（与 `tool-glob.md` 的 pattern 行逐点对齐）—— 轮次 1 指出的 grep 面独缺已补 |
| 3 | 🔵 | Fixed | 批档 §1「裁定落点（评审 #3 补记）」行已记路线最终 = A 并指向 §4 用户门原话 —— 轮次 1 的流程记录缺口已补 |
| 4 | 🔵 | New | 文档数字与实现不符：`docs/core/design/REPO-GRAPH.md` §4.1「其他五处 `compileGlobMatchers` 调用方不传选项」，而本轮实查仓内 `compileGlobMatchers` 的非定义、非测试调用点只有两处（`tools/search.mjs` 的 grep 支 ∥ `doc-graph/outline.mjs` 的 `effectiveGlob` 支，加 glob 支共三处，与批档 §2「三消费面」自述一致）。该句是本批新写入的描述；R7c 数字漂移 → 🔵，可选：改为点名消费方（grep 支 ∥ outline 支）或写明「五处」的计数口径 |
| 5 | 🔵 | New | `repo_graph` 的 `glob` schema（`agent-tools/doc-graph.mjs` 的 `glob` 属性）只写「supports `**`, `{a,b}`, `!exclude`」，未随方言修订说明「不含 `/` 的模式按文件名任意深度匹配 / 前导 `/` 锚定搜索根」；该参数与 glob 工具同名同方言，模型可期待 ripgrep 直觉。批档 §2 明写模型可见面只收正 `tool-glob` ∥ `tool-grep` 两份，故属有意范围外，留作后续（`tool-docs/repo_graph*.md` 正文可一并收） |
| 6 | 🔵 | New | 批内单测 `docs/batches/2026-12-14-glob-filter-kill.test.mjs` 未覆盖本批修掉的第二个缺口形态：前导 `/` 的**排除**侧（如 `*.md !/dist/**`）——现有五组只锁 include 侧的 `/` 锚根与无分隔符排除。行为本身正确（排除与 include 同走 `compile` 的 `/` 分支），补一条断言即可 |

需求契合（主检）：用户原话「『glob 过滤在这套工具里会误杀命中（之前的探索也遇到过），去掉它再查一次。』」（批档 §4 用户门逐字引）对交付形态 —— 报障主面（无分隔符模式静默丢嵌套命中）与相邻缺口（前导 `/` 静默零命中）均由 `compileGlobMatchers` 的 `compile` 单点修掉，批内单测锁行为；需求侧 `docs/core/requirements/REPO-GRAPH.md` F9「不含路径分隔符的模式按文件名在任意深度匹配」与 `docs/core/design/TOOLS.md` §6.7「方言约定（2026-12-14 · #256）」两段文本与实现一致。`ls` 的 filter 走 `globToRegex` 按名过滤，不经本次改动，未回归。

VERDICT: pass
计数：🔴 0 · 🟡 0 · 🔵 3（均可选，随批或另排）

## §4 用户批准（主 agent）

用户门（原话）：「『glob 过滤在这套工具里会误杀命中（之前的探索也遇到过），去掉它再查一次。』另外一个会话使用中报这个。」——报障转达 + 修复指令。语义变更按 PORTABILITY §4「需要改设计语义……在同一批里走设计变更，改完继续，不交回用户」在本批内走完设计变更链（三处成文契约同轮收正）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施与验证实读（全 exit 0）：

- 探针（直打真实 `glob-dialect.mjs`）：修订前实证三缺口（无分隔符模式只匹顶层 ∥ 前导 `/` 静默零命中 ∥ 报障吻合）；修订后 19/19 行为断言绿。
- 批内单测 `docs/batches/2026-12-14-glob-filter-kill.test.mjs` 五组全绿（首跑 ERR_MODULE_NOT_FOUND 系本档 import 深度写错，修路径后绿——记此一笔防重读）。
- 既有定向面三档全绿：process-doc-default-exclusion ∥ tool-description-tiers ∥ grep-process-doc-mark（后两者锁 schema 描述与 CJK 保留面，本次描述改动未破）。
- 端到端（真实工具入口新进程）：glob `*.mjs` 深命中 OK ∥ grep `glob:*.mjs` 10 档嵌套命中 OK ∥ `/README.md` 锚根 OK ∥ `tools/*.mjs` 锚根零命中 = 设计语义（根是仓根、rel 起自 thincoder-core/）。
- 一处实施插曲：注释里写字面 `*/` 序列提前闭合 JSDoc 块致语法错，改措辞后 `node --check` OK。

评审响应轮（轮次 1 三条 · 全处置）：

- **#1 🟡（绝对模式书面判据失效）**：探针实测先钉前提——`firstAbsoluteGlobPattern` 对 `/` 形与盘符形**两形都仍检出**，评审所述「Windows 盘符形不拒却命中」在本平台不成立；但另一半成立且更严重：盘符只在 win32 的 `isAbsolute` 下算绝对 ⇒ **跨平台判据缺口**（POSIX 上 `D:/x` 会漏进静默零匹配，正是该谓词注释自称要防的事）。处置 = ① 谓词加 `node:path/posix` 的 `isAbsolute` 双判（实测六形全检出：`/` ∥ `D:/` ∥ `C:\` ∥ 排除侧）∥ ② 三处过时注释/条文订正（`glob-dialect.mjs` 头注 ∥ `outline.mjs` 行注 ∥ `doc-graph.mjs` 扇出预检注）∥ ③ 设计档 §4 该行改写为「跨平台判 `/` 与盘符 ∥ 根扫描拒一切绝对形 ∥ 方言层前导 `/` 锚根只作用于 glob/grep 过滤面」。
- **#2 🔵（grep 面漏写第三条规则）**：`search.mjs` 的 glob schema 描述与 `tool-grep.md` 参数行各补「含 `/` 的模式保持锚定搜索根的全路径匹配」，与 glob 面对齐。
- **#3 🔵（§1 缺裁定落点）**：§1 补记裁定 = 路线 A（方言修订 + 设计变更链同轮走完），指针 = §4 用户门原话。

响应轮验证读数（全 exit 0）：跨平台绝对判探针 8/8（六形检出 ∥ 方言主体语义回归）∥ 批内单测五组绿 ∥ 定向集成四档绿（process-doc-default-exclusion ∥ tool-description-tiers ∥ grep-process-doc-mark ∥ doc-anchor-graph）。

## §6 验证与收口（父代理）

验证读数汇总：探针 19/19 ∥ 批内单测五组绿 ∥ 定向集成三档绿 ∥ 端到端四支（含一支出预期——锚定语义的正确行为）。未跑：仓根全量集成（本批改动面窄、三处消费方定向已覆盖；not integration-test verified）。

轮次 2（评审 pass · 三条 🔵 全处置）验证读数（全 exit 0）：批内单测六组绿（新增排除侧 `/` 锚根两条断言）∥ tool-description-tiers 集成绿（repo_graph glob schema 描述改动未破 CJK 保留面与档数判据）∥ doc_check gate PASS（REPO-GRAPH ∥ 需求档 ∥ TOOLS ∥ 本批档）。

最终交付面：报障主面（`*.mjs` 静默丢嵌套命中）+ 相邻两缺口（前导 `/` 静默零命中 ∥ 盘符绝对形跨平台判据缝隙）由 `compileGlobMatchers` 的 `compile` 单点修掉；模型可见面四处（glob schema ∥ grep schema ∥ repo_graph schema ∥ 两份知识档）+ 成文契约三处（F9 ∥ REPO-GRAPH 设计 ∥ TOOLS 设计）同轮收正。未跑仓根全量集成（改动面窄、三消费方与两描述档定向已覆盖；not integration-test verified）。
