# 2026-12-17 · sidebar-toolcall-orphan
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「你看一下屏幕，sidebar出错了！」（屏幕：HTTP 400 insufficient tool messages following tool_calls）。
> 台账 = #318「sidebar-toolcall-orphan」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 4a6c4c993fd045a3b636c6b2d7e51cbe387d89ab
- **用户要求**：用户 2026-12-17「你看一下屏幕，sidebar出错了！」→ 屏幕显示 `HTTP 400 Bad Request … An assistant message with 'tool_calls' must be followed by tool messages responding to each 'tool_call_id'. (insufficient tool messages following tool_calls message)`。
- **现状（已读）**：会话 JSON `3f12bcac…json`（286 条）消息 [284] `role=assistant` `tool_calls=1`（`run_command`）→ [285] `role=user`「本地啥也没有！你上网搜！」（中间无 `tool` 消息）→ 之后每条请求 400。`AgentLoop.RunLoopAsync` 先把 `AssistantWithToolCalls(result)` 写进 `session.Messages`，再 `foreach` 逐条 `HandleToolCallAsync`；中途取消（停止 → `ct.ThrowIfCancellationRequested()`）直接抛出 → 剩余 tool 消息没写 → 孤立 tool_calls；`Retry()` 只截最后一个 user 之后，无法自愈。
- **本批判据**：① 每轮请求前 `AgentLoop.RepairToolCallMessages(session.Messages)`：对每个 assistant(tool_calls) 看其后连续 `tool` 消息是否覆盖全部 `tool_call_id`，缺的补一条「这条工具调用中断了…」并落盘；② `RunLoopAsync` 工具循环：取消时给当前与剩余 tool_calls 各补一条「已停止」tool 消息再抛；其他异常同样补一条再抛。
- **库外 = 已查**：B 类：无外部面（OpenAI tool_calls 形状出自报错原文与仓内实现）。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：修 sidebar 被 API 400 卡死（停止在工具调用中途后的会话每条请求都 400）。

**本批条目**
- `Agent/AgentLoop.cs`：`internal static bool RepairToolCallMessages(List<Dictionary<string, object>>)` 纯函数（向后看连续 tool 块，缺的 `tool_call_id` 补一条 tool 消息）；`RunLoopAsync` 每轮请求前调用并 `SaveSession`；工具循环 `catch (OperationCanceledException)` → 给当前与剩余 tool_calls 各补一条「已停止」tool 消息，`catch (Exception)` 补一条出错 tool 消息，均 `SaveSession` 后再抛。
- `SelfTest.cs`：`TestAgentLoopRepair`（`toolcall.repair.add` / `toolcall.repair.idempotent` / `toolcall.repair.array`）。
- 文档：设计 §4 加「孤立 tool_calls 修复（#318）」；需求 S-6 通过条件加「停止发生在工具调用中途也不会把会话卡死」。

**验收对照**：build 0 error；selftest all passed；doc_check PASS；反射：加载 `3f12bcac` 会话 → Repair 返回 true（286→287），插入的 tool 消息 `tool_call_id` 是 `call_00_MDgoGySh2elZ3o9cFw1t7858`，再调一次返回 false（幂等）。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Agent/AgentLoop.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | design §4「工具循环取消/异常时给当前与剩余未执行的调用各补一条「已停止」tool 消息再抛出」 vs `RunLoopAsync` 的 `catch (Exception ex)` 只 `AddStoppedToolMessage(session, tc, "（这个工具调用出错，没有结果：" + ex.Message + "）")`（剩余未执行的调用没有补） |
| 2 | 🔵 | New | `AddStoppedToolMessage` 的 `_bridge.Send("tool_result", new Dictionary<string, object> { { "name", tc.Name }, { "text", "已停止" } })`（出错分支 UI 也显示「已停止」） |
| 3 | 🔵 | New | `RepairToolCallMessages` 的 `answered` 扫描只认紧随 assistant 的连续 tool 块，不回写插入后的 `answered` |

VERDICT: changes-required
counts: 🔴 1 · 🟡 0 · 🔵 2

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | `RunLoopAsync` 的 `catch (Exception ex)` 现有 `for (int j = i; j < result.ToolCalls.Count; j++)`，逐条 `AddStoppedToolMessage(session, result.ToolCalls[j], text, j == i ? "出错：" + ex.Message : "未执行");` 后 `throw;`，与 design §4「孤立 tool_calls 修复（#318）」一致 |
| 2 | 🔵 | Fixed | `AddStoppedToolMessage(SessionRecord session, ToolCall tc, string text, string uiText)`；界面回执改为 `_bridge.Send("tool_result", new Dictionary<string, object> { { "name", tc.Name }, { "text", uiText } });` |
| 3 | 🔵 | Fixed | `RepairToolCallMessages` 的已答扫描改为 `for (int j = i + 1; j < messages.Count && RoleOf(messages[j]) != "assistant"; j++)`，插入后 `answered.Add(id);`；`SelfTest.TestAgentLoopRepair` 覆盖「tool→user 交错」与幂等 |

VERDICT: pass
counts: 🔴 0 · 🟡 0 · 🔵 0 open · 3 fixed · 0 new

## §4 用户批准（主 agent）

- 用户 2026-12-17「你看一下屏幕，sidebar出错了！」。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（主 agent）**
- `Agent/AgentLoop.cs`：`RepairToolCallMessages`（internal static；对每个 assistant(tool_calls) 扫到下一个 assistant 收集已答 `tool_call_id`，缺的补一条 tool 消息；id 去重；插入后 answered.Add）；`RunLoopAsync` 每轮请求前调用并 SaveSession；工具循环改 for + try/catch：`OperationCanceledException` → 给当前与剩余 tool_calls 各补「已停止」tool 消息；`Exception` → 当前「出错」+ 其余「未执行」；界面 `tool_result` 文本加参数。
- `SelfTest.cs`：`TestAgentLoopRepair`（`toolcall.repair.add` / `toolcall.repair.idempotent` / `toolcall.repair.array`）。
- 文档：设计 §4「孤立 tool_calls 修复（#318）」；需求 S-6 通过条件加「停止发生在工具调用中途也不会把会话卡死」。
- 评审 2 轮：轮 1 changes-required（🔴 异常分支未补齐剩余；🔵 界面回执文案固定「已停止」；🔵 Repair 已答判定只看连续块 + 不去重）→ 全修；轮 2 pass。

## §6 验证与收口（父代理）

**验证与收口**
- `dotnet build`：0 warning / 0 error；`--selftest` all passed；`doc_check(mode=gate)` PASS。
- 真机反射：加载 `3f12bcac…` 会话（286 条）→ `RepairToolCallMessages` 返回 True → 287 条，插在 [285] `role=tool tool_call_id=call_00_MDgoGySh2elZ3o9cFw1t7858` content「（这条工具调用中断了，没有结果——当时点了停止或出了错）」，原 user 消息顺延到 [286]；再调一次 False（幂等）。
- 根因确认：会话 3f12bcac [284] assistant(tool_calls 1 条 run_command) → [285] user（无 tool 消息）——停止在工具调用确认/执行中途，`ct.ThrowIfCancellationRequested()` 抛出后剩余 tool 消息没写。
- 未做：未在真机上重演「点停止」的界面路径（只按数据结构验证了 repair）；重启后由用户下一条消息/重试触发 repair 并落盘。
