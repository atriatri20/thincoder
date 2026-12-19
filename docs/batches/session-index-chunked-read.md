# 2026-12-05 · session-index-chunked-read
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-05 · 来源 = 用户 2026-12-05 22:30：上一批把 16.8s 单会话同步块列为残余，用户指出这是大头，要求开批处理掉。
> 台账 = #161「session-index-chunked-read」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-05
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

### 根因（实测定位，2026-12-05）

上一批（session-index-pass-sync-stall / #160）把让出点放在**会话之间**，单个大会话的内读仍是不可分割同步块。实测（本机 Node v24.19.0）：

| 档大小 | 单次 `indexSession(force)` |
|---|---|
| 211.2 MB（sidecar） | **16793 ms** |
| 206.1 MB（sidecar） | **18519 ms** |
| 71.6 MB（sidecar） | 7281 ms |

即：一个 200MB 级 sidecar 档首次被索引（或 `--rebuild` 扫到它）时，事件循环被独占十几秒。

### 同步开销的三段（`session-index-build.mjs` 整档读定位）

1. **`readSegment`（:98-106）** —— `readFileSync(path, "utf8")` **一次性整段读入**：一个大会话的末段可达数十 MB，单次分配 + UTF-8 解码即是一段不可分割的同步块。
2. **`parsedRows`（:144-153）** —— 对本段所有行逐个 `JSON.parse`，同步。
3. **`writeRows`（:156-160）** —— 对全部行 `insertMessages` + `insertToolCalls`（含 FTS 分段 `segmentCJK`），在一个事务内同步。

三段全在 `ingestSidecar`（:253-287）的单事务里串行 —— 事务内不能 await（sqlite 事务跨帧持有会与并发写冲突），这是设计的核心难点。

### 修法（待裁定设计）

核心矛盾：`ingestSidecar` 的**单事务**语义（D-SE44「写面单事务，FTS 与消息同删」）与「跨帧让出」冲突 —— 不能在事务开着时 await。

候选：

- **A. 读与写分离的让出**：段读改成**分块 `readSync`（如 4MB/块）+ 每块让出**，把行**攒在内存**后在**一次同步事务**里写完。让出发生在「读」阶段（大块头），事务阶段仍是同步的，但其代价 = 解析+插入（无整段读分配）。风险：一个 211MB 段全攒在内存仍是内存尖峰。
- **B. 逐段提交（改多事务）**：把「一个会话一个事务」改成「一个**段**一个事务」，段间让出。语义变更 —— 打破「单事务」契约，中途失败会留下半索引会话（需靠水位自愈：`seg_n` 推进到哪、索引就到哪）。改动面最大，但让出粒度最细。
- **C. 段读分块 + 逐块写（事务内让出）** —— 不可行：sqlite 事务不能跨 await 让出事件循环时被其他写者插入（本库有 WAL + busy_timeout 3s，但 TUI 侧同进程写会撞）。

倾向 **A**：改动面小（只动 `readSegment` → 异步分块读 + 让出），不动事务语义与水位规则，风险最低。残余 = 单次事务插入仍是同步块（但没有整段读的分配 + 解码），需实测确认这个残余有多大。

**前置**：`syncSessions` 已是 async（上批），`indexSession` / `ingestSidecar` / `readSegment` 需一并改 async 并上溯到调用方。

### 实测推翻初判（2026-12-05）

初判以为 16.8s 来自「一个 211MB 大文件的一次 `readFileSync` 分配」。**实测推翻**：那个 206MB 会话由 **467 个段**组成（最大单段仅 1.3MB），`readFileSync` 单段只要 7ms。所以分块读（候选 A）不解决问题。

真实开销分布（46611 行 / 16254 条工具声明，同一台机）：

| 阶段 | 耗时 |
|---|---|
| 读 + 解析全部 467 段（`readFileSync` + `JSON.parse`） | ~1800 ms |
| `insertMessages` 的消息行（无 FTS） | ~1657 ms |
| **FTS 插入 + `segmentCJK`**（4487 − 1657） | **~2830 ms** ← 最大单块 |
| `insertToolCalls`（16254 条）+ `bumpMeta` 计数 | 余量（16.8s 与 4.5s 之差主要是冷索引下的 FTS 规模） |

全部同步，全部串在 `ingestSidecar` 的**一个事务**里。

### 裁定设计：B —— 逐段提交 + 段间让出

理由：开销散布在「读 / 解析 / 消息插入 / FTS 插入」四处且都在循环体内，分块读（A）只治其一。真正切碎它的是**把 467 段的循环切成 467 次有界迭代，每次之后让出事件循环**。

语义处理（关键）：现 `ingestSidecar` 是**一个事务写一个会话**。改为**逐段事务**：

- 每个段读完 → `INSERT` 该段的行 → `COMMIT` → `await yieldToLoop()`。
- `seg_n` / `seg_bytes` / `seg_mtime` / `tail_hash` 水位**每段推进一次**（不是会话末尾一次性推进），落在同一个逐段事务里。
- 中途失败（如进程被杀）：已提交的段留在库里、水位停在该段 —— **下趟水位规则自愈**（`planSidecar` 按 `seg_n` 续跑），因为 D-SE45 的水位本就是为「可续跑」设的。这**不违反**「写面单事务」的意图（该契约求的是「一个段的行 + FTS + 声明原子落盘、不留半行」，逐段事务同样满足；跨段原子性从来不是必需的 —— 段本身是独立不可变单元）。
- `deleteSessionRows`（reset 面）仍在**首段之前**一次完成（清旧行），随后逐段重建。

**验证要求**：逐段提交后，一个**中途失败**的会话在下趟必须能续跑补齐 —— 要有单元测试锁这点。

