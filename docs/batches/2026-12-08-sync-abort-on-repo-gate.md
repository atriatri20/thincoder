# 2026-12-08 · sync-abort-on-repo-gate
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-08 · 来源 = 用户 2026-12-08 19:12 裁定「可以」（前一轮发现：整仓级 400 不中止逐行推送，thincoder 195 + database 39 = 234 请求/分钟）。
> 台账 = #196「sync-abort-on-repo-gate」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-08
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = a05c1e51cbbe20acb4a763c5a20a72463633061e
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**任务**：同步推送循环遇到「整仓级」拒绝时中止本轮该仓推送，而不是把每一行都试一遍。

**为什么**：`pushRow` 的错误是逐行捕获的，整仓级 400（该仓未登记）/ 403（无写权）对仓内每一行都成立，却仍逐行发请求。实测 thincoder 195 行 + database 39 行 = **234 个必然失败的请求/分钟**。整仓级错误一旦确认，剩下的行结论完全相同，没有逐行重试的信息价值。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/team-ledger.mjs` | push 循环加整仓级中止：首次命中即对剩余行填同一原因并跳出 |
| `docs/core/design/TEAM-LEDGER.md` | §1 补一条纪律：整仓级拒绝 = 本轮中止，仓内其余行同因 |
| `docs/batches/2026-12-08-sync-abort-on-repo-gate.test.mjs` | 新建单元测试（整仓级中止、逐行级不中止） |

**验收判据**

1. 整仓级 400/403 命中后，后续行**零网络请求**，回执里每行仍带同一可读原因。
2. 逐行级失败（非法状态迁移、正文超长）**不中止**，后续行照常尝试。
3. 未命中的行行为与改前一致。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | New | 本批测试 `_setGitRunnerForTest(() => ({ status: 0, stdout: "https://gitee.com/shanghai-xinbo/abort-demo.git\n" }))` ∥ `realGitRun` 的 `String(execFileSync(...)).trim()` ∥ 兄弟测试 `_setGitRunnerForTest((_cwd, args) => (args[0] === "rev-parse" ? dir : REPO))` |
| 2 | 🟡 | New | `docs/core/design/TEAM-LEDGER.md` §1「五道纪律」 ∥ `team-sync-auto.mjs` 头注「四道纪律」 |
| 3 | 🟡 | New | `isRepoLevelError` 只判 403 ∥ 400 含「该仓未登记」∥ `items.mjs` `createItem` 的 `if (!caps.can.view) throw new HttpError("not_found", PROJECT_NOT_FOUND_MESSAGE)` |
| 4 | 🔵 | New | `runSync` 头注「网络 / 认证类失败在首次请求即抛，由调用面处置」 ∥ `pushRow` 的 `catch (e)` |
| 5 | 🔵 | New | `docs/core/design/TEAM-LEDGER.md` §5「验证」无本机制条目 |
| 6 | 🔵 | New | `docs/core/design/TEAM-LEDGER.md` §1「判据见 `isRepoLevelError`」（该符号非 export） |
| 7 | 🔵 | New | 本批测试 `import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"` — `rmSync` / `mkdirSync` 未使用 |

VERDICT: pass
计数：🔴 0 · 🟡 3 · 🔵 4（表内条目 7）

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**改了什么**

1. `team-ledger.mjs` 的 `request`：`!res.ok` 抛出的 `Error` 附带 `err.status`——判据用状态码，不靠文案。
2. 新增 `isRepoLevelError(e)`：`403` 恒为整仓级；`400` 只有文案含「该仓未登记」算整仓级；其余 400（非法迁移、正文超长、uid 形非法）是行级。
3. `pushRow` 的失败回执带 `repoLevel` 标记（未通过 `request` 的两种早退路径不带，即视为行级）。
4. `runSync` 推送循环：命中整仓级失败即记 `abortWhy`，其后每一行直接填同一原因、**不再发请求**；行级失败不中止。

**验证读数**

| 场景 | 改前 | 改后 |
|---|---|---|
| thincoder（该仓已在服务端注销登记）196 行 | 196 个 POST | **1 个 GET + 1 个 POST** |
| 回执行数 | 196 | 196（每行仍有可读原因，末行带「本轮中止：」前缀） |
| 单元（本批） | — | **4/4** |
| 回归（#192 / #193 单元） | — | **27/27** |
| `doc_check` | — | PASS |

**收敛方向**：判据优先用状态码。「未登记」这一支只能靠文案（服务端两类 400 同 `error.type`）；文案若改，最坏退化成逐行试（即本条优化之前的行为），**不会错判成中止**——这是有意的失败方向。

**没做**：整仓级拒绝后仍每 60 秒重试一次（1 个请求/轮）。再压需要「仓级熔断 + 退避」，属于新机制，未在本批范围。

## §6 验证与收口（父代理）

**本批做了什么**

整仓级拒绝（网络/401 这类 fatal、无写权 403、仓不可见 404、该仓未登记 400）一旦确认即中止本轮推送；行级 400 不中止。判据优先用状态码，仅「未登记」一支靠文案，且文案若改只会退化成逐行试（改前行为），不会错判成中止。

**改动清单**

- `thincoder-core/team-ledger.mjs`：`request` 给非 2xx 与 fatal 类错误带 `status` / `fatal` 标记；新增 `isRepoLevelError`；`pushRow` 回执带 `repoLevel`；`runSync` 推送循环命中即中止。
- `thincoder-core/team-sync-auto.mjs`：头注由「四道纪律」改为「五道纪律」并补该条（原为与设计档不一致的第二份计数副本，现标注正文在 `TEAM-LEDGER.md` §1）。
- `docs/core/design/TEAM-LEDGER.md`：§1 加第五条纪律并去掉对私有符号的点名；§5 补本机制验收口径。
- `docs/batches/2026-12-08-sync-abort-on-repo-gate.test.mjs`：新建，7 条用例。

**读数**

| 判据 | 读数 |
|---|---|
| thincoder（已在服务端注销登记）196 行 | 改前 196 POST → 改后 **1 GET + 1 POST** |
| 回执完整性 | 196 行每行仍有可读原因，末行带「本轮中止：」前缀 |
| 单元 | **7/7** |
| 回归（#192 / #193 单元） | **30/30** |
| `doc_check` | PASS |
| 独立评审 | 首轮 `VERDICT: pass`，7 条建议全修 |

**评审修复的两处真缺陷**

1. 判据漏了 `404`（仓已登记但无 `can.view` ⇒ 每行 404，仍逐行发 N 个请求）与网络/401（每行各吃一次 15 秒超时）——同一形态的覆盖缺口，已并入。
2. 测试的假 git 面返回对象而真实契约是 `String(...).trim()` 字符串，导致 `repo` 变成 `[object Object]` 而断言全绿——假面不忠实，已改为按 args 返回字符串并断言上送 `repo` 是 origin 原文。

**没做**

整仓级拒绝后仍每 60 秒重试一次（现为 1 个请求/轮）。再压需要「仓级熔断 + 退避」，是新机制，不在本批范围。
