# 记忆与索引（MEMORY）· 设计

> 需求 = `docs/core/requirements/MEMORY.md`。
> 相邻设计档：`REPO-GRAPH.md` 的静态代码与文档图谱、`MANIFEST.md` 的声明目录。对齐 = 声明范围、读面不写、维护可回退。
> 勘察证据：已读三层存储、检索、声明范围、规模预算和维护。相关 = 当前 memory 六动作与批档排除。

## 1. 存储

createMemory 打开 ~/.thincoder/memory.db，设置 WAL、busy_timeout 和当前 WAL 卫生，按 user_version 事务迁移。

entries 保存 personal；files 索引 project/team markdown；code_chunks/doc_chunks 保存索引；meta 保存模型键和 per-origin commit 锚。

FTS 触发器与行同步，embedding 是随行 BLOB。

## 2. 三层

- personal：纯 entries 行。
- project：项目 .thincoder/memory/ 文件为源，putMarkdown 后索引，syncDir 可重建；不自动 git commit。
- team：当前 gitmem 同步；文件写入、拉取、提交推送和冲突按 gitmem 当前契约。

Server 团队记忆的已裁定目标是改用 Server 数据库，代码落地由 #2380 承接。该目标尚未改变当前 core 行为：配置 `memory.team.repo` 后仍 clone 到本地目录，put 仍写 markdown 并经 gitmem 提交推送；迁移完成前不得将 team 层描述为 Server 数据库实现。

uid 使用 layer 前缀。project/team 的路径解析按 uid 尾部 path，支持 Windows origin。

## 3. 检索

buildFtsQuery 做标点和 CJK 分段。ensureEmbeddings 懒回填；模型失配时读面降级 FTS-only 并可见，不返回旧向量结果。

向量扫描按 PK 键序分块，有界 top-K，按时间片 yield。FTS 与向量候选经 RRF 合并。

safeSliceUTF16 截断嵌入正文；发送前 sanitizeLoneSurrogates；批次毒行失败按当前逐条隔离。

search 默认覆盖 personal、当前 project 和 team；其他项目行不混入。codeSearch/docSearch 返回 chunk 坐标和分数。

**降级在回执里可见（2026-12-12 批 #228）**：向量通道的三种降级（未配 embedder ∥ 模型键失配 ∥ 本次取回失败）原本只落 console —— 而检索面的调用方是模型，它看不见 console，于是静默把词法结果当语义结果读（中文无分词下 BM25 召回是隐性天花板，正主可能压根不在候选窗口）。改法 = 检索函数在返回数组上挂 `_retrievalDegraded`（`markRetrievalDegraded`，`memory/core.mjs`），两个工具工厂各在回执头部出一行 `retrievalDegradationNote`。挂数组属性而不是改返回形状：`Array.isArray` 的调用方（注入面 `agent/setup.mjs` ∥ `repo_graph` 落空兜底的 `semanticCandidates`）与 map/filter 链零改。两件共享件（`CHUNK_RECEIPT_MAX` ∥ `retrievalDegradationNote` ∥ `markRetrievalDegraded`）住 `memory/core.mjs` —— `docs.mjs` 静态引 `code-search.mjs` 的 `searchOrigins`，常量住任一侧都会成环，而 `core.mjs` 是两者的共同下游。

**`docSearch` 的权威层加权（2026-12-12 批 #228）**：RRF 原本只按两条腿的名次打分，`authority` 是 `stamp` 事后盖的标签、不进排序分 —— 于是字面命中强的一篇弱相关档可以把真正的设计档正主挤出 `limit` 名额。权威层保护此前只存在于注入面（`agent/setup.mjs` 的 `reservedTable`），而它只作用于主会话注入块，`doc_search` 工具回执本身没有任何层保护（调用方含 advisor）。改法 = `AUTHORITY_BOOST`（1.1，`memory/docs.mjs` 导出）乘在**原始 RRF 分**上，加权在候选窗口内的全候选集上做、截 `limit` 在加权之后。两条实现纪律：① 加权与取显示值分两步 —— 四舍五入到两位后 rank 0..9 全塌成 `0.02`，按舍入值排序会把「原始分严格递减 + 平分保持插入序」抹平，那恰好把本项要堵的形态反向引入；② 仅 `docSearch` —— 层是文档概念，`codeSearch` 的排序不动。**边界**：加成是启发式、不是判定；它只保证同关键词下正主不因字面强度被挤出名额，不承诺弱相关的权威档不会上移（需求侧同句写死这条边界，避免被读成「更准」）。

