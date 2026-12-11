# 2026-12-11 · 两账字段定义一致化
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-11 · 来源 = 用户报出 `D:\repos` 会话每几分钟刷一条 `[team-sync] 正文超长` 告警；排查后裁定「把 server 和客户端的字段定义一致化，server 端参考客户端」。
> 台账 = #215「两账字段定义一致化：团队账去掉客户端没有的长度上限」（— · 归批）。前情 = #214（同步告警按故障段出声）把这条超时报错从噪音变成了一次可读的出声，暴露出两账字段定义不一致这个根因。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-11
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 647671e3342b4b0e1f43030eb990cc652602ea42
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**裁定（用户 2026-12-11）**：把服务端与客户端的台账字段定义一致化，**server 端参考客户端**。起因是 `D:\repos` 会话每几分钟刷一条 `[team-sync] 正文超长（≤ 4000 字符；实长 4883）`——#214 把它从噪音变成一次可读的出声，随即暴露出这条根因：本机合法行，团队侧必拒。

**逐字段普查结论**（三路并查：客户端 `ledger-tools.mjs` 写面 ∥ 服务端 `items.mjs` 归一面 ∥ 两份设计档 ∥ 两侧 DDL）——六态词表 ∥ 迁移表边集 ∥ 指纹口径 ∥ 行身份 `uid` ∥ 空值语义**均已对齐**；唯两条长度上限分歧，且都是「客户端无、服务端有」：`title ≤200` ∥ `detail ≤4000`。

**判据（F2-7：说不出场景的分支要删）**：拆不拆一条门，看客户端有没有等价拒点。`title`/`detail` 两条客户端无等价拒点 ⇒ 拆；`owner` 形校验、`status` 枚举、迁移表、终态门客户端都有等价物 ⇒ 留。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**修法（三件，按 F5-2 次序）**：

1. `thincoder-server/src/ledger/items.mjs` —— 删 `TITLE_MAX` ∥ `DETAIL_MAX` 两个 export 常量与 `normalizeTitle` ∥ `normalizeDetail` 里那两条长度分支；**空值语义逐字不动**（`title` trim 非空否则 400 ∥ `detail` 缺省/`null`/空串 ⇒ `null`）。改后 `detail` 归一 = 纯 String 化。
2. `thincoder-core/team-ledger.mjs` —— 删 `DETAIL_MAX_HINT` 常量与 `pushRow` catch 里那支「超团队 detail 上限」的回执追注。该支**只可能因已不存在的门而触发**（服务端不再有那条拒），留着就是死文案；失败仍走通用 why 路径，不静默。
3. 设计档两处抄写面同轮改：`docs/server/design/ledger/LEDGER.md` §1 的列长描述 ∥ `ddl-v28.mjs` 表内 `-- 标题（≤200）` `-- 正文（≤4000）` 两行注释（注释属代码、随改）；`docs/core/design/TEAM-LEDGER.md` §1 末「本机 evidence 无写上限而团队 detail ≤4000」那句改为「两账内容列均无长度上限」。

**为什么留 body 上限不动**：`MAX_BODY_BYTES = 32 MiB`（`gateway/server.mjs`）是传输层防滥用，不是字段定义；4883 字离它差四个数量级。拆字段上限不牵它。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-server/src/ledger/items.mjs | 改前 406 行，删两常量 + 两分支 ⇒ 不越 500 设计时线，不拆 |
| thincoder-core/team-ledger.mjs | 改前 505 行，删常量 + 一支追注 ⇒ 净减，不拆 |
| thincoder-server/src/store/migrations/ddl-v28.mjs | 改前 53 行，仅改两行注释 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `thincoder-core/prompts/knowledge/tool-team-ledger.md` §`add` 条：「`add`：`title` 必填（非空白，≤200），`detail`（≤4000），`owner`（默认 = 你自己）。」——模型可见面仍宣称两道已撤的门，与本轮改动后的 `normalizeTitle` / `normalizeDetail`（`items.mjs`）直接矛盾 |
| 2 | 🟡 | New | `thincoder-core/team-ledger.mjs` `isRepoLevelError` 头注：「其余 400（非法状态迁移、正文超长、uid 形非法）是**行级**」——「正文超长」这支已随门撤除 |
| 3 | 🟡 | New | `thincoder-core/team-sync-auto.mjs` 注释：「只印抛错会把「团队端 400 非法迁移 / uid 属别仓 / 证据超长」这类静默掉」——同为已撤门的残留 |
| 4 | 🟡 | New | `docs/core/design/TEAM-LEDGER.md` §1 失败出声条与整仓级中止条各以「正文超长」为例（两处），与本档 §1 新增的「内容列无长度上限」同档并存 |
| 5 | 🔵 | New | `ddl-v28.mjs` 把 v20 已发布段的 DDL 注释改写成当前口径（`CREATE_V28` 内两行）；`docs/server/design/store/STORE.md` §1「迁移不可改写历史语义」 |

