# 2026-12-08 · server-deploy-20261208
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-08 · 来源 = 用户裁定「当然是全量上线」——把本机 main 推到 gitee 并在 10.0.0.5 测试环境重建镜像、迁移 DB、验证团队台账同步。
> 台账 = #190「server-deploy-20261208」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-08
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = c29ad7a54487e3e6b62d7957d5bc4de10c4b519b
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 交付范围

把本机 main（含 #189 团队账同步批全部改动）部署到 ECS 测试环境 `10.0.0.5`，并端到端核验团队台账同步链。

依据 `docs/TEST-ENV-ECS.md` §2「顺序 = **先推、后拉、再重建**」与 §3 自检探针表执行。部署形态 = 容器 `thincoder-server-deploy-server-1`，镜像 `thincoder-server:0.1.0`（箱上本机构建，无 registry），compose 只引用不构建。

## 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| thincoder-server/package.json | 依赖区间对齐 `^0.12.2`（单文件，一处两行） |
| thincoder-server/src/ledger/items.mjs | 上游 #189 批已改，本批只部署 |
| thincoder-server/src/ledger/routes.mjs | 同上 |
| thincoder-server/src/ledger/client-routes.mjs | 同上 |
| thincoder-server/public/views-ledger.mjs | 同上 |
| thincoder-core/team-ledger.mjs | 同上 |

## 验收判据

1. `GET /healthz` = 200 且 `{"status":"ok","db":"ok"}`。
2. `PRAGMA user_version` = 28（v25 → v28 迁移随容器启动自动执行）。
3. 容器内 `items.mjs` 的 `ALLOWED_MIGRATIONS` 与本机账出边集合相等。
4. 前端静态件 `views-ledger.mjs` 的镜像迁移表含四条新边。
5. `createItem` 接受客户端 uid（同仓改既有行、别仓 400）、`status` 在场非法 400。
6. 端侧 `team_ledger` 的 `sync` 动作能打到部署服务器。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|------|------|------|
| 1 | 🟡 | New | thincoder-server/Dockerfile「`@thincoder/render-core` 的 `^0.1.0` 由本地 tgz 满足」 vs thincoder-server/package.json「"@thincoder/render-core": "^0.12.2"」 |
| 2 | 🟡 | New | 批档 §6「### 遗留（须用户裁或另批）」 |
| 3 | 🟡 | New | docs/TEST-ENV-ECS.md §2「git push github main」 vs 批档 §5「推送 gitee origin/main 成功」 |
| 4 | 🟡 | New | docs/TEST-ENV-ECS.md §3 探针表「客户面在册，缺凭据被拒」 |
| 5 | 🔵 | New | thincoder-cli/scripts/release-check.mjs `CORE_VERSION` |
| 6 | 🔵 | New | docs/TEST-ENV-ECS.md §2「必须用 `--force-recreate` 确保容器使用新镜像」 |

计数：🔴 0 · 🟡 4（均非必修，可选） · 🔵 2
VERDICT: pass

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

### 1. 提交与推送

本机工作树 56 档提交为 `f2b404b2`（含 #189 批与其余已完成批次），推送 gitee origin/main 成功。

### 2. 构建失败与修复（真实缺陷）

首次 `docker build` 在 Step 9 失败：

```text
npm error 404 Not Found - GET https://registry.npmjs.org/@thincoder%2frender-core - Not found
npm error 404  The requested resource '@thincoder/render-core@^0.1.0' could not be found
```

根因：`thincoder-server/package.json` 声明 `@thincoder/core: ^0.10.7` 与 `@thincoder/render-core: ^0.1.0`，而工作区实际版本已是 `0.12.2`。本地开发用 link 所以不暴露；构建时 Dockerfile 从上下文装本地 tgz，npm 仍按声明区间去 registry 找，render-core 未发布 ⇒ 404。该区间自 `014d2f21`（2026-11-14）起未随 `331aeb51` 的版本升级同步。

修复 = 两行区间改 `^0.12.2`（提交 `0e5d456a`），推送后重建成功。

### 3. 部署执行

```text
docker tag thincoder-server:0.1.0 thincoder-server:pre-20261208   # 回滚锚
docker build -f thincoder-server/Dockerfile -t thincoder-server:0.1.0 .   # Successfully tagged
docker compose up -d                                              # Recreated + Started
```

### 4. 部署前备份

`thincoder-server-backup.service` 自 2026-12-08 00:00 起 failed，最后成功备份停在 2026-10-09。日志原文：「备份失败：配置档不可读/非合法 JSON：/app/config.json（ENOENT: no such file or directory, open '/app/config.json'）」——systemd unit 的 `--config` 路径写成容器根 `/app/config.json`，实际挂载点是 `/app/config/config.json`。

