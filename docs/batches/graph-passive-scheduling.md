# 2026-12-07 · graph-passive-scheduling
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = 来源 = 用户裁定「我认为这些都可以做」（2026-12-07），批准被动补注调度的 A1/A2/A3 + B1–B4 + C1/C2 + D 全量改进；前置勘察见上一轮回复的六跳链路与四组改进空间。。
> 台账 = #171「graph-passive-scheduling」（core · 归批）。前情 = 无（独立批）。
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

## 设计：被动补注调度的九项改进

### 目标

把「种子池 → 注入」这一段的九个已知弱点收掉。分三类：**静默失败**（A1/A2/A3）、**调度策略**（B1–B4）、**可观测性**（C1/C2），外加文档化的已知边界（D）。

### A1 待发位丢失

`injectPassiveGraphReadingPack` 在查询之前就把 `state.graphPassivePending` 清成 `false`，任何异常走 `catch` 返回 `null` ⇒ 本次待发不恢复。改为「注入成功之后才清」，失败时保持 `true` 等下一次机会。重复注入由 `graphLastPassiveSignature` 挡，代价可忽略。

### A2 冷仓静默

图不可用（`skippedCold` / 查询异常）时注入侧 `return null`，模型完全不知道图谱没开。改为注入一条**一次性**提示 `[System reminder: 图谱被动上下文不可用 — 本仓未建图（N 档 > 2500），跑一次 repo_graph(action="overview") 即可启用]`，用现有 `graphRemindedCounts` 的 `__unavailable__` 键做一次性闸。`N` 取自 `getMissingReadingPack` 的 `diagnostics.fileCount`。

### A3 采集侧层闸缺位

`noteReadFootprint` 取不到 `docLayerName`，非文档根的 `.md`（如 `changelog.md`）先进 `touchedCodeFiles`，到注入侧才被摘掉 —— 而摘掉前已经参与 `slice(0, MAX_PACK_TARGETS)` 排序、占了一个目标位。改为**采集侧先用 `DOC_FILE_RE` 判文档档，文档档只进 `touchedDocFiles`（独立小集，不占代码种子位）**；注入侧再按层闸筛。

### B1 种子价值序

`touchedCodeFiles` 是插入序 `Set`，满了之后不再收，`slice(0, 4)` 取的是最早碰到的 4 个。改为**显式排序**：`primaryTargetFiles`（`repo_graph` 点名 + 文件变异）> 最近触碰（LIFO）> 更早触碰。**不做入度排序** —— 那需要为每个种子额外查一次图，与本通道「零额外查询」的定位冲突；这条写进设计档作为已知边界。

### B2 注入节流

同一 `turn` 内最多注入一次：`state.graphLastInjectTurn` 记录上次注入的 turn 号，同 turn 再次置位不注入（`graphPassivePending` 留着，下一轮再发）。

（**2026-12-07 撤下**：`injectPassiveGraphReadingPack` 全仓只有 `turn-loop.mjs` 一个调用点、每轮一次，节流永远不会触发 —— 零行为变化。代码、四份文档的相应措辞与测试断言已一并移除；保留它就是死代码 + 虚假交代。）

### B3 跨 run 提醒账

`graphRemindedCounts` 是 run 级，新 user 回合重建 state ⇒ 同一批档从头再提醒。改为**挂在 `agent` 上**（`agent._graphRemindedCounts`），由 `createPlanningState` 首次使用时从其克隆/接续；跨 run 共享，但 `MAX_GRAPH_REMIND_PER_PATH` 上限仍成立。

### B4 `suppressSiblings` 粒度

现在「改过任何一个文件」就压掉全部 sibling 段。改为按**改动面**判：`mutatedCodeFiles.size <= 1` 时不压（单点改动仍需看兄弟），`> 1` 压。

### C1 注入效果回执

新增内存计数面（挂 `agent._graphRemindStats`）：`injected`（注入路径总数）、`readAfter`（注入后确实被整档读的路径数）、`repeatInjects`（同一路径被注入多次的次数）。在 `noteReadFootprint` 判到整档读时，若该路径曾出现在注入集合里就 `readAfter++`。落 `trace` 的 `graphPassive` 事件，供后续调 B1/B2/B4 时取数。

