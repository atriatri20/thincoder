# 2026-12-14 · 菜单系统四项 UX 改进
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-14 · 来源 = 2026-12-14 用户立项：菜单系统评估结论四条改进，用户裁定「立项吧，四条都做」。
> 台账 = #250「菜单系统四项 UX 改进」（TUI · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-14
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = ab212610b14a17dbafeafb2dc635f974248d9f91
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

来源 = 2026-12-14 菜单系统可用性评估（用户裁定「立项吧，四条都做」）。四条全部落 CLI 端（`thincoder-cli/src/tui/`）。

普查行：库外 = B 类：无外部面（纯本地 TUI 界面改动，零外部系统断言）。已读需求档 `docs/cli/requirements/TUI.md`（F10 键盘契约）、`docs/core/requirements/CONFIG.md`（F11/F14-F16 键面）；设计档 `docs/cli/design/TUI-COMMANDS.md`、`docs/core/design/CONFIG.md`；标准层三份（CODE-TIER / METHODOLOGY / TERMINOLOGY）。

### ① /config 主菜单按域分组 header

`cmd-config.mjs` `mainEntries` 现为 27 项扁平列表。picker 的 `type:"header"` 行已是既有渲染语义（`pickers.mjs` `rebuildLines` header 分支：bold+tool 色、不可选中、不参与过滤计数），零机制改动，纯条目重排 + 插 header。分 7 组：循环与预算（8）∥ 模式与默认模型（2）∥ 规划步（4）∥ 注入（4，verifyGuard 归此组）∥ 会诊（3）∥ traces 与诊断（3）∥ 网络与其他（3）——合计 27 项不变。`mainIdx` 恢复逻辑按 `filter(e=>e.type==="item")` 计数，header 插入不影响。

### ② 向导文本步 Esc 显式提示

裁定 = 评估建议的提示形（任务清单锁定「显式提示」形态，不做逐步回退——那是更大的机制改动，另行立项）。`wizard.mjs` `renderWizard` Custom 文本步分支的提示行 `(type in input box below)` 改为 `(type in input box below · Esc cancels entire wizard)`。语言取英文：同面相邻行（向导问句、`(type in input box below)`、`Skipped initial setup…`）全英，整面同调（评审轮 1 🔵#2 定夺）。Esc 行为零变（`cancelWizard` 整取消是设计语义）。团队步不动——它已有「← 换一种方式」回退行，且 `teamAskLines` 是 wizard ∥ cmd-team 两面共用件。

### ③ 生效时机词表统一（含一处事实修正）

评估发现 + 逐键核实：现有 `(restart to apply)` 一刀切与真实消费点不符。实测读数：

- `agent.maxTurns` / `agent.compactThreshold`：`setup.mjs` `prepareRun` 每 run 现读 → 下条消息生效
- `agent.subagentTurns`：`subagent-async.mjs` 每次 spawn 读 → 下个 spawn 生效
- `agent.consultTurns` / `agent.consultTimeoutMs`：`consult.mjs` 每次会诊现读 → 下次会诊生效
- `agent.goalTurns`：`turn-loop.mjs` 环内每轮读 → 下轮生效
- `agent.keepToolTurns`：`turn-tool-process.mjs` 每次投影读 → 下条消息生效
- `traces.retentionHours`：两条清理路径都现读——每写 prune（`trace-store.mjs` recordChatTrace 内 `loadConfig()?.traces?.retentionHours` 现读传参，10 分钟窗节流）∥ 启动清理（`bin/thincoder.mjs` scheduleTraceCleanup）→ 下次清理起生效。评审轮 1 🔵#1 修正：旧判定「重启生效——唯一真需重启」只看了启动面，写路径现读的事实下它也不需重启——**没有任何数值键真需重启**。

落法：`config-helpers.mjs` 新增 `applyTiming(key)` 单源词表（纯函数、零 I/O）；`cmd-config.mjs` 数值两分支的 `(restart to apply)` 换成 `applyTiming(label)`。同轮补齐其余无时机注的保存分支：`agent.verifyGuard`（`completion.mjs` 每次收尾判定读 → 即热）、`agent.goalJudgeModel`（`goal-judge.mjs` 每次裁判读 → 即热）、`traces.enabled`（`chat-call.mjs` 每次调用读 → 即热）、`contextCaps`（每预算现算 → 下条消息生效）、会诊池增删改（`setup.mjs` 每 run 装配读 → 下条消息生效）。已有正确时机注的分支零改。

### ④ picker 标题栏 Esc 提示（评估修正后范围）

评估称「通用 picker 无过滤回显」——**核实为误**：`render-frame.mjs` `renderPicker` 标题行已带 `│ type to filter` ∥ 过滤串回显 ∥ `n/m` 位置指示。真正缺的是 Esc 退出提示。落法：无过滤时提示串改为 `│ type to filter · Esc cancel`（有过滤时回显串不动；同 ② 取英文与该行既有 `type to filter` 同调）。宽度由既有 `sliceByWidth` 截断兜底。

