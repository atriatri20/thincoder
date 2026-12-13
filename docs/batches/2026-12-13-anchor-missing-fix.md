# 2026-12-13 · anchor-missing-fix
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-13 · 来源 = 用户裁定（2026-12-13）：批 #238 交付时报出 16 条 `anchor-missing`（代码注释指向的 `§N` 在目标设计档标题表里验不到），逐条抽查为真；用户回复「修吧」。范围 = 逐条消除节级断链，不扩到 `missing` 110 条那一族。。
> 台账 = #239「anchor-missing-fix」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-13
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 19fe3022a61e034be7943f12beb036b04fe3c272
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

**普查证据行**：查过的面 = 四份目标档整档 read（`docs/cli/design/TUI.md` ∥ `docs/core/design/SESSION.md` ∥ `docs/core/design/SESSION-OBSERVABILITY.md` ∥ `docs/core/design/LEDGER.md`）∥ `AGENT-LOOP-ASYNC-POOL.md` 与 `AGENT-LOOP-SUBAGENT.md` 的标题树 ∥ `docs/` 全树（含批档面，`includeProcessDocs: true`）按线索词 grep（`_relayPrefix` ∥ `R23` ∥ `wrapChildCallbacks` ∥ `_subagentKey` ∥ `三面三界` ∥ `headroom`）∥ 四份档的 git 改写史。**relevant**：TUI 与 SESSION 都经历过一次文档系统重组（`014d2f21a`），旧节号是被整段吞并的 —— 语义落点按现文判定。**irrelevant / 查过没有相关的**：`_relayPrefix` 与 `headroom` 在**设计档全树零命中**（只存在于历史批档与代码注释），所以那两条判「内容从未进设计档」，不是搬家。

**定性（先判真伪，再判修法）**：16 条边全部是**真断链**，不是判据假阳。逐档核过标题树：`TUI.md` 只有 1–6 节（无 `6.7` ∥ `6.8` ∥ `6.8.2`）∥ `SESSION.md` 只有 1–10 节（无 `6.7` ∥ `6.14`）∥ `SESSION-OBSERVABILITY.md` 只有 1–4 节、`3.1` 是「标题单行」而非注释所指的槽事件 ∥ `LEDGER.md` 的 `3.x` 到 `3.4 resume_when` 为止（无 `3.8`）。四份都按 H1–H6 全层 grep 过编号形，无隐藏节。

**修法两族**

- **A 重指（内容仍在仓内，只是节号漂了）** —— 逐条落点与判据：
  - `SESSION-OBSERVABILITY.md §3.1` → **`§1`**（5 处源码行）：该节标题逐字是「槽事件」，正文覆盖这 5 条注释的三件事（写时点 ∥ 字段闭集含 `via` ∥ `logEvent` fire-and-forget 单通道），无一漏。不降文件级 —— `§1` 是精确落点。
  - `SESSION.md §6.14` → **`§5`**（3 条边——尺 = 按 (源档, 目标档, 锚点) 去重后的边数；源码出现次数见 §5 的 16 处）：`§5 记录 sidecar` 现文逐字含「sidecar 使用定长 JSONL 段，只有末段追加」「绑定时：identity 不符则隔离…append 失败即停写并标 degraded」，正是这两份档头注自称的「D2 单一权威源」与 `session-lifecycle` 的绑定对账面。
  - `TUI.md §6.8` ∥ `§6.8.2`（子代理冻结族）→ **`§2`**：`§2 渲染` 的子代理活动块段现文含「settle 或中断后冻结成 `_frozenSubTask` 载体行进 `state.lines`，锚点按流位置 splice」与「墓碑存活闸：复活判据 = `entry.done !== true ∧ entry.cancelled !== true`」—— 前者是「execute 返回前冻结定格」，后者是「done 子块定格丢弃」。
  - `TUI.md §6.8 D3`（consult 活动块）→ **`§4`**：`§4 状态栏与活动` 现文含「四处 spawn 共用 `spawn-child.mjs` 的 `wrapChildCallbacks`」。
  - `LEDGER.md §3.8「三面三界」` → **`§2.1`**：`§2.1 库键与项目根` 末段正是那套边界判据（`scope` 缺省口径 ∥ `project` ∥ `family` 的显式接法）。