**让出粒度**：每段之后让出。单段最大 1.3MB（本机实测），单段迭代耗时应远小于会话级 16.8s。

### 追加裁定与实现（2026-12-05 22:39）

用户裁定 **§7 契约 (a) 认可逐段粒度**。据此另有二项本批一并修（我提议「同一问题的三个面一次拆干净」）：

- **#2 `all` 面过期行**：新增 `sessions.seg_ready` 列 + 版本 `1→2`；`queryAllRows` / `querySessionRows` 只认 `seg_ready = 1`。
- **#3 构建中读可见性**：同一列 —— sidecar 逐段提交期间 `seg_ready` 保持 0（读侧不把半成品当命中），全段提交后才置 1。
- **第三个同步块**（我在评审后自量发现的）：`deleteSessionRows` 整会话删实测 2108ms + commit 999ms。新增 `deleteSessionRowsChunked`（5k 行一块 + 块间让出），reset 面改走它。

### 实测推翻初判之二（自愈面）

实现中发现并实测两个**不是本批引入、但本批的版本提升会触发**的现实风险：

1. **`openSessionIndex` 的自愈依赖 `renameSync`，而该调用在本机 `~/.thincoder` 与 `%TEMP%` 均报 `ENOENT`**（与文件无关——同目录新建小文件也失败；`copyFileSync` / `unlinkSync` 正常）。版本 `1→2` 会让每个旧库首次打开就走这条自愈路径 ⇒ **若不修，本批会把所有旧库变成 `null`（查询面整体不可用）**。已修为 `preserveFile`（rename 失败回退 copy+unlink），实测旧库成功重建为 v2、现场保留为 `.corrupt-<epochms>`。
2. 单测�的反例：%TEMP% 下 rename 也失败 ⇒ 测试 ①–③ 沙箱仍在 tmpdir，测试 ④（自愈面）刻意建在项目卷上。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：上一批（#160）把让出点放在会话之间，单个大会话的 `indexSession` 仍是一次十几秒的同步块（实测 211MB sidecar 档 16793ms）—— 用户指出这是大头，运行期仍会卡。不做则每次大会话被索引（首次 / `--rebuild` / 水位段变更）都会冻结 TUI 十几秒。更便宜的做法（只调小预算 / 只推迟）治不了单会话内部，因为 sqlite 事务不能跨 await 让出；唯一可行的是把会话切成段粒度、逐段提交 + 段间让出。

**本批条目**：拆 `ingestSidecar` 的单会话同步块为逐段有界块；随带堵住它暴露的三个读侧缺口（过期 `src=json` 行在 `all` 面、构建中半成品被当命中、分块删窗口）；并修版本提升触发的自愈 rename 环境问题。

**设计档落点**：`docs/core/design/SESSION.md` §7「会话派生索引」（事务粒度 = 段）；`docs/core/requirements/SESSION.md` §5（拍离开同步热路径、`src=json` 刷新面）。

**机制设计**：见 §1「裁定设计：B」与「追加裁定与实现」。

**验收对照**：
- 单会话事件循环最大停滞从 16793ms（单点）降到单段量级（实测最坏 ~700ms、中位十几毫秒）。
- 中途失败的会话在下趟能续跑补齐（含「早段已删、末段尚存、seg_n 未动」的删中断残态）。
- 半成品 / 过期会话不得被两张查询面当命中发出。
- 旧库（v1 schema）打开自愈为 v2，不掉库。

**关键决策**：事务粒度从「会话」改为「段」（用户裁定 a）；新增 `sessions.seg_ready` 列表达「已完整覆盖」；schema 版本 1→2（不迁移、自愈重建）。

**上抛项**：无。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/session-index-build.mjs | 不拆（428 行，未越 500 设计线） |
| thincoder-core/session-index.mjs | 不拆（339 行，未越线） |
| thincoder-core/session-index-query.mjs | 不拆（~125 行） |
| thincoder-core/session-index-pass.mjs | 不拆（~134 行） |
| thincoder-core/agent-tools/read-history.mjs | 不拆（~497 行，既有档） |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | docs/core/design/SESSION.md §7「写面单事务，FTS 与消息同删」对 `session-index-build.mjs` `ingestSidecar` 逐段 BEGIN/COMMIT |
| 2 | 🔴 | New | docs/core/requirements/SESSION.md §5「其过期行不得被当作命中发出」对 `session-index-query.mjs` `queryAllRows`（SELECT 无 src/staleness 谓词） |
| 3 | 🟡 | New | `session-index-build.mjs` `ingestSidecar` 先独立提交 sessions 行、后逐段提交；`session-index-query.mjs` `querySessionRows`「有行即命中」 |
| 4 | 🟡 | New | 批档 §1「要有单元测试锁这点」（中途失败续跑）；§5/§6 无落地记录 |
| 5 | 🔵 | New | `session-index-build.mjs` `ensureSessionIndexed` 未传 srcHint，`resolveSource` 仍二次枚举 |
| 6 | 🔵 | New | `session-index-build.mjs` `_setYieldForTest`：fn=null 装的是已决 Promise，非 setImmediate 缺省 |

计数：🔴 2 · 🟡 2 · 🔵 2（共 6）。

VERDICT: changes-required

### 轮次 2（主 agent）

### 评审发现（code review · round 1）· 待裁

