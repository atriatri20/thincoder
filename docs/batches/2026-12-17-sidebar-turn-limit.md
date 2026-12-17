# 2026-12-17 · sidebar-turn-limit
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「回合上限至少要调到200，另外，回合上限到了的时候也要问一下用户是不是继续啊！」（承上一轮诊断：12 轮上限导致 sidelong 任务被截停）。
> 台账 = #299「sidebar-turn-limit」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 2768f112e5caa597b6b35802f067b0e163a4b647
- **用户裁定**：用户 2026-12-17「回合上限至少要调到200，另外，回合上限到了的时候也要问一下用户是不是继续啊！」（承上一轮诊断：12 轮上限导致长任务被截停）。
- **根因实读**：`sidebar-state.json` maxTurns=12；`AgentLoop` `_maxTurns=12` 默认、`Math.Min(40, …)` 上限、到限发 error「超过最大回合数：12」；会话 f469dc2a… 每两条「继续」之间恰好 12 个 assistant 轮次。
- **本批判据**：默认 200、范围 1–500（state 与设置面板）；到限发 `turn_limit` 询问卡，点继续 `Continue()` 接着跑（消息不动）。
- **库外 = 已查**：本批无新库外面。

- **用户纠偏（2026-12-17）**：回合上限 core 已有（`config.json` 的 `agent.maxTurns`，本机 100；CLI 未设时 `?? 200`）——不另造平行项。已改：`ConfigReader.ReadMaxTurns` 读 `agent.maxTurns`（未设 200，夹 1–500）；`StateStore` 删掉 `maxTurns`；设置面板该输入框改为只读显示；用户 config `agent.maxTurns` 100→200（按『至少 200』）；用户 state 的 `maxTurns` 键已删。
- **新规则**：`docs/core/standards/METHODOLOGY.md` F4-5「配置与状态复用优先」+ 设计档 §5「复用优先」条。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：侧栏做长任务（桌面自动化几十轮）时 12 轮就被截停，用户得手动打「继续」；上限放大到 200 并改为到限询问。

**本批条目（覆盖）**
- 需求档：加 S-33 回合上限与到限询问；S-29 / §3 / §4 C1 对齐「回合上限读 config `agent.maxTurns`」。
- 设计档 §3 界面（到限询问卡）、§4（设置、回合上限）、§5（读的键、state 字段、复用优先条）。
- 标准 `docs/core/standards/METHODOLOGY.md`：加 F4-5「配置与状态复用优先」。
- 代码：`ConfigReader.cs`（读 `agent.maxTurns`，未设 200，夹 1–500，越界/非数值 warning）；`StateStore.cs`（删 maxTurns）；`AgentLoop.cs`（`_maxTurns` 取自 settings、到限发 `turn_limit`、`Continue()` + `_turnLimitPending`）；`AgentLoop.Session.cs`（新，会话显示/用量/系统提示从 AgentLoop.cs 拆出）；`MainWindow.xaml.cs`（桥接 `continue_loop`）；`index.html`（设置面板只读显示、`turn_limit` 询问卡）；`SelfTest.cs`（agent.maxTurns 4 例断言）。
- 用户 config `agent.maxTurns` 100 → 200；用户 state 删 `maxTurns`。

**关键决策**
- 复用 `config.json` 的 `agent.maxTurns`（不另造；F4-5）；默认 200，范围 1–500，越界/非数值显式 warning。
- 到限不是错误：发 `turn_limit`（turns、usage、sessionId），界面弹「继续？」卡；继续走 `Continue()`（`_turnLimitPending` 门），消息一条不动、上限重新计。
- `AgentLoop.cs` 越 800 线 → 本批内拆出 `AgentLoop.Session.cs`（partial）。

**验收对照**
- build 0 error；selftest all passed（含 agent.maxTurns 4 例）；长任务达上限弹询问卡不再报「超过最大回合数」。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Agent/ConfigReader.cs | — |
| thincoder-sidebar/Agent/StateStore.cs | — |
| thincoder-sidebar/Agent/AgentLoop.cs | 曾 824 内容行越 800 线；本批内拆出 `AgentLoop.Session.cs`（partial，会话显示/用量/系统提示段），主档降到线以下 |
| thincoder-sidebar/Agent/AgentLoop.Session.cs | 新建（从 AgentLoop.cs 拆出的 partial 段） |
| thincoder-sidebar/MainWindow.xaml.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
| thincoder-sidebar/wwwroot/index.html | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | 批档 §2「受影响文件（机读清单）」中 `\| thincoder-sidebar/Agent/AgentLoop.cs \| — \|` 一格只有破折号；`AgentLoop.cs` 全文 read 至第 905 行（越 CODE-TIER 800 收口线，改前亦越 500 设计线） |
| 2 | 🟡 | New | index.html 的 `turn_limit` 分支 `tyes.onclick`（卡片无常驻门）；`AgentLoop.Continue()` 开头只有 `_busy` 与 `_session` 两个检查 |
| 3 | 🟡 | New | `StateStore.Load` 的 `maxTurns` 分支（存值原样夹紧 1–500）对 `SidebarState` 的 `public int MaxTurns = 200;`；本机 state 的 12→200 未核（glob `C:/Users/**/.thincoder/sidebar-state.json` 无命中，unverified） |
| 4 | 🔵 | New | `AgentLoop.RunLoopAsync` 结尾的 `turn_limit` 载荷只有 `turns` 与 `sessionId`；index.html 的 `turn_limit` 分支未更新 `usageEl` |

