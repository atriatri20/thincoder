# 项目知识图谱（REPO-GRAPH）· 设计

> 需求 = `docs/core/requirements/REPO-GRAPH.md`。
> 联动设计：`AGENT-LOOP.md` §7.3（Planning next moves 主动护栏）、`TOOLS.md`。

## 1. 架构与存储

项目知识图谱采用独立轻量 SQLite WAL 缓存库：`~/.thincoder/graphs/<sha1(normalizeCwd(root))[:16]>.db`（支持 `_setGraphDirForTest` 测试隔离）。不依赖台账库；库结构本身与 `PROJECT-MANIFEST.json` 无关，但**建图凭据是它**（2026-12-13 用户裁定，需求 F3）：项目根只由 `PROJECT-MANIFEST.json` 定义，`.git` 不再算；仓内存在该声明时自动尊重其 `index.excludePaths`。

**项目闸（批 #245）**：不在任何项目里的目录一律不建图、也不作答。闸本体在 `doc-graph/store.mjs` 的 `syncGraph`（返回 `{ db: null, notProject: true, … }`，**不开库、不落库文件**），判据单源在 `doc-graph/roots.mjs` 的 `hasProjectMarker`。为什么闸落在这里而不是各判根点：八条链（六动作 ∥ grep ∥ glob ∥ ls ∥ 检索归属 ∥ Turn 0 预热）都从这里取库，而 `resolveProjectRootForFile` 判不出时回的是 `fallbackRoot` —— 它看上去仍是个可用的根，逐点拦会漏掉这一条。**项目闸与冷仓闸是两回事，输出不得同形**：冷仓（>2500 档）是仓太大、建图可以等；项目闸是根本没声明、建图永远不会发生。两者混作一谈会把「去声明一下」读成「等它建完」。**拒因只给显式调用**：六动作回 `doc-graph/format.mjs` 的 `notProjectText`（含两条出路：声明该目录 ∥ 把 `target` 指到已有声明的项目）；被动通道（grep ∥ glob ∥ ls ∥ 检索归属段 ∥ `read` 图谱头）对同一情形**静默** —— 那条面无开关、每次搜索都跑，而「非项目目录」在每个临时目录与草稿目录上都是常态，在那里讲一段「去声明它」等于把讲座塞进最普通的操作，还会改动那些目录的输出形（`grep-process-doc-mark` 31-2 锁的正是「判不了就不动输出」）。同族先例 = `read` 的图谱头对落 `unlayered` 的文档档不出头。

库内六张表：
- `meta(key, value)`：记录 `schema_version`（当前 `5`）、`updated_at`、`parser_sig`（解析器签名）与 `last_prune`（上次清理时刻）；
- `files(path, kind, lang, mtime_ms, size, lines, namespace)`：`kind ∈ {code, test, doc}`；
- `exports(file, symbol)`：全仓源码导出符号表；
- `headings(file, title, level, line)`：Markdown 文档 H1–H4 章节标题索引，供 `repo_graph(context)` 支持中文概念与多词主题检索；
- `raw_refs(file, kind, raw, detail, line)`：静态解析出的**原始引用**，`kind ∈ {code-imp, code-cite, cs-global-using, cs-refs, doc-path, doc-sym, sql-table, sql-view}`。`doc-path` 行的 `detail` 携带两个可选位（编码确定性、`split` 可解析）：`link`（该 token 写在 `[文字](…)` 里 —— 显式承诺，裸名解析失败可报缺）∥ `anchor:<a>`（`§N` ∥ `§N.M` ∥ `§「标题」` 之一，两者共存以 `|` 连接）。旧库行 `detail` 为空串 ⇒ 读作无锚点无标记，天然向后兼容。`sql-table` / `sql-view` 是 SQL 专有的**声明面**（`CREATE TABLE` / `CREATE VIEW` 声明的名字与声明它的档，`line = 0`，`detail` 为空）：裸名引用（`FROM t` / `CALL p`）没有 schema 可判，靠这两行把名字映回定义档，而不靠文件名猜（`db_a/tables/sys/chart/view_chart.sql` 是视图、不是表）。`doc-sym` 收 Markdown 反引号里的两类候选：单词形标识符（`planningNextMoves`）与**点分属性路径**（`agent.planningNextMoves` / `agent.planningNextMoves.enabled`）—— 末段是已知文件扩展名的不收（那是档 token，归 `doc-path`）。候选只要形够就落库、**不要求**它在导出表里：配置键与字段路径从来不是导出符号，按导出表过筛等于把它们整类丢掉。它是否成 `doc-symbol` 边另判（见本表末行）。
- `edges(src, dst, kind, detail, line, state, symbol)`：由 `raw_refs` 重建的边表，`kind ∈ {imports, code-cites, doc-covers, doc-cites, doc-symbol}`，`state ∈ {ok, missing, anchor-missing}`。`anchor-missing` 是**节级断链**：目标档存在，但引用带的锚点（`§N` ∥ `§「标题」`）在它的 `headings` 表里验不到 —— 只出现在带锚点的 `.md` 目标边上（`doc-cites` ∥ `doc-covers` ∥ 批 #238 起的 `code-cites`）。它与 `missing` 分开而不是塞进 detail 暗记，因为一行 `WHERE state = 'anchor-missing'` 要能答「全仓节级断链」；所有按 `state = 'ok'` 过滤的消费面（必读包 ∥ 归属段 ∥ 工作图）因此**自动不含**它，`refs` 无 state 过滤、照实列出。两层 `kind` 是不同词表，不可混写。`symbol` 是这条边携带的符号：`imports` 按被引符号各成一行，`detail` 与 `symbol` 同取该符号（副作用导入 `symbol = ''`，`detail` 保留导入原文），`doc-symbol` 的 `detail` / `symbol` 同为符号名，其余边 `symbol` 为空串 —— 「本档的哪个符号被谁用」只查 `symbol` 列；`detail` 保留人类可读原文，不作符号查询面。

## 2. 多语言静态解析（`doc-graph/code-parsers.mjs` & `resolvers.mjs`）

**入图判定链（2026-12-10 补）**：`code-parsers.mjs` 的 `CODE_EXT_LANG` 是扩展名与语言的**唯一真源**，`CODE_EXTENSIONS` 由它的键派生，`walk.mjs` 拿它判定 `isCode`。不在表里的档在扫档阶段就 `continue` 掉，因此「文件存在」「被 `code_search` 搜到」「入了图」是三件事，输出上互不代表。这张表是 `Object.freeze` 常量、**不读 manifest** —— `index.codeExtensions` / `index.docExtensions` 只进语义索引面的扩展名并集（`memory/file-list.mjs` 的 `indexExtensions` = 内置表 ∪ 声明），声明了也不入图；图谱面确实读 manifest 的是另两处（目录剪枝 `index.excludePaths` ∥ 过程档判据），三者极易混为一谈。新增一门语言的四个落点：① `CODE_EXT_LANG` 加键；② 写 `parse<Lang>` 并进 `parseCodeFile` 的 `switch`（`default` 返回空结果）；③ `edges.mjs` 的 `code-imp` 分派按语言加分支（当前 `js` ∥ `ts` ∥ `py` ∥ `go` ∥ `rs` ∥ `cs` ∥ `sql` ∥ `c` ∥ `cpp` ∥ `java` 十支，`c` 与 `cpp` 共用同一支 include 解析）；④ `DOC_PATH_RE` 的后缀清单补该扩展名，否则 Markdown 里写 `Foo.<ext>` 抽不成 `doc-path` token。`store.mjs` 的 `PARSER_SOURCES` 列的是**档名**、不是语言，加语言不须改它（§3）。

零第三方依赖，纯确定性语法提取：
- **JS/TS**：静态 `import`/`export ... from`、副作用 `import`、动态 `import()`、`require()` 与具名/默认/CJS 导出；monorepo 解析（自动扫描仓内 `package.json`（`name`/`exports`/`main`）与根 `tsconfig.json`/`tsconfig.base.json`/`jsconfig.json`（`baseUrl`/`paths`），解析 monorepo workspace 内部包名（如 `@thincoder/core/...`）与路径别名（如 `@/*`））归 `resolvers.mjs` 的 `buildJsResolver`（由 `edges.mjs` 的 `rebuildEdgesInTx` 调用；`store.mjs` 只派发 `parseCodeFile`，2026-11-30 归属收正——原先误记在 store.mjs 名下）；
- **Python**：`from ... import`、`import ...` 与顶层 `def`/`async def`/`class`；
- **C# (.NET)**：`namespace`、`using`、`global using`（按项目目录作用域生效，排除 `System.*`/`Microsoft.*`/`Windows.*`）、`public/internal/protected` 类型定义（含 `class`/`struct`/`record`/`interface`/`enum`/`delegate`），并结合代码内引用的 PascalCase 类型标识精准匹配跨命名空间与同命名空间 `.cs` 互引；
- **Go**：`package`、单行与块 `import`（结合 `go.mod` 解析本地模块路径）与首字母大写导出符号；
- **Rust**：`mod foo;`、`use crate::/super::/self::` 与 `pub` 项导出；
- **C/C++**（`.c/.h/.cc/.cpp/.cxx/.hpp/.hxx` 共用一支 `parseCCpp`）：引号形 `#include "..."` 为本地头依赖（尖括号系统头不入图）；导出 = `struct`/`class`/`union`/`enum`（含 `enum class`）/`typedef`/`using X = …` 与**列 0 函数定义**（类体内缩进方法不算导出，与 C# 只收公开类型的保守口径同构）；`namespace` 不作文件 namespace（一档可多 namespace，取首个没有可靠判据）；
- **Java**（`.java`）：`package` 即文件 `namespace`；`import a.b.C;` 与 `import a.b.*;`（含 `import static`）入 `imports`，具名导入带末段符号（普通导入 = 类名，静态导入 = 成员名）；导出 = 列 0 顶层类型（`class`/`interface`/`enum`/`record`/`@interface`，含各修饰符前缀；嵌套类型缩进、不算导出）。**落边按声明的包、不按物理目录**：`edges.mjs` 从全体 `files.namespace` 建「包 → 档」索引，`import com.foo.Bar;` 先试包内具名档（`namespace === "com.foo"` 且 `Bar` 在它的导出表里），落空则按点分路径**逐段剥尾**继续试（`com.foo.Outer.Inner` 退到 `com.foo` 找 `Outer`，嵌套类因此能落到 `Outer.java`）；`import com.foo.*;` 落该包下**全部** Java 档；跨包同名类只在声明它的那个包内落边，不拿仓内任意同名档充数（与 SQL 裸名「同一库目录内唯一」同口径）。包目录形（`byDir`）**不参与**：仓里同时有 `src/main/java/com/foo` 与顶层 `com/foo` 时它会选中错的那一份，而 `package` 声明永远说得出真相；
- **SQL（MySQL / T-SQL / PostgreSQL 共性子集）**：`.sql` 由统一扩展名表准入。`CREATE PROCEDURE/FUNCTION/TRIGGER/VIEW/EVENT` 的 schema 成为文件 `namespace`，对象名进入导出表；`CREATE TABLE` 与 `CREATE VIEW` 声明的名字另记成 `sql-table` / `sql-view` 原始行、不进导出表（表与视图是 `FROM` 的两个合法目标，可执行对象不是）。引用抓两种形态：**两段式** `schema.object`（`CALL` / `EXEC[UTE]` / `FROM` / `JOIN` / `INTO` / `UPDATE` / `REFERENCES` / `TRUNCATE` 之后）与**裸名**（同一批关键字，但裸名面的 `INTO` 只接 `INSERT INTO` / `REPLACE INTO` —— `SELECT … INTO var` 的 `var` 是变量，拿它当表名会给每个过程造一条不存在的引用；表名面还跳过紧跟 `(` 的名字，那是表函数调用 `FROM JSON_TABLE(...)` 而不是表，而 `INSERT INTO t (col, …)` 的列清单同样紧跟表名，所以这条不适用于 `INSERT` / `REPLACE`）；两种都支持裸标识符、反引号、双引号与 T-SQL 方括号；`--`、`#`、`/* */` 注释被等量去字且保留行号，字符串不当作注释。`edges.mjs` 分两条口径落边：两段式先按 schema 限定候选，再以可执行对象导出符号或表文件名命中，同表名的不同 schema 不互连；裸名没有 schema，而 MySQL 里裸名指的就是**同一个库**，仓里的「库」= 路径首段（`db_b/procedures/…` → `db_b`），候选只在该目录内找 —— 可执行对象与表是两个命名空间（`db_b` 库里 `post_a` 既是函数又是表），所以 `CALL` 只查导出表、`FROM` 只查 `sql-table`/`sql-view` 声明，两边不互相顶替；仓根档没有库目录、判不了库就不落边，仓外 schema 同样不猜。**同一库（schema）里两个档定义同一个对象时，引用同时落到两个档上** —— SQL 引用只带名字、不带路径，无从判定该落哪个，两个档都是真实定义（实测 `db_a/tables/dom_a/status_log.sql` 与 `db_a/tables/dom_a/sub_a/status_log.sql` 都 `CREATE TABLE \`db_a\`.\`status_log\``，两份各有 43 个导入方）。代价是同一条引用产生两条边：**按档读（`ls` 文件行 / `glob` 行注记 / `tree` 的 hub）各自正确，按目录求和时这些重复定义会被计两次**；同源的第二个代价是**跨过程共享的临时表**（`CREATE TEMPORARY TABLE tmp_rows` 由 A 建、B 读）会落成 B → A 的 `imports` 边 —— 这是真实耦合，代价只是它在目录读数上表现为「一个过程被另一个过程 import」；
- **Markdown**（解析器住 `doc-graph/md-parsers.mjs`，见 §6）：跳过过程档与围栏代码块，提取文件路径 token 与反引号标识符候选。「哪份档是过程档」不问本档（解析层不碰声明面）：判据在 `doc-graph/process-docs.mjs`，见 §6。

  **锚点与链接形态（2026-12-13 补，需求验收 14）**：改造前先实测了 `DOC_PATH_RE` 的真实行为（同尺寸改一行、跑正则看命中），三条读数与本批的设计直接相关：① 后置前瞻是 `[\s`)"']」》）】。，,；;:?]`，**不含 `#`** —— 于是 `[X](档.md#slug)` 这种最常见的锚点链接形**整段零命中**，连边都落不下（不是「锚点被丢弃」，是链接整条漏掉）；② `§N` 形反而命中，纯属巧合 —— 路径在 `§` 前的空格处已自然截断，锚点留在余段里；③ 角括号形 `[X](<档.md>)` 零命中（前置字符类不含 `<`、前瞻不含 `>`）。所以本批的抽取层不是「补捕获」而是**扩 token 面 + 加捕获**：前瞻补 `#` ∥ `>`、前置补 `<`，命中后再看行内余段取锚点（批 #236 时为 `#slug` ∥ `§N` ∥ `§N.M` ∥ `§「标题」` 四形；`#slug` 已于批 #237 摘除 —— 实测 40 个样本全是 issue 编号与符号名引用、零真标题锚点，且 slug 真值由未规范化的外部渲染算法决定，判据见 §3 与 `anchorValid` 注释；余下两形 `§N` ∥ `§N.M` ∥ `§「标题」`，另补混合形 `[文字](档) §N` 的捕获 —— 链接负责渲染后可点、`§N` 负责可校验，两维正交，取前者不减后者），并按命中前的收尾字判定 `link`（前文以 `]` 或 `](` 收尾且含 `[`）—— 两者写进 `raw_refs.detail`（编码见 §1）。链接与提及的分野只影响一件事：**裸文件名（无目录段）解析失败时能不能报缺** —— 链接是显式承诺，提及不是；两边存在性兜底同一口径。锚点校验只针对 `.md` 目标（代码档的 `#L12` 行号锚与 `symbol.mjs` 内部引用不归图管），且只验 `headings` 表已收的 **H1–H4**：指向 H5+ 小节的锚点会被误报为 `anchor-missing`，这是已知限制（不扩 `headings` 口径 —— `outline` 面同吃这张表，扩了牵动别处）。代码头注的指路自批 #238 起**也取锚点**：`code-cite` 的抽取搬进 `comment-parsers.mjs`（十支语言各接一行），路径 token 后的 `§N` ∥ `§「标题」` 与文档侧同一判据（`anchor-tokens.mjs` 单源），`.md` 目标验不到标题同落 `anchor-missing`；路径面仍只认 `docs/` 前缀（那是归属判据，不是锚点判据）。示例在本段里一律用中文占位名（`档.md`）而不是具体档名 —— 中文不是路径 token 的合法首字符，所以示例不会抽成真引用、给断链面造噪（实测过一次：写 `x.md` 时本档多出两条指向 `x.md` 的 missing 边）。

