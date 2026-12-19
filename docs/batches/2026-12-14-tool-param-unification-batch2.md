# 2026-12-14 · 工具面参数名统一第二批（A-1/A-2/C）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-14 · 来源 = 用户裁定 2026-12-14「A-1 + A-2 + C 全部修」：hashline_edit.new_content→new_string ∥ 超时拼法统一 timeout ∥ ledger cwd→workdir（语义核对后定）。
> 台账 = #248「工具面参数名统一第二批：hashline new_content→new_string ∥ 超时拼法统一 timeout ∥ ledger cwd→workdir（语义核对后定）」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-14
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = d81d23311ac27f10b3602324771158e913d40b15
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

本批事项与裁定：

- 背景：#247（batch oldText/newText→old_string/new_string）收口后，用户要求「顺路检查工具面还有没有其他同义参数名不一致」；两路只读勘察（core/tools 面 ∥ agent-tools 面）报出 A-1（hashline_edit.new_content vs edit/batch.new_string）∥ A-2（超时毫秒三种拼法）∥ C（ledger.cwd vs 四把 workdir）三项可修项。
- 用户裁定（原话）：「A-1 + A-2 + C（全部修，C 带语义核对）」。
- C 语义核对结论：**不改名**——`ledger.cwd` 的现语义是「动作目标路径 ⇒ 定位哪个项目的台账」（CWD_DESC 原文「The action's target path. The project root is the nearest ancestor directory holding a PROJECT-MANIFEST.json」），与 workdir 族的「在此目录执行」不同概念；改名反而制造 B 类同名异义碰撞（勘察档自己列的 B 类就是这个风险形）。语义核对不通过，按用户「C 带语义核对」的授权口径停在这里。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

目的：把「替换文本」∥「超时预算」两个概念在工具面上各收敛到唯一名字。

条目与落点：

1. A-1（hashline_edit.new_content → new_string）：schema 键 ∥ required ∥ 执行面读键（file.mjs）∥ 设计档 HASHLINE-EDIT.md 两处 ∥ knowledge 档 tool-hashline-edit.md 两处 ∥ tool-description-tiers 测试的 required 断言。设计取舍：与 edit 同名有意、匹配语义不变（哈希指认行，非宽容匹配）——schema 描述与设计档均写明差异只在定位方式。
2. A-2（超时拼法统一 timeout）：改四把——execute.timeoutMs ∥ browser.timeoutMs ∥ ssh.timeoutMs ∥ wait_for.timeout_ms → 均为 `timeout`（bash.timeout 已是目标名，零改）。改面 = 各工具 schema 键 + 执行面读键（ssh 工具面读 args.timeout 后仍映射内部形参 timeoutMs——模块间内部接口零改）∥ knowledge 档 tool-ssh.md ∥ tool-wait-for.md ∥ 设计档 BROWSER-TOOL.md 工具参数提法 9 处 ∥ TOOLS.md 2 处 ∥ 测试与 RTM（ssh-device-readability 5 处 ∥ grep-process-doc-mark 键序断言 1 处 ∥ tooling.md 1 处）。**不改名面**（语义不属工具参数）：config 键 agent.advisor.timeoutMs ∥ agent.waitForTimeoutMs ∥ agent.consultTimeoutMs ∥ 内部模块间形参（ssh-session/ssh-transfer/ssh-transport/bash-async/cdp/session/launch 等）∥ launchBrowser({timeoutMs})（设计档 KD-25 明写「保留、零改」）∥ probeShellVersion({timeoutMs})。bench 历史基线 JSON 与 CHANGELOG 为历史产物，不动。
3. C：不改名（证据见 §1）。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/tools/file.mjs | 不拆（改名 3 处，495 行 ≤ 500） |
| thincoder-core/tools/execute.mjs | 不拆（改名 4 处） |
| thincoder-core/tools/browser.mjs | 不拆（改名 1 处） |
| thincoder-core/tools/ssh.mjs | 不拆（改名 4 处） |
| thincoder-core/tools/ops.mjs | 不拆（改名 3 处） |
| thincoder-core/browser/queue.mjs | 不拆（改名 3 处） |
| thincoder-core/browser/actions.mjs | 不拆（改名 2 处） |
| thincoder-core/agent-tools/browser-async.mjs | 不拆（注释 1 处） |