**截断可辨（2026-12-12 批 #228）**：两个检索工具的每块正文原本都是 `slice(0, 2000)` 硬切、无任何标注 —— 「被截断的片段」与「这一节就这么短」在回执上同形。改法 = 截断处追加 `… [本节截断：全 N 字、已回 <预算>；完整内容 read <路径> L<起>-L<止>]`，预算单源 `CHUNK_RECEIPT_MAX`。给 `read` 入口而不只是报字数：模型要的是「去哪拿全的」，不是「少了多少」。

**查询侧 CJK 短语化（2026-12-12 批 #229）**：索引侧逐字（`segmentCJK`）与用户不打空格的一整串中文在查询侧合成单条整串邻接短语 —— 文档里必须有一模一样的整串才命中，召回趋零。改法 = `fts-text.mjs` 的 `buildFtsQuery` 在逐字分段后对 ≥3 字 CJK 串追加相邻二字 bigram 短语并 OR（整串短语保留在 OR 里，bm25 词权使精确命中自然偏前；bigram 上限 `CJK_BIGRAM_MAX=24` 防超长段撑爆查询体）。CJK 字符类提为单源常量 `CJK_RUN`，索引侧与查询侧共用 —— 两处各写一份则改一处失配另一处。**只动查询侧的理由**：`segmentCJK` 是四张 FTS 表（entries ∥ files ∥ code_chunks ∥ doc_chunks）与两侧写读面的共同单源，改索引形 = 全库迁移；查询形不入库，改它零迁移。

**长节切子块 + v11 升级边（2026-12-12 批 #229）**：`chunkMarkdown` 原本每节一块，超嵌入预算的长节正文被 `safeSliceUTF16` 硬取前 2000 —— 后半段对向量通道根本不可见且无标记。改法 = 超预算节在**空行段落边界**切子块（`splitSectionForEmbed`：切点只取空行之后，子块共享节 heading、行区间连续；无空行可切的单段超长整块保留 —— 宁可留嵌入截断也不切碎句子）；`EMBED_TEXT_MAX_LEN` 单源移住 `schema.mjs`（分块器与迁移同读，core 只 re-export 保旧导入面）；schema v11 升级边 `DELETE FROM doc_chunks WHERE length(content) > 预算` —— 存量长块必须清一次，否则 mtime 增量同步永远不会重切它们；只清超预算块，预算内块保留既有 embedding（成本 ∝ 长节数，不是全库）。顺带修 `chunkMarkdown` 重构时引入的行区间 off-by-one（`pushSection(start, i - 1)` 丢节尾正文行），旧语义「块含自己的 heading 行、行区间连续覆盖」逐字恢复。

**超大档缺席行（2026-12-12 批 #229）**：`docSync` 跳过 > `MAX_DOC_FILE_BYTES` 的档时只计数不入索引，检索面零痕迹 —— 模型把「查不到」读成「语料里没有」。改法 = 同步时按 origin 在 `meta` 落 `doc_oversize:<origin>` 计数（>0 写 / =0 清 —— 残留计数会让零命中永远带缺席行）；`docSearch` 在**实际执行过查询的零命中路径**上读出并挂 `_oversizeAbsent`（与 #228 降级标记同机制 —— `reservedTable` 产新数组，注入面天然看不到）。「低命中」无可机判定义，只零命中带行；未执行查询的早退路径不带（降级头行已在场）。

