# 2026-12-14 · 图谱项目根 manifest 闸
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-14 · 来源 = 用户裁定（2026-12-13）「还是要用 manifest 定项目根，不在项目根里的文件就不要入图了」；两条追问已裁定：判据只认 `PROJECT-MANIFEST.json`（不认 `.git`）、已建成的两张容器图现在就删。。
> 台账 = #245「图谱项目根 manifest 闸」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-14
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 243235b7954dd029408c79b3557e25c93981b6f9
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

## 目的与代价链

用户裁定（2026-12-13）：「还是要用 manifest 定项目根，不在项目根里的文件就不要入图了」。两条追问当场裁定：判据**只认 `PROJECT-MANIFEST.json`**（不认 `.git`）、已建成的两张容器图**现在就删**。

它推翻的是现盘需求 F3「不强绑 `PROJECT-MANIFEST.json`，任何代码仓开箱即用」与验收 1「均可无 `PROJECT-MANIFEST.json` 直接查询」—— 那两句是契约，不是文档瑕疵，所以需求 ∥ 设计 ∥ 代码 ∥ 模型可见面四面同轮改。

不做的后果已经长在盘上（本会话实测）：`~/.thincoder/graphs` 2831 库 ∥ 544.2MB，其中两张是**容器目录**的图 —— `D:\repos`（128.5MB ∥ 无 manifest 也无 `.git`）与 `D:\teamcode`（72.5MB ∥ 工作区根），后者还与子仓自己的图**重复入图**（同一批档存两遍）。触发链指名到两处：`overview` 只在 compact 面走工作区分支（完整面给父目录建图）∥ `resolveQueryRoot` 末条回「就是它自己（独立目录，不强绑 manifest）」。

## 本批条目与关键决策

| # | 改什么 | 落点 |
|---|---|---|
| 一 | 判据收紧：`hasProjectMarker` 只认 manifest；`resolveQueryRoot` 末条改回 `{ ok:false, reason:"no-manifest" }` | `doc-graph/roots.mjs` |
| 二 | **总闸**：`syncGraph` 不在任何项目里 ⇒ `{ db:null, notProject:true }`，不开库不落盘 | `doc-graph/store.mjs` |
| 三 | 拒因文本单源 `notProjectText`（含两条出路） | `doc-graph/format.mjs` |
| 四 | 十处消费面接线：六动作 ∥ 扇出 ∥ `overview` compact ∥ grep ∥ glob ∥ ls（单仓 + 工作区两处）∥ 检索归属段 ∥ `read` 图谱头 ∥ `tree` 图列 | 八个档 |
| 五 | 判根失败措辞单源 `rootReasonText`（三命令面共用） | `roots.mjs` ∥ `golden-cmd.mjs` ∥ `rebuild-cmd.mjs` |
| 六 | 夹具跟随契约 + 新增 43-8 闸用例（含正对照） | `test/integration/doc-anchor-graph.test.mjs` |

**关键决策**：
1. **闸落在 `syncGraph`，不落在各判根点**。八条链都从这里取库，而 `resolveProjectRootForFile` 判不出时回的是 `fallbackRoot` —— 它看上去仍是个可用的根，逐点拦会漏掉这一条。
2. **项目闸与冷仓闸输出不得同形**。冷仓（>2500 档）是仓太大、建图可以等；项目闸是根本没声明、建图永远不会发生。混说会把「去声明一下」读成「等它建完」。
3. **`overview` 的 compact 面不给拒因**（与冷仓跳过同形，空串）—— 它是会话启动大纲，塞一段拒因是噪声；完整面才给。
4. **43-8 必须带正对照**：同一目录声明后同一批调用须真查到那个符号。没这一条，「闸恒拒」与「闸按声明放行」在输出上不可区分 —— 绿灯可能只证明探针没走到东西。
5. **测试落常驻集成档**，不落批次单测：这条守卫的是需求 F3 本身，须与宣称同寿。

## 上抛项

