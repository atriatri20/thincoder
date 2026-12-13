# 2026-12-12 · 检索质量改进
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-12 · 来源 = 用户 2026-12-12 指令「4个都做」—— 批准文档理解研究轮方向一（CJK 检索质量）/二（分块与嵌入截断）/三（超大档可见性）；方向四（权威层排序）已由 #228 覆盖。。
> 台账 = #229「检索质量改进」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-12
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = c5370fb27f9b6caff1808a826999d3d7c165271a
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

- 2026-12-12：用户裁定「4个都做」—— 研究轮方向一（CJK 检索质量）∥ 二（分块与嵌入截断）∥ 三（超大档缺席行）开工；方向四（权威层排序）已由 #228 收口覆盖，本批不重复。embedder 默认启用属产品裁定，本批不动默认值。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

### 轮次 1 设计（2026-12-12）

**两处诊断更正（落笔前查证所得，与设计稿原文不同，以本节为准）**：

甲、「### 以下不切」不成立 —— `memory/code-index.mjs` `chunkMarkdown` 的正则是 `#{1,4}`，`###`/`####` 本来就在切。真存在的只剩嵌入截断：`EMBED_TEXT_MAX_LEN = 2000` 经 `safeSliceUTF16` 硬取前 2000，**长节的后半段对向量通道根本不可见**，且无任何标记。故方向二收窄为「消除嵌入截断」，不做分块粒度下沉重构。
乙、方向一不必改写侧 —— 研究稿提议的「bigram 索引化」要把 `segmentCJK` 写查两侧同改，而它是**三方共用单源**（个人条目 ∥ 文档/代码检索 ∥ 会话索引写侧 `session-index.mjs` ∥ 查侧 `session-index-query.mjs`），改索引形 = 四张 FTS 表全部失配 + 迁移。实查发现真正的缺陷在**查询侧**：`buildFtsQuery` 只按空白/标点切 token，一整串中文（用户不打空格）→ 单个 token → 单条**邻接短语**「批 档 收 口 的 …」→ 除非文档里有一模一样的整串，召回趋零。修法 = 查询侧把长 CJK 串拆成 bigram 短语并 OR，索引侧逐字不动 ⇒ **零迁移、四张表零失配**。

**三项改动**：

① **查询侧 CJK 短语化**（`fts-text.mjs` `buildFtsQuery`）—— 每个 token 分段后：长度 ≤2 的 CJK 串照旧（单字/双字已是精确邻接）；≥3 的串除原整串短语外，**追加其相邻二字 bigram 短语并 OR**。整串短语保留 ⇒ 现有的精确邻接命中仍在场且因 bm25 词权而偏前，bigram 支只负责把「整串没撞上但有局部邻接」的命中捞回来。写侧 `segmentCJK` 逐字不动，索引形不变。
② **消除嵌入截断**（`memory/code-index.mjs` `chunkMarkdown`）—— 节正文超预算时在**空行段落边界**切成子块（各子块行区间与 heading 路径照旧、`line_start` 天然不同故 PK 不撞），使每块正文 ≤ `EMBED_TEXT_MAX_LEN`；BM25 与向量两侧看到的都是同一段完整正文，不再有「后 2000 字对语义通道不可见」。段内无空行可切（单段超长）时保持整块不切 —— 宁可留一条降级说明也不切碎句子。
③ **超大档缺席行**（`memory/docs.mjs`）—— `docSync` 跳过 > `MAX_DOC_FILE_BYTES` 的档时只计数不入索引，检索面零痕迹，模型把「查不到」读成「语料里没有」。改法 = 同步时按 origin 在 `meta` 落 `doc_oversize:<origin>` 计数；`docSearch` 零命中或低命中时读本次 origin 集的计数，> 0 则回执追加一行「N 份超大档未入索引，相关主题可能缺席」。

**共享单源纪律**：①只动查询函数体，`segmentCJK` 与四张 FTS 表的写入形逐字不变 —— 这是它不引发迁移的**全部理由**，改 `segmentCJK` 即破。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/fts-text.mjs | `buildFtsQuery` 长 CJK 串 bigram 短语化 |
| thincoder-core/memory/code-index.mjs | `chunkMarkdown` 超预算节按段落切子块 |
| thincoder-core/memory/docs.mjs | 超大档计数落 meta ∥ 检索回执缺席行 |
| docs/core/requirements/MEMORY.md | 查询形 ∥ 嵌入完整性 ∥ 缺席行三条条文 |
| docs/core/design/MEMORY.md | 三段机制句与取舍理由 |
| thincoder-core/prompts/knowledge/tool-doc-search.md | 缺席行回执形补写 |
| docs/batches/2026-12-12-retrieval-quality.test.mjs | 单测（用完即删） |

**验证** = 单测（① 无空格长串查询先红后绿的端到端读数 —— 旧形零命中、新形命中 ∥ 短串与英文行为不变 ∥ ② 长节切子块后每块 ≤ 预算、行区间连续覆盖、无空行可切时不切 ∥ ③ 超大档零命中回执出缺席行、正常路径不出）+ `doc_check` gate。**不跑集成** —— not integration-test verified。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

独立评审（收口前）· 全范围核读五处代码档 + 单测档 + 需求/设计 MEMORY 档。三项改动逐条对需求 §2 新条文 / 设计 §3 机制句核过，逻辑与需求契合，测试确定性无永真形。

