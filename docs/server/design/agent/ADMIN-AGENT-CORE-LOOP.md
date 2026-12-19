# Server 管理面 Agent · 核回合环对接 · 设计

> 上位 = `ADMIN-AGENT.md`（管理面 agent 总面）；相邻 = `MEMBER-AGENT.md`（成员面 · 核环已用）、
> `docs/core/design/AGENT-LOOP.md`（核回合环契约）、`docs/core/design/CORE-UNIFICATION.md`（核复用边界）、
> `docs/server/design/PROJECT.md` §2（core 边界）。
> 对齐 = 管理面从「自持回合环」迁到「核回合环 + 管理面自有落库/出口/工具」。
> 勘察证据：已读 `chat.mjs`、`chat-store.mjs`、`chat-asks.mjs`、`deploy/sandbox/member-shell/core-run.mjs`、
> `thincoder-core/agent/assemble.mjs`、`thincoder-core/agent/dispatch-gates.mjs` 全文。

## 1. 问题与目标

管理面 chat（`chat.mjs`）**自持一套回合环**（`for (;;)`：模型调用 → 取 `toolCalls` → 无工具调用即收尾），
而成员面（盒内）与 CLI/桌面/VSC 三端**共用核回合环**（`thincoder-core/agent.mjs` `runAgent` →
`turn-loop.mjs`）。核环持续演进（规划步、goal mode、任务生命周期、子代理、写闸、收尾判据等），
管理面结构性收不到这些成果。

目标 = **管理面改用核回合环**，让管理面自动继承核环每一次完善；**核码零改**——只经核既有导出面装配，
不新增核专用入口。

参照实现 = `thincoder-server/deploy/sandbox/member-shell/core-run.mjs`。它证明「非 core 宿主装配核环、
核码零改」在架构上已成立一次（成员面）：壳零 agent 循环自实现，循环/会话/提示词/工具一律取核件。

## 2. 归属与边界

| 面 | 归属 | 说明 |
|---|---|---|
| 回合环（循环 ∥ 收尾判据 ∥ 规划步 ∥ goal ∥ 任务 ∥ 子代理 ∥ 写闸） | **核**（`runAgent`/`turn-loop.mjs`） | 本批目标：管理面改用此环 |
| 会话落库（`agent_chats` / `agent_chat_messages` 逐条落库） | **管理面自持**（`chat-store.mjs`） | 不绑核 `bindRecordStore`，不调 `saveSession` |
| 帧协议（NDJSON：`turn`/`delta`/`usage`/`call`/`result`/`ask`/`end`） | **管理面自持** | 经核 `runAgent` 的 `callbacks` 映射 |
| 模型出口（`/v1` loopback + 配额/限流/计量） | **管理面自持** | 经 `assembleAgent` 的 `deps.loadConfig` 覆写 `config.provider` |
| 工具面（管理九件 + 环境六族八件 + MCP 面） | **管理面自持** | 经 `runAgent` 的 `extraTools` 缝注入 |
| 审批（写类门挡 + `auto_approve` + 兜底三径） | **管理面自持** | 经核 `callbacks.onPermission*` 接管理面 `askHost`；工具级只读判类由工具自带勾子保形 |
| 预算/中止 | **管理面自持** | 核环 `maxTurns`/`signal` 提供机制，管理面给值并接 `AbortSignal` |

边界判据：**「是什么」住核（环的语义）、「存哪里 / 发哪里 / 怎么鉴权」住管理面**。
与 `MEMBER-AGENT.md` §4「使用 core assemble/run」同源，与管理面「宿主自持 DB/NDJSON」不冲突。

## 3. 结构

```text
chat.mjs（留）                 runChatTurn 编排：claim → 装配 → 落库边界 → 收尾
  ├── 装配核 agent             assembleAgent({ cwd, deps: { loadConfig: loopback 桥 } })
  ├── 回放历史                 chat-store.mjs replayEntriesOf（既有，不变）
  ├── 注入历史                 agent.history ← 回放消息（核内存态）
  ├── 调核环                   runAgent(agent, input, callbacks, { maxTurns, signal, extraTools })
  ├── callbacks → 帧 + 落库     核回调译成帧并落库（映射面，见 §4.2／§4.3）
  └── 收尾                     终态判定 + notice + 审计（既有语义，适配核环出口）
```

新增/改动面（**本批只在设计层**，实施另批）：

- `chat.mjs`：`runChatTurn` 内环由自持 `for (;;)` 改为调 `runAgent`；保留装配/落库/审计/审批/中止/终态五面。
- 新增**核装配适配档**（名待实施定，如 `chat-core.mjs`）：动态 import 核面束（沿 `run-shell`/`loadCore` 先例），
  提供 `assembleAdminAgent`（含 loopback provider 桥）与 `callbacksOf`（帧 + 落库映射）。
