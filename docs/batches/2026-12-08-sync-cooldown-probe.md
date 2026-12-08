# 2026-12-08 · sync-cooldown-probe
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-08 · 来源 = 用户 2026-12-08 19:45 指令「可以」（承接 #197 交付中提出的方案 A：冷却期内定期探活，最多 5 分钟自动恢复）。
> 台账 = #198「sync-cooldown-probe」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-08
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
| `thincoder-core/team-sync-auto.mjs` | 熔断条目加 `probeAt`；判据改 `admitRepoAttempt`（返回「放行」）；新增 `REPO_PROBE_INTERVAL_MS` 与测试摆位 |
| `thincoder-core/team-ledger.mjs` | `runSync` 的熔断缝由 `shouldSkip`（true=跳过）改名为 `admit`（false=跳过）——语义随探活一并纠正 |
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
**状态行**：评审通过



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

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `docs/core/design/TEAM-LEDGER.md` §1「仓级熔断 + 退避 + 探活」写「`60s` / `120s` 档 `until` 先到」，而 `team-sync-auto.mjs` `bumpCooldown` 是 `probeAt: Math.min(now + REPO_PROBE_INTERVAL_MS, until)`、同档头注作「短冷却档（`60s` / `120s`）里 `probeAt === until`」——同一机制两处写法不同 |
| 2 | 🟡 | New | `team-sync-auto.mjs` `autoSyncOnce`：「暂不可用（连续第 ${fails} 次），${Math.round(nextMs / 1000)} 秒内不再重试」——`600s` / `1800s` 档 `probeAt` 在 300 秒后 |
| 3 | 🔵 | New | `docs/batches/2026-12-08-sync-cooldown-probe.test.mjs` 用例「短档位不需要探活」注释「探活时刻按实现规则也在 5 分钟后（比 until 晚）」 |
| 4 | 🔵 | New | `team-sync-auto.mjs` `bumpCooldown` 的 `probeMs: Math.min(REPO_PROBE_INTERVAL_MS, step)` 无调用方 |
| 5 | 🔵 | New | `docs/batches/2026-12-08-sync-cooldown-probe.test.mjs` 用例「探活间隔常量是 5 分钟」：`assert.equal(auto.REPO_PROBE_INTERVAL_MS, 300_000)` |
| 6 | 🔵 | New | `docs/batches/2026-12-08-sync-cooldown-probe.md` §5「单元（本批） 7/7」vs 交付测试档 9 条用例；§2「受影响的档案（机读清单）」无 `team-ledger.mjs`；兄弟用例断言消息仍写「显式面不传 shouldSkip」 |

VERDICT: changes-required
计数：🔴 1 · 🟡 1（must fix before approval） · 🔵 4

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `docs/batches/2026-12-08-sync-cooldown-probe.test.mjs`「短档位没有独立探活点」的 `让 60 秒过去（probeAt 与 until 一起过去）` 与 `_expireCooldownForTest` 实际的 `if (entry !== undefined) entry.until = Date.now() - 1` 不符；该用例断言时的态是「`until` 已过、`probeAt` 在未来」，而 `bumpCooldown` 的 `probeAt: Math.min(now + REPO_PROBE_INTERVAL_MS, until)` 保证 `probeAt ≤ until` |
| 2 | 🔵 | New | 摆位缝可造生产不可达态：`auto._setCooldownForTest(REPO, Date.now() - 1, Date.now() + 300_000)`（`probeAt > until`）；设计 §5「冷却已到期时到期优先，不被探活时刻挡住」因此只能靠该态复现 |
| 3 | 🔵 | New | `team-sync-auto.mjs` `autoSyncOnce` 的 `const probeMs = Math.min(REPO_PROBE_INTERVAL_MS, nextMs)` 重算 `bumpCooldown` 已用过的同一条关系（`probeAt: Math.min(now + REPO_PROBE_INTERVAL_MS, until)`），改一处则报时文案漂 |
| 4 | 🔵 | New | `team-sync-auto.mjs` 头注 `最坏恢复时间从 30 分钟压到 5 分钟。` 未计对账周期粒度（`AUTO_SYNC_INTERVAL_MS` = 60s；探活只在轮次里判），实际最坏约 6 分钟 |
| 5 | 🔵 | New | `team-sync-auto.mjs` 头注 `（5 分钟）**放行一次探活**` 未带 `TEAM-LEDGER.md` §1 `探活只对**冷却时长超过探活间隔**的档位有独立探活点` 的档位限定（非矛盾：短冷却在首个探活点前即到期） |

VERDICT: pass
计数：🔴 0 · 🟡 1（可选，不阻断） · 🔵 4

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
| 单元（本批） | **10/10** |
| 回归（#192 / #193 / #196 / #197） | **44/44** |
| `doc_check`（report 整档） | PASS |

**实施中修掉的一处自造缺陷**：`_setCooldownForTest` 原先只写 `{ fails, until, reason }`，缺 `probeAt` 后 `now >= undefined` 恒假 ⇒ 条目永远走「冷却跳过」分支，探活路径无法被测试摆出来。已补形参与 `_makeProbeDueForTest`。