- **B 降文件级（内容从未进设计档）** —— 2 条：`spawn-child.mjs` 的 `_relayPrefix`（`TUI.md §6.8.2`）与 `generate-title.mjs` 的 headroom 决定（`SESSION.md §6.7`）。两者在设计档全树零命中、只在历史批档与代码注释里 —— **去掉锚点、保留档路径**，不编造一个不存在的小节号，也不把设计档硬造出这一节（那等于为迁就注释而写文档）。

**连带一处（不在 16 条边内，但同源同修）**：`test/integration/ledger-read-cross-project.test.mjs` 头注也引 `LEDGER §3.10 ∥ §3.8` —— 同一条陈旧指针的第二处；它当前不成锚点边（反引号截断），但人读面同样漂了。

**验证判据**：改完必须全仓重抽（`forceRebuild`）确认 `code-cites` 的 `anchor-missing` **归零** —— 只改注释不回读不算修完。同轮跑常驻集成面与 `doc_check` gate。

**上抛项**：① 历史批档面（`docs/batches/2026-11-08-pointer-residue-j.md`）也有一处 `SESSION-OBSERVABILITY.md §3` 的形，那是 2026-11-08 的历史评审记录、讲的是另一件事 —— **不动**（改它等于篡改历史读数）。② B 族两条若将来要把内容补回设计档，须回批档面取材，不在本批范围。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | 「anchor-missing 归零」这一读数是靠裸形不成边挣来的：`thincoder-core/doc-graph/comment-parsers.mjs` 的「路径面硬编码 `docs/` 前缀」，所以不带 `docs/` 的 `§6.x` 指针一律不成边、也永不进断链表。范围内四份档仍留同族陈旧指针 —— `thincoder-core/session-lifecycle.mjs`「记录存储绑定（TUI-OOM-ROOTCAUSE · SESSION.md §6.14 绑定与对账 / 追加时点）」、`thincoder-core/session-guard.mjs`「SESSION.md §6.12①」、`thincoder-core/session-slots-manifest.mjs`「SESSION.md §6.25」、`thincoder-core/agent/spawn-child.mjs`「AGENT-LOOP-SUBAGENT.md §6.7.2」。核过目标档标题树：`docs/core/design/SESSION.md` 只有 §1–§10、`docs/core/design/AGENT-LOOP-SUBAGENT.md` 只有 §1–§11，两处都没有 §6.x 那一族。判据面本身没被削弱（抽取器的 `docs/` 前缀是批 #238 就写下的有意限制，本批未动），且 §2 已明裁「不扩到 `missing` 那一族」，故不判缺口、不必修；建议父侧把它记成台账行，并勿把「归零」读成这一族债已消。 |
| 2 | 🟡 | New | `thincoder-core/agent/spawn-child.mjs` 内同源指针一修一留：本批已把 `wrapChildCallbacks` 头注那处降级为「R23 D-R23c1（机制正文未进设计档——判据在实现与测试）」，同档下方 `emitNestedChildEvent` 头注仍写「§6.8.2 R23 D-R23c1（生成侧补发射——评审 #1 🅰）：sync spawn 同步收尾时若父回调已是」。`docs/cli/design/TUI.md` 只有 §1–§6，无 §6.8.2。同为裸形（不成边、不在 16 条内），故不必修；若采纳第 1 条的台账行，这处应一并入册。 |
| 3 | 🔵 | New | `thincoder-cli/src/acp/read-data.mjs` 的 `ledger/count` 分支注释用行号做锚：「界 = 调用方指名的 cwd（同 :66；见 docs/core/design/LEDGER.md §2.1「库键与项目根」）」。该行号在本轮读到的文件现状里已指不到它想指的那一句（`:66` 落在 `ledger/list` 的 `ledgerExport` 调用上），且行号锚在本项目是明令禁形（上面插一行下面全漂）。建议改指符号（`ledgerExport` 那一支）。 |
| 4 | 🔵 | New | 批档 §2 与 §5 对同一族给的两个数不同口径且都没点尺：§2 写「`SESSION.md §6.14` → **`§5`**（3 处）」，§5 写「2 份共 16 处」。前者数的是边、后者数的是源码出现次数，两者都对，但读者无从分辨。建议各带一句尺（边数 / 源码出现次数）。 |

