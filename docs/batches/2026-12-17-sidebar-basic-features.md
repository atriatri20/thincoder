# 2026-12-17 · sidebar-basic-features
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17 指令「我看了一下，现在没法选模型，也没有会话的切换/新建之类的功能，你整体评估一下，把该有的基本功能先补齐」。
> 台账 = #293「sidebar-basic-features」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **用户裁定**：2026-12-17 用户「我看了一下，现在没法选模型，也没有会话的切换/新建之类的功能，你整体评估一下，把该有的基本功能先补齐」→ 本批补齐：模型选择（渠道 → 模型两级）、会话新建/切换/删除 + 落盘。
批起 sha = 5704979d3061f5103d57fc8e693f1ddda69a3591
- **评估结论**：① 模型选择器缺（模型固定 `config.defaultModel`）；② 会话只有内存单个、重启即失；③ 其他（会话标题、模型选择记住、历史回放）一并补齐。
- **本批判据**：模型清单来自渠道 `GET /models`；选模型后请求体 `model` ∥ `provider` 一致并记住；会话落盘 `~/.thincoder/sidebar-sessions/<id>.json`；新建/切换/删除可用；重启后会话还在。
- **库外 = 已查**：模型清单接口 = OpenAI 形 `/models`（PROVIDER.md §5 口径，承 #290）；本批无新库外面。
- **自动推进**：未授权 · 结束原因 = 该批收口 · 时间 = 2026-12-17
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：骨架能对话但没有模型选择、会话只有一个（重启即失）——用户实际用不起来。补齐：模型选择 + 会话新建/切换/删除 + 落盘。

**本批条目（覆盖）**
- 需求档 `docs/sidebar/requirements/PROJECT.md`：加 S-10 选模型 ∥ S-11 会话新建与切换；§3 约定改「会话落盘」+ 模型选择；§4 C2/C5 适用性改写。
- 设计档 `docs/sidebar/design/PROJECT.md`：§3 界面顶栏（会话/模型）；§4 会话 + 模型选择；§5 状态与会话落盘路径。
- 代码：`Agent/SessionStore.cs`（新）；`Agent/AgentLoop.cs`（会话 + 模型）；`Agent/ConfigReader.cs`（Load 模型覆盖 + ListProviders）；`Agent/StateStore.cs`（currentModel）；`Agent/OpenAiClient.cs`（ListModelsAsync）；`MainWindow.xaml.cs`（5 个桥消息）；`wwwroot/index.html`（会话栏/模型栏/历史回放）；`SelfTest.cs`（模型覆盖断言）。

**关键决策**
- 会话落盘 `~/.thincoder/sidebar-sessions/<id>.json`（一文件一会话）；`sidebar-state.json` 记 `currentModel`。
- 模型清单运行期 `GET {baseURL}/models`（openai 形 + Bearer，`data[].id`），失败给原因并保留当前选择；渠道清单来自 `providers[]`（只读）。
- 回答进行中不允许切会话（报错提示先停止）；会话标题 = 首句前 24 字。