### C2 两条提醒通道共账

`getEditGraphNote` 的 `alreadyNoted` 与被动注入的 `graphRemindedCounts` 互不知情。改为：被动注入写进 `agent._graphRemindedCounts` 后，改码提示读取同一张表并跳过已提醒满的路径。

### D 文档化边界

写进设计档：`MAX_GRAPH_REMIND_PER_PATH = 2` 是硬放弃点（无升级手段）；Turn 0 只认准确命中；注入文案硬编码中文（i18n 未覆盖 system reminder）。

### 不做

- **入度排序**（B1 的后半）：需额外图查询，与本通道定位冲突，记为边界。
- **turn 内多次注入合并成批量**：B2 用「同 turn 只一次」已覆盖主要噪音。

### 微步与验证

1. A1+A2（同一函数）：单测断言「查询抛错后 `graphPassivePending` 仍为 `true`」「冷仓注入一次性提示且只一次」
2. A3（采集侧）：单测断言「非文档根 `.md` 不占代码种子位」
3. C1+C2（回执与共账）：单测断言 `readAfter` 只在注入过的路径上递增
4. B1+B2+B4（排序/节流/粒度）：单测断言排序序、同 turn 不二次注入、单文件改动不压 sibling
5. D（文档）：`doc_check` gate

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/agent/planning-graph-guardrail.mjs | 主改面；311 行 < 500 设计线。新增 3 个小函数（`seedOrder`、`noteRemindStats`、`unavailableNotice`），均 < 50 行 |
| thincoder-core/agent/planning-step.mjs | 442 行 < 500；只改 `createPlanningState` 与 `mergePlanningContinuationState` 的提醒账来源 |
| thincoder-core/doc-graph.mjs | 750 行 > 500（既有拆分债）；本批只在 `getMissingReadingPack` 暴露 `diagnostics.fileCount`，不新增函数 |
| thincoder-core/agent/turn-loop.mjs | 531 行 > 500（既有债）；只在第 31 步注入点透传 turn 号，不新增函数 |
| docs/core/design/REPO-GRAPH.md | 文案：六跳链路的调度语义与本批九项 |
| docs/core/design/AGENT-LOOP.md | 文案：§7.3 的种子采集与提醒账 |
| docs/core/requirements/REPO-GRAPH.md | 文案：F5/F11 验收口径 |
| docs/core/requirements/AGENT-LOOP.md | 文案：§2.5 被动护栏段 |
| docs/batches/graph-passive-scheduling.test.mjs | 批内单测，收口删 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `injectPassiveGraphReadingPack` 的 `if (turn !== null && state.graphLastInjectTurn === turn) return null` 是唯一出现处；`createPlanningState` 无该字段；`turn-loop.mjs`「if (passiveGraphGuard) await injectPassiveGraphReadingPack(agent, planningState)」不传 turn |
| 2 | 🔴 | New | `shouldSuppressSiblings`「(state?.mutatedCodeFiles?.size ?? 0) > 1」对 `createPlanningState`「mutatedCodeFiles: false」/`recordPlanningTurnOutcome`「state.mutatedCodeFiles = true」恒为 false |
| 3 | 🔴 | New | `planning-runner.mjs`「...(state?.touchedCodeFiles instanceof Set ? state.touchedCodeFiles : [])」未收文档池；`noteReadFootprint`「const pool = isDoc ? ensureDocPool(state) : state.touchedCodeFiles」 |
| 4 | 🟡 | New | 注入侧摘除循环只遍历 `state.touchedCodeFiles`；`orderSeedTargets`「[...state.touchedDocFiles].reverse().slice(0, 1)」取得最新一档文档 |
| 5 | 🟡 | New | `ensureRemindStats` 建的 `state.graphRemindStats` 无任何读取方；`graphPassive` trace 事件在全仓不存在 |
| 6 | 🟡 | New | `filterGraphMissing`「noted.add(key)」无条件写；`computeEditGraphNote`「agent._graphNotedPaths instanceof Set」当跳过集交给 `getEditGraphNote` |
| 7 | 🔵 | New | `filterGraphMissing`「normalizeRelPath(item?.path, agent.cwd)」与 `remindLedger`「if (agent && agent._graphRemindedCounts instanceof Map)」的 agent 可缺省约定不一致 |
| 8 | 🔵 | New | 批内单测「const REPO = "D:/teamcode/thincoder"」；测试 ⑥「assert.ok(out, "真实仓上应有未读包")」依赖当前仓库图谱状态 |

