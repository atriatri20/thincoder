# 供应商与模型（PROVIDER）· 设计

> 需求 = `docs/core/requirements/PROVIDER.md`。
> 相邻设计档：`CONTEXT-COMPACTION.md` 的请求预算与 `TIMEOUT-DIGEST.md` 的分窗。对齐 = 单点装配、同源规格。
> 勘察证据：已读 chat、retry、模型清单、窗口链、请求头、wait 与凭证守卫。相关 = 当前统一 core 面。

## 1. 模块

provider/core.mjs 编排；sse.mjs 读 OpenAI 流；anthropic/google/responses 是原生 transport；errors/retry/rate/normalize 负责共享规则；model-specs/model-context 负责规格；list-models 拉取候选。

统一返回 content、reasoning、toolCalls、usage、finishReason 与当前警告/中断/partial 字段。

四条 transport 共用的是共享规则层（错误分类、重试、限流、代理、UA、中断、超时）与推理回声 `appendReasoning`。**流帧读取、usage 归一、tool_calls 拼装、结束条件四条各自一份实现**（§4.1 ∥ §4.2）——统一的只有出口形状，不是实现。

## 2. chat 流程

1. providerSpec 取预算与能力。
2. 净化本地字段、图像与工具配对。
3. 校验密钥并分派 format。
4. 组请求体、rateGate、requestWithRetry。
5. 读流并修正 usage。
6. 处理中断/partial、过载与当前续写。
7. 返回统一结果。

压缩、越窗与图像自愈按各自显式路径，不进入普通 400 重试。

思考的 off 形按规格装配：Google 传输面上，`thinkAlwaysOn === true` 的族一个 `thinkingConfig` 都不发（关闭为 no-op），其余族发 `thinkingBudget: 0`。两条路径（传输层与标题链）共引 `think-off.mjs` 的 `googleThinkingOff`，它**只回答 wire 形态**；「能不能对用户宣称 OFF」归 `thinkOffPath`（单源 `MODEL-SPECS.md` §4，CLI `/think` 与 VSC 徽标均读它）。`thinkingLevel:"none"` 不是合法枚举，发它会把整次请求打成 400。发 `thinkingBudget: 0` 这一支**当前无真实上游读数**：唯一取到受理读数的 `gemini-3.8-flash` 属强制思考族（走零发支、永不收到这个字段），四条 pro/flash 行在本期 key 下均 404——它们的 off 宣称与这一支的受理同属未验证，待可达时重测。

### 2.1 四条 transport 的请求形制

分派口是单纯的 `provider.format` 三选一加兜底（`anthropic` ∥ `google` ∥ `responses`，其余落 OpenAI 形）。**三条原生 transport 在分派处提前 return**，所以下面「只在 OpenAI 形上」那一组能力在它们身上不存在。分派之前的三步净化（`stripImagesForTextModel` ∥ `capHistoryImages` ∥ `stripLocalMessageFields`）四条共享。

| 面 | OpenAI 形 | Anthropic | Google | Responses |
|---|---|---|---|---|
| 端点 | `{baseURL}{chatPath ?? "/chat/completions"}` | `{baseURL}/messages` | `{baseURL}/models/{model}:streamGenerateContent?alt=sse&key=…` | `{baseURL}/responses` |
| 认证 | `Authorization: Bearer` | `x-api-key` 加 `anthropic-version` | **apiKey 随 URL query，无认证头** | `Authorization: Bearer` |
| 系统提示 | 留在 messages 的 `role:"system"` | 提升为顶层 `system` 字符串 | 提升为顶层 `systemInstruction.parts[].text` | 提升为顶层 `instructions` |
| 消息角色名 | `user` ∥ `assistant` ∥ `tool` | `user` ∥ `assistant` | `user` ∥ **`model`** | input items |
| 工具结果 | `role:"tool"` 消息 | `tool_result` 块 | `functionResponse` part | `function_call_output` item |
| 图像 | `image_url` 原样发出 | data URL ⇒ base64 source；**其余 ⇒ url source** | `inlineData`；**非 data URL 静默丢弃** | `input_image` |
| 思考控制 | `thinking` ∥ `reasoning_effort` ∥ `enable_thinking` 三支 | `thinking:{type:"adaptive"}`（档位开时发，同时删 temperature） | 仅 `thinking.type === "disabled"` 时发 `thinkingConfig` | `reasoning: { effort }` |
| 续写 | `partialMode` ∥ `prefixMode` | 无 | 无 | 无（另有状态化链，见 §2.2） |

**Anthropic 的两个请求面**（2026-12-07 · GH#36 ∥ GH#37）：思考只认 `{type:"adaptive"}`——上游实测 `between_tools` 与 `enabled+budget_tokens` 都回 200 但不思考（`thinking_tokens = 0`），且 adaptive 与非默认 `temperature` 互斥（同请求 400「does not support non-default temperature」），故发它时删 temperature；判据单源 = `provider/anthropic.mjs` 的 `resolveAnthropicThinking`（显式关 ∥ 无档位 ⇒ 不发，缺省即不思考）。prompt caching 断点最多 4 个，落 tools 末项 ∥ 末两条消息末块（`applyCacheBreakpoints`）——**不动 system 的字符串形态**：断点语义是「到此为止的前缀」，tools 那一个已把 system 与 tools 一并覆盖。不发断点时长会话按全价重发历史——同一 3527 token 前缀连发两次的实测是「不发则两次 `input` 均 3527、`cache_read` 恒 0；发了第 2 次 `input` 16、`cache_read` 3511」。

