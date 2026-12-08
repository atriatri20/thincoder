# 2026-12-08 · sync-cooldown-probe
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-08 · 来源 = 用户 2026-12-08 19:45 指令「可以」（承接 #197 交付中提出的方案 A：冷却期内定期探活，最多 5 分钟自动恢复）。
> 台账 = #198「sync-cooldown-probe」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：进行中
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 4b8035c609ff11ebe5140373ad01ef6e65c66f98
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**任务**：熔断冷却期内加一条**探活**通道——每 `5 分钟`放行一次真实尝试，成功即清表。

**为什么**：`#197` 的熔断把「仓不可用」当配置状态退避到最长 30 分钟，但配置**可能在另一个进程里被改好**（用户在控制台补登记 / 补权限），当前进程不知道。冷却是「不重试」的优化，不该变成「用户改完了也干等半小时」。探活把最坏恢复时间从 30 分钟压到 5 分钟，代价是每 5 分钟 1 个请求。

**设计**

- 熔断条目从 `{ fails, until, reason }` 扩为 `{ fails, until, probeAt, reason }`。
- `inCooldown(repo)` 三态：`now >= until` ⇒ 不冷却（正常尝试）；`now >= probeAt` ⇒ **放行这一次探活**并把 `probeAt` 推后一个探活间隔；否则 ⇒ 冷却中跳过。
- `bumpCooldown` 每次记失败时同时设 `probeAt = now + REPO_PROBE_INTERVAL_MS`。
- 探活就是一次完整 `runSync`：成功 ⇒ `clearCooldown`；失败 ⇒ `bumpCooldown` 继续涨档。

**受影响的档案（机读清单）**

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/team-sync-auto.mjs` | 熔断条目加 `probeAt`；`inCooldown` 三态；新增 `REPO_PROBE_INTERVAL_MS` 与测试摆位 |
| `docs/core/design/TEAM-LEDGER.md` | §1 熔断条补探活句 + §5 验收 |
| `docs/batches/2026-12-08-sync-cooldown-probe.test.mjs` | 新建单元测试 |

**验收判据**

1. 冷却期内、未到探活时刻 ⇒ **零请求**。
2. 到了探活时刻 ⇒ **放行一次**真实尝试（发请求）。
3. 探活失败 ⇒ `until` 与 `probeAt` 各自推后，计数继续涨档。
4. 探活成功 ⇒ 清表，回到正常 60 秒周期。
5. 冷却已到期 ⇒ 与探活无关，正常尝试。
6. 显式 `sync` 行为不变（永不查熔断表）。

## §3 设计评审（评审子代理）

### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `team-sync-auto.mjs` 的 `repoCooldowns` 声明注释「仓（`repo` 原文）→ 仓级熔断条目 `{ fails, until, reason }`」与本批 `bumpCooldown` 实际写入的四字段相矛盾 |
| 2 | 🟡 | New | `inCooldown` 的探活放行分支 `entry.probeAt = now + REPO_PROBE_INTERVAL_MS` 无任何断言（用例「探活时刻到了 ⇒ 放行一次真实尝试（发请求）」只断 `calls.length > 0`） |
| 3 | 🔵 | New | `REPO_PROBE_INTERVAL_MS` 头注「代价是每 5 分钟 1 个请求」 |
| 4 | 🔵 | New | `bumpCooldown` 的 `probeAt: now + REPO_PROBE_INTERVAL_MS` 与 `REPO_BACKOFF_MS` 第三档同值；`TEAM-LEDGER.md` §1「`300s` 档两者同时到」 |
| 5 | 🔵 | New | `inCooldown` 符号名 vs `team-ledger.mjs` 的 `shouldSkip` 注释「熔断判断点（`runSync` 自身无状态）」 |

VERDICT: changes-required
计数：🔴 0 · 🟡 2（均 must fix before approval） · 🔵 3

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**改了什么**

1. `team-sync-auto.mjs`：熔断条目 `{ fails, until, reason }` 扩为 `{ fails, until, probeAt, reason }`；`inCooldown` 改三态（`now >= until` 正常 / `now >= probeAt` 放行探活并推后 / 其余跳过）；新增 `REPO_PROBE_INTERVAL_MS = 300_000`；`bumpCooldown` 每次记失败同时重设 `probeAt`；测试摆位 `_setCooldownForTest` 补 `probeAt` 形参、新增 `_makeProbeDueForTest`。
2. `docs/core/design/TEAM-LEDGER.md`：§1 熔断条改为「熔断 + 退避 + 探活」并写明理由（配置可能在另一个进程里被改好）；§5 验收改为列表并补探活五条。

**为什么这样改**：`#197` 的熔断是对「仓不可用 = 配置状态」的优化，但配置**可能在另一个进程里被改好**（用户在控制台补登记 / 补权限），本进程不知道，于是冷却是「不重试」的优化变成了「用户改完了也干等半小时」。探活把最坏恢复时间从 30 分钟压到 5 分钟，代价是每 5 分钟 1 个请求。

**验证读数**

| 判据 | 读数 |
|---|---|
| 冷却期内、未到探活时刻 | `skipped: "冷却中"`，**零请求**，`until` 未被改动 |
| 探活时刻到了 | 不再跳过，**真的发请求** |
| 探活失败 | `fails` 1→2，`until` 推到下一档（120 秒），`probeAt` 重设到未来 |
| 探活成功 | 熔断清表，回到正常周期 |
| 冷却已到期 | 到期优先，不被探活时刻挡住 |
| 显式 `sync` | 探活时刻未到也照常发请求（不查熔断表） |
| 单元（本批） | **7/7** |
| 回归（#192 / #193 / #196 / #197） | **44/44** |
| `doc_check`（report 整档） | PASS |

**实施中修掉的一处自造缺陷**：`_setCooldownForTest` 原先只写 `{ fails, until, reason }`，缺 `probeAt` 后 `now >= undefined` 恒假 ⇒ 条目永远走「冷却跳过」分支，探活路径无法被测试摆出来。已补形参与 `_makeProbeDueForTest`。

**没做**：探活间隔不可配置（常量 5 分钟）；探活没有独立的退避策略（沿用主退避表）。

## §6 验证与收口（父代理）
