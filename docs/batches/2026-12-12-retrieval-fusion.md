# 2026-12-12 · 检索面融合：图谱与语义
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-12 · 来源 = 2026-12-12 用户裁定：A ∥ B 都要 —— 不知道模型会选哪个工具、当前大概率先图谱，两面融合成「一次调用不必选」。
> 台账 = #218「检索面融合：图谱与语义」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-12
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 11b8a2eaaab23b5377d50fde94de1097ab465854
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**裁定（2026-12-12）**：用户批 A ∥ B 双向融合 ——「我认为 A/B 都是需要的，因为我们不知道模型会选择哪个工具，而且目前大概率是先图谱」。A = `doc_search` ∥ `code_search` 回执末尾带图谱归属段；B = `repo_graph(context)` 落空时附语义候选兜底段。两面共用一条原则：**一次调用、模型不必选工具**。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**现状与根因（2026-12-12 实测）**：同一批 7 条真实查询三面计分 —— 图谱面（#217 后）2/7 ∥ 生产 FTS 1/7 ∥ 向量面（bge-m3 真跑）1/7，**并集仅 3/7 且两面接住的不同**：`台账 evidence` 图谱接住（`evidence` 是反引号 token），`digest 记账 签收` doc_search 接住（正文含「记账/签收」语义）。用户裁定 A ∥ B 都要 —— 融合成「一次调用不必选」。

**方案 A · 检索回执带图谱归属（就地注记族）**：`docSearchTool` ∥ `codeSearchTool`（核两面工厂 `memory/docs.mjs` ∥ `memory/code-search.mjs`）回执末尾追加图谱归属段 —— 每个命中档的直接归属需求/设计档 + 同主题配对 + 直接导入测试。实现 = `search-augment.mjs` 新增导出 `annotateSearchHits`，复用该档既有 directRecs 判据（`doc-covers`/`doc-symbol` 边归属 + `pairedDocPath` 配对 + `imports` 边测试）；工具工厂动态 import、catch 降级为原回执 + 一行说明。根判定 = 命中 `origin` 字段分组、逐组 `resolveProjectRootForFile` 落根，`memory.codeOrigin` 兜底。形态 = 末尾集中段、不逐行缀（doc_search 命中已带 `[层]/path/heading/行范围/relevance`，逐行缀会与层前缀打架且单行过长）。纪律同 grep 注记：无开关、零命中不注、过程档排除、不写 `_graphReadingPack`。

**方案 B · 图谱落空语义兜底**：`repo_graph(context)` 落空（单仓 `ok:false ∧ ¬ambiguous ∧ ¬skippedCold` ∥ 多项目全空扇出）回执末尾附语义候选段（doc_search 同源 FTS+向量，limit 5）。插入点 = `agent-tools/doc-graph.mjs` execute；memory 句柄 = `ctx.agent.memory`（缺则守卫跳过）。形态 = `[语义候选 · 非图谱 · doc_search 同源]` 段、显式标注「未参与任何边计算」；语义零命中不加段、抛错降级一行。不碰 ambiguous（有候选清单、应精化重查）与 skippedCold（已有降级说明、语义面可能同样未索引）。全空扇出判定 = 文本前缀（`runWorkspaceFanout` 唯一产出点）。