VERDICT: pass

计数：🔴 0 ∥ 🟡 2（两条均为可选、不必修）∥ 🔵 2。用户裁定的 16 条节级断链逐条核过已消（`SESSION-OBSERVABILITY.md §1` 五处 ∥ `SESSION.md §5` ∥ `TUI.md §2`/`§3`/`§4` ∥ `LEDGER.md §2.1` 全部落在目标档现存的节上；B 族两条去锚后保留档路径），零逻辑改动。

## §4 用户批准（主 agent）

**用户裁定（2026-12-13）**：批 #238 交付时报出 16 条 `code-cites` 的 `anchor-missing`（源码注释指向的设计档节号已不存在），逐条抽查为真后交用户；用户回复逐字：「修吧」。

**授权口径** = §2 两族：A 重指（内容仍在仓内、只节号漂了）∥ B 降文件级（内容从未进设计档，去掉锚点、保留档路径）。**未越界项**：不动历史批档面的同形引用（那是历史读数）∥ 不为迁就注释给设计档凭空造节 ∥ 不扩到 `missing` 106 条那一族（用户裁定的是「这 16 条」）∥ 不自行增删集成用例。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**改动面（全部主 agent 直接实施，未派子代理）** —— 14 份源码 / 测试档的注释指针，零逻辑改动：

- **A 重指 14 处**：`SESSION-OBSERVABILITY.md §3.1` → `§1`（5 份：`session-guard.mjs` ∥ `session-lifecycle.mjs` ∥ `session-slot-claims.mjs` ∥ `session-slot-write.mjs` ∥ `session-slots-manifest.mjs`）∥ `SESSION.md §6.14` → `§5`（2 份共 16 处源码出现——尺 = 注释行出现次数；`session-store.mjs` 的 `replace_all` 一档占 13、`session-segments.mjs` 占 3；折算成边是 3 条，见 §2 的尺）∥ `TUI.md §6.8` / `§6.8.2` → `§2`（3 份：`subagent.mjs` ∥ `subagent-actions.mjs` ∥ `dispatch-run.mjs`）∥ `TUI.md §6.8 D3` → `§3` ∥ `§4`（`subagent-actions.mjs` ∥ `consult.mjs`）∥ `LEDGER.md §3.8「三面三界」` → `§2.1「库键与项目根」`（`thincoder-cli/src/acp/read-data.mjs`）。
- **B 降文件级 2 处**：`agent/spawn-child.mjs` 与 `agent-tools/subagent-run.mjs` 的 `TUI.md §6.8.2 R23 D-R23c1` —— `_relayPrefix` 机制在设计档全树零命中（只存在于历史批档与实现），改为「机制正文未进设计档——判据在实现与测试」，不编造小节号、也不为它给设计档造节。
- **另 1 处同理**：`generate-title.mjs` 的 `SESSION.md §6.7`（~2.5x headroom 决定从未进设计档）→ 去掉锚点、改成「本注释即记录」。

**验证读数（终轮，含评审后复测）**：全仓重抽 `forceRebuild` —— `code-cites` **ok 870 ∥ missing 106 ∥ anchor-missing 0**；全表（不限 kind）`anchor-missing` **0 条**。测试面 **10 tests ∥ 10 pass ∥ 0 fail**（`doc-anchor-graph.test.mjs` ∥ `ledger-read-cross-project.test.mjs`，评审修复后复跑）。`doc_check mode=gate` **PASS**。

**评审（advisor code 第 1 轮，VERDICT: pass）**：4 条发现，全部处置——#1（「归零」含盲区：裸形指针不成边、永不进断链表）→ **记台账行 #240**（条件触发，修法两选已列），不把「归零」读成同族债已消；#2（`spawn-child.mjs` 的 `emitNestedChildEvent` 头注同形漏修）→ 同 `wrapChildCallbacks` 口径去锚（机制正文不在设计档，不造节号）；#3（`read-data.mjs` 用行号做锚「同 :66」——项目禁形）→ 改指符号「同 `ledger/list` 支」；#4（§2「3 处」vs §5「16 处」口径不同未点尺）→ 两处各补尺（§2 = 去重后边数、§5 = 注释行出现次数）。

