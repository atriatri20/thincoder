# 2026-12-08 · team-ledger-register
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-08 · 来源 = 用户裁定「登记啊」——把 gitee.com/shanghai-xinbo/thincoder 登记到团队服务器项目表，使团队台账同步能真正落账。
> 台账 = #191「team-ledger-register」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-08
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = bfb3f1a07e764e4c0dd83495a59f9dfd50ff1cb5
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 交付范围

在测试环境 `10.0.0.5` 的团队服务器登记仓 `gitee.com/shanghai-xinbo/thincoder`，使 #189 的团队台账同步能真正落账。

依据 `docs/server/design/project/PROJECTS.md` 与实现 `thincoder-server/src/project/projects.mjs`、`admin-routes.mjs`：登记走 `createProjects`（地址归一单键、仓地址唯一），并写同形审计 `project_add`。

## 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| （无仓内文件改动） | 本批只写测试环境数据库：`projects` 新增 1 行、`project_members` 新增 1 行、`audit_events` 新增 1 行 project_add，以及同步落账的 `team_ledger_items` 10 行 |

## 验收判据

1. `projects` 表出现归一地址 `gitee.com/shanghai-xinbo/thincoder`。
2. `team_ledger` 的 `sync` 由「10 行全 failed」变为「全部 created」。
3. 重跑 `sync` 为幂等（`created:0 / updated:10 / failed:0`），无重复行。
4. 审计写入 `project_add`。

## §3 设计评审（评审子代理）
## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

### 1. 登记

在容器内以管理面同一路径调用域函数（`createProjects` + `recordAudit`），成员 = `liwei`（admin）：

```text
normalized = gitee.com/shanghai-xinbo/thincoder
created project id= 11 address= gitee.com/shanghai-xinbo/thincoder display= thincoder owner= liwei
members = [{username: liwei, level: manage, origin: manual}]
```

地址归一结果与团队账的 `repo` 键一致（`gitee.com/shanghai-xinbo/thincoder`）——这是同步能命中的前提。负责人 = `liwei`，同时以 `manage` 档入 `project_members`。

### 2. 同步实测（端到端，走真实 HTTP）

| 轮次 | total | created | updated | failed |
|---|---|---|---|---|
| 第 1 次 | 10 | **10** | 0 | **0** |
| 第 2 次 | 10 | 0 | **10** | **0** |

第 2 轮 `created:0 / updated:10` 坐实幂等：uid 作关联键的 upsert 生效，没有重复行。

### 3. 库内读数

```text
rows by status: [{在途:2},{待讨论:8}]
total: 10 · distinct uid: 10
project_add audits: 2205 / project:11 / {kind:project_add, projectId:11, displayName:thincoder, sourceId:null}
ledger_event count: 20
```

10 行全部落在同一个 `repo` 键下；10 个 uid 互异；`ledger_event` 20 条 = 10 行 × 2 轮（create + update），与两轮同步对得上。

## §6 验证与收口（父代理）

## 收口

登记完成，团队台账同步在测试环境首次真正落账：本机账 10 行 → 团队账 10 行，幂等可重跑。

### 遗留（均在 #190 已记，此处只指方向）

1. **备份服务 still broken**：`thincoder-server-backup.service` 的 `--config` 路径写错，定时备份自 2026-10-09 起未成功；修它需 sudo 口令。
2. **发布检查无依赖区间守卫**：`thincoder-server/package.json` 的 caret 靠人工核对，下次渲染核抬版会再漂（advisor #5）。
3. **开户范围**：本次只登记了 `thincoder` 一个仓，其余仓未动；项目只加了 `liwei` 一个成员（`manage`），团队其他成员可见性由各自登记决定。
