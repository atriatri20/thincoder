# 团队台账客户端（TEAM-LEDGER）· 设计

> 服务机制 = `docs/server/design/ledger/LEDGER.md`；登录 = `TEAM.md`；本机账 = `LEDGER.md`。
> 相邻设计档：`LEDGER.md` 的六动作与 `TEAM.md` 的 team.token。对齐 = 两账以 `uid` 关联、当前仓自动派生。
> 勘察证据：已读 team_ledger 参数、登录门、repo 派生与子代理变体。相关 = 当前服务端一本账。

## 1. 工具

team_ledger 支持 query/count/add/update/close/sync。query/count 可用 scope/status/owner；写动作使用当前 title/detail/owner/uid/status 参数（`uid` = 行身份，UUIDv7 文本形——跨机唯一，与本机台账 `uid` 同形）。

返回服务端行与 total。depth>0 只读 query/count；主 agent 才可写（sync 同写面——主 agent 专属）。

`sync` 读本机账当前项目的行，逐行上送团队账（本机账为源、团队账为同步目标）。上送携本机 `uid`——团队账行与本机账行同身份；同 uid 重复上送是对**同一行**的更新，不建第二行。`includeArchived` 控制是否含归档行。

字段映射：本机 `title` → 团队 `title`、本机 `status` → 团队 `status`、本机 `uid` → 团队 `uid`、本机 `evidence` → 团队 `detail`。本机 `executor` 不投影——团队账 `owner` 缺省 = 同步执行者（见 §4）。本机 `evidence` 无写上限而团队 `detail` ≤4000：超长的本机行落 `failed` 并在回执点名长度原因。

## 2. 仓身份

从当前项目根经 git 取 remote.origin.url 原文并上送，由服务端归一。无 git 或无 origin 时明确失败，零请求。

工具没有 repo 选择参数；scope=repo 使用当前仓，scope=team 跨仓。

## 3. 登录与网络

teamStatus().loggedIn 是唯一登录门。未登录零网络并提示，本机账不受影响。

请求使用 team.server 当前 client ledger 端点、Bearer team.token 和当前超时。401 提示重新登录；不可达明确失败，无离线缓存或旧值回读。

## 4. 边界

不 import 本机 ledger 的日常操作实现；两账以 `uid` 关联，同步是唯一显式的跨账动作（`sync`——读本机账当前项目行、逐行上送团队账，本机账为源）。控制台维护面由 server 文档负责，端侧不另建平行面板。

**同边集 ≠ 同副作用条件**：团队账的状态机与本机账同边集，但团队账无 `evidence` / `task_book` 列——本机账那条「退回 `待讨论` 须携本机 `evidence` 理由」「在途/待核销须携 `task_book`」的副作用条件不搬到团队账，团队账只判状态边本身。同步撞上团队账既有行（同 uid）时，该行仍受团队账自己的状态机约束：归档行（`已核销`/`已废弃`）再改 ⇒ 该行落 `failed`，不复活终态。

**负责人不投影**：本机账的归属字段是 `executor`，团队账的负责人字段是 `owner`——两者语义不同（前者是会话/执行者，后者是统一用户名键），`sync` 不把 `executor` 写进 `owner`；团队账既有行对省略的 `owner` 保留行现值（上送绝不改写他人已设的负责人）。

**仓身份（一仓多项目）**：`sync` 按当前项目根派生的 git 源上送（`deriveRepo`）；团队账按 git 源分账，不按本机项目目录分账。一个 git 仓套多个本机项目、或多个目录 clone 同一 git 源时，它们的行都落到团队账的同一仓——记账单位是 git 源。

## 5. 验证

验证六动作、只读变体、repo 派生、无 origin、未登录零请求、401、网络失败无缓存和两账以 uid 关联（sync 上送、upsert 幂等、别仓拒）。