## 3. 自动懒增量同步（`doc-graph/store.mjs`）

每次外部查询操作先经 `syncGraph(root, { maxColdFiles })` 完成涉及根的 freshness check（`schema_version = 5`）；同一内部操作后续的重复查询可复用当次 lease，不另扫：
1. 被动护栏传入 `maxColdFiles = 2500`：若尚未存在缓存库且仓内文件超过阈值则直接跳过冷建图不阻塞写/规划路径；显式调 `repo_graph` 始终全量建图，建库后所有被动护栏自动走增量热查。打开库时先补结构：若 `edges` 缺 `symbol` 列（`schema 4` 及以前的旧库），先 `ALTER TABLE edges ADD COLUMN symbol TEXT NOT NULL DEFAULT ''`，**再**建 `idx_edges_symbol`（索引先建会因缺列直接抛错）；补列后版本失配路径清空各行，由全量重建填回，不做行级迁移。
2. 遍历工作树（跳过构建产物与依赖树；目录剪枝只认 `index.excludePaths` 前缀 —— `excludedDirPredicate`，因为过程档目录里可以有要入图的活测试，整棵剪掉会静默丢节点；档过滤走完整过程档判据 `processDocPredicate(root)`（`doc-graph/process-docs.mjs`，= `declaration.isExcludedRelPath` ∪ 任意深度 `batches/` 段 ∪ 任意深度 `changelog.md`），活测试仍入图），对受支持扩展文件采集 `(mtimeMs, size)`，与 `files` 表比对无变更即直接返回；传 `forceRebuild: true` 时跳过这道短路，全档重抽（`doc-graph.mjs` 与 `agent-tools/doc-graph.mjs` 的查询入口都不传，平常路径行为不变）；解析器签名 `parser_sig` 一并比对，签名变了即按全量重抽走一次并覆写签名 —— 签名 = `hashSourceFiles` 对 `store.mjs` 的 `PARSER_SOURCES` 所列各档（覆盖解析、扫档、落边三个面的全部实现档）**内容** sha1 前 16 位 —— 档名清单只住那个常量，文档不另抄一份。拆出子档时漏登一档，就等于改了判据却复用旧图。常驻回归面 = `test/integration/doc-anchor-graph.test.mjs` 的 43-7（同尺寸同 `mtime` 改写内容 ⇒ 摘要必变）。它锁的是摘要判据本身，**不**锁接线：`PARSER_SOURCES` 列哪几档、`parserSignature` 调哪份摘要，靠本节文本，改那边时人工核。早先用 `(mtime_ms, size)` 摘要：同尺寸同 `mtime` 的改写（复制保时、构建还原）判不出变化，判据改了什么档入图也看不见；
3. 若有变更，仅重读并重解析变更文件，随后在同一事务内基于 `files + exports + raw_refs` 重算 `edges`：
   - 档从盘上消失时，其 `files` / `exports` / `raw_refs` / `headings` 行在同一次增量里一起删掉，随后在同一事务内重算 `edges` —— 引用它的边随源档一起消失，不留悬空边（需求验收 3「删除后自动反映」靠这一条，不由查询面补偿）；
   - `doc-symbol` 仅在符号命中全仓非测试源码导出表且定义数 `<= 3` 时落边，彻底过滤泛词噪音；
   - `doc-path` / `doc-cites` / `code-cites` 面带目录分隔符但**盘上真不存在**的引用才落 `state = 'missing'`，供 `refs` 断链反查；盘上存在但被过程档或扩展名挡在图外的档不算断链，越根 `dst` 也不落；示意路径（含 `...`）在抽取层就过滤。代码头注与文档路径用的是同一判据，不因为「头注排版写错」而放过一条应当报出来的断链。
   - **跨仓存在性预解析（2026-12-14 补，台账 #258 · 轮次 1 评审收窄）**：上一条的「盘上真不存在」在多项目工作区里不能只量项目根一层——文档写跨仓引用是常态。宣布 missing 前再做一层存在性判定（`edges.mjs` 的 `resolvesInSiblingProjects`，`code-cites` ∥ `doc-path` 两支同闸），**只认一种形**：
     - **工作区根相对形**：路径第一段 = 某个**持 `PROJECT-MANIFEST.json` 的兄弟项目名**，且目标在 `parent/<path>` 真存在（含 `<repo>/AGENTS.md` 这类）⇒ 按「盘上真不存在才落 missing」的成文判据不记断链；
     - **目标是文件才算数，目录不算**（2026-12-14 重校准，台账 #259）：判据只问 `parent/<path>` 是不是一个**存在的文件** —— 拿目录充数不算引用成立。曾试过「消音只限文档面（`.md` ∥ 无扩展名）」这道档类闸，实测证明它两头不靠：`existsSync` 对目录返 true、而「无扩展名」恰被它放行，`<仓>/docs` 这类目录形照样消音（它要防的东西没防住）；同时误杀真引用 —— 多仓工作区里 `database/bms_op/…/x.sql`、`thin4/public/…/y.mjs` 这类跨仓**代码**引用真身在兄弟仓（对方实测 19 条）。防误消音的真防线是**精确全路径 + manifest 闸限首段**（拼错、示意性的路径根本匹配不上），不是按扩展名分类；
     - **首段必须点名一个兄弟仓**：工作区根相对但首段不是仓名的形（`v2/logbook.md` 这类）不在本判据内 —— 那属下面删掉的第②支语义，重开它需要可判的限定；
     - 动因与实测（含一次预测失准，如实记）：跨实例移交报出某多仓工作区 63 条 missing，其中含大量跨仓写法（真身在兄弟仓）、0 条 `../` 形；另 37 条短尾路径在工作区任何位置都不存在、继续如实报（判据不猜尾段 —— 那是文档侧该写全路径）。**预测失准的账**：移交方首轮按「存在性」分桶报出 26 条「工作区里确实有」，我方把它读成「首段 = 兄弟仓名的 26 条」并写进收口回执当可复验判据；对方按新代码 `graph rebuild` 实测**只消音 3 条** —— 因为那 26 条里混着三种形（首段 = 仓名 22 条 ∥ 首段不是仓名 8 条 ∥ 两者有重叠）。错在把对方的分桶口径当成判据口径、并在没实测的情况下给出可复验的预测数。
     - **为何只留这一支**（轮次 1 评审 #4）：曾并列过第二支「各持 manifest 兄弟目录内相对」，已删——raw token **不携带「写在哪个仓内部」这个信息**，而各仓文档树同构（`docs/…` 起头），那一支会把**本仓真断链**在兄弟仓恰有同相对路径时一并吞掉。代价如实记：它同时放弃了「首段不是仓名」那批形（对方实测 8 条，真身存在却仍报 missing）—— 宁可少消音，不拿同构文档树去赌。
     - 边界：只做一层存在性判定，零建图、零跨仓边——边 `dst` 仍是原文路径，本判据只决定「报不报缺」；越根形（`../` ∥ `/` ∥ 中段 `/../`）仍由 escapes 闸先行拦截，不进本判据。
     - **判别力靠变异测试坐实**（评审 #1）：越根闸那一例的夹具必须取「越根且盘上不存在」的路径——拿盘上真存在的跳仓档做夹具时，删掉闸仍会经 `existsSync(resolve(root, …))` 通过（实测变异体下五例全绿、判别力为零）。
   - **裸文件名链接（2026-12-13 补，需求验收 14）**：`detail` 带 `link` 的裸名（无 `/`）在 `resolveDocPath` 落空后还有一道 —— `lookup.byBase` 对该 basename **零命中**（全仓找不到任何同名档）⇒ 落 `missing`。以 `byBase` 零命中为判据而不是拿 `existsSync(root/raw)` 单判：重名歧义（同名档多份、解析器故意不猜）与「盘上存在但在子目录里、解析不到」都不是断链，报缺就产出假断链。但光这一道不够 —— 还要**盘上也没有同名档**（按 src 所在目录与仓根各试一次 `existsSync`）：被过程档判据挡在图外的档仍在盘上，仓内四份子包 `CHANGELOG.md` 正是这一类（它们按裸名解析不到 —— 裸名只看 src 所在目录与仓根，不看任意子目录），只靠 `byBase` 就会把指向它们的裸名链接误报成断链，而那正是 P1-4 分支已挡掉、并在注释里点名的同一种假断链。两道判据同时成立才落 missing。普通**提及**形（无 `link`）的裸名一律不落 missing，与带目录段的提及同一口径：散文里提到的档名不是承诺，拿它报缺会拿一堆文件名刷噪音。`anchor-missing` 只在 `resolveDocPath` **解析成功**时才判（目标档在盘上、只是锚点验不到），所以它与 `missing` 天然互斥，不会一条引用同时落两级。
   - **节级断链的判据（2026-12-13 补，批 #237 收窄）**：`.md` 目标 + 有锚点 ⇒ 取该 dst 的 `headings` 标题集，按锚点形分别验：`§「t」` = 任一标题**包含** t（标题可带编号前缀）；`§N(.M)` = 任一标题以该编号段**起头**（`^N(?:\.\d+)*`，接 `.` ∥ `、` ∥ 空白 ∥ 结尾；父节引用容忍子节存在 —— 子节在则父节必然在，反向不成立）。全部是确定性字符串判定，零相似度、零模糊匹配。验不到落 `state = 'anchor-missing'`，边 `detail` 仍携带锚点原文（`refs` 行经 `edgeLabel` 渲染成 `[§2]` 形标签，不需额外渲染代码）。**`#slug` 形已摘除（批 #237）**：实测全仓 40 个 `#…` 样本全是台账 issue 编号与符号名引用、零真标题锚点；且 slug 真值由渲染器决定而 GitHub 未公布规范算法（官方文档自称 basic rules、公开渲染库不含锚点生成），本仓 `slugify` 又缺重名 `-1` 后缀与 CJK 处理（权威档面标题重名率实测 10.7%）—— 留着就是假断链的永久源。`DOC_PATH_RE` 前瞻里的 `#` 保留：`x.md#…` 仍落得出文件级边，只是不再冒充节级引用。