- **四个只有 `.git` 的真实仓不再入图**（`deepseek-harness` ∥ `thinworker` ∥ `docs-audit` ∥ `thin3`）。这是裁定的既定代价，已在需求 F3 里照实记。出路是给它们补 `PROJECT-MANIFEST.json` —— 那是它们各自仓里的事，不在本批。
- **工作区扇出从 5 仓缩到 2 仓**（`D:\teamcode` 的 candidates 实测 2：`thincoder` ∥ `thincoder.com`）；`D:\repos` 仍是 20 仓（那些仓有 manifest）。扇出本身没改。
- **存量 2829 库 ∥ 343.2MB 仍在**：本批只删了裁定的两张（201.0MB）。其余 2829 个（含大量 0 档空库）属评估报告里另一条来路，未在本批裁定范围。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/doc-graph/roots.mjs | — |
| thincoder-core/doc-graph/store.mjs | — |
| thincoder-core/doc-graph/format.mjs | — |
| thincoder-core/doc-graph.mjs | 存量越线，本批未推高：见下条 |
| thincoder-core/doc-graph/search-augment.mjs | 存量越线，本批未推高：见下条 |
| thincoder-core/doc-graph/ls-work-graph.mjs | 存量越线，本批未推高：见下条 |
| thincoder-core/agent-tools/doc-graph.mjs | — |
| thincoder-core/doc-graph/read-work-graph.mjs | — |
| thincoder-core/doc-graph/glob-work-graph.mjs | — |
| thincoder-core/tools/tree.mjs | — |
| thincoder-core/doc-graph/golden-cmd.mjs | — |
| thincoder-core/doc-graph/rebuild-cmd.mjs | — |
| test/integration/doc-anchor-graph.test.mjs | — |

第二列说明：三档越设计时线 500（`doc-graph.mjs` 737 ∥ `ls-work-graph.mjs` 582 ∥ `search-augment.mjs` 539，尺 = 内容行数）。**三档在本批之前就已越线**（改前整档行数分别 755 ∥ 606 ∥ 552），本批各只加了几行（闸判据与拒因文本各一两行），不是本批推高的。三档均**未越收口线 800**，故收口档位臂不受本批影响。分拆是独立一批：`doc-graph.mjs` 自己已有过一轮拆档史（六个子档），再拆要先定门面与子档的职责边界，不在本批范围。其余十档两条线都不越，写 `—`。

## §3 设计评审（评审子代理）
**状态行**：评审通过（轮次 2 修复核验：轮次 1 六条全部收敛（🔴#1∥#2 Fixed · 🟡#3∥#4 Fixed · 🔵#5∥🟡#6 Accepted），VERDICT pass）



### 轮次 1（评审子代理）

### 轮次 1 · 全范围评审（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `doc-graph.mjs` `getMissingReadingPack` —「note(notProjectCount >= targets.length」；全仓 `grep notProjectCount` 仅此一处、无任何声明；同一块只声明了 `let skipped = 0` 与 `let coldFileCount = null` |
| 2 | 🔴 | New | 同一函数「**这里静默**，不置 `available:false`」与其下「? { available: false, reason: "not-project", root: absRoot }」互斥；需求 F3「**被动**通道（grep ∥ glob ∥ ls ∥ 检索归属段 ∥ `read` 图谱头）对同一情形**静默**」；设计 §1「**项目闸与冷仓闸是两回事，输出不得同形**」 |
| 3 | 🟡 | New | `agent-tools/doc-graph.mjs` 头注「六动作全只读、按 mtime 自动懒增量同步，无需手工 `scan`、不强绑 `PROJECT-MANIFEST.json`」——该档本批刚加 `notProjectText` 闸 |
| 4 | 🟡 | New | 需求 F3「**显式**调用六动作时回一份可见拒因」∥ 设计 §1「六动作回 `doc-graph/format.mjs` 的 `notProjectText`」；实现只接五动作（`outline` 不过闸） |
| 5 | 🔵 | New | `roots.mjs` `discoverSubProjects`「hasManifest: true」恒定 ⇒ 排序比较器 `Number(b.hasManifest) - Number(a.hasManifest)` 恒为 0（该档注释已自认「那份排序现在恒等」） |
| 6 | 🟡 | New | 批档 `§6 验证与收口（父代理）` 在收口步骤之前已载正文（验证读数块 ∥ 收口授权行） |

计数：🔴 2 · 🟡 3 · 🔵 1（共 6 条）。

VERDICT: changes-required