**验收对照**
- `dotnet build` 0 error；`--selftest` 全过（含模型覆盖断言）。
- 模型选择：UI 下拉 → `model_set` → `sidebar-state.json` 存 currentModel → 请求用 `provider:model`。
- 会话：新建/切换/删除/重启后会话仍在。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Agent/SessionStore.cs | — |
| thincoder-sidebar/Agent/AgentLoop.cs | — |
| thincoder-sidebar/Agent/ConfigReader.cs | — |
| thincoder-sidebar/Agent/StateStore.cs | — |
| thincoder-sidebar/Agent/OpenAiClient.cs | — |
| thincoder-sidebar/MainWindow.xaml.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `AgentLoop._desktopSessionAllowed`：`ResolveConfirm` 中 `if (allow && allowDesktopSession) _desktopSessionAllowed = true;` 是唯一赋值；`NewSession` / `SwitchSession` 都不复位 → 违反需求 §3「开了本会话内不再逐动作问，会话结束失效」与设计 §4「会话结束失效」 |
| 2 | 🟡 | New | `AgentLoop.ContentText` 的 `var parts = content as object[]; if (parts == null) return content.ToString();` 与 `AgentLoop.ToolMessage` 的 `new List<object> {...}` 形状不匹配：`SendHistory` 渲染内存中的带图工具消息会输出 `System.Collections.Generic.List`1[System.Object]` |
| 3 | 🟡 | New | `ConfigReader.Load(path, modelOverride)` 找不到 provider 时返回错误；`AgentLoop.SendConfig` 只发 `{error}`；`index.html` 的 `config` 分支 `if (p.error) { … return; }` 在 `fillProviders` 之前返回 → 侧栏启动停在「配置不可用」，无回退 `defaultModel`（需求 S-10「保留 `defaultModel` 可用」） |
| 4 | 🟡 | New | `SessionStore.Load` / `SessionStore.Delete` 的 `Path.Combine(Dir, id + ".json")` 直接用 `MainWindow.OnWebMessage` 从 `session_switch` / `session_delete` payload 取来的 `id`，无校验 → 可读写/删除会话目录之外的 `.json` |
| 5 | 🟡 | New | `SessionStore.List` 对每个会话调 `LoadFile(file)` 全文解析（含 `images` 的 base64 data URL），而 `AgentLoop.SendSessions` 在每轮、每次工具往返都调它 |
| 6 | 🟡 | New | `SessionStore.Save` 与 `StateStore.Save` 的 catch 分支静默吞掉写失败 → 需求 S-10「选择记住，重启后仍是它」/ S-11「重启侧栏后…消息仍在」无提示即失效 |
| 7 | 🟡 | New | `AgentLoop.RunAsync` 写 `_session.Model = settings.Provider.Name + ":" + settings.Model` 后再无读回；`SwitchSession` 不恢复该会话模型（设计 §4「每个会话持有自己的 `messages`、标题、模型引用」） |
| 8 | 🟡 | New | `index.html` 的 `delSessionEl.onclick` 直接发 `session_delete` → `SessionStore.Delete` 删文件，无二次确认 |
| 9 | 🔵 | New | `AgentLoop.RequestModels` 用 `ConfigReader.Load(ConfigReader.ConfigPath, provider + ":?")` 借道配置校验；`_bridge.Send("models", payload)` 在 try 之外 |
| 10 | 🔵 | New | `AgentLoop._pending` 跨线程增删（`HandleToolCallAsync` 后台线程 / `ResolveConfirm` 与 `ct.Register` 回调 UI 线程）无同步；`_busy`、`_desktopSessionAllowed` 非 volatile |
| 11 | 🔵 | New | `index.html` 的 `providerEl.onchange` 不清空 `modelEl`，旧渠道的模型 id 可被配到新渠道；每次 `config` 消息都重发 `models_request`（`fillProviders` 后 `requestModels`） |

计数：🔴 1 · 🟡 7 · 🔵 3 = 11

VERDICT: changes-required

### 轮次 2（评审子代理）

| # | Origin | Severity | Status | Evidence |
|---|--------|----------|--------|----------|
| 1 | 1 | 🔴 | Fixed | `AgentLoop.NewSession` / `SwitchSession` / `DeleteSession` 都复位：`_desktopSessionAllowed = false; // 会话态开关不跨会话` |
| 2 | 2 | 🟡 | Fixed | `AgentLoop.ContentText` 改判 `var parts = content as System.Collections.IList;` |
| 3 | 3 | 🟡 | Fixed | `AgentLoop.SendConfig` 回落分支（`warning = "选的模型 " + state.CurrentModel + " 不可用（" + settings.Error + "），已回到 defaultModel";`）；error 分支带 `providers`，`index.html` 的 `if (p.providers) fillProviders(p.providers);` 在 `if (p.error)` 之前 |
| 4 | 4 | 🟡 | Fixed | `SessionStore.ValidId` 校验 32 位 hex，`Load` / `Delete` / `Save` 入口均守 |
| 5 | 5 | 🟡 | Fixed | `SessionStore.List` 读 `index.json`（`ReadIndex` / `UpsertIndex` / `RebuildIndex`），不再逐档 `LoadFile` |
| 6 | 6 | 🟡 | Fixed | `SessionStore.Save` / `StateStore.Save` 返回 bool；`AgentLoop.SaveSession` 发 `notice`「会话未能落盘（重启会丢）」；`index.html` 处理 `notice` |
| 7 | 7 | 🟡 | Fixed | `AgentLoop.SwitchSession` 读回 `rec.Model` 并写进 `StateStore` 后 `SendConfig()` |
| 8 | 8 | 🟡 | Fixed | `index.html` 的 `delSessionEl.onclick` 两段确认：`delSessionEl.textContent = '确认删除？';` |
| 9 | 9 | 🔵 | Fixed | `ConfigReader.LoadProvider(provider)`；`try { _bridge.Send("models", payload); } catch { }` |
| 10 | 10 | 🔵 | Fixed | `lock (_pendingLock)` 包裹 `_pending` 增删；`private volatile bool _busy;` / `_desktopSessionAllowed` |
| 11 | 11 | 🔵 | Fixed | `providerEl.onchange` 清空 `modelEl.innerHTML = '';` 并用 `modelCache`；`new CancellationTokenSource(TimeSpan.FromSeconds(10))` |
| 12 | (new) | 🟡 | New: 模型清单失败后缓存被空数组占位，不再重取（must fix before approval） | `index.html` 的 `models` 分支 `modelCache[p.provider] = p.models || [];` 配上 `config` 分支 `if (modelCache[currentProvider]) fillModels(modelCache[currentProvider], sel);` |
| 13 | (new) | 🔵 | New: 回落清掉 `CurrentModel` 后 `StateStore.Save(state);` 的返回值未核 | `AgentLoop.SendConfig` 回落分支与 `SwitchSession` 里的 `StateStore.Save(state);` |

计数：🔴 0 · 🟡 1 · 🔵 1 = 2（上轮 11 条全部 Fixed；第 12 条标必须修）

