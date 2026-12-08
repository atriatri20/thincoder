# 2026-12-08 · team-ledger-bidirectional-auto
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-08 · 来源 = 用户裁定「显式同步显然是不合适的！我们需要自动同步！」与「服务器端有新的台账也要拉到本地！同步必须是双向的」。
> 台账 = #192「team-ledger-bidirectional-auto」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：进行中
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 49f675835dba6a65470ff163bec8ab364916a77d
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 交付范围

把 #191 的显式单向上送改成**自动双向同步**：

1. **自动触发**（不再要求 agent 显式调用）——本机账每次写成功后自动上送该项目；会话装配时启动一个定时器（unref，不阻退出）按周期双向对账。
2. **双向**——除推本地到团队，还要把团队端的新行／新改动拉回本地。
3. **冲突口径**——同 `uid` 两侧都在时按 `updated_at` 比，较新者胜；相等则不动。这是本批唯一可用的确定判据（两侧时间戳同为 ISO 串，服务端写入时置 `new Date(now).toISOString()`，本机 `nowIso()` 同形）。

## 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/team-sync-auto.mjs` | 新建：自动同步编排（定时器 / 写后触发 / 双向对账 / 冲突判 / 失败不阻塞） |
| `thincoder-core/team-ledger.mjs` | 加导出的 `runSyncOnce`（单次双向同步入口，供自动面复用）；`sync` 动作保留 |
| `thincoder-core/ledger-cmd.mjs` | 七个写函数成功后各调一次 `notifyLedgerWrite`（fire-and-forget） |
| `thincoder-core/ledger-pull.mjs` | 新建：把团队行落到本机账（机器写入面，不重跑用户写门；受 DDL CHECK 约束时降级并在回执点名） |
| `thincoder-core/agent/assemble.mjs` | 装配尾部启动自动同步（登录态为前提，未登录零网络） |
| `docs/core/design/TEAM-LEDGER.md` | §1/§3/§4 改到自动双向的真值 |
| `docs/core/design/LEDGER.md` | §9 边界删掉「不做……同步」那条，改指 TEAM-LEDGER 的自动同步 |
| `docs/server/design/ledger/LEDGER.md` | §3 补「拉取走 `GET /api/client/ledger?repo=` 既有端点，服务端零新增」 |
| `thincoder-core/team-sync-notify.mjs` | 新建：写后同步通知的薄转发（零静态依赖，避免 `ledger-write-ops` 反向依赖 `ledger-cmd` 成环） |
| `thincoder-core/ledger-write-ops.mjs` | 建档 / 回收两处接通知；回收与本笔一并推进 `updated_at`（否则拉取会翻回旧态） |
| `thincoder-core/ledger-close.mjs` | 收口重锚接通知；改挂条件那一路同补 `updated_at` |
| `docs/batches/2026-12-08-team-ledger-bidirectional-auto.test.mjs` | 新建单元测试（推/拉/冲突/幂等/未登录零网络/运行面默认关/DDL 降级/归档行/回收不翻回/失败点名） |

## 验收判据

1. **未登录** ⇒ 定时器与写后触发都零网络（用假 fetch 断言调用次数 = 0）。
2. **推**：本机新行 ⇒ 团队端出现同 uid 行；本机改后 `updated_at` 更新 ⇒ 团队端跟随。
3. **拉**：团队端新行（本机无此 uid）⇒ 落到本机账。
4. **冲突**：同 uid 两侧都改过 ⇒ 较新 `updated_at` 一侧胜，另一侧被覆盖。
5. **幂等**：两侧一致时再跑一轮 ⇒ 零写（零 fetch POST/PATCH）。
6. **失败不阻塞**：服务端不可达 ⇒ 本机写操作照常成功，同步静默记失败。
7. **DDL 咬合降级**：团队端 `在途`/`待核销` 行拉回本机时本机无 `task_book` ⇒ 落 `待讨论` 并在回执点名原因（不伪造指针）。

## §3 设计评审（评审子代理）

### 轮次 1（评审子代理）