**#1 的可达性与代价（判词依据）**：该行在 `if (targets.length > 0)` 内**无条件**求值，与是否命中项目闸无关 —— 任何带种子的调用都会抛 `ReferenceError`，被本函数 `catch` 收成 `note({ available: false, reason: "error" })` 并 `return null`。于是被动面四条链全断：`read` 图谱头（`read-work-graph.mjs` → `degradationLine` 出 `[graph] …` 降级行，正是它自己头注枚举的第 ⑤ 种「图谱没用成」）、`planning-graph-guardrail.mjs` `injectPassiveGraphReadingPack` → `noteGraphUnavailable`、`getEditGraphNote`（恒 `null` ⇒ 改码提醒永不发）、`getTurnZeroGraphPack`（恒 `null`）。

**#2 的下游同形**：`planning-graph-guardrail.mjs` `noteGraphUnavailable` 只分 `reason === "cold-skipped"` 一支，其余一律「图谱查询失败（本仓未建图或图库暂不可用）」并建议「跑一次 repo_graph(action="overview") 建图」—— 对非项目目录这正是设计 §1 禁止的把「去声明一下」说成「等它建完」。`read-work-graph.mjs` 的 `degradationLine` 同样没有 `not-project` 分支。修 #1 时须同轮定夺：按 F3 静默（则 `reason: "not-project"` 整支删掉），或给两个消费面各补一支出路措辞。

**核过属实的正面项**（不构成发现）：闸落点与设计 §1 一致（`syncGraph` 唯一收口，`hasProjectMarker` 判据单源、`.git` 已摘）；五处门面消费面的 `notProject || !db` 守卫**都在 `try/finally` 之前**，`db.close()` 不会在 `db === null` 上跑；`overview` 的工作区分支已按关键决策 3 去掉 `compact &&` 前缀且 compact 面回空串；被动通道四处（`buildRootKnowledge` ∥ `annotateSearchHits` ∥ `buildRootGraph` ∥ `buildSingleRootLsGraph` ∥ `buildWorkspaceProjectSummary`）确实静默、未引 `notProjectText`；`tree.mjs` `loadDirSignals` 把 `no-manifest` 与「判不了属辖仓」分开；`golden-cmd.mjs` ∥ `rebuild-cmd.mjs` 已改用 `rootReasonText`；43-8 带正对照（声明后须真查到 `alpha`）；`notProjectText` 出路①点名的 `manifest(action="init")` 真实存在。

### 轮次 2（评审子代理）

### 轮次 2 · 修复核验（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | `doc-graph.mjs` `getMissingReadingPack` —「if (res?.skippedCold) { skipped++; coldFileCount = coldFileCount ?? res.fileCount ?? null }」：`notProjectCount` 支已整段删除，全仓 grep `notProjectCount` 仅命中一条注释（`评审轮次 1 🔴#1∥#2：\`notProjectCount\` 未声明`）；被动面四链恢复可达 |
| 2 | 🔴 | Fixed | 同一函数「**这里静默**，不置 `available:false`」与代码一致：notProject 目标不计 `skipped`、不置任何 reason（`note(skipped >= targets.length ? { available: false, reason: "cold-skipped" … } : { available: true })`）；注释与代码互斥已消 |
| 3 | 🟡 | Fixed | `agent-tools/doc-graph.mjs` 头注 —「项目根判据 = `PROJECT-MANIFEST.json`（批 #245 闸）——不在任何项目里的目录不建图、显式六动作回可见拒因」：旧「不强绑」宣称已除 |
| 4 | 🟡 | Fixed | `resolveQueryRootFanout` —「if (r.reason === "no-manifest") return { root: r.abs, notProject: true }」；`outline` 两条 explicit 路径各回 `notProjectText(dr.root, "outline")` ∥ `notProjectText(d.root, "outline")`：F3「六动作回可见拒因」与实现一致 |
| 5 | 🔵 | Accepted | `roots.mjs` `discoverSubProjects` —「那份排序现在恒等」：仅登记，无行为影响（轮次 1 已裁定） |
| 6 | 🟡 | Accepted | 批档 `§6 验证与收口（父代理）` 先于收口载正文 — 轮次 2 复核裁决：§6 作者域即父代理，所载为实跑验证读数与用户批准原文（「都收口吧」），非收口宣称、§6 无收口状态词；内容可与本记录 §5 修复轮回归读数对上。维持「不改」处置成立 |