4. 每次成功同步后按 `PRUNE_INTERVAL_MS`（7 天）最多跑一次保守清理：删掉命中清理判据的**其他项目**图库，不做 `VACUUM`。清理判据**两条、命中任一条即候选**（前提都是 key 不在 `keepKeys`）：① **闲置** —— `staleAfterMs`（30 天）未被用过；② **超预算** —— 单库体积超 `maxDbBytes`（默认 256MB）或目录总量超 `maxTotalBytes`（默认 2GB），`0` = 关掉该判据（2026-12-13 图谱评估条四补）。为什么需要第②条：只有判据①时缓存层是「只有删除、没有预算」，而①的唯一判据（mtime）恰好与「在用」高度相关，于是**最占地方的库正是最不会被回收的那个** —— 实测 `~/.thincoder/graphs` 2822 库 ∥ 543MB ∥ 最大单库 128.5MB，而 30–90 天与 >90 天两档都是 0，那 543MB 一条都删不掉。两条判据都**不动 `keepKeys`**：正在用的库绝不删，它超上界时的出路是压实（`vacuum`）而不是删；总量超预算时按 mtime 从旧到新补删非 keep 库直到回到预算内。`graphGc` 回执另报 `totalBytes`（**含 keep 库** —— 不算它就不是个真的总量读数）与 `budgetExceeded`。需要压实走显式 `graphGc({ vacuum: true, apply: true })`，用户面入口 = `thincoder graph gc [--dry-run|--confirm] [--vacuum] [--stale-days <N>] [--max-db-mb <N>] [--max-total-mb <N>] [--keep <key>] [--dir <path>]`（缺省只报告，`--confirm` 才落盘；`--vacuum` 只在 `--confirm` 下执行）。自动路径永不压实，所以「把正在用的库压回去」必须有独立入口，否则唯一办法是改代码。`VACUUM` 不挂在查询路径上的理由：它是写操作，被未结事务或他连接写锁阻塞即失败，且需约两倍原库大小的空闲磁盘。
5. 边表可独立重算而不重抽源档（「边语义改了」与「源档改了」是两件事）：`store.rebuildEdgesOnly(root)` 在同一事务里只跑 `rebuildEdgesInTx`（`DELETE FROM edges` + 从**已落库的** `files` / `exports` / `raw_refs` 重算），用户面入口 = `thincoder graph rebuild [--root <dir>]`（缺省按 cwd 判根，判不出就不猜）。界线写清：它不重读源档 —— 源档改过（新增或删掉一条头注）仍要让一次查询触发 `syncGraph` 重新解析；库不存在时命令直接报错，不凭空建一个空库。

**操作内同步 lease**：`createGraphLease()` 以规范化项目根为键保存当次 `syncGraph` 返回的 db / 冷仓状态；当前接线为 `queryContextPack` → `getMissingReadingPack` → `getTurnZeroGraphPack` 内部链。Turn 0 候选预热与其后的必读包查询共用同一 lease，多目标同根只同步一次；外层入口在 `finally` 统一关闭所有根，收到外部 lease 的内层函数不得提前关库。同步抛错不写入 lease，不同根互不共享；lease 随该次操作销毁，不进入模块级或会话级状态，不使用 TTL、跨调用完成结果或在飞 Promise 合并。普通 `repo_graph` 各动作仍在每次外部调用独立同步；后续若复用连接或预编译语句，也不得跳过这次 freshness check。

## 4. 统一工具 `repo_graph` 与六动作（`doc-graph.mjs` & `doc-graph/outline.mjs` & `agent-tools/doc-graph.mjs`）

原 `doc_graph`、`peek`、`repo_outline` 三工具统一收敛为单工具 **`repo_graph`**（`readonly: true`，`repoGraphTool` 与 `repoGraphReadTool` 同体六动作，`docGraphTool`/`docGraphReadTool` 保留为代码层导出别名；原 `peek` 与 `repo_outline` 从 CLI 与 VSC 内置工具表退场，会话启动大纲 `sessionOutlineOf` 同步切换为 `queryOverview(..., { compact: true })`）。

`target` 默认当前会话 cwd，`query` 接受自然路径/文件名/导出符号/文档候选词/章节标题。**文档候选词**（反引号里的标识符与点分属性路径）按 `.` 分段边界查 `raw_refs.kind='doc-sym'` —— 配置键（`planningNextMoves`）与字段路径（`agent.planningNextMoves.enabled`）走的就是这一面；它答的是「哪份文档在谈这个词」，命中时回执自报 `> 命中文档候选词：…`，不被读成「符号定义在这里」。**多词 query 时逐 token 各查一次**（`raw_refs.raw` 存单个 token，整串「词A 词B」永不命中），任一 token 命中即返回、其余 token 的命中并入 `otherCandidates`；单 token 仍传原始 `query`，行为不变。

**匹配面不含源码内的字符串字面量（2026-12-18 补）**：字面量不是导出符号、不进 `exports` 表；`doc-sym` 候选词面只从 Markdown 反引号抽取，代码里的字符串常量不被任何解析支采集。拿字面量查 `repo_graph` 落空是既定行为而非图谱过期，穷尽字面量的正确工具是 `grep`。这条边界此前只在实现里成立、文档无一处写明，实测造成过「图谱没更新吗」的误判（`x-session-id` 案例，2026-12-18）。

**主命中按证据密度选，不按层级选（2026-12-12）**：`resolveByDocTokens` 收全部 token、按档聚合后，主命中取 **该档命中的查询 token 种类数**最多者 → 种类数相同取 **该档在 `doc-sym` 面命中的变体 token 行数**最多者 → 仍并列才落既有 `sortCandidates`（层级 → 段数 → 路径长度）。为何需要这一条：层级排序回答的是「哪一层是动笔前必读的第一份」，而本面回答的是「哪份档在谈这个词」—— 两个问题不同，拿前者的答案交后者的卷就是选错。实测依据：`evidence` 在 `docs/core/design/TOOLS.md` 落 1 行、在 `docs/core/design/TEAM-LEDGER.md` 落 4 行，而 `台账 evidence` 与 `evidence 上限` 两条查询都被排到了前者（且后者加词后回执逐字不变——说明第二个词零贡献）。**读数是变体 token 数、不是同一 token 的出现次数**：`parseMarkdownDoc` 的 `seenSym` 让同档同一 token 只落一行，所以写「出现次数」会许下一个取不到的量；差额的真实来源是同一 token 的**变体**（点分路径、带前缀路径）与**不同 token 的种类**。**只改本面**：2–4 级与 6 级仍用 `sortCandidates`，它们答的不是这个问题（前者是路径/符号命中，后者还叠了标题分与路径/符号扫描分，已有自己的打分口径）。**本面仍自动展开**：它答的是「哪份档在谈这个词」，与 2–4 级的「这是不是你要的那个档」不同类；选错的代价是读到一份邻近的档，而不是产出看似完整、实际查错对象的影响面。**打分面 = `doc-sym` ∥ `headings` 两面，候选集仍只取 `doc-sym` 命中**（两个面分工，不得合并）：`doc-sym` 只收反引号里的标识符与点分路径，而中文概念词（台账 ∥ 记账 ∥ 签收）从不进反引号，在 `doc-sym` 面永远零行 —— 不并 `headings` 面打分，真正双词命中的档永远比不过只在该面出现三次的邻近档（实测：`台账 evidence` 在只并 `doc-sym` 时主命中是 `BATCH-RECORD.md`（`evidence` ×3、标题零命中），并两面后才是 `TEAM-LEDGER.md`）。候选集不收标题面的理由：回执那句「命中文档候选词」对这句话说实话 —— 主命中的那行行号必须真是反引号候选词的位置，而不是一句标题。

**文件名亲和轴（2026-12-14 · 台账 #257，插在证据密度之前）**

- 判据：`fileNameHits` 比查询词命中**文件名**的 token 数（basename 小写子串计数），先于 token 种类数与变体行数比较；文件名打平（含两档均不含）才落证据密度，再落 `sortCandidates` 兜底。
- 为什么需要：文件名正主是「这份档在谈这个词」的最强形态，与正文命中同权就会让邻近档压过正主 —— 动因是隔壁会话移交的多词主题查询（词 = 一份同名正主的档名）：正主只落在其他候选里，主命中给了正文提到该词的邻近档。
- 与证据密度裁定不冲突：2026-12-12 的 `evidence` 案例里两个候选文件名都不含该词 ⇒ 本轴零作用，密度判据照旧（有常驻单测锁住这条回归）。
- 判据用子串而非 `doc-sym` 面的分段边界：文件名是人起的名字，`logbook-codes.md` 含 `logbook` 是真实亲和；拼写变体的风险由候选面自己的分段边界守，两面各管各的。
- 作用域只在多词 query：单 token 且文件名含该词的档早被第 4 级子串匹配截获（多候选 ⇒ 拒绝展开），到不了本级。

**路径形未命中闸（2026-12-15 · 台账 #260，落第 4 级与第 5 级之间）**

- 形：query 含 `/` 且末段带**已知扩展名** —— 判据只 import `code-parsers.mjs` 的 `CODE_EXTENSIONS` ∥ `DOC_EXTENSIONS` 两张表，**不改表**（那是语言支持面的唯一真源，改它要同改需求档 ∥ 设计档 ∥ 模型可见面四处）。
- 前四级（精确路径 ∥ 路径后缀 ∥ 精确导出符号 ∥ 路径/符号子串）全落空时，这类 query **不再进模糊面**，回 `kind = 'path-miss'` + 同名候选（basename 后缀命中、非过程档、至多 8 条）。
- 为什么需要：第 5/6 级的 `QUERY_SPLIT_RE` 把 `/` 当分隔符，于是「路径写错了」被按路径切词、拿 token 去撞文档候选面，回一份无关档的必读包 —— 那是把拼写错误伪装成命中。实测动因 = 跨仓路径写错（文件在另一个子仓）时，回执吐出一份毫不相关的 Context Pack，只有一行「候选 token」。
- 两个限定都不是装饰：**要求含 `/`** —— 裸文件名落 5/6 级是对的行为（反引号里提到过它确实算命中，而裸名在第 2 级已按 basename 判过一次）；**要求已知扩展名** —— 表外的形（拼错的扩展名）落回既有模糊面，本闸不扩它的语义。
- 分流住调用方、不住 resolver：`resolveTargetInDb` 是纯 DB 函数，只知道「图里无」、不知道「盘上无」。`queryContextPack` 用 `existsSync` 分流两条真话 —— 盘上有而图里没有 ⇒「图库可能过期，跑 `graph rebuild`（或重开 CLI 让它懒增量）」∥ 盘上也没有 ⇒「路径未命中 + 同名候选」。
- 同名候选**不当答案交付**（与 `symbol` 面的近似名同一条纪律）：回执写明「不是你要的那个路径，确认拼写或传候选路径重查」。
- `impact` / `refs` 两个入口沿用既有通用零命中文案，不为本闸另写措辞 —— 它们答的不是「这份档动笔前该读什么」；且 `search-augment.mjs` 的 `expandResolved` 首行 `kind !== 'file'` 已接住该 kind（两个调用面零改动，经核）。
- 门面回执带 `pathMiss: true` 旗；工具入口据此**不附语义候选段**（路径写错时语义候选是噪音，同名候选已在回执里）。

**多候选拒绝自动展开（2026-11-30 改进点 1，需求 F4 契约修订）**：2–4 级解析（路径后缀/精确导出符号/子串）命中多候选时，`resolveTargetInDb` 返回 `kind = 'ambiguous'` + 确定性排序的候选清单，不再自动展开第 1 候选；`context` / `impact` / `refs` 三入口共用 `ambiguousText` 拒绝并列出候选，并附一行「重查示例」（按排序第 1 的候选，明示不是替调用方选）——只给「请传精确路径」而不给可复制的调用，模型会直接换工具（2026-11-30 隔壁会话实测）。取舍：自动挑错候选会产出看似完整、实际查错对象的影响面/必读包（如 `existence.mjs` 同时命中 doc-check 与 chat-compact），比多一轮精确重查贵得多；单候选仍直接命中；5/6 级是模糊检索面，保持自动展开最优先候选（Turn 0 预热只采纳 exact/suffix/symbol 的单候选命中，不受影响）。

**「直接提及本文件」带提及位置**：`context` 必读包「1. 所属需求与设计」里，由 `doc-covers` 边产生的文档在 reason 中附提及行号（`直接提及本文件（L196）`）。行号取自 `edges.mjs` 建 `doc-covers` 边时写入的 `line` 列 —— 数据库里本就有，**渲染时必须取出来**：同段的被谁引用 / 对应源码与测试都给位置，唯独这一处不给，读者就只知道「哪份档提到了它」而不知道「在哪一句」，跳不过去补读。同一文档多处提及 ⇒ `reasons` Set 各带一行位置，全部列出。

`target` 的判根单源 = `resolveQueryRoot`：子目录入参沿祖先链上溯到最近带项目标记（**只认 `PROJECT-MANIFEST.json`**）的目录；目标不存在则报错不回退会话锚；祖先链与直接子目录都没有项目标记 ⇒ `{ ok: false, reason: "no-manifest" }`，**不为它建图**（需求 F3，2026-12-13 改判）。旧形在这一态回「就是它自己（独立目录，不强绑 manifest）」—— 那条路存在一天就长出了 2822 库 ∥ 543MB，其中两张是容器目录的图（128.5MB ∥ 72.4MB，后者还与子仓自己的图重复入图）。

