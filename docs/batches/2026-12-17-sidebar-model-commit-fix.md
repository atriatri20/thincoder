# 2026-12-17 · sidebar-model-commit-fix
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「你看一下，我会话不了，报“发送请求时出错”」→「你自己测试修改，直到解决」。
> 台账 = #294「sidebar-model-commit-fix」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **用户裁定**：2026-12-17 「你看一下，我会话不了，报‘发送请求时出错’」→「你自己测试修改，直到解决」。
批起 sha = 3214a50b14630fa65de831e16c3b0d45e214ed5b
- **定位实况**：`newbox`（10.0.10.59:30000）TCP 拒连（已停）；`defaultModel` 仍指 `newbox:qwen4-35b-a3b`；`pro5000x2`（10.0.21.13:8000）UP，`/models` 200 → `Qwen4-35B-A3B`，`/chat/completions` 200。
- **根因**：① 换渠道后模型项是列表默认项、但没发 `model_set`（`currentModel` 未落盘）→ 请求仍用 `defaultModel` 死端点；② `ex.Message` 只给「发送请求时出错」，内层真因（无法连接 / 目标计算机积极拒绝）被吞。
- **本批判据**：换渠道 → 界面显示的组合自动提交（state 出现 currentModel）；错误文本展开 inner exception 链；真机发消息得流式回答。
- **自动推进**：未授权 · 结束原因 = 该批收口 · 时间 = 2026-12-17
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：侧栏发消息报「发送请求时出错」——用户选不了模型、发不了话。修复：选模型提交链路 + 报错展开。

**本批条目（覆盖）**
- 设计档 `docs/sidebar/design/PROJECT.md` §4 模型选择一句补：界面显示的组合就是当前选择（换渠道默认项也提交）；错误条展开异常链。
- 代码：`wwwroot/index.html`（`commitModel`、models 成功清错、provider change 也 commit）；`Agent/OpenAiClient.cs`（`Describe` 异常链展开、`OperationCanceledException` 透传）。

**关键决策**
- 界面显示的组合就是当前选择：`fillModels` 后调 `commitModel`，不一致才发 `model_set`。
- 取消透传：`StreamAsync` 捕到 `OperationCanceledException` 重抛 → `AgentLoop` 走 `done{stopped}`，不再当错误。
- 模型清单失败不占缓存，成功时清错条。

**验收对照**
- `sidebar-state.json` 出现 `currentModel=pro5000x2:Qwen4-35B-A3B`（实测）。
- 真机发「你」→ 得到流式回答（截图）。
- 错误文本含内层原因（截图：`无法连接到远程服务器 · 由于目标计算机积极拒绝`）。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/wwwroot/index.html | — |
| thincoder-sidebar/Agent/OpenAiClient.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

**轮次 1 · 全范围首审**（`wwwroot/index.html`、`Agent/OpenAiClient.cs`，对照 `docs/sidebar/design/PROJECT.md` §4、`docs/sidebar/requirements/PROJECT.md` S-6 / S-10）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `wwwroot/index.html` `handleMessage` 的 `models` 分支：`clearError();` 会清掉任何来源的错误条 |
| 2 | 🟡 | New | `Agent/OpenAiClient.cs` `StreamAsync`：`var line = await reader.ReadLineAsync().ConfigureAwait(false);` 无取消；`HttpClient` `Timeout.InfiniteTimeSpan` |
| 3 | 🔵 | New | `Agent/OpenAiClient.cs` `StreamAsync` 非 2xx 分支在 `using (response)` 之前 `return result;` |
| 4 | 🔵 | New | `wwwroot/index.html` `done`：`if (p.stopped && current) current.textContent += '\n（已停止）';` |
| 5 | 🔵 | New | `wwwroot/index.html` `providerEl.onchange` + `models` 错误分支：`showError('模型清单拉取失败：' + p.error); return;` 后 provider 选中项仍是新渠道 |
| 6 | 🔵 | New | `Agent/OpenAiClient.cs` `StreamAsync`：`if (!sawDone && !ct.IsCancellationRequested)` 使取消+EOF 竞争时走正常返回 |

计数：🔴 0 · 🟡 2（均非必修，可选） · 🔵 4。
本批两处改动（`commitModel` 换渠道即提交、`Describe` 异常链展开 + `OperationCanceledException` 透传）与本批判据一致，无 🔴。
VERDICT: pass

### 轮次 2（评审子代理）