**只在 OpenAI 形上存在的机制**（其余三条在分派处提前 return，都到不了）：

- 渠道可改路径：四条 transport 的分派内只有 OpenAI 形读 `provider.chatPath`。另有一处读在标题链（`generate-title.mjs`），它按同一个兜底值组 URL，所以改 `chatPath` 也会影响标题通路。
- 续写循环：`partialMode` ∥ `prefixMode`、`MAX_CONTINUATIONS`、`buildContinuationMessages`、`PREFIX_CONTINUATION_KEEP`。
- 流产出后的过载重试：`insufficient_system_resource` 一次 3 秒重试。
- `stream_options.include_usage`（`spec.noUsageStream` 为假时才发）。
- 思考三支的装配与 off 补发（`reasoning_effort: "none"`）。
- `escapeMessages` 的非标二次转义中和。
- `core.mjs` 自带的第二份 `requestWithRetry`（见 §3）。

**Google 的认证面值得单点**：apiKey 不是认证头，是 URL query 的 `key=`。

### 2.2 Responses 的状态化链

Responses 是唯一「发什么」与「怎么发」分离的 transport：本地消息历史仍是唯一事实源，transport 只决定以全量还是以链式增量发出（双轨）。

三张 host 名单决定链能不能开：

- **白名单**（`isStatefulHost`）：openai ∥ 百炼 ∥ bigmodel —— 允许开链。
- **store 必开**（`isStoreRequiredHost`）：百炼 ∥ bigmodel —— 除开链外强制 `store: true`，并发一次「云端留存 7 天」知情告警。
- **灰名单**（`isNonStatefulHost`）：deepseek —— 显式全量发送，附一次告警（官方明确 `previous_response_id` 不支持且参数静默忽略）。

链的 key 是 `chainKey(messages)`：system 部分加最后一条 user 消息 —— turn 内不变、跨 turn 变、压缩后变。开链时 `body.input` 只带新的 `function_call_output` 加 `previous_response_id`；链失效（404 ∥ 400）由发送面捕获后**清链全量重发一次**。

请求体与 OpenAI 形不同形的四处：system 提升为 `instructions` 而不进 `input`；tools 是扁平形（不是嵌套 `function`）；输出预算是 `max_output_tokens`；思考是 `reasoning: { effort }` 对象。

内置 `web_search` 工具按 `builtinToolsFor` 的 host 白名单（openai.com ∥ 百炼 ∥ deepseek.com）开启，**由服务端执行**：它绕过本仓的工具权限门与审计（产品决策，用户拍板）。

## 3. 重试与超时

`provider/retry.mjs` 的 `requestWithRetry` 与 OpenAI 主链共用状态集、次数、退避和 Retry-After 语义。流已经产出后的续写与过载处理不属于这里的 HTTP 建连重试。

**重试在两处各有一份实现**：`provider/retry.mjs` 的 `requestWithRetry` 供三条原生 transport 调，`core.mjs` 自带一份供 OpenAI 形调；两者状态集与退避同源，后者另带 413 的 `/compact` 提示、401 的 Kimi 双平台诊断与掩码回显，以及 `markContextOverflow`。

### 3.1 可重试输入与停止条件

- 可重试 HTTP 状态固定为 408、409、425、429、500、502、503、504。
- `request()` 抛出的非 AbortError 异常进入重试；AbortError 立即透传，不消耗后续尝试。
- 401、403 立即失败。其他 4xx 除 429 和上述可重试状态外立即失败，未列入的其余响应状态也直接抛错。
- 429 先经 `isNonRetryableError` 判断余额、计费或配额语义；命中后立即失败并发出 quota 等待相，不按限流重试。
- `response.ok` 立即返回。达到尝试上限后抛出带 attempts、最近状态与可用 cause 的错误，不再等待。

### 3.2 次数与普通退避

`MAX_RETRIES=3`，缺省 `maxAttempts=MAX_RETRIES+1`，因此总计 4 次尝试，即首次请求加 3 次重试。调用方可用 maxAttempts 覆盖次数。

前一次不是 429 时，第 2、3、4 次尝试前分别等待 1、2、4 秒，公式为 `2 ** (attempt - 1) * 1000`。429 已在当次响应后按 Retry-After 规则等待，下一次循环不叠加这组指数等待。

### 3.3 Retry-After

`parseRetryAfter` 接受非负秒数或 HTTP-date。合法正等待时间以 300 秒为上界；日期按当前时间换算，负等待截为 0。

头缺失、无法解析或换算后不大于 0 时，按本次请求内 rateLimitHits 依次回退到 15、30、60 秒；超过三档后仍用 60 秒。只有还有后续尝试时才等待并发出 retry 相，秒数向上取整。

### 3.4 中断与超时