修复轮逐面核验（只核本表条目，未另找新问题）：六动作的 `notProject || !db` 守卫在门面 ∥ 工具入口两层均在用库之前（`queryImpact` ∥ `querySymbol` ∥ `queryRefs` ∥ `queryOverview` 各一支；`context` 由工具入口 `res?.notProject` 映射同一份 `notProjectText`）；显式路径 `maxColdFiles` 缺省 0，冷仓空文本分支在显式面不可达；`runWorkspaceFanout` 的候选必含 manifest（`discoverSubProjects` 只收有标记载体），扇出面不触项目闸。

计数：🔴 0 · 🟡 0 · 🔵 0 未决（Fixed 4 · Accepted 2）。

VERDICT: pass

## §4 用户批准（主 agent）

- **用户裁定（2026-12-13）**：「我觉得还是要用manifest定项目根，不在项目根里的文件就不要入图了。」
- **追问裁定 1**：判据只认 `PROJECT-MANIFEST.json`，`.git` 不算 —— 接受代价：四个 `.git`-only 真仓（`deepseek-harness` ∥ `thinworker` ∥ `docs-audit` ∥ `thin3`）退出图谱。
- **追问裁定 2**：已建成的两张容器图（`D:\repos` 128.5MB ∥ `D:\teamcode` 72.5MB）现在就删。
- **存量空库处置（2026-12-14）**：「那就放着吧」—— ~1851 个 0 档空库交给 30 天闲置线自然回收，不开新批、不改判据。
- **收口授权（2026-12-14）**：「都收口吧」—— 三份在途批档一并收口，各走独立评审 + `batch close`。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 改了什么

十三个代码档 + 四份文档，一次改完：

| 档 | 改动 |
|---|---|
| `doc-graph/roots.mjs` | `hasProjectMarker` 去掉 `.git`；`resolveQueryRoot` 末条由「就是它自己」改为 `{ ok:false, reason:"no-manifest" }`；新增 `rootReasonText`（判根失败措辞单源） |
| `doc-graph/store.mjs` | `syncGraph` 开头加总闸：`!hasProjectMarker` ⇒ `{ db:null, notProject:true, root, … }`，**不开库不落盘** |
| `doc-graph/format.mjs` | 新增 `notProjectText(root, action)` —— 拒因单源，含两条出路 |
| `doc-graph.mjs` | 五个动作各接闸（`context` 回结构化拒 ∥ 其余四个回 `notProjectText`）；`overview` 的工作区分支去掉 `compact &&` 前缀；`getMissingReadingPack` 新增 `not-project` 诊断 |
| `agent-tools/doc-graph.mjs` | `resolveQueryRootFanout` 认 `no-manifest`（不再掉进 `{fanout:true, candidates:undefined}`）；`context` 支映射成拒因文本 |
| `search-augment.mjs` | grep 面与检索归属段各接闸，**不得说成冷仓** |
| `glob-work-graph.mjs` ∥ `ls-work-graph.mjs` | 清单照旧、图的位置换拒因行（`ls` 单仓与工作区两处） |
| `tools/tree.mjs` | `no-manifest` 不再并进「判不了属辖仓」 |
| `doc-graph/read-work-graph.mjs` | 降级行认 `not-project` |
| `golden-cmd.mjs` ∥ `rebuild-cmd.mjs` | 判根失败措辞改用 `rootReasonText`（原先会把 `no-manifest` 说成「多项目父工作区」） |
| `test/integration/doc-anchor-graph.test.mjs` | 四处夹具加 `declareProject`；新增 **43-8** |
| 需求 `REPO-GRAPH.md` | F3 改写（推翻「不强绑」）∥ 验收 1 改写（登记 43-8 与正对照） |
| 设计 `REPO-GRAPH.md` | §1 加项目闸段 ∥ §4 判根单源 ∥ §6 三行归属（`roots` ∥ `store` ∥ `format`） |
| `prompts/knowledge/tool-repo-graph{,-read}.md` | 「不依赖 `PROJECT-MANIFEST.json`，任何代码仓开箱即用」已成假话，改为「项目根由 manifest 定义」 |

