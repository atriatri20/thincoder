# 2026-12-15 · naked 工具面扩展
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户指令（2026-12-15 会话）：把 read_image 与 deepseek 原生 websearch 开放给 naked 模式——这两件靠 bash 实现不了；需求 F13 同轮修订。
> 台账 = #271「naked 工具面扩展」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = ebd988ccce2daac97665e1adef7d1ba8155e1bcc
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：（主 agent 写入时更新）

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

### 第 1 轮（代码评审 · 全范围）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `thincoder-cli/src/tui/slash-commands.mjs` `/naked` 行 desc「toggle naked ↔ normal work mode (one-line prompt, bash only)」——naked 称谓面（设计 CONFIG §5.4「用户可见的英文选项文案、命令说明」同族全改）仍是 bash only；设计 CONFIG §5.4 点名的两面（`/config` 选项文案 ∥ `/naked` 切档提示）已改列三件，slash-commands.mjs 这一面漏改 |
| 2 | 🟡 | New | `thincoder-core/config-migrate.mjs` `WORK_MODES` 档注「`naked` = 裸奔档（2026-12-15 · 台账 #264）：躺平档的全部闸 + **工具表只留 `bash` 一件**」——值域单源档的活注释仍说一件 |
| 3 | 🟡 | New | `thincoder-core/prompt-overlays.mjs` naked 场景行注「躺平档同构 + 工具表只留 `bash`（闸在 `setup.mjs` 的 naked 支）」——同族滞后 |
| 4 | 🟡 | New | `docs/core/design/TOOLS.md` naked 支句「naked 工具表只有 `bash`，描述里不出现任何指向其他工具的路由规则」——设计档同一机制写成另一状态（R1 例外：两处活描述不一致） |
| 5 | 🟡 | New | `thincoder-core/agent/setup.mjs` `naked` 声明处块注「躺平档的全部闸 + 工具表只留 `bash` 一件（见下方工具合成行的 naked 支）」——同档合成处新注（#271 扩为三件）与声明处旧注并存，同档自相矛盾 |
| 6 | 🟡 | New | `NAKED_TOOL_WHITELIST` 白名单行为零测试锁：全仓 `test/` 无 naked 过滤用例（`grep naked` 于 test 面仅命中值域/档位类断言）；`persona-naked.md` 无测试断言其列三件（§5 探针为一次性脚本）——未来改回单件白名单或改 persona 文案不会红 |
| 7 | 🔵 | New | `thincoder-core/tools/index.mjs` `assembleBuiltinTools`：`read_image` 仅 `specForModel(model)?.multimodal` 时注册——非视觉模型下 naked 会话实得 bash+websearch 两件，persona 单句仍宣称三件；`readImageTool.execute` 有第二道运行期闸（text-only 拒 + 建议切视觉渠道），非缺陷，行为已核 |
| 8 | 🔵 | New | `docs/core/design/CONFIG.md` F13 行首多一个前导空格（需求档表格行「 | F13 | 互斥工作模式…」），渲染为 F12 行的续行 |
| 9 | 🔵 | New | 批档 §6 在收口步骤（父代理 closeout）之前已有正文（「收口前待办：advisor 代码评审…」）——按规则点名，不判其内容 |

VERDICT: changes-required
计数：🔴 1 · 🟡 5 · 🔵 3

### 轮次 2（评审子代理）

### 第 2 轮（代码评审 · 修复核验）

第 1 轮九条处置逐条核验：#1（`slash-commands.mjs` `/naked` desc）现文「three tools: bash/read_image/websearch」——已修；#2（`config-migrate.mjs` `WORK_MODES` 档注）「工具表白名单三件」——已修；#3（`prompt-overlays.mjs` naked 行注）「工具表白名单三件 bash ∥ read_image ∥ websearch」——已修；#4（`docs/core/design/TOOLS.md` naked 支句）「naked 工具表白名单三件（`bash` ∥ `read_image` ∥ `websearch`，#271 扩表）」——已修；#5（`setup.mjs` 声明处块注）「工具表白名单三件（#271…）」与合成处 `NAKED_TOOL_WHITELIST` 一致——已修；#6/#7/#9 按裁定 Accepted；#8（需求 F13 行首空格）现文行首为 `| F13 |`——已修。

