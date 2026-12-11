# 2026-12-08 · sync-multistep-status
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-08 · 来源 = 用户 2026-12-08 22:5x 报告：[team-sync] 自动同步未完成 3 行——「非法状态迁移：在途 → 已核销（不在允许迁移表）」。
> 台账 = #201「sync-multistep-status」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-08
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 3d976c66475a82164f024985084376dc7b35687f
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 根因

本机批次收口在**一个事务里跨两步**（`在途 → 待核销 → 已核销`，见 `ledger-close.mjs` 的 `ledgerReanchorBatch` 跳 1 + 跳 2）。团队账里这些行还停在 `在途`（上一轮同步时本机还在途）。推送把本机最终状态 `已核销` 直接上送，服务端按**单步**迁移表判定 `在途 → 已核销` 非法 ⇒ 该行 400。

实测：本机 3 行（#198 `sync-cooldown-probe`、#199 `server-config-optional`、#200 `server-config-default-path`）为 `已核销`，团队同 uid 为 `在途`，正是这三个批次的台账行。

## 用户裁定（两次，后一次取代前一次）

第一次（22:53）：「服务器端不应应该管这些！」——多步补齐归客户端，服务端不改。

第二次（22:53 紧接）：「它只需要吧数据同步过去就行了，存下来就好，没事卡什么流程！」——**同步是投影，不套状态机**。逐跳补齐同样是在「卡流程」，一并否掉。

## 方案：投影直写

`sync` 的语义定死为**镜像**：本机账是源，团队账是同一份数据的投影。本机账该行已经走完它自己的状态门（迁移表 / 退回须携理由 / `task_book` 写门），团队账只负责**存下来**。因此同步上送**直写状态**，不走团队账的迁移表与终态门。

**边界（不是把门全拆了）**：

| 写入口 | 谁在写 | 是否走状态机 |
|---|---|---|
| 控制台 `/api/ledger*` | 人 | **走**（迁移表 + 终态门保留） |
| 端侧 add / update / close | 人在 CLI 里改团队账 | **走**（不变） |
| 端侧 `POST /api/client/ledger` 的 **sync 投影** | 机器镜像 | **不走**（新增直写径） |

依据：状态机约束的是「人把一条账改到别的状态」；同步不是人在改账，是把已定稿的本机行落一份。同一条团队账行被人在控制台改时仍受门约束——门没被取消，只是不再拦镜像。

## 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| `thincoder-server/src/ledger/items.mjs` | `createItem` 增 `projection` 选项：为真时同仓同 uid 既有行**直写** `status`/`title`/`detail`/`closed_at`/`content_hash`，跳过迁移表与终态门；`uid` 严判与别仓拒保留 |
| `thincoder-server/src/ledger/client-routes.mjs` | 端侧 `POST /api/client/ledger` 把 `body.projection === true` 透传给 `createItem`（控制台面 `routes.mjs` 不传 ⇒ 行为不变） |
| `thincoder-core/team-ledger.mjs` | `pushRow` 上送体带 `projection: true`，单步直写（不逐跳） |
| `docs/core/design/TEAM-LEDGER.md` | §4 写明投影直写与三入口边界 |
| `docs/server/design/ledger/LEDGER.md` | §3 写明客户端同步直写径 |
| `docs/batches/2026-12-08-sync-multistep-status.test.mjs` | 新建单元测试 |

## 验收判据

1. 团队 `在途`、本机 `已核销` ⇒ **一步直写**成功，团队变 `已核销`（不再 400）
2. 团队已归档 `已核销`、本机 `在途` ⇒ 直写成功（投影跟随源）
3. **控制台** PATCH 同一行做同样跨步迁移 ⇒ **仍 400**（人工面的门没拆）
4. 端侧 add / update / close（非投影）非法跨步 ⇒ **仍 400**
5. 团队无此行 ⇒ 仍单步建行；既有测试全绿

## §3 设计评审（评审子代理）
**状态行**：评审通过（轮次 1 · 无 🔴 · 🟡2 / 🔵5 转父侧文档层）



### 轮次 1（评审子代理）

轮次 1（全范围评审）· 对象 = 同步投影直写（implemented · delivery verification）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | New | `docs/server/design/ledger/LEDGER.md` §2「已核销/已废弃是终态，任何再写均 400」∥ 同档 §3「跳过迁移表与终态门」 |
| 2 | 🟡 | New | `thincoder-server/src/ledger/client-routes.mjs`「body.projection === true」∥ `ledger/LEDGER.md` §3「门没有被取消，只是不再拦镜像」 |
| 3 | 🔵 | New | `docs/core/design/TEAM-LEDGER.md` §1「团队端 400 非法迁移」 |
| 4 | 🔵 | New | `thincoder-server/src/ledger/client-routes.mjs`「kind: "create"」 |
| 5 | 🔵 | New | `thincoder-server/src/ledger/items.mjs` `createItem`（约 67 行 · 三条写路） |
| 6 | 🔵 | New | `docs/core/design/TEAM-LEDGER.md` §5 ∥ `docs/server/design/ledger/LEDGER.md` §4（验证节无投影直写） |
| 7 | 🔵 | New | `thincoder-server/src/ledger/items.mjs`「existing?.closed_at ?? at」 |