**边界与取舍**：① 需求条文 L12 ∥ L34 一字不动 —— 「不做向量猜测 ∥ 不做向量相似度」指图谱本体；A/B 加的是「检索回执就地注记」与「落空出口指引」，都不是图内容，新增边界条写明此关系、避免反向失配。② W8 ∥ 环：A = memory→doc-graph 动态 import（`memory/*` 对 `../doc-graph` 零静态导入已核）、B = agent-tools→memory 动态 import，两边都不新增静态边，43-6 不受影响。③ Server 侧 grep 零命中、无第二面。④ VSC `runCoreSearch` 透传 execute 返回、不截断不重组，注记原样进 VSC 回执。⑤ 不做：不合统一检索工具（用户裁定是「融合」不是「合并」）；`repo_graph` 不加新 action（兜底自动附、不由模型选）。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| docs/core/requirements/REPO-GRAPH.md | F10 新增 ∥ §3 落空兜底边界条 ∥ 验收 13 |
| docs/core/design/REPO-GRAPH.md | §4 尾补 B 兜底段 ∥ §4.1 补 A 归属段 ∥ §6 归属条目 |
| docs/core/design/TOOLS.md | §7.1.1 补 doc_search/code_search 归属段一段 |
| thincoder-core/prompts/knowledge/tool-doc-search.md | 补一句「结果带图谱归属段」 |
| thincoder-core/prompts/knowledge/tool-code-search.md | 同句 |
| thincoder-core/agent-tools/doc-graph.mjs | B：context 单仓落空 + 全空扇出 → 语义兜底段 |
| thincoder-core/doc-graph/search-augment.mjs | A：新增导出 `annotateSearchHits`；本批 438 → 535 行（`countContentLines` 实量），越设计时线 500、未越收口线 800——CODE-TIER §2.3 中间不判；新增 `annotateSearchHits`（落根重基 + 逐根隔离）与 `docHitRecs` 为单一职责追加，不拆 |
| thincoder-core/memory/core.mjs | A：`appendSearchAttribution` —— 两工具工厂共用入口（动态 import，零命中 ∥ 冷仓 ∥ 异常降级） |
| thincoder-core/memory/docs.mjs | A：docSearchTool 回执末尾追加归属段 |
| thincoder-core/memory/code-search.mjs | A：codeSearchTool 回执末尾追加归属段 |
| docs/batches/2026-12-12-retrieval-fusion.test.mjs | 本批单测（A 归属段 ∥ B 兜底段 ∥ 降级 ∥ 守卫） |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

本轮为全范围独立评审（A ∥ B 双向融合：`annotateSearchHits` ∥ `appendSearchAttribution` ∥ 两工具工厂回执 ∥ `semanticCandidates` 兜底 ∥ 单测 9 档）。需求契合主检通过：用户裁定原话「我认为 A/B 都是需要的，因为我们不知道模型会选择哪个工具，而且目前大概率是先图谱」两面均已落地；验收 13 的八个分支（单仓落空 ∥ 全空扇出 ∥ ambiguous 不附 ∥ skippedCold 不附 ∥ 无句柄不附 ∥ 语义零命中不附 ∥ 抛错降级一行 ∥ 不写 `_graphReadingPack`）逐条对到实现。发现如下：

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `thincoder-core/memory/core.mjs` · `appendSearchAttribution` 的兜底 catch 分支静默返回原回执（「return text」，无任何说明行）——动态 import 失败时不出降级行；需求 REPO-GRAPH F10 逐字「零命中不注、图不可用降级为原回执加一行说明、无 on/off 开关、不写 `_graphReadingPack`」。窄路径（仅 import 失败触发；查询/冷仓异常已由 `annotateSearchHits` 内部出行），但与该条要求字面不齐。建议：该 catch 追加一行 `[Knowledge · repo_graph] 归属段加载失败：…；原始检索结果不受影响`。 |
| 2 | 🟡 | New | `thincoder-core/doc-graph/search-augment.mjs` · `annotateSearchHits` 的外层 catch（「图谱归属加载失败」）只返回降级行，丢弃已累积的 `rows`——多根命中时一根 `syncGraph`/查询失败会连坐前面各根已算好的归属；grep 面的口径是逐根隔离（设计 REPO-GRAPH §4.1「单根失败不中断其他根」）。建议：把 per-root 的 try 补 catch，失败根推一条 note 后 continue，保留其余根的 rows。 |
| 3 | 🟡 | New | `thincoder-core/memory/code-search.mjs` · `codeSearchTool` 逐字「appendSearchAttribution(body, results.map((r) => ({ path: r.path })), memory.codeOrigin)」——命中行不带 origin（`codeSearch` 的 `fetchChunk` SELECT 未取 origin 列），声明公共仓（`searchOrigins` 含 `declaredPublicRoots`）的代码命中会被按项目根落根：同相对路径存在时给出错根归属，不存在时静默无注。设计 §4.2 认可此回落，但需求 F10 说「每个命中档」。建议：`fetchChunk` 补选 `c.origin`，工具回执改传 `{ path, origin }`。 |
| 4 | 🔵 | New | `thincoder-core/agent-tools/doc-graph.mjs` 头注逐字「本档仅动态 import `../doc-graph.mjs` 与 `../doc-graph/outline.mjs`」——`semanticCandidates` 新增第三处动态 import（`../memory.mjs`），「仅」字已失实；W8 静态闭包性质本身未被破坏（动态 import 是允许形态）。建议同步头注措辞。 |
| 5 | 🔵 | New | `thincoder-core/prompts/knowledge/tool-doc-search.md` 逐字「结果末尾自带图谱归属段（每个命中档的归属需求/设计、同主题配对与直接导入测试，仓内相对路径）」——doc_search 的**文档**命中实得「配对 ∥ 相关文档」（验收 13 对两类命中分别写明），提示词对文档命中过度承诺。建议按命中类别收窄措辞。 |