`sleepInterruptible` 在 signal 已 aborted 时立即抛出 provider/sleep 来源的中断；等待期间 abort 也立即拒绝并移除监听器。无 signal 时使用共享 sleep hook。

头阶段使用 fetchTimeoutMs；body 首 chunk 与流中途按 TIMEOUT-DIGEST 分窗。abortInfo 保留真实来源。

## 4. 流与适配

readSSE 处理增量、完整快照、usage、畸形 tool calls 和中断。snapshot 内容按前缀补差，tool call 槽不重复追加。

Anthropic 转换 system、tool_use/tool_result；Google 映射 role、inlineData、thought 与 functionCall；Responses 处理 error 帧和当前 max_output_tokens 规则。

Google 工具参数声明在 `provider/google.mjs` 的 `normalizeTools` 一处投影。投影按「已实测被接受的字段」白名单保留，其余键在任意深度剥离；`type` 数组形折成单值（含 `null` 时置 `nullable`）；`items` 数组形取首元素；布尔属性 schema 折成空对象；`enum` 只发全字符串取值（proto 侧是字符串表，含非字符串就整键丢弃——不改写值型）。

本地 `$ref`（`#/definitions/<k>` ∥ `#/$defs/<k>`）在剥离定义表之前按根节点解析，解析不到或成环时降级为空对象；解析成功时 `$ref` 的兄弟键（`description` ∥ `default` ∥ `nullable` 等）并回结果，同键以兄弟为准。形态降级而请求照发，工具仍可调用。

标量键连值型一并校验——实测值型错配同样 400：`format`/`title`/`description`/`pattern` 只收字符串，`minimum`/`maximum`/`minLength`/`maxLength`/`minItems`/`maxItems` 只收有限数字，`propertyOrdering` 只收字符串数组；`default` 与 `example` 原样（任意 JSON）。

展开还受两道量墙约束：递归深度 24 层、单次投影节点预算 2000，越过即降级为空对象。为什么要有节点预算：`$ref` 组成的**无环** DAG 能在深度墙之内展开成指数级节点，而展开跑在请求装配路径上，深度墙单独拦不住它。

为什么必须投影：2026-12-01 对 gemini-4-neon 实测，同一 key 纯文本请求 200，带含扩展关键字的工具声明即 400 `INVALID_ARGUMENT`（「Unknown name … Cannot find field」）；工具声明来自本机工具与外部 MCP 服务器，形态不受本仓控制。为什么只在这里：`core.mjs` 的 google 分支是唯一的 OpenAI 形→Gemini 形转换入口，另起路径会让投影漏项。

normalizeToolPairing 修 owner 顺序与孤儿；escapeMessages 清孤立代理。净化只改线上载荷，不改人读史。

**工具参数有效性护栏**（2026-12-07 · Gitee #IKUP8F ∥ #IKK23Y）：`sanitizeToolArguments` 在四条 transport 共用的净化段里，把历史 assistant 消息上非法的 `function.arguments`（解析失败 ∥ 解析结果不是普通对象）换成 `"{}"`，改写条数经 `llm:tool-args:repaired` 事件留痕。为什么必须有：严格的 OpenAI 兼容网关（DeepSeek 等）对整条请求做 JSON 校验，一段流式累积拼坏的参数会写进持久历史，此后每轮请求都被 400 拒绝、会话只能重开。与 anthropic 的 `toolInputOf` 同判据（那里是转换期、这里是发送期），两处都只改发送副本。

### 4.1 四条流的帧模型

`readSSE` 只服务 OpenAI 形（全仓只有 `core.mjs` 引用它）；其余三条各有自己的读取器：`parseAnthropicStream` ∥ `parseGeminiStream` ∥ `responses.mjs` 的私有 `readResponseStream`。

| 面 | OpenAI 形 | Anthropic | Google | Responses |
|---|---|---|---|---|
| 帧形 | 逐行认 `data:` | `event:` 加 `data:` 两行一组 | 只有 `data:`，无 `event:` 行 | 按空行切整帧，事件名在 data 内的 `type` |
| 结束信号 | `data: [DONE]` 跳过 | `message_stop` | 流自然收尾 | `response.completed` ∥ `.incomplete` ∥ `.failed`，**没有 `[DONE]`** |
| usage 取值时机 | 任何带 `usage` 的帧都覆写 | `message_start` 与 `message_delta`（后者覆写） | 每帧 `usageMetadata` | **只在终结事件取一次** |
| finishReason 落点 | `choice.finish_reason` | `stop_reason` 映射 | `finishReason` 映射 | 从终结事件名推；`incomplete_details.reason === "content_filter"` 时单独成值 |
| idle 看门狗 | 有（`armIdle`） | 无，交给 fetch 层 | 有（`armIdle`） | 无，交给 fetch 层 |
| 非 SSE 降级 | 有（按整块 JSON 解析） | 无 | 无 | 无 |
| 错误帧 | 无显式分支，靠「无 choices」出口抛 | 无 | 无 | 有：`type:"error"` 帧单独识别 |

两条实测补丁住 Anthropic 读取器里：首 chunk 可能带 BOM（否则 `message_start` 被静默丢掉，连带丢 usage），以及 CRLF 空行是 `"\r"`。