VERDICT: pass
🔴 0 · 🟡 3（均非必行） · 🔵 1

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | 批档 §2 机读清单 AgentLoop.cs 方案格「…下批抽出 SidebarSessionHost.cs ∥ SidebarSettingsHost.cs；本批只改回合上限相关行，不动结构」对 CODE-TIER §2.2「`> 800`：先拆分再完成收口。」（收口前须处理，不作为本批代码批准阻断项） |
| 2 | 🔵 | New | AgentLoop.SetSettings 的 `<summary>`「设置面板：温度（空=跟 config）、系统提示（空=默认）、最大回合、字号。」——SetSettings 已不写 maxTurns |
| 3 | 🔵 | New | SelfTest.Run 的 `TestConfigHappyPath();` 等配置用例无 `agent.maxTurns` 断言（selftest 是本批声明的验收面） |
| 4 | 🔵 | New | 批档 §2「本批条目（覆盖）」仍写「`StateStore.cs`（MaxTurns 默认 200、范围 500）」与「设置 input max=500」；纠偏只落 §1 |
| 5 | 🔵 | New | design §3「界面 v1」清单只写「设置面板（温度/系统提示/字号；回合上限只读显示）」，无到限询问卡；卡只在 §4 回合上限条 |
| 6 | 🔵 | New | ConfigReader.ReadMaxTurns「if (int.TryParse(agent["maxTurns"].ToString(), out v) && v > 0) return Math.Max(1, Math.Min(500, v));」后「return 200;」——越界/非数值静默，无 Warning；需求 §5「用户可见的功能缺口不得静默略过。」 |

VERDICT: pass
🔴 0 · 🟡 1（非必行，收口前处理） · 🔵 5

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | `ConfigReader.ReadMaxTurns` 的 `AddWarning(result, "agent.maxTurns=" + raw + " 超出侧栏范围（1–500），按 500 执行");` 对 core `thincoder-core/agent/setup.mjs` 的 `const maxTurns = overrideTurns ?? agent.config?.agent?.maxTurns ?? DEFAULT_MAX_TURNS`（无上界）；需求 S-33「通过条件：有效回合上限读自 `agent.maxTurns`（未配置时按 200）」未提夹取，设计 §4「未设则 200，夹在 1–500」有 |
| 2 | 🔵 | New | index.html 的 `tyes.onclick = function () { disable(tbtns); post('continue_loop', {}); setBusy(true); };` 对 `AgentLoop.Continue` 的 `if (!_turnLimitPending) return;`（静默回执缺失） |
| 3 | 🔵 | New | `AgentLoop.Continue` 的 `_turnLimitPending = false;` 先于 config / session 校验 |
| 4 | 🔵 | New | index.html 的 `tno.onclick = function () { disable(tbtns); };`——「不用了」不清 agent 侧 `_turnLimitPending` |
| 5 | 🔵 | New | `AgentLoop.cs` 的 `using System.Text;`（拆出 `AgentLoop.Session.cs` 后本档不再引用 StringBuilder / Encoding） |

VERDICT: pass
🔴 0 · 🟡 1（非必行） · 🔵 4

## §4 用户批准（主 agent）

用户 2026-12-17 指令：「回合上限至少要调到200，另外，回合上限到了的时候也要问一下用户是不是继续啊！」；随后纠偏：「回合上限不是原来thincoder就有吗？为什么不复用那个配置要新造一个？」；并追加：「你在文档里写一下，以后这类配置要尽可能的复用现有的，别老造新的。」——本批按此改。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**最终形态**：回合上限读 `config.json` 的 `agent.maxTurns`（未设 200，侧栏夹 1–500；越界/非数值给 warning）；到限不报错，发 `turn_limit`，界面弹「继续？/不用了」询问卡，点继续 `Continue()` 接着跑（消息不动、上限重新计）。
**代码**：`ConfigReader.cs`（`ReadMaxTurns(root, result)`）；`StateStore.cs`（删 `MaxTurns`）；`AgentLoop.cs`（`_maxTurns` 取自 settings、`turn_limit`+`_turnLimitPending`、`Continue()`/`DiscardTurnLimit()`、删未用 using）；`AgentLoop.Session.cs`（新 partial，会话显示/用量/系统提示，主档 824→696 内容行）；`MainWindow.xaml.cs`（`continue_loop`/`turn_limit_declined`）；`index.html`（设置面板只读显示、`turn_limit` 卡、submit 禁用旧卡）；`SelfTest.cs`（`TestMaxTurnsFromConfig` 4 例）。
**文档**：需求 S-33/S-29/§3/§4 C1；设计 §3/§4/§5（含复用优先、端差）；`docs/core/standards/METHODOLOGY.md` F4-5。
**用户文件**：`config.json` agent.maxTurns 100→200；`sidebar-state.json` 删 maxTurns。
**评审**：advisor 3 轮（每轮均 pass，余项全修）。

## §6 验证与收口（父代理）

**验证读数**：`dotnet build` 0 error；`--selftest` all passed（exit 0，含 `config.maxTurns.*` 4 例）；`doc_check` gate PASS。
**评审**：3 轮 pass（轮 1：3🟡1🔵、轮 2：1🟡4🔵、轮 3：1🟡4🔵，均修完）。
**未实测**：真机上跑满 200 轮触发询问卡（未跑）。
**收口**：台账 #299 结清。