**计数**：🔴 1 ∥ 🟡 3 ∥ 🔵 1（合计 5）。

VERDICT: changes-required

### 轮次 2（主 agent）

### 轮次 2（主 agent）

轮次 1 五条逐条核实后处置（🔴 0 ∥ 🟡 0 ∥ 🔵 0 遗留）：

| # | 严重度 | 处置 | 证据 |
|---|---|---|---|
| 1 | 🔴 | **Fixed（现状已追平）** | `prompts/knowledge/tool-team-ledger.md` L8 现为「`add`：`title` 必填（非空白），`detail`（可空）……内容列无长度上限（两账同口径）」——轮次 1 报的是修改前的字节；本批 §5 已记该档为首轮漏扫、用户追问后补修 |
| 2 | 🟡 | **Fixed** | `team-ledger.mjs` `isRepoLevelError` 头注改为「其余 400（非法状态迁移、uid 形非法、uid 属别仓）是**行级**」，并补一行说明「正文超长」曾是本项一例、该门已撤 |
| 3 | 🟡 | **Fixed** | `team-sync-auto.mjs` 逐行失败注改为「团队端 400 非法迁移 / uid 形非法 / uid 属别仓」——「证据超长」换成仍成立的例 |
| 4 | 🟡 | **Fixed** | `TEAM-LEDGER.md` §1 两处（失败出声条 ∥ 整仓级中止条）各换成「非法状态迁移 / uid 形非法 / uid 属别仓」，与本档 §1「内容列无长度上限」不再互相打脸 |
| 5 | 🔵 | **Fixed（采评审给的第二选项）** | `ddl-v28.mjs` 两行注释不再提旧数字，改为指向承载面（`v20` 段注释 ∥ 两份设计档）——迁移段只记当时语义，当前口径住应用层与设计档 |

**为何 #2/#3/#4 换例而不是删例**：删掉会让「行级 400」失去例子，读者反而不知道还剩哪些；换成**仍成立**的三项（非法状态迁移 ∥ uid 形非法 ∥ uid 属别仓，三者都在服务端 `items.mjs` 的真拒路径上）。

**复扫**：`正文超长|证据超长` 递归全仓只剩 `team-ledger.mjs:331` 那句刻意保留的历史说明（「曾是本项的一例」），非残留。

**验证**：`node --test`（#215 单测 ∥ `batch-gates-ledger` ∥ `ledger-close-proof`）→ **tests 14 ∥ pass 14 ∥ fail 0**；`doc_check --mode gate`（四档）**PASS**；三份 .mjs 逐份 `Syntax: OK`。

结论：通过

## §4 用户批准（主 agent）

**验证（实测）**：定向单测 **6 pass / 0 fail**（T1 = 4883 字 detail 原样落库 ∥ T2 = 500 字标题 ∥ T3/T4 = 空值语义未被连带改动 ∥ T5 = 该留的四道门仍拒 ∥ T6 = 两端同合法）∥ 服务端既有回归 `ledger-state-machine.test.mjs` **10 pass / 0 fail** ∥ 全仓复扫 `TITLE_MAX|DETAIL_MAX|超长|at most 200|at most 4000` **零命中** ∥ 前端 `public/*ledger*.mjs` 无残留长度限制（零命中）∥ 三份 .mjs 逐份 `Syntax: OK`。

