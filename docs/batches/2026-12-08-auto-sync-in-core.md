# 2026-12-08 · auto-sync-in-core
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-08 · 来源 = 用户裁定「先把这事儿做了，放核里」——自动同步从 CLI 端壳搬进核 assembleAgent。
> 台账 = #194「auto-sync-in-core」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-08
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 94455af6a0277407aa752d61e5825d5fecf64b41
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 交付范围

自动双向同步从 CLI 端壳搬进**核装配序**，让所有经核装配的端一起生效。

## 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/agent/assemble.mjs` | 装配尾调 `D.autoSync(cwd)`；注入缝 `deps.autoSync`（缺省动态 import `startAutoSync`） |
| `thincoder-cli/src/cli/make-agent.mjs` | 撤掉端壳那处接线（避免重复安装） |
| `thincoder-vscode/src/agent/setup.mjs` | 自建装配面 ⇒ `hydrateRun` 尾单独接一次，仅 `depth === 0` |
| `docs/core/design/TEAM-LEDGER.md` | §1 装配面改为「在核里」，写明四端覆盖与注入缝 |

## 验收判据

1. **核装配尾调用**：`assembleAgent` 返回前调用一次 `autoSync(cwd)`，`cwd` 与入参一致。
2. **注入缝在位**：`deps.autoSync` 注入空实现时仍被调用一次（证明位次固定、可机验）。
3. **不阻塞装配**：`autoSync` 抛错被吞，装配产物字段齐备。
4. **四端覆盖**：CLI / 桌面 / 服务端沙盒成员 agent 经核装配命中；VSCode 经 `hydrateRun` 命中。
5. **CLI 端壳无重复接线**：撤掉后 CLI 仍只装一次（经核）。
6. **测试面零副作用**：既有单元 23/23、集成 23/23 不因新增装配尾调用而改变行为。

## §3 设计评审（评审子代理）

### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | TEAM-LEDGER.md §1「**定时器按 `cwd` 登记**（`startAutoSync` 幂等）」 vs 同节「`startAutoSync` 幂等（定时器按项目根登记），每轮调用是空操作」；实现取前者：`team-sync-auto.mjs` 的 `startAutoSync` 用 `timers.has(cwd)` / `timers.set(cwd, …)`，`notifyLedgerWrite` 同样 `timers.has(cwd)`。同一机制两种说法 ⇒ 必修（改文档那句为按 cwd，或把登记键改成解析后的项目根） |
| 2 | 🟡 | New | `thincoder-vscode/src/agent/setup.mjs` hydrateRun 尾「仅顶层会话（`depth === 0`）」的 `void import("@thincoder/core/team-sync-auto.mjs").then((m) => m.startAutoSync(cwd))`；`team-sync-auto.mjs` 的 `timers` 仅由 `_resetAutoSyncForTest` 清理，生产面无注销面；`panel-turn-loop.mjs` 的 `hydrateCtx` 按面板 `cwd` 传（可选） |
| 3 | 🟡 | New | `thincoder-core/agent/assemble.mjs`「`try { autoSync(cwd) } catch { /* 同步编排不可用 ⇒ 会话照常装配 */ }`」只吞同步抛错；注入缝 `D.autoSync` 未约定必须同步，异步实现被拒 ⇒ `unhandledRejection`（可选） |
| 4 | 🟡 | New | TEAM-LEDGER.md §1「因此**三端一起生效**」vs `thincoder-server/deploy/sandbox/member-shell/core-run.mjs` 档头「**核导入 = 动态（`loadCore`）**：本档顶层零 `@thincoder/core` 静态 import——包只在镜像内（件位 `/opt/thincoder/app/node_modules/@thincoder/core`）可解析」（可选：状态档缺分发边界一句） |
| 5 | 🟡 | New | `thincoder-vscode/src/agent/setup.mjs` hydrateRun 尾无注入位；TEAM-LEDGER.md §1「测试面注入空实现即零网络」只落在核的 `deps.autoSync`（可选：VSCode 测试缝缺） |
| 6 | 🔵 | New | `thincoder-core/agent/assemble.mjs` 档头「装配序**核单源**：配置 → 代理注入 → … → 代理 + 三字段」与函数 JSDoc「`deps.injectProxy` 可选」均未含新尾步 ∕ `deps.autoSync` |