计数：7 条发现 = 🟡 2 + 🔵 5，🔴 0。用户裁定「同步只存数据、不卡流程」已落到同步径（真实环境 3 行写成功、二轮幂等）；人工面的门在代码面仍在。

VERDICT: pass

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

### 1. 落点

| 档 | 改动 |
|---|---|
| `thincoder-server/src/ledger/items.mjs` | `createItem` 增 `projection` 选项；`closedAt` 的投影原值解析提到两分支之前（新行 ∥ 既有行同判）；投影径跳过迁移表与终态门，保留 `uid` 严判与别仓拒 |
| `thincoder-server/src/ledger/client-routes.mjs` | 端侧 `POST /api/client/ledger` 透传 `body.projection === true`；控制台面 `routes.mjs` 不传 |
| `thincoder-core/team-ledger.mjs` | `pushRow` 上送体带 `projection: true` 与 `closedAt: row.closed_at ?? null` |

### 2. 验证读数

| 判据 | 读数 |
|---|---|
| 本批单元测试 | **8 pass / 0 fail** |
| server 既有测试 | **21 pass / 0 fail** |
| 台账相关旧批回归 | **30 pass / 0 fail** |
| **真实环境首轮** | push `total 3 · updated 3 · failed 0`，pull 0 |
| **真实环境第二轮** | push `0 / 0 / 0 / 0`，pull 0 ⇒ 幂等收敛 |
| 服务端终态 | 201 行，**两侧状态不一致 = 0**；#198 / #199 / #200 三行均为 `已核销` |
| 文档门 | `DOC-CHECK GATE: PASS` |

### 3. 实施中修正的一处自身缺陷

首版把 `body.closedAt` 的投影原值只加在「既有行」分支，新建分支仍用 `now` —— 用例「投影两侧指纹一轮即相等」当场红了（`fbfc79e5…` vs `20ad6013…`）。改成两分支共用同一段解析后转绿。

### 4. 部署

测试环境 `10.0.0.5` 重建镜像（回滚 tag `thincoder-server:pre-20261208-2300`）并 `compose up -d --force-recreate`；容器内 `items.mjs` 含 `projection`（grep 计数 4），`healthz` 200。

## §6 验证与收口（父代理）

## 收口

### 交付内容

`sync` 改为**投影直写**：端侧上送带 `projection: true`，团队账既有行直写 `status` / `title` / `detail` / `closed_at` / `content_hash`，跳过迁移表与终态门。本机账是源、该行已走完本机账自己的状态门，团队账只负责存下来。

**门在人工面保留**：控制台 `/api/ledger*` 与端侧 add / update / close 仍走迁移表与终态门——那些是人在改账。`projection` 只由端侧建面透传。

### 真实环境读数

| 判据 | 读数 |
|---|---|
修复前 | 3 行 `failed`：「非法状态迁移：在途 → 已核销（不在允许迁移表）」 |
修复后首轮 | push `total 3 · updated 3 · failed 0` |
修复后次轮 | push `0/0/0/0`、pull 0 ⇒ 幂等收敛 |
服务端终态 | 201 行，两侧状态不一致 **0**；#198/#199/#200 三行均为 `已核销` |
本批单元 / server 既有 / 旧批回归 | **8 / 21 / 30** 全绿 |

### 评审

一轮，7 条（🟡2 · 🔵5，无 🔴），全部采纳修复，`VERDICT: pass`。其中值得记的两条：**「门没被取消」只在入口形态上成立**——`projection` 是自报标志位，持 `can.write` 的 token 直接打 API 仍可跨步，这一点已写进服务端设计档；**审计曾一律记 `create`**，投影改既有行会掩盖真实动作，已按 `created` 分流。

### 未做

`createItem` 现约 67 行、承载三条写路（新建 ∥ 投影直写 ∥ 既有行走状态机），落在 CODE-TIER 50–100 的「审视是否应拆」区间。审视结论：三条路共用同一段入参归一与权限判定，拆开会让 `closedAt` 解析与状态判定跨函数传参，反而不比现在清楚——**不拆**，若后续再加第四条写路须重审。