| # | Severity | Status | Evidence |
|---|------|----------|-------|
| 1 | 🔵 | New | schema.mjs v11 升级边 `DELETE FROM doc_chunks WHERE length(content) > ${EMBED_TEXT_MAX_LEN}` 用 SQLite `length()`（字符/码点计数），而分块器 `splitSectionForEmbed` 与 `safeSliceUTF16` 按 UTF-16 码元刻度——含星平面字符时长块边界有极轻微不一致；迁移是启发式清理，BMP CJK 下两者相等，影响可忽略。建议（非阻塞）：迁移侧注释写明该刻度差，或统一按码元清。 |

核对通过项（不作发现，留痕）：
- ① `fts-text.mjs` `expandToken`：整串短语保留 + ≥3 字追加相邻 bigram OR、≤2 字/ASCII 不展开、混排各归各、`CJK_RUN` 单源与 `segmentCJK` 同源、`CJK_BIGRAM_MAX` 封顶——合需求 §2「CJK 查询不得整串邻接化」；`matchAll(/g)` 无 lastIndex 竞态。
- ② `code-index.mjs` `chunkMarkdown`/`splitSectionForEmbed`：行区间连续覆盖、块含自己 heading 行旧语义正确、切点取空行之后、单段超长整块保留；`EMBED_TEXT_MAX_LEN` 移住 schema、core re-export 保旧导入面、无环——合需求 §2「长节不得静默截尾」。
- ③ `docs.mjs` `oversizeAbsentNote`/`rankFinish`：按 origin 读 meta、只零命中挂 `_oversizeAbsent`、全返回路径经 `rankFinish`、同步侧 >0 写 / =0 清、早退路径不带行——合需求 §2「超大档缺席必须可见」；SQL 绑定参数无注入。
- 需求 §8「检索质量面另验四条」在测试档 ①②③④ 全覆盖。

计数：🔴 0 · 🟡 0 · 🔵 1。

VERDICT: pass

## §4 用户批准（主 agent）

- 单测：`node --test docs/batches/2026-12-12-retrieval-quality.test.mjs` → **9 pass / 0 fail**。
- 测试侧三轮返工（产品码零返工）：① `chunkMarkdown` 重构引入行区间 off-by-one（`pushSection(start, i-1)` 丢节尾正文行），旧语义「块含自己的 heading 行、行区间连续覆盖」逐字恢复；② 数组归一断言把空白 token 当短语（`"收 口"` 实际 join 后按空白分词成两 token）；③ 超大档末断言忘了夹具无 embedder ⇒ 降级头行本就该在场（与缺席行正交）。
- `doc_check(mode:gate)`：需求 ∥ 设计 MEMORY 档 + 知识面 → 读数见 §5。
- 未跑集成测试 —— not integration-test verified，收口即本批唯一集成面读数来源。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 轮次 1（主 agent）

**改动四处代码 + 三份文档**：
1. `thincoder-core/fts-text.mjs`：`buildFtsQuery` 逐字分段后对 ≥3 字 CJK 串追加相邻二字 bigram 短语并 OR（`CJK_BIGRAM_MAX=24`）；整串短语保留；CJK 字符类提为单源常量 `CJK_RUN`（正则改 `\u` 转义——逐字 CJK 区段在编辑链里字节对不齐会静默改坏字符类，实施中实测撞过，改整档 write）。索引侧 `segmentCJK` 逐字不动 ⇒ 四张 FTS 表零迁移。
2. `thincoder-core/memory/code-index.mjs`：`chunkMarkdown` 超预算节按空行段落边界切子块（`splitSectionForEmbed`，切点只取空行之后；单段超长整块保留）；行区间 off-by-one 修复。
3. `thincoder-core/memory/schema.mjs`：`SCHEMA_VERSION` 10→11，升级边 `DELETE FROM doc_chunks WHERE length(content) > 预算`（只清超预算块，预算内块保留既有 embedding）；`EMBED_TEXT_MAX_LEN` 单源移住此档（分块器与迁移同读，core 只 re-export 保旧导入面）。
4. `thincoder-core/memory/docs.mjs`：超大档计数按 origin 落 `meta`（`doc_oversize:<origin>`，>0 写 ∕ =0 清）；`docSearch` 零命中路径读计数挂 `_oversizeAbsent`（与 #228 降级标记同机制，`reservedTable` 产新数组 ⇒ 注入面天然看不到）；回执零命中带 `[检索提示]` 缺席行。
5. 文档：需求 MEMORY §2 四条新条文 + §8 验收补四条 ∥ 设计 MEMORY §3 三段机制句（含「只动查询侧」与「v11 升级边」取舍理由）∥ 知识面 tool-doc-search.md 回执形补写。

**验证**：单测 9/9 ∥ doc_check gate（见 §4）∥ 四处代码随编辑回执均 Syntax OK。

## §6 验证与收口（父代理）

### 收口结论

三项落地并验绿（方向四权威层已由 #228 覆盖，不重复）：查询侧 CJK bigram 短语化 ∥ 长节子块切分 + v11 存量清理 ∥ 超大档零命中缺席行。

**残留（带理由，不路过）**：
1. `CJK_BIGRAM_MAX = 24` 是拍的启发式、未经真实语料标校——标校需语料与评估面，另批。
2. embedder 默认启用属产品裁定（用哪家、成本、隐私），本批只把降级从静默升为可见（#228 已落），未动默认值。
3. not integration-test verified —— 集成面归收口后的父侧整跑。
4. `read_history` 跨会话面（`session-index-query.mjs`）共享 `buildFtsQuery`，中文长串查询同步受益（bigram OR）；其「过期 json 行排除」语义未动，但未专项断言，观察项。
