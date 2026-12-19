# 2026-12-15 · naked 档干净化
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户在 naked 档会话核对后裁定「不要A，我要干净，什么也没有」：naked 主会话的会话头块、时间行、AUTO 横幅与陈旧工具描述规则（点名专用工具）全部收掉，不改 persona 补说明句。
> 台账 = #270「naked 档干净化」（CONFIG · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 0facf9ab7eacd9b9ddb270b7b956fcb3c92c1deb
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

### 讨论与裁定（2026-12-15）

用户在 naked 档主会话观察到：虽然系统提示词只有单句（`prompts/persona-naked.md` 一行），但会话里仍出现①会话头块（session head）、②当前时间行、③AUTO 模式横幅、④bash 工具描述里整套「文件扫描/读取/git 走专用工具」规则。我先提议方案 A（persona 补一句说明槽外注入仍在场），用户裁定：**「不要A，我要干净，什么也没有」**——不补说明句，把 naked 主会话的槽外注入面全部关掉。

### 根因（逐条带原文依据）

| 泄漏项 | 来源 | 依据 |
|---|---|---|
| bash 描述带专用工具规则 | `agent/setup.mjs` 的 `toolMode` 把 naked 显式映射为 `"normal"` ⇒ `tool-bash` 知识主题全文内联进描述；且 `tool-docs/bash.md` 常驻面首行本身就带英文路由句 | `thincoder-core/agent/setup.mjs`「const toolMode = agent._role === "consult" ? "normal" : (mode === "naked" ? "normal" : mode)」；`thincoder-core/tool-docs/bash.md` 首行「Never use bash as a substitute for a file scan / search / read / list / git tool」 |
| 会话头块 | `pushSessionHeadBlock` 写入方无 mode 闸，naked 照写八项 | `thincoder-core/agent/setup-reminders.mjs` 的 `pushSessionHeadBlock` 函数体 |
| 时间行 | `pushTimeReminder` 无条件写 `time` 格 | 同档 `pushTimeReminder` |
| AUTO 横幅 | `ensureAutoReminder` 无条件写 `mode` 格 | `thincoder-core/agent/helpers.mjs`「setInject(agent, "mode", agent.autoApprove ? AUTO_REMINDER : null)」 |

### 范围裁定

- 用户裁定：「子代理在 naked 模式下是不会被调用的，没有入口！」⇒ 三条闸全部落在**写入方单点**（`pushSessionHeadBlock` ∥ `pushTimeReminder` ∥ `ensureAutoReminder`）内按 mode 判，depth>0 路径与子代理装配链不动。
- 工具描述：naked 档 `expandToolDescription` 走独立支——锚行删去、展开面不内联，描述只剩常驻面用途句；`setup.mjs` 的 `toolMode` 不再把 naked 折成 `"normal"`，原样传 `"naked"`。
- `tool-docs/bash.md` 常驻面首行的英文路由句删去：其内容（中文同款规则）已在 `prompts/knowledge/tool-bash.md` 展开面第 4 行逐条承载，删去同时归还设计 TOOLS §1.3「常驻面只写用途一句话」的既有规矩；完整档语义零损失。
- `peer` ∥ `editor` 两格注入不在本裁定点名之列，保持不动（如后续要求全关另批处理）。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

### 计划（2026-12-15）

按 F5-2 次序：需求 → 设计 → 代码 → 验证。

1. 需求：`docs/core/requirements/CONFIG.md` F13 naked 行补写「会话头块 ∥ 时间提醒 ∥ AUTO 横幅关闭、工具描述只留常驻面」。
2. 设计：`docs/core/design/CONFIG.md` §5.4 补 naked 注入面一段；`docs/core/design/CONTEXT-COMPACTION.md`「会话头块」∥ 格位表 `time`/`mode` 行补 naked 闸；`docs/core/design/TOOLS.md` §1 补 naked 描述支。
3. 代码：
   - `thincoder-core/agent/setup-reminders.mjs`：`pushSessionHeadBlock` 与 `pushTimeReminder` 对 naked 分别写空头块、清空 time 格。
   - `thincoder-core/agent/helpers.mjs`：`ensureAutoReminder` 对 naked 清空 mode 格。
   - `thincoder-core/agent/setup.mjs`：`toolMode` 去掉 naked→normal 折叠。
   - `thincoder-core/prompt-files.mjs` + `thincoder-core/tools/shared.mjs`：新增 naked 支——锚行整行删去（展开器不复刻锚文法，单点仍在 prompt-files）。
   - `thincoder-core/tool-docs/bash.md`：常驻面首行删去路由句。