Google 的断流分两态：已流出内容 ⇒ `partial` 加 `networkError`（内容保留，不整轮报废）；无内容 ⇒ 抛。

idle 分窗的缺省与语义见 `TIMEOUT-DIGEST.md` §1.2（`readSSE` ∥ `parseGeminiStream` 收 `idleMs` ∥ `firstChunkMs`）；Anthropic 与 Responses 不做读侧计时，交 `proxyFetch` 的 `_bodyIdleMs` ∥ `_headerTimeoutMs`。

### 4.2 归一归属与已知不对称

出口形状统一，但**实现不共用**：usage 归一、tool_calls 拼装、finishReason 归一侧四条各写一份。

usage 归一四处，各写一份，映射到同一内部形状：

- OpenAI 形 —— `sse.mjs` 的 `normalizeUsageCache`（认 `prompt_tokens_details.cached_tokens` 与顶层 `cached_tokens`）。
- Anthropic —— `anthropic.mjs` 内联，读 `cache_read_input_tokens` ∥ `cache_creation_input_tokens` 两个缓存键。
- Google —— `google.mjs` 内联，读 `usageMetadata` 的 `promptTokenCount` ∥ `candidatesTokenCount` ∥ `totalTokenCount`。
- Responses —— `responses-request.mjs` 的 `normalizeUsage`，读 `input_tokens_details.cached_tokens`。

tool_calls 五处（含一处跨轮合并）：

| 面 | 实现 |
|---|---|
| OpenAI 形 | `mergeToolCalls` 加 `finalizeToolCalls`（快照帧下 arguments 是覆盖不是追加；无名槽丢弃与丢弃计数；缺 id 合成 `call_<N>`） |
| 跨轮合并 | `core.mjs` 的 `mergeRetryToolCalls`（按 id → 按 name → 追加） |
| Anthropic | `toolBlocks` 槽位表：`content_block_start` 开槽、`input_json_delta` 追加、`message_stop` 落定 |
| Google | 按 `functionCall.name` 就地找槽，id 合成为 `<name>_<序号>` |
| Responses | 两张 Map：`slots`（call_id → 槽）加 `itemToCall`（item_id → call_id） |

finishReason 同样四处独立：`mapAnthropicStopReason` ∥ `mapGeminiFinishReason` ∥ Responses 的事件名推导 ∥ OpenAI 形的 `choice.finish_reason`。

**规格来源有两处不对称，以下写的是当前行为**：

- 温度区间只在三面被读：Anthropic 与 Responses 的发送面走静态表 `specForModel(provider.model)`，OpenAI 形走五层链 `providerSpec(provider, settings)`（§6）。**Google 不读 `tempRange`** —— 它取 `providerSpec` 只用在一处（`googleThinkingOff`）。
- 窗口与输出预算**四面同源**：`requestBudget` 只认 `provider` 与本次调用的覆盖值，传进去的 `spec` 形参不参与任何取值。
- 温度夹取：OpenAI 形 ∥ Anthropic ∥ Responses 三面按 `spec.tempRange` 夹取并取两位；**Google 面按原值发出，不夹取、不取整**。

工具配对是一处已知缺口：`normalizeToolPairing` 在 anthropic ∥ responses ∥ 默认（OpenAI 形）三支各调一次，**Google 分支不在其中** —— Google 的配对与相邻同 role 合并住在 `convertMessages` 里自成一路，wire 侧的回合顺序不变量也由那一处保证（§10）。

## 5. 规格

MODEL_SPECS 声明 context/maxOutput/thinking/续写/multimodal/reasoningEcho/effort 等当前能力。

lookupSpec 取末段、小写并按当前前缀匹配；specMatch 暴露是否命中。未知模型使用 DEFAULT_SPEC 并告警。

## 6. 窗口解析链：五层

层数是**当前链的事实**，不是契约——加一层不改既有层的先后，也不改任何消费面的形状。

providerSpecResolution 依次读取（层号与源码注释一致）：

1. **L1** — modelContext 的模型级 K 值（住**顶层** `config.modelContext`，不在渠道条目上）。
2. **L1b** — **服务端实测**（`observed`）：服务端在越窗 400 报文里自报的窗口（`maximum context length is N`）——`provider/errors.mjs` 的 `observedContextFromText` 解析、`model-context.mjs` 的 `recordObservedContext` 落地。排在人工声明之后、列表自报之前：400 是针对**真实请求**的拒绝，比 `/models` 的宣言更贴近事实；L1 是用户明确声明，仍最高。
3. **L2** — listModels 缓存的 token 值。
4. **L3** — 静态表 token 值（`MODEL_SPECS`；模型**官方规格**）。
5. **L4** — DEFAULT_SPEC。

**旧键 provider.context 已退役**（2026-11-29 用户裁定）：它不是这几层里的任何一层，代码里不留读取面；仍写在配置文件里的该键不参与解析，要声明窗口请用顶层 `config.modelContext`。

**档位上限是策略面，不在这五层里**：有效窗口 = min(providerSpec 的上下文, `agent.contextCaps[档位]` × 1024)，缺省 tiny 512 / normal 1024 / engineering 1024（K，2026-11-30 用户裁定翻倍）。这些层回答的是「模型窗口」这个事实，档位不改变它；封顶在 `CONTEXT-COMPACTION.md` §2.1 的 `effectiveWindow` ∥ `budgetOf` 上落一次。