### 验证

- `lint` 逐档（node --check）：config-helpers / cmd-config / cmd-config-menus / wizard / render-frame
- 单元测试（跟批档走，收口前删）：断 `applyTiming` 词表逐键读数（键 → 时机串），`node --test` 跑
- 设计档同轮：`docs/cli/design/TUI-COMMANDS.md` §2 补四句契约

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-cli/src/tui/cmd-config.mjs | 不拆——设计时线 500 已越（改前 543 行），本批改动 = 条目重排 + header 插入 + 后缀替换，零机制增量；该档已历 C2 拆分，主菜单 entries 是数据不是逻辑，再拆只切数据不切概念 |
| thincoder-cli/src/tui/config-helpers.mjs | 不拆（121 行 + 词表约 15 行，档内既有纯函数助手同族） |
| thincoder-cli/src/tui/cmd-config-menus.mjs | 不拆（245 行，仅保存回执补时机注） |
| thincoder-cli/src/tui/wizard.mjs | 不拆（409 行，一行文案） |
| thincoder-cli/src/tui/render-frame.mjs | 不拆（331 行，一行提示串） |
| docs/cli/design/TUI-COMMANDS.md | 不拆（设计档无行数义务） |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

全范围评审（五份代码档 + TUI-COMMANDS.md）完成：① 分组 header 27 项（8+2+4+4+3+3+3）逐组核过、header 行零机制改动 ✓；② Esc 取消提示文案在场、`cancelWizard` 语义零变 ✓；③ `applyTiming` 词表 9 键逐消费点回核（`setup.mjs` / `subagent-async.mjs` / `turn-loop.mjs` / `consult.mjs` / `completion.mjs`）全部对上，`cmd-config.mjs` 两数值分支均接线 ✓；④ `renderPicker` 无过滤态提示串已补 `· Esc cancel` ✓；设计档 §2 四句契约同轮在场 ✓。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔵 | New | `config-helpers.mjs` `applyTiming` 头注「启动期清理（trace-cleanup.mjs）⇒ 重启生效——数值键里唯一真需重启的一个」——但 `trace-store.mjs` 写路径每写现读并 prune：`retentionHours = loadConfig()?.traces?.retentionHours ?? 24` 后接 `maybePruneTraces`，注释自述「调用点 = 每写 prune（经 `maybePruneTraces`）+ 启动清理（壳侧）」；时机串「重启生效——启动时按新值清理」对启动面成立，「唯一真需重启」与写路径现读的事实不符（建议修头注，时机串可留或补每写 prune 一句） |
| 2 | 🔵 | New | `wizard.mjs` 新提示行 `(type in input box below · Esc cancels entire wizard)` 为纯英文，§2 任务书裁定原文是中文形「Esc 取消整个向导」；与相邻 `Skipped initial setup. Use /model to add providers…` 等英文行同调，可接受——仅记录语言不一致供主代理定夺 |
| 3 | 🔵 | New | `cmd-config.mjs` 数值分支保存回执 `pushLine(\`${label} = ${value}…\`)` 在 `goalTurns` 路径上打印 `goalTurns` 而 label 是 `agent.goalTurns`（键名前缀丢失）——既有形态非本批引入，本批仅追加时机行；可顺手修 |

VERDICT: pass

计数：🔴 0 · 🟡 0 · 🔵 3

### 轮次 2（主 agent）

### 评审响应（轮次 1 · 3 条 🔵 逐条处置）

- **#1（retentionHours 头注过强）——已修。** 评审证据独立核实：`trace-store.mjs` recordChatTrace 写盘成功后 `loadConfig()?.traces?.retentionHours` 现读传参接 `maybePruneTraces`（10 分钟窗节流 + 在飞合并），启动清理只是第二条路径。修三处：`applyTiming` 时机串改「（下次清理起生效——启动 ∥ 轨迹写入每写 prune，约 10 分钟节流）」、头注改两条清理路径、`cmd-config.mjs` 接线处注释改「没有任何数值键真需重启」；单测断言同步。修后重跑 5/5 pass。
- **#2（向导提示中英取舍）——裁定：维持英文。** 同面相邻行全英（问句 ∥ `(type in input box below)` ∥ Skipped hint），整面同调优于单行译中；④ 的 `· Esc cancel` 同理。§2 记述已回写为英文形定稿。
- **#3（goalTurns 回执前缀丢失）——驳回：误报。** 评审称回执打印 `goalTurns` 丢 `agent.` 前缀；grep 全档核过——数值分支唯一回执点打印的就是 `${label}`，而 `label = choice.action = "agent.goalTurns"`（带前缀）。评审看到的是 `raw.agent[isGoalTurns ? "goalTurns" : …]` 写盘键名（写盘侧不带前缀是正确的——raw.agent 节内键名）。无改动。

VERDICT: pass