4. 验证：单元测试（批内用完即删）断言三条闸 + 描述装配；跑既有回归 `tool-description-tiers` ∥ `work-mode-parity`。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/agent/setup-reminders.mjs | 不拆（改前 425 行 ≤500） |
| thincoder-core/agent/helpers.mjs | 不拆（改前 487 行 ≤500） |
| thincoder-core/agent/setup.mjs | 不拆（改前 371 行 ≤500） |
| thincoder-core/prompt-files.mjs | 不拆（改前 263 行 ≤500） |
| thincoder-core/tools/shared.mjs | 不拆（改前 525 行已越设计时线 500，本批净增约 8 行、远低于收口线 800；越线属存量，本批不重构） |
| thincoder-core/tool-docs/bash.md | 不适用（文本档） |
| docs/core/requirements/CONFIG.md | 不适用（文档） |
| docs/core/design/CONFIG.md | 不适用（文档） |
| docs/core/design/CONTEXT-COMPACTION.md | 不适用（文档） |
| docs/core/design/TOOLS.md | 不适用（文档） |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（主 agent）

### 轮次 1（主 agent 代记 · advisor 代码评审 2026-12-15）

| # | 档 | 严重度 | 发现 | 处置 |
|---|---|---|---|---|
| 1 | setup-reminders.mjs | 🔵 | 三闸只判 mode 不判 depth，与 setup.mjs 的 `naked && depth === 0` 门不对称，靠「naked 无子代理入口」成立 | 已修：三闸处补注释点明契约（取评审给的第二条路——闸语义就是「凡经本写入方即清」，depth 不对称由入口缺失兜住） |
| 2 | setup-reminders.mjs | 🔵 | `sessionOutlineOf` 只自守 tiny，naked 靠调用点门，压缩刷新点漏同判 | 已修：自守扩为 tiny ∥ naked ∥ tangping 三档 |
| 3 | prompt-files.mjs | 🔵 | naked 支跳过键段校验无理由注释，坏键段静默消失 | 已修：naked 支旁补注释点明设计后果 |
| 4 | tool-docs/bash.md | 🔵 | naked 描述只剩用途句，参数细节不在场 | 不改：用户裁定「什么也没有」的必然取舍，已在 §6 登记；缓解需新裁定 |

评审独立核对通过面：三条闸与 CONFIG §5.4 ∥ CONTEXT-COMPACTION 格位表逐字对齐；空串头块在 `appendBlock` ∥ `turnBlockOf` 消费端不进请求；`toOpenAISchema` 六调用点仅主链传会话 mode；回归锁不锁被删母版首行原文。

结论：通过（advisor VERDICT: pass；处置后复跑 12/12 绿）

VERDICT: pass

## §4 用户批准（主 agent）

### 用户裁定（2026-12-15）

1. 「不要A，我要干净，什么也没有」—— 否决「persona 补一句说明槽外注入仍在场」的方案；naked 主会话的槽外注入面全部关闭。
2. 「子代理在 naked 模式下是不会被调用的，没有入口！」—— 三条闸落在写入方单点内即可，depth>0 与子代理装配链不动。

### 范围补充（主 agent 判定，未另问）

- 工具描述同样收干净：naked 档描述只留常驻面用途句（锚行删去、展开面不内联）。依据：用户点名的泄漏内容（整套「专用工具」规则）就住在 bash 描述里，只关注入不关描述等于没解决。
- `tool-docs/bash.md` 常驻面首行的英文路由句删去：同一规则已在 `prompts/knowledge/tool-bash.md` 展开面第 4 行中文承载，删去后完整档语义零损失，且归还 TOOLS 设计档 §1.3「常驻面只写用途一句话」的既有规矩。
- `peer`（同目录实例避让行）与 `editor`（端壳编辑器上下文）两格**不在**本次点名之列，保持原状。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施记录（2026-12-15）