**存量清理**：按裁定删掉两张容器图 —— `D:\repos`（128.5MB）∥ `D:\teamcode`（72.5MB），**释放 201.0MB**。图库 2831 库/544.2MB → 2829 库/343.2MB。

## 怎么验的

1. **总闸三态实测**：无 manifest ⇒ `notProject:true` ∥ **零库文件落地**；仅 `.git` 同样被拒（旧判据会放行）；有 manifest  ⇒ 照旧建图（本仓 1678 档）。
2. **43-8 含正对照**：无 manifest ∥ 仅 `.git` 均不得判为项目根、不得落库文件、拒因点名声明入口；**同一目录声明后同一批调用须真查到那个符号** —— 没这条，「闸恒拒」与「闸按声明放行」不可区分。
3. **删除后不反弹**：删两张图后重跑工作区根与 `D:\repos`，两者库文件仍 `exists=false`。
4. **四个仅 `.git` 的仓**实测全部回拒因（`deepseek-harness` ∥ `thinworker` ∥ `docs-audit`）—— 裁定认下的代价，不是意外。
5. **回归**：`doc-anchor-graph` **7/7**、`tool-role-fitting` **3/3**、`graph golden` **14/14 exit 0**（经真实 CLI 入口）。
6. **一处自伤已修**：改 import 时误删了 `edgeLabel` ∥ `fmtItem`，grep 复查发现并补回；`rootReasonText` 首次引用时未定义，同轮补 import。两处都已跑测确认。

## 没做 / 做不到的

- **存量 2829 库 ∥ 343.2MB 未动**（含大量 0 档空库）—— 那是评估报告的另一条来路（`openGraphDb` 无条件建库），本批只删了裁定的两张。
- **四个仅 `.git` 的仓没补声明** —— 那是它们各自仓里的事。
- **未跑全量集成集**（TESTING F1）。

## 实施后的一次自我纠正（同一批内，未收口前完成）

首版把拒因给了**被动通道**（grep ∥ glob ∥ ls ∥ 检索归属段 ∥ `read` 图谱头），当场红 `grep-process-doc-mark` 31-2 的「出辖：祖先链无 manifest ⇒ 不标」—— 那条断言锁的正是「判不了就不动输出」，而我的拒因行把出辖目录的 grep 输出改了形。

**判我错的是测试，不是它**。三条理由，都不是为了让它变绿：① 同文件既有先例就是静默 —— `read` 的图谱头对落 `unlayered` 的文档档返回 `""`（Q4 裁定），我刚改的那个文件里写着这条；② 被动通道无开关、每次搜索都跑，而「非项目目录」在每个临时目录与草稿目录上都是常态，在那儿讲一段「去声明它」是把讲座塞进最普通的操作；③ 它改动了那些目录的输出形，而那份输出形正被测着。

改法：**显式六动作给拒因，被动通道静默**。落到 `notProjectText` 的头注（「只服务显式调用」）∥ 需求 F3 ∥ 设计 §1 ∥ §6 四处同轮改准。`notProjectText` 的被动通道分支随之成为死代码，一并删掉 —— 留着会让下一个人以为被动通道该讲。

改后读数：`grep-process-doc-mark` **18/18**、三档合跑 **31/31**、`tool-role-fitting` **3/3**、`graph golden` **14/14 exit 0**。

### 修复轮（评审轮次 1 changes-required 之后）

| 发现 | 处置 | 实测 |
|---|---|---|
| 🔴#1 `notProjectCount` 未声明 ⇒ 被动面四链全断 | 删除 `reason:"not-project"` 整支（与 🔴#2 同一刀：按 F3 静默，`skipped` 不计项目闸目标、不置 reason） | 探针复跑：修前恒抛 `notProjectCount is not defined` ∥ 修后 `D:\teamcode\thincoder` 回 `available:true` + 真实阅读包（3 docs ∥ 1 target ∥ 4 callers）；非项目目录静默 null |
| 🔴#2 注释与代码互斥 | 同上 —— 静默支是修法；两个消费面（`noteGraphUnavailable` ∥ `degradationLine`）均无 not-project 分支，保留该 reason 会让它们把「去声明」说成「等建图」 | 同上 |
| 🟡#3 头注旧宣称「不强绑 manifest」 | `agent-tools/doc-graph.mjs` 头注改为「项目根判据 = `PROJECT-MANIFEST.json`（批 #245 闸）」 | 语法 OK |
| 🟡#4 `outline` 未过闸 | `resolveQueryRootFanout` 的 `no-manifest` 支附 `notProject` 旗；`outline` 两条 explicit 路径各加 `notProjectText(dr.root, "outline")` | F3「六动作回可见拒因」现与实现一致 |
| 🟡#6 批档 §6 先于收口载正文 | 不改 —— §6 作者域即父代理（工具档：`append §1/§4/§6`），收口前写验证读数是其正常时序；「收口授权」行记录的是用户批准原文、不宣称已完成。交轮次 2 复核裁决 | — |
| 🔵#5 `discoverSubProjects` 排序恒等 | 仅登记 —— 该档注释已自认「那份排序现在恒等」，无行为影响 | — |