**规格入口不是唯一的**：温度区间在 Anthropic ∥ Responses 的发送面由静态表 `specForModel(provider.model)` 取，OpenAI 形由本节的 `providerSpec` 取（§4.2）；**Google 不读 `tempRange`**。窗口与输出预算四面仍同源，走本节这五层。

**起跑探测（`ensureListedModels`）**：L2（列表自报）的**填充时机**原本只在模型选择器 ∥ 渠道流程 ∥ 配置探针三处，会话不打开选择器时缓存是空的 ⇒ 解析链直接落到 L3——而 L3 是**模型官方规格**，不是这个部署的实际窗口（2026-12-07 事故：表 1,000,000 / 自建 vLLM 524288 ⇒ 压缩线 768,928 立在服务端不接受的位置）。故在端壳装配面（`cli/make-agent.mjs` 的 `assembleAgent`）起跑前探一次，让 L2 在**首次请求之前**到位。语义 = 每端点每进程至多一次、5s 硬超时、失败静默（不阻断装配；失败**不写准入账**，否则一次可重试的辅助失败会在配置面板报成假故障；解析链落下一层，越窗后还有 L1b 实测层兜底）。

**L1b 实测层的职责边界**：它只记「服务端说过的数」，不猜、不外推；报文没给数（不同渠道形态不一）就不写，行为与本层不存在时逐位相同。它是**后悔药**不是**先知**——第一次越窗仍可能发生，但不会死循环。

**两侧更新时机**：L1b 在越窗被写；**L2 成功拉取（且真的给出了窗口）会清掉该端点的 L1b**——新列表是「现在」的自述，比「过去某次 400」新。只在 `collected.windows` 非空时清：`anthropic` ∥ `google` 形不产生窗口自报，那时「现在的自述」不成立，不该把旧实测丢掉。不做「取较大者」：那会把网关写错的大值当真值。

**清除的副作用面**：`clearObservedContext(baseURL)` 按**端点**清——同一端点下其它模型的实测也会一并丢掉。代价可接受：实测层是后悔药，丢掉后各自的下一次越窗会重新写回；而它只在端点真的给出新窗口列表时触发，那是「这个端点的部署变了」的强信号。

**残余（已知、不掩饰）**：越窗守卫是**每回合一次**——若一次压缩后末轮一进一下掉了很大一截（比如一轮 300K 的大工具输出），使末轮再次跨过已下移的 `limit`，这份守卫就见底了：它只给一次强压，再失败就直接把 400 抛给用户。这是**进边跳变**的性质，不是本批引入的；本批做的是让强压本身落在真实窗口上（旧行为下它压到旧线，连一次机会都没有）。

**残余 · 二（非强压守卫面）**：`turn-loop.mjs` 的 `agent._ctxBasis = { threshold, overhead }` 在 **run 起头算一次**，非强压的节拍判断（「这一轮正常该不该早压」）一直用它。L1b 在 run 中途落地后，同一 run 后续回合的早压判断仍按旧线——直到下一个 run 重新算出。与上一条的区别：那条影响「能不能压到底」，这条只影响「什么时候开始压」；强压本身已用现算的 `budget.threshold`。不修的理由：把 `_ctxBasis` 改成每回合重算是行为变更（早压节拍会提前），超出本批「按实际窗口算」的范围，记在这里而不是默默做。

**探测覆盖面**：起跑探测对**装配时的活动渠道**生效。会话恢复 ∥ 运行中切换渠道时，新端点若未被此前进过，解析链落到 L3——直到该端点自己回一次越窗 400（L1b 兜底）。给 `applySession` 加异步探测会改变它的同步签名，影响面超出本批，故如实记下。**桌面上 ∥ VSC 进程不经过 `assembleAgent`**（它们复用 server 侧 agent），它们里的会话连起跑探测也没有，完全依赖 L1b。

listModels 在既有成功拉取后按归一 baseURL 整条替换缓存；失败不清旧缓存。providerSpec 保持同步，未命中落下一层。

**返回形状门**：listModels 只在载荷形状读得出来（`data[]` ∥ `models[]` 是数组）时返回；形状读不出即**明确抛出**，不返回伪空清单（需求 §2 逐字）。「渠道如实报零个模型」（数组且空）照常返回 `[]`，与「载荷读不出」不同判。抛出后走既有失败面：`channelUnavailableMessage` 出失败长句，`classifyProbeFailure` 落 `malformed`；`probeChannelModels` 因此回 `{ ok:false, error }` 而非「可用但零候选」。

formatDeclaredContextK 统一 K/M 展示。异常值用当前阈值告警但照用。

**输出上限分两个面**：静态表的 `maxOutput` 是**无条件受理面**（本次请求不会被拒的输出档；族的能力上限若只在思考档可受理，上限记在行注），现在同时是输出预留链的第三档（③，`CONTEXT-COMPACTION.md` §2.2.3）；同一份 `/models` 自报里的 `max_output_tokens ∥ max_completion_tokens` 走平行的 `listedOutputTokens` 读面进 reported 档，不改本表的 `maxOutput` 本体。

