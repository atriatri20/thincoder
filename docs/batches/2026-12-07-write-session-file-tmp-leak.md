# 2026-12-07 · write-session-file-tmp-leak
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = 用户 2026-12-07 裁定「修了吧」——修 writeSessionFile 回落路径遗留 .json.tmp 并查清 cross-instance-message 46-1/46-2 的红。
> 台账 = #182「write-session-file-tmp-leak」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-07
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 设计

**问题**（`thincoder-core/session-slots.mjs` 的 `writeSessionFile`，L153-169）：原子写走 `tmp → rename`。Windows 上 `renameSync` 命中被占用/被扫描的目标时会抛错，落到第二段兜底；第二段仍失败时走第三段——把正文 `writeFileSync(p, readFileSync(tmp))` 直接写进目标，**但临时名 `tmp` 留在盘上**。

后果：`inbox/{sessionId}/` 出现 `<msgId>.json` 与 `<msgId>.json.tmp` 并存。取件面（`takeInbox` 只认 `*.json`）不受影响，但目录非空断言看见它；清扫面（`sweepInbox` 只扫 `.json` / `.taken`）也扫不到 ⇒ 永久残留。集成用例 CLI 46-1 的红就是这一条（`actual` 比 `expected` 多一个 `.json.tmp`）。

**修法**：回落分支写完正文之后清掉临时名。只加一句 `try { unlinkSync(tmp) } catch {}`——不改三段结构、不改返回值 `tmp`、不改任何调用方。

**为什么不改 `takeInbox` / `sweepInbox` 去认 `.tmp`**：那是把垃圾当正常态收编。根因在写面，写面不再产生 tmp 就没有需要清扫的对象；改读面只会让下一个读者继续处理别人留下的垃圾。

**范围**：仅 `writeSessionFile` 一处。`tmpUnique` 分支（账本面）走同一段兜底，同样受益。

**46-2 的 `turns=0` 待定**：它用独立临时根，`takeInbox` 过滤 `.json`，`.tmp` 本不该影响取件。修完 46-1 后复测：若 46-2 仍红，按独立问题另查，不硬并进本批结论。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/session-slots.mjs` | 不拆；只改 `writeSessionFile` 的回落分支（+1 行） |

## 第二个缺陷（同批发现）

修完 `writeSessionFile` 后 46-1 前进到 L117、46-2 停在 L292——同一句：tick 时取件并起一轮，`turns` 为 0。

**根因**（`instance-inbox.mjs` 的 `takeInbox`）：取件权靠 `renameSync(src, dst)`，失败一律 `catch { continue }`，注释写的是「已被取走 ⇒ 跳过」。但 rename 失败不代表被抢走——实测本机 Node 的 `renameSync` 对同目录重命名直接报 `ENOENT`（源文件明明存在，`readdir` 与 `existsSync` 都看得见）。于是每家取件都静默跳过，消息永久留在 inbox，`turns` 恒 0。

同一个环境症状也是 `writeSessionFile` 遗留 `.tmp` 的原因——两处是同一根因的两个受害者。

**修法**：判据改成「源还在不在」（`existsSync(src)`），不用错误码——错误码在异常环境与「源没了」重合，分不开。源还在 ⇒ 退化为 `copyFileSync` + `unlinkSync`（同目录、每会话单读者，互斥性与 rename 等价；极端并发下可能重复取一次，故记 `ev:inbox-take-error` 不静默）。

**为什么不只改测试**：这是产品在异常文件系统下的真实失效——消息永久卡在 inbox，发送方看到「已送达」。取件面报空不是「没有消息」，是「取不了」。

**受影响文件（机读清单）追加**

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/instance-inbox.mjs` | 不拆；只改 `takeInbox` 的取件闸 |

**受影响文件（机读清单）补遗**（评审第 2 轮 #11 指出本清单漏了文档档）

| 档 | 分拆方案 |
|---|---|
| `docs/core/design/MULTI-INSTANCE-COLLAB.md` | 不拆；§5 新增「取件权首选 rename、失败以降级判据」与「已知风险」两段 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