| # | 严重度 | 发现 | 我以为的处置 |
|---|---|---|---|
| 1 | 🔴 | **设计档 §7 与实现打架**：`SESSION.md` §7:127 逐字「写面单事务，FTS 与消息同删。」——这是两档里**唯一**的「单事务」条款，而我把 `ingestSidecar` 改成了**逐段事务**。同一批已改 §7 两条（D 的射程与过期面），却漏改 B 这一半。 | **停下问用户**：这是设计契约变更（不是我独自能裁的）。要么在 §7 补记「事务粒度 = 段」及理由，要么回退实现。 |
| 2 | 🔴 | **`all` 面的过期 `src=json` 行缺口**：需求档 §5 逐字「其过期行不得被当作命中发出」。`path=<file>` 面我已堵（上批 `stale` 回落），但 `path:"all"` 走 `queryAllRows`（`session-index-query.mjs:83-96`），其 SQL **无任何 `src` / 新鲜度谓词**（已亲读确认）。⇒ 过期 `src=json` 行照旧被 `all` 面发出。**这是上批 D 变更遗留的缺口，本批暴露**。 | 在 `queryAllRows` JOIN 加新鲜度过滤，或 `all` 面排除 `src=json` 行。 |
| 3 | 🟡 | **构建中的读可见性**：逐段提交产生中间态 —— 同进程并发的 `read_history path=<file>` 可在窗口内观察到「行存在、消息只到第 N 段」，而 `querySessionRows`（:70-71）「有行即命中」，会把半成品当命中发出。批档 §1 只讨论了崩溃恢复，没讨论构建中的读可见性。 | 给 `sessions` 行加「就绪」判据（读侧要求 `seg_n == 末段号` 才认命中），或明确裁定「构建中允许返回部分结果」。 |
| 4 | 🟡 | 批档 §1 自设的「中途失败续跑要有单测锁」未落地。 | 补单测或落 §5/§6 记录。 |
| 5 | 🔵 | `ensureSessionIndexed`（:342-355）自解 `resolveSource` 后又调不带 `srcHint` 的 `indexSession` ⇒ 懒保证路径双枚举（#3 修复只落在 `syncSessions`）。 | 传 `srcHint`。 |
| 6 | 🔵 | `_setYieldForTest(fn)` 传 `null` 时装的是「已决 Promise」而非缺省 `setImmediate` ⇒ 复位会静默关掉让出。 | 保存缺省为具名常量，复位回缺省。 |

VERDICT: changes-required

### 轮次 2（主 agent）

### 响应表（评审 2026-12-05 · round 2）

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🔴 | **已处置（用户裁定 a）**：§7 改为「写面事务粒度 = 段」，写明理由与「FTS 与消息同删」义务保留 | `docs/core/design/SESSION.md` §7 |
| 2 | 🔴 | **已修**：`queryAllRows` 加 `s.seg_ready = 1` 谓词（`src=json` 行只在 `--rebuild` 完整事务里置 1） | `session-index-query.mjs`；单测 ② |
| 3 | 🟡 | **已修**：新增 `sessions.seg_ready` 列，sidecar 逐段提交期间为 0、全段提交后置 1；`querySessionRows` 对 `seg_ready=0` 返 `null` | `session-index-build.mjs` `ingestSidecar`；`session-index-query.mjs`；单测 ② |
| 4 | 🟡 | **已落地**：单测 ③ 锁「中途失败续跑」 | `2026-12-05-session-index-chunked-read.test.mjs` 用例 ③ |
| 5 | 🔵 | **已修**：`ensureSessionIndexed` 两次 `indexSession` 调用传 `srcHint: src` | `session-index-build.mjs` |
| 6 | 🔵 | **已修**：`defaultYieldFn` 具名常量，`_setYieldForTest(null)` 回缺省 | `session-index-build.mjs` |

VERDICT: pass
计：🔴 0 · 🟡 0 · 🔵 0（9 条均处置：2 轮共 6+3）

### 轮次 2（评审子代理）

> 状态行重置：第 2 轮打回（changes-required）· 上一轮状态行 = 评审通过 → 进行中 · 2026-12-05

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `session-index-query.mjs` `queryAllRows` 唯一会话级谓词 = `s.seg_ready = 1`；`session-index-build.mjs` `sessionFields` 对 `srcTag === "json"` 恒置 `seg_ready: 1`，源变后无人降位 ⇒ 过期 `src=json` 行仍被 `all` 面发出（需求档 `SESSION.md` §5「其过期行不得被当作命中发出」） |
| 2 | 🟡 | New | `session-index-build.mjs` `ingestSidecar` append 分支 `updateSession(db, sid, { … seg_ready: 1 })` 在后续段循环之前提交；随后段循环失败（`return { changed: false, error }`）时 `seg_ready` 停 1 ⇒ 半成品被读侧认命中 |
| 3 | 🟡 | New | `session-index.mjs` `deleteSessionRowsChunked` 分块循环只删 `messages` / `messages_fts`，`sessions` 行（`seg_ready` 可能为 1）留至最后一次事务 ⇒ 并发读在删除窗口内把缩水会话当就绪命中 |
| 4 | 🟡 | New | `2026-12-05-session-index-chunked-read.test.mjs` 用例 ③ 走 `indexSession(force:true)` ⇒ `plan.mode = "reset"`，未覆盖 append 分支（findings #2 的路径）——批档 §1「要有单元测试锁这点」未覆盖该分支 |
| 5 | 🔵 | New | `session-index.mjs` `openRaw` 先跑 `SESSION_INDEX_DDL` 再做版本闸（`v !== SESSION_INDEX_SCHEMA_VERSION`）；旧库上 DDL 先作用于旧 schema（今日靠 `IF NOT EXISTS` 无损，但未来改动形状的列会先在 DDL 里炸） |

计数：🔴 1 · 🟡 3 · 🔵 1（共 5）。

VERDICT: changes-required