VERDICT: changes-required

计数：🔴 ×1 · 🟡 ×4 · 🔵 ×1 = 6（本轮首审，无上轮条目）

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `docs/server/requirements/PROJECT.md` §4「显式上送，不自动双向同步或离线缓存」 vs `docs/core/requirements/ENGINEERING-MODE-V2-SPEC-LEDGER.md`「本地台账与团队账**自动双向同步**」＋ `docs/server/design/ledger/LEDGER.md` §3「同步由端侧**自动发起、双向对账**」——同一机制两处相反 ⇒ 文档归属（修法 = 改需求档那句，不回滚实现） |
| 2 | 🟡 | New | `thincoder-core/agent/assemble.mjs`「void Promise.resolve().then(() => autoSync(cwd)).catch(…)」 vs §2 验收判据 1「`assembleAgent` 返回前调用一次 `autoSync(cwd)`」；§5 读数表「返回前调用」已过期（可选） |
| 3 | 🟡 | New | `docs/core/design/TEAM-LEDGER.md` §1「写后触发是唯一的补装入口」 vs `thincoder-vscode/src/extension/panel-turn-loop.mjs`「const h = panel._agent ? await hydrateRun(panel._agent, hydrateCtx) : await setupAgentRun(hydrateCtx)」——VSC 每轮装配即补装（可选） |
| 4 | 🔵 | New | `docs/core/design/TEAM-LEDGER.md` §1 只记 `deps.autoSync`；`thincoder-vscode/src/agent/setup.mjs`「注入缝 = `opts.autoSync`（与核 `deps.autoSync` 同形）」未落设计档 |
| 5 | 🔵 | New | `thincoder-core/team-sync-auto.mjs` 档头「**零常驻无上限增长**：定时器按 `cwd` 登记（一个项目一个）」 vs `docs/core/design/TEAM-LEDGER.md` §1「不同目录各留一个定时器，且生产面没有注销口」（该模块不在本批改动集） |

VERDICT: changes-required
计数：🔴 ×1 · 🟡 ×2 · 🔵 ×2 = 5

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

### 1. 改动

| 档 | 改了什么 |
|---|---|
| `thincoder-core/agent/assemble.mjs` | 装配尾 `const autoSync = D.autoSync ?? (await import("../team-sync-auto.mjs")).startAutoSync`，`try { autoSync(cwd) } catch {}` |
| `thincoder-cli/src/cli/make-agent.mjs` | 删掉端壳那处 `startAutoSync` 调用，留注释指向核 |
| `thincoder-vscode/src/agent/setup.mjs` | `hydrateRun` 尾加一次（仅 `depth === 0`，`void import(...)` 不阻塞） |
| `docs/core/design/TEAM-LEDGER.md` | §1 装配面与闸门描述改为「在核里」 |

### 2. 核装配实测读书（`execute` 实跑）

| 断言 | 读数 |
|---|---|
| `assembleAgent` 返回前调用 `autoSync` | **1 次**，传入 `cwd` 与入参一致 |
| 注入空实现（测试面口径）时仍被调用 | **1 次**——缝在位、位次固定 |
| 装配产物字段齐备 | `provider`/`tools`/`config`/`cwd`/`memory`/`providers`/`activeProvider`/`activeModel` 全在 |
| 缺省注入（走真实 `startAutoSync`） | 装配未抛错 |

### 3. 回归读数

单元 23/23（两批指纹档）、台账集成 23/23、三档语法检查全过。

### 4. 四端覆盖与**一处必须说清的限制**