**轮次 2 · 上一轮 6 条逐条核验（新读 `wwwroot/index.html`、`Agent/OpenAiClient.cs`、`Agent/AgentLoop.cs`）**

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | `wwwroot/index.html` `handleMessage` `models`：`clearErrorIf('models');`；`showError(text, source)` 记 `errorSource`，`error`／`notice` 分支的 `showError(...)` 不带 source，跨源不再互清 |
| 2 | 🟡 | Fixed | `Agent/OpenAiClient.cs` `StreamAsync`：`using (ct.Register(() => { try { response.Dispose(); } catch { } }))` 打断阻塞读，`catch (Exception) when (ct.IsCancellationRequested) { throw new OperationCanceledException(ct); }` 收敛到 `AgentLoop` `RunAsync` 的 `catch (OperationCanceledException)` |
| 3 | 🔵 | Fixed | `Agent/OpenAiClient.cs` `StreamAsync`：`using (response)` 提前到 `SendAsync` 之后，非 2xx 的 `return result;` 落在 `using` 内 |
| 4 | 🔵 | Fixed | `wwwroot/index.html` `done`：`if (current) current.textContent += '\n（已停止）'; else add('assistant', '（已停止）');` |
| 5 | 🔵 | Fixed | `wwwroot/index.html` `models` 错误分支：以 `currentModelRef` 的渠道段回置 `currentProvider` / `providerEl.value` / `fillModels([], ...)` |
| 6 | 🔵 | Fixed | `Agent/OpenAiClient.cs` `StreamAsync`：`ct.ThrowIfCancellationRequested();` 置于 `if (!sawDone)` 之前 |
| 7 | 🔵 | New | `Agent/OpenAiClient.cs` `StreamAsync`：`ct.ThrowIfCancellationRequested();` 放在 `if (!sawDone)` 之前，`[DONE]` 已到、答完的回合只要此刻被取消就走 OCE 出口（`AgentLoop` `RunAsync` `_bridge.Send("done", new Dictionary<string, object> { { "stopped", true } });`），该回合 assistant 消息从未进 `_session.Messages` |
| 8 | 🔵 | New | `Agent/OpenAiClient.cs` `StreamAsync`：新加的 `ct.Register(... response.Dispose() ...)` 也会打断 `var errText = await response.Content.ReadAsStringAsync().ConfigureAwait(false);`（非 2xx 分支）与 `ReadAsStreamAsync`，这两处不在 `when (ct.IsCancellationRequested)` 过滤内，逃出的是非 OCE 异常，落 `AgentLoop` `catch (Exception ex)` 的 error 文本 |

计数：🔴 0 · 🟡 0（无必修） · 🔵 2 新。

上一轮 6 条全部核实已修；修复未引入新 🔴，残留两条窄窗 🔵。

VERDICT: pass

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | `wwwroot/index.html` `handleMessage` 的 `models` 分支：`clearErrorIf('models');` |
| 2 | 🟡 | Fixed | `Agent/OpenAiClient.cs` `StreamAsync`：`using (ct.Register(() => { try { response.Dispose(); } catch { } }))` |
| 3 | 🔵 | Fixed | `Agent/OpenAiClient.cs` `StreamAsync`：`using (response)` 包住非 2xx 的 `return result;` |
| 4 | 🔵 | Fixed | `wwwroot/index.html` `done`：`else add('assistant', '（已停止）');` |
| 5 | 🔵 | Fixed | `wwwroot/index.html` `models` 错误分支：`providerEl.value = currentProvider;` |
| 6 | 🔵 | Fixed | `Agent/OpenAiClient.cs` `StreamAsync`：`if (result.Cancelled) return result;` 在 `if (!sawDone)` 之前；原 `ct.ThrowIfCancellationRequested();` 已不在档，改由此早退达成同一目的 |
| 7 | 🔵 | Fixed | `Agent/OpenAiClient.cs` `StreamAsync`：`if (result.Cancelled) return result;`；`AgentLoop.cs` `if (result.Cancelled)` 分支把 `result.Content` 以 assistant 角色加入 `_session.Messages` 后 `SaveSession()` |
| 8 | 🔵 | Fixed | `Agent/OpenAiClient.cs` `StreamAsync`：`catch (Exception) when (ct.IsCancellationRequested)` 所属 try 自 `using (response)` 之前起，非 2xx 的 `ReadAsStringAsync` 与开流的 `ReadAsStreamAsync` 两处 await 均在其中 |

计数：🔴 0 · 🟡 0 · 🔵 0（残留）。
VERDICT: pass

## §4 用户批准（主 agent）

用户 2026-12-17：「你看一下，我会话不了，报“发送请求时出错”」→「你自己测试修改，直到解决」——授权修到能用。根因：换渠道后模型未提交（仍用 defaultModel 死端点）+ 错误只报外层。修完真机得流式回答。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**代码**：`wwwroot/index.html`（`commitModel` 换渠道/模型即提交；models 成功按来源清错；清单失败还原渠道选择；首 delta 前停止也提示）；`Agent/OpenAiClient.cs`（`Describe` 展开 `InnerException` 链；`OperationCanceledException` 透传；`using(response)` 包非 2xx；`ct.Register` 取消打断阻塞读；`StreamAsync` 以 `Cancelled` 返回部分内容）；`Agent/AgentLoop.cs`（`result.Cancelled` → 存部分回答 + `done{stopped}`）。
**设计档**：§4 模型选择补「界面显示的组合就是当前选择」；§4 错误补「异常链展开 / 停止不算错」。
**验证**：`dotnet build` 0 error；`--selftest` 全过；真机：切 `pro5000x2` → `sidebar-state.json` 出现 `currentModel=pro5000x2:Qwen4-35B-A3B`；发「你」→ 流式回答；死端点错误展开到「无法连接到远程服务器 · 目标计算机积极拒绝」。
**评审**：3 轮（轮1 🟡2🔵4 → 轮2 🔵2 → 轮3 pass）。

## §6 验证与收口（父代理）

**验证读数**：`dotnet build` 0 error；`--selftest` exit 0；`doc_check` PASS；advisor 3 轮 pass。
**真机**：切渠道 `pro5000x2` → 模型自动提交并落盘；发消息得 `Qwen4-35B-A3B` 流式回答；死端点报错展开三层。
**遗留**：视觉/看屏幕与六工具端到端测试留给 #295。
**收口**：台账 #294 结清。