自报值超过本表 `maxOutput` 四倍时告警一次，照用不截断。预算面判定（含四个档的优先级表与实调读数）见 `CONTEXT-COMPACTION.md` §2.2.3。

## 7. 模型选择

resolveProviderPlan({providers,defaultModel,slot}) 返回 state/source/channel/model/provider/reason。

渠道顺序：有 key 的槽渠道 → defaultModel 渠道 → 首个有 key 渠道。模型顺序：槽模型 → 同渠 defaultModel → null。

state=ok/fallback/invalid。fallback 必须明示，invalid 给配置引导。**fallback 态下 `model` 可能为 `null`**（模型面第③档）——那时没有任何端能把请求发成功（`assertProviderModel` 拒绝空 model），所以「明示」= **指出该去哪选**，不是打一行日志继续跑（2026-12-07 · 台账 #176）：有界面的端在进界面/提交时引导（TUI 弹 picker ∥ VSC 与桌面在提交面拦并打开模型菜单），无界面的端提前拒（CLI `chat` 可读错误 + 退出码 1 ∥ ACP 的 `session/prompt` 返 `INVALID_PARAMS`）。注意 `fallback` **不等于**无模型：`defaultModel` 是「其他渠道:模型」而本渠从槽取到时，`fallback` 仍带模型，不该拦。无 name 的条目在装载时过滤并记录 providersDropped，不改写原配置。

**`sessionUsable` —— 与 `state` 并列的第二把尺子**（2026-12-07 三端一致批 · 台账 #178）。`state` 答的是「config 里有没有有效 `defaultModel`」（配置健康度，KD-841-3 明文：槽改写「谁在跑」，不改「默认模型是否有效」）；`sessionUsable` 答的是「**本会话此刻能否开工**」——`model !== null`，喂了 `slot` 时含会话槽选定。

两者的差别就是「用户已在界面选定模型」（写会话槽、不写回 `defaultModel`——2026-11-30 裁定）那一刻：`state` 仍是 `fallback`，而 `sessionUsable` 为真。提示面（桌面的 `providerNotice`、VSC 的 `showBanner`）按 `sessionUsable` 判退场——`state === "fallback"` 且 `sessionUsable === true` ⇒ **不出提示行/横幅**。否则用户选完模型还挂着「默认模型未设置」，与事实相悖（issue IL11C3 的下半）。

**`sessionUsable` 不改 `state` 的呈现语义**：`ok`（已配置）与 `invalid`（引导配置）两态的既有横幅一字不动，「早退」只作用于 `fallback` 态。`sessionUsable` 缺省（旧载荷）按 `false` 走——不把缺键读成真。

**出产点单源** = 核 `model-ref.mjs` 的 `sessionProviderState(config, slot)`：返回 `{ state, channel, model, reason, invalidReason, sessionUsable }` 六键，两端（桌面 `providerStateOf(config, slot)` ∥ VSC `providerStatus(session)`）都调它，端侧零判据副本。`state` 五键仍是 config 级 `loadConfig()` 直读。

/model 打开时 reloadProviders 重读盘面，按 name 保留会话态；读失败明确报错，不拿旧表冒充现况。

### 7.1 切换回显的基准

切换成功后那一行报两个量，各读自己的单一出口：`ctx` = `policyBudget().window`（有效窗口，已过档位封顶——`CONTEXT-COMPACTION.md` §2.1）；`out` = `requestBudget().maxTokens`（本次实发 `max_tokens`——`CONTEXT-COMPACTION.md` §2.2）。单点实现 = `model-picker.mjs` 的 `modelEchoText`。

封顶生效时两栅都连封顶前的数一并写出：`ctx 1M→256K`（模型窗口 → 有效窗口）、`out 102K (capped from 128K)`（封顶前的请求量 → 封顶后的实发）。只报小了的那个数，读的人会以为模型本来就只有这么大。

等比缩过的输出另附一句 `scaled from <基准>`：`out 96K (spec, scaled from 384K)`；封顶与缩放同时生效时两段并写。缩前量读预算对象的 `requested`（`CONTEXT-COMPACTION.md` §2.2），基准读 `scaledFrom`（只在比例真的小于 1 时非 `null`）。不附基准，读的人会把「按档位缩过的量」当成模型能力。

未封顶的 `out` 附来源词 `explicit ∥ reported ∥ spec ∥ absent`（`CONTEXT-COMPACTION.md` §2.2.3 的四档表；`explicit` = **本次调用的显式预留**，即 `chat()` 的 `opts.reserveTokens`）。

provider 条目上不得有任何模型语义的值（用户 2026-12-03 裁定）；`temperature` ∥ `thinking` ∥ `reasoningEffort` 同日搬进设置层顶层 `config.modelParams`（三处关系见 `CONFIG.md` §5.8），窗口声明搬进顶层 `config.modelContext`（上行）。

用户面的渠道级键 `providers[].maxTokens` 同日退役，不再产生这一档。`spec.maxOutput` 不上这一行：它是本次请求无条件受理的输出档，不是这次请求会输出多少（`CONTEXT-COMPACTION.md` §2.2.1）；写上去就把上限当成了读数。