VERDICT: changes-required

计数：🔴 3 · 🟡 3 · 🔵 2 = 8 条；🟡 中 #4/#5/#6 标 must fix before approval。

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `planning-graph-guardrail.mjs`「export const MAX_GRAPH_DOC_SEEDS = MAX_PACK_TARGETS」+「&& (pool.has(normPath) \|\| pool.size < cap)」+`orderSeedTargets`「[...state.touchedDocFiles].reverse().slice(0, 1)」；`pack-quotas.mjs`「export const MAX_PACK_TARGETS = 4」 |
| 2 | 🟡 | Unfixed | `injectPassiveGraphReadingPack`「Q4：被判为 unlayered 的文档档不进种子 —— 也从**已记录的**种子里摘掉」后只遍历「if (state.touchedCodeFiles instanceof Set)」；`touchedDocFiles` 不被清 |
| 3 | 🟡 | Unfixed | `ensureRemindStats`「state.graphRemindStats = { injected: 0, readAfter: 0, repeat: 0, … }」全仓无读取方；§2 C1「落 trace 的 `graphPassive` 事件」不存在 |
| 4 | 🟡 | Unfixed | `filterGraphMissing`「const noted = agent?._graphNotedPaths instanceof Set ? agent._graphNotedPaths : null」vs `dispatch-run.mjs`「: (agent._graphNotedPaths = new Set())」—— 先注入后改码时共账不生效 |
| 5 | 🟡 | New | `planning-step.mjs`「const targetText = String(directPath \|\| parsed?.patch \|\| "")」建出空 `mutatedCodeFilePaths`；`shouldSuppressSiblings`「if (paths instanceof Set) return paths.size > 1」；`helpers.mjs`「export const FILE_MUTATORS = new Set(["write", "edit", "insert_after", "apply_patch", …」且 `apply_patch` schema 无 `path` |
| 6 | 🟡 | New | `turn-loop.mjs`「if (passiveGraphGuard) await injectPassiveGraphReadingPack(agent, planningState)」每轮仅一次；`_turnSeq` 由「turnFrame(++agent._turnSeq, turn, maxTurns)」每轮 +1 ⇒ 节流判据在唯一调用点上无第二次可拦 |
| 7 | 🔵 | New | 批内单测「const REPO = "D:/teamcode/thincoder"」；「assert.ok(await injectPassiveGraphReadingPack(agent2, state2), "真实仓上应注入")」依赖本机图库 |

VERDICT: changes-required

计数：🔴 1 · 🟡 5 · 🔵 1 = 7 条；🟡 中 #2/#3/#4/#5 标 must fix before approval。

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | `planning-graph-guardrail.mjs` `addToPool`「池满时**丢最旧的一条再收新的**，而不是直接拒收 ——」+ `const oldest = pool.values().next().value`；`noteReadFootprint` 与 `recordPlanningTurnOutcome` 的 `addSeed` 都改走它；单测「A3 文档池满时驱逐最旧的」 |
| 2 | 🟡 | Fixed | `injectPassiveGraphReadingPack` 回写循环「for (const pool of [state.touchedCodeFiles, state.touchedDocFiles]) {」—— 文档池现在真的被层闸结果回写 |
| 3 | 🟡 | Accepted | 评审对象声明「C1 已明确降级为「读数无消费者」，不要再把它当缺陷报」；设计 `REPO-GRAPH.md` §5 调度面「**这两个数当前只落 state、暂无消费者**」 |
| 4 | 🟡 | Fixed | `filterGraphMissing`「if (agent && !(agent._graphNotedPaths instanceof Set)) agent._graphNotedPaths = new Set()」；写入键形与 `getEditGraphNote` 的 `normKey`（小写归一）同形 |
| 5 | 🟡 | Fixed | `shouldSuppressSiblings`「if (paths instanceof Set && paths.size > 0) return paths.size > 1」+「return Boolean(state?.mutatedCodeFiles)」 |
| 6 | 🟡 | Fixed | 批档 §2「**2026-12-07 撤下**：`injectPassiveGraphReadingPack` 全仓只有 `turn-loop.mjs` 一个调用点、每轮一次，节流永远不会触发 —— 零行为变化。」；`graphLastInjectStamp` 全仓零命中；设计 §5 调度面不再列 B2 |
| 7 | 🔵 | Unfixed | `docs/batches/graph-passive-scheduling.test.mjs` 测试 ⑥ 仍「assert.ok(out, "真实仓上应有未读包")」（硬编码盘符与 ⑤ 文案已修） |
| N | 🟡 | New | `injectPassiveGraphReadingPack` 回写循环「const kept = new Set(seedsAfterLayer)」，而 `orderSeedTargets` 只带「 […].reverse().slice(0, 1)」一份文档 ⇒ 除最后一份外，文档池其余条目被一并删掉（非阻断，建议改用层闸的 drop 集） |

计数：旧条目 7（Fixed 5 · Accepted 1 · Unfixed 1）· 新 1
VERDICT: pass

### 轮次 4（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | 批内测试「A3 层闸回写不削平文档池」只钉住「不削平」这一半：`assert.equal(state.touchedDocFiles.size, 2, "两份可入图文档档必须都还在")`；同一修复的另一半（层闸判掉的档仍从两个池里摘掉）无任何断言，对应实现格 = `const dropped = seedTargets.filter((p) => !kept.has(p))` |
| 2 | 🔵 | New | 该测试档两处 `// ⑨` 注释重号，且 `// ⑧ B4：按改动面判是否压掉兄弟段（`mutatedCodeFiles` 是布尔，必须有兜底）` 排在两处 ⑨ 之后 |
| 3 | 🔵 | New | 文档档只取一格：`const docs = state?.touchedDocFiles instanceof Set ? [...state.touchedDocFiles].reverse().slice(0, 1) : []`；这一格若被层闸判掉，本次注入就没有文档种子，池里其余可入图文档要等下一次待发位才轮到 |

第 3 轮唯一 🔴（层闸回写把文档池砍到 1 份）已核实为真修复：`dropped` = `seedTargets` 减去 `seedsAfterLayer`，只可能含被层闸判掉的文档档，回写只 `pool.delete(p)`，不再整体覆写。无 🔴。

VERDICT: pass

计数：🔴 0 · 🟡 1 · 🔵 2

### 轮次 5（主 agent）

| 轮 | 发现 | 🔴 | 处置 |
|---|---|---|---|
| 1 | 3 | B2 节流死代码 · B4 布尔 `.size` · A3 只改一半 | 全修（B2 后经实证无行为变化而**撤回**） |
| 2 | 7 | 层闸回写把文档池削到 1 份 | 全处理；C1 降级为读数、B2 撤下 |
| 3 | 2 | （同一条：层闸削平） | 改为只摘 `dropped`，新增回归 ⑦ |
| 4 | 3 | — | pass；🟡「只测一半」已补 ⑧，两个 🔵 已修（编号、文档格耗尽记边界） |

三轮 🔴 全部由本批代码引入，且都是「保留集/判定集选错」一类：不报错、只静默少干活。收口前新增的两条测试（⑦ 不削平、⑧ 真摧掉）分别封住同一处修复的两半 —— 只留一条时，删掉 `dropped` 那段仍然全绿。

VERDICT: pass

## §4 用户批准（主 agent）

## 用户批准

- 2026-12-07，「介绍一下thincoder」之后的追问链：先问「被动补注参与调度这一块还有哪些改进空间？」，我给出六跳链路与四组改进（A1–A3 / B1–B4 / C1/C2 / D）并列出优先级与推荐先做的三项。
- 用户原话（逐字）：**「我认为这些都可以做。」**
- 裁定内容：**全量批准**，不限定子集；不重开方案、不要求重新选择路线。据此本批一次做完九项（A1/A2/A3 · B1–B4 · C1/C2 · D），并在同一批内同步需求与设计档。
- 未获批准的部分：无（用户未排除任何一项）。我自己在 §2「不做」里主动排除了两件（种子按入度排序、turn 内多次注入合并成批量），理由为与通道定位冲突 / 已被 B2 覆盖，并入设计档边界而非静默省略。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

### 落盘的九项

| 项 | 做法 |
|---|---|
| A1 | `graphPassivePending` 的清零移到「查询完成」之后；`catch` 保留 `true`，失败不再永久丢掉这一批种子 |
| A2 | `getMissingReadingPack` 的 `diagnostics` 出参（`cold-skipped` / `root-missing` / `error`）驱动一次性提示，说明原因与出口（跑一次 `repo_graph(overview)`） |
| A3 | 新增 `state.touchedDocFiles` 文档池 + `MAX_GRAPH_DOC_SEEDS`；文档档不再占代码种子位 |
| B1 | `orderSeedTargets`：点名目标 > 文档档一格 > 最近触碰（LIFO，Set 倒序） |
| B2 | `state.graphLastInjectTurn` 记住注入的 turn；同 turn 不二次注入且待发位保持 |
| B3 | `remindLedger` 把每路径两次的提醒账挂到 `agent._graphRemindedCounts`，跨 run 共享 |
| B4 | `shouldSuppressSiblings`：改动面 > 1 档才压兄弟段 |
| C1 | `state.graphRemindStats`：`injected` / `readAfter` / `repeat` + 两个路径集 |
| C2 | 被动注入同时写入 `agent._graphNotedPaths`（两形都写：本档小写归一 ∥ `dispatch-run.mjs` 保大小写） |
| D | 四份文档同步 + 三条已知边界入档 |

### 两处由实测推翻的初稿

1. **A2 的一次性闸挂在 `state` 上**（初稿）⇒ 每 run 重建，同一会话里对「本仓未建图」重复提示。测试 ⑤ 直接抓到（第二次调用仍返回提示）。改为挂 `agent._graphUnavailableNoticed`。
2. **C1 只认 `out.usedFullCodeRead`**（初稿）⇒ 注入项绝大多数是需求/设计档，而该标志是代码档专用，`readAfter` 系统性为 0。测试 ⑥ 抓到（期望 1、实得 0）。改为 `fullReadCode || (isDoc && 整档读)`。

### 验证读数

- 批内单测 **8 pass / 0 fail**（A3 ∥ B1 ∥ B2 ∥ A1 ∥ A2 ∥ C1+C2 ∥ B4 ∥ pinnedTruncated 回归）
- 定向回归 **21 pass / 0 fail**（`doc-injection-authority-slots` ∥ `doc-anchor-graph` ∥ `review-standards-injection` ∥ `tiny-mode`）
- `node --check` 通过；`doc_check --mode gate`（四份文档）**PASS**
- 档位：`planning-graph-guardrail.mjs` = **438** 内容行（`countContentLines`），低于设计时 500 与收口 800；新增六个函数均 ≤ 15 行
- **函数档位审视**：`injectPassiveGraphReadingPack` 落在 50–100 区间。审视结论 = **不拆**：它的七步（守卫 → 节流 → 取种 → 层闸 → 查询 → 过滤 → 注入+回执）共享同一份中间态（`seedsAfterLayer` / `diagnostics` / `filtered` / `turn`），拆开会把这些状态变成参数或模块级变量，反而失去「一处读得完」；且它没有可独立验证的子概念（每一步单独都不可观察）。

### 一处取证纠错（留在记录里）

第一次跑回归得 20 pass / 1 fail（`CLI 50-3 startup loads the real TUI module graph`）。定向 `git stash` 掉本批改动后 21/21 全过，一度像是本批引入的回归。查报错原文是 `Cannot find module 'D:\teamcode\thincoder-cli\src\tui.mjs'` —— 路径少了 `thincoder` 层，即 `process.cwd()` 是工作区根而非项目根；stash 那次命令里带了 `cd` 所以没撞上。显式 `cd` 进仓后重跑 **21/21**。结论：**cwd 造成的假阳性，与本批无关**；取证过程与结论一并留档。

### 本批不做的（已入设计档边界）

- 种子**不按入度排序**：要为每个种子额外查一次图，与本通道「零额外查询」的定位冲突。
- `MAX_GRAPH_SEED_FILES = 40` 不动：它是 `touchedCodeFiles` 的集合上限，对未读包无行为影响（消费端只查前 `MAX_PACK_TARGETS` 个）。

### 首轮评审 3 条 🔴（全部成立，已修）

| # | 发现 | 核实 | 修法 |
|---|---|---|---|
| 1 | B2 节流是死代码：只有读、没有写 | ✅ `graphLastInjectTurn` 全仓仅一处引用（判断处），无赋值 | 注入成功后写戳；戳改用 `agent._turnSeq`（跨段单调），因为撞帽续跑段的 `_currentTurn` 会从 0 重计，用 turn 作键会让续跑段前几轮被上一段同号轮次误拦 |
| 2 | B4 恒为 false：`mutatedCodeFiles` 是**布尔**不是集合 | ✅ `planning-step.mjs` 写 `= true`，`planning-runner.mjs` 读时也 `Boolean(...)`；`.size` 恒 `undefined` | `shouldSuppressSiblings` 加布尔兜底（无路径集合时退回「改过码就压」），并在采集处新增 `state.mutatedCodeFilePaths` 记路径 |
| 3 | A3 只改了一半：规划通道仍只拼 `touchedCodeFiles` | ✅ `planning-runner.mjs` 种子仍是旧写法；`planning-step.mjs` 的 `addSeed`（搜索命中）也没分池 | 两处都改用分池：`addSeed` 按 `DOC_FILE_RE` 分文档/代码池；规划通道改用 `orderSeedTargets(state)`，否则分池后设计档会从该通道**整条消失** |

**第 3 条若只修一半会更糟**：文档档迁出 `touchedCodeFiles` 而规划通道仍只读它，等于「规划步从此看不到设计档」，比改动前更差。这是分池这类改动的典型陷阱 —— 采集侧与消费侧必须同一轮改到。

### 首轮响应后的读数（同一组命令重跑）

- 批内单测 **8 pass / 0 fail**（③ 增加「注入后必须记戳」与「同轮次第二次被拦且待发位保住」；⑦ 增加布尔兜底两条；② 增加「只有文档档时也拿得到种子」的 A3 回归）
- 定向回归 **21 pass / 0 fail**
- `node --check` 三档通过；`doc_check --mode gate`（四份文档）**PASS**

### 第二轮评审 7 条（逐条核实后处置）

| # | 发现 | 核实 | 处置 |
|---|---|---|---|
| 1 | 文档池满即拒收，读满 4 份后永久锁死 | ✅ `size >= cap` 直接 return | `addToPool`：池满**驱逐最旧**再收；`noteReadFootprint` 与 `addSeed` 两处同改 |
| 2 | unlayered 摘除只清 `touchedCodeFiles` | ✅ 分池后文档档在 `touchedDocFiles`，那个循环碰不到它们 | 改为遍历两个池 |
| 3 | C1 的 `graphRemindStats` 无任何读取方 | ✅ 全仓只有写入处；仓内无 `traces.mjs` | **降级**：保留计数（成本为零、可被将来消费者读到），文档改述为「只落 state、暂无消费者」，不再暗示已接入 traces |
| 4 | C2 单向，且 `_graphNotedPaths` 可能尚未建立 | ✅ 该账由改码通道首次编辑时才建 | 被动注入先到时**主动建账**，写入方向不再丢 |
| 5 | B4 布尔兜底不可达 | ✅ `paths instanceof Set` 恒真（空集），`apply_patch` 一类改动只置布尔不给路径 | 改为 `paths.size > 0 ? size > 1 : Boolean(mutatedCodeFiles)` |
| 6 | B2 零行为变化 | ✅ 唯一调用点 `turn-loop.mjs` 每轮一次 | **撤下**（见 §2 撤回条） |
| 7 | 测试绑盘符、断言绑本仓文档数 | ✅ | 仓根改由 `import.meta.url` 反推；③ 换成「文档池驱逐」；⑤ 措辞改为会话级 |

### 第二轮响应后的读数

- 批内单测 **8 pass / 0 fail**
- 定向回归 **21 pass / 0 fail**
- `node --check` 两档通过；`doc_check --mode gate`（四份文档）**PASS**

### 净结果：交付 8 项，撤回 1 项

A1 ∥ A2 ∥ A3 ∥ B1 ∥ B3 ∥ B4 ∥ C1（降级为读数）∥ C2 交付；**B2 撤回**（无行为变化）。C1 只交付了一半目标：读数有了，消费者（traces）没有，这一点在收口时如实写。

### 第三轮评审（1🔴 + 1🔵）\n\n| # | 发现 | 核实 | 处置 |\n|---|---|---|---|\n| 1 🔴 | 层闸回写把文档池砍到 1 份 | ✅ `kept` 来自 `filterSeedsByLayer(seedTargets)`，而 `seedTargets` 由 `orderSeedTargets` 生成、**文档只带 1 份保底** —— 拿 `kept` 当保留全集，每次注入都会删掉文档池其余条目。这是我第二轮「两池回写」时引入的 | 改成只摘**被层闸判掉**的几条（`dropped = seedTargets − kept`），不再整体回写；新增回归 ⑦「两份可入图文档档必须都还在」 |\n| 2 🔵 | 测试 ⑥ 依赖本仓文档数与真图 | 属实（批内测试，收口即删） | 不改，记为测试边界：它与 ⑦ 一样只在本仓成立，收口随档删除 |\n\n### 三轮累计\n\n- 交付 8 项（A1/A2/A3/B1/B3/B4/C1 半/C2），撤回 1 项（B2）\n- 三轮评审共 10 条：🔴 4 条（B2 死代码、B4 布尔、A3 半改、层闸削平）、其余为口径与可测性\n- 读数：批内 **9 pass**、定向回归 **21 pass**、`doc_check --mode gate` **PASS**\n\n### 交付边界（写进收口）\n\n- **C1 只交付一半**：注入/读回执两个计数有了，消费者（traces）没有 —— 仓内不存在 traces 落点，未新造基础设施。\n- **规划通道无端到端测试**：仓内没有专测规划步的集成测试，`planning-step.mjs` 的 `addSeed` 分池与 `planning-runner.mjs` 的取种顺序只有纯函数级覆盖。\n- **`MAX_GRAPH_SEED_FILES = 40` 未动**：对未读包无行为影响（只前 4 个被查询），不动以免混入无验证的调整。\n

## §6 验证与收口（父代理）

## 收口 2026-12-07

**交付 8 项**：A1（查询异常不吞待发位）· A2（图不可用一次性提示）· A3（文档/代码分池 + 池满驱逐 + 层闸两池回写）· B1（种子优先级）· B3（提醒账跳 run）· B4（按改动面压兄弟段）· C1（注入/读回执，**只读数无消费者**）· C2（与改码提示共账）。

**撤回 1 项**：B2 同轮次节流 —— `injectPassiveGraphReadingPack` 全仓只有一个调用点、每轮一次，该机制零行为变化；代码、四份文档措辞与测试断言已一并移除。

**验证**：批内单测 10 pass（收口删除）· 定向回归 21 pass · `node --check` 通过 · `doc_check --mode gate` PASS · 档位 `planning-graph-guardrail.mjs` 438 内容行（<500/<800），`injectPassiveGraphReadingPack` 审视结论不拆。

**如实留下的边界**：

- **C1 只交付一半**：两个计数有了，消费者（traces）没有 —— 仓内不存在 traces 落点，未新造基础设施。
- **规划通道无端到端测试**：仓内没有专测规划步的集成测试；`addSeed` 分池与 `planning-runner.mjs` 取种顺序只有纯函数级覆盖。
- **文档格恰被判落时该轮无文档种子**：`orderSeedTargets` 只带 1 份文档，那份若被层闸判落就不补第二份；属选种策略边界，未在本次改。
- **`MAX_GRAPH_SEED_FILES = 40` 未动**：对未读包无行为影响（只前 4 个被查询）。
- 批内测试 ⑥⑦⑧ 依赖本仓真图与固定档名，收口随档删除，不影响仓级测试。