判根只对**显式**传入的 `target` 生效：未显式传时先让「`query` 落在子仓内具体档 ⇒ 落到该子仓根」的既有能力先跑，落不到再判根。多项目父工作区下 `overview` 仍只列子仓清单（需求 F4）；`context`/`impact`/`outline`/`refs`/`symbol` 不再整体拒，而是**逐子仓扇出**：不设子仓数上限，逐仓各查一次（各自 `syncGraph` 建图、互不混边），结果按 `### 子仓 <名>` 分组并列，空仓（各动作未命中文案；`outline` 的路径形 `query` 在该仓不存在）过滤、全空仓回一行汇总（候选清单按仓名超量截断）、单仓查询失败不中断其余仓；输出因空仓过滤自限量；逐仓 `syncGraph` 懒增量，未缓存超大仓照常全量冷建图（用户拍板接受首次建图成本，不启 `skippedCold`）。扇出时 `context` 不登记 `agent._graphReadingPack`（多仓归属不一，避免误导护栏）。显式 `target` 指向父工作区同样扇出（2026-11-30 用户裁定取消该拒绝）——扇出各仓独立建图，绝不跨仓建一张图。

**`outline` 的相对基准（2026-12-03 补，需求验收 7）**

扇出时 `paths` / `glob` / 路径形 `query` 在每个子仓内按**该子仓根**解析：`doc-graph/outline.mjs` 的 `resolvePathInRoot` 与 `walkFiles(absRoot)` 都以传入的 `root` 为基准。其余五个动作有「`query` 落在子仓内具体档 ⇒ 落到该子仓根并把 `q` 改写成子仓相对」的落仓重基，`outline` 分支原无这一段。

后果：从会话锚写的 `<子仓>/docs/...` 在每仓内被解析成 `<子仓>/<子仓>/docs/...`，逐仓落空 —— 而 `read` / `grep` / `ls` / `doc_search` 都认锚基准。

修法落在**扇出侧**，不写进 `outline.mjs`：它只看见一个根，看不见锚，子仓名只有扇出那一层知道。相对形的**首段恰好等于该子仓名**时，为该子仓剥掉那一段，其余原样下传。

- 自选择：同一次调用里只有名字对上的那个仓会命中，其余仓照常落空被空仓过滤，不需额外判据。
- 首段不点名子仓的相对形（如 `docs/**`）不改写 —— 那是既有的「逐子仓各扫自己那份」用法，本次不动。
- 只在扇出路径上发生：显式 `target` 或非父工作区的单仓调用仍按该仓根解析（那时仓相对是唯一可预期的基准）。

残差（不掩盖）：子仓恰好以 `docs` 这类通用目录名为仓名时，`docs/**` 会被它剥掉。罕见且可预期，不改判据；出路是 `target` 点名。

重基不改下段口径：三条参数行可以只写「按 `target`（缺省 = 会话 cwd）解析」这一参数语义事实，它与实际行为一致、不涉及扇出机制，故下段「模型可见面只声明高效率」不变。

**`outline` 的根包含判据（2026-12-03 补，需求验收 2）**

`addFile` 只收 `absRoot` 之下的档：绝对形、`../` 逃逸形与指向根外的目录目标一律收不进 `targets`。判据住这一层，因为只有它同时看得见「解析后的绝对路径」与「根」。

- 单仓自洽：`paths: ["../sibling/docs"]` 不再把兄弟仓的档报成本仓内容，显示形也就永不出现 `../`。
- 扇出随之正确：同一个绝对档只有**包含它的那个子仓**收得进，其余子仓自然空仓过滤 —— 于是扇出侧不必再判归属，一条判据同时管住单仓与多仓。
- 绝对 `glob` 明确拒绝：判据跨平台判「前导 `/` 或盘符形」（盘符只在 win32 的 `isAbsolute` 下算绝对——单平台判据会让另一平台的盘符形漏进静默零匹配，2026-12-14 · #256 收严）。根扫描调用方（工具面 ∥ `outline`）拒一切绝对形：绝对模式在这里指向定位错误，出路是 `paths`；方言层的「前导 `/` = 锚定搜索根」只作用于 glob/grep 过滤面（它们不经本判据）。旧行为只回「未匹配到任何文件」—— 把「你用错了」说成「没有」，现在抛可读错误并指向 `paths`。

**模型可见面只声明「高效率」，不展开扇出机制（2026-11-30 用户裁定，需求验收 8）**

- 扇出是**行为**（上段），不是模型需要知道的**机制**——把「逐子仓扇出、按仓分组、空仓过滤」写进工具面，模型读到的是「这工具在 workspace 下有一堆特殊情况」，反而犹豫。
- 模型可见面只给三句结论：① 一次调用顶多轮 `grep`/`read`（`context` 一轮给齐必读集、`overview` 一屏看全仓、`outline` 一次扫全部匹配文档）；② `target` 可选、任何层级直接可用；③ 初次查探省略 `target` —— 不传即覆盖全工作区，猜一个子项目会把它之外的答案整轮丢掉（行为规则，不描述扇出机制）。
- 落点分两面：**工具面** = `agent-tools/doc-graph.mjs` 的 `target` schema 描述（`toOpenAISchema` 原样透传，任何 mode 生效）与 `tool-docs/repo_graph*.md` 正文（锚之前静态段，tiny 档亦内联）；**主动面** = `prompts/common.md` §图谱优先、`prompts/planning-next-moves.md` 第 2 条、`agent/planning-prompt.mjs` 的 `TRIGGER_REASONS.start`（三处，2026-12-07 加；语义同源、字面为受控变体 —— `common.md` 是带理由的长句版、后两处是同一规则的压缩版，按 `docs/core/standards/METHODOLOGY.md` F7-3 不要求字节一致）。改这条规则时五处一起改，否则副本分叉。规划提示不再代列工具分工（`TOOL_ROUTING`/`buildToolRouting` 已删，规划提示只声明 `repo_graph` 一个工具名），故「可全工作区查」这类能力声明由上述两面承担；该策略见 `AGENT-LOOP.md` §7.3「场景提示与工具面」。
- 会话头 workspace 行只留一句「repo_graph 例外——直接调用，无需 target」；knowledge 主题同步去掉扇出机制描述。

`paths`/`glob`/`includeProcessDocs` 服务 `outline`：

| action | 作用 |
|---|---|
| `context` | 返回目标的「动笔前必读上下文包」：① 所属需求与设计档（排除过程档与 `test/**/*.md` 测试追踪矩阵，按模块名同源亲和加权 + 对纯单符号命中的超大综合档（>600 行）降权，自动配对同主题 `requirements ↔ design`；**另含项目标准层 `docRoot.standards` 之下的档** —— 它按声明根前缀直接收集、不靠 `doc-covers` 边：标准档讲通用方法论/术语/档位、几乎不点名具体源码路径，靠边就永远带不出它们；1 跳 `doc-cites` 仅作参考引用排在末尾、绝不反超直接归属档也不进入强制 `readingPack`）、② 1–2 跳上游调用方（含跨包调用，按业务源码 > `scripts/` > `bench/`/`examples/` 排序沉底辅助脚本）、③ 同上游编排的同级兄弟模块、④ 直接下游依赖、⑤ 1–2 跳关联测试（直接不足 6 档时补 1 跳上游测试），全部带精确行数；命中多个同名候选时（2–4 级解析）返回候选清单并拒绝展开（改进点 1，见上方专段）；5/6 级命中时按 `源码 > 设计 > 需求 > 标准/其他文档 > 测试` 自动展开第 1 候选并在首段附其他候选提示；并把直接归属必读集合写入 `agent._graphReadingPack`；列表超出列示上限时明示剩余条数（尾行形如「…（<段> 尚有 N 条未列出，共 M 条）」，不静默截断 |
| `impact` | 反向 BFS（`depth` 1–4，默认 2）列出受影响源码、受影响权威文档与关联测试（同享多候选拒绝自动展开）；列表超出列示上限时明示剩余条数（尾行形如「…（受影响<类>尚有 N 条未列出，共 M 条）」，不静默截断 |
| `overview` | 返回语言/类型统计、Top-12 Hub 源码、目录级依赖、**目录级循环依赖检测**（DFS 三色找环，方向 = 依赖方向 `src→dst`；环点名路径形如 `dirA → dirB → dirA`，无环仓报「无（目录依赖有向无环 ✅）」）与入口文件（`compact: true` 供 `setup-reminders.mjs` 会话启动大纲注入，compact 面循环依赖单行；多项目父工作区下自动输出子仓清单而非空白） |
| `outline` | 批量扫描全部匹配的 Markdown 文档目录树（不按文件数截断；按批大小自动调节密度：≤5 档出 H1–H4 + 导语 + 表头，6–15 档出 H1–H2，>15 档自动切紧凑 H1–H2 目录模式防撑爆上下文，并支持 `depth` 1–4 显式覆盖）；传 `paths`/`glob` + `query` 时按标题关键词抽取对应 Markdown 章节正文；对代码文件仅输出顶层导出与声明签名目录（不切源码函数体，引导用 `read` 整档读入）。每档标题/符号数量、单节正文与总输出字符护栏继续保留，截断必须明示。遵循过程层默认排除（`includeProcessDocs` 默认 `false`）与层标识 |
| `refs` | 返回单档的全部入边与出边，每条边带出它携带的符号（`[<symbol>]`，无符号边退回 `detail`），并含 `missing` 断链与行号，以及 `anchor-missing` 节级断链（行尾另标 ` · [小节断链]`；锚点原文经 `detail` 随 `edgeLabel` 出 `[§2]` 形标签）（同享多候选拒绝自动展开）；支持 `edgeType`（`imports` / `code-cites` / `doc-covers` / `doc-cites` / `doc-symbol`，非法值抛可读错误；断链是 `state` 不是 kind，不设 `edgeType=missing`）与 `offset`（0 起算翻页，每页 40，范围 10–200 可调）过滤与翻页；列表超出页长时尾行形如「…（出边尚有 N 条未列出，共 M 条；续读：offset=<next>…）」，越界 offset 给回看提示，不静默截断 |
| `symbol` | 按导出符号收一次账：定义档（`exports.symbol`）+ 谁在用它（`edges.symbol`，按边 kind 分组 —— 源码导入 / 文档提及 / 其他边），只认精确符号名。查不到时给子串候选并明示「不是同一符号」，不把近似名当成命中交付（近似名是另一个符号，拿它回答等于把拼写错误说成答案） |

**输出可读性与提示边界**：

- `overview` 从已同步的 `files` 聚合全部已入图非过程 `doc`：文档根按 `docRoot` 声明根判定（`doc-graph/doc-types.mjs` 的 `docLocation`，最长声明根前缀优先），其他文档按其实际上级目录归并；域是文档根的直接子目录，根级文件计入「根级」。完整与 compact 两种输出共享同一聚合结果，域较多时只截域明细并明示剩余数，不改根总数。声明缺席（无 manifest / `docRoot` 全 `null`）时逐字回落原有层目录名启发式（`requirements` / `design` / `standards` / `manuals`），零行为变化 ——「不依赖 `PROJECT-MANIFEST.json` 也能开箱即用」这条契约归 `doc-types.mjs` 的两路判据承担。
- 文档向 `context` 在四段列表之前输出「引用面总览」；配对、被引、覆盖源码、断链均取完整集合大小，不取截窗后的显示条数。配对文档保留原有确定性排序与截断，仅在有跨域项时按同域/跨域分组；同域判据是直接域目录相同（需求与设计根下的同名业务域也算同域）；根级文档则要求目标与配对档具有相同文档根。
- `outline` 的零目标结果区分「没有匹配」与「匹配后全部被过滤」。后者主行写明过滤数量及 `includeProcessDocs=true` 取回方式，不再把关键原因放在附注。
- `outline` 的两条零命中声明（2026-12-15 · 台账 #260）：① **标题 query 零命中**时 metaParts 补一句「query 仅匹配章节标题；正文检索用 `doc_search`」—— 只比标题是成文语义（本节表格 `outline` 行），但旧回执只说「命中 0 档」，读者会以为正文也没查；② **glob 零命中**时报「树内共 N 档」并给递归写法 —— 含 `/` 的模式锚定全路径（#256 方言），`docs/design/*.md` 只匹顶层、子目录静默不命中，不报树内总数就分不清「模式写窄了」与「目录里真没有」。两处都只在零命中时出现，命中路径的回执形不变（各有回归锁）。
- `refs` 的迁移提示只消费已入图真实文件：以 missing 目标 basename 查同扩展名文件，再要求候选位于同一文档类型根（`requirements` / `design` 等；非文档路径不参与），且全局只剩一个候选。提示只是「疑似迁移候选」，原 missing 状态、计数与路径保持不变；多候选、零候选均不猜测，不做语义前缀归并。