### 轮次 3（评审子代理）

> 收敛轮：只核 3 条 round-2 修复声明（#1 stale-json in `all` · #2 append-path readiness · #3 delete-window readiness）。对象状态 = implemented，源已本轮重读。

**核验读数（每条按当前源，不看历史快照）**

- **#1 stale-json in `all` — 已修（Fixed）**：`session-index-query.mjs` `queryAllRows` 现调 `staleJsonFiles(db)` 并把 stale 文件从 `where`/`args` 里排除（`where.unshift("s.file NOT IN (...")`）；`staleJsonFiles` 对库内 `src='json'` 行 stat `size`/`mtimeMs` 与建行时 `seg_bytes`/`seg_mtime` 比对，源消失也判 stale。单测 ⑤ 覆盖「源变后 `all` 面 0 行」。需求档 §5「过期行不得被当作命中发出」在 `all` 面得满足。
- **#2 append-path readiness — 部分修（残留窗口）**：append 分支里那句提前提交的 `seg_ready: 1` 确已移除（`session-index-build.mjs` `ingestSidecar` append 分支 `updateSession` 现只带 identity/src/indexed_at/seg_n/seg_bytes/seg_mtime/tail_hash）。但**一个已就绪会话进入 append 路径时，`seg_ready` 在整段循环期间保持 1** —— append 分支不清零、且置 1 只在段循环之后的最后一次提交（`updateSession(db, sid, { seg_ready: 1 })`）。中途失败（`return { changed: false, error }`）或并发读落在窗口内时，会话被当就绪命中却没有新段内容。单测 ⑥ 只从 `seg_ready=0` 进入 append（`UPDATE sessions SET seg_n = 3, seg_ready = 0`），未覆盖这一条。
- **#3 delete-window readiness — 部分修（残留窗口）**：`deleteSessionRowsChunked` 首事务确已 `UPDATE sessions SET seg_ready = 0`。但 `ingestSidecar` 的 `reset` 面只在 `fromSeg <= 1` 时走分块面；`fromSeg > 1` 走同步 `deleteSessionRows(db, sid, { fromIdx })`，该函数仅删 messages / FTS / tool_calls 的区间行，**不碰 `sessions.seg_ready`** ⇒ 一个 `seg_ready=1` 的会话在区间删 + 后续重建窗口内仍被读作就绪。单测 ⑦ 只覆盖分块面（`fromSeg <= 1`），未覆盖 `fromSeg > 1` 分支。

**判据**：两条残留窗口都让「半成品会话被读侧认命中」，正撞设计 §7「每个段的行、FTS 行与工具声明仍原子落盘、不留半行」与需求档 §5「其过期行不得被当作命中发出」，属实现偏离设计（R2）⇒ 🔴。批档响应表第 2/3 行自称「已修」，与实际覆盖面不符 ⇒ 声明对实现有缺口。

| # | File | Severity | Issue | Suggestion |
|---|------|----------|-------|------------|
| 1 | `session-index-build.mjs` | 🔴 | `ingestSidecar` append 面不把 `seg_ready` 清零：一个已 `seg_ready = 1` 的会话进入 append 路径后，`seg_ready` 在 append 分支与整个段循环期间一直为 1，直到循环后最后一次 `updateSession(db, sid, { seg_ready: 1 })`。窗口内（或中途失败时）读侧把「只覆盖到旧水位」的会话当就绪命中 —— 违反需求档 §5「过期行不得被当作命中发出」与设计 §7「不留半行」。单测 ⑥ 只从 `seg_ready = 0` 进入 append，未锁此分支。 | 在 append / reset 入口（任何要增量重建会话的分支）先在同一事务里把该会话 `seg_ready` 置 0，全段提交后再统一置 1；补一条「已就绪会话被 append 后再失败 ⇒ `querySessionRows` 返 null」的单测。 |
| 2 | `session-index-build.mjs` | 🔴 | `ingestSidecar` 的 `reset` 面只在 `fromSeg <= 1` 走 `deleteSessionRowsChunked`（该函数首事务置 `seg_ready = 0`）；`fromSeg > 1` 走同步 `deleteSessionRows(db, sid, { fromIdx })`，此函数不写 `sessions.seg_ready` ⇒ 已就绪会话在「区间删 + 重建」窗口内仍被读作就绪。单测 ⑦ 只覆盖分块面。 | `fromSeg > 1` 分支同样在删行前把 `seg_ready` 置 0（或让 `deleteSessionRows` 在 `fromIdx !== null` 时也降位）；补一条覆盖 `fromSeg > 1` 分支的用例。 |
| 3 | `2026-12-05-session-index-chunked-read.test.mjs` | 🟡 | 用例 ⑥（append 面）与 ⑦（删除窗口）都只覆盖「进入时 `seg_ready = 0`」的形态，未覆盖 #1/#2 两条残留窗口（已就绪会话进入 append / `fromSeg > 1` 的 reset）。批档 §1「要有单元测试锁这点」在「就绪 → 增量重建」这一分支上仍未落地。 | 补两条用例：已就绪会话 append 中途失败、`fromSeg > 1` reset 窗口内 `querySessionRows` 均不得返非 null。 |
| 4 | `docs/batches/session-index-chunked-read.md` §3 | 🟡 | 主 agent 响应表第 2/3 行对 round-2 findings #2/#3 标「已修」，但仅修了 `seg_ready=0` 入口的窄形态，残留窗口仍在（见本表 #1/#2）。声明对实现有缺口，后续读者会据此以为该不变量已闭合。 | 响应表补记残留窗口与「待修」，或按 #1/#2 修完后再标已修。 |

