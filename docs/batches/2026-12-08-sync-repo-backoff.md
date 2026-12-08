# 2026-12-08 · sync-repo-backoff
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-08 · 来源 = 用户 2026-12-08 19:19 指令「做吧」（承接 #196 §6「没做」：整仓级拒绝后仍每 60 秒重试一次，再压需要仓级熔断 + 退避）。
> 台账 = #197「sync-repo-backoff」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-08
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 7b3fad7271b98d5066a14b9adb04a73b69712cea
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**任务**：自动面对「整仓级被拒」的仓做熔断 + 退避，而不是每 60 秒重试一次。

**为什么**：`#196` 把单轮请求数从 N 压到 1，但一个长期未登记、长期无写权的仓仍会每轮发 1 个注定失败的请求。仓不可用是**配置状态**，不会在 60 秒内自己好转；按固定周期重试只是在刷噪声。

**分层（关键设计决定）**

熔断**只作用于自动面**（`autoSyncOnce`）。显式 `team_ledger({action:"sync"})` 是用户主动要求，**不受熔断影响**——他刚登记完仓就该立刻能同步。

**受影响的档案（机读清单）**

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/team-ledger.mjs` | `runSync` 加 `shouldSkip(repo)` 缝与 `aborted` 回执；不自持任何状态 |
| `thincoder-core/team-sync-auto.mjs` | 新增按仓熔断表（`fails` / `until`）与指数退避；`autoSyncOnce` 前后各一处 |
| `docs/core/design/TEAM-LEDGER.md` | §1 第六条纪律 + §5 验收口径 |
| `docs/batches/2026-12-08-sync-repo-backoff.test.mjs` | 新建单元测试 |

**退避表**：`60s → 120s → 300s → 600s → 1800s`（封顶 30 分钟）。成功一轮即清零。

**跨会话与重启**：熔断状态**只在内存**。进程重启后重置——重启往往意味着配置被改过（登记了仓 / 补了权限），值得立刻重试一次，这与「不落库」是同一个判断。

**验收判据**

1. 整仓级被拒一轮后，**下一轮在冷却期内零请求**（`GET` 也不发）。
2. 冷却到期后重新尝试；再被拒则退避翻档，直到封顶。
3. 成功一轮 ⇒ 该仓计数清零，回到正常 60 秒周期。
4. 熔断期间**显式 `sync` 仍照常尝试**（不被熔断挡住）。
5. 行级失败不触发熔断。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | New | `docs/core/design/TEAM-LEDGER.md` §1「六道纪律」段——`doc_check(mode:"report")`（target=`thincoder`）返回「DOC-CHECK GATE: REFUSED」「623 字，超过 300」；同档 §5 记「doc_check \| PASS」（must fix） |
| 2 | 🟡 | New | `docs/core/design/TEAM-LEDGER.md` §1「仓级熔断与退避」未载豁免；判据只在 `team-sync-auto.mjs` `autoSyncOnce` 的「`result.aborted.fatal !== true`」与 §5 里（must fix） |
| 3 | 🟡 | New | `docs/batches/2026-12-08-sync-repo-backoff.test.mjs` 用例「fatal（网络不可达）不熔断仓」：`s.fetch = async () => { throw new Error("simulated network failure") }` 先撞首个 GET，`aborted` 从未产生 |
| 4 | 🔵 | New | 同档用例「退避翻档」：`assert.ok(Math.abs(got - expected[i]) <= 2, ...)` 拿墙钟差值比绝对秒数 |

VERDICT: changes-required
计数：4 条（🔴 0 · 🟡 3 · 🔵 1）

### 轮次 2（评审子代理）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | New | `docs/core/design/TEAM-LEDGER.md` §1「仓级熔断与退避」——「成功一轮即清零」未载明哪个面；`team-sync-auto.mjs` `clearCooldown` 唯一调用点在 `autoSyncOnce`，`team-ledger.mjs` 不 import 本档，显式成功不清表 |
| 2 | 🔵 | New | `docs/batches/2026-12-08-sync-repo-backoff.test.mjs` 用例「退避翻档：连续失败按 60→120→300 递增，封顶 1800 秒」——`assert.equal(seen[i], seen[i - 1]` 比较两次独立取整的墙钟读数 |
| 3 | 🔵 | New | 同档用例「仓级拒绝一轮后记熔断；冷却期内下一轮零请求（连 GET 都不发）」——只断言 `s.calls.length` 不变，未断言被跳过的一轮不动 `fails` |

VERDICT: pass
计数：3 条（🔴 0 · 🟡 1 · 🔵 2）

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**改了什么**

1. `team-ledger.mjs`：`runSync` 加 `shouldSkip(repo)` 缝（自动面传、显式面不传）与 `aborted: { reason, fatal }` 回执；`runSync` 自身**不持任何状态**。`pushRow` 失败回执加 `fatal` 标记，与 `repoLevel` 并列。
2. `team-sync-auto.mjs`：新增 `repoCooldowns`（仓原文 → `{ fails, until, reason }`）与 `REPO_BACKOFF_MS`（`60/120/300/600/1800` 秒，封顶）；`autoSyncOnce` 进前查 `inCooldown`、出后按 `aborted` 分三种记法——仓级拒绝 `bumpCooldown`、`fatal` 不熔断、无中止则 `clearCooldown`。
3. `docs/core/design/TEAM-LEDGER.md`：§1 第五条纪律扩为第六条（加「仓级熔断与退避」）；§5 补对应验收口径。

**为什么熔断只作用于自动面**：仓不可用是**配置状态**（没登记 / 没权限），不会在 60 秒内自己好转，按固定周期重试只是刷噪声；但用户刚改完配置（登记了仓 / 补了权限）就该立刻能同步，所以显式 `sync` 必须不受熔断影响——它不传 `shouldSkip`。

**为什么状态只在内存**：进程重启往往意味着配置被改过，值得立刻重试一次。落库会让一次误登记在重启后仍被熔断挡住。

**验证读数**

| 判据 | 读数 |
|---|---|
| 首轮仓级拒绝 ⇒ 记熔断 `{ fails: 1, until: 未来 }` | ✅ |
| 冷却期内下一轮 | `skipped: "冷却中"`，**零请求（含 GET）** |
| 退避翻档 | 60 → 120 → 300 → 600 → 1800 → 1800 → 1800（实测逐档断言） |
| 成功一轮 | 计数清零，回到正常周期 |
| 显式 `sync` 在冷却期内 | **仍真的发请求** |
| 行级 400 | 不熔断，两行都试过 |
| `fatal`（网络不可达） | 不熔断仓（本轮全局状态） |
| 单元（本批） | **6/6** |
| 回归（#192 / #193 / #196） | **36/36** |
| `doc_check` | PASS |

**实施中修掉的一处自造缺陷**：退避用例最初每轮调 `_resetAutoSyncForTest()`，它连熔断表一起清空 ⇒ 每次都从第 1 档重来，实测第 2 次仍 60 秒而非 120 秒。已补测试摆位 `_expireCooldownForTest`（让冷却到期但**保留**计数），逐档断言才真正生效。

**没做**：熔断状态未落库（见上，有意）；仓级退避没有「手动解除」入口——清解靠重启或显式 `sync` 成功一轮。

**评审修复（两轮）**

第一轮（`VERDICT: changes-required`）3 条必修 + 1 条建议，全部成立：

1. §1「六道纪律」整段 623 字过不了文档门（我报的 `gate` PASS 是提交后无改动区间产生的假读数）⇒ 拆成六条列表项，改按 `report`（整档）重跑，PASS。
2. 设计档没载明「`fatal` 不熔断」这条判据及其理由（只写在代码注释与批档里）⇒ 补进 §1。
3. `fatal` 用例的假服务器把所有请求都抛错，撞上的是 `fetchTeamRows` 的列表 GET，`aborted` 从未产生 ⇒ 该用例恒真 ⇒ 改为 GET 成功、POST 抛错，断言 `aborted.fatal === true` 且 POST 只发 1 次。
4. 退避用例依赖墙钟绝对秒数 ⇒ 改相对关系。

第二轮（`VERDICT: pass`）3 条，其中 1 条是真实缺口：

- **显式 `sync` 成功后不清熔断** ⇒ 用户补登记 / 补权限后主动跑一次 `sync` 成功了，自动面仍被冷却挡最多 30 分钟。已修：新增 `clearRepoCooldown` 导出，`case "sync"` 一轮跑通后动态 import 清表（静态互引会成环）。设计档 §1 改写为「清零两条路」。
- 封顶判据仍依赖两次取整相等 ⇒ 改 `>=` + 档位恒定。
- 「跳过不计失败」无用例钉住 ⇒ 补断言 `fails` / `until` 不变。

**第二轮后读数**

| 判据 | 读数 |
|---|---|
| 单元（本批） | **7/7** |
| 回归（#192 / #193 / #196） | **37/37** |
| `doc_check`（report 整档） | PASS |

## §6 验证与收口（父代理）

**本批做了什么**

自动面对「整仓级被拒」的仓做熔断 + 指数退避：连续失败按 `60s → 120s → 300s → 600s → 1800s` 封顶退避，冷却期内该仓**连列表请求都不发**。`fatal`（网络不可达 / 401）不记熔断——那是本轮全局状态。显式 `sync` 永不被熔断挡住，且它一轮跑通会**清掉**该仓熔断。

**改动清单**

- `thincoder-core/team-ledger.mjs`：`runSync` 加 `shouldSkip(repo)` 缝与 `aborted: { reason, fatal }` 回执（自身无状态）；`pushRow` 回执加 `fatal`；`case "sync"` 成功后动态 import 清表。
- `thincoder-core/team-sync-auto.mjs`：`repoCooldowns` + `REPO_BACKOFF_MS` + `inCooldown` / `bumpCooldown` / `clearCooldown`；`autoSyncOnce` 进前查、出后按 `aborted` 分三种记法；导出 `clearRepoCooldown` 与三个测试摆位。
- `docs/core/design/TEAM-LEDGER.md`：§1 第六条纪律（拆段）+ §5 验收口径。
- `docs/batches/2026-12-08-sync-repo-backoff.test.mjs`：新建，7 条用例。

**读数**

| 判据 | 读数 |
|---|---|
| 单元（本批） | **7/7** |
| 回归（#192 / #193 / #196） | **37/37** |
| `doc_check`（report 整档） | PASS |
| 独立评审 | 首轮 changes-required（4 条全修）→ 次轮 **pass**（3 条全修） |

**没做**

熔断状态未落库（有意：重启往往意味着配置被改过，值得立刻重试）；没有「手动解除」入口——清解靠显式 `sync` 跑通、冷却到期或进程重启。