**`context` 落空时的语义候选兜底（2026-12-12，需求 §3「落空语义兜底」条）**：`context` 单仓落空（`queryContextPack` 返回 `ok:false ∧ ¬ambiguous ∧ ¬skippedCold`，即六级解析全落空的 missing 形态）或多项目父工作区**全空扇出**时，工具入口在原文案末尾追加一段 `[语义候选 · 非图谱 · doc_search 同源]` —— 逐档仓内相对路径 + 命中行区间，段尾固定声明「图谱面确无此目标；以上为语义检索候选，未参与任何边计算」。图本体零向量不变（需求 §1 ∥ §3 两条照旧成立），兜底段是出口指引不是图内容：命中时不加（含 `ambiguous` 候选清单形态——它该被精化重查，不该被兜底盖过）、冷仓跳过不加（其降级说明已给 `overview` 出口）、无 `ctx.agent.memory` 句柄或语义面零命中不加、动态 import 或查询抛错只出一行降级说明。落点在 `agent-tools/doc-graph.mjs` 工具入口（单仓 `context` 支与 `runWorkspaceFanout` 的全空汇总支），**不在门面 `doc-graph.mjs`** —— 门面保持零 memory 依赖；全空扇出的判定按 `action === "context"`（`runWorkspaceFanout` 只在 `sections.length === 0` 时产汇总行，该分支内 `action` 即动作本身），不按汇总行字串前缀——字串匹配脆弱，动作判据与「兜底只限 context」同根。

**路径形未命中不走语义兜底（2026-12-15 · 台账 #260）**：上段判据另加 `¬pathMiss` —— 路径写错时读者要的是同名候选与拼写确认，不是语义相近的无关档；同名候选已在 `path-miss` 回执里（§4 专段）。

### 4.1 grep 的知识推荐、glob 工作图与 ls 融合式目录图

grep 的入口 = `annotateGrepRows({ args, ctx, hitPaths, rows })`：`rows` 是已格式化好的命中行（`{file, text}`，输出顺序），返回加了注记的行与末尾知识段，由 `tools/search.mjs` 拼装。注记无开关（不存在 `knowledge` 这类 on/off 参数）：每次调用都进增强器，模型不选择是否加载图谱。`grep` 完成既有文件系统搜索、过程层过滤和报数后才调用增强器，并直接传真实命中文件路径，避免从格式化输出反解路径。注解只在每档**首条**命中行行尾缀 ` · ←N`、并在其下插一行 `   ↳ 设计（修改前整档 read）: … ｜ 直接导入测试: …`；文档与测试都写仓内相对路径，`path:line: text`、行号、层标签与行序一字不动，不删行、不改写。

增强器按 `path` / `paths` 解析本次涉及的项目根，逗号目标语义与搜索主径一致：grep 仅在单个完整目标不存在时尝试拆分，完整现存路径优先；glob / ls 不拆逗号。有真实命中时只处理命中所属根；目标及其祖先都没有项目标记时，以包含该命中的搜索目标经 `resolveQueryRoot` 判定回退根；若命中没有包含它的搜索目标，则从命中所在目录判根，两种情形都不回退到无关会话 cwd。零命中时按搜索目标判根，父工作区逐直接子仓处理。每根只调用一次 `syncGraph(root,{maxColdFiles:2500})`，在同一个 db 会话里复用 `resolveTargetInDb` 与 `buildCodeContextPack` / `buildDocContextPack` 处理搜索词和至多 3 个**不同**真实命中锚点（同文件多行命中先去重）；完整展开的成本上限仍只作用于前三个锚点，另对全部真实命中文件逐档补查直接 `doc-covers` / `doc-symbol`、同名 requirements/design 配对与直接导入测试，保证第四个及后续命中不丢权威文档和测试。不通过 `queryContextPack` 重复同步。暖库走既有 mtime/size 增量同步；冷库超阈值返回跳过说明，并引导显式 `repo_graph(action="overview")`。所有同步、SQLite 和推荐异常都被隔离成追加说明，单根失败不中断其他根。

grep 正则的转义点保留为字面点。`resolveTargetInDb` 在 2–4 级返回多候选时增强器不自动选、不把候选清单冒充确定相关知识。

完整展开的候选统一为 `{root,path,lines,role,anchor,reason}`，按绝对路径跨结果去重（仅 Windows 归一反斜杠并折叠路径键大小写；POSIX 保留大小写与作为文件名字符的反斜杠），排除原始命中自身与所有扩展名的过程档（包括允许入图服务图谱关系的批内测试）。排序 = 直接需求/设计 → 配对/关联文档 → 测试 → 调用方、兄弟、依赖等高影响关系，同级按路径稳定排序。`anchor` = 展开出这条候选的那个命中档的路径键（按搜索词展开的为 `null`）。全命中直接文档/测试另存按锚点索引的 `directRecs`，同一文档可出现在多个命中文件下，不受完整展开候选的全局跨锚点去重影响。

回注口径：`anchor` 非空且 `rank ≤2` 的完整展开候选与该锚点的 `directRecs` 合并后挂到首行下，按 `rank + path` 局部去重，不重复进末尾段；每组最多列 2 项、其余写 `… +N`，文档和测试始终写仓内相对路径。测试组标签明确为“直接导入测试”，只陈述静态 import 关系，不保证它是目标回归测试。末尾不再列 `rank 3` 与无锚点候选（那是半个 `repo_graph(context)`）：只剩降级事项。文档锚点的 `↳` 组标签是 `相关文档:`（`doc-cites` 邻档），代码锚点才是 `设计（修改前整档 read）:`。降级事项为空时不追加段。

`←N` 与目录级 `←`、`tree` hub 同源：`edges` 里 `kind='imports' AND state='ok'` 的 `DISTINCT src,dst`、两端 `kind='code'`，一次 `fileInbound(db)` 取全表，不按命中档逐次查库（一次 grep 几十上百个命中档，逐档建包就会把一次搜索变成几十次图谱查询）。只有入图的 `code` 档带数（`0` 也写）；文档行不写（它已有层标签，`doc-cites` 是另一种语义），未入图的档不写（「没入图」与「←0」是两件事）。

本模块由 `tools/search.mjs` 动态导入，故其 store / `node:sqlite` 依赖不进入 VSC 静态闭包。它只返回注记后的行与末尾段文本，不登记任何已读状态。

**glob 的图原生工作集（`doc-graph/glob-work-graph.mjs`）**：`tools/glob-dialect.mjs` 保持 shell 通配符语义，不解释正则。方言约定（2026-12-14 · #256）：不含 `/` 的模式按文件名任意深度匹配、前导 `/` 锚定搜索根、含 `/` 的模式锚定全路径——修订前一切模式都是锚定全路径匹配，裸 `*.mjs` 只命中搜索根顶层（隔壁会话报障的「误杀」症状；`tool-grep.md` 曾以 `'*.mjs'` 为示例训练了这个错误直觉）。

`glob` 通过 `compileGlobMatchers(parts,{bareWord:true,ignoreCase})` 启用两个调用侧选项：无通配元字符、路径分隔符且非点开头的 include/exclude 裸词改写成任意深度的文件名包含匹配，`ignoreCase=true` 为全部 include/exclude 正则添加 `i` 标志；不传选项的消费方共两处——`tools/search.mjs` 的 grep `glob` 参数支 ∥ `doc-graph/outline.mjs` 的 `effectiveGlob` 支，它们同走上述方言约定，只是不做裸词改写。

文件系统匹配、过程层过滤、层标识、排序和 1000 条上限先完成；完整命中清单与过程档报数先落输出，达到 1000 条时追加明确上限说明，然后才动态进入工作图。`glob` 没有图谱模式开关，也没有深度参数；知识开关与翻页游标同样不存在（grep 也一样，只剩注记）。零命中与文件系统错误不加载图谱。

工作图只消费真实命中绝对路径，不解析 glob 关键词。按搜索目标与每个命中的最近项目标记落根，每根最多 `syncGraph(root,{maxColdFiles:2500})` 一次；同一根内以 `files.path` 精确定位种子，不经过模糊目标解析。一次读入 `imports` 边并按 `(src,dst)` 聚合符号；命中间边始终优先。外部编排者只收共同调用至少两个命中的源码、直接调用命中间枢纽的源码，或单命中的直接调用方，不引入泛化兄弟列表。这些候选集仍按此口径确定，但明细不再逐条渲染（见下段）。

文档仅取直接 `doc-covers`，用 `headings` 选择引用行之前最近章节并保留真实边行号，同名 requirements/design 可配对；测试仅取直接 imports 命中的测试，过程档全部排除。文档与测试通过集合查询生成，不对每个命中分别查库。

输出压成**清单之上的一到四行**，清单本身完整、原序、不被任何汇总操作动过。为什么在前：模型读完清单就到终点，写在清单之后的区块进不了视野。逐条边、逐条簇内文件、逐条契约明细都不再展开（要明细用 `repo_graph(context)`）；旧实现把逐条明细列在图尾，实测等于白写。分档只决定这几行里给什么：

- ≤12：`N matched · M orchestrators (K shown) · C contracts (J shown)`，下属 `  消费者: name(覆盖命中数) · … N omitted`、`  契约: path §chapter covers N · … N omitted`、有直接导入测试时 `  直接导入测试: path(N) · … N omitted`。
- 13–100：`N matched · G clusters · C contracts`，下属 `  簇: key(N 档, M 内部边) · … N omitted`（每簇的档数与内部边数同在一格）、`  契约:` 与 `  直接导入测试:`；契约保留全部直接归属文档并附同名 requirements/design 配对路径，不做共享过滤。
- >100：`N matched · G clusters · architecture · M orchestrators (K shown) · C contracts (J shown)`，下属 `  消费者:`、`  簇:`、`  契约:`、`  直接导入测试:`；只有契约过滤为覆盖至少两个命中的共享文档，直接导入测试仍按完整集合统计与列样。

头部与每行里的数字一律是**总数**，展示样本另标 `(N shown)`，任何截断报 `… N omitted`；命中里有未入图的写 `indexed of M matched`（把入图种子数写成 matched，读者会以为 glob 只命中这么多）。旧实现在 `architecture` 档只写 `… N orchestrators omitted` 而没有样本与总数，实测 `**/*.sql @ db_a/tables/` 因此看不出总量是 496。聚合时把重复定义算进去：同一张表被两个同名 `.sql` 各定义一次时，一条引用会落两条边，所以头部与簇级计数里两档都计（按档读各自正确，见 §2 SQL 段）。不单列孤立段：`→hits` 只数命中集内部出边，不能据此判定全仓孤立。汇总字符串另受 6000 字符硬预算，按整行省略并报剩余行数；预算只裁汇总，永远不裁清单。

清单行：每个 code 行在路径之后追加 ` · ←N · →hits N` ——`←N` 是该档被多少个源码档 import（与 `ls` 文件行、`tree` 的 hub 入度**同一个数**），`→hits N` 是它导入了多少个**同一次匹配集内**的档。入图的 code 行一律写数（含 `0`——`0` 与「没入图所以没数」是两件事），未入图的档与 doc/test 行不写。判据：`edges` 表 `kind='imports' AND state='ok'` 的 `DISTINCT src,dst` 且两端 `kind='code'`；实测 `db_a/tables/dom_a/` 九个档的 `←` 与 `ls` 逐个同数（106 / 39 / 90 / 43 / 492 / 323 / 10 / 46 / 1）。清单行携带信号不构成「删减或重排」：行数、次序与路径文本不变。多根逐根产出，每根一段汇总加一段清单，单根失败不阻断其他根；无索引关系只报告未索引，不推断不存在调用方或测试。

簇计算归 `clusters.mjs` 的纯函数边界：输入去重后的 `seeds / connectors / internal` 与 architecture 档，输出排序后的簇及各簇内部边计数；不读文件系统或数据库。`glob-work-graph.mjs` 仍负责排版、展示上限、截断和降级，计数与归属口径不变。

**ls 的融合式目录工作图（`doc-graph/ls-work-graph.mjs`）**：目录枚举、`filter`、过程层过滤、层标识、目录优先排序和 500 条上限先完成；`ls` 不提供图谱模式开关、知识开关或翻页游标。零条目与目录报错在动态导入前返回，不加载图谱或 `node:sqlite`。

它另有两个**目录层**参数：`recursive`（1–3 层，只展开目录——递归列文件在真实仓里必撞 500 条上限，列文件是 `glob` 的路；点目录与 `SKIP_DIRS` 只列行不下钻）与 `byDirectory`（去掉文件行，每个目录行带自己的递归 kind 计数）。两者只改条目清单的层级与粒度，不改 500 条上限、图谱形态与融合结构。

与 `glob` 的两段式不同，`ls` 把图**融合进清单本身**：整个输出只有一个段，没有独立的 `[Work graph]`。融合分两层：

