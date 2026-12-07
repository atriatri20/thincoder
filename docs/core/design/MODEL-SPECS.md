# 模型规格表（MODEL-SPECS）· 设计

> 需求 = `docs/core/requirements/PROVIDER.md`；调用机制 = `PROVIDER.md`。
> 相邻设计档：`PROVIDER.md` 的四级窗口链与统一 chat。对齐 = 数据与机制分离、未知不伪造能力。
> 勘察证据：已读规格字段、匹配、effort/off、模态和预设章节。相关 = 当前代码行是模型取值真源。

## 1. 数据责任

thincoder-core/model-specs.mjs 的 MODEL_SPECS 是当前逐模型取值权威。本文不复制易过期的模型清单、版本快照或实测读数。

新增或修改一行时，逐字段记录当前一手来源或实测证据；不能从名字猜能力。未核实字段不声明。

**写原生基础规格，不写在线服务的扩展口径**（用户 2026-12-03 裁定）：「模型规格要按基础规格！」·「不能按扩展后的！」·「应该是32K输出，256K上下文」·「你按在线服务的写，用在其他场景比如私有部署时就会错」。开源权重与在线托管服务常给两个不同的窗口：原生 `max_position_embeddings` 是一档，服务商用 YaRN 一类外推后写进「上下文长度」的又是一档。本表收**前者**——按服务口径写，换到私有部署 ∥ 自托管 ∥ 本地量化那条路上就发不出去。行注要分清「原生」与「服务口径」两级，并在采用非一手值时如实标级。

这条裁定的常用方向是「服务口径偏大」：按服务页写会让自托管发不出去。**反方向同样要处置**——原生窗口大于服务窗口时（例：模型的原生窗口大于服务页宣称的上下文长度），在线面按原生值算出的 `limit`（原生窗口 − 输出预留）会超过服务端的输入上限，中间那段带落在「守卫放行、服务端拒绝」区。这类行仍按原生值入表，但在行注标出残余风险；在线面靠端点 `/models` 自报或 `modelContext` 收窄，不因服务页的值改写本表。

## 2. 字段

当前字段包括 context、maxOutput、thinking、partialMode、prefixMode、multimodal、thinkApi、thinkEnabledValue、thinkOffVia、reasoningEcho、thinkAlwaysOn、reasoningEffortEnum、tempRange、noUsageStream 等。

`maxOutput` 是**本次请求无条件受理**的输出档。`window-policy.mjs` 的 `budgetOf` 把它作为本次请求的 `max_tokens` 交出去（`const maxTokens = reserve`；`Math.min(requested.value, reserveCeiling)` 在极窄窗口下会缩，静默按缩后值发）。

取到后还要过两道上限：`scaledOutputReserve` 按 `窗口 ÷ 模型窗口` 的比例缩，`budgetOf` 再封在半窗（`max(1, floor(window / 2))`）。所以本字段**不是末端实发值**，窄窗口下实发更小。窗口极窄时 `floor = Math.min(32_768, base)` 会把缩得过小的值抬回（`value = max(scaled, floor)`）——那是下限保护，不会把 `maxOutput` 放大。

族的能力上限若只在思考档可受理（例：思考 256K、非思考 128K），本字段取两模式共同受理的值，能力上限记在行注。它同时是输出预留链的第三档（③——四档序见 `CONTEXT-COMPACTION.md` §2.2.3）：端未自报输出上限时取它；静态表没有这一行时，改取「模型窗口 ÷ 4」（`CONTEXT-COMPACTION.md` §2.2.1）。

multimodal 当前表示图像输入能力，不据此声明音频/视频。新模态只有在真实消费路径存在时才增加结构化字段。

## 3. 匹配

- 模型 ID 按 `/` 取最后一段并忽略大小写。
- 静态规格使用当前排序后的前缀匹配。
- modelContext 与列表 id 使用末段相等。
- 末段为空时未命中。
- 未知模型使用 DEFAULT_SPEC（窗口 262,144），输出按窗口四分之一（`CONTEXT-COMPACTION.md` §2.2.1），并给一次性可见告警。
- 回落窗取 256K 不取 128K：常见输出预留 131,072 落在 128K 窗上算出负的输入窗口（128,000 − 131,072 < 0），回落因此连一条请求都发不出；256K 让同一份预留仍留出输入窗口。
- 未登记模型上的人工声明（`modelContext`）照用；量级守卫的判据 = 声明值 > 4 × 回落窗（`DEFAULT_SPEC.context`），判中只告警一次、不截断。判据随回落窗移动：同一个声明在 128K 回落窗上会告警，在 256K 上不会。
- 不设置会借能力给整族的泛前缀托底行。

## 4. effort 与 off

reasoningEffortEnum 保留服务端合法顺序。界面默认选择使用当前已存值、注册默认和中性档规则，不把首项 none 当成“开启”。

thinkOffPath/thinkOffShape 是关闭能力的单源。thinkAlwaysOn 表示不可宣称关闭的服务端族。

无 off 路径时 UI 不提供假 off；off 记号与枚举值按 PROVIDER 的请求规则装配。

**例外（`thinkOffVia: "enableThinking"` 族）**：`thinkOffPath` 只判「该族有没有 off 形」，**不判宿主**——该族在非百炼宿主上仍宣称可关，而载荷层（`resolveEnableThinking`）不发 `enable_thinking`，形成「宣称了但宿主不生效」。这是已知边界，不是上句被吞：上句管的是「没有 off 路径的族不给假 off」，本族**有** off 路径（百炼上真生效），只是宿主面窄。要彻底修得给 `thinkOffPath` 加宿主参数——它今天只收 `spec`（`export function thinkOffPath(spec)` 可核），而宿主在 `provider.baseURL`；`config.mjs` 的 `resolveEnableThinking` 才是今天唯一能同时拿到两者的地方。

`thinkOffVia: "enableThinking"` 是第三支 off 族：off 形 = `null`，由宿主侧 `enable_thinking:false` 送达（百炼 qwen），不靠 `reasoningEffortEnum` 含 `"none"`。它与 `thinkApi: "effort"` 的区别是关闭通道不同——后者补发 `reasoning_effort:"none"`，前者发 `enable_thinking:false`。只有百炼宿主上成立；别的宿主上该标记不产生 off 字段，UI 的关无效，行注须如实标。

## 5. 预设

PROVIDER_PRESETS 只承载已核实的 baseURL、format、头和请求默认值，不携模型或 models 清单。

未实测的请求字段不预设。自定义 OpenAI 兼容端点是长尾渠道入口。

## 6. 兼容与退役

旧模型名仍在服务端受理时，删除规格会改变窗口与能力，必须逐项评估。路由名与真实能力分别核实。

规格变化同步当前消费面、配置 UI、测试与说明，不把历史裁定表留在本档。

## 7. 验证

验证匹配、未知兜底、无泛族误配、字段消费、effort/off、图像门、窗口来源和预设不携模型。模型实测按具体变更执行并留当次记录。

回落面另验两条：一份 131,072 的输出预留落在 256K 回落窗上仍留出输入窗口（`262,144 − 131,072 > 0`）；未登记模型名走一次查表即回落，且只告警一次。