范围外全仓扫描发现同一机制（naked 称谓面/工具面描述）在 server 端仍有两处滞后，违反设计 `docs/core/design/CONFIG.md` §5.4「档名在每一档的每个称谓面同写……用户可见的英文选项文案（设置页标签、命令说明、CLI 设置里的档位选项）」同族全改规则——本机制第 3 处活描述与白名单三件不一致（R1 例外同族）。

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `thincoder-server/public/i18n-en-core.mjs` `slash.desc.naked` 仍为「toggle naked ↔ normal work mode (one-line prompt, bash only)」——与 `thincoder-cli/src/tui/slash-commands.mjs` `/naked` desc（已改「three tools: bash/read_image/websearch」）及 `NAKED_TOOL_WHITELIST` 三件白名单不一致；server WebUI 命令面板（`views-me-chat-composer.mjs` 经 `descKey` 消费）向用户展示过期文案 |
| 2 | 🟡 | New | `thincoder-server/public/i18n-zh-core.mjs` `slash.desc.naked` 仍为「切换裸奔 ↔ 普通工作模式（单句提示词，只注 bash）」——与 en 面同族滞后，且与需求 `docs/core/requirements/CONFIG.md` F13 白名单三件表述不一致 |

VERDICT: changes-required
计数：🔴 1 · 🟡 1 · 🔵 0

### 轮次 3（评审子代理）

### 第 3 轮（代码评审 · i18n 两处修复核验）

第 2 轮两条发现的修复核验（本轮范围 = 两份 i18n 的 `slash.desc.naked`）：

- **en 面已修**：`i18n-en-core.mjs` `slash.desc.naked` 现文「toggle naked ↔ normal work mode (one-line prompt, three tools: bash/read_image/websearch)」——与 CLI `slash-commands.mjs` 的 `/naked` desc 逐字同形，与需求 `docs/core/requirements/CONFIG.md` F13 白名单三件一致。
- **zh 面已修**：`i18n-zh-core.mjs` `slash.desc.naked` 现文「切换裸奔 ↔ 普通工作模式（单句提示词，只注 bash/read_image/websearch 三件）」——与 en 面同族语义一致。
- **同族残留复核**：全仓扫 `slash.desc.naked` / `bash only` / `只注 bash`，源代码面仅剩这两处且均已改；`views-me-chat-composer.mjs` 经 `descKey: "slash.desc.naked"` 消费的是新值；桌面 `i18n-views.mjs` 与 VSC locales 均无 `slash.desc.naked` 键（其 slash 面止于 `slash.desc.tiny`，naked 无命令入口），无第三处滞后。

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `i18n-en-core.mjs` `slash.desc.naked`「three tools: bash/read_image/websearch」 |
| 2 | 🟡 | Fixed | `i18n-zh-core.mjs` `slash.desc.naked`「只注 bash/read_image/websearch 三件」 |

VERDICT: pass
计数：🔴 0 · 🟡 0 · 🔵 0

## §4 用户批准（主 agent）

验证（2026-12-15 实跑）：
- 行为探针（node 直调核模块）：`NAKED_TOOL_WHITELIST` = bash ∥ read_image ∥ websearch 三件；混入 read ∥ subagent 的假工具表经白名单过滤后只剩三件（越界件被闸住）；`persona-naked.md` 逐字含三件工具名 → PROBE OK。
- 回归：`test/integration/session-head-block.test.mjs` + `work-mode-parity.test.mjs` → 10 pass / 0 fail（exit 0）。
- `doc_check gate` → DOC-CHECK GATE: PASS。
- 库外 = 已查：无外部面（B 类）——本批全部改动落在仓内装配与文案。