## 4. 文件发现与范围

listProjectFiles 优先 git ls-files，非 git 使用有界 walk。扩展名、大小和 SKIP 规则统一。

正向范围 = 当前锚 manifest 的 docRoot 目录 ∪ codePaths 段匹配 ∪ 一级子目录 manifest 的对应声明。无声明零索引。

isExcludedRelPath 统一 index.excludePaths、批档排除和路径基面换算。所有同步起点和读面准入使用同一谓词。

读取面即时不可见：范围外或排除的存量行不靠库里删干净。检索面按既有判据挡掉它们——`isExcludedRelPath`（`index.excludePaths` ∪ 批档排除）∪ 声明范围门，判据单源在 `thincoder-core/memory/read-gate.mjs` 的 `rowHidden`，消费方 = `memory/code-search.mjs` ∥ `memory/docs.mjs`。

大纲编撰面另叠一道构建产物族：`thincoder-core/tools/repomap.mjs` 的 `_buildDepGraph` 先按行 `path` 过 `thincoder-core/skip-dirs.mjs` 的 `BUILD_ARTIFACT_*` 三份名单，再建图。

三份名单 = 段 `EBWebView` ∥ `WidevineCdm`、相邻段对 `bin` → `Debug`、段前缀 `dist-`（只判目录段，文件名以 `dist-` 开头的是产品代码）。`bin` 单独不列——`thincoder-cli/bin/` 是产品代码。这一族只在大纲面生效：不改索引准入，也不进检索与计数判据。

删除走维护面：声明变化不触发无备份删除。存量行留在库里，由 `maintainMemory` 的鬼行 GC 按 `ENOENT` 判死；文件仍在盘的行不因声明变更被删。`index.excludePaths` 与批档排除命中的行同样只由维护面处置。

库里留着大纲看不见的行是接受的状态：代价是库字节与磁盘，不是提示词。

## 5. 同步

gitSync 使用 per-origin commit 锚和 --relative diff；过大或失锚回退全量。只有同步成功才推进锚。

codeSync/docSync 按 mtime 增量，全扫收尾清 stale，并在长循环让出。reindexFile 处理当前写工具后的单文件更新。

publicRepos 展开一层；多 origin 分趟检索并按稳定 PK 合并。缺位根跳过并留日志，不伪造空检索。

## 6. 大库预算

待回填探针使用当前部分索引。计数和大纲按 origin 限定并有界。

createRowBudget 在每文件落库前判定。WARN 给中性信息；CAP 停后续新增，保留已有可检索行，处理顺序确定并报告 budgetSkipped。

读路径不做全表 embedding 清零；失配执行归同步/reindex/维护。

## 7. memory 六动作

- search：空查询短路，返回带 id 的条目。
- put：按 layer 写 DB 或 markdown。
- list：按当前目录限定共享层，紧凑返回。
- delete：单条按 uid；批量以磁盘文件为真相，路径包含校验后删除并 syncDir。
- clear：只清 personal。
- maintain：调用 maintainMemory，默认 dry-run。

批量 delete/clear 的 confirm 是业务门。team 文件本地删除不自动推送，远端传播仍由 gitmem。

## 8. 维护

maintainMemory 统一：

1. 鬼行 GC：跨 origin，ENOENT-only，活行不动。
2. 压实：freelist 达到当前绝对量且占比门槛才 VACUUM。
3. 备份轮转：严格匹配本机制文件名，保留 backupKeep，最少一份。

写操作备份先行并回读；干跑不产生备份。启动后低峰拍与工具调用幂等。

## 9. 配置与 origin

expand-home 在 loadConfig 统一处理 ~、~/、~\；不支持 ~user，不写回绝对路径。

normalizeOrigin 统一盘符和分隔符。projectDir 相对路径仍按当前项目根语义。

## 10. 验证

验证迁移事务、文件重建、检索等价、失配无旧向量、声明范围、批档与公共源、读面零写、行预算、维护干跑/确认/回滚、路径与权限负例。