- **条目行注记**：每个文件行在原有列（`d`/`-`、名字、层标识、尺寸、时间）之后追加 ` · → <直接依赖> · ← <直接调用方> · direct tests: <直接导入的测试>`；同目录邻居只显 basename，跨目录保留仓内相对路径；每段最多 3 项，溢出精确报 `+N`，单行注记超过 160 字符时逐段降列而不是截断成裸省略号。目录行追加 ` · ←N · ⟳M · hubs: <枢纽>(<入度>), …`：`←N` 是跨目录入边（与 `tree` 的 `←N` 同一个数）、`⟳M` 是该目录**内部边数**（原 `M internal import edges`）、`hubs:` 只给入度最高的 Top2 并带入度；两个方向分开报，因为内部边多不等于被外部重用。`byDirectory` 负责去掉档行，而这份注记在**默认清单（不带 `byDirectory`）与 `byDirectory` 清单里都**前置该目录的**递归** kind 计数与本级档数（` · 1640 code, 75 test (2 at this level) · ←11 · ⟳291 · hubs: …`）——「模式」在本项目指工作模式（tiny ∥ normal ∥ engineering），这里说的是同一工具的两份清单形态；子目录的规模不该只在 `byDirectory` 下看得见；目录行的尺寸格写 `-`（目录没有字节大小，`0` 会与「空目录」撞车），一档都没入图的目录报 `no indexed files`（不写 `0 indexed`——那会被读成「索引还没跑完」），其子树里只有被默认排除的过程档时续一句 `<N> process docs excluded`（默认清单与 `byDirectory` 清单都续；冷仓跳过建图时同样续，只另标 `graph not built`——若该子树还有可入图档，则先报 `<N> files` 再说排除数，不拿 `no indexed files` 抹掉图外的事实（工作区子仓行例外：冷仓只回一行提示，不为逐子仓回磁盘递归）；`docs/batches/` 有 40 个过程档：若不续这句，「空目录」与「全被排除」在输出上长得一模一样；数与 `tree count` 的「另有 N 个过程档被排除」同源同数）。`hubs:` 默认只给 basename，同一目录里出现同名档时改用相对该目录的路径（实测 `manifest/` 下两个 `batch_job.sql` 入度相等，全用 basename 会写成两条一模一样的条目）。多项目父工作区里子仓行追加 ` · <kind 计数>`。没有索引关系的行一字不改。
- **`Relations:` 关系区**：紧随完整条目清单（以及过程档报数、500 上限提示之后），只装**跨条目**才成立的关系：`Subdirectories`（最多 12 项，附类型计数、内部边与核心枢纽；`byDirectory` 时这一段省掉——它与上面那些目录行逐字重复；其余跨条目关系照给，因为目录行给不出「谁在外面用我」与「哪份设计档管我」，整段砍掉会让摘要模式只能回答「这棵树多大」；`tree count` 只出目录行、不带关系区）、按边数降序的 `Connections`（file↔file / file↔dir / dir↔dir，最多 24 条）、目录外 `External orchestrators`（最多 4 项）、排除自身集合后的 `Contracts` / `Direct-import tests`，文档主导目录附 `Covers`，所有截断均报 omitted 数。全部条目都无跨条目关系时不出 `Relations:`，不凭空造一段。

`tree` 的摘要模式（`count: true`）也带图列，但它是**磁盘视角**（连一档都没入图的目录照样列规模），所以那四列由 `doc-graph/dir-signals.mjs` 单独聚合：入边 `DISTINCT src,dst`、三色 DFS 找环、入口 = 无仓内上游导入的源码档——与 `overview` 同一套判据，同一个目录两边报同一个数。它不新增查询面、不新增索引，也不参与磁盘计数。图不可用（缺 `PROJECT-MANIFEST.json` / 父工作区 / 超 2500 档冷仓阈值 / 建图失败）时四列标 `n/a` 并在输出顶部说明原因，绝不以 `0` 代替。

行注记与关系区都只消费**本次列出的条目**（`recursive` 展开的子层目录也算条目；缩进行的路径由调用方按输出顺序交出，不靠缩进后的名字反推——不同层会出现同名目录）。

目标目录经 `resolveQueryRoot` 判根：单仓内每根最多 `syncGraph(root,{maxColdFiles:2500})` 一次；无已入图子目录时行注记承载命中间边与外部编排者，纯文档目录改为在 `Relations:` 输出 `Covers:` 源码模块汇总。目标目录为多项目父工作区时，仅处理本次列出的命中子仓，逐子仓独立同步与概览，绝不跨仓混图，单子仓失败或冷仓跳过不影响其余子仓与条目清单。关系区受 6000 字符整行硬预算保护并准确报省略行数（行注记不进这个预算，它们是行的一部分）；所有折叠与降级只作用于注记与关系区，原始条目列永不改变。

**read 的图谱头（`doc-graph/read-work-graph.mjs`，2026-12-03 补，需求 F8 与验收 11）**

`read` 的输出本体是「这份档的内容」（`L<n>\t正文` 是逐字格式），所以图谱不做行内注记，只在**层标识之后、正文之前**附一段独立的图谱头 —— 与层标识同一条规矩：元信息单起一行、绝不掺进正文行；代码档没有层可标时层标识那行不出，同理该档没有未读关联面时图谱头整段不出（不刷一段空标题充数）。

头的内容 = 该档的未读关联面（完整仓内相对路径 + 行数），与 §5 的 `[图谱被动上下文]` 同源同形：同一份 `getMissingReadingPack` 产出、同一个行渲染器（住在 `doc-graph/format.mjs`，两侧共用一个渲染器 — 免得同一件事有两个实现）。源码档给所属需求/设计档与 1 跳上游、同级兄弟；文档档给配套需求/设计档与该档点名的实现源码。已在会话已读集（`agent._graphFullReadFiles`）里的档不出现在头里。

三条边界：

- **进历史是事实，不是缺陷**：该段随本次返回值进永久历史，所以措辞必须写成关于**那一刻**的事实（「读到这一档时，图谱显示…尚未整档读过」），而不是关于当下的状态 — 后者在后续轮次里会过期误导。`grep` 的注记同样进历史、同样以「尚未整档 read」立论，设计已接受这个形态。
- **无开关、无条件生效**，与 `ls`/`tree`/`glob`/`grep` 一致；不写 `_graphReadingPack`、不把图谱头标记为已经整档阅读（需求 §1「被动注记仍不等于已读全文」）。
- **不阻塞读档，但降级可见**：图谱头是附加信息，`read` 的正文、层标识、双端截断与「文件过大」「路径不存在」的既有错误一字不变；而「图谱没用成」（超阈值冷仓、根不存在、查询出错）与「图确实没有关联面」必须能分清 —— 前者出一条与 `glob`/`ls`/`grep` 同规的 `[graph] …` 降级行（需求 F8「给出可见降级说明」），后者静默。两者混作一谈会让读的人把「没有注记」读成「没有关联」。为此 `getMissingReadingPack` 多一个 `diagnostics` 出流口：它原先把两种情形都收敛成 `null`，只在图不可用时填该对象（同一次同步两个答案，不让调用方为了问原因再同步一次）。
- **自身豁免与层判据**（2026-12-03 补）：整档读（未传 `offset`/`limit`）把**正在读的这一档**从清单里排除 —— 正在整档读它、再把它列成「尚未整档 read」是误导；窗口读**不**豁免（你确实只读了片段）。文档档另过**层标识判据**（Q4 裁定「只认文档根声明内的档」）：`README.md` / `AGENTS.md` 一类落 `unlayered` 就不给头 —— 与注入侧、规划步 Turn>0 路径同一判据、同一个单源（`docLayerName`）；判据落点因闭包契约分居三处（两处 `filterSeedsByLayer` + 这里），判据本身只有一个。

与 §5 注入面的分工：图谱头管「读的那一刻就地看到」，注入面管「一批读/搜之后、下一次模型执行前确定性补刀」；两者不互相替代 — 注入面被 `passiveGraphGuard`（`depth === 0`、非上行轮、非 planMode）挡住的场合（子代理、planMode）只有图谱头这一条路。

### 4.2 `doc_search` / `code_search` 回执的图谱归属段（2026-12-12，需求 F10）

两个检索工具的命中文本**一字不动**，回执末尾追加一段 `[Knowledge · repo_graph]` 归属段：源码命中逐档一行 `↳ <rel path> ｜ 需求/设计: … ｜ 直接导入测试: …`，文档命中给同主题配对、相关文档（`doc-cites` 入边）与**覆盖源码**（2026-12-12 批 #228 补第三支：`doc-covers` ∥ `doc-symbol` **出边**的 `dst`，rank 3、组标签「覆盖源码」、测试档不收 —— 与 `addPackCandidates` 对 `coveredCode` 的同款取舍），与 `grep` 就地注记同一套判据。第三支补的是两条通道之间的接缝：文档→源码的关系图里本来就有（`repo_graph(context)` 的文档包给它），但 `doc_search` 命中的是 chunk 文本、回执原本不说「这段正文背后是哪几个源码档」，想知道落点得再调一次 `repo_graph` 把整份档拉进必读包。`renderRecLine` 因此多一组 rank 3，而另两个调用方零影响：`grep` 面从不传 rank 3（`recsByAnchor` 滤 `rank > 2`）、`codeHitRecs` 只产 0/2（`doc-covers`/`doc-symbol` 边归属 ∥ `pairedDocPath` 配对 ∥ `imports` 边测试 ∥ 过程档排除），实现住 `doc-graph/search-augment.mjs` 新导出 `annotateSearchHits`，与本档 directRecs 建表同口径（同边查询 ∥ 同 `pairedDocPath` 配对 ∥ 同过程档排除）。根判定按命中行 `origin` 分组（取回面两侧均已携 origin——`fetchChunk` 的 SELECT 含 origin 列，评审 #3；缺值仍回落 `memory.codeOrigin`，兜旧空值），逐 origin 经 `resolveProjectRootForFile` 落根。零命中不出段；图不可用或异常只出一行降级说明（原回执照常返回）。无 on/off 开关、不写 `_graphReadingPack` —— 与 grep/glob/ls 的注记同一条纪律。注入面（`agent/setup.mjs` 的 `injectRelevantDocs`）读的是 `docSearch` 返回的**对象字段**、与工具回执文本是两条通道，本段不触它。落点 = `memory/docs.mjs` ∥ `memory/code-search.mjs` 两个工具工厂的 `execute`（经 `memory/core.mjs` 的 `appendSearchAttribution` 动态 import `search-augment.mjs`）—— CLI 经 `tools/index.mjs` 的 `assembleBuiltinTools`、VSC 经 `src/tools/code.mjs` 的 `runCoreSearch` 透传，同一工厂两面同得；Server 侧 grep 零命中、无第二面。归属段不进被动注入通道（`turn-loop` 的种子采集照旧收 `doc_search` 命中，与段文本无关）。

## 5. 全链路主动护栏联动（含多项目父工作区自动落子仓）

针对工作区锚为多项目父目录（如 `D:\teamcode` 下挂多个子仓）的场景，`doc-graph.mjs` 提供 `resolveProjectRootForFile`（按目标文件路径向上找最近 `.git` 或 `PROJECT-MANIFEST.json`）与 `discoverSubProjects`（探测直接子仓），让以下两条护栏与显式工具调用在多仓工作区中同样精确落到子仓建图与检索：