需求层**无需改**（核过）：服务端需求目录零命中，core 台账需求只列字段名不列阈值——两条上限当初只写在设计层 ∥ DDL 注释 ∥ 工具 schema 描述三处，本批全改完。

未跑全量集成——not integration-test verified。

**实施记录**：改动面 5 档 —— `thincoder-server/src/ledger/items.mjs`（删两常量 + 两分支，两个归一函数各补「无长度上限」理由注）∥ `thincoder-core/team-ledger.mjs`（删 `DETAIL_MAX_HINT` 与超长追注支；**schema 描述 4 处** `at most 200/4000 characters` → `no length cap`——模型可见面，扩族才扫出）∥ `ddl-v28.mjs`（两行注释）∥ 设计档 `TEAM-LEDGER.md` §1 ∥ `docs/server/design/ledger/LEDGER.md` §1。

实施中四次失误、都已修、如实记：① `edit` 内容条目传空 `new_string` 被拒（删两常量改走行号）——同形错误本会话第四次。② 新注释里写了反引号（`` `evidence` ``），而它落在 DDL 的模板字符串里，**把模板提前终止**——`Syntax: FAILED` 当场报出，去反引号即愈。③ 单测 import 写成 `../src/...`（该档在 `docs/batches/`，到服务端源码须退两级），首跑 `ERR_MODULE_NOT_FOUND` 即修。④ `write` 与 `node --test` 的 cwd 都落在工作区根，两次 `Could not find` 后改绝对路径跑通。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**为什么是「拆服务端」而不是「给客户端加上限」**：裁定原话「server 端参考客户端」。方向反过来会改坏现有行为——本机账的 `evidence` 是**追加**语义（每次写 `旧｜新`），一条行经几批累加轻易过 4000；给它加 4000 帽等于当场拒掉一批合法写入，还得先改需求层。撤服务端那两道则只影响「本机合法但团队拒」这一类行，正是本批要修的。

**拆与不拆的界线**（F2-7：说不出场景的分支要删）：只拆**客户端没有等价拒点**的两条（`title ≤200` ∥ `detail ≤4000`）；客户端**有**等价物的四条一律留——`owner` 形校验（`normalizeOwner` ∥ 用户名键 ∥ 不要求现存账号）、`status` 六态枚举、迁移表、终态门。传输层 `MAX_BODY_BYTES = 32 MiB` 是防滥用、不是字段定义，4883 字离它差四个数量级，不动。

**一处连带修掉的死文案**：`team-ledger.mjs` 的 `pushRow` catch 里原本有一支「超团队 detail 上限」的追注，只在服务端有那道门时才可能触发。门撤了它就成了永远走不到的分支，连同 `DETAIL_MAX_HINT` 常量一并删；失败仍走通用 why 路径（服务端人话原样透传），不静默。schema 描述里 4 处 `at most 200/4000 characters` 同改为 `no length cap`——那是模型可见面，留着就是说谎。

**未处置、报出**：那条 4883 字的行本身没动（属用户账数据，不是代码面）。撤门后它下一轮同步会自动推过去，无需人工干预——但这一点未实测（`D:\repos` 是工作区不是项目根，本机拿不到那个仓的账）。

**用户追问后补扫出的两处漏点（2026-12-11 · 已修）**：用户问「这个 prompt 文件是不是还在宣称有两道门」——属实，#215 首轮扫描漏了两处：

① `thincoder-core/prompts/knowledge/tool-team-ledger.md` L8（**模型可见面**——最重的一处）：`add` 条目仍写「`title` 必填（非空白，≤200），`detail`（≤4000）」。已改为「`title` 必填（非空白），`detail`（可空）……内容列无长度上限（两账同口径）」。
② `thincoder-server/src/store/migrations/ddl-v12-v20.mjs` L260–261（v20 建表段表内注释）：「标题（≤200——应用层校验）∥ 正文/说明（≤4000）」——结构单源 `store/STORE.md` 对这两个数字**零命中**（已核），即它们是自行复制的语义副本；门已撤，注释成假话。已改为「建表时的应用层校验 ≤200 已于 2026-12-11 撤除，见 v28 段」。**不动 v20 段的结构本身**（append-only 迁移链，SQLite 不比对 DDL 文本、只看 `user_version`，注释对 SQL 语义零影响）。