模型窗口只以「封顶前」那一栅的来源出现在这一行；一切派生读数（`limit` ∥ `threshold` ∥ 百分比分母）仍只从 `policyBudget` 取，端侧不另立算式。

### 7.2 菜单层级（名词优先 · 两级）

`/model` 是**两级面**，**名词优先**：先选渠道，再在该渠道的菜单里选模型或改设置。

- **L1**：渠道行（`action:"open-provider"`）+ `Management` 区的 `Add provider…` / `Remove provider…`。
- **渠道菜单**：设置组与模型组同屏，两个 header 作视觉分组（header 不参与选中与过滤——`pickers.mjs` 的 `pickerItems` 只收 `type:"item"`）。
  - `Settings`：`Set / change API key…` / `Set context window (K)…` / `Set provider proxy…` / `Set Google Search grounding…`（仅 `format === "google"` 的渠道有这一行——见 §10.1；非 Google 格式不显示一个存了也永远不发的开关），行上带该渠道现况（`has key` ∥ `ctx …` ∥ 代理**生效态** ∥ `grounding on/off`）——菜单本身即该渠道的读数面。代理态按 `PROXY.md` §1 的生效判据出词：`proxy` 仅当旗 ∧ `proxy.uri` 在案（读派生值 `proxyUri`），只开旗无 uri 报 `proxy (no uri)`——与写面回显同一口径，不把静默直连报成 `proxy`。
  - `Available models`：模型候选**就地展开**（运行期拉取），会话当前模型行带 `← session` 标记。选中一行即关整个 picker；设置项走完该流后重开本菜单。

开屏时光标落在设置组首项（模型候选异步落地前没有可指向的模型行）——这是有意的取舍，不是遗漏。

过滤是全局的：`pickers.mjs` 的 `pickerItems` 按 `text` 过滤全部 `type:"item"`，敲字时设置项也会一起消失，清空过滤即回。分组标签不受影响（header 不参与过滤）。

2026-12-01 用户两次裁定：① 此前 L1 的 `Set …` 项是**动词优先**——先选动作、再在流里重问一次渠道（用户刚选过的那个）；三个写面因此都带可选 `providerName` 参数，给了就跳过选渠道（不给仍自问——防御面，当前树内只有渠道菜单一个调用方）。② 模型表原占独立一级（`Models…` → 候选屏），多一跳不直观，现直接展开在设置项下方。

`Management` 只留增删渠道——渠道级设置全部挂在渠道行下，不再单列。

## 8. 请求头（x-session-id）

withUserAgent 先移除任何大小写 user-agent，再写 ThinCoder/<surface>/<version>。setClientIdentity 由端启动调用。

最终头 = withUserAgent(provider.headers) 后叠内置协议头。${sessionId} 在每次请求时由 getSessionId 替换。

withUserAgent 还给每个请求写 x-session-id: <getSessionId()>——先删任何大小写变体的同名键，渠道配置不可覆盖（#320）；不依赖渠道是否声明 ${sessionId} 模板。

该装配覆盖当前 chat、Responses、Anthropic、Google、标题、模型清单与 embedding 等通路。

## 9. onWait 与凭证

waitStatusOf/waitStatusText 把 gate/retry/overloaded/quota 映射到核 i18n。warn、未知或缺秒返回 null。

addProviderEntry 在一次 persistRaw 中同时写条目与 key。chatImpl 在 resolve secrets 后、分派前拒绝空 key。

## 10. 图像与签名

stripImagesForTextModel 与 capHistoryImages 只处理请求副本。**尺寸面另有一道**（2026-12-07 · Gitee #IKKR7R）：`capOversizedImages` 在发送前读 data URL 的位图头（PNG ∥ GIF ∥ JPEG ∥ WebP，读不出就不拦），单边超上限的图原位换占位并点名真实尺寸——上限缺省 8192px（DeepSeek 官方 Limits），`spec.maxImageSide` 可覆盖。先拦再发，是因为超限图会被网关 400 拒整轮、且毒图永久驻留历史。图像拒绝自愈用 stripRejectedImages、机读注记、llm:image-heal 和一次重发。

Google `convertMessages` 在保留文本和图像投影的同时，将 assistant `tool_calls` 转为 `functionCall`，将 tool 消息转为 `functionResponse`。工具结果不再经过普通文本 part；`functionResponse.response` 使用 `{ result: <工具文本> }`。结果名按三面依次取：消息 `name` ∥ 声明面 `tool_calls.id → 工具名` 表（同一份消息序里 assistant 声明过的 id 才是权威——旧会话与异 provider 历史的 id 不是 `<name>_<N>` 形）∥ 从调用 id 移除序号后缀。三面都取不到 ⇒ 该条结果退出本次请求副本并记 `google:unmatched-tool-result`，不整轮报错（`functionResponse.name` 是必填字段，Gemini 无法表达这条结果；丢掉一条结果 ∥ 整轮 400 失败，取前者）。连续同角色内容仍由同一出口合并。