- `chat-store.mjs`：不变（落库面管理面自持，回放面复用）。
- `chat-asks.mjs`：审批宿主与核 `onPermission*` 回调对接（映射单点）。

## 4. 契约

### 4.1 核注入缝（全部为核既有导出面）

| 缝 | 核面 | 管理面用法 |
|---|---|---|
| 装配 | `assembleAgent({ cwd, deps })` | `deps.loadConfig` 包一层：核 `loadConfig(cwd)` 结果覆写 `config.provider` = 管理面 `/v1` loopback 描述子 |
| 回合 | `runAgent(agent, input, callbacks, { maxTurns, signal, extraTools })` | `maxTurns` = 预算上限；`signal` = 中止信号；`extraTools` = 管理面工具面 |
| 历史 | `agent.history`（内存数组） | 装配后由管理面填入回放消息；不绑 `bindRecordStore` |
| 会话 | `applySession` / `saveSession` | **不用**（会话真源在管理面 SQLite） |
| 校验 | `validateProvider(agent, config)` | 装配后调用；无效 ⇒ 按「模型错误」终态收场 |
| 档位面入口 | `agent.config.agent` | 核 `prepareRun` 自读该段（maxTurns ∥ mode ∥ injectDocs ∥ injectMemories…）；管理面无 `agent` 段 ⇒ 须在装配后自置该段（或经密置值）给出管理面档位 |

核 `assemble.mjs` `DEFAULT_DEPS` 逐项可注入，`deps` 缺省 = 核单源。管理面只覆写 `loadConfig` 一项。

**覆写机制（出口接法）**：核装配序取自 `config = D.loadConfig(cwd)`，`config.provider` 即 `agent.provider`——故只覆写 `deps.loadConfig` 一项即可把 provider 面锚到管理面出口。成员面 `core-run.mjs` 同法（`withBoxProvider(core.loadConfig(cwd), env)` 覆写 provider 面 = 盒 server 网关）已实测成立；管理面照此把 provider 面指向 `/v1` loopback（见 §4.4）。

**工具级审批判类（勾子缝）**：核 `dispatch-gates.mjs` 的 `readonlyActionOf(tool, toolName, args)` **优先**取工具自带的 `tool.isReadonlyAction?.(args)` 勾子、缺省回落核名面谓词。管理九件经 `extraTools` 注入后须自带该勾子，其只读/写类分类方在核环下保形（`ADMIN-AGENT.md` §2 写类门挡的判类单源 = 工具面 `readonlyOf`，同址同用）。

**注入件防撞**：核 `setup.mjs` 的 `toolByName` 后到者胜；管理面按成员面同法，防撞集 `taken` = 装配后工具基集 ∪ 注入件名集（成员面 `core-run.mjs` 先例），同名注入件不得顶掉基集件。

### 4.2 回调用契约（核 callbacks → 管理面帧）

| 核回调 | 管理面动作 |
|---|---|
| `onToken(text)` | `emitFrame({ type: "delta", text })` + 累积本轮文本（落库用） |
| `onAgentTurn(n)` | `emitFrame({ type: "turn", n })` |
| `onUsage(usage)` | `emitFrame(usageFrameOf(usage))` |
| `onToolCall(name, args, id)` | `emitFrame({ type: "call", id, name, args: argsTextOf(args) })` |
| `onToolResult(name, result, id)` | 掩蔽 + 截断 ⇒ `emitFrame({ type: "result", id, ok, summary })` + 落 `tool` 行 |
| `onPermissionRequest` / `onPermissionRequired` / `onBatchPermissionRequest` | 转管理面 `askHost`（`permission`/`batch` 卡） |
| `onQuestion` / `onSecretInput` | 管理面**无源**（`chat-asks.mjs` 档头逐字「`question`/`secret` 管理面无源」）——拒绝或按无问面处理（见 §6 待决） |
| `onTaskUpdate` / `onCompress*` / `onWait` | 管理面帧协议**尚无对应帧**——待决（见 §6） |

审批兜底径：`chat-asks.mjs` 的兜底三径（**回合收尾 ∥ 中止 ∥ 流断** ⇒ 未决卡全量拒值）与免问轨 `auto_approve`（回合起跑行值 ∥ `always` 当回合即时置真）须逐条接住——核环的 `onPermission*` 回调在断流/中止后仍可能被调，管理面按同一三径判拒（不让无人应答的卡吊死回合）。

### 4.3 落库契约

- 用户消息：`runChatTurn` 起跑落 `user` 行（既有）。
- 助手文本：核环每轮 `onToken` 累积 + `onAgentTurn` 边界 ⇒ 落 `assistant` 行。
- 工具结果：`onToolResult` ⇒ 落 `tool` 行（掩蔽 + 截断 ≤4000，既有口径）。
- 收尾 notice：终态 ⇒ 落 `notice` 行 + `chat_stop` 审计（既有）。
- **不调** `saveSession`：核 `agent.history` 是内存态，随回合结束丢弃；真源恒为管理面 SQLite。
- **读史注入面保持**：`chat-store.mjs` 的 `recordStoreOf` 是核 `read_history` 的 `_recordStore` 注入面（库行 ⇒ 核记录形）——核环下该注入仍须成立，管理面里的 `read_history` 才读得到本会话历史；此缝不变。