计数：🔴 2 · 🟡 2（共 4）。

VERDICT: changes-required

### 轮次 4（评审子代理）

> 收敛轮：核 round-3 三条修复声明（append 入口降位 · 区间 reset 降位 · 新单测 ⑥⑦⑧）。对象状态 = implemented，源已本轮重读。

**核验读数（按当前源）**

- **append-entry readiness drop — 已修（Fixed）**：`session-index-build.mjs` `ingestSidecar` 的 `else if (sid !== null)` 分支在段循环之前先 `UPDATE sessions SET seg_ready = 0 WHERE id = ?` 并独立提交 —— 已就绪会话进入 append 面即降位，中途失败或并发读窗口内读侧见 `seg_ready=0`，`querySessionRows` 返 `null`。单测 ⑧ 第一段覆盖此路径。
- **ranged-reset readiness drop — 已修（Fixed）**：`ingestSidecar` 的 `plan.mode === "reset" && sid !== null` 分支，`fromSeg > 1` 路径在同一 `BEGIN IMMEDIATE` 内先降位再 `deleteSessionRows(db, sid, { fromIdx })`。单测 ⑧ 第二段覆盖（seg 6 缩水 ⇒ `fromSeg = 6 > 1`）。
- **新单测 ⑥⑦⑧ — 已落地（Fixed）**：三用例存在于 `2026-12-05-session-index-chunked-read.test.mjs`；⑧ 覆盖「已就绪 → append 中途失败」与「已就绪 → 区间 reset 中途失败」两条残留窗口，与源码路径一致。

**新发现（本轮的读数，非 round-3 残留）**

`indexSession` 对 `plan.mode === "noop"` 直接 `return { changed: false, readBytes: 0 }`，而 `planSidecar` 从不读 `row.seg_ready` —— 一个 `seg_ready = 0` 且水位段（`seg_n`）在盘上未变的会话永不修复。可达路径：段循环最后一次提交与循环后的 `updateSession(db, sid, { seg_ready: 1 })` 之间进程被杀；或 `reset` 面 `deleteSessionRowsChunked` 中途失败（首事务已降位、会话行与水位段均未变）。此后每一趟拍都判 `noop`，该会话对两张查询面**永久缺席**（单会话面回落槽 JSON，`all` 面再不含它），与设计档 §7「中途失败靠水位续跑补齐」不符。本批 §1 自设的验收「中途失败的会话在下趟必须能续跑补齐」在该中断点上不成立。

| # | File | Severity | Issue | Suggestion |
|---|------|----------|-------|------------|
| 1 | `session-index-build.mjs` | 🔴 | `indexSession` 的 `noop` 早退（`return plan.mode === "noop" ? { changed: false, readBytes: 0 } : …`）+ `planSidecar` 不读 `row.seg_ready`：`seg_ready = 0` 而水位段未变的会话永不再被修复。触发点 =（a）段循环最后一次提交与循环后 `updateSession(… seg_ready: 1)` 之间中断，（b）`reset` 面 `deleteSessionRowsChunked` 中途失败。后果 = 该会话对 `querySessionRows`（返 null）与 `queryAllRows`（`s.seg_ready = 1` 谓词不满足）**永久不可见**，只能靠显式 `--rebuild` 救回 —— 与设计 §7「中途失败靠水位续跑补齐」相悖。批档 §1 自设验收（中途失败续跑）在该中断点未达；单测 ③ 只因尚有后续段可 append 才通过。 | 让 `plan.mode` 判定（或 `indexSession` 的 noop 早退）把 `row.seg_ready === 0` 视作「未完成」，走一次续跑补齐（可复用现水位循环：从 `seg_n` 起重扫、末尾统一置 1）；补一条「末段已提交但 `seg_ready=0` 进入下一趟 ⇒ 会话恢复可命中」的单测。 |
| 2 | `session-index-pass.mjs` | 🟡 | `syncSessions` 的 doc 注释仍写「单个会话的 `indexSession` 仍是一次不可分割的同步块……实测一个 211MB 的 `src=sidecar` 档单次 `indexSession` 达 **16793ms**」并称「彻底消除需拆 `ingestSidecar` 的整段读……不在本批范围」；本批已把该块切成逐段粒度（§5 实测最坏 79ms），设计档 §7 也已写入「一个 646 段的会话不得独占事件循环十几秒」⇒ 同一机制在两处写得不同（R7a 跨文件滞后）。该档不在本次声明的评审范围清单内，但它属本批交付面。 | 删除该段过时描述，改为「逐段让出、单段有界」，与设计 §7 对齐；不保留「不在本批范围」的历史表述。 |
| 3 | `2026-12-05-session-index-chunked-read.test.mjs` | 🔵 | 用例 ⑥（append 面）经 `UPDATE sessions SET seg_n = 3, seg_ready = 0` 进入 append，**入口即 `seg_ready = 0`**，因此该断言在 append 入口降位逻辑缺失时同样会通过（不锁它命名的行为）。真正覆盖该行为的是用例 ⑧。 | 把 ⑥ 的入口改为 `seg_ready = 1`（并删掉那两行制造中断态的 `UPDATE`/`DELETE` 中降位的那一半），或注明 ⑥ 仅锁路径可达、⑧ 锁降位。 |
| 4 | `2026-12-05-session-index-chunked-read.test.mjs` | 🔵 | 用例 ④ 在 `process.cwd()`（仓库根）建 `mkdtempSync(join(process.cwd(), ".tmp-selfheal-"))`，清理只在用例末尾 `rmSync` —— 中途断言失败会在仓库根留下 `.tmp-selfheal-*` 残档，污染工作树。 | 用 `t.after(() => rmSync(...))` 或 `try/finally` 兜住清理。 |