评审第 1 轮（advisor）→ changes-required 9 条。处置：
- #1 🔴 `/naked` 命令说明（`slash-commands.mjs`）仍是「bash only」——已改列三件。
- #2 🟡 `config-migrate.mjs` 档注滞后——已改。
- #3 🟡 `prompt-overlays.mjs` naked 行注滞后——已改。
- #4 🟡 `docs/core/design/TOOLS.md` naked 支句与白名单不一致——已对齐。
- #5 🟡 `setup.mjs` 声明处块注与合成处新注矛盾——已改列三件。
- #6 🔵 白名单无测试锁——裁定不改：项目纪律「开发中的测试是单元测试、跟批档走用完即删」，常驻测试面归用户按业务规划提出；本批行为验证以探针 + 既有回归覆盖。
- #7 🔵 read_image 仅多模态模型注册 ⇒ 非视觉模型实得两件而 persona 宣三件——裁定不改：`readImageTool.execute` 有第二道运行期闸，失败可见不静默；persona 列的是白名单闭集而非实装保证，加措辞属加戏。
- #8 🔵 F13 行首前导空格——已去。
- #9 🔵 §6 收口前已有正文——§6 本职即过程记录，不改。
评审第 2 轮（advisor）→ changes-required 2 条新发现：#1 🔴 `i18n-en-core.mjs` 的 `slash.desc.naked` 仍写 bash only、#2 🟡 `i18n-zh-core.mjs` 同族滞后。两条均属实：全仓残留扫描（`bash only|只注 bash|only tool`）确认仅此两处活文案，已同轮改列三件（en 与 CLI `/naked` desc 同形；zh 同步）。直接导入测试 `test/integration/server-work-mode.test.mjs` → 2 pass / 0 fail；`thincoder-server/test/work-mode.test.mjs` 的红经 git stash 基线核实为既有失败（`/rc/` 解析器问题，与本批改动无关，改动前同样 ERR_MODULE_NOT_FOUND）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施记录（2026-12-15）：
- `thincoder-core/agent/setup.mjs`：新增导出 `NAKED_TOOL_WHITELIST`（三件闭集，含来历注）；`prepareRun` naked 支的过滤判据从 `t?.name === "bash"` 改为 `NAKED_TOOL_WHITELIST.has(t?.name)`，过滤点与三面合成位置不变。
- `thincoder-core/prompts/persona-naked.md`：单句改列三件工具名（仍是单句）。
- `thincoder-cli/src/tui/cmd-config.mjs`：`/config` 档位选项 naked 文案改列三件。
- `thincoder-cli/src/tui/cmd-eng.mjs`：`/naked` 切档提示行改列三件。
- 文档同轮：需求 `docs/core/requirements/CONFIG.md` F13、设计 `docs/core/design/CONFIG.md` §5.4 各补白名单段/扩表句。
- 子代理面未动（naked 无入口，depth>0 路径不受影响——用户已裁定）。

修复轮（评审 #1–#5 ∥ #8）追加六处：`slash-commands.mjs` /naked desc、`config-migrate.mjs` WORK_MODES 档注、`prompt-overlays.mjs` naked 行注、`docs/core/design/TOOLS.md` §1 naked 支句、`setup.mjs` 声明处块注、需求 F13 行首空格。全部同族称谓面/注释同轮对齐白名单三件。修后复跑：`work-mode-parity` + `session-head-block` → 10 pass / 0 fail；`doc_check gate` → PASS。
修复轮二（评审第 2 轮 #1/#2）：`thincoder-server/public/i18n-en-core.mjs` 与 `i18n-zh-core.mjs` 的 `slash.desc.naked` 改列三件工具。修后 `server-work-mode.test.mjs` → 2/2 绿。

## §6 验证与收口（父代理）

收口前待办：advisor 代码评审（范围 = 本批五处改动：setup.mjs ∥ persona-naked.md ∥ cmd-config.mjs ∥ cmd-eng.mjs ∥ 两份 CONFIG 文档）；评审通过后 close 结清 #271。
收口记录（2026-12-15）：advisor 三轮收敛——第 1 轮 changes-required 9 条（#1–#5 ∥ #8 成立已修；#6 测试锁按项目纪律裁定、#7 非视觉模型两件现象由运行期闸兑底、#9 §6 本职，三条不改）；第 2 轮 changes-required 2 条新发现（i18n 双面滞后）属实已修；第 3 轮 VERDICT pass（两条均判 Fixed）。验证汇总：行为探针 PROBE OK ∥ work-mode-parity + session-head-block 10/10 ∥ server-work-mode 2/2 ∥ doc_check gate PASS；server work-mode.test.mjs 的 ERR_MODULE_NOT_FOUND 经 git stash 基线核实为既有失败、与本批无关。白名单三件（bash ∥ read_image ∥ websearch）全链路落地：合成处过滤 ∥ persona 单句 ∥ 四处称谓面（CLI 选项 ∥ /naked 提示 ∥ /naked desc ∥ server i18n 双语）同轮对齐。