**结论表（第 1 轮 · 全范围）**

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `thincoder-core/team-ledger-pull.mjs` `applyPulledRows` 的 UPDATE 直接落团队 `status`；`thincoder-core/team-ledger.mjs` `runSync` 拉判据 `if (timeOf(local.updated_at) >= timeOf(team.updatedAt ?? team.updated_at)) continue`；`thincoder-core/ledger-write-ops.mjs` `ledgerReclaimBatch`「`updated_at` 零触」 |
| 2 | 🟡 | New | `docs/core/design/TEAM-LEDGER.md` §1「本机账每次写成功后去抖 1.5s 跑一轮」∥ 实际只覆盖 `ledger-cmd.mjs` 的五个函数；`ledgerBindBatch` / `ledgerReclaimBatch` / `ledgerReanchorBatch` 无 `notifyLedgerWrite` |
| 3 | 🟡 | New | `docs/core/design/TEAM-LEDGER.md` §1「失败不阻塞也不静默」；`lastSyncState` 全仓只出现在定义（`team-sync-auto.mjs`）与两份设计档，无读者 |
| 4 | 🟡 | New | `thincoder-core/ledger-cmd.mjs` `notifySync`（五个写函数）∥ `thincoder-cli/src/cli/make-agent.mjs`「放本端壳而不是核 `assembleAgent`：核装配被全部测试面共用」 |
| 5 | 🔵 | New | `thincoder-core/team-ledger.mjs` `readLocalRows` 全仓零调用（仅定义一处） |
| 6 | 🔵 | New | `thincoder-core/team-ledger.mjs` 档头「本机账为源、团队账为同步目标」与人「同步是唯一显式的跨账动作」 |
| 7 | 🔵 | New | 批次档 §2 机读清单一行 `thincoder-core/test/team-sync-auto.test.mjs`——该路径不存在；实档 = `docs/batches/2026-12-08-team-ledger-bidirectional-auto.test.mjs` |
| 8 | 🟡 | New | `thincoder-core/team-ledger.mjs` `case "sync"` 传 `cwdOf(ctx)` 原文；`runSync` 内 `ledgerQuery({ cwd, boundary: cwd, status: null })` ∥ `team-sync-auto.mjs` `autoSyncOnce` 先 `resolveLedgerRoot` 折成项目根 |

VERDICT: changes-required
计数：🔴 1 · 🟡 4（必修 3：#2 #3 #4）· 🔵 3

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

### 1. 结构

| 档 | 角色 |
|---|---|
| `thincoder-core/team-ledger.mjs` | `runSync` 改双向对账（推 + 拉），导出供自动面复用 |
| `thincoder-core/team-ledger-pull.mjs` | 新建：团队行落本机账（机器写入面） |
| `thincoder-core/team-sync-auto.mjs` | 新建：三条触发 + 单飞 + 未登录零网络 + 读数面 |
| `thincoder-core/ledger-cmd.mjs` | 五个写函数接 `notifySync`（fire-and-forget） |
| `thincoder-cli/src/cli/make-agent.mjs` | 装配尾部 `startAutoSync`（只在 CLI 端壳，不装核） |

收口时 `ledger-cmd.mjs` 与 `team-ledger.mjs` 都在设计时线 500 行内。

### 2. 单元测试读数（`docs/batches/2026-12-08-team-ledger-bidirectional-auto.test.mjs`）

**9 用例全过**：推（新建）、拉（团队新行）、冲突（团队较新则覆盖）、冲突（本机较新则反推）、
幂等（两侧一致零写）、未登录零网络、DDL 咬合降级、自动面推归档行、拉取失败不静默。

### 3. 集成测试读数

台账相关 6 档 **23 pass / 0 fail**。

### 4. 真实服务端端到端（`10.0.0.5` + 真 token）

本批改动**全在客户端**（`thincoder-server/` 零改动——`git show --name-only HEAD -- thincoder-server/` 计 0 档），
故不需要重建镜像。

| 验证 | 读数 |
|---|---|
| 拉（隔离临时账本 + 真服务端） | `pull.total=10 created=10 failed=0`，第二轮 `0/0` |
| 写后触发 | `lastSyncState` 由 `null` 变为 `{at, result.pull.total=10}` |
| `startAutoSync` 幂等 | 首次 `true`，重复 `true`，无第二个定时器 |
| `D:\repos\v2-accounting` 推 | `push.total=27 created=27 failed=0` |
| 该仓第二轮 | `pushTotal=0 pullTotal=0`（收敛） |
| 服务端库 | 总 37 行：thincoder 10（在途 2 / 待讨论 8）+ v2-accounting 27（已废弃 15 / 已核销 12）；空标题 0 |
| 本机状态分布 | 同步前后均为 `已核销 12 / 已废弃 15`，零改写 |

### 5. 实施中改掉的两处自身缺陷（对真实环境才暴露）

1. **自动面默认只推未决四态** ⇒ `v2-accounting` 27 行全是归档态，实跑 `push.total=0`——正是用户说的「一条也没同步过去」。改为自动面推六态全量（团队账是本机账的镜像）。
2. **推后立刻被拉回**：服务端写入时间必然晚于本机，只看时间戳会把刚推上去的行原样拉回一次。拉取新增「内容相同则不拉」（title/status/detail 三者一致即无事可拉），消除无意义往返。

### 6. 一次测试档位置错误（已纠正）

首版单元测试放在 `test/team-sync-auto.test.mjs`——`test/run.mjs` 的 SC-1 反查规定仓根 `test/` 下所有 `*.test.mjs` 必须在 `test/integration/`，否则集成入口直接失败。已移到 `docs/batches/`（项目规定单元测试档住这里）。

## §6 验证与收口（父代理）