`parseGeminiStream` 把响应 part 的 `thoughtSignature` 保存到 `extra_content.google.thought_signature`；`convertMessages` 在对应调用 part 逐字回带。历史里的真签名不是随手就有的：换 provider 续跑、压缩截断、或整个会话由别的模型写成时，`functionCall` 手里没有签名——而 Gemini 3 起**当前回合内每一步的首个 `functionCall`**必须带签名，缺则 400 `Function call … is missing a thought_signature`。所以本步首个 `functionCall` 缺签名时发官方哨兵 `skip_thought_signature_validator`（文档原文：哨兵用于跳过校验；它不伪造推理），同一步后续并行调用按官方示例保持不带字段（并行调用本来就只有首个 part 带签名）。校验只覆盖当前回合，历史旧轮不校验——哨兵只补在需要它的那一处。

**回合顺序**：Gemini 判的是回放出来的回合序列，不是工具声明也不是签名。上游一手：`google-gemini/gemini-cli` #11814 的现场是「when the sent conversation history starts with a function call」即以 400 拒；同仓 #26956 是「多个 function response 连着发、孤儿响应」。本仓 2026-12-08 实测（10 种历史形态跑真 `convertMessages`）5 条违规：首条即 `model(functionCall)`、首条即 `functionResponse`、调用 1 响应 2、调用 1 响应 0、内置工具结果 `web_search_call_*` 无声明面。

因此 `convertMessages` 的出口是一道修复（`repairTurnOrder`），产物即 wire 形。首条**无条件**是 `user` 回合——开头是任何形态的 model 回合都前插一条标签回合，判据与「有没有 `functionCall`」无关。

含 `functionCall` 的 model 回合之后重建一个 `user` 回合：按调用序逐条取同名响应，缺的补一条占位 `functionResponse`，多余响应退出；无 owner 的 `functionResponse` 整条退出。前置 ∥ 补占位 ∥ 只重排 ∥ 丢弃四类改写都经 `google:turn-repair` 留痕。

两条标签文本按位置分：首条用 `[conversation continued from the history below]`（与 `anthropic.mjs` 的 `CONTINUED_HISTORY_TEXT` 同义），会话中途补的那条用 `[continuing after omitted history]`——那里不是请求开头，文案不能说「本请求从中途开始」。

为什么补而不整轮失败：与 `google:unmatched-tool-result` 同一条纪律（2026-12-01 现场：整轮 400 把会话卡死在重试提示上），且只改发送副本。为什么不去 `core.mjs` 给 Google 支补 `normalizeToolPairing`：那个函数答的是 OpenAI 语义的配对（tool 消息挪回 owner），答不了「首条必须是 user」，两套并存即判据增殖；§4.2 已把 Google 的配对定在 `convertMessages`。

合法历史的内容逐条不变：正常往返（响应回合只含响应）的产物与原实现同形，既有会话零行为变化；把响应排到文本之前属重排，计 `reorderedResponses` 并留痕。

### 10.1 搜索接地（Google Search grounding）

`providers[].grounding === true` 的 Google 渠道，每轮请求把内置工具 `google_search` 与 `functionDeclarations` 并列发出（`provider/google.mjs` 的 `buildToolList`），并同时发 `toolConfig.includeServerSideToolInvocations: true`（`buildToolConfig`）。两键是同一件事的两半：上游实测（2026-12-01，gemini-4-neon）只发 `google_search` 即 400「Please enable tool_config.include_server_side_tool_invocations to use Built-in tools with Function calling」。`tool_choice` 与接地同时存在时两项合进同一个 `toolConfig`，缺一即违约。

响应侧 `parseGeminiStream` 把 `candidate.groundingMetadata` 收成 `result.grounding = { queries, sources, supports }`：`webSearchQueries` 按字符串去重（计费按查询条数，这是用户能对上的读数）；`groundingChunks[].web` 按 `uri` 去重并保留 `{uri,title}`（缺 title 归空串）；`groundingSupports` 逐条保留 `{text,startIndex,endIndex,chunkIndices}`。没有元数据的轮次 `grounding` 恒为 `null`——没搜索就报来源是伪造。`searchEntryPoint.renderedContent`（官方搜索控件 HTML）不入结果：本仓不管渲染。

为什么不默认开：计费按模型实际发出的查询条数收（Gemini 3 及更新档 5,000 次/月免费，其后 $14/1,000；2.5 及更早按 prompt 计），一条提问可能触发多条查询。键落 `providers[].grounding` 而不是全局开关：同一个人可以一条渠道接地、另一条不接。

三端写面同判据（`true` 写、`false` 删键，不落 `grounding: false`）：CLI `/model` 渠道菜单的 `Set Google Search grounding…` 行（`provider-admin.mjs` 的 `setProviderGroundingFlow`）、桌面渠道行的复选框（`provider:setGrounding`）、VSC 渠道行的复选框（`setProviderGrounding`）。三端只在 `format === "google"` 的渠道显示该控件——别的格式的服务端没有这个工具，存了也永远不发（判据单源 = CLI 的 `supportsGrounding`，核发送条件 = `provider.grounding === true`）。

## 11. 验证

使用本地假端点验证四种 format、流与工具配对、重试负例、窗口五层、配置重读、请求头、缺钥零请求、wait 映射和图像一次自愈。