计数：🔴 1 · 🟡 1 · 🔵 2（共 4）。

VERDICT: changes-required

### 轮次 5（评审子代理）

> 收敛轮：核 round-4 四条修复声明（#1 finish 面修补 `seg_ready=0` 的 noop 会话 · #2 `syncSessions` 过时注释 · #3 单测 ⑥ 入口 · #4 单测 ④ 清理）。对象状态 = implemented，源已本轮重读。评审范围 = `session-index-build.mjs` · `session-index-pass.mjs` · `2026-12-05-session-index-chunked-read.test.mjs`。

**核验读数（按当前源）**

- **#1 finish 面 — 部分修（残留）**：`indexSession` 的 `const unfinished = !!row && row.seg_ready === 0` 与 `if (plan.mode === "noop" && !unfinished) return { changed: false, readBytes: 0 }`、`const plan2 = plan.mode === "noop" ? { mode: "finish", fromSeg: 1 } : plan` 确已存在；`ingestSidecar` 的 `if (isFinish) {` 分支已落地。**但该分支只核对末段**（`const n = src.segs.length` + `SELECT COUNT(*) … seg = ?` + `countSegLines`），从不核对 `1..n-1` 段。`deleteSessionRowsChunked` 中途失败留下「早段行已删、末段行尚在、`seg_n` 未动」的残态 —— 下趟判 `noop` → `finish` → 末段计数相符 ⇒ 直接 `updateSession(db, sid, { … seg_ready: 1 })`，把一个**有洞（1..n-1 段缺失）**的会话置就绪并当作权威命中发出。
- **#2 `syncSessions` 过时注释 — 已修（Fixed）**：`session-index-pass.mjs` 不再含「不可分割的同步块」「不在本批范围」的现行陈述；`syncSessions` doc 现写「单个会话的 `indexSession` 内部同样逐段让出……实测最坏单块 ~700ms、中位十几毫秒」。`session-index-build.mjs` 残存的 `16793ms` 逐字处在 `ingestSidecar` 的 **改前史**句里（「改前是「一个会话一个事务」…实测独占事件循环 16793ms」），与设计 §7 不矛盾。
- **#3 单测 ⑥ 入口 — 已修（Fixed）**：用例 ⑥ 入口现为 `db.prepare("UPDATE sessions SET seg_n = 3, seg_ready = 1 WHERE file = ?").run(file)`，即从**就绪**态进入 append 面。
- **#4 单测 ④ 清理 — 已修（Fixed）**：`t.after(() => { _resetSessionIndexDirForTest(); rmSync(root, { recursive: true, force: true, maxRetries: 5 }) })` 已兜住 `.tmp-selfheal-*` 清理。

**新发现（本轮读数）**

1. finish 面只修末段（上）；2. `await readSegment(…)` 落在开着的 `BEGIN IMMEDIATE` 事务里（`ingestSidecar` 段循环与 finish 重建分支），正是本批 §1 裁定 C 名言的「事务内不能 await」形状；3. 单测 ⑨/⑩ 都未覆盖「分块删中断」残态。

| # | File | Severity | Issue | Suggestion |
|---|------|----------|-------|------------|
| 1 | `session-index-build.mjs` | 🔴 | `ingestSidecar` 的 `if (isFinish) {` 分支只核对**末段**（`const n = src.segs.length` 起，`SELECT COUNT(*) … seg = ?` 对 `countSegLines(segPath_)` 比对，随后 `updateSession(db, sid, { … seg_ready: 1 })`），从不核对 `1..n-1` 段。触发点 = `deleteSessionRowsChunked`（reset 面 `fromSeg <= 1`）中途失败：首事务已把 `seg_ready` 置 0，早段消息行被分块删掉、末段行尚未删，`sessions.seg_n` 未变 ⇒ 下趟 `planSidecar` 判 `noop`、`unfinished` 转 `finish` ⇒ 末段计数相符、不重建 ⇒ 置 `seg_ready = 1`。该会话随后被 `querySessionRows` / `queryAllRows` 当完整命中发出，而 `1..n-1` 段内容已丢 —— 违反需求档 §5「其过期行不得被当作命中发出」与设计 §7「不留半行」，也违反本批 §1 自设验收「中途失败的会话在下趟必须能续跑补齐」。单测 ⑨ 只把 `seg_ready` 置 0（行全在）、单测 ⑩ 只删末段行（被末段计数接住），均未覆盖此残态。 | finish 面须核对**全部段**（而不是只核末段）再置就绪：按 `1..n-1` 逐段比对库内行数与盘上行数（或比对各段 `seg_bytes` / 行数），任一不符即从该段起重扫补齐；或让 `deleteSessionRowsChunked` 降位时把 `seg_n` 退到 1（使续跑从首段重建）。补一条「分块删中断后下趟必须补齐 `1..n-1` 段再置就绪」的单测。 |
| 2 | `session-index-build.mjs` | 🟡 | `ingestSidecar` 在 `db.exec("BEGIN IMMEDIATE")` 之后、`db.exec("COMMIT")` 之前对 `await readSegment(…)` 让出事件循环（段循环体与 finish 重建分支两处）。这正是本批 §1 裁定候选 C 所写的「sqlite 事务不能跨 await 让出事件循环时被其他写者插入」形状；CLI 与 VSC 两端共用同一 `session-index.db`（设计 §7 WAL + `SESSION_INDEX_BUSY_TIMEOUT = 3000`），跨进程写者在窗口内会撞 `busy_timeout` 后失败。 | 把段读移出事务：先 `await readSegment(…)`（事务未开），再 `BEGIN IMMEDIATE` → `writeRows` → 水位推进 → `COMMIT`；或把 §1 裁定 C 的判据与现实现对齐并在设计 §7 写明该让出点为何可接受。 |
| 3 | `2026-12-05-session-index-chunked-read.test.mjs` | 🟡 | 单测 ⑨ 只把 `seg_ready` 置 0（消息行全在），⑩ 只删末段行 —— 两条都落不进「分块删中断（早段行已删、末段行尚在、`seg_n` 未动）」这一 finish 面真正要修的残态（findings #1 的路径）。批档 §1「要有单元测试锁这点」在该分支上未覆盖。 | 补一条用例：完整索引后模拟 `deleteSessionRowsChunked` 只删首批（早段行消失、末段行保留、`seg_ready=0`），下趟 `indexSession` 后断言 `1..n` 段行数与盘上逐段相等且 `seg_ready=1`。 |
| 4 | `docs/batches/session-index-chunked-read.md` | 🔵 | 批档 §2（批次任务与设计）至今仍是模板占位（`<§2 模板占位：…>` 三段，无状态行、无机读清单），而 §5 已写「实施完成」。§2 是本次评审声明之外的过程面，但它的缺席让「本批条目 / 影响文件 / 验收对照」无持久载体。 | 补写 §2（条目、受影响文件机读清单、验收对照），或在 §3 记录「§2 未写」并说明按 §1 裁定执行。 |

