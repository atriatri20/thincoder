# 2026-12-10 · repo-graph-docs-completeness
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-10 · 来源 = 用户指令：「我希望在知识图谱这一块有完整的需求/设计文档，应该与现有代码一致，让模型能够简单迅速的理解我们的项目。」。
> 台账 = #205「repo-graph-docs-completeness」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-10
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = c9aa5ea4bf68ebcc663edb5600fcca9e3c301ec3
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**用户指令（逐字）**：「我希望在知识图谱这一块有完整的需求/设计文档，应该与现有代码一致，让模型能够简单迅速的理解我们的项目。」

**主 agent 复述**：把 `docs/core/requirements/REPO-GRAPH.md` ∥ `docs/core/design/REPO-GRAPH.md` 两档的语言支持面写成与实现逐条对得上的判据，使「这个语言/扩展名支不支持」一问不必翻源码即可作答。

**查证行**（依据 `thincoder-core/doc-graph/code-parsers.mjs`「const CODE_EXT_LANG = Object.freeze({」—— 十一键 ∥ 七语言：js(`.mjs`∥`.cjs`∥`.js`∥`.jsx`) ∥ ts(`.ts`∥`.tsx`) ∥ py(`.py`) ∥ cs(`.cs`) ∥ go(`.go`) ∥ rs(`.rs`) ∥ sql(`.sql`)，分项 4 + 2 + 1 + 1 + 1 + 1 + 1 = 11，无 `.java`）。

**本批范围（三条判据 + 一处口径漂移，不重写两档其余段落）**：
1. 语言清单的真源 = `CODE_EXT_LANG`（`doc-graph/code-parsers.mjs`），三处正文均抄写自它 —— 改表须同改正文，否则出现「文档说支持 X、实现不支持」的反向失配。
2. 表外扩展名在扫档阶段静默丢弃（依据 `thincoder-core/doc-graph/walk.mjs`「if (!isCode && !isDoc) continue」—— 零告警、零计数，档根本不进 `files` 表），故「文件存在」「被 `code_search` 搜到」「入了图」是三件事。
3. `index.codeExtensions` ∥ `index.docExtensions` **只扩语义索引面**：依据 `thincoder-core/index-discover.mjs`「for (const e of key.index?.codeExtensions ?? []) code.add(e)」；图谱侧四处消费 `CODE_EXTENSIONS` 全不读 manifest ⇒ 声明了也不入图。这条最危险 —— 两档零字，读起来像「声明一下就能支持」。
4. 设计档 §6 `resolvers.mjs` 行标「五语言」而只点名四个（漏 C#）；依据 `thincoder-core/doc-graph/resolvers.mjs`「五种语言各一支（JS/TS 含 monorepo 与 tsconfig paths、Python、Go、Rust、C# 命名空间由调用方处理）」—— 「五」是对的、名是漏的，补上使读者能对上号。

**明确排除（不加戏）**：不加 Java 或其他新语言支持 —— 那是功能改动，不在这句指令里；不动两档其余段落；不改任何实现档。已查测试锁面：`test/integration/doc-anchor-graph.test.mjs` 六例锁行为与静态闭包（43-6 钉六个子档名、43-7 钉内容哈希摘要），**不锁语言清单**，故改文档不打红。

**一处如实收窄**：本批只对「语言支持面 ∥ 入图判定链 ∥ 实现归属的 `resolvers.mjs` 行」三处负责，未逐条核设计档 §4（六动作契约）∥ §4.1（融合面）∥ §5（护栏）与实现的一致性 —— 不得读成整档已核。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**改法**：两档只补判据、不重写 —— 把「清单是抄写、真源在代码」这个事实写进去，使「某语言支不支持」一问不必翻源码即可作答。

**落点一 · 需求档「噪声与边界控制」末**（四条，逐条对应 §1 四条判据）：语言支持面是闭集且真源在扩展名表 ∥ 表外扩展名静默丢弃（「文件存在 / 被搜到 / 入了图」是三件事）∥ `index.codeExtensions` 只扩语义索引面、图谱面另两处确实读 manifest ∥ 新增一门语言的四个落点。

**落点二 · 设计档 §2 段首**（新增一段「入图判定链」）：`CODE_EXT_LANG` → `CODE_EXTENSIONS` → `walk.mjs` 的 `isCode` 这条链写清，同一处写「`Object.freeze` 常量、不读 manifest」与三个易混面的分野，并列出新增语言的四个落点（含 `DOC_PATH_RE` 那一处 —— 不补它则 Markdown 里写 `Foo.java` 抽不成路径引用）。

**落点三 · 设计档 §6 `resolvers.mjs` 行**：补上被漏点名的第五种 C#，并写清它为何没有自己的 resolve 函数（以 `byNamespace` 表形式存在、由 `edges.mjs` 取用），另补一句 SQL 不在本档。

**为什么只补这三处**：其余段落已在档上、与实现无本次查出的失配；重写整档属加戏，且会把本次未逐条核过的段落拖进改动面。

**受影响档**：`docs/core/requirements/REPO-GRAPH.md` ∥ `docs/core/design/REPO-GRAPH.md`，零实现档。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|------|----------|-------|
| 1 | 🟡 | New | 需求档「噪声与边界控制」末条（`index.codeExtensions` 条）：「对未列入的扩展名点名报数」缺限定。实现在两处成立 —— 依据 `thincoder-core/index-discover.mjs`「`const unlisted = [codeRes?.unlistedExts, docRes?.unlistedExts].find((u) => u?.count > 0) ?? null`」所在的 `collectFiles` 里 `const tally = collectUnlisted ? createUnlistedTally() : null`，且依据同档 `export function discoverFiles(cwd, signal, { collectUnlisted = false } = {})` 默认关闭；消费面只有 `thincoder-vscode/src/extension/panel-index.mjs` 的 `Index built: … file(s) skipped — extensions not indexed` 与 `thincoder-cli/src/tui/cmd-reindex.mjs`，两处注释均自述「全量回退路径才有计数」。读者会读成无条件报数，而增量路径不报。修法：把该句限定为「全量建索引路径会点名报数」（可选，不阻断）。 |
| 2 | 🔵 | New | 同一需求档条目的「那一面」指代不明：上一句的主语是 `index.codeExtensions ∥ index.docExtensions`，下一句「那一面取默认表 ∪ 声明的并集」的「面」实指语义索引（`knownExtensions`），但字面读成「声明键那一面取并集」。设计档同位置写法无此歧义（「只进语义索引面的 `knownExtensions`」）。修法：需求档改写成「语义索引面取默认表 ∪ 声明的并集」。（可选） |

**核过且与实现一致的关键断言**（逐条回源，非推断）：`CODE_EXT_LANG` 十一键 ∥ 七语言（依据 `thincoder-core/doc-graph/code-parsers.mjs`「const CODE_EXT_LANG = Object.freeze({」，分项 4 + 2 + 1 + 1 + 1 + 1 + 1 = 11，无 `.java`）；`CODE_EXTENSIONS` 由键派生、`walk.mjs` 据此判 `isCode` 且表外档 `continue`（依据 `thincoder-core/doc-graph/walk.mjs`「if (!isCode && !isDoc) continue」）；`parseCodeFile` 的 `default` 返回空结果；`DOC_PATH_RE` 后缀清单无 `java`；`edges.mjs` 的 `code-imp` 分派七支（js ∥ ts ∥ py ∥ go ∥ rs ∥ cs ∥ sql）；C# 无独立 resolve 函数而以 `buildFileLookup` 的 `byNamespace` 存在、由 `edges.mjs` 取用；`PARSER_SOURCES` 列档名而非语言；图谱面确实读 manifest 的两处 = `process-docs.mjs` 的 `excludedDirPredicate`（`index.excludePaths`）与 `processDocPredicate`。§6 `resolvers.mjs` 行补的「五 ∥ 名四 + C# 无 resolve 函数 ∥ SQL 不在本档」与 `thincoder-core/doc-graph/resolvers.mjs` 头注及导出面逐字相符。

计数：2 条（🟡 可选 1 ∥ 🔵 1）；无 🔴；两档其余段落（§4 六动作 ∥ §4.1 融合面 ∥ §5 护栏）按对象声明未核。

VERDICT: pass

### 轮次 2（评审子代理）

### 轮次 2 核验（评审子代理）—— 轮次 1 两条条目回源核验

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | 需求档 §3「噪声与边界控制」该条已改写为「表外扩展名只在**全量列面**点名报数 —— `listProjectFiles` 的 git 列面与非 git walk 两条都计；git 增量面与单文件重索引面不计，故『报过数』不等于『每条路径都报过』」；与实现逐点对上：依据 `thincoder-core/memory/file-list.mjs`「`if (!ext || !exts.has(ext)) { tally.note(rel); continue }`」（git 列面计）∥「`return { entries: files, unlisted: walked.unlisted, truncated: walked.truncated }`」（非 git walk 计）；依据 `thincoder-core/memory/code-sync.mjs` `gitSyncDir`「`if (!codeExts.has(ext) && !docExts.has(ext)) { skipped++; continue }`」（增量面只计 skipped 不报数）∥ `reindexFile`「`if (!isInDeclaredScope(rel, declaredIndexScope(cwd), cwd)) return`」后无 tally（单文件面不报数）∥ `codeSyncDir` 全扫面「`if (unlisted.count > 0) { logEvent(\"index:unlisted\", …`」报数。 |
| 2 | 🔵 | Fixed | 需求档 §3 该条已写作「语义索引面取内置表（`memory/schema.mjs` 的 `CODE_EXTS` ∥ `DOC_EXTS`）与项目声明的并集（`memory/file-list.mjs` 的 `indexExtensions`，声明只增不减）」——「面」的主语已钉死为语义索引面，歧义消除；指针与实现对上：依据 `thincoder-core/memory/file-list.mjs`「`code: new Set([...CODE_EXTS, ...conv.index.codeExtensions])`」∥ 头注「Index extension sets = built-in tables ∪ project declaration」∥「Declaration only ADDS (union), never removes.」；依据 `thincoder-core/memory/schema.mjs`「`export const CODE_EXTS = new Set([`」∥「`export const DOC_EXTS = new Set([`」。 |

修复未引入新发现：需求档该条与设计档 §2「入图判定链」互核一致 —— 需求档「图谱面另有两处确实吃 manifest 声明 —— 目录剪枝（`index.excludePaths`）与过程档判据」对设计档「图谱面确实读 manifest 的是另两处（目录剪枝 `index.excludePaths` ∥ 过程档判据）」，同一机制同一写法；「声明了也不会入图」对设计档「声明了也不入图」，无矛盾。

计数：核 2 条（轮次 1 全部），Fixed 2，Accepted 0，Unfixed 0，New 0。

VERDICT: pass

## §4 用户批准（主 agent）

2026-12-10 验证读数（均实跑）：

- `node --test test/integration/doc-anchor-graph.test.mjs`（图谱常驻回归面，改两档的直接消费面）：`tests 6 · pass 6 · fail 0`，耗时 4546.706 ms。
- `doc_check(mode:"gate")`：`DOC-CHECK GATE: PASS`。
- 测试锁面已先查后改：`test/integration/doc-anchor-graph.test.mjs` 六例锁行为与静态闭包（43-6 钉六个子档名、43-7 钉内容哈希摘要），**不锁语言清单** —— 所以改文档前已确认不会打红，而不是跑完才知道没红。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**改了什么**（两档、零实现）：
1. `docs/core/requirements/REPO-GRAPH.md` §「3. 噪声与边界控制」末补四条：闭集与真源 ∥ 静默丢弃 ∥ 声明口边界 ∥ 新增语言四落点。
2. `docs/core/design/REPO-GRAPH.md` §2 段首新增「入图判定链」一段：`CODE_EXT_LANG` → `CODE_EXTENSIONS` → `walk.mjs` `isCode` 全链，含「不读 manifest」与三个易混面的分野。
3. 同档 §6 `resolvers.mjs` 行：补第五种 C# 及其无独立 resolve 函数的缘由，补 SQL 不在本档一句。

**为何这么改**：用户指令要求两档「与现有代码一致」且「让模型能够简单迅速的理解」。原档的失配不是漏写 Java，而是没写「清单拄写、真源在代码」这条判据 —— 有它，模型问「支持 Java 吗」30 秒可答；没它，只能翻四份源码。

**逐字自核的关键事实**（不靠子代理报告，自己 read 核过的）：`CODE_EXT_LANG` 十一键 ∥ 七语言（分项 4 + 2 + 1 + 1 + 1 + 1 + 1 = 11）∥ `walk.mjs`「if (!isCode && !isDoc) continue」∥ `parseCodeFile` 的 `default` 返回空 ∥ `DOC_PATH_RE` 后缀清单无 `java` ∥ `index-discover.mjs` 的 `for (const e of key.index?.codeExtensions ?? []) code.add(e)` ∥ `resolvers.mjs` 头注「五种语言各一支（… C# 命名空间由调用方处理）」∥ `edges.mjs` 的 `code-imp` 分派七支。

**一处子代理读数被修正**：子代理报「`CODE_EXT_LANG` 九项」，实数 11 键（它自己随后也更正）。档上写的是 11。

**未改**：未加 Java 或其他新语言（功能改动，不在本指令内）∥ 未动两档其余段落 ∥ 未改任何实现档 ∥ 未加测试（改的是判据文本，不是行为；且 `TESTING.md` §8 禁把本轮验证写进集成测试）。

**评审后修复（轮次 1 后，2026-12-10）**：两条发现都在本批改动面内，都改了 —— 但 #1 **没有照评审给的归因改**。

**#1 评审结论对、归因错**。评审把「点名报数」的限定归给 `index-discover.mjs` 的 `collectUnlisted` 旗标（默认 `false`）。自核推翻这个归因：`grep index-discover` 全仓只命中它自己的头注、`skip-dirs.mjs` 的一条注释与 `thincoder-desktop/dist-r3` 里的 asar 打包产物（打包不是调用），**零源码调用方**；`discoverFiles` 同样只在该档内部命中。活的列面是 `memory/file-list.mjs` 的 `listProjectFiles`，它的 tally 是 **`const tally = createUnlistedTally(new Set([...code, ...doc]))` —— 无旗标、无条件**，git 列面（`if (!ext || !exts.has(ext)) { tally.note(rel); continue }`）与非 git walk 两条都计。若照评审的归因改，会把一个零调用方档里的函数名写进设计档 —— 正是本批要消除的那类失配。

**但评审触到了一个真限定，只是位置不同**：报数只在**全量列面**发生。依据 `memory/code-sync.mjs`「if (!codeExts.has(ext) && !docExts.has(ext)) { skipped++; continue }」—— git 增量面只 `skipped++`、不计；`reindexFile` 单文件面根本不 tally。所以改法 = 把「点名报数」限定为「全量列面」，而不是限定为「旗标开启时」。需求档该条同时补上并集的真源（`memory/schema.mjs` 的 `CODE_EXTS` ∥ `DOC_EXTS` + `file-list.mjs` 的 `indexExtensions`）。

**#2 属实，照改**：原句主语是声明键、「那一面」读起来像「声明键那一面」。需求档改为「语义索引面取内置表与项目声明的并集」；设计档同位置原本写 `knownExtensions` —— 那是同一个零调用方档里的符号，一并改成活面上的 `indexExtensions`。

**一条范围外发现，未动**：`thincoder-core/index-discover.mjs` 全仓零源码调用方（头注自述它来自 VSC 拆档）。删不删、该不该接回，属另一个判断，不在本批指令内 —— 报出，不自行处置。

**验证**：`doc_check(mode:"gate")` = `PASS`。本批未动任何实现档，无需跑测试。

## §6 验证与收口（父代理）

**本批收口读数**：用户指令「让知识图谱这块有完整的需求/设计文档、与现有代码一致、让模型能简单迅速理解」。落地 = 两档补三处判据，零实现改动。

**改了什么**：需求档 §3 末四条（闭集与真源 ∥ 静默丢弃 ∥ 声明口边界 ∥ 新增语言四落点）∥ 设计档 §2 段首「入图判定链」一段 ∥ 同档 §6 `resolvers.mjs` 行补 C# 与 SQL 归属。

**两轮评审全貌**：代码评审轨、2 轮、同一 reviewId。轮次 1 报 2 条（🟡 1 ∥ 🔵 1，无 🔴），`VERDICT: pass`。轮次 2 核 2 条、`Fixed 2`、`Unfixed 0`、`New 0`，`VERDICT: pass`。

**两条的成立程度不同，分开记**：
- **#2 完全成立**：原句主语是声明键、「那一面」歧义。照改，并把设计档同位置的 `knownExtensions`（零调用方档里的符号）换成活面上的 `indexExtensions`。轮次 2 回源核实已消歧。
- **#1 结论对、归因错**：评审把限定归给 `index-discover.mjs` 的 `collectUnlisted` 旗标，而那一档**零源码调用方**；活的列面是 `memory/file-list.mjs` 的 `listProjectFiles`，tally 无旗标、无条件。照抄评审归因会把零调用方档里的函数名写进设计档 —— 正是本批要消除的那类失配。改成了正确限定：报数只在**全量列面**发生（`listProjectFiles` 的 git 列面与非 git walk 都计），而 git 增量面与单文件重索引面不计。轮次 2 逐行回源确认了这个限定。

**验证**：轮次 1 后 `node --test test/integration/doc-anchor-graph.test.mjs` = `tests 6 · pass 6 · fail 0`（4546.706 ms）；`doc_check(mode:"gate")` 两轮均 `PASS`。测试锁面先查后改：六例锁行为与静态闭包（43-6 钉六个子档名、43-7 钉内容哈希摘要），不锁语言清单。

**如实收窄（不得读成整档已核）**：本批只对语言支持面 ∥ 入图判定链 ∥ `resolvers.mjs` 归属行三处负责。设计档 §4（六动作契约）∥ §4.1（融合面）∥ §5（护栏）与实现的一致性未逐条核过 —— 用户若要「完整」到整档，需另起一批。

**一条范围外发现，未处置**：`thincoder-core/index-discover.mjs` 全仓零源码调用方（头注自述来自 VSC 拆档，仓内仅剩头注、`skip-dirs.mjs` 一条注释与一个 asar 打包产物提到它）。删不删、该不该接回，属另一个判断，不在本批指令内，报出待裁。

**未做**：未加 Java 或任何新语言支持（功能改动，不在本指令内）∥ 未动两档其余段落 ∥ 未加测试（改的是判据文本、非行为，且 `TESTING.md` §8 禁把本轮验证写进集成测试）∥ 未动任何实现档。