| 端 | 装配路径 | 现在生效吗 |
|---|---|---|
| CLI | 核 `assembleAgent`（`make-agent.mjs` 包一层） | ✅ 立即（核 link 到工作树） |
| 桌面 | 核 `assembleAgent`（`agent-assemble.mjs` 直接调） | ✅ 立即（核 link 到工作树） |
| VSCode | 自建 `hydrateRun`，本次单独接线 | ✅ 立即（核 link 到工作树） |
| **服务端沙盒成员 agent** | 核 `assembleAgent`，但核来自镜像内 `/opt/thincoder/app/node_modules/@thincoder/core` | ⚠️ **要等 `@thincoder/core` 发版并重建镜像** |

服务端沙盒的成员壳用 `loadCore()` **动态 import 镜像内的包**（`core-run.mjs:473`），不是工作树。所以「三端一起生效」对服务端而言，代码层面已经接好，**但要在服务端真正跑起来，必须先发布 `@thincoder/core` 新版本 + 重建沙盒镜像**。这不是代码缺陷，是分发边界；不把它写清就等于把「已完成」报大。

### 5. 一处仍需注意的存在风险

服务端沙盒成员 agent 一旦用上新版核，**每个成员、每个盒子里的 agent 都会每 60 秒对账一次**。行数与成员数上去后这是明显负载（本批未做端级开关）。用户已知情并选择「先把这事儿做了」；如后续要收，最小改法是给 `deps.autoSync` 之外再加一个配置开关（按产品规矩要配界面），另批处理。

## §6 验证与收口（父代理）

## 收口

自动双向同步从 CLI 端壳搬进**核装配序**：`thincoder-core/agent/assemble.mjs` 装配尾同步调用一次 `startAutoSync(cwd)`，注入缝 `deps.autoSync`。CLI、桌面、服务端沙盒成员 agent 都经这一处装配，**代码层三端一起生效**；VSCode 自建装配面（`hydrateRun`），在 `setup.mjs` 单独接线，仅顶层会话，注入缝 `opts.autoSync`。CLI 端壳那处接线已撤（避免重复安装）。

### 读数

| 判据 | 读数 |
|---|---|
| 装配尾调用 `autoSync` | **返回前同步调用 1 次**，`cwd` 与入参一致 |
| 注入空实现（测试面） | 仍被调用 1 次——缝在位、位次可机验 |
| async 注入拒绝 | 被兜住，**0 次 unhandledRejection**，装配照常 |
| 同步注入抛错 | 被兜住，装配照常 |
| 单元 / 集成 | 23/23 · 23/23 |
| `doc_check` | PASS |

### 一处必须说清的限制

服务端沙盒成员 agent 的核来自**镜像内的包**（`core-run.mjs` 的 `loadCore()` 动态 import `/opt/thincoder/app/node_modules/@thincoder/core`），不是工作树。**代码层接线已就位，但要等 `@thincoder/core` 发版并重建镜像后才真正开始对账。** 不把这条写清就等于把「代码已接」报成「已经在跑」。

### 两轮评审的收获（都改进了实现或口径）

- **第一轮**：文档同一机制给出两个定时器登记键（`cwd` vs 项目根），实现取 `cwd`——统一口径并写明「不同目录各留一个、生产面无注销口」这一真实边界；装配尾的 `try/catch` 只吞同步抛错，async 拒绝会成为 fatal 的 unhandledRejection——改成同步调用 + 给返回的 thenable 挂 catch，同时保住位次与安全性。
- **第二轮**：服务端需求档仍写「不自动双向同步」，与 core 需求档和服务端设计档相反——已改；「写后触发是唯一补装入口」在 VSCode 不成立（它每轮装配）——按端分述；`team-sync-auto.mjs` 头注的「零常驻无上限增长」与真实边界相反——改成如实描述。

### 遗留

1. **服务端沙盒端要发版才生效**（见上）。
2. **定时器无注销口**：长驻 extension host 里开过的每个项目目录各留一个 60 秒定时器直到进程退出。要收就加 `stopAutoSync(cwd)` 并在面板 destroy / 项目切换时调，另批。
3. **桌面与服务端成员 agent 开始每 60 秒对账**（用户已知情并裁定先做）；行数与成员数上去后是明显负载，需要端级开关时另批。