计数：修 1（#1）∥ 裁定维持 1（#2）∥ 驳回误报 1（#3）——轮次 1 的 3 条 🔵 全部处置完毕。

## §4 用户批准（主 agent）

- 单元测试 `docs/batches/menu-ux-polish.test.mjs`（node --test）：**5/5 pass**（2026-12-14 实跑）——每 run 现读族 ∥ spawn/轮/会诊时机 ∥ 唯一重启键 ∥ 未知键 null ∥ 词表无一刀切 restart。
- lint（node --check）五档全 Syntax OK：cmd-config.mjs ∥ config-helpers.mjs ∥ cmd-config-menus.mjs ∥ render-frame.mjs ∥ wizard.mjs。
- doc_check gate（范围 = TUI-COMMANDS.md）：`DOC-CHECK GATE: PASS`。
- `repo_graph symbol applyTiming`：定义 1 档（config-helpers.mjs），消费 2 档（cmd-config.mjs ∥ 测试），文档引用 1 处（TUI-COMMANDS.md §2）——影响面恰为预期，零意外消费方。
- 探索期两条 `unverified` 已核：① picker 可视行数 = `layout.mjs` `pickerH = min(lines+1, max(6, rows-12))`——24 行终端上窗高 12 行（非推测的 8）；② 评估第 5 条「无过滤回显」证伪——`render-frame.mjs` renderPicker 既有 `type to filter` ∥ 过滤串回显 ∥ n/m 位置指示，④ 收窄为补 Esc 提示。
- 未跑集成（not integration-test verified — the parent-side closeout run is the only integration-test run）；未做运行时交互试用（TUI 面纯静态核实 + 词表行为单测）。

- 评审修复轮（#1 处置后）：单测同步修后重跑 **5/5 pass**（含新断言 /下次清理起生效/）；config-helpers.mjs ∥ cmd-config.mjs 编辑回执均 Syntax OK。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



四条全部落地（2026-12-14，主 agent 实施——普通模式）：

1. **① 分组 header**：`cmd-config.mjs` `mainEntries` 27 项按域重排为 7 组（循环与预算 8 ∥ 模式与默认模型 2 ∥ 规划步 4 ∥ 注入 4（verifyGuard 归此）∥ 会诊 3 ∥ traces 与诊断 3 ∥ 网络与其他 3；分项 8+2+4+4+3+3+3 = 27）；header 行零机制改动（picker 既有渲染语义）。item 相对序保持原列表序，`mainIdx` 计数口径（filter type==="item"）不变。
2. **② 向导 Esc 提示**：`wizard.mjs` Custom 文本步提示行改 `(type in input box below · Esc cancels entire wizard)`；Esc 行为零变。
3. **③ 时机词表**：`config-helpers.mjs` 新增 `applyTiming(key)`（9 键 + null 兜底，头注逐键记读数出处）；`cmd-config.mjs` 两处 `(restart to apply)` 一刀切删除并接线词表；同轮补齐 5 个无时机注分支（goalJudgeModel ∥ verifyGuard ∥ traces.enabled 即热，contextCaps 下条消息，会诊池三处下条消息——`cmd-config-menus.mjs`）。**事实修正**：旧文案对数值键全是错的——逐消费点核过只有 `traces.retentionHours` 真需重启。
4. **④ Esc 提示**：`render-frame.mjs` picker 标题栏无过滤态补 `· Esc cancel`；有过滤态回显串不动。评估原文「无过滤回显」核实为误，范围收窄。

设计档同轮：`TUI-COMMANDS.md` §2 补两段（picker 标题栏契约 ∥ 分组 header ∥ applyTiming 词表契约）。
测试文件 = `docs/batches/menu-ux-polish.test.mjs`（跟批档走，收口时删）。

## §6 验证与收口（父代理）

收口核实（2026-12-14）：

- 四条改进全部落地并经独立评审收敛：① /config 主菜单 27 项 7 组分组 header ∥ ② 向导文本步 Esc 显式提示（英文整面同调）∥ ③ `applyTiming` 生效时机词表单源（含 retentionHours 事实修正——无一键真需重启）∥ ④ picker 标题栏 Esc 提示（评估「无过滤回显」证伪后收窄范围）。
- 评审轮 1 VERDICT pass、3 条 🔵 全部处置（修 1 ∥ 裁定维持 1 ∥ 驳回误报 1，处置记录见 §3 轮次 2）；修复后单测重跑 5/5 pass。
- 设计档 `docs/cli/design/TUI-COMMANDS.md` §2 同轮更新，doc_check gate PASS。
- 单元测试档 `docs/batches/menu-ux-polish.test.mjs` 已删（跟批档走，收口离场）。
- 改动面五档（cmd-config ∥ config-helpers ∥ cmd-config-menus ∥ render-frame ∥ wizard）lint 全绿；`applyTiming` 影响面经 repo_graph symbol 核为恰三处、零意外消费方。
- 台账行 #250 随本次 close 结算。