### 4.4 出口契约（不可绕过）

`deps.loadConfig` 返回的配置，其 `provider` 面**必须**指向管理面 `/v1` loopback
（`ADMIN-AGENT.md` §4「完整经过鉴权、配额、限流与用量」）。核环的模型调用经 `agent.provider` 走该面——
**若 provider 面未接住，鉴权/配额/限流/计量会绕过**。这是本设计的**安全主要判据**。

### 4.5 上下文注入面（记忆 ∥ 文档）

核 `prepareRun` 在 depth-0 自动注入两块：相关文档（`injectRelevantDocs`）与相关记忆（`memorySearch`）——由 `config.agent.injectDocs` / `injectMemories` 两开关门控（缺省真）。
**管理面是 admin 运维向，不依项目文档/记忆注入**，需在档位面（§4.1 档位面入口）把两开关置假；
否则核环会对每回合拉项目文档/记忆并注入，既与管理员诉求无关，又泄露管理面不应看到的项目内容。
中止/断流时注入不生（核环自管），管理面不需额外处理。

### 4.6 system 面归属

核环 `prepareRun` 自建 system prompt（`assemblePrompt` 四槽：人格→common→纪律），管理面现有 `CHAT_SYSTEM_BRIEF + compacted.history` 与之冲突。
接法：管理面 brief 经 `agent._spawnSystemBlock`（spawn 级固块，核在四槽之后拼接）载入；
否则管理面 brief 与核四槽并存、重复或矛盾。**核四槽一律不关**（关则失去核纪律；管理面是工具调用宿主，同样需核纪律）。

## 5. 判据

| # | 判据 |
|---|---|
| C1 | 管理面回合经核 `runAgent` 执行（import 面断言：`chat.mjs` 调 `runAgent`，无自持 `for(;;)` 工具环） |
| C2 | 核码零改（`thincoder-core` 文件零 diff） |
| C3 | 模型出口经 `/v1` loopback（配额/限流/计量不绕过） |
| C4 | 会话真源仍是 `agent_chats`/`agent_chat_messages`（不落核槽文件） |
| C5 | 帧协议不变（前端零改） |
| C6 | 审批（写类门挡 + `auto_approve` + 兜底）行为不降 |
| C7 | notice 终态五值（`restart`/`budget`/`model_error`/`empty_turn`/`aborted`，`chat.mjs` `CHAT_NOTICE_REASONS`）保持 |
| C8 | 管理面自动继承核环机制（规划步/任务/子代理在管理面可用） |
| C9 | 工具级只读判类经勾子保形（写类门挡不因换环而放宽或收紧） |
| C10 | 管理面无项目文档/记忆注入（`injectDocs`/`injectMemories` 置假生效） |
| C11 | system 面 = 核四槽 + 管理面 brief 固块，无重复无矛盾 |

## 6. 待决（本设计未定，需裁定或另批）

1. **`onQuestion`/`onSecretInput`**：管理面无源。核环会调它们（如子代理提问）。处置：拒绝 / 无问面 / 收窄。
2. **`onTaskUpdate`/`onCompress*`/`onWait`**：管理面帧协议无对应帧。处置：忽略 / 加帧（前端零改冲突）。
3. **多会话并发**：管理面同进程多 admin 多会话，核 `agent` 有状态（约三十字段）。在途门（`ADMIN-AGENT.md` §1「同会话在途拒第二回合」）已解决一半；核环的 agent 生命周期管理需实测。
4. **首回合与身份**：不调 `applySession` 后，核 agent 的槽号/身份/工作档位从哪来——管理面须在装配后自行落到 `agent` 对应字段（`_slot` ∥ `agent.config.agent` 段见 §4.1）并接压缩线；细节待实施批定。
5. **工具面接入**：管理九件经 `extraTools` 注入 + 自带只读勾子（见 §4.1）——勾子与核写闸的协作须在实施批逐件核。

## 7. 验证

- 单元：核装配适配档（假核面束）——装配序、回叫映射、落库调用、终态。
- 集成：真实回合（真模型出口或假出口）——帧序、落库、审批、中止、五终态。
- 回归：`ADMIN-AGENT.md` §5 既有验收面逐项对位——帧序/重放、判权、工具负例、审批拒绝、环境瞬态、timer/异步、网关出账、模型测试；并加三项：C3 出口不绕、C4 会话真源、C9 判类保形。
- 安全：出口不可绕过（C3）——配额/限流/计量在核环下逐字生效。