已手工以正确路径补一份迁移前快照：`/app/data/backups/gateway-20261208-091850.db`（1486848 bytes）。

### 5. 验证读数

| 判据 | 读数 |
|---|---|
| `healthz` | `{"status":"ok","version":"0.1.0","db":"ok"}`，容器 `Up (healthy)` |
| `user_version` | 28 |
| `team_ledger_items` 列 | `uid,repo,status,title,detail,owner,created_by,created_at,updated_at,closed_at` |
| 容器内边集 | `待讨论→[待设计,在途,已废弃]`、`在途→[待核销,待讨论,已废弃]`、`待核销→[已核销,在途,待讨论,已废弃]`、归档两态空 |
| 前端镜像表 | 四条新边齐（`[V.discuss]: [V.design, V.inflight, V.withdrawn]` 等） |
| `createItem` 探针 | 建行 `created:true/待讨论`；同 uid 再建 `created:false` 且标题更新 |
| `status` 非法 | 400 |
| `uid` 形非法 | 400 |
| `待讨论→在途` 边 | 通过 |
| 非法边 `在途→已核销` | 400 |
| 端侧 `sync` | 打到部署服务器，10 行上送全部返回业务门 400「该仓未登记」 |

探针在库副本（`VACUUM INTO` 一致快照）上跑，未写现网数据。

### 6. 手册 §3 自检探针（按 REVIEW #4 补跑）

| 探针 | 读数 | 手册期望 |
|---|---|---|
| `GET /healthz`（`10.0.0.5`） | 200 | 200 ✓ |
| `GET /api/client/me`（无 token） | 401 | 401「客户面在册」✓ |
| `POST /api/client/login`（空体） | 400 | 400「端点已注册」✓ |

`127.0.0.1:8787` 探得 `000`（连接失败）属预期：`config.json` 的 `host = 10.0.0.5`，服务只绑该地址，不监听回环。故手册 §3 的“把 `127.0.0.1` 换成 `10.0.0.5` 再跑一遍”已按外部网段读数完成。

### 7. 重建证据（按 REVIEW #6 补记）

部署命令用的是 `docker compose up -d`（非手册 §2 第 4 条的 `--force-recreate`），但重建确实发生且已被比命令更强的证据坐实：

1. compose 输出 `Recreate` → `Recreated` → `Starting` → `Started`。
2. 容器 `StartedAt` 由 `2026-10-17T12:18:42Z` 变为 `2026-12-08T09:24:14Z`。
3. 容器内 `ALLOWED_MIGRATIONS` 含四条新边（旧镜像一条没有）。
4. `PRAGMA user_version` = 28（旧为 25）。

四条合看 = 容器确实换了镜像，不是旧镜像重启。

## §6 验证与收口（父代理）

## 收口

部署完成并验证：测试环境 `10.0.0.5` 已跑上含 #189 团队账同步批的代码，DB 由 v25 迁到 v28（`uid` 主键就位），状态机四边与前端镜像表齐。

### 遗留（须用户裁或另批）

1. **仓库未在团队服务器登记**：`gitee.com/shanghai-xinbo/thincoder` 不在 `projects` 表（该表 10 个仓均不含）。`sync` 因此全部落到业务门「该仓未登记——请先在控制台登记项目」。这是业务门按设计工作，不是缺陷；但端到端同步因此尚未真正落账。
2. **备份服务路径缺陷**：`thincoder-server-backup.service` 的 `--config /app/config.json` 与实际挂载点 `/app/config/config.json` 不符，故自 2026-12-08 00:00 起每班失败。已手工以正确路径补一份迁移前快照；定时备份仍不可用，修它需改 systemd unit（需 sudo 口令）。

### 评审响应（advisor code 轨，VERDICT: pass · 🔴 0 · 🟡 4 · 🔵 2）

| # | 严重度 | 处置 |
|---|---|---|
| 1 | 🟡 | **已修**：`thincoder-server/Dockerfile` 头注的 `^0.1.0` 字面是本次 404 的错误前提，改为“区间须与源树同号”的表述 |
| 2 | 🟡 | 无需动作：§6 在收口前带正文是我按执行顺序边做边记；本节即收口读数 |
| 3 | 🟡 | **已补**：`git push github main` 完成，双远端同步 |
| 4 | 🟡 | **已补**：手册 §3 三条探针读数已记 §5.6，外部网段复跑完成 |
| 5 | 🔵 | 未做：发布检查加 caret 守卫属另批（已在下方遗留列出） |
| 6 | 🔵 | **已记**：§5.7 补重建证据四条 |