代码五处，闸全部落在写入方单点内（调用点零改）：

| 档 | 改动 |
|---|---|
| `thincoder-core/agent/setup-reminders.mjs` | `pushSessionHeadBlock` 现读 mode，naked 写空串并返回 false（空串 = 这一趟没有头块，装配面不贴）；`pushTimeReminder` naked 支写 `null` 清 `time` 格 |
| `thincoder-core/agent/helpers.mjs` | `ensureAutoReminder` naked 支写 `null` 清 `mode` 格（AUTO 审批行为不变，只关状态行）；新增 `resolveWorkMode` 导入（取自 `config-migrate.mjs`，零依赖成环） |
| `thincoder-core/agent/setup.mjs` | `toolMode` 去掉 naked→`"normal"` 折叠，原样传会话 mode |
| `thincoder-core/prompt-files.mjs` | `expandKnowledgeTopics` 新增 `naked` 选项：主文法锚行整行删去、主题正文不内联；重复标识仍抛；残锚行删净；跳过 tiny 那套残留扫描 |
| `thincoder-core/tools/shared.mjs` | `expandToolDescription` 把 `mode === "naked"` 交给展开器的 naked 支 |
| `thincoder-core/tool-docs/bash.md` | 常驻面首行删去英文路由句，只留用途句 |

文档四处（按 F5-2 次序先于代码落盘）：需求 `docs/core/requirements/CONFIG.md` F13 naked 行补写注入闭集与描述口径；设计 `docs/core/design/CONFIG.md` §5.4 增「naked 档的注入面闭集」一段；`docs/core/design/CONTEXT-COMPACTION.md` 格位表 `time` ∥ `mode` 两行各补 naked 处置 + 「会话头块」节增 naked 不写头块一段；`docs/core/design/TOOLS.md` §1 补 naked 描述支。

### 验证读数

批内单测（`test/integration/naked-face-cleanup.test.mjs`，跟批档走、收口前删）：`node --test` 5 tests / pass 5 / fail 0（duration 304ms）。断言四条闸 + 展开器 naked 支。

既有回归：`node --test test/integration/tool-description-tiers.test.mjs test/integration/work-mode-parity.test.mjs` → tests 7 / pass 7 / fail 0（16.3s）。前者直消费 bash 母版（完整档拼合 ∥ tiny 留锚 ∥ consult 完整档三条），证明删首行与新增 naked 支未伤既有三档。

装配实测（不经测试框架，直接调装配入口）：

```text
naked 系统提示词 = "You are ThinCoder, an AI coding agent — `bash` is your only tool, and everything else is up to you."
naked bash 描述 = "Execute a shell command and return stdout+stderr."
```

端侧面核查：`toOpenAISchema` 的六个调用点里只有主链（`agent/setup.mjs`）传会话 mode，其余五面（advisor ∥ server ∥ bench 两处 ∥ VSC 端零命中）一律填 `"normal"`，不受本批影响。

## §6 验证与收口（父代理）

### 收口核对（2026-12-15）

改动清单：代码 6 档 ∥ 文档 4 档 ∥ 批内单测 1 档（收口前删）。每一处都对着用户点名的泄漏项，无顺手改造。

为什么闸落在写入方单点：三条注入各有多个调用点（run 起点、回合头、压缩后刷新），在调用点各加一道 mode 判会漏且会漂；写入方本就是一个 mode 一个字段，在那里判一次覆盖全部路径，且与既有「一格一个写入方」的格位纪律同构。

留下的边界（如实记）：
- `peer` ∥ `editor` 两格未关 —— 不在用户点名范围，已在 §1 声明。
- naked 档没有会话头块 ⇒ 模型开场不再知道 OS ∥ 工作目录 ∥ 执行器身份 ∥ 网页搜索面 ∥ 项目相位。这是「什么也没有」的必然代价，用户已裁定接受。
- 本批未跑全量集成（只跑与本改动直接相关的两份回归）。

库外 = 已查：本批全部改动都在仓内自有实现面，无外部库 ∥ 框架 ∥ 云服务行为断言 ⇒ B 类：无外部面。