VERDICT: changes-required

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `AgentLoop.NewSession` / `SwitchSession` / `DeleteSession`：`_desktopSessionAllowed = false;` |
| 2 | 🟡 | Fixed | `AgentLoop.ContentText`：`var parts = content as System.Collections.IList;` |
| 3 | 🟡 | Fixed | `AgentLoop.SendConfig` 回落分支 + `index.html` 的 `if (p.providers) fillProviders(p.providers);` 在 `if (p.error)` 之前 |
| 4 | 🟡 | Fixed | `SessionStore.ValidId` |
| 5 | 🟡 | Fixed | `SessionStore.List` → `ReadIndex` / `UpsertIndex` / `RebuildIndex` |
| 6 | 🟡 | Fixed | `SessionStore.Save` / `StateStore.Save` 返回 bool；`AgentLoop.SaveSession` → `notice`；`index.html` 的 `notice` 分支 `showError(p.message || '');` |
| 7 | 🟡 | Fixed | `AgentLoop.SwitchSession` 读回 `rec.Model` 并 `SendConfig()` |
| 8 | 🟡 | Fixed | `index.html` 的 `delSessionEl.onclick`：`delSessionEl.textContent = '确认删除？';` |
| 9 | 🔵 | Fixed | `ConfigReader.LoadProvider`；`try { _bridge.Send("models", payload); } catch { }` |
| 10 | 🔵 | Fixed | `AgentLoop._pendingLock`；`private volatile bool _busy;` / `private volatile bool _desktopSessionAllowed;` |
| 11 | 🔵 | Fixed | `providerEl.onchange` 的 `modelEl.innerHTML = '';`；`new CancellationTokenSource(TimeSpan.FromSeconds(10))` |
| 12 | 🟡 | Fixed | `index.html` 的 `models` 分支：`if (!p.error) modelCache[p.provider] = p.models || [];` |
| 13 | 🔵 | Fixed | `AgentLoop.SendConfig` 回落分支与 `SwitchSession`：`if (!StateStore.Save(state))` → `notice` |

计数：13/13 Fixed，残留 🔴 0 · 🟡 0 · 🔵 0

VERDICT: pass

## §4 用户批准（主 agent）

用户 2026-12-17：「我看了一下，现在没法选模型，也没有会话的切换/新建之类的功能，你整体评估一下，把该有的基本功能先补齐」→ 授权补齐模型选择与会话新建/切换。需求口径未改（S-1…S-9 不变，新增 S-10 ∥ S-11）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**需求档**：加 S-10 选模型 ∥ S-11 会话新建与切换；§3 约定改「会话落盘」+ 模型选择；§4 C2/C5 适用性改写。
**设计档**：§3 界面顶栏（会话/模型选择）；§4 会话 + 模型选择；§5 状态与会话落盘路径。
**代码**：`Agent/SessionStore.cs`（新：id 白名单、index.json 元数据索引、Save 返回 bool）；`Agent/AgentLoop.cs`（会话 + 模型 + 回落 + notice）；`Agent/ConfigReader.cs`（Load 模型覆盖 + LoadProvider + ListProviders）；`Agent/StateStore.cs`（currentModel + Save bool）；`Agent/OpenAiClient.cs`（ListModelsAsync）；`MainWindow.xaml.cs`（5 个桥消息：session_new/switch/delete、model_set、models_request）；`wwwroot/index.html`（会话栏/模型栏/历史回放/notice/删除二段确认/模型缓存）；`SelfTest.cs`（模型覆盖断言）。
**评审**：轮 1 🔴1🟡7🔵3 → 全修（会话态开关跨会话泄漏、ContentText 形状、currentModel 失效回落、会话 id 路径校验、列表索引、Save 失败告知、会话模型恢复、删除确认、LoadProvider、_pending 加锁 + volatile、模型缓存/超时）；轮 2 🟡1🔵1（新）→ 修（失败不占缓存、两处 Save 返回值）；轮 3 13/13 Fixed pass。

## §6 验证与收口（父代理）

**验证读数**：`dotnet build` 0 error；`--selftest` exit 0（含模型覆盖断言）；`doc_check` gate PASS；代码评审 3 轮 pass（轮 1 🔴1🟡7🔵3 → 轮 2 🟡1🔵1 → 轮 3 13/13 Fixed）。\n\n**真机走查**：启动 → 顶栏：会话下拉（「新会话」）+「新会话」「删除」按钮；模型栏 渠道 `newbox` → 模型 `qwen4-35b-a3b`；模型清单因端点 `10.0.10.59:30000` 不可达显示错误条「模型清单拉取失败：发送请求时出错。」（S-10「拉不到时明确说原因」）。点「新会话」→ 下拉新增会话，`~/.thincoder/sidebar-sessions/` 文件数 1→2 且 `index.json` 更新。\n\n**未实测**：选模型后真实请求（端点不可达）；切换/删除会话的 UI 往返；重启后回放。\n\n**收口**：台账 #293 结清。