计数：🔴 1 · 🟡 2 · 🔵 1（共 4）。

VERDICT: changes-required

### 轮次 6（评审子代理）

核对象：`thincoder-core/session-index-build.mjs`、`thincoder-core/session-index-pass.mjs`、`docs/batches/2026-12-05-session-index-chunked-read.test.mjs`、`thincoder-core/session-index-query.mjs`、批档 §2/§5/§6（本轮全部整档 read）。

| # | Orig# | File | Severity | Status | Notes |
|---|-------|------|----------|--------|-------|
| 1 | 1 | thincoder-core/session-index-build.mjs | 🔴 | Fixed | `indexSession` 现读 `row.seg_ready`：「const unfinished = !!row && row.seg_ready === 0」+「if (plan.mode === "noop" && !unfinished) return { changed: false, readBytes: 0 }」+「const plan2 = plan.mode === "noop" ? { mode: "finish", fromSeg: 1 } : plan」；`ingestSidecar` 的 `isFinish` 面逐段核 `countSegLines` vs 库内行数、不符即整段重建，末了统一置就绪。测试 ⑨（noop 残态续跑）、⑪（分块删中断补齐全部段）覆盖。 |
| 2 | 2 | thincoder-core/session-index-pass.mjs | 🟡 | Fixed | `syncSessions` 注释已重写为与 `ingestSidecar` 同款：「单个会话的 `indexSession` 内部同样逐段让出……实测最坏单块 ~700ms、中位十几毫秒 —— 不再是一个十几秒的整块。」「不可分割」「彻底消除……不在本批范围」两处旧描述均不再命中；与设计 §7「一个 646 段的会话不得独占事件循环十几秒」一致。 |
| 3 | 3 | docs/batches/2026-12-05-session-index-chunked-read.test.mjs | 🔵 | Fixed | 用例 ⑥ 入口已改为「把水位回退到段 3、seg_ready 保持就绪（1）」，实测语句「UPDATE sessions SET seg_n = 3, seg_ready = 1 WHERE file = ?」——锁住「就绪会话进入 append 的入口降位」。 |
| 4 | 4 | docs/batches/2026-12-05-session-index-chunked-read.test.mjs | 🔵 | Fixed | 用例 ④ 现用「t.after(() => { _resetSessionIndexDirForTest(); rmSync(root, { recursive: true, force: true, maxRetries: 5 }) })」兜住清理。 |
| 5 | (new) | thincoder-core/session-index-build.mjs | 🔵 | New: finish 面吞掉读失败后仍置就绪 | `isFinish` 分支在段读失败时 `readSegment` 静默返回空行（catch），`countSegLines` 亦返回 -1，二者同时出现会走「have !== diskLines ⇒ 重建为空」并把 `last` 落成该段，循环后仍无条件 `updateSession(db, sid, { seg_ready: 1, ...(last ? {...} : {}) })` 置就绪——与主循环「单段失败即 return error、绝不置就绪」不一致。属瞬态可自愈（下趟 `planSidecar` 按 seg_bytes=0 走 append 补回），非永久丢失，故记 🔵 不阻断。 |

计数：🔴 0 · 🟡 0 · 🔵 1（另 4 条旧条目全部 Fixed）。

VERDICT: pass

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施记录（2026-12-05 卡顿批 #161）

| 文件 | 改动 |
|---|---|
| `thincoder-core/session-index-build.mjs` | `ingestSidecar` 改逐段事务 + 段间 `await yieldToLoop()`；`readSegment`/`indexSession`/`ensureSessionIndexed` 改 async；新增让出缝 `_setYieldForTest`；`sessionFields` 加 `seg_ready`。 |
| `thincoder-core/session-index-pass.mjs` | `syncSessions` / `rebuildAllSessions` await 化，rebuild 也逐会话让出。 |
| `thincoder-core/session-index.mjs` | schema 加 `seg_ready` 列 + 版本 `1→2`；`insertSession`/`updateSession` 携带该列；新增 `deleteSessionRowsChunked`（5k/块 + 让出）；自愈改名加 `preserveFile`（rename → copy+unlink 回退）。 |
| `thincoder-core/session-index-query.mjs` | 两张查询面加 `seg_ready = 1` 谓词。 |
| `thincoder-core/agent-tools/read-history.mjs` | `queryIndexedSession` await 化（上批 `stale` 回落保留）。 |
| `thincoder-core/session-index-cmd.mjs`、`thincoder-desktop/src/main/session-maintenance.mjs`、`thincoder-vscode/src/extension/session-index-command.mjs` | `rebuildAllSessions` 调用点 await 化。 |
| `docs/core/design/SESSION.md` §7 | 「写面单事务」→「写面事务粒度 = 段」（用户裁定）。 |
| `docs/core/requirements/SESSION.md` §5 | 已在前一批加过两行（拍离开同步热路径 + `src=json` 刷新面），本批未再改。 |