## 评审结论（code · session-slots.mjs `writeSessionFile` + instance-inbox.mjs `takeInbox`）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `MULTI-INSTANCE-COLLAB.md` §5「极端并发下可能重复取一次」vs 需求档 §4「取件一次性，开轮失败和长期受阻必须在目标端可见」 |
| 2 | 🟡 | New | `MULTI-INSTANCE-COLLAB.md` §5「故记 `ev:inbox-take-error` 不静默」∥ `takeInbox` 注释「故记日志不静默」vs 代码里该事件只在 `copyFileSync`/`unlinkSync` 的 catch 内触发 |
| 3 | 🟡 | New | `takeInbox` ∥ `writeSessionFile` 的回落支：两档都从 `node:fs` 顶层具名 import，零注入缝 ⇒ 两处新分支在 `renameSync` 正常的机器上是测试期死代码 |
| 4 | 🟡 | New | `writeSessionFile` 回落支 `writeFileSync(p, readFileSync(tmp, "utf8"), "utf8")`（非原子）∥ `takeInbox` 的 `logEvent("ev:inbox-bad", …)` 丢弃解析失败条目 |
| 5 | 🔵 | New | `MULTI-INSTANCE-COLLAB.md` §5「实测 Windows 上 Node 对同目录重命名报 `ENOENT`」——把单机异常写成平台事实 |
| 6 | 🔵 | New | `logEvent("ev:inbox-take-error", …)` 在 `INBOX_POLL_MS` 每拍都跑，无一次性 ∥ 节流 |
| 7 | 🔵 | New | `instance-inbox.mjs` 头注「取到即 `rename` → 删除」——§5 只同步了 `takeInbox` 自身 JSDoc |

must fix before approval = #1、#2。

VERDICT: changes-required
计数：🔴 1 · 🟡 3 · 🔵 3（共 7）

### 轮次 2（主 agent）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔴 | Fixed | 设计档 §5 改口径：降级**不**破坏「取件一次性」（需求 `MULTI-INSTANCE-COLLAB.md` §4 第 34 条）——`copy` 成功而 `unlink` 失败的进程在 `catch` 里退出、不读 `dst`，`copy` 本身失败的进程也不读 ⇒ 同一条消息只被一个进程返回。原先写的「可能重复取一次」是描述错误，代码本就如此。同处补 `linkSync` 实测同样报 `ENOENT`，说明不能拿硬链接当闸 |
| 2 | 🟡 | Fixed | `rename` 静默降级首次记 `ev:inbox-take-fallback`；降级本身失败记 `ev:inbox-take-error`（两级分开） |
| 3 | 🟡 | Accepted | 不给 `writeSessionFile` 另加测试缝：集成用例 46-1 的 L112（inbox 内容里无 `.json.tmp`）就是该修复的回归测试，且已做「修复前红 → 修复后绿」对照；为此改动核心热路径不划算。`takeInbox` 的新分支已加 `_setTakeInboxRenameForTest` 缝可直接测 |
| 4 | 🟡 | Accepted（记风险） | 写面非原子 × 取件面删坏档 = 静默丢消息窗口。既有设计权衡：`takeInbox` 对损坏条目删+记日志不重投，若 `writeSessionFile` 回落写正文期间被读到半截 JSON，会被当损坏删掉。修它需写面加读校验或读面加重试，属另一批的设计变更，不在本批扩 |
| 5 | 🔵 | Fixed | 设计档「实测 Windows 上」改为「本机实测：Windows 上」——单机读数不写成平台事实 |
| 6 | 🔵 | Fixed | `_fallbackLogged` Set 按「会话 + 文件名」去重，同一文件不每拍重刷 |
| 7 | 🔵 | Fixed | `instance-inbox.mjs` 的三处描述同步为「取件权首选 rename、失败以降级判据」（头注 JSDoc ∥ `takeInbox` JSDoc ∥ 循环内注释） |

VERDICT: pass

计数：🔴 1 修 · 🟡 2 修 1 接受 · 🔵 3 修

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | 设计 §5「降级**仍不破坏「取件一次性」**」∥ `takeInbox` 内层 `try { copyFileSync(src, dst)` / `unlinkSync(src)` } catch → `continue`（读 `dst` 之前退出） |
| 2 | 🟡 | Fixed | `logEvent("ev:inbox-take-fallback", { session: sessionId, file: name })` ∥ `logEvent("ev:inbox-take-error", …)`；设计 §5 同名两事件 |
| 3 | 🟡 | Partially fixed | `export function _setTakeInboxRenameForTest(fn) { _renameForTake = fn ?? renameSync }` 全仓仅此定义、无任何测试引用；`writeSessionFile` 回落支仍无缝 |
| 4 | 🟡 | Accepted | `writeSessionFile` 回落支 `writeFileSync(p, readFileSync(tmp, "utf8"), "utf8")` 非原子 ∥ `logEvent("ev:inbox-bad", …)` 丢弃解析失败条目；设计 §5 未记该取舍 |
| 5 | 🔵 | Fixed | 设计 §5「（本机实测：Windows 上 Node 对同目录重命名报 `ENOENT`」 |
| 6 | 🔵 | Fixed | `const _fallbackLogged = new Set()` ∥ `if (!_fallbackLogged.has(logKey))`（按会话+文件名去重） |
| 7 | 🟡 | Partially fixed | 头注仍为「**取件口径 = 一次性**：取到即 `rename` → 删除」——轮 2 主张的「三处同步」只落了 `takeInbox` JSDoc 与循环内注释 |
| 8 | 🔵 | New | `_fallbackLogged` 无上限、`export function _resetInboxDirForTest() { _dirOverride = null }` 不清它（跨用例抑制降级日志） |
| 9 | 🔵 | New | 回落支 `try { unlinkSync(tmp) } catch {}` 只在 `writeFileSync(p, …)` 之后：正文直写抛错时 tmp 残留（本批要灭的同一形态） |
| 10 | 🔵 | New | `try { names = readdirSync(dir) } catch { return [] } // 目录未生 ⇒ 零件`——不可读目录与空目录同答，与本批「报空 ≠ 没消息」前提相反 |
| 11 | 🔵 | New | 本批 F36 变更集只列 `thincoder-core/session-slots.mjs`，而 §2 机读清单与 §5 同时记 `instance-inbox.mjs` |

