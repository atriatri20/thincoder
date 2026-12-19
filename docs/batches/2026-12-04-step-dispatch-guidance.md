# 2026-12-04 · step-dispatch-guidance
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-04 · 来源 = 用户 2026-12-04 裁定：只读 `step` 内 `bash`/`execute` 被机械拦截，而主 agent 会把需要跑命令的查探派给 `readonly=true` 的 step；用户否决「只读命令白名单」方案（白名单写不完、不可实现），裁定「这类任务不要派给 step，主 agent 自己判断：需要代码/脚本的就自己做」。。
> 台账 = #147「step-dispatch-guidance」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-04
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**裁定（2026-12-04，用户）**：只读 `step` 内 `bash` 与 `execute` 被机械拦截；用户否决「只读命令白名单」方案（白名单写不完、不可实现），裁定「这类任务不要派给 step，主 agent 自己判断：需要代码/脚本的就自己做」。

**范围**：只改提示词与设计档，不动任何代码（不加白名单、不加工具、不改 `step.mjs` 的 readonly 判据）。

**验收判据**：
1. `tool-step.md` 的「何时使用」与「参数与约束」明写只读 step 拦 `bash`/`execute`、可用 `git` 只读动作与只读工具，并给出派单判断标准。
2. `STEP-FORK.md` §2.2 记录机制边界（全拦 + 不做白名单 + 判断在派单前）与 §4 验收 3 同步。
3. `doc_check(mode="gate")` 对两档 PASS。
4. 不改任何 `.mjs`，`git status` 中无新增代码档。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

### 事实核验（本批判据的来源）

- `thincoder-core/agent-tools/step.mjs` 的 `buildForkToolMap`：`readonly===true` 时对 `!tool.readonly && !isReadonlyAction(name,args)` 一律拒绝。
- `thincoder-core/tools/bash.mjs`:301 `readonly: false`；`thincoder-core/tools/execute.mjs`:208 `readonly: false`；两者均无 `isReadonlyAction` 钩子 —— 故只读 step 内 `bash`/`execute` 全拦。
- `thincoder-core/tools/git.mjs`:105-115 有动作级 `isReadonlyAction`（`diff`/`status`/`log`/`show`/`ls-remote`/`blame` 与各 `list` 子动作判只读）⇒ `git` 只读动作在只读 step 内**可用**。
- 病灶：`tool-step.md` 原「何时使用」把 git 提交列为 `readonly=true` 示例、且**未写**「需跑命令的查探不派只读 step」。

### 落点

- `thincoder-core/prompts/knowledge/tool-step.md`：「何时使用」第三条改写 + `readonly` 参数说明补可拦面。
- `docs/core/design/STEP-FORK.md`：§2.2 边界条 + §4 验收 3。

### 外部面

B 类：无外部面（纯仓内提示词与设计档文本改动，不涉外部系统行为）。

### 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| `thincoder-core/prompts/knowledge/tool-step.md` | 改「何时使用」与 `readonly` 参数说明 |
| `docs/core/design/STEP-FORK.md` | 改 §2.2 与 §4 验收 3 |

## §3 设计评审（评审子代理）
## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施记录

**改动一 · `thincoder-core/prompts/knowledge/tool-step.md`**

「何时使用」第三条原为「排障 / 消化长命令输出：复现报错、翻测试堆栈或 `git log`/`diff` 追回归时放进 `step`」——把需跑命令的活与只读调研混为一谈。改写为「**需要跑命令或脚本的查探，不要派 `readonly=true` 的 step**：只读 step 机械拦截一切写文件/写命令，`bash` 与 `execute` 在里面用不了。这类活（`npm test`、`node --check`、一次性探针、复现报错）由主 agent 自己判断：需要代码/脚本就自己做；确要分叉则派 `readonly:false` 的 step（代价是串行 + 过写审批）。判断标准：这个任务需不需要用代码/脚本执行？要，就不派只读 step。」

第一条同时修正：原举例「git 提交」易误读为需 bash，改为「看 git 历史」，并明写只读 step 里 `read`/`grep`/`glob`/`repo_graph` 与 `git` 只读动作（`log`/`diff`/`status`/`show`/`blame`）照常可用。

「参数与约束」的 `readonly` 条补：「机械禁止一切写文件/写命令 —— **`bash` 与 `execute` 全拦**（无命令级白名单）」。

**改动二 · `docs/core/design/STEP-FORK.md`**

§2.2 护栏第三条补：`bash`/`execute` 一律被拦的机制理由（两者 `readonly:false` 且 `isReadonlyAction` 无对应分支）、不做命令级白名单（写不完边界、不可行）、可用工具面清单、以及「需跑命令的查探是否派只读 step 必须在派单前由主 agent 判断」。§4 验收 3 同步该边界。

### 验证读数

| 项 | 命令 | 读数 |
|---|---|---|
| 改后回读 | `Select-String` 两档关键句 | `tool-step.md:11`/`:22`、`STEP-FORK.md:33` 均命中 |
| 文档闸 | `doc_check(mode="gate")` | **PASS** |
| 代码改动面 | 全批仅 2 档且均为 `.md` | 无 `.mjs` 改动，无白名单、无工具、无 `step.mjs` 改动 |

未跑集成：`not integration-test verified — the parent-side closeout run is the only integration-test run.`

### 单元测试

本批为纯提示词/设计档文本改动，无行为可锁（不加测试锁文本）；无单元测试档新建，故无待删测试档。

## §6 验证与收口（父代理）

本批为纯提示词与设计档文本改动（2 档 `.md`），无代码、无机制变更。用户裁定「不派 step、主 agent 自己判断需不需要跑代码/脚本」；用户明确否决命令级白名单方案。改动已落盘并过文档闸，未提交。\n\n**收口判据**：§1 四条验收判据全达成（两档明写拦截边界 + 判断标准；设计档记机制边界；文档闸 PASS；无 `.mjs` 改动）。\n\n**未提交**：改动为工作树状态，是否提交由用户裁定。