计数：🔴 0 ∥ 🟡 3 ∥ 🔵 2。三条 🟡 均为可选（无一条构成用户裁定或验收条款未达；#1/#2 是降级纪律的字面补齐，#3 是设计已认可口径下的边界收紧），不阻断收口。

VERDICT: pass

### 轮次 2（主 agent）

### 轮次 2（主 agent 代记 · 核验 advisor id 1）

轮次 2 为修复主张核验轮，逐条对盘上字节：

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | Fixed | `memory/core.mjs` `appendSearchAttribution` catch 出「归属段加载失败：…；原始检索结果不受影响。」行 —— 与需求 F10「图不可用降级为原回执加一行说明」字面对齐 |
| 2 | 🟡 | Fixed | `search-augment.mjs` `annotateSearchHits` 改逐根隔离：`let db = null` ∥ 内层 try/catch/finally ∥ 失败根推 `项目 <root> 归属失败：…` 后 continue —— 与 §4.1 grep 面「单根失败不中断其他根」同纪律 |
| 3 | 🟡 | Fixed | `code-search.mjs` `fetchChunk` SELECT 补 `origin` ∥ `codeSearchTool` 传 `{ path, origin }` ∥ 单测 T8 锁「归属段按命中行自身 origin 落根」 |
| 4 | 🔵 | Fixed | `agent-tools/doc-graph.mjs` 头注列三处动态 import（含 `../memory.mjs`）并标明用途，「仅」字失实已消 |
| 5 | 🔵 | Fixed | `tool-doc-search.md` 按命中类别分写（源码命中 / 文档命中），对文档命中的过度承诺已撤 |

VERDICT: pass

计数：🔴 0 ∥ 🟡 3 ∥ 🔵 2（5 条全部 Fixed）。

**轮次 2 之后的 delta（未在本轮评审面内）**：活会话端到端实测撞出 `annotateSearchHits` 落根口径缺陷（工作区锚命中 origin = 工作区根、路径相对该根，而 `byPath` 以落根后项目根为键 ⇒ 查表落空、归属段静默为空）；修法 = 按 `relative(root, abs)` 重基后再查表，单测 T9 锁该形态；另两处 JSDoc 旧事实（「库行不带 origin」）已订正。该 delta 已发第 3 轮评审只复核。

### 轮次 2（评审子代理）