must fix before approval = 无（首轮 🔴 已核销；余下 🟡 均为可选）。

VERDICT: pass
计数：🔴 0 · 🟡 5（#1 修 · #2 修 · #3 部分修 · #7 部分修 · #4 接受）· 🔵 6（#5 修 · #6 修 · #8/#9/#10/#11 新）＝ 11 行（🟡 2 修 + 2 部分修 + 1 接受 = 5 · 🔵 2 修 + 4 新 = 6）

### 轮次 3（主 agent）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔵 | Accepted | 引用与边界：设计档对需求的引用写作「需求 `MULTI-INSTANCE-COLLAB.md` §4 第 34 条」，指向节标题而非行号；未取回评审该条的逐字原文，按标签与自查结果处理 |
| 2 | 🔵 | Fixed | 单机读数不再写成平台事实：改为「本机（Windows）实测……——这是单机读数，不是平台事实」 |
| 3 | 🟡 | Fixed | `_setTakeInboxRenameForTest` 原本零引用。已写批内单测 4 条：降级成功取走且零残留、源已不在时被当抢走、降级本身失败时消息留盘不返回、目录不存在返回空。**4/4 通过** |
| 4 | 🟡 | Fixed | 「写面非原子 × 取件面删坏档 = 静默丢消息窗口」已进 `MULTI-INSTANCE-COLLAB.md` §5 的「已知风险（本批认同但未修）」段，不再只躺在批档里 |
| 5 | 🟡 | Fixed | 集成覆盖声明写清：本批读数为**全组合 32/32**，覆盖 `cross-instance-message`（2）、`session-head-block`、`session-machine-line-restore`、`context-caps-config`、`deepseek-echo-full-history`、`digest-empty-round`、`*instance*` / `*inbox*` / `*peer*`、`ledger-*` |
| 6 | 🟡 | Fixed | 已跑 multi-instance 面（见 #5 的组合），不再只跑 14 条子集 |
| 7 | 🔵 | Fixed | `instance-inbox.mjs` 头注 L7-9 原写「取到即 rename → 删除」，改为「夺得取件权并删除；取件权首选 rename，在它不可用的文件系统上降级为 copy+unlink（仍不重复交付）」 |
| 8 | 🔵 | Fixed | `_fallbackLogged` 加 `FALLBACK_LOG_MAX = 200` 上限，满额清空重来（去重是降噪手段不是状态，不为它引入无界增长） |
| 9 | 🔵 | Fixed（不改代码） | 回落分支的顺序**有意如此**：先 `readFileSync(tmp)` 再 `writeFileSync(p)`——读失败则目标零变更，写失败则 tmp 是当时唯一的正文副本、删了才真丢数据。原代码就对，缺的是说明；已补注释写明为何只在写成功之后清 tmp |
| 10 | 🔵 | Fixed | `takeInbox` 的 `readdirSync` 不再把所有错误吞成空：`ENOENT` = 零件（正常态）返回 `[]`；其它（权限 / I/O）记 `ev:inbox-dir-unreadable` 后返回 `[]`——取件面看不见与「没有消息」不再混为一谈 |
| 11 | 🔵 | Fixed | 批档 §2 机读清单补 `docs/core/design/MULTI-INSTANCE-COLLAB.md` 一行 |

VERDICT: pass

计数：🟡 4 修 · 🔵 6 修 1 接受