验收对照：残留 grep（tools ∥ agent-tools ∥ browser 三面）零模型可见 timeoutMs/timeout_ms；new_content 残留仅历史基线 JSON 与 CHANGELOG；定向测试 24/24 全绿；行为探针四项符预期。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（主 agent）

独立代码评审（普通模式，主 agent 代记评审结论）——评审范围 = A-1/A-2 改名的 7 份执行档 + HASHLINE-EDIT ∥ BATCH-RECORD ∥ 本批档。

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔵 | Fixed | §2 四行模板占位与真实正文并存 → 已从 §2 删除（edit，411→35 字符） |
| 2 | 🔵 | Accepted | ops.mjs `wait_for` 的 `Number.isFinite(args?.timeout)` 对非数值静默落默认（browser 面 budgetFor 用 `Number(...)` 强转，口径不一）——评审自证为改名前既有形态、本批未引入未恶化；改它 = 改行为（静默回落 → 强转或显式拒），超出本批改名授权，不在本批改；已报用户，若要统一读键口径另开小批 |

核查通过项（评审记录）：A-1 三处齐改自洽、new_content 残留仅历史产物；A-2 五把描述互相点名一致、残留全在声明的不改名面内；C 不改名的语义核对成立（CWD_DESC 引文与盘上逐字一致）。

VERDICT: pass

## §4 用户批准（主 agent）

用户裁定（2026-12-14，原话）：「A-1 + A-2 + C（全部修，C 带语义核对）」∥「一起收口」（指 #246/#247，已各自收口）。C 的语义核对结果不成立改名，按授权口径停手，证据在 §1——属「指令与现实冲突」的报告面，不是缩水。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



2026-12-14 主 agent 实施（普通模式，兼任实施席）：

改动清单（全部经编辑工具落盘，node --check 逐档 OK）：
- A-1：file.mjs（schema 键 ∥ required ∥ 读键，3 处）∥ HASHLINE-EDIT.md（2 处）∥ tool-hashline-edit.md（2 处）∥ tool-description-tiers.test.mjs（required 断言 1 处）。
- A-2：execute.mjs（4）∥ browser.mjs（1）∥ ssh.mjs（4）∥ ops.mjs（3）∥ queue.mjs（3）∥ actions.mjs（2）∥ browser-async.mjs 注释（1）∥ tool-ssh.md（3）∥ tool-wait-for.md（2）∥ BROWSER-TOOL.md（9）∥ TOOLS.md（2）∥ ssh-device-readability.test.mjs（5）∥ grep-process-doc-mark.test.mjs（1）∥ tooling.md RTM（1）。

验证读数：
- 残留核查（tools ∥ agent-tools ∥ browser 三面 grep）：模型可见面零 timeoutMs/timeout_ms；剩余命中全部为 config 键、内部形参、历史基线与常量名（*_TIMEOUT_MS）。
- new_content 残留：仅 bench 历史基线 JSON 与两仓 CHANGELOG（历史产物）。
- 定向测试 24/24 pass（tool-description-tiers ∥ grep-process-doc-mark ∥ ssh-device-readability）。
- 行为探针（node 实跑）：execute 旧键 timeoutMs 被忽略落默认 30000ms ∥ 新键 timeout:500 生效 ∥ wait_for 新键生效；旧键同检。
- not integration-test verified — the parent-side closeout run is the only integration-test run.

## §6 验证与收口（父代理）

收口核验（主 agent）：

- 定向测试 24/24 pass（tool-description-tiers ∥ grep-process-doc-mark ∥ ssh-device-readability，改名后实跑）。
- 残留核查：tools ∥ agent-tools ∥ browser 三面 grep 零模型可见 timeoutMs/timeout_ms；new_content 残留仅 bench 历史基线 JSON 与两仓 CHANGELOG（历史产物，不判）。
- 行为探针（node 实跑四项）：execute 旧键忽略落默认 ∥ 新键生效 ∥ wait_for 新键生效 ∥ wait_for 旧键同检。
- node --check 全部改动档 OK。
- 独立评审 VERDICT: pass（两条 🔵：占位行已修；wait_for 读键口径为既有形态、超改名授权，Accepted 并报用户）。
- not integration-test verified — the parent-side closeout run is the only integration-test run.
- 本批未建单元测试文件（改动面由既有集成测试 + 探针覆盖）。