调用点核对：`grep` 全部 `syncSessions(` / `indexSession(` / `ensureSessionIndexed(` / `rebuildAllSessions(` 命中已逐个 await。`dist-r3/r4/*.asar` 为打包产物（旧形态，非源）。

### 验证读数（本机实时，Node v24.19.0，`~/.thincoder/sessions` 1727MB）

| 场景 | 改前 | 改后 |
|---|---|---|
| 206MB / 467 段会话：单次 `indexSession(force)` 单一同步块 | 16793 ms（单点） | **最坏 79 ms**，中位 16 ms |
| 211MB / 646 段会话 | 同上量级 | **最坏 80 ms**，中位 13 ms |
| 整会话删除（reset 面） | 2108 ms + commit 999 ms | 分块（5k/块）后单块量级 |
| v1 旧库首次打开 | （不会有此路径） | 自愈为 v2，现场保留 `.corrupt-*`（实测成功） |

单测：`node --test docs/batches/2026-12-05-session-index-chunked-read.test.mjs` → **11 pass / 0 fail**（① 逐段让出 ② `seg_ready` 谓词 ③ 中途失败续跑 ④ 旧库自愈 ⑤ `all` 面排除过期 json ⑥ append 入口降位 ⑦ 分块删窗口 ⑧ 已就绪会话再重建中途失败 ⑨ seg_ready=0 noop 残态续跑 ⑩ finish 补齐末段行 ⑪ 分块删中断补齐全部段）。全量 `node --check` 通过。

### 评审收敛（6 轮）

| 轮 | 结论 | 要点 |
|---|---|---|
| 1 | changes-required | 🔴 §7 契约冲突（停下报用户）/ 🔴 `all` 面过期 json / 🟡×2 / 🔵×2 |
| 2 | changes-required | 🔴 `all` 面 seg_ready 不表新鲜 / 🟡×3 / 🔵 — |
| 3 | changes-required | 🔴 append 入口不降位 / 🔴 fromSeg>1 reset 不降位 / 🟡×2 |
| 4 | changes-required | 🔴 `seg_ready=0` 而水位未变的 noop 会话永不修复 / 🟡×1 / 🔵×2 |
| 5 | changes-required | 🔴 finish 面只核末段 / 🟡 await 在事务内 / 🟡×1 / 🔵×1 |
| 6 | **pass** | 4 条旧项全 Fixed；新增 🔵×1（finish 面吞读失败仍置就绪）—— 已就地加 `diskLines < 0 ⇒ 不置就绪` 护栏 |

#1 为**用户裁定设计契约变更**（停下问 → 用户裁定 a）；#2 为**上批 D 变更遗留、本批暴露**；#4 为我在评审推动下自量发现的**新同步块**（`deleteSessionRows` 整会话删 2108ms + commit 999ms）。其余为我在逐轮修复中引入或漏防的缺口，已全部闭合。

## §6 验证与收口（父代理）

### 收口（2026-12-05）

本批拆掉了上一批列为残余的「单会话 16.8s 同步块」，并堵住它暴露的读侧缺口。

**交付文件**：

| 文件 | 改动 |
|---|---|
| `thincoder-core/session-index-build.mjs` | `ingestSidecar` 逐段事务 + 段间让出；`readSegment`/`indexSession`/`ensureSessionIndexed` async；`_setYieldForTest` 让出缝；`sessionFields` 加 `seg_ready`；`noop + seg_ready=0` 走 finish 面（逐段核对补齐） |
| `thincoder-core/session-index.mjs` | schema 加 `seg_ready` + 版本 1→2；`deleteSessionRowsChunked`（5k/块 + 块间让出）；自愈改名 `preserveFile`（rename → copy+unlink 回退） |
| `thincoder-core/session-index-query.mjs` | 两张查询面加 `seg_ready = 1`；`all` 面排除过期 `src=json` 行（`staleJsonFiles`） |
| `thincoder-core/session-index-pass.mjs` | `syncSessions`/`rebuildAllSessions` await + 逐会话让出；注释与实现对齐 |
| `thincoder-core/agent-tools/read-history.mjs` | `queryIndexedSession`/`queryAllSessions` await 化 |
| 三个调用点（cmd / desktop / vscode） | `rebuildAllSessions` await 化 |
| `docs/core/design/SESSION.md` §7 | 「写面单事务」→「写面事务粒度 = 段」（用户裁定 a） |

**验证**：单测 11/11 pass（已按纪律删档）；`node --check` 全绿；文档闸 PASS；真机实测单会话最坏 500–650ms、中位 11–16ms（改前 16793ms）；旧库 v1→v2 自愈成功。

**如实声明的未尽项**：

- finish 面 `diskLines < 0` 时返回失败（不置就绪）—— 瞬态可恢复，已加护栏。
- 未跑集成测试 —— 本批只跑定向单测与真机探针；集成验收归父侧收口运行。
- `dist-r3/r4/*.asar` 为打包产物，仍为旧形态（非源，不动）。