本轮为 delta 复核（评审对象声明限定三处，均落在轮次 2 之后）：`annotateSearchHits` 落根重基修复 ∥ T9 锁 ∥ 两处 JSDoc 订正。逐处对盘上字节：

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔵 | New | `thincoder-core/doc-graph/search-augment.mjs` · `annotateSearchHits` 重基行的守卫 `if (!rel || rel.startsWith("..")) continue` 挡不住 Windows 兄弟目录形 `..\other\...`（`..` 后无分隔符，不以 `..\` 前缀起头）——该形经 `relative(root, abs)` 漏进查表，`byPath.get` 落空后静默跳过，结果集不变。与同文件 `containsPath` 的 `rel !== ".." && !rel.startsWith(\`..${sep}\`)` 双检不同口径。触发面窄（命中 path 带 `..` 且落邻仓），仅一致性建议：守卫补 `rel === ".."` 分支与同文件判据同形。 |

delta 三处核验通过（此三行是结论非发现）：① 重基修复在位 —— `resolveProjectRootForFile` 落根后 `slash(relative(root, abs))` 再查 `byPath`，键与 byPath 的落根口径一致（依据 search-augment.mjs `annotateSearchHits`「不按落根重基，byPath.get 会落空、归属段静默为空」）；② T9 锁真 —— `docs/batches/2026-12-12-retrieval-fusion.test.mjs` 的 T9 以 `origin = ws`（工作区根）、path = `projA/docs/design/SPEC.md` 断言归属段出行且不重基必空，是该缺陷的真回归锁；③ 两处 JSDoc 订正属实 —— `search-augment.mjs` `annotateSearchHits` 头注「origin 已在取回面两侧携全（`code_chunks` 的 `fetchChunk` 取回列含 origin，评审 #3）」与 `memory/core.mjs` `appendSearchAttribution` 头注「取回面已携 origin，评审 #3」，双双对上 `memory/code-search.mjs` fetchChunk 的 SELECT 含 origin 列、`memory/docs.mjs` `stamp` 行「row.origin = origin」。

计数：🔴 0 ∥ 🟡 0 ∥ 🔵 1（可选，不阻断收口）。

VERDICT: pass

### 轮次 3（主 agent）

### 轮次 3（主 agent 代记 · delta 复核 advisor id 2）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔵 | Fixed | 重基守卫 `rel.startsWith("..")` 与同文件落基守卫（L159 `rel === ".." ∨ startsWith("../")`）不同口径 —— 对齐为 `!rel ∨ rel === ".." ∨ rel.startsWith("../")`；`startsWith("..")` 还会误杀 `..foo/` 这类合法目录段。修后单测 11/11 ∥ Syntax OK |

VERDICT: pass

计数：🔴 0 ∥ 🔵 1（1 条 Fixed）。轮次 3 为 delta 复核轮（对象声明排除轮次 1/2 已审面）：落根重基修复 ∥ T9 锁 ∥ 两处 JSDoc 订正三项核验通过。

**本批评审收敛总账**：轮次 1 全范围（5 条全 Fixed）∥ 轮次 2 核验五条修复（5 条全 Fixed ∥ pass）∥ 轮次 3 delta 复核（1 条 Fixed ∥ pass）。三轮 VERDICT 全 pass。

## §4 用户批准（主 agent）

**验证读数（2026-12-12 实跑）**

- 定向单测 `docs/batches/2026-12-12-retrieval-fusion.test.mjs`：**tests 9 ∥ pass 9 ∥ fail 0**（T1 源码命中归属 ∥ T1b 文档命中相关文档 ∥ T1c 零命中/无根 ⇒ 空串 ∥ T2 appendSearchAttribution 命中追加 ∥ T3 docSearchTool 回执三事 ∥ T4 单仓落空附段 ∥ T5 无句柄守卫 ∥ T6 ambiguous 不附 ∥ T7 语义零命中不附）。
- 图谱常驻回归 `test/integration/doc-anchor-graph.test.mjs`：**tests 6 ∥ pass 6 ∥ fail 0** —— 含 43-6（W8 契约②：`doc-graph.mjs` 静态闭包不达 `node:sqlite`）与 43-7（解析器内容签名）；本批两侧都走动态 import，两条均未被带红。
- `doc_check --mode gate`（五档：需求 REPO-GRAPH ∥ 设计 REPO-GRAPH ∥ 设计 TOOLS ∥ 两份 knowledge 主题）→ **PASS**。
- 未跑全量集成 —— not integration-test verified，收口轮是唯一集成面。

**A 侧行为未验的一条（如实记）**：归属段在**真实大仓**上的耗时与输出体量未测 —— 夹具只有 4 档。`doc_search` 每次调用会多一次 `syncGraph`（暖库增量，但首次冷建图有成本）∥ 归属段本身受 `KNOWLEDGE_COLD_FILE_LIMIT = 2500` 约束。这是本批唯一没有实测面的一处。

**rebase 端到端读数（2026-12-12 续）**：定向单测 **11 pass / 0 fail**（含 T8 code_search 按行 origin 落根 ∥ T9 工作区根命中按落根重基）∥ 图谱常驻回归 **6 pass / 0 fail** ∥ `doc_check --mode gate` **PASS**。新鲜子进程直打真实库：`docRowsForOrigin(D:/teamcode) = 4143` ∥ `hasAttribution: true`，归属段出行四档（BATCH-RECORD ∥ LEDGER ∥ READ-DATA-INTERFACE ∥ EVIDENCE-DISCIPLINE）。活会话首测无归属段的两因定性：① rebase 前代码真缺陷（工作区锚命中路径按项目根查 byPath 落空）——已修并 T9 锁；② 活进程模块缓存（重启载入的是修复前代码）——下次重启即愈，非缺陷。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（2026-12-12）**

落码 7 档 + 新增单测 1 档，按 F5-2 顺序（需求 → 设计 → 代码）：

1. 需求 `docs/core/requirements/REPO-GRAPH.md`：F10 新增 ∥ §3「落空语义兜底」条 ∥ 验收 13。
2. 设计 `docs/core/design/REPO-GRAPH.md`：§4 尾补兜底段专段 ∥ §4.2 新增（归属段机制与落点）∥ §6 `search-augment.mjs` 归属条目改写。
3. 设计 `docs/core/design/TOOLS.md`：§7.1.1 末补一段（两工具归属段，指回 REPO-GRAPH §4.2）。
4. 提示词面两份 knowledge 主题：各补一句「结果末尾自带图谱归属段」。
5. `doc-graph/search-augment.mjs`：抽出 `codeHitRecs`（从 `buildRootKnowledge` 内联块提升为共用判据 —— grep 注记与新归属段同一份口径）∥ 新增 `annotateSearchHits` ∥ `docHitRecs`。
6. `memory/core.mjs`：新增 `appendSearchAttribution`（两工具工厂共用入口，动态 import + 降级壳）。
7. `memory/docs.mjs` ∥ `memory/code-search.mjs`：两工具工厂 `execute` 接归属段（命中文本一字不动，只末尾追加）。
8. `agent-tools/doc-graph.mjs`：`semanticCandidates` ∥ 单仓落空支 ∥ `runWorkspaceFanout` 全空支（新增 `ctx` 形参，两处调用点同传）。

**三处实施中自查改掉的问题**：① `annotateSearchHits` 里变量名 `layerTable` 装的其实是 `layerContext`（名实不符，下个读者会误判）—— 改名为 `layerContext`。② 先落了 `FANOUT_EMPTY_PREFIX` 常量却未使用（全空扇出实际按 `action === "context"` 判）—— 删死常量，并把设计档那句「按汇总行前缀判定」同步订正为动作判据，免得文实失配。③ 兜底段的 `catch` 初版返回空串 —— 与「语义零命中」同形；改为出一行降级说明，与设计 §4「抛错只出一行降级说明」对齐（取回失败 ≠ 零命中）。

**归属判据的单源处理**：`codeHitRecs` 是从 `buildRootKnowledge` 的内联块**提升**出来的，不是新写一份 —— grep 注记与检索归属段现在调同一个函数、同一套边查询。这是 F-R24c「不以最小改动回避关联修复」在本批的具体落点：若另写一份，归属口径就会有两个实现、迟早各说一套。

**一处未验、如实记**：归属段在真实大仓上的耗时未测（夹具 4 档）；`doc_search` 每次调用多一次 `syncGraph`，暖库增量、但首次冷建图有成本。

**续做 · 重启复验（2026-12-12）**：用户重启加载新码后，活会话 `doc_search` 首测仍无归属段。

起新鲜子进程直打真实库定案：命中行 origin = 工作区根 `D:/teamcode`（4143 行）、路径相对工作区根，而 `byPath` 以落根后项目根为键——原实现拿原始命中路径直接查 ⇒ 落空、归属段静默为空。**这是真缺陷，不是缓存。**

修法：命中路径按 `resolveProjectRootForFile` 落根后重基（`relative(root, abs)`）再查 `byPath`。

复验：新鲜子进程 `hasAttribution: true`，归属段出行（BATCH-RECORD ∥ LEDGER ∥ READ-DATA-INTERFACE ∥ EVIDENCE-DISCIPLINE）；T9 锁「origin 为上层工作区根」形态。单测 11/11 ∥ 图谱回归 6/6 ∥ doc gate PASS。

活会话仍无归属段 = 进程模块缓存（重启载入的是 rebase 前代码），下次重启即愈。

## §6 验证与收口（父代理）

**收口说明（2026-12-12）**：用户裁定 A ∥ B 双向融合（「一次调用不必选」）已落地并三轮评审收敛 —— 轮次 1 全范围 5 条（🟡3 ∥ 🔵2）全 Fixed ∥ 轮次 2 核验修复 5 条全 Fixed ∥ 轮次 3 delta 复核 1 条（重基守卫口径）Fixed，VERDICT 全 pass。重启复验撞出并修掉一个活会话才暴露的真缺陷（工作区锚命中按落根重基，T9 锁）。验证终态：定向单测 11/11 ∥ 图谱常驻回归 6/6（43-6 W8 闭包 ∥ 43-7 签名）∥ doc gate PASS ∥ 真实库端到端 hasAttribution true。档位处置：search-augment.mjs 535 行越设计时线未越收口线，§2 已记不拆理由。单测随批删除（本条为 §4/§5 的收口确认）。遗留（非待办）：① 活会话 doc_search 归属段需下次重启生效（进程模块缓存，非缺陷）；② 归属段在真实大仓上的耗时未压测（冷建图首次有成本）；③ 本批改动未签入推送，等用户指令后按主题分笔。
