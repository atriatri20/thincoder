# 2026-12-04 · planning-prompt-tool-names
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-04 · 来源 = 用户 2026-12-04 裁定：规划步提示词中只允许提到 repo_graph，严禁出现其他查探工具（含 read/grep/glob/code_search/doc_search/manifest/execute/bash/websearch），question/timer/advisor 也不保留。
> 台账 = #151「planning-prompt-tool-names」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：进行中
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

## 裁定（2026-12-04 用户）

规划步提示词中**只允许提到 `repo_graph` 一个工具名**；**其他工具名一律不保留**——包括查探类（`read`/`grep`/`glob`/`code_search`/`doc_search`/`manifest`/`execute`/`bash`/`websearch`）与**非查探类（`question`/`timer`/`advisor`）**。

用户原话逐字：「不保留。」（承问题：「`advisor`/`question`/`timer` 算不算查探工具？我按不算处理（保留），对吗？」）

清点面：`thincoder-core/agent/planning-prompt.mjs` + `thincoder-core/prompts/planning-next-moves.md`（检查单已合规：唯一工具名即 `repo_graph`）。

## 验收

1. `planning-prompt.mjs` 与 `planning-next-moves.md` 全文中，工具名字面只剩 `repo_graph` 一个（含反引号形与裸词形）。
2. 其余工具名（`read`/`grep`/`glob`/`code_search`/`doc_search`/`manifest`/`question`/`execute`/`bash`/`websearch`/`timer`/`advisor`）在两档中零命中。
3. 语义不丢：删除工具名后，动作要求（如「完整读入」「核对」）须以不指名工具的方式保留，或整句删除——不得留下悬空的「用 `` 做 X」。
4. `node --check planning-prompt.mjs` 通过；规划面单测不回归。

## 边界

本批**只改提示词文案**，不动任何判定/执行逻辑：`TOOL_ROUTING` 表可整体删除（其消费者 `buildToolRouting` 随之简化或删除），但 `buildPlanningPromptMessage` 的签名与调用约定不变。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 设计

### 2.1 目标

规划步提示词只向模型声明 `repo_graph` 一个工具名，其余工具名一律不出现——把「工具选型」这一层收敛为单一先手入口，不让提示词替模型预列其他工具。

### 2.2 改动

1. **`TOOL_ROUTING` 表（`:99-112`）** —— 删除整表（12 行）与 `buildToolRouting`（`:114-123`）。它在提示词里逐行列出 12 个工具名，是本批最大的违规源。
2. **`buildPlanningPromptMessage` 的 `toolRouting` 参数** —— 删除形参与 `toolHint`（`:187`）与拼接处（`:191`）。
3. **`TRIGGER_REASONS.start`（`:64`）** —— 删「要改代码或设计时再 `read` 完整读入目标源码后动笔」，保留 `repo_graph` 与「上网查官方文档与社区 issue」。
4. **`advisorHint`（`:147`）** —— 删 `\`read\`/\`grep\`/\`repo_graph\`` 列举，改为不指名工具的「核查动作」。
5. **`searchHint`（`:157`）** —— 删 `${preferredSearch}` 插值，改述为不指名工具的「联网查一手」。
6. **`askHint`（`:160`）** —— 删 `\`question\`` 字样，改述为「可向用户提问」。
7. **`timerHint`（`:163`）** —— 删 `\`timer\`` 字样，改述为「在途定时唤醒」。
8. **`codeReadHint`（`:166`）** —— 删 `\`bash\``/\`read\`` 字样，保留 `repo_graph`，动作（一次读入完整文件）改述。
9. **`readinessHint` 三分支（`:171/176/178/180`）** —— 删 `read` 字样，保留 `repo_graph`。
10. **`graphHint`（`:186`）** —— 「尚未整档 read」改为不指名工具的说法。
11. **调用方 `planning-runner.mjs`** —— 删除构造 `toolRouting` 并传参的代码。

### 2.3 现成件三答

- **这条规则现成吗**：部分——检查单已合规（唯一工具名 `repo_graph`），提示词面违规。
- **同类机制是否已有先例**：无「提示词内工具名白名单」的既有机制，本批为首例。
- **不另起炉灶**：不改 `TOOL_ROUTING` 的过滤逻辑再保留，而是整表删除。

### 2.4 不做

- 不动 `repo_graph` 在 `TRIGGER_REASONS.error`/`probe`、检查单第 2 段、`readinessHint`、`codeReadHint` 的出现（合规）。
- 不动判定/执行逻辑与函数签名。
- 不改系统提示层（`common.md`/`persona-*.md`）——本批仅限规划步提示词两档。

### 2.5 验收判据（机读）

`planning-prompt.mjs` 与 `planning-next-moves.md` 中，正则 `\b(read|grep|glob|code_search|doc_search|manifest|question|execute|bash|websearch|timer|advisor)\b` 零命中（排除注释与文档字符串内的非提示词文本）；`repo_graph` 仍命中。

## §3 设计评审（评审子代理）
## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
## §6 验证与收口（父代理）