1. **Planning next moves（`agent/planning-step.mjs`）**：
   - Turn 0（`trigger === "start"`）：调 `getTurnZeroGraphPack(cwd, input, fullReadFiles)` 从用户输入提取路径/符号候选预热图谱（多仓父工作区自动匹配输入点名的子仓或前 3 个子仓）；
   - **搜索或读档后的确定性未读包**：`turn-loop` 在主会话、非 planMode、非上行轮记录 `grep` / `glob` / `ls` / `tree` / `code_search` / `doc_search` 结果后，把完整结果文本中的真实源码路径统一收进 `touchedCodeFiles`、`doc_search` 命中的文档路径收进 `touchedDocFiles`（每轮最多 40 档，不再只看前 40 行或最多两个路径；其中 `tree` 单次调用至多贡献 `MAX_PACK_TARGETS` 档——它列的是广度纵览，不是「这些档都碰过」，而该值同时是消费端一次取包会查询的种子宽度（单源 `doc-graph/pack-quotas.mjs`），超出部分连 `queryContextPack` 都不会被调用，只会白占预算；`tree` 两形态都产种子：非摘要模式取档行，`count` 模式取各目录行 `hub` 点名的枢纽档——`hub` 因此渲染为**相对该行目录的路径**，可机械拼回种子），随后、下一次模型执行前直接调用 `injectPassiveGraphReadingPack` → `getMissingReadingPack`，经 B 段注入完整相对路径与行数。它不依赖规划步是否到触发节拍，也不调用规划模型或形成硬写门；相同原始清单按签名去重，复用每路径最多两次和防滚雪球规则，图失败静默保留原工具结果。受 `agent.injectGraphHints` 开关管（缺省 true，判据 `!== false`——关 = 本路被动未读包与 dispatch-run 改码软提示都不注入；2026-12-15 台账 #262），显式 `repo_graph` 查询不在其管辖。显式 `repo_graph(context)` 登记的必读清单（`pinned`）只取 `PACK_PINNED_DOCS` 格——`PACK_DOCS` 恰好等于「每目标 1 + 标准层 1 + pinned 预留」，余量为零，让溢出继续抢格会顶掉本轮目标的所属设计档（实测 pinned=6 时目标文档整列归零）。溢出**不被静默丢弃**：数出被截份数并由 `graphMissingRows` 在输出里报出。**调度面（2026-12-07 批 #171）**：种子分**代码池**与**文档池**（非文档根的 `.md` 不再占代码种子位）、按「点名目标 > 文档档一格 > 最近触碰 LIFO」排序、每路径两次上限的提醒账跨 run 共享（挂 `agent`）、兄弟段压制按改动面（> 1 档）判；图不可用（冷仓 / 查询异常）时一次性提示原因与出口，查询异常不再吞掉待发位；注入回执（注入条数 ∥ 注入后被整档读的条数 ∥ 重复注入次数）落在 `state.graphRemindStats` —— **这三个数当前只落 state、暂无消费者**（`ensureRemindStats` 的 `injected` ∥ `readAfter` ∥ `repeat`），接入 traces 后才谈得上用它调种子序与节流。**挂起裁定（2026-12-12 · 批 #226）**：traces 接入暂不做 —— 数据面当前撑不起统计调参（`traces.enabled` 默认关且系 2026-09-05 隐私裁定、保留期 24h、单人场景样本量不足），且两个旋钮疑点是有意的取舍而非待标定数值，读数答不了取舍。续起触发条件：① traces 经用户裁定开启（隐私裁定变更）或出现多用户/团队场景；② 已出现可观察的「提醒过吵」或「漏读致缺陷」实例（≥ 5 例）。触发后先做 B2 节流阈值（改动面小、可回滚），后做 B1 种子序 —— 若改为按入度排序种子，连带实测「每种子额外查一次图」的开销，那是独立的一笔账。被动注入同时写入 `agent._graphNotedPaths` 与改码提示共账。**已知边界**：每路径两次是硬放弃点（无升级手段）；Turn 0 预热只认准确命中（`exact` / `suffix` / `symbol`）；种子不按入度排序（那要为每个种子额外查一次图，与本通道「零额外查询」的定位冲突）；`doc_search` 种子按 `cwd` 解析后须真实存在——多项目父工作区下它报的是子仓相对路径，缺子仓前缀时按 `cwd` 拼不到盘上的档，那些条目丢弃（宁可少一条种子，也不把错路径塞进池子白占额度），以子目录为锚的会话同理。
   - **`read` 进入就地通道（2026-12-03 补，需求 F5② 与验收 11）**：`read` 成功（非报错）后与上述搜索工具走**同一个**种子采集与 `graphPassivePending`，于是「读档之后、下一次模型执行前」就带出该档的未读关联面 —— 不必等规划步的触发节拍。两类档的产出不同：源码档补所属需求/设计档与 1 跳上游与同级兄弟；文档档补配套需求/设计档与该档点名的实现源码。整档读与窗口读**一律触发**（窗口读正是需求 §1 所指的「碎片读码」）；该档是否计入已读仍只由整档判据管，两件事不混。**注记两处都有**：`read` 的返回值里在层标识之后附一段图谱头（形态见 §4.1「read 的图谱头」），本注入面再在下一轮执行前补一刀 —— 前者管「读的那一刻就地看到」，后者管「一批读/搜之后确定性补刀」，两者同源同形、互不替代。原来只做注入面的理由是「返回值进永久历史会过期误导」，但 `grep` 的注记同样进历史、同样以「尚未整档 read」立论，设计已接受；且注入面被子代理与 planMode 挡在外面（`passiveGraphGuard = depth === 0 && !upstreamTurn && !agent.planMode`），只做注入面等于那些场合一点都盖不到。种子位与整体上限不与上述搜索工具区别对待。
   - Turn > 0：按主目标锚点优先（`primaryTargetFiles`：已编辑或 `repo_graph` 显式查过的源码，再拼 `touchedCodeFiles`，取前 `MAX_PACK_TARGETS` 档而非末尾），调 `getMissingReadingPack` 按各文件所属子仓根分组核对未整档 `read` 的直接归属需求/设计档、**项目标准层 `docRoot.standards` 之下的档**、目标源码、直接上游与同级模块，并统一折回工作区相对路径；标准层在 `missingDocs` 里占一格保底名额（它排在需求/设计档之后，只按顺序截断会被整层挤掉 —— 而它恰是最容易整个被漏掉、又必须读的一层）；多目标取包按角色**轮转**合并（第 r 轮每个目标各出它第 r 个该角色条目），于是每个目标保底一格；`pinnedPack`（显式 `repo_graph(context)` 登记的必读清单）在**文档格**上单列 `PACK_PINNED_DOCS` 格（当前 2）、不与目标抢；目标/调用方/兄弟三类则是**pinned 优先、目标补足**（它排在轮转首位，所以这三类的「每个目标各留一条」只在 pinned 为空时字面成立）；文档格 = 每目标保底 1 + 标准层 1 + `PACK_PINNED_DOCS` 富余（即 `PACK_DOCS = PACK_DOCS_MIN + PACK_PINNED_DOCS`），这条等式在 `pack-quotas.mjs` 写死；总量上限 = `PACK_DOCS` + `PACK_TARGETS_OUT` + `PACK_CALLERS` + `PACK_SIBLINGS` = 19 行（旧实现 10 行） —— 旧实现把各目标串成一条队列再从头截，第一个目标单独就能填满全部格位（**旧实现实测**：N=1 得 10 行里的 8 行、N≥4 新增恒为 0）；
   - **防滚雪球 BFS 与收敛边界**：护栏曾建议顺带补读的上游/同级路径记入 `guardSuggestedPaths`，模型补读后只入 `fullReadFiles` 消警、绝不反向塞进 `touchedCodeFiles` 触发多跳扩散；同一未读路径最多点名提醒 2 次（`MAX_GRAPH_REMIND_PER_PATH = 2`）；已改码（`mutatedCodeFiles`）或进入 `advisor` 评审消化阶段后停止催读同级兄弟模块；跨轮/异步消化轮同步从会话级 `agent._graphFullReadFiles` 继承已读文档与源码状态，避免返工修补时误报「未核原有文档即改源码」；
   - 规划注回执行轮（`pushInject`）时，若规划摘要未包含未读关键路径，自动直透一行 `[图谱未读必读清单：…]`，防止总结转述丢失精度。
2. **工具边界一次性软提示（`agent/dispatch-run.mjs`）**：
   - 只有未传 `offset` / `limit` 的默认整档 `read` 成功，或该文件此前已登记完整阅读，才写入 `state.fullReadFiles` 与会话级 `agent._graphFullReadFiles`；源码和文档的显式窗口读取都只算局部阅读，不解除未读清单提醒；
   - `FILE_MUTATORS` 改写源码成功时调 `getEditGraphNote`，自动落到被改源码所属子仓根，对尚未整档 `read` 的直接关联需求/设计档与 1 跳上游附 2–4 行 `[repo_graph 提醒]` 并按 `agent._graphNotedPaths` 会话内去重，零额外模型轮次覆盖主代理、所有子代理（`eng-coder`/`coder`）、`tiny` 与短任务。

## 6. 实现归属与静态闭包边界

