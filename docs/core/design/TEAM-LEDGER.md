# 团队台账客户端（TEAM-LEDGER）· 设计

> 服务机制 = `docs/server/design/ledger/LEDGER.md`；登录 = `TEAM.md`；本机账 = `LEDGER.md`。
> 相邻设计档：`LEDGER.md` 的六动作与 `TEAM.md` 的 team.token。对齐 = 两账以 `uid` 关联、当前仓自动派生。
> 勘察证据：已读 team_ledger 参数、登录门、repo 派生与子代理变体。相关 = 当前服务端一本账。

## 1. 工具

team_ledger 支持 query/count/add/update/close/sync。query/count 可用 scope/status/owner；写动作使用当前 title/detail/owner/uid/status 参数（`uid` = 行身份，UUIDv7 文本形——跨机唯一，与本机台账 `uid` 同形）。

返回服务端行与 total。depth>0 只读 query/count；主 agent 才可写（sync 同写面——主 agent 专属）。

`sync` 是**双向对账**：推（本机账较新或团队端还没有该 `uid` 的行 ⇒ 逐行上送，服务端按 `uid` upsert）＋ 拉（团队端较新或本机还没有该 `uid` 的行 ⇒ 落回本机账）。`uid` 是两账行关联键：同 `uid` 重复上送改的是**同一行**，不建第二行。**冲突口径 = `updated_at` 较新者胜，相等则两侧都不动**（两侧时间戳同为 ISO 串，可直比）；这条规则让重跑幂等。

`includeArchived` 管推的范围：**自动面恒推六态全量**（团队账是本机账的镜像，归档行也是账的一部分——只推未决四态会让「账上全是归档行」的项目静默同步 0 条）；**显式 `sync` 默认只推未决四态**，需要全量请传 `includeArchived:true`。拉恒不分状态（团队端把某行归档了，是本机必须跟随的真实状态变化）。

**内容指纹（主判据）**：两侧各存一列 `content_hash`（md5），口径 = `status` ⧺ `title` ⧺ `detail`（本机侧 `evidence`）⧺ `closedAt`（本机侧 `closed_at`），NUL 分隔。**指纹相等即判定「无事可做」，直接跳过**，不再逐字段比对、也不发写请求。

这是每 60 秒一轮里真正省下来的那一步（客户端多、行数大时，服务端不必反复复核内容不变的行）；指纹不同才轮到 `updated_at` 比新。它是变更检测指纹而非安全哈希：碰撞的代价只是「偶发跳过一次本该做的同步」，任一侧内容再变即被捞出。

口径住 `thincoder-core/ledger-content-hash.mjs`，服务端有一份**字面同源**的实现（`thincoder-server/src/ledger/content-hash.mjs`）——这是跨仓协议，改口径必须同时改两边。旧行 `content_hash` 为 NULL 时，按该行内容**当场算指纹再比**（与列值比对等价，不是另一条逐字段比对臂），并在写面开库 / 拉取落行时把列值补写。

**同步是自动的**（2026-12-08 用户裁定），三个触发点，都住 `team-sync-auto.mjs`：

- **写后触发**：本机账每次写成功后去抖 1.5s 跑一轮，**不阻塞**调用方（账写已提交，同步失败不该让用户的账写不下去）；
- **定时对账**：会话装配时启动 `setInterval`（unref，不阻进程退出），周期 `AUTO_SYNC_INTERVAL_MS`（60s）跑一轮——这是「服务器端有新的台账也要拉到本地」的载体；
- **显式**：`team_ledger({action:"sync"})` 仍在，与自动面共用同一个 `runSync`。