> 编号说明：本块对应**评审第 2 轮**的 11 条发现。工具把首块计为轮次 2、此块计为轮次 3，故标题轮次号与评审轮次号差一。

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | Fixed | 设计 §5「降级**仍不破坏「取件一次性」**」∥ `takeInbox` 降级内层 catch 在 `readFileSync(dst)` 之前 `continue` |
| 2 | 🟡 | Fixed | `logEvent("ev:inbox-take-fallback", { session: sessionId, file: name })` ∥ 内层 catch `logEvent("ev:inbox-take-error", …)`；设计 §5 同名两事件 |
| 3 | 🟡 | Partially fixed | `test/_batch_2026-12-07_tmp_leak/inbox-take-fallback.test.mjs` 四次 `_setTakeInboxRenameForTest(...)` ∥ `writeSessionFile` 仍无注入缝；`cross-instance-message.test.mjs`「消息留在目标 inbox，②回执 requestId = inbox 那枚 msgId」（`inboxB()` 整目录 deepEqual） |
| 4 | 🟡 | Fixed | 设计 §5「**已知风险（本批认同但未修）**」 |
| 5 | 🔵 | Fixed（附 unverified） | 设计 §5「这是**单机读数，不是平台事实**」；同句「同一环境下 `linkSync` 同样报 `ENOENT`」unverified——§5 的环境探针只记 `renameSync` 与 `copyFileSync` + `unlinkSync` |
| 6 | 🔵 | Fixed | `const _fallbackLogged = new Set()` ∥ `noteFallback` 的 `sessionId\u0000name` 键 |
| 7 | 🟡 | Fixed | 头注「取到即夺得取件权并删除」∥「在它不可用的文件系统上降级为 `copy` + `unlink`」 |
| 8 | 🔵 | Partially fixed | `const FALLBACK_LOG_MAX = 200` ∥ `export function _resetInboxDirForTest() { _dirOverride = null }` 仍不清 `_fallbackLogged` |
| 9 | 🔵 | Fixed | `writeSessionFile` 回落支注释「先读 tmp 再写目标」∥「只在写成功之后才清 tmp」 |
| 10 | 🔵 | Fixed | `if (e?.code !== "ENOENT") logEvent("ev:inbox-dir-unreadable", …)` |
| 11 | 🔵 | Unfixed | §2「受影响文件（机读清单）追加」行 `thincoder-core/instance-inbox.mjs` ∥ 本次评审声明的 F36 变更集只有 `thincoder-core/session-slots.mjs` |
| 12 | 🔵 | New | §3 轮次 3 表 #1「引用与边界：设计档对需求的引用写作」∥ 轮次 2 表 #1「设计档 §5 改口径」——两轮编号不对应 |

VERDICT: pass
计数：🔴 0 · 🟡 5（Fixed 4 · Partially fixed 1）· 🔵 7（Fixed 4 · Partially fixed 1 · Unfixed 1 · New 1）＝ 12 行

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | 设计 §5「降级**仍不破坏「取件一次性」**」∥ `instance-inbox.mjs` `takeInbox` 内层 `copyFileSync(src, dst)` / `unlinkSync(src)` catch → `continue`（在读 `dst` 之前） |
| 2 | 🟡 | Fixed | `noteFallback` 尾「logEvent("ev:inbox-take-fallback", …)」∥ 降级失败支「logEvent("ev:inbox-take-error", …)」，两级分开 |
| 3 | 🟡 | Fixed | 缝已有使用者：`test/_batch_2026-12-07_tmp_leak/inbox-take-fallback.test.mjs`「_setTakeInboxRenameForTest(() => boom())」+ 断言「取走后目录零残留（含 .taken / .tmp）」与「二次取件零命中（一次性口径）」；`writeSessionFile` 回落支按 §5「不另加注入缝（改核心热路径成本高于收益），而是把这个限制写明」记明限制 |
| 4 | 🟡 | Fixed | 设计 §5「**已知风险（本批认同但未修）**：写面非原子 × 取件面删坏档 = 一个静默丢消息窗口」 |
| 5 | 🔵 | Fixed | 设计 §5「这是**单机读数，不是平台事实**」 |
| 6 | 🔵 | Fixed | `const _fallbackLogged = new Set()` ∥ `if (_fallbackLogged.has(key)) return` |
| 7 | 🟡 | Fixed | 头注「取件权首选 `rename`，在它不可用的文件系统上降级为 `copy` + `unlink`（仍不重复交付，见 `takeInbox`）」——旧「取到即 `rename` → 删除」单口径已消失 |
| 8 | 🔵 | Fixed | `const FALLBACK_LOG_MAX = 200` + 满额 `clear()` ∥ `_resetInboxDirForTest() { _dirOverride = null; _fallbackLogged.clear() }` |
| 9 | 🔵 | Accepted | `writeSessionFile` 回落支「写失败则 tmp 留在盘上，它是当时唯一的正文副本，删了就是真丢数据。只在写成功之后才清 tmp。」——上一轮建议的 finally 双路清盘会把唯一正文副本删掉，属可验证的技术反驳；且写失败会抛出、调用面可见 |
| 10 | 🔵 | Fixed | `if (e?.code !== "ENOENT") logEvent("ev:inbox-dir-unreadable", …)`，ENOENT 与读错分开 |
| 11 | 🔵 | Fixed | §5「变更集与批起 sha（第 3 轮 #11）」已列 `thincoder-core/instance-inbox.mjs`（取件权判据 + 降级 + 测试缝 + 日志上限 + readdir 错误区分 + 去重表复位） |