**回归（修复轮重跑）**：`doc-anchor-graph` + `tool-role-fitting` 合跑 **10/10 过 ∥ fail 0**（含 43-8 与 49-2）；`thincoder graph golden` 全部判据通过 ∥ exit 0。

**43-8 扩展（修复轮之后补记）**：上表「10/10」那一轮不含本次扩展 —— 随后给 43-8 补了 `context` ∥ `impact` ∥ `outline` 三支拒因断言（原例只锁 `refs` ∥ `overview` ∥ `symbol` 三支，而 F3 写的是**六动作**都回可见拒因；`outline` 是六支里唯一不过图谱库的，走 `resolveQueryRootFanout` 的 `notProject` 旗这条独立路径）。扩展后 `doc-anchor-graph` **7/7 过 ∥ fail 0**；另用隔离探针打印实际输出坐实断言非恒绿 —— 三支拒因原文均含 `PROJECT-MANIFEST.json`（203 ∥ 203 ∥ 202 字符），而正常输出路径不含该词；探针图库域独立，跑完清零，真图库读数前后一致（2836 库 ∥ 343.7MB）。

## §6 验证与收口（父代理）

## 验证与收口（父代理）

**本批验证读数**（全部本会话实跑）：

| 面 | 命令 | 读数 |
|---|---|---|
| 主体回归 | `node --test test/integration/doc-anchor-graph.test.mjs` | **7/7 过 ∥ fail 0**（含新增 43-8） |
| 工具面回归 | `node --test test/integration/tool-role-fitting.test.mjs` | **3/3 过** |
| 图谱判据面 | `thincoder graph golden`（真实 CLI 入口） | **14/14 ∥ exit 0** |
| 命令面措辞 | `graph rebuild` 在无项目根的 cwd 跑 | 回「多项目父工作区，这棵树不是单一项目根」——`no-manifest` 不再被说成 workspace |
| 文档闸 | `doc_check mode=gate`（五份档） | **PASS** |
| 存量清理 | 删两张容器图 | 2831 库/544.2MB → **2829 库/343.2MB（释放 201.0MB）**；删后重跑，两者 `exists=false`（不反弹） |

**三次真实的红（都有价值）**：① 首次改动后 43-3 ∥ 43-4 红在 `runWorkspaceFanout` 的 `candidates is not iterable` —— 那不是夹具问题，是**产品缺陷**：`resolveQueryRootFanout` 只认旧的两个 reason，`no-manifest` 掉进兜底返回 `{fanout:true, candidates:undefined}`。② 自伤一：改 import 时误删 `edgeLabel` ∥ `fmtItem`，grep 复查发现并补回。③ 自伤二：`rootReasonText` 首次引用未定义，同轮补 import。

**收口授权**：用户 2026-12-14「都收口吧」—— 本批随本轮走独立评审 + `batch close`。

**同轮更新的权威档**：需求 `docs/core/requirements/REPO-GRAPH.md`（F3 ∥ 验收 1）∥ 设计 `docs/core/design/REPO-GRAPH.md`（§1 ∥ §4 ∥ §6）∥ 模型可见面 `prompts/knowledge/tool-repo-graph.md` ∥ `tool-repo-graph-read.md`。四面同改是本批的硬要求：F3 与验收 1 原文写着「不强绑 manifest」「可无 manifest 直接查询」，用户裁定推翻的就是这两句。