五道纪律：**未登录零网络**（`teamStatus().loggedIn` 是唯一门，未登录时写后触发与定时器都直接返回，本机账独立运行）；**失败不阻塞但有出口**（抛错与**逐行失败**（团队端 400 非法迁移 / uid 属别仓 / 证据超长）都向 stderr 印一行 `[team-sync]` 告警，同一句话不重复刷屏、全成后清掉；账写照常，下一轮或下一次写自动重试，幂等所以重跑无副作用）；**整仓级拒绝即中止**（无写权 `403` ∥ 该仓未登记 `400` 一旦确认，仓内其余行填同一原因并不再发请求——这些拒绝对每一行都成立，逐行重试没有信息价值；判据见 `isRepoLevelError`，行级 400 不中止）；**同项目单飞**（键 = 解析后的**项目根**，定时器与写后触发两条入口不会并发跑同一本账）；**定时器按 `cwd` 登记**（`startAutoSync` 幂等）。

**运行面闸门（默认关）**：写后触发挂在核的写函数上（`ledger-cmd.mjs` / `ledger-write-ops.mjs` / `ledger-close.mjs` 三处写入面），但 `notifyLedgerWrite` 在运行面未开时直接返回——连登录态都不读。开门只有一条路：装配时 `startAutoSync` 把闸打开（核装配尾 ∥ VSCode `hydrateRun` 尾）。这条设计的理由是测试面：核的写函数被全部单元 / 集成测试共用，若默认开，任何带 `team.token` 的机器跑一遍测试就等于对着真实团队账写一遍。

**装配面在核里**（2026-12-08 用户裁定「放核里」）：`thincoder-core/agent/assemble.mjs` 的装配尾调一次 `startAutoSync(cwd)`——CLI、桌面、服务端沙盒里的成员 agent 都经这一处装配，因此**三端一起生效**。注入缝 = `deps.autoSync`（缺省动态 import 核单源），测试面注入空实现即零网络。

VSCode 自建装配面（`hydrateRun` 不走核装配），在 `thincoder-vscode/src/agent/setup.mjs` 的 `hydrateRun` 尾部单独接一次，仅顶层会话（`depth === 0`）。

**登记键是 `cwd`**，不是解析后的项目根：同一目录重复装配是空操作，但**不同目录各留一个定时器**，且生产面没有注销口（只有测试用的 `_resetAutoSyncForTest`）。长驻的 extension host 里开过的每个项目目录都会留下一个常驻 60 秒定时器，直到进程退出——这是当前形态的已知边界。

**分发边界**：服务端沙盒里的成员 agent 也走核装配，但它的核来自**镜像内的包**（`core-run.mjs` 的 `loadCore()` 动态 import `/opt/thincoder/app/node_modules/@thincoder/core`），不是工作树。所以那一端要等 `@thincoder/core` 发版并重建镜像后才真正开始对账——代码层接线已就位。

**装配时未登录、之后才登录**：装配那一次 `startAutoSync` 返回 `false`（不装定时器），但运行面闸已打开。补装入口按端不同——**核装配面**（CLI ∕ 桌面 ∥ 服务端成员 agent，一会话装配一次）以**下一次本机账写**为补装入口；**VSCode 每轮装配**（`hydrateRun` 每次 run 都走），下一轮即补装。两端都不必重开会话。

VSCode 侧的注入缝 = `opts.autoSync`（与核 `deps.autoSync` 同形；缺省动态 import 核单源），测试面注入空实现即零网络。

字段映射：本机 `title` → 团队 `title`、本机 `status` → 团队 `status`、本机 `uid` → 团队 `uid`、本机 `evidence` → 团队 `detail`。本机 `executor` 不投影——团队账 `owner` 缺省 = 同步执行者（见 §4）。本机 `evidence` 无写上限而团队 `detail` ≤4000：超长的本机行落 `failed` 并在回执点名长度原因。

## 2. 仓身份

从当前项目根经 git 取 remote.origin.url 原文并上送，由服务端归一。无 git 或无 origin 时明确失败，零请求。

工具没有 repo 选择参数；scope=repo 使用当前仓，scope=team 跨仓。