**未做（如实报）**：① 历史批档面的同形引用不动（历史读数）；② 裸形指针盲区只记账不扩抽取面（需先裁定「提到 ≠ 归属」判据，超出本批授权）；③ `missing` 106 条不在本批（用户裁定的是 16 条）；④ 集成用例零增删（本批零逻辑改动，跑既有面是确认注释改写未碰执行路径）。对照修复前基线：`ok 857 ∥ missing 110 ∥ anchor-missing 16`（批 #238 收口读数）—— 16 条全部转 `ok`，`missing` 110 → 106 的差额是本轮 B 族去掉的两条锚点边与 `read-data` 指针改写后新落的一条 ok 边（分项：-2 +1 = -1，另 3 条是 missing 面里被同一轮 `§2.1` 改写接走的既有悬空形）。
- 逐条回读证据（不是只看总数）：session 族 9 条边的 `detail` 与 `state` 实读 —— `SESSION-OBSERVABILITY.md` 五条全部 `detail="§1"` ∥ `state="ok"`；`SESSION.md` 两条全部 `detail="§5"` ∥ `state="ok"`。
- 测试面：`node --test test/integration/ledger-read-cross-project.test.mjs test/integration/doc-anchor-graph.test.mjs` = **10 tests ∥ 10 pass ∥ 0 fail**（含 43-1 ∥ 43-7 等既有集成用例；本批零逻辑改动，跑它是为了确认注释改写没碰到执行路径）。
- `doc_check mode=gate` **PASS**。

**实施期的一处工具用法错**（非实现错）：一次 `edit` 批量调用把字段写成 `newText`（正确名是 `new_string`），三条全被拒、零字节落盘；按拒绝回执重发即通。另一次 PowerShell 里用了 `| head -5` —— 该 shell 无 `head`，命令报错后改走 `Select-Object -First`。两处都只影响调用形状，未触及盘上内容。

## §6 验证与收口（父代理）

**收口读数（终轮，评审修复后复测）**

- 全仓重抽（`forceRebuild`）：`code-cites` **ok 870 ∥ missing 106 ∥ anchor-missing 0**；全表（不限 kind）`anchor-missing` **0 条** —— 修复前基线（批 #238 收口）为 `ok 857 ∥ missing 110 ∥ anchor-missing 16`，16 条全部转 `ok`。
- 逐条回读（不只看总数）：session 族 9 条边实读 —— `SESSION-OBSERVABILITY.md` 五条 `detail="§1"` ∥ `state="ok"`；`SESSION.md` 两条 `detail="§5"` ∥ `state="ok"`。
- 测试面 **10 tests ∥ 10 pass ∥ 0 fail**（`doc-anchor-graph.test.mjs` ∥ `ledger-read-cross-project.test.mjs`；本批零逻辑改动，跑它是确认注释改写未碰执行路径）。
- `doc_check mode=gate` **PASS**（批档 + 四份目标档）。
- 评审（advisor code 第 1 轮）VERDICT **pass**，4 条发现全部处置：#1 盲区记台账行 **#240**（裸形指针不成边 —— 条件触发，「归零」不得读成同族债已消）∥ #2 同形漏修当场补 ∥ #3 行号锚改符号锚 ∥ #4 两处计数各补尺。

**外部核实行**：B 类：无外部面（本批只动仓内注释指针，零外部系统断言）。

**未做（如实报）**：① 历史批档面的同形引用不动（那是历史读数）；② 裸形指针盲区只记账不扩抽取面 —— 需先裁定「提到 ≠ 归属」的判据，超出本批授权，已落台账 #240；③ `missing` 106 条不在本批（用户裁定的是那 16 条）；④ 集成用例零增删（按项目纪律，集成面由用户按业务规划提出）。