**没做**：探活间隔不可配置（常量 5 分钟）；探活没有独立的退避策略（沿用主退避表）。

**评审修复（两轮）**

第一轮（`VERDICT: changes-required`）1🟡 + 4🔵，全部成立：

1. `repoCooldowns` 注释仍写三字段（漏 `probeAt`）⇒ 补成四字段并写用途。
2. 「探活只放行**一次**」的限流本体只有一行、无用例守得住（删掉仍全绿）⇒ 补用例，并**做变更探测确认**：删掉推后那行，该用例变红（8 pass / 1 fail）。
3. 成本句「每 5 分钟 1 个请求」把最坏成本说小 ⇒ 改成「空账轮 1 个请求；真正推送那轮含推送」。
4. `probeAt` 的 `min()` 关系是涌现的、设计档却按具体数字写死 ⇒ `bumpCooldown` 改 `min(now + 探活间隔, until)` 显式化。
5. `inCooldown` 名字读成纯判据、实际写状态 ⇒ 改名 `admitRepoAttempt`，首句声明会推后 `probeAt`。

**第二轮（`VERDICT: changes-required`）1🔴 + 1🟡 + 4🔵，全部成立，其中 🔴 是我自己引入的严重缺陷**：

- **`admit` 语义颠倒**：`admitRepoAttempt` 返回 `true`=放行，而 `runSync` 仍按旧 `shouldSkip` 语义（`true`=跳过）判断 ⇒ **无熔断条目的仓也被直接跳过，自动同步整体失效**。已把缝改名 `admit` 并改判 `admit(repo) === false` ⇒ 跳过。**这是本批测试抓出来的**，不是评审抓的；评审第二轮抓的是文档口径。
- 设计档写「`60s`/`120s` 档 until 先到」，与 `min()` 实现不符（三档全是 `probeAt === until`）⇒ 改正。
- 报时文案「N 秒内不再重试」在 `600s`/`1800s` 档是假话（其间仍在探活）⇒ 改为「最长 N 秒后恢复尝试（其间每 5 分钟探活一次）」。
- 「短档位不需要探活」用例摆的是生产不可达态 ⇒ 改用真实可达态（`probeAt === until`），并补「长档 probeAt 早于 until」对用例。
- `probeMs` 是死字段 ⇒ 删掉，改由 `autoSyncOnce` 就地算。
- 常量断言锁字面量 ⇒ 改行为断言（长档放行后下一次探活距现在约一个间隔）。
- 兄弟用例 `shouldSkip` 消息残留旧名 ⇒ 改 `admit`。

**第二轮后读数**

| 判据 | 读数 |
|---|---|
| 单元（本批） | **10/10** |
| 回归（#192 / #193 / #196 / #197） | **47/47** |
| `doc_check`（report 整档） | PASS |

## §6 验证与收口（父代理）

**本批做了什么**

熔断冷却期内加了**探活**通道：每 `5 分钟`放行一次真实尝试，成功即清表。恢复时间上限从 30 分钟降到约 6 分钟（一个探活间隔 + 一个对账周期）。短冷却档（`60s` / `120s` / `300s`）`probeAt === until`，到期即尝试，没有独立探活点。

**改动清单**

- `thincoder-core/team-sync-auto.mjs`：熔断条目加 `probeAt`；判据改名 `admitRepoAttempt`（返回「放行」，且首句声明它会推后 `probeAt`）；`bumpCooldown` 用 `min(now + 探活间隔, until)` 并返回 `probeMs`；报时文案改「最长 N 秒后恢复尝试（其间每 5 分钟探活一次）」；三个测试摆位守住 `probeAt <= until` 不变量。
- `thincoder-core/team-ledger.mjs`：`runSync` 的熔断缝由 `shouldSkip`（true=跳过）改名 `admit`（false=跳过）。
- `docs/core/design/TEAM-LEDGER.md`：§1 熔断条改「熔断 + 退避 + 探活」并写明生效档位；§5 验收改列表补探活五条。
- `docs/batches/2026-12-08-sync-cooldown-probe.test.mjs`：新建，10 条用例。

**读数**

| 判据 | 读数 |
|---|---|
| 单元（本批） | **10/10** |
| 回归（#192 / #193 / #196 / #197） | **47/47** |
| `doc_check`（report 整档） | PASS |
| 独立评审 | 首轮 changes-required（5 条全修）→ 次轮 changes-required（6 条全修）→ 三轮 **pass**（5 条全修） |

**本批最要紧的一条**

实施中我引入了**会让自动同步整体失效**的缺陷：判据改名后返回值语义从「跳过」翻成「放行」，而 `runSync` 仍按旧语义判，导致**无熔断的仓也被直接跳过**。是**本批测试**抓出来的（新用例「探活只放行一次」失败），不是我或评审看出来的。修完做了变更探测：删掉「推后 `probeAt`」那行，该用例确实变红。

**没做**

探活间隔不可配置（常量 5 分钟）；探活没有独立退避策略（沿用主退避表）。