## 3. 登录与网络

teamStatus().loggedIn 是唯一登录门。未登录零网络并提示，本机账不受影响。

请求使用 team.server 当前 client ledger 端点、Bearer team.token 和当前超时。401 提示重新登录；不可达明确失败，无离线缓存或旧值回读。

自动同步面对这两条失败走的是**同一条语义**，只是不把失败抛给用户：401 / 不可达向 stderr 印一行 `[team-sync]` 告警（同一错误不重复刷屏、成功后清掉），账写照常返回成功，下一轮或下一次写重试——不排队、不落盘缓存、不回读旧值。

## 4. 边界

不 import 本机 ledger 的**日常操作**实现（写入面仍走工具）；跨账面收在 `team-ledger.mjs`（推）与 `team-ledger-pull.mjs`（拉）两处，由 `team-sync-auto.mjs` 编排。两账以 `uid` 关联。控制台维护面由 server 文档负责，端侧不另建平行面板。

**拉是机器写入，不重跑用户写门**：本机账的用户写门（迁移表 / 退回须携 `evidence` 理由 / `task_book` 指针写门）是「人改账」的规则；团队行是较新事实，覆盖本地旧值是同步的本义。但 **DDL 的 `task_book` 咬合 CHECK 绕不过**：团队账没有 `task_book` 列，团队行是 `在途` / `待核销` 而本机该行没有指针时，落 `待讨论` 并在回执 `note` 点名原因——**不伪造指针**（伪造的指针 resolve 不到，会变成一条永远悬空的死指针）。

**`kind` 缺省**：本机 `kind` 是 NOT NULL 二枚举、团队账没有该列；拉新行取 `tech_todo` 并在回执点名，既有行保留现值。

**同边集 ≠ 同副作用条件**：团队账的状态机与本机账同边集，但团队账无 `evidence` / `task_book` 列——本机账那条「退回 `待讨论` 须携本机 `evidence` 理由」「在途/待核销须携 `task_book`」的副作用条件不搬到团队账，团队账只判状态边本身。同步撞上团队账既有行（同 uid）时，该行仍受团队账自己的状态机约束：归档行（`已核销`/`已废弃`）再改 ⇒ 该行落 `failed`，不复活终态。

**负责人不投影**：本机账的归属字段是 `executor`，团队账的负责人字段是 `owner`——两者语义不同（前者是会话/执行者，后者是统一用户名键），`sync` 不把 `executor` 写进 `owner`；团队账既有行对省略的 `owner` 保留行现值（上送绝不改写他人已设的负责人）。

**仓身份（一仓多项目）**：`sync` 按当前项目根派生的 git 源上送（`deriveRepo`）；团队账按 git 源分账，不按本机项目目录分账。一个 git 仓套多个本机项目、或多个目录 clone 同一 git 源时，它们的行都落到团队账的同一仓——记账单位是 git 源。

## 5. 验证

验证六动作、只读变体、repo 派生、无 origin、未登录零请求、401、网络失败无缓存和两账以 uid 关联（推：上送与 upsert 幂等、别仓拒；拉：团队新行落本机、团队较新覆盖本机、本机较新不反拉；冲突相等则两侧不动）。

自动同步面另验：未登录时写后触发与定时器都零请求；同一项目同时只跑一轮；服务端不可达时本机写操作照常成功；拉到的团队 `在途` / `待核销` 行在本机无指针时落 `待讨论` 并点名（不伪造 `task_book`）。

内容指纹面：两侧对同一组四列算出**逐字相同**的值（跨仓协议）；指纹相等 ⇒ 一轮只发列表请求、零写；指纹不同才轮到 `updated_at` 比新；本机每条写路径（建 / 改 / 收口 / 回收 / 收口重锚）落笔后 `content_hash` 恒等于按该行内容算出的值；旧行 `content_hash` 为 NULL 时按内容当场算后仍能判相等。