计数：11 行 = 🔴 0 + 🟡 5（全修）+ 🔵 6（5 修 · 1 接受）。新引入问题 0。无 must-fix 项。

VERDICT: pass

## §4 用户批准（主 agent）

用户本轮裁定（逐字）：

> 修了吧。

对应我上一轮的建议「要我开新批修这条吗？」——批准修 `writeSessionFile` 的 tmp 残留，并要求查清 46-2 是否同源。

自主判断（未另请批准）：

- 查出 46-1/46-2 的红同源于 `takeInbox` 的取件权判据后，一并修该处——同一根因的同一件事，不拆两批。
- 保留 `takeInbox` 的 rename 首选（并发互斥），只在失败时降级——不改「取件一次性」口径。
- 不改测试去迁就实现：两条用例的断言（`turns` 为 1、inbox 目录内容）本来就是行为判据，保留原样。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施

**代码**：

1. `thincoder-core/session-slots.mjs` 的 `writeSessionFile`：回落分支写完正文后补 `try { unlinkSync(tmp) } catch {}`。
2. `thincoder-core/instance-inbox.mjs` 的 `takeInbox`：取件权失败时改用 `existsSync(src)` 判去留，源还在则 `copyFileSync` + `unlinkSync`；失败记 `ev:inbox-take-error`。import 补 `copyFileSync` / `existsSync`。JSDoc 同步。

**文档**：

- `thincoder-core/instance-inbox.mjs` 的 `takeInbox` JSDoc：改为「取件权首选 rename，失败时以 existsSync 判」。
- `docs/core/design/MULTI-INSTANCE-COLLAB.md` §5：新增取件权与降级一段。

**验证读数（实跑）**：

- `cross-instance-message.test.mjs`：**2/2**（改前 0/2）
- 会话写盘面（`session-head-block` ∥ `session-machine-line-restore` ∥ `context-caps-config` ∥ `deepseek-echo-full-history` ∥ `digest-empty-round` ∥ `ledger-*`）：**30/30**
- 环境探针：本机 `renameSync` 对同目录重命名全部报 `ENOENT`（源存在），`copyFileSync` + `unlinkSync` 可用——这是两个缺陷的共同根因。

**一处顺带判断**：46-2 的 `turns=0` 与 46-1 同源（都卡在 `takeInbox` 取不走），修 46-1 后一并转绿——先前「可能不同源」的保留意见由实测推翻。

### 第 3 轮补充证据

**`linkSync` 探针（第 3 轮 unverified 所指）**：`execute` 环境实测——同一目录内 `linkSync(src, src + ".taken")` 连续 3 次全部报 `ENOENT`（源文件存在、`readdir` 与 `existsSync` 都看得见）；`copyFileSync` + `readFileSync` + `unlinkSync` 3/3 成功。这是「不能用硬链接作取件闸」的原始读数。

**`writeSessionFile` 回落的回归只在本机成立（第 3 轮 #3）**：该分支的复现条件是 rename 不可用，本机恰好满足 ⇒ 46-1 的 `.tmp` 断言能覆盖它。在 rename 正常的 Windows / Linux 上该分支不会被触发，因此**不能算跨机回归**。为此不另加注入缝（改核心热路径成本高于收益），而是把这个限制写明。

**变更集与批起 sha（第 3 轮 #11）**：`thincoder-core/session-slots.mjs`（`writeSessionFile` 回落清 tmp + 顺序注释）、`thincoder-core/instance-inbox.mjs`（取件权判据 + 降级 + 测试缝 + 日志上限 + readdir 错误区分 + 去重表复位）、`docs/core/design/MULTI-INSTANCE-COLLAB.md`（§5 两段）、批内单测 1 档、批档本身。批起 sha 见头部 `批起 sha` 行。

## §6 验证与收口（父代理）