- `thincoder-core/doc-graph/code-parsers.mjs`：多语言静态解析纯函数（零 fs/sqlite）—— **只含源码语言支**（十种语言 ∥ `CODE_EXT_LANG` ∥ `CODE_EXTENSIONS` ∥ `DOC_EXTENSIONS` ∥ 语言分派 `parseCodeFile`）。Markdown 文档面不在这里（见 `md-parsers.mjs`）；注释里的文档指路抽取也不在这里（见 `comment-parsers.mjs`，2026-12-13 批 #238 搬出：八支语言各写一遍会漂，且同居越设计时线）—— 各语言支只留 `docCites: extractDocCites("<lang>", text)` 一行调用。
- `thincoder-core/doc-graph/comment-parsers.mjs`（2026-12-13 批 #238 新建）：源码注释里的文档指路抽取纯函数（零 fs/sqlite）—— 每语言的注释语法表（行注释 ∥ 块注释 ∥ 可选的字符串剥除）+ `extractDocCites`。路径面硬编码 `docs/` 前缀（答「归哪份设计档」，不答「提到了哪些档」）；`py` ∥ `sql` 先剥字符串再扫行注释面（需求验收 1），其余八支直扫（剥串会把注释里的撇号当串开头、吞掉真指路，漏比误坏）；锚点经 `anchor-tokens.mjs` 与文档侧同一判据。调用方 = `code-parsers.mjs` 的十支 `parse*`。
- `thincoder-core/doc-graph/anchor-tokens.mjs`（2026-12-13 批 #238 新建）：锚点形抽取单源（`extractAnchor` ∥ 两条 `ANCHOR_*` 正则，自 `md-parsers.mjs` 搬出）—— 文档侧与代码注释侧两个消费面共用一份判据，复制必漂（批 #237 的 `#slug` 教训：同一判据写两处、改一处漏一处）。判据面 `anchorValid` 仍住 `md-parsers.mjs`（它是校验不是抽取）。
- `thincoder-core/doc-graph/md-parsers.mjs`（2026-12-13 批 #236 自 `code-parsers.mjs` 拆出）：Markdown 文档面的静态抽取纯函数（零 fs/sqlite）—— `parseMarkdownDoc`（`pathRefs` ∥ `symbolCandidates` ∥ `headings`）、链接判定 `isLinkToken`、`anchorValid`（节级断链的判据面）与 `doc-path` detail 的 `encodeDocPathDetail` ∥ `decodeDocPathDetail`。锚点**抽取**不在本档（批 #238 搬去 `anchor-tokens.mjs`，两个消费面共用），本档只留判据面。拆的理由：那一档的头注自限「多语言静态解析器」，而 Markdown 面既不参与 `parseCodeFile` 分派、也不与任何语言支共用判据；同居只让那一档越过代码结构档位线（`docs/core/standards/CODE-TIER.md` §2.1）。`CODE_EXTENSIONS` ∥ `DOC_EXTENSIONS` 仍住 `code-parsers.mjs`（语言支持面的唯一真源），本档**反向依赖**它，不复写那份表。
- `thincoder-core/doc-graph/process-docs.mjs`：过程档判据单源 —— `isProcessDocInRepo(rel, decl, root)` 与 `processDocPredicate(root)`；消费面 = `doc-graph.mjs` 的五个查询入口（各自动态取谓词）与 `walk.mjs` 的 `walkRepoFiles`（档过滤）—— `store.mjs` 不再直接吃它（扫档已搬到 `walk.mjs`）；`code-parsers` 里那份正则版 `isProcessDocPath` 已删除，免得同一件事有两个实现。判据 = `declaration.isExcludedRelPath` ∪ 任意深度 `batches/` 段 ∪ 任意深度 `changelog.md`；后两族留在声明面之外，因为 `docRoot.batches` 只声明一个根，而旧正则覆盖任意深度。同档另出 `excludedDirPredicate(root)`：目录剪枝只认 `index.excludePaths` 前缀，**不**用文件级判据 —— 过程档目录里可以有要入图的活测试（文件级判据对它留了 `!isTestFilePath` 的口子），整棵剪会把它静默丢出图。
- `thincoder-core/doc-graph/rebuild-cmd.mjs`：`thincoder graph rebuild [--root <dir>]` 命令面（只从已落库的 raw 面重算边表，判根与库存在性都先判后做）。
- `thincoder-core/doc-graph/outline.mjs`：批量文档章节树、按标题抽节与源码顶层签名目录（纯本地、零 sqlite）。
- `thincoder-core/doc-graph.mjs`：查询入口门面 —— 六动作、`getMissingReadingPack` / `getTurnZeroGraphPack` / `getEditGraphNote` 三个护栏接口、`extractGraphQueryCandidates`；实现按职责分居六个子档（见下），主档不再装自家实现。
- `thincoder-core/doc-graph/search-augment.mjs`：grep 命中行上的图谱注解与 `doc_search` ∥ `code_search` 回执尾的归属段（F10 · `annotateSearchHits`），负责每项目根一次同步与开库、搜索词和真实命中锚点解析、候选去重排序、按锚点回注与降级；由 `tools/search.mjs`（grep 就地注解）与 `memory/core.mjs` 的 `appendSearchAttribution`（动态 · §4.2）消费，契约见 §4.1 ∥ §4.2。
- `thincoder-core/doc-graph/glob-work-graph.mjs`：glob 真实命中集的工作图投影编排，负责精确种子、符号级连通边、外部编排者、直接文档章节与测试、按规模选择聚类排版、6000 字图预算及降级；只由 `tools/search.mjs` 动态导入，契约见 §4.1。
- `thincoder-core/doc-graph/clusters.mjs`：glob 簇划分与内部边计数的纯计算模块，不读盘、不查库；由 `glob-work-graph.mjs` 静态导入，不进入 `node:sqlite` 闭包。
- `thincoder-core/doc-graph/ls-work-graph.mjs`：ls 真实目录条目（本次列出的文件与目录，含 `recursive` 展开的子层）的融合式投影 —— 逐条目行尾注记（imports / 调用方 / 测试 / 子目录枢纽）与紧随清单的 `Relations:` 跨条目关系区，负责单仓目录连接、目录外编排者、文档覆盖与多项目父工作区隔离、6000 字关系区预算及降级；只由 `tools/search.mjs` 动态导入，契约见 §4.1。
- `thincoder-core/doc-graph/pack-quotas.mjs`：未读包的配额与目标宽度**单源**（`MAX_PACK_TARGETS` / `PACK_DOCS_MIN` / `PACK_PINNED_DOCS` / `PACK_DOCS` / `PACK_TARGETS_OUT` / `PACK_CALLERS` / `PACK_SIBLINGS`），零 `node:` 依赖。消费端用它决定查几个种子与每类留几格，生产端 `agent/planning-graph-guardrail.mjs` 用 `MAX_PACK_TARGETS` 给 `tree` 的种子上限封顶 —— 两处分居就会漂（旧值 12 里那 8 档就是这样白占预算的）。
- `thincoder-core/doc-graph/roots.mjs`：查哪棵树 —— `resolveProjectRootForFile` / `discoverSubProjects` / `resolveQueryRoot` 与判据单源 `hasProjectMarker`（只认 `PROJECT-MANIFEST.json`；`.git` 已于批 #245 摘除）。单独一档的理由：`advisor/run.mjs` 与 `gc-cmd.mjs` 等消费方经门面 `doc-graph.mjs` 取这三个判定，而门面的静态闭包因此包含六个子档；六个子档全部不碰 `node:sqlite`，闭包才不会把库面拖进端壳（W8 契约②）。`store.mjs` 也静态引它取闸判据 —— 两者都是零 sqlite 的纯 fs 判定，不新增闭包边。
- `thincoder-core/doc-graph/target-resolve.mjs`：六级目标解析（精确路径 / 路径后缀 / 导出符号 / 路径与符号子串 / 文档候选词 / 章节标题与多词 token）与候选确定性排序（过程档垫底）、`isNonAuthDocPath`。排序里的层级优先级（`docPriorityRank`）转发 `doc-types.mjs` 的 `docTypeRank`：有层表按声明层判，缺省回落目录名启发式；层表经 `resolveTargetInDb(db, query, isProc, { layerTable })` 可选传入。第 5 级之所以存在：配置键与字段路径既不是导出符号也不是章节标题，前四级对它们必然落空。**第 5 级的多词口径**：`raw_refs.raw` 存单个 token，整串永不命中，故**收全部 token 按档聚合**（一次扫表、内存里逐 token 匹配，不按 token 数线性查库；单 token 或切词后不足 2 个时仍传原始 query，因为 `splitQueryTokens` 会丢弃长度 < 2 的 token）；第 6 级虽切词但检索面是标题/路径/符号，**不查 `raw_refs`** —— 第 5 级是这一面唯一的入口。**第 5 级的主命中不走 `sortCandidates`**，而按证据密度三级排（命中 token 种类数 → 该档在 `doc-sym` 面的变体 token 行数 → `sortCandidates` 兜底）：层级排序答的是「哪一层该先读」，本面答的是「哪份档在谈这个词」，两题不同源；其余四级与第 6 级仍以 `sortCandidates` 为单源。第二级读的是**变体 token 行数**而非同一 token 的出现次数 —— `parseMarkdownDoc` 的 `seenSym` 让同档同一 token 只落一行，写「出现次数」会许下一个取不到的量。**打分面两面、候选集一面**：种类数按 `doc-sym` ∥ `headings` 两面并集算（中文概念词只在 `headings` 面，不并则两面词各零贡献），候选集只取 `doc-sym` 命中档（保证回执里的行号真指向反引号候选词位置）；第 6 级已单独扫 `headings`，两面不是同一把尺的两份副本。**4 与 5 级之间的路径形未命中闸**（2026-12-15 · #260）：含 `/` 且末段带已知扩展名的 query 在前四级全落空后不进模糊面，回 `kind = 'path-miss'` + 同名候选（盘上/图上分流住调用方，§4 专段）。2–4 级多候选时返回 `kind = 'ambiguous'` + 排序候选清单（改进点 1，契约见 §4 专段）。
- `thincoder-core/doc-graph/context-pack.mjs`：必读包拼装（源码向 + 文档向）、`expandPairedAuthoritativeDocs`、模块同源亲和、`standardsDocsOf`（按 `docRoot.standards` 声明根前缀从已入图档里挑标准层 — 纯函数，不读 manifest/盘/库）；不 import 任何带 `node:sqlite` 的档。标准层根与**层上下文**（`{ layerTable, layers }`）的解析都在调用方（`doc-graph.mjs` 的 `standardsDocsForAsync` / `resolveLayerContext` 动态引 `declaration.mjs`；`search-augment.mjs` 已在该闭包内故静态引），需求↔设计配对按层上下文走 `doc-types.mjs` 的 `pairedDocPath`、缺省回落 `/design/` ↔ `/requirements/` 字面替换。
- `thincoder-core/doc-graph/format.mjs`：`fmtItem` / `truncNote` / `pageNote`（翻页版报数，尾行带续读 offset）/ `edgeLabel` 与候选提示行 / `notProjectText`（**项目闸的拒因文本单源，只服务显式调用**：六动作各带动作名共用一份措辞 —— 分头写就会漂出六种说法，而读者要靠它决定「是加声明、还是把 target 指到别处」；被动通道对同一情形**静默**，不引本函数，理由见 §1）/ `graphMissingRows`（未读包的行渲染器，§5 注入面、规划步的「图谱必读核对」与 `read` 图谱头**共用这一个实现** —— 有几个实现就会漂几次）—— 「列表截断必须显式报数」这条口径的唯一位置。
- `thincoder-core/doc-graph/output-annotations.mjs`：文档根/域归属、分域汇总、同域判断与唯一迁移候选 —— 转发到 `doc-types.mjs`（保留原导出符号，既有调用面零改动）；不读盘、不碰 sqlite，真实文件集合由各查询入口提供。
- `thincoder-core/doc-graph/doc-types.mjs`：文档层对**选档面**的投影 —— 文档根/域（`docLocation`）、分域汇总（`buildDocDistribution`）、同域判断（`sameDocDomain`）、唯一迁移候选（`uniqueMigrationCandidate`）、层级优先级（`docTypeRank`，供 `target-resolve.mjs` 的 `docPriorityRank` 转发）与需求↔设计配对（`pairedDocPath` / `isPairedLayerDoc`）。纯路径/集合计算，**不 import `declaration.mjs`**（它的静态闭包经 `memory/*` 达 `node:sqlite`）：层表由已持有声明的调用方解析后**注入**（`layerTable` = `layerTableOf(docLayers(decl))` 的前缀→层查表，与 `context-pack.mjs` 的 `standardsDocsOf` 同一条 W8 契约②）。两路：有层表按声明根判；无层表逐字回落原有目录名启发式。`docTypeRank` 的 `LAYER_RANK` 给 `modules` 与 `design` 同秩（0）—— 模块档住在 `design` 根之内、是设计面的模块细分，且回落路 `/\/design\//` 命中 `docs/core/design/modules/x.md` 时秩也是 0，两路对齐；它只出**排序名次**，不碰**权威层保底名额**（那面无条件只认 `LAYER_AUTHORITY[layer] === true`，`modules` 为 `false` 不入选，机制与理由见 `docs/core/design/AGENT-LOOP.md` §11 `D-AL31`）——语义归 `docs/core/design/DOC-SYSTEM.md` §3.1。
- `thincoder-core/doc-graph/schema.mjs`：库结构（六表 + 迁移顺序：先补 `symbol` 列再建索引）、版本失配清表、图库路径与 `openGraphDb`；测试隔离开关与生产路径共用同一份 `graphDir` 状态。
- `thincoder-core/doc-graph/walk.mjs`：哪些档入图 —— `walkRepoFiles`（目录剪枝 `excludedDirPredicate` + 档过滤 `processDocPredicate`，两把谓词分家的理由在该档注释里）与 `countLines`。
- `thincoder-core/doc-graph/resolvers.mjs`：一条 raw 引用落到仓内真实路径 —— 六语言解析（JS/TS 含 monorepo 与 tsconfig paths、Python ∥ Go ∥ Rust ∥ C/C++ 本地头文件 include 各一支 resolve 函数；C# 与 Java **没有**自己的 resolve 函数 —— C# 以 `buildFileLookup` 建的 `byNamespace` 表存在、Java 以 `edges.mjs` 里按 `package` 声明建的包索引存在，两者都由 `edges.mjs` 取用）、`buildFileLookup`、`resolveDocPath`、`resolveCCppInclude`；全是纯函数，不碰库、不落边。SQL 不在本档 —— 它的两段式与裸名两套口径全住在 `edges.mjs`。**Java 的包索引也不在本档**：Maven / Gradle 的物理目录（`src/main/java/com/foo/`）与包路径（`com.foo`）不同构，拿包路径直接查 `lookup.exact` 必然落空，所以候选面只能由**已入图 Java 档自己声明的 `package`**（`files.namespace`）反推 —— 那是一张需要全体 `files` 行才能建的索引，与 SQL 的 `sqlExec` / `sqlTable` 、C# 的 `csRefMap` 同一形态，故三者同居 `edges.mjs`。
- `thincoder-core/doc-graph/edges.mjs`：`rebuildEdgesInTx` —— 从 `files` / `exports` / `raw_refs` 重算 `edges`（符号级 imports、`code-cites`、`doc-covers` / `doc-cites` / `doc-symbol`、C# 命名空间互引、SQL 两段式与裸名两套口径、C/C++ 本地头 include 与 Java 包路径（含 `.*` 通配）解析）；事务由调用方持有。
- `thincoder-core/doc-graph/store.mjs`：同步门面对外只剩「什么时候重算」—— `syncGraph`（**含项目闸**：不在任何 `PROJECT-MANIFEST.json` 项目里 ⇒ `{ db: null, notProject: true }`，不开库不落盘）、`rebuildEdgesOnly`、解析器内容签名（`hashSourceFiles`）、图库保守清理的触发时机；并把 `schema.mjs` 的六个符号（`openGraphDb` / `graphDbPath` / `graphKey` / `graphDirPath` / `_setGraphDirForTest` / `_resetGraphDirForTest`）原样再导出，既有消费者一行不改。`GRAPH_SCHEMA_VERSION` 不转口：要它能直接引 `schema.mjs`。
- `thincoder-core/doc-graph/gc.mjs` 与 `doc-graph/gc-cmd.mjs`：图库缓存的保守清理（闲置 ∥ 超预算两条判据，单源）与可选 `VACUUM`，不被查询路径阻塞；以及 `thincoder graph gc` 命令面（缺省只报告，`--confirm` 才落盘）。
- `thincoder-core/doc-graph/golden-set.mjs`：图谱关系回归面 —— 判行为（关系在不在、不变量成立否 ∥ 解析器既定口径），不判规模。三类判据：关系面（refs ∥ impact ∥ context ∥ overview ∥ `context-ambiguous` 拒绝展开）∥ 不变量面（两条断链方向）∥ 解析器面（Python ∥ C# ∥ SQL 三支，纯函数夹具自带 `source`、不需仓根也不碰 sqlite）。
- `thincoder-core/doc-graph/golden-cmd.mjs`：`thincoder graph golden [--root <dir>]` 的命令面 —— 那 14 条判据此前**零调用方**（既无命令面也无测试 import），本档只做壳（判根 ∥ 排版 ∥ 退出码），判据与执行全在 `golden-set.mjs`。**失败退出码非零**是这条回归面的全部意义：为零就等于「跑过了」与「跑绿了」同形，它又变回装饰。
- `thincoder-core/agent-tools/doc-graph.mjs`：统一工具 `repo_graph` 入口与 `agent._graphReadingPack` 登记。两处回执纪律（2026-12-15 · #260）：① 语义候选段在 `pathMiss` 时**不附**（路径写错时要的是同名候选与拼写确认）；② 候选打印行逐行带 `[origin]`（`docSearch` 每行已盖 origin，旧打印只取 path 让本仓档与别仓档同形；跨 origin 候选不滤除，点名即可）。
- `thincoder-core/agent/planning-graph-guardrail.mjs` 与 `agent/planning-prompt.mjs`：`agent/planning-step.mjs` 的两面拆分（2026-12-03，台账 #135）—— 前者是**图谱护栏面**（谁算种子、被动待发位怎么置、未读清单怎么收敛与注入；`getMissingReadingPack` 仍走动态 `import`，`node:sqlite` 不入静态闭包），后者是**规划文案面**（触发标签与理由、工具分工行、`buildPlanningPromptMessage`、注入文本截断）。公开面由 `planning-step.mjs` 原样再导出，既有 importer（`turn-loop.mjs` / `post-turn.mjs` / `run-stages.mjs` / `run-start.mjs`）一行不改。
- `thincoder-core/doc-graph/read-work-graph.mjs`：`read` 返回值里的图谱头 — 层标识之后、正文之前的一段独立元信息，取该档的未读关联面（过滤会话已读集；整档读豁免该档自身，文档档另过层标识判据），**只由 `tools/file.mjs` 动态导入**（与 `search-augment.mjs` 同一条闭包纪律），不写任何已读状态。「图确实没有关联面」时不出该段，「图谱没用成」（冷仓超阈值 / 根不存在 / 查询出错 / 增强模块取不到）时出一条与 `glob`/`ls`/`grep` 同规的 `[graph] …` 可见降级行（需求 F8）。契约见 §4.1。
- `thincoder-core/doc-graph/anchors.mjs` 等旧文档锚点模块继续服务 `doc_check`，保持独立不动。

`node:sqlite` 消费严格遵守 W8 契约②：`agent-tools/doc-graph.mjs`、`doc-graph.mjs`、`agent/planning-step.mjs` 均通过动态 `import` 进入 `doc-graph/store.mjs`，端壳静态闭包零命中 `node:sqlite`。拆分后本档静态只引 `roots.mjs` / `target-resolve.mjs` / `context-pack.mjs` / `format.mjs` / `output-annotations.mjs` / `pack-quotas.mjs` **六个子档**，它们的静态闭包都不达 `node:sqlite`。这条性质有常驻回归面：同一档的 43-6 跟静态闭包跑一遍断言，并用 `store.mjs` 作为正对照（从它出发必须命中 `node:sqlite`）证明探针真能看到，而不是永远空；另用一对夹具档锁住两种静态写法（具名 `from` / 纯副作用 `import "./x.mjs"`）都能被看见。`doc-graph/process-docs.mjs` 同受这条约束：它静态引 `declaration.mjs`，而那条链经 `memory/file-walk.mjs` 达 `memory/schema.mjs`（`node:sqlite`），所以 `doc-graph.mjs` 只能在各查询入口用动态 `import` 取谓词、沿调用链传参，不静态引它。谓词不设模块级缓存：并发查询不同 root 时共享一份缓存会串味。