**为何首轮漏扫**：我当时用的 glob 是 `*.md`（只匹配一层），而该档在 `prompts/knowledge/` 下两层 ⇒ 报「零命中」是**扫描姿势错误**，不是真的干净。复扫改 `**/*.{md,mjs}` 递归形后命中。这是本会话第二次栽在非递归 glob 上。

**复扫与验证**：`TITLE_MAX|DETAIL_MAX|at most 200|at most 4000|≤200——应用层|正文/说明（≤4000` 递归复扫**零残留**（余下命中全是别家：`batch.mjs` 的 200 lines 是批档读窗 ∥ `step.mjs` 的 `STEP_TITLE_MAX=60` 是分叉步标题）∥ `doc_check --mode gate` **PASS** ∥ 服务端回归 `ledger-state-machine.test.mjs` 首轮已跑 10/10（本次两改均为文案/注释，零逻辑）。

## §6 验证与收口（父代理）

**改了什么**：撤团队账两道长度门，使两账字段定义一致（server 参考客户端）。`items.mjs` 删 `TITLE_MAX` ∥ `DETAIL_MAX` 两常量与两条 400 拒分支（**空值语义逐字未动**）∥ `team-ledger.mjs` 删 `DETAIL_MAX_HINT` 与那支永不触发的追注 ∥ 抄写面五处同轮（两份设计档 ∥ `ddl-v28` ∥ `ddl-v12-v20` 表内注释 ∥ 工具 schema 描述 ∥ `prompts/knowledge/tool-team-ledger.md` 模型可见面）∥ 评审轮次 2 后补修三处「已撤门仍当活拒因举例」（`team-ledger.mjs` ∥ `team-sync-auto.mjs` ∥ `TEAM-LEDGER.md` 两处）。

**为什么**：本机账 `title` 只判非空 ∥ `evidence` 无上限，团队账却设 `≤200` ∥ `≤4000`——**投影比源更严**。后果是一条本机合法的超长行每轮上送都落 `failed`，且因内容不变 ⇒ 指纹不变 ⇒ 每轮重推同一行、每次同一条拒，**永远同步不过去**（用户报的那条 `[team-sync] 正文超长` 告警就是这么来的）。

**没做什么**：不动 `status` 枚举 ∥ 迁移表 ∥ 终态门 ∥ `owner` 形校验（客户端有等价拒点，拆了就是单边放宽）∥ 不动 `MAX_BODY_BYTES` 32 MiB（传输层防滥用，非字段定义）∥ 不动 v20 段**结构**（append-only，只改注释）。

**验证**：#215 单测 **6/6** ∥ `batch-gates-ledger` **6/6** ∥ `ledger-close-proof` 与上两档合跑 **tests 14 ∥ pass 14 ∥ fail 0** ∥ `doc_check --mode gate` **PASS** ∥ 递归复扫零残留 ∥ 三份 .mjs `Syntax: OK`。**未跑全量集成**（not integration-test verified——父侧收口轮是唯一集成面）。

**部署**：本轮改动已于 2026-12-11 装箱生效并验到容器内源码——箱上 `10.0.0.5` HEAD `3d6fefc4` ∥ 镜像 `0c096625146f` ∥ 容器内 `TITLE_MAX`/`DETAIL_MAX` 命中 **0** ∥ `normalizeDetail` 只剩四行纯 String 化 ∥ 在册探针 4/4（`healthz=200` ∥ `client/me=401` ∥ `client/login=400` ∥ 负对照 `404`）。

**评审**：advisor 实例 #2 · 轮次 1 报 🔴1 ∥ 🟡3 ∥ 🔵1（VERDICT: changes-required）。轮次 2 逐条核实后全部处置（#1 现状已追平 ∥ #2/#3/#4 换活拒因 ∥ #5 采第二选项），验证 14/14。该实例另有一轮 16:16 的失败重跑（`criterion=stale`——被审目标在飞行中变更所致，非缺陷）。
