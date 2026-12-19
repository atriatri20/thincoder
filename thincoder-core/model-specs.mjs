/**
 * model-specs.mjs — known model capability table + spec lookup (2026-08-31 extract).
 *
 * Split from config.mjs (which had grown to 358 lines, past the 300 advisory
 * line — TODO #1). config.mjs re-exports specForModel so the 23 existing
 * importers stay untouched. (PROVIDER_PRESETS has since moved out, to
 * config-presets.mjs — the core's single preset face, re-exported by config.mjs.)
 */

import { listedContextTokens, manualContextK, observedContextTokens, warnContextOnce } from "./model-context.mjs"
import { logEvent } from "./log.mjs"
// 值告警的唯一出口（`CONFIG.md` §2.4）：stderr 不是终端时静默。
import { warnConfig } from "./config-warn.mjs"

/**
 * Known model capability spec table (prefix match within the model's last "/"-segment, longer first).
 * Used for compaction threshold derivation, continuation protocol selection, and capability-aware optimization.
 *
 * context:           context window (tokens)
 * maxOutput:         output tokens accepted in any request mode (capability ceiling stays in the row note)
 * thinking:          whether thinking/reasoning mode is supported
 * partialMode:       Kimi/Qwen Partial Mode truncation continuation (assistant message with partial:true)
 * prefixMode:        DeepSeek Prefix Completion truncation continuation (uses /beta endpoint, with prefix:true)
 * multimodal:        whether multimodal (image/vision input supported)
 * thinkApi:          thinking API type: "type"=thinking.type field / "effort"=reasoning_effort field
 * thinkEnabledValue: when thinkApi is "type", the value used to enable thinking (default "enabled"; MiniMax uses "adaptive")
 * thinkOffVia:       off channel for families whose off shape is null but not via reasoning_effort
 *                    ("enableThinking" = host layer sends enable_thinking:false; Bailian hosts only)
 * thinkAlwaysOn:     server-enforced thinking (true = always on — no off path; single source = MODEL-SPECS.md §4)
 * reasoningEcho:     reasoning_content cross-turn echo strategy: "required"=must echo (error if missing) / "optional"=echo optional (default: don't echo)
 * reasoningEffortEnum: valid reasoning_effort enum values (if undeclared, no validation — passed through as-is)
 * tempRange:         valid temperature range [min, max] (if undeclared, no clamping)
 */
const MODEL_SPECS = [
  // DeepSeek V4.1 series (2026-09-11). `deepseek-flash` = DeepSeek-V4.1-Flash (in service):
  // 1M ctx / 384K out, thinking on by default (effort low/high/max), Chat Prefix Completion
  // beta, automatic disk cache, vision. The two legacy names below are RETIRED — the server
  // still accepts them and serves them from V4.1-Flash today (no switch window), so their
  // rows carry the V4.1-Flash parameters (v4-flash gains multimodal).
  ["deepseek-flash",    { context: 1_000_000, maxOutput: 384_000, thinking: true,  prefixMode: true,  thinkApi: "type", reasoningEcho: "required", reasoningEffortEnum: ["low", "high", "max"], tempRange: [0, 2], multimodal: true }],
// deepseek-v4.1-flash = qwen-plan channel name for DeepSeek V4.1-Flash (token-plan GET /models verified 2026-09-15) — same fields as the row above; ".1" ≠ "-" so plain prefix lookup misses the existing rows (D-PR25)
  ["deepseek-v4.1-flash", { context: 1_000_000, maxOutput: 384_000, thinking: true,  prefixMode: true,  thinkApi: "type", reasoningEcho: "required", reasoningEffortEnum: ["low", "high", "max"], tempRange: [0, 2], multimodal: true }],
  // deepseek-v4-pro (V4-Pro-0813): fields unchanged — 视觉面 **未探**（不声明 multimodal——保守）.
  // From 2026-09-14 12:00 Beijing all requests route to V4.1-Flash.
  ["deepseek-v4-pro",   { context: 1_000_000, maxOutput: 384_000, thinking: true,  prefixMode: true,  thinkApi: "type", reasoningEcho: "required", reasoningEffortEnum: ["low", "high", "max"], tempRange: [0, 2] }],
  // deepseek-v4-flash: RETIRED name — still accepted, served by V4.1-Flash today → aligned row
  ["deepseek-v4-flash", { context: 1_000_000, maxOutput: 384_000, thinking: true,  prefixMode: true,  thinkApi: "type", reasoningEcho: "required", reasoningEffortEnum: ["low", "high", "max"], tempRange: [0, 2], multimodal: true }],
  // deepseek-v4-flash-vision-exp: retired experimental vision name — still accepted (V4.1-Flash)
  ["deepseek-v4-flash-vision-exp", { context: 1_000_000, maxOutput: 384_000, thinking: true,  prefixMode: true,  thinkApi: "type", reasoningEcho: "required", reasoningEffortEnum: ["low", "high", "max"], tempRange: [0, 2], multimodal: true }],
  // Kimi series
  ["kimi-k3",           { context: 1_000_000, maxOutput: 131_072, thinking: true,  partialMode: true, multimodal: true,  thinkApi: "effort", reasoningEcho: "required", reasoningEffortEnum: ["low", "high", "max"] }],
  // kimi-k3.1-pro / kimi-k3.1-pro-highspeed（2026-10-23 发布；官方 quickstart 实读 2026-10-25）：
  // context = 1_048_576（官方 1M）；maxOutput = 131_072（官方 max_completion_tokens 默认档，上限 1_048_576 不取）；
  // **思考始终开启**（官方原文「K3.1 Pro 始终开启思考模式」· FAQ「目前关不了」）⇒ thinkAlwaysOn；推理强度走顶层
  // reasoning_effort low/high/max（默认 max）⇒ thinkApi "effort"；多轮 / 工具调用须原样回传完整 assistant message
  // ⇒ reasoningEcho "required"；partialMode ✓；视觉 ✓（content 必须是对象数组，图走 base64 ∥ ms://，**不接受公网 URL**）。
  // Highspeed = 同规格、输出约 2~3 倍速（官方「同等智能」）—— 分值分行，靠前缀长度降序先命中。
  ["kimi-k3.1-pro",           { context: 1_048_576, maxOutput: 131_072, thinking: true, thinkAlwaysOn: true, partialMode: true, multimodal: true, thinkApi: "effort", reasoningEcho: "required", reasoningEffortEnum: ["low", "high", "max"] }],
  ["kimi-k3.1-pro-highspeed", { context: 1_048_576, maxOutput: 131_072, thinking: true, thinkAlwaysOn: true, partialMode: true, multimodal: true, thinkApi: "effort", reasoningEcho: "required", reasoningEffortEnum: ["low", "high", "max"] }],
  // Kimi For Coding endpoint uses the short model ID "k3" (same specs as kimi-k3) — IK5VGJ
  ["k3",                { context: 1_000_000, maxOutput: 131_072, thinking: true,  partialMode: true, multimodal: true,  thinkApi: "effort", reasoningEcho: "required", reasoningEffortEnum: ["low", "high", "max"] }],
  // kimi-for-coding / k3-256k / kimi-for-coding-highspeed（Kimi For Coding 端点三名 · 2026-09-25 批 §14.2 #7-9 · 活测 = §1.4 服务端 200 /models）：
  // context = **活测**逐行；maxOutput = **族沿用 k3 行**（点名来源行——本注即标级）；effort 枚举 ["low","high","max"] = **活测**，
  // 默认档 max（kimi-for-coding）/ high（k3-256k）落端差表；机制位（partialMode / thinkApi / reasoningEcho）**族沿用 k3 行**
  // （有则沿、无则不声明）；能力位按 §1.4 现盘口径（image ✓ ⇒ multimodal ✓）。highspeed = 尺寸行 + image ✓（§1.4）——
  // 活测**无 effort 块** ⇒ thinking / 枚举 / 默认档均不声明；与 kimi-k2.7-code-highspeed（128_000）分值分行（防合并）。
  ["kimi-for-coding-highspeed", { context: 262_144,   maxOutput: 131_072, multimodal: true }],
  ["kimi-for-coding",           { context: 1_048_576, maxOutput: 131_072, thinking: true, partialMode: true, multimodal: true, thinkApi: "effort", reasoningEcho: "required", reasoningEffortEnum: ["low", "high", "max"] }],
  ["k3-256k",                   { context: 262_144,   maxOutput: 131_072, thinking: true, partialMode: true, multimodal: true, thinkApi: "effort", reasoningEcho: "required", reasoningEffortEnum: ["low", "high", "max"] }],
  // kimi-k2.6 / kimi-k2.7-code / kimi-k2.7-code-highspeed（三行同形 · 2026-09-24 bench 名单批）：temperature **仅受理 1** = **校验级**
  // （400 原文「invalid temperature: only 1 is allowed for this model」· roster-expand §2.2）；尺寸位 = **未取证**
  // （沿现盘兜底值——建行不改变生效值）；**不得声明 tempRange**（KD-31 例外档不变量：入档值 = 实发值）；枚举 / 视觉面 = **未探**。
  ["kimi-k2.6",                { context: 128_000, maxOutput: 32_000 }],
  ["kimi-k2.7-code",           { context: 128_000, maxOutput: 32_000 }],
  ["kimi-k2.7-code-highspeed", { context: 128_000, maxOutput: 32_000 }],
  // GLM series
  // GLM-5.3: thinking always-on (no "disabled"); effort converges to low/high/max — NOT the
  //          7-level glm-5.2 enum (verified vs docs.bigmodel.cn GLM-5.3 page, 2026-08).
  //          视觉面 **未探**（不声明 multimodal——保守）。
  //          该事实 = 机制位 `thinkAlwaysOn`（单源 = `docs/core/design/MODEL-SPECS.md` §16.3）——**官方口径**
  //          （智谱 GLM-5.3 文档：thinking always-on、无 `disabled`）。
  ["glm-5.3",           { context: 1_000_000, maxOutput: 128_000, thinking: true,  thinkAlwaysOn: true, thinkApi: "type", reasoningEcho: "optional", reasoningEffortEnum: ["low", "high", "max"], tempRange: [0, 1], noUsageStream: true }],
  // glm-5.3-flash：始终思考——该事实 = 机制位 `thinkAlwaysOn`（单源 = `docs/core/design/MODEL-SPECS.md` §16.3）
  //          ——**族沿用**（族据 = `glm-5.3` 行）；其余字段见其下行注与规格面。
  ["glm-5.3-flash",     { context: 1_000_000, maxOutput: 131_072, thinking: true,  thinkAlwaysOn: true, multimodal: true,  thinkApi: "type", reasoningEcho: "optional", reasoningEffortEnum: ["low", "high", "max"], tempRange: [0, 1], noUsageStream: true }],
  // glm-5.3-flashx（GLM-5.3-FlashX，2026-09 上线）——独立行（不再蹭 flash 前缀行）：maxOutput 131_072 =
  // **校验级**（400「max_tokens…限制数值范围[1,131072]」）；effort 枚举 ["low","high","max"] = **校验级**
  // （400 原文点名：low/high/max 受理，其余拒绝）。multimodal = **实测**（8×8 纯红 PNG → 答「红色」）。
  // thinking = **实测**且**始终思考**（`thinking:{type:"disabled"}` → 400；裸请求默认开）——off 动作在
  // UI 侧为 no-op（服务端无关闭路径）。该事实 = 机制位 `thinkAlwaysOn`（单源 = `docs/core/design/MODEL-SPECS.md`
  // §16.3）——**实测**（`thinking:{type:"disabled"}` → 400；裸请求默认开）。其余 = **族沿用** flash 行（context 网络口径未探边；
  // thinkApi / reasoningEcho / tempRange / noUsageStream = 前缀命中路径日常在用）。
  // flash 行 maxOutput 131_072 = **校验级**（#20 批 §1.2 同源 · 2026-09-25 批 §14.2 #1 收正）——两行独立（改一行不动另一行）。
  ["glm-5.3-flashx",    { context: 1_000_000, maxOutput: 131_072, thinking: true,  thinkAlwaysOn: true, multimodal: true,  thinkApi: "type", reasoningEcho: "optional", reasoningEffortEnum: ["low", "high", "max"], tempRange: [0, 1], noUsageStream: true }],
  ["glm-5.2",           { context: 1_000_000, maxOutput: 128_000, thinking: true,  thinkApi: "type", reasoningEcho: "optional", reasoningEffortEnum: ["max", "xhigh", "high", "medium", "low", "minimal", "none"], tempRange: [0, 1], noUsageStream: true }],
  ["glm-5",             { context: 1_000_000, maxOutput: 128_000, thinking: true,  thinkApi: "type", reasoningEcho: "optional", reasoningEffortEnum: ["max", "xhigh", "high", "medium", "low", "minimal", "none"], tempRange: [0, 1], noUsageStream: true }],
  // glm-4.5-air（智谱轻档 · 2026-09-24 bench 名单批）：temperature 0 受理 = **实测**（roster-expand §2.2）；取值以本行**显式声明**为准
  // （逐名官方口径未取证）；枚举 / 视觉面 = **未探**（不声明）。medium 直发实测受理（batch-params-judge §1.5）。
  ["glm-4.5-air", { context: 128_000, maxOutput: 32_000, thinking: true, thinkApi: "type", reasoningEcho: "optional", tempRange: [0, 1], noUsageStream: true }],
  // GPT series
  ["gpt-5.6-sol",       { context: 1_050_000, maxOutput: 128_000, thinking: false, multimodal: true }],
  ["gpt-5.6",           { context: 1_050_000, maxOutput: 128_000, thinking: false, multimodal: true }],
  ["gpt-4.1",           { context: 1_000_000, maxOutput: 128_000, thinking: false }],
  ["gpt-4o",            { context: 128_000,   maxOutput: 16_000,  thinking: false, multimodal: true }],
  // Qwen series
  // qwen-flash（2026-09-25 批 §14.2 #2-6 · §1.7.1 父侧实测）：**尺寸行**——maxOutput 32_768 = **实测**
  // （服务端直报「Range of max_tokens should be [1, 32768]」；131072 / 262144 均 400）。context 未取到 ⇒ 零口径——取兜底值
  // 128_000（与建行前生效值同值，§14.3 兜底语义续效）；thinking / 视觉有读数（默认关可开 / 不支持）但不落字段（§14.3 五名口径）。
  ["qwen-flash",        { context: 128_000, maxOutput: 32_768 }],
  // qwen3.7-max：**实测拒图像**（DashScope 400 "Unexpected item type in content"——真值彩图探针，2026-09-20）
  // ⇒ 无视觉 = **不声明**（T-7 语义单一：multimodal 仅 true / undefined；补探已毕，无需再探）
  ["qwen3.7-max",       { context: 1_000_000, maxOutput: 131_072, thinking: true, partialMode: true,  thinkApi: "effort", reasoningEffortEnum: ["xhigh", "high"], tempRange: [0, 2] }],
  // qwen3.7-flash / qwen3.8-flash (2026-09-20): thinking + effort enum + maxOutput + image intake
  // are server-MEASURED (batch 2026-09-20-qwen-flash-specs §1.2 — bare request carries reasoning_tokens
  // 166/27; 400 literal lists the enum; max_tokens range [1, 131072]). 3.7-flash enum has NO "max"
  // (6 levels), 3.8-flash adds it (7); enum order = the server's literal order, first member "none"
  // (D-5) — never re-sort by strength. context = doc/web statement (1M class, not API-measured);
  // partialMode / thinkApi / tempRange = same-family carry-over (not independently
  // measured on these rows); reasoningEcho stays undeclared（qwen3.8-max / qwen3.7-flash / qwen4-max 真机实测：带 tools 的续跑请求里，历史工具轮缺 `reasoning_content` 键照样 200——DashScope 不强制跨轮回声，故不声明 required）。
  ["qwen3.7-flash",     { context: 1_000_000, maxOutput: 131_072, thinking: true, partialMode: true, multimodal: true,  thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh"], tempRange: [0, 2] }],
  // qwen3.7-plus（2026-09-24 bench 名单批）：context = **官方口径（网络转述）**（2026-09-20 qwen-flash-specs 批 AC-6 已裁允许入表——「100 万长文档」族点名）；
  // maxOutput / partialMode / thinkApi / tempRange / thinking = **族沿用 qwen3.7-flash 行**；枚举 / 视觉面 = **未探**（不声明）。
  ["qwen3.7-plus",      { context: 1_000_000, maxOutput: 131_072, thinking: true, partialMode: true,  thinkApi: "effort", tempRange: [0, 2] }],
  ["qwen3.8-flash",     { context: 1_000_000, maxOutput: 131_072, thinking: true, partialMode: true, multimodal: true,  thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh", "max"], tempRange: [0, 2] }],
  ["qwen3.8-max",       { context: 1_000_000, maxOutput: 131_072, thinking: true, partialMode: true, multimodal: true,  thinkApi: "effort", reasoningEffortEnum: ["xhigh", "medium", "low"], tempRange: [0, 2] }],
  // qwen4-max（2026-11-19 批）——行注即标级（`MODEL-SPECS.md` §1「逐字段记录当前一手来源或实测证据；不能从名字猜能力」）：
  // context 1_000_000 = **官方口径**（`https://help.aliyun.com/zh/model-studio/qwen4-max-preview` 原文「Context length,
  // 1M tokens」）；maxOutput 393_216 = **官方口径**（同页原文「Maximum output, 393,216 tokens, shared by thinking and
  // the final answer」）；thinking = 同句（thinking 与最终答案共享输出上限 ⇒ 该模型走 thinking）。
  // partialMode ∥ multimodal ∥ thinkApi ∥ reasoningEffortEnum ∥ tempRange = **未探**（不声明——不拿邻行猜值）；
  // thinkApi 不声明 ⇒ off 形落 type 族 `{ type: "disabled" }`（`think-off.mjs` 的 `thinkOffShape`），
  // `thinkOffPath` 返回真 —— UI 会给「关思考」开关；该形在 qwen4 族上未探（已知缺口）。
  ["qwen4-max",         { context: 1_000_000, maxOutput: 393_216, thinking: true }],
  // qwen4-35b-a3b（2026-12-07 批）——行注即标级（`MODEL-SPECS.md` §1 原生基础规格 ∥ `CONTEXT-COMPACTION.md` §2.2.3 实发语义）：
  // context 1_048_576 = **原生**（HF `Qwen/Qwen4-35B-A3B` 的 `config.json` 原文 `"max_position_embeddings": 1048576`，
  // 2026-12-07 实读）。官方在线服务页（`help.aliyun.com/zh/model-studio/qwen4-35b-a3b`，页内更新日 2026-12-04）
  // 写「上下文长度 1,000,000」＝**服务口径**，按用户 2026-12-03 裁定（「模型规格要按基础规格」·「不能按扩展后的」）
  // 不采用——与 `qwen3.8-27b` 行同一条规矩。
  // maxOutput 131_072 = **服务口径的非思考档**：官方页「最大输出长度（非思考模式）128K」∥「最大输出长度（思考模式）256K」。
  // 「128K」按 K=1024 入为 131,072 —— **进制 `unverified`**（官方页未写 K 定义；同族 `qwen3.7-flash` / `qwen3.8-flash`
  // 行同值是先例，不是本模型的读数）；同表内不统一（`doubao-seed-2-1-pro` 的 4096 = 4K 十进制），故不从邻行推。
  // **方向风险只在一侧**：`maxOutput` 直接当 `max_tokens` 发，所以若官方 128K 实为十进制，
  // 本值比受理上界高 1,072（约 0.8%）⇒ 服务端可能 400；反过来若实为 1024 进制则完全准确。
  // 修法是一行改值（`131_072 → 128_000`），不涉机制；实测读数入台账 #174。
  // 取非思考档而非思考档——`budgetOf` 把它作为**请求体的 `max_tokens`** 发出（`provider/core.mjs`：
  // `body.max_tokens = budget.maxTokens`；`anthropic` 面同名字段、`google` 面 `maxOutputTokens`），
  // 而请求未必在思考模式（`isThinkingRequest` 可判假）。两档给的都只是**上界**（官方页「最大输出长度（非思考模式）128K」
  // ∥「（思考模式）256K」）——非思考档的上界更小 ⇒ 取它才是两模式共同受理值。思考档 256K 只记在此注，不入字段。
  // **残余风险**（`MODEL-SPECS.md` §1 的反方向）：只有端点不自报输出上限时才出现。`limit = 1_048_576 − 131_072 = 917_504`，
  // 服务端若按「输入 + max_tokens ≤ 1,000,000」计，危险下界 = 1_000_000 − 131_072 = 868,928；压缩线 =
  // floor(0.9 × 1_048_576) − 131_072 = 812,646（`COMPACT_TOTAL_RATIO = 0.9`）**低于**危险下界 ⇒ 正常流程在
  // 越线段之前就压缩，那一带是空的；只有单轮大输出跳变（越过压缩线的那一轮）才可能落进去。若服务端只拿
  // `context` 与 `limit` 比，则 917_504 不越线、本条整体不出现——**两种口径结论不同，实录未取到，`unverified`**。
  // 根因是原生与服务两个窗口的差，不是本行的取值。在线面第一道是服务端 `/models` 的 `max_output_tokens`
  // （`model-context.mjs` 的 `listedOutputTokens` 优先于本档）；该端若不报，`modelContext` 收窄。
  // `scaledOutputReserve` 的 `floor = min(32_768, base)` 是**下限保护**（`value = max(scaled, floor)`）：
  // base ≥ 32_768 时 floor 恒为 32_768，只把缩得过小的值抬回去；本行 base = 131_072 ⇒ 正常档位（ratio = 1）下无缺口。
  // 不改本行数值（原生取值 = 用户 2026-12-03 裁定）。
  // 原生 `generation_config.json` 无 `max_new_tokens`（同日实读）⇒ 无原生输出档，如实标服务口径。
  // thinking = 官方页「深度思考 支持」；multimodal = 官方页「输入模态 文本、图像、视频」＋ HF `vision_config` 在场
  // （本表 multimodal 只表图像输入，视频不另立字段——§2）。
  // partialMode ∥ thinkApi ∥ reasoningEffortEnum ∥ tempRange = **未探**（不声明——不拿邻行猜值）。
  // **reasoningEcho = "required"**（2026-12-18 批 #324）：Basalt 自托管基座（pro5000x2）的会话续接按 token id
  // 逐段比对「本 prompt」与「上一条 prompt + 生成」；它的 chat_template 把 assistant 的 reasoning_content
  // 渲染进 `<think>` 块，回传缺 reasoning_content 时渲染成空 `<think>`、与生成串对不上 ⇒ 续接失败、
  // 命中率冻结在共享前缀（实测 85189）。故声明 required：有原文逐字回传、无原文（思考开）写空串。
  // **off 走 `thinkOffVia: "enableThinking"`**（2026-12-07 用户裁定「我希望完整的实现功能」）：百炼宿主上 qwen 族
  // 默认思考开，只有 `enable_thinking:false` 能真关（`config.mjs` 的 `resolveEnableThinking`，判据 = `thinking === null`
  // + `isBailianHost`）。该标记让 `thinkOffShape` 给 `null`、`thinkOffPath` 给真、`isThinkingRequest` 判假——
  // UI 的关开关因此真的到达服务端，而不是发一个百炼不认的 `{type:"disabled"}`。
  // **边界**：只有百炼宿主（`dashscope.aliyuncs.com` / `.maas.aliyuncs.com`）上成立；换到别的 OpenAI 兼容宿主时
  // `resolveEnableThinking` 返回 undefined、不发任何 off 字段，UI 的关就是无效的——那条路上没有读数，如实留着。
  ["qwen4-35b-a3b",     { context: 1_048_576, maxOutput: 131_072, thinking: true, multimodal: true, thinkOffVia: "enableThinking", reasoningEcho: "required" }],
  // qwen3.8-omni-flash / qwen3.8-27b — parent 80-token probe (batch §1.8-①): reasoning_content
  // present, reasoning_tokens 49, `effort:"none"` removes it ⇒ thinking MEASURED; enum / maxOutput
  // / image intake measured the same way. omni-flash: context = doc/web statement (1M class, not
  // API-measured); partialMode / thinkApi / tempRange = same-family carry-over;
  // reasoningEcho undeclared (cross-turn echo unverified — R-4). The server also takes audio, this
  // repo's call path sends images only ⇒ multimodal below = image intake (no `modalities` field, §2.7).
  ["qwen3.8-omni-flash",{ context: 1_000_000, maxOutput: 131_072, thinking: true, partialMode: true, multimodal: true,  thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh", "max"], tempRange: [0, 2] }],
  // 27b: **基础（原生）规格**——context 262_144 ∥ maxOutput 32_768。口径 = 用户 2026-12-03 裁定（原话四条）：
  // 「模型规格要按基础规格！」·「不能按扩展后的！」·「应该是32K输出，256K上下文」·
  // 「你按在线服务的写，用在其他场景比如私有部署时就会错」。
  // 原生 262,144 有一手面：`max_position_embeddings` = 262,144，多源同述「原生支持 262,144，通过 YaRN 可扩展至约 1M」
  // （官方在线服务页 `https://help.aliyun.com/zh/model-studio/qwen3-8-27b` 的「上下文长度 1000000 / 最大输出长度 131072」是**服务口径**，按上述规矩不采用）。
  // `32_768` = **用户裁定值**（本行**无独立一手源**——如实标级，不冒充官方口径）。
  // 旧注（2026-12-03 前）写 context 262_144 = "the native value (1M is YaRN extrapolation, local deploy only)"
  // 口径本就正确，本次把同一条规矩写清楚。
  // partialMode / thinkApi / tempRange same-family carry-over; reasoningEcho
  // undeclared (cross-turn echo unverified — R-4).
  ["qwen3.8-27b",       { context: 262_144,   maxOutput: 32_768,  thinking: true, partialMode: true, multimodal: true,  thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh", "max"], tempRange: [0, 2] }],
  // No generic "qwen" fallback row: unlisted qwen names deliberately resolve to DEFAULT_SPEC
  // (256K / 32K, no vision) — per-name disposition in docs/core/design/MODEL-SPECS.md §3.
  // Do not re-add a blanket prefix row (silent inheritance is how missing rows stayed invisible).

  // qwen3.6 系五行（批 2026-09-20-qwen36-family-rows · 五名同形，取证叙述落此一处全量）：
  // effort 枚举六档 = **校验级**（`max` → 400 原文点名 none/minimal/low/medium/high/xhigh——无 max，
  // ≠ 3.8 系七档）；maxOutput 65_536 = **校验级**（400「Range of max_tokens should be [1, 65536]」；
  // 65536 → 200）。thinking / multimodal = **实测**（裸请求 rc=143–239 默认开、none/minimal rc=0 可关；
  // 64×64 纯红 PNG 五名受理）。context = **官方口径**（未探边，文档口径非 API 实测）；partialMode /
  // thinkApi / tempRange = **族沿用**（qwen3.7/3.8 行先例）；reasoningEcho 不声明
  // （跨轮回声未验——R-4）。日期戳快照名不登——前缀命中母名行（有意继承）。
  ["qwen3.6-flash",     { context: 1_000_000, maxOutput: 65_536, thinking: true, partialMode: true, multimodal: true,  thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh"], tempRange: [0, 2] }],
  // qwen3.6-plus：同形行（共享证据块见 flash 行上）——校验级 maxOutput / 六档枚举、官方口径 context、族沿用机制位。
  ["qwen3.6-plus",      { context: 1_000_000, maxOutput: 65_536, thinking: true, partialMode: true, multimodal: true,  thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh"], tempRange: [0, 2] }],
  // qwen3.6-27b：校验级 maxOutput / 六档枚举、族沿用机制位。**context 262_144**（2026-12-03 收正——
  // 原写 1_000_000 是错的）：官方模型信息页原文「上下文长度 262144 · 最大输入长度 260096 ·
  // 最大输入长度（思考模式下）258048」，`https://help.aliyun.com/zh/model-studio/qwen3-6-27b`
  // （页内更新日 2026-10-10，2026-12-03 实读）。同族 flash ∥ plus ∥ 35b-a3b 各自官方页均为 1M——
  // 27B Dense 与其余档的窗口本来就不同，故本行不跟族值。
  ["qwen3.6-27b",        { context: 262_144,   maxOutput: 65_536, thinking: true, partialMode: true, multimodal: true,  thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh"], tempRange: [0, 2] }],
  // qwen3.5-27b（2026-09-24 bench 名单批）：context 262_144 = **官方口径（定价页分档佐证——[128K, 256K) 档在售；规格页未逐名核）**；
  // maxOutput / 机制位 = **族沿用 qwen3.6-27b 行**；枚举 / 视觉面 = **未探**（不声明）。
  ["qwen3.5-27b",        { context: 262_144, maxOutput: 65_536, thinking: true, partialMode: true,  thinkApi: "effort", tempRange: [0, 2] }],
  // qwen3.6-35b-a3b：MoE 后缀（a3b = 激活参数量级）——校验级 maxOutput / 六档枚举、官方口径 context、族沿用机制位。
  ["qwen3.6-35b-a3b",    { context: 1_000_000, maxOutput: 65_536, thinking: true, partialMode: true, multimodal: true,  thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh"], tempRange: [0, 2] }],
  // MiniMax series
  // effort（`reasoning_effort`）在 MiniMax 族 = **无生效面**（**实测**：effort 被忽略——`none` / `medium` 均 rc 在场；
  // off 路径 = `thinking:{type:"disabled"}` ✓ rc=0）——medium 照发仅口径统一（batch-params-judge §1.2 / KD-32④）。
  ["MiniMax-M3",        { context: 1_000_000, maxOutput: 128_000, thinking: true,  multimodal: true,  thinkApi: "type", thinkEnabledValue: "adaptive", tempRange: [0, 2], noUsageStream: true }],
  // MiMo series (Xiaomi — OpenAI-compatible https://api.xiaomimimo.com/v1; deep thinking via
  // thinking.type, default ON). Family echo policy stays conservative ("required" — tool rounds
  // always echo); 2026-09-22 re-probe: value / missing field / empty string all 200 — the
  // 2026-09-20 "must be passed back" 400 was NOT reproduced. v2.5 rows aligned 2026-09-22:
  // maxOutput 131_072 = **校验级**.
  // MiMo V2.6 series (2026-09-22 launch — three independent rows, each probed individually).
  // maxOutput 131_072 / tempRange [0, 1.5] = **校验级** (400 "at most 131072 completion tokens" /
  // "temperature must be within [0, 1.5]", per model); thinking = **实测** (bare request carries
  // reasoning_content; thinking.type disabled → rc gone ⇒ thinkApi "type" = measured face) and
  // multimodal = **实测** (8×8 pure-red PNG, pro / flash answered "Red"); context 1_000_000 = **官方口径**
  // (docs); reasoningEcho = **族沿用**.
  // effort（`reasoning_effort`）在三款 V2.6 = **无生效面**（**实测**：effort 被忽略——`none` / `medium` 均 rc 在场；
  // off 路径 = `thinking:{type:"disabled"}` ✓ rc=0）——medium 照发仅口径统一（batch-params-judge §1.2 / KD-32④）。
  ["mimo-v2.6-pro",     { context: 1_000_000, maxOutput: 131_072, thinking: true,  multimodal: true,  thinkApi: "type", reasoningEcho: "required", tempRange: [0, 1.5] }],
  // mimo-v2.6-flash: same row shape as pro — maxOutput 131_072 / tempRange [0, 1.5] = **校验级**,
  // thinking / multimodal = **实测**, context = **官方口径**, reasoningEcho = **族沿用**.
  ["mimo-v2.6-flash",   { context: 1_000_000, maxOutput: 131_072, thinking: true,  multimodal: true,  thinkApi: "type", reasoningEcho: "required", tempRange: [0, 1.5] }],
  // mimo-v2.6-pro-ultraspeed: same row shape — same grades as flash (**校验级** / **实测** /
  // **官方口径** / **族沿用**); image answer at a 64-token budget was truncated — "Red" at 512.
  ["mimo-v2.6-pro-ultraspeed", { context: 1_000_000, maxOutput: 131_072, thinking: true,  multimodal: true,  thinkApi: "type", reasoningEcho: "required", tempRange: [0, 1.5] }],
  // minimax-m3（小写前缀行——与上方 MiniMax-M3 行同值，同族两写法）：effort 同按**无生效面**处置
  // （**实测**：effort 被忽略；off 路径 = `thinking:{type:"disabled"}` ✓ rc=0——batch-params-judge §1.2 / KD-32④）。
  ["minimax-m3",        { context: 1_000_000, maxOutput: 128_000, thinking: true,  multimodal: true,  thinkApi: "type", thinkEnabledValue: "adaptive", tempRange: [0, 2], noUsageStream: true }],
  // MiniMax-M2.7（前缀行——覆盖标准档与 -highspeed · 2026-09-24 bench 名单批）：thinking = **实测**（裸请求 rc 在场）；off 路径 **未找到**
  // （`thinking:{type:"disabled"}` 不生效——如实，不声明 thinkApi）；effort 被忽略 ⇒ **无生效面**（枚举不声明；medium 照发仅口径统一）；
  // 尺寸 / noUsageStream = 本行**显式声明**（逐名官方口径未取证）；视觉面 = **未探**（不声明）。
  ["MiniMax-M2.7", { context: 256_000, maxOutput: 128_000, thinking: true, noUsageStream: true }],
  // Grok series (xAI — OpenAI-compatible)
  // grok-4.x: 500K context per xAI Grok 4.6 spec (corrected 2026-08; earlier entries said 1M)
  ["grok-4.6",          { context: 500_000,   maxOutput: 64_000,  thinking: false, multimodal: true, tempRange: [0, 2] }],
  ["grok-4.5",          { context: 500_000,   maxOutput: 64_000,  thinking: false, multimodal: true, tempRange: [0, 2] }],
  ["grok-4",            { context: 500_000,   maxOutput: 64_000,  thinking: false, multimodal: true, tempRange: [0, 2] }],
  ["grok-4-mini",       { context: 128_000,   maxOutput: 16_000,  thinking: false, tempRange: [0, 2] }],
  // Mistral series (OpenAI-compatible)
  ["mistral-large",     { context: 128_000,   maxOutput: 32_000,  thinking: false, multimodal: true, tempRange: [0, 2] }],
  ["codestral",         { context: 256_000,   maxOutput: 32_000,  thinking: false, tempRange: [0, 2] }],
  // Claude series (Anthropic)
  // GH#37（2026-12-07 批 open-issues-fix）：opus-5 / sonnet-5 原写 `thinking:false`，与上游实测相反——
  // 同一网关实测 `{type:"adaptive"}` 真思考（thinking_tokens sonnet 76 / opus 70、块带 signature），
  // `between_tools` 与 `enabled+budget_tokens` 均 200 但不思考。故 thinking 改真、开形 = adaptive
  // （`thinkApi:"type"` + `thinkEnabledValue:"adaptive"`，与 MiniMax-M3 同形），发送面单源 =
  // `provider/anthropic.mjs` 的 `resolveAnthropicThinking`。**不声明 reasoningEffortEnum**：
  // adaptive 由模型自决思考量，档位不调深度——给一份枚举等于给一个存了也永不生效的旋钮。
  // opus-4 / sonnet-4 / haiku 不动（其 adaptive 受理未探，不拿邻行猜）。
  ["claude-opus-5",     { context: 1_000_000, maxOutput: 128_000, thinking: true,  thinkApi: "type", thinkEnabledValue: "adaptive", multimodal: true, format: "anthropic" }],
  ["claude-sonnet-5",   { context: 1_000_000, maxOutput: 128_000, thinking: true,  thinkApi: "type", thinkEnabledValue: "adaptive", multimodal: true, format: "anthropic" }],
  ["claude-opus-4",     { context: 200_000,   maxOutput: 32_000,  thinking: false, multimodal: true, format: "anthropic" }],
  ["claude-sonnet-4",   { context: 200_000,   maxOutput: 32_000,  thinking: false, multimodal: true, format: "anthropic" }],
  ["claude-3.5-haiku",  { context: 200_000,   maxOutput: 8_192,   thinking: false, format: "anthropic" }],
  // claude-fable-5.1（2026-09-25 批 §14.2 #2-6 · §1.7.1 父侧交付）：**尺寸行**——context 1_000_000 / maxOutput 128_000
  // （多源网络转述级，本机无该渠道——行值 + 行注即标级）；thinking「always-on adaptive」= 弱源读数 ⇒ 零口径不落字段（§14.3）。
  ["claude-fable-5.1",  { context: 1_000_000, maxOutput: 128_000 }],
  // Gemini series (Google)
  // off 面（2026-12-01 批 google-thinking-off-form）：「有无 off 路径」与 wire 形态一律单源 `think-off.mjs`
  // 的 `thinkOffPath` / `googleThinkingOff`。这三行**未**声明 `thinkAlwaysOn`，也未取到 `thinkingBudget:0` 的
  // 读数（`gemini-2.5-pro` ∥ `gemini-3-pro` 在 2026-12-01 当期 key 下 404——不可达；`thinkingLevel:"none"`
  // 则一律 400）⇒ off 面 = **未探**，待可达时重测（现下它们会发 `thinkingBudget:0`）。
  ["gemini-3-pro",      { context: 1_000_000, maxOutput: 64_000,  thinking: true, multimodal: true, format: "google", noUsageStream: true }],
  ["gemini-2.5-pro",    { context: 2_000_000, maxOutput: 64_000,  thinking: true, multimodal: true, format: "google", noUsageStream: true }],
  ["gemini-2.5-flash",  { context: 1_000_000, maxOutput: 64_000,  thinking: true, multimodal: true, format: "google", noUsageStream: true }],
  // gemini-3.1-pro（2026-09-25 批 §14.2 #2-6 · §1.7.1 父侧交付）：**尺寸行**——context 1_048_576 / maxOutput 65_536（多源
  // 网络转述级，本机无该渠道——行值 + 行注即标级）；thinking「有·计入输出预算」= 弱源读数 ⇒ 零口径不落字段（§14.3）。
  // off 面 = **未探**（2026-12-01当期 key 下该模型 404）；`thinkingLevel:"none"` 在它上面同为 400。
  ["gemini-3.1-pro",    { context: 1_048_576, maxOutput: 65_536 }],
   // gemini-3.8-flash ∥ gemini-3.7-flash（2026-10-10 批 §18 · 台账 #1198）：官方逐档规格页实核（as-of 2026-10-10）——
   // 尺寸位（官方口径）：context 1_048_576 ∥ maxOutput 65_536；入 = 文/图/音/视、出 = 文（本表 multimodal = 图像面，§2.7——
   // 音/视仅行注承载）；思考恒开（thinking_level 受理 LOW/MEDIUM/HIGH、无关闭档；显式 MINIMAL ⇒ API 校验错——官方逐档页注）
   // ⇒ thinking + thinkAlwaysOn = 官方口径（§16.3 机制位）；机制位其余不声明（google 传输面实读——§18.3）。
   // **2026-12-01 实测补齐**（真实上游 ∥ 经代理 ∥ gemini-3.8-flash）：`thinkingLevel:"none"` ⇒ 400 INVALID_ARGUMENT
   // （枚举无 none）、`"low"`/`"high"` ⇒ 200、`"minimal"` ⇒ 400「not supported for this model」；
   // `thinkingBudget:0` ⇒ 200 但**不关闭**（缺省 158 thought token，budget:0 仍 34；开 includeThoughts 还回思考正文）
   // ⇒ thinkAlwaysOn 为真，且 off 形一律不发（wire 形态单源 = `think-off.mjs` 的 `googleThinkingOff`；
   // 「能否对用户宣称 OFF」不归它——归 `thinkOffPath`，单源 `MODEL-SPECS.md` §4）。
   // GA 2026-09-02（3.8）∥ 2026-08-13（3.7）；3.7 退役 2027-01-28（日程注）。
   ["gemini-3.8-flash",  { context: 1_048_576, maxOutput: 65_536, thinking: true, thinkAlwaysOn: true, multimodal: true }],
   ["gemini-3.7-flash",  { context: 1_048_576, maxOutput: 65_536, thinking: true, thinkAlwaysOn: true, multimodal: true }],
   // gemini-4-neon（2026-12-01 批 · google-thinking-off-form）：尺寸位 = **实测**（`GET /v1beta/models/gemini-4-neon`
   // 原文 `inputTokenLimit: 1048576` ∥ `outputTokenLimit: 65536`，同日同渠道）；thinking ∥ thinkAlwaysOn = **族沿用**
   // 3.8-flash 行（同传输面、同 off 形判据）；multimodal = **族沿用** 3.8-flash 行（图像面实测在该行，本行未单独探）。
   ["gemini-4-neon",     { context: 1_048_576, maxOutput: 65_536, thinking: true, thinkAlwaysOn: true, multimodal: true }],
  // Tencent Hunyuan (TokenHub — 聚合网关 `https://tokenhub.tencentmaas.com/v1`；批 2026-09-20-channel-onboarding)
  // hy3：thinking / thinkApi / effort 枚举 = **本渠道实测**——裸请求 reasoning_content 在场（tok=16），
  // `reasoning_effort:"none"` 即消失（实测唯一有效 off 路径）。枚举 = 七值**受理级探针**（七值全 200 受理；
  // 乱值 400 泛化拒收、服务端不列枚举——等级低于 seed 的「服务端真校验」，两族同值集但等级不混）；
  // 序 = 服务端原文序、首项 "none"，**禁按强度重排**（D-5）。multimodal：**不声明**——真值 32×32 纯红图
  // 答 "Unknown"（对照组明说不识图）⇒ 实测无视觉。尺寸位两级逐条标（AC-2）：maxOutput 128_000 =
  // **参考实配**（网关对 max_tokens 不硬拒 ⇒ 上限未证）；context 256_000 = **网络口径**（他仓/文档 256K，未本渠道实测）。
  ["hy3",               { context: 256_000, maxOutput: 128_000, thinking: true, thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh", "max"] }],
  // hy4-preview（在场实测：/models + 401；能力位**未探针**）——尺寸行：取值 = hy3 族**同族沿用**
  // （maxOutput 参考实配级取值 / context 网络口径；批次档 §1.2 未给该名尺寸行 ⇒ 上报清单 2，行注即标级）。
  ["hy4-preview",       { context: 256_000, maxOutput: 128_000 }],
  // Doubao Seed (Volcano Ark — `https://ark.cn-beijing.volces.com/api/v3`；批 2026-09-20-channel-onboarding)
  // 两档全针实测：裸请求 reasoning_content 在场（code tok=219 / lite tok=161）、`effort:"none"` 即消失 ⇒
  // thinking / thinkApi = 实测；枚举 = **服务端真校验级**（乱值 400 明列 invalid + 七档全 200）⇒ 七值即服务端值域；
  // maxOutput 131_072 = **实测**（262 144 → 400 "above maximum"）；context 256_000 = **官方口径**（官方 256K）
  // + **实测**下界 210K 输入受理（探至账号 429 停手）；multimodal = 实测（纯红图答 "Red"）。
  ["doubao-seed-2-0-code-preview-260215", { context: 256_000, maxOutput: 131_072, thinking: true, thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh", "max"], multimodal: true }],
  // seed-lite = 同族全针（批次档 §1.2 lite 行：思考 tok=161 / 视觉 "Red" / 上限 131 072 / echo 真名）——
  // context 同按 **官方口径** + **实测**下界标注；行独立（同值集 ≠ 同行：改一行不动另一行）。
  ["doubao-seed-2-0-lite-260428", { context: 256_000, maxOutput: 131_072, thinking: true, thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh", "max"], multimodal: true }],
  // doubao-seed-2-1 三档（火山方舟 · 2026-09-24 bench 名单批 · 三行同形）：thinking / thinkApi / 枚举 = **实测**
  // （裸请求 rc 在场；`reasoning_effort:"none"` → rc=0；七值全 200、乱值 400 泛化 ⇒ **受理级**——等级低于 2.0 行的
  // 「真校验」，同值集不混级）；context / maxOutput = **官方模型列表口径**（2026-10-26 实查：pro / lite 上下文 1024k、
  // turbo 256k；三行最大回答 256k）；旧值 context 256_000 / maxOutput 524_288 在档内无任何受理读数取证面，已退场。
  // **视觉面未探**（不声明——如实标级，不冒充实测）。
  ["doubao-seed-2-1-pro-260915",   { context: 1_024_000, maxOutput: 256_000, thinking: true, thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh", "max"] }],
  ["doubao-seed-2-1-turbo-260628", { context: 256_000,   maxOutput: 256_000, thinking: true, thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh", "max"] }],
  ["doubao-seed-2-1-lite-260915",  { context: 1_024_000, maxOutput: 256_000, thinking: true, thinkApi: "effort", reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh", "max"] }],
  // step-3.7-flash（StepFun · 2026-09-25 批 §14.2 #2-6 · §1.7.1 父侧交付）：**尺寸行**——context 262_144（多源 256K =
  // 网络转述级；渠道未激活——400 "product is not activated"）；maxOutput 未取到 ⇒ 零口径——取兜底值 32_000（与建行前
  // 生效值同值）；行键 = 裸名（渠道名录形 stepfun/step-3.7-flash——命名空间剥离同命中）。
  ["step-3.7-flash",    { context: 262_144, maxOutput: 32_000 }],
]
// 回落规格（`MODEL-SPECS.md` §3）：窗口 262_144 / 输出 32_000。窗口取 256K 不取 128K 的理由不对称——
// 常见输出预留 131,072 落在 128K 窗上算出负的输入窗口（128,000 − 131,072 < 0），回落因此连一条请求都发不出；
// 256K 让同一份预留仍留出输入窗口。
const DEFAULT_SPEC = { context: 262_144, maxOutput: 32_000 }

/** 查表规则（单源 = PROVIDER.md §5 规格 · 用户 2026-10-23 17:34 裁定「匹配 / 拆分以后的最后一段」）：
 *
 * 模型名匹配 = **末段唯一**：按 "/" 拆开只拿最后一段查表（单段名末段 = 自身），段内仍按前缀匹配
 * （`glm-5.3-flashx` 命中 `glm-5.3` 行）。完整名**不再先扫**——旧法把 `glm-5.3/zzz` 误判成
 * `glm-5.3`（1M 上下文 ⇒ 压缩永不触发 ⇒ 溢出）；新法取末段 `zzz` ⇒ 未命中 ⇒ DEFAULT_SPEC + 告警。
 * 聚合网关惯例 `vendor/model`（roapi/new-api/one-api/aiproxy）因此天然命中：`zhipu/glm-5.3` /
 * 链式 `qwen/ZHIPU/GLM-5.3` ⇒ `glm-5.3`。末段为空（`foo/`）⇒ 未命中（空串不做匹配）。 */
const warnedModels = new Set() // warn once per model name — spec lookup runs on every request (hot path)
// Pre-sorted once at module scope — spec lookup runs on every request (agent, provider core,
// context, auto-think, TUI rendering); re-sorting per call was wasteful.
const SORTED_SPECS = [...MODEL_SPECS].sort((a, b) => b[0].length - a[0].length)

/** Single table lookup shared by specForModel / specMatch — prefix match (case-insensitive) on the
 *  model's LAST "/"-segment only (末段唯一 · PROVIDER.md §5 规格). The full name is NOT scanned first:
 *  `glm-5.3/zzz` takes `zzz` and misses (the old full-name-first scan mis-hit `glm-5.3`).
 * 模型名匹配 = **末段唯一** ∪ **冒号边界**（fork 并集 · 2026-10-24）：末段切分的边界集 = "/" ∪ ":"——
 * realm 前缀（`cn:` ∕ `global:` ∕ `workbuddy:`）是命名空间非模型名段（`cn:deepseek-v4-flash` ⇒ `deepseek-v4-flash`
 * 命中内置行）；上游「末段唯一」的误命中守卫（`glm-5.3/zzz` ⇒ `zzz` 未命中）语义保持。
 * （本并集曾在 0.11.3∕0.11.4 合并重拼时被上游纯斜杠版覆盖丢失——0.12.1 合并批复原；锁面 =
 * `thincoder-core/test/model-specs.test.mjs`「L1 · 冒号 ∕ 斜杠 ∕ 多段前缀剥离命中内置表」。）
 *  Returns null on a miss (DEFAULT_SPEC is the caller-side fallback and is deliberately NOT
 *  returned here — `matched` needs the miss itself).
 *  非串 model（外端脏载 / 手工档）归一等价空串 ⇒ 未命中 ⇒ 调用侧 DEFAULT_SPEC（#638 查表全性：
 *  下游无类型门——`.toLowerCase` 只认串，非串归一后本函数恒 total，同 providerSpec 文档句）。 */
function lookupSpec(model) {
  const m = (typeof model === "string" ? model : "").toLowerCase()
  const cut = Math.max(m.lastIndexOf("/"), m.lastIndexOf(":"))
  const bare = cut >= 0 ? m.slice(cut + 1) : m   // 末段唯一；单段名 = 自身
  if (!bare) return null                             // 末段为空 ⇒ 未命中（空串不做前缀匹配）
  for (const [prefix, spec] of SORTED_SPECS) {
    if (bare.startsWith(prefix.toLowerCase())) return spec
  }
  return null
}

/** 命名空间前缀剥离的**边界候选**（2026-10-10 泛化——原「剥第一个 `/` 一次」）。
 *
 * 第三方 token 市场 / 反代聚合网关在模型名前加**路由前缀**，分隔符不止 `/`：
 *   - 斜杠族（roapi/new-api/one-api/aiproxy）：`zhipu/glm-5.3`、`openai/gpt-4o`
 *   - 冒号族（渠道聚合）：`cn:deepseek-v4-flash`、`global:glm-5.3`、`workbuddy:global:deepseek-v4.1-flash`
 *   - 多段混合：`cl/cline-free/deepseek-v4.1-flash`、`qdcn/qfmodel`
 * 剥离**只在 `:` ∕ `/` 边界**进行（不做任意位置的子串匹配——那样误命中面过大）：返回全名 +
 * 每个边界之后的剩余串，长者在先。kimi/kimi-k3 的显式 alias 行保留为文档锚（发送路径
 * provider.core isRouter 依赖含 "/" 判定），通用机制已覆盖同类。 */
function prefixCandidates(m) {
  const out = [m]
  for (let i = 0; i < m.length; i++) {
    if (m[i] === ":" || m[i] === "/") {
      const rest = m.slice(i + 1)
      if (rest) out.push(rest)
    }
  }
  return out
}

// ─── 用户覆写表（modelOverrides · 2026-10-10）───────────────────────────────────────────────
// 内置 MODEL_SPECS 是源码硬表，用户改不了；反代 ∕ 聚合网关还会带来表内没有的模型名（`cn:auto`、
// `global:gpt-5.4`、`qdcn/qfmodel`…）⇒ 一律落 DEFAULT_SPEC（256K ∕ 32K ∕ 无思考）。覆写表给用户
// 一条**不改源码**的自救路径。
//
// 装配方式 = 模块级单写者：`specForModel(model)` 是**无 config 入参的纯查表**（23 个消费方按此
// 调用），不能改签名 ⇒ 由 `loadConfig()` 在装载期 `setModelOverrides(...)` 注入（先例 =
// 本档 `warnedModels` Set ∕ `theme.mjs` 单写者）。键 = 模型 ID；亦按**前缀**命中（键 `cn:` 即
// 覆盖该渠道全部模型，键 `deepseek-v4.1-flash` 覆盖任何前缀包裹的同名模型）。
const OVERRIDE_INT_FIELDS = ["context", "maxOutput"]
const OVERRIDE_BOOL_FIELDS = ["thinking", "thinkAlwaysOn", "multimodal", "partialMode", "prefixMode", "noUsageStream"]
const OVERRIDE_STR_FIELDS = ["thinkApi", "thinkEnabledValue", "reasoningEcho", "format", "reasoningEffortDefault"]

/** 单条覆写清洗（纯函数）：可覆写叶白名单 + 逐叶类型判据；非法叶丢弃（不 throw——D-S1 软失败范式）。
 *  返回清洗后对象，零有效叶 ⇒ null（调用侧计一次警告）。 */
function sanitizeOverride(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  const out = {}
  for (const [k, v] of Object.entries(raw)) {
    if (OVERRIDE_INT_FIELDS.includes(k)) { if (Number.isInteger(v) && v > 0) out[k] = v; continue }
    if (OVERRIDE_BOOL_FIELDS.includes(k)) { if (typeof v === "boolean") out[k] = v; continue }
    if (OVERRIDE_STR_FIELDS.includes(k)) { if (typeof v === "string" && v.trim()) out[k] = v.trim(); continue }
    if (k === "reasoningEffortEnum") {
      if (Array.isArray(v)) {
        const vals = [...new Set(v.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim()))]
        if (vals.length) out[k] = vals
      }
      continue
    }
    if (k === "tempRange") {
      if (Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === "number" && Number.isFinite(x))) out[k] = [v[0], v[1]]
      continue
    }
  }
  return Object.keys(out).length ? out : null
}

let MODEL_OVERRIDES = Object.freeze({})
let warnedOverrides = false

/** 装配用户覆写表（`loadConfig` 单调用点）。键归一小写；非法条目整条丢弃 + 一次性警告。 */
export function setModelOverrides(table) {
  const clean = {}
  const dropped = []
  if (table && typeof table === "object" && !Array.isArray(table)) {
    for (const [key, val] of Object.entries(table)) {
      const k = typeof key === "string" ? key.trim().toLowerCase() : ""
      if (!k) continue
      const ov = sanitizeOverride(val)
      if (!ov) { dropped.push(key); continue }
      clean[k] = Object.freeze(ov)
    }
  }
  MODEL_OVERRIDES = Object.freeze(clean)
  if (dropped.length && !warnedOverrides) {
    warnedOverrides = true
    console.warn(`[config] modelOverrides: ${dropped.length} entr${dropped.length === 1 ? "y" : "ies"} ignored (no usable field — expected e.g. { "context": 1000000, "maxOutput": 384000, "thinking": true, "reasoningEffortEnum": ["low","high","max"] }): ${dropped.join(", ")}`)
  }
  return MODEL_OVERRIDES
}

/** 读面（端侧只读消费 ∕ 测试断言）。 */
export function getModelOverrides() { return MODEL_OVERRIDES }

/** 覆写命中：精确键 > 前缀键（长键优先）；候选亦逐边界剥离（`cn:glm-5.3` 可被 `glm-5.3` 键命中）。 */
function overrideFor(model) {
  const key = overrideKeyFor(model)
  return key === null ? null : MODEL_OVERRIDES[key]
}

/** 命中的覆写键（端侧「重置为默认」需知道该删哪个键；无覆写 ⇒ null）。与 `overrideFor` 同判据单源。 */
export function overrideKeyFor(model) {
  const m = (typeof model === "string" ? model : "").toLowerCase()
  if (!m) return null
  const keys = Object.keys(MODEL_OVERRIDES)
  if (keys.length === 0) return null
  if (MODEL_OVERRIDES[m]) return m
  const scan = (s) => {
    let best = null
    for (const k of keys) {
      if (s.startsWith(k) && (best === null || k.length > best.length)) best = k
    }
    return best
  }
  for (const cand of prefixCandidates(m)) {
    const k = scan(cand)
    if (k) return k
  }
  return null
}

/** 合成：内置表命中 ∕ 用户覆写命中（任一）⇒ 生效 spec + 来源；两者皆无 ⇒ null（调用侧落 DEFAULT_SPEC）。
 *  覆写与内置表合并 = 浅合并（覆写只写要改的叶——未写叶沿用内置值；内置未命中则沿用 DEFAULT_SPEC）。 */
function composeSpec(model) {
  const hit = lookupSpec(model)
  const ov = overrideFor(model)
  if (!hit && !ov) return null
  const base = hit ?? DEFAULT_SPEC
  return { spec: ov ? { ...base, ...ov } : base, source: ov ? "override" : "builtin" }
}

/** Unknown model: warn ONCE (not per request) so a typo'd ID or a missing alias surfaces
 *  instead of silently degrading to the 256K default (IK5VGJ). The dedupe set is shared by
 *  specForModel / specMatch (PROVIDER.md §5 规格). 已有覆写 ⇒ 不算未知（composeSpec 命中，不警告）。 */
function warnUnknownModel(model) {
  // 非串 model（脏载）归一空串 ⇒ 不警告（未登记 ≠ 拼错——不刷屏；#638 与 lookupSpec 同归一）
  const m = (typeof model === "string" ? model : "").toLowerCase()
  if (m && !warnedModels.has(m)) {
    warnedModels.add(m)
    warnConfig(`[config] model "${model}" not found in MODEL_SPECS — using default spec (256K context; output falls back to a quarter of the model window). Add a "modelOverrides" entry to ~/.thincoder/config.json (desktop: 设置 → 模型参数; CLI: /model → Model parameters) to set the real context window and reasoning levels.`)
  }
}

export function specForModel(model) {
  const r = composeSpec(model)
  if (r) return r.spec
  warnUnknownModel(model)
  return DEFAULT_SPEC
}

/** specMatch(model) → { spec, matched, source }（PROVIDER.md §5 规格——切换回显的来源判定）。
 *  `matched:false` = DEFAULT_SPEC 兜底（未知模型）；`source` = `"builtin"`（内置表命中）∕
 *  `"override"`（用户覆写命中）∕ `"default"`（兜底）——桌面「来源」徽标的判据。
 *  与 specForModel 共享同一合成实现（单次），specForModel 的返回形状与共享对象契约零改（热路径零变）。 */
export function specMatch(model) {
  const r = composeSpec(model)
  if (r) return { spec: r.spec, matched: true, source: r.source }
  warnUnknownModel(model)
  return { spec: DEFAULT_SPEC, matched: false, source: "default" }
}


export function formatContextK(tokens) {
  if (tokens >= 1_000_000) return `${Math.round(tokens / 1_048_576)}M`
  return `${Math.round(tokens / 1024)}K`
}

/** 人工声明上下文的展示串，**收 K**（`config.modelContext` 的存储单位）：`128` ⇒ `128K`、
 *  `1024` ⇒ `1M`。K→token 的展示换算**只此一处**（内部转 token 再交给 `formatContextK`）——三端读面
 *  把已声明原值直接交进来，不自己换算、不自己拼 K 串（PROVIDER.md §6「窗口解析链：五层」· R31④）。
 *  前提：`k` 是先过 `positiveInt` 的正整数（与读链同一谓词）——非法值本函数不复判。 */
export function formatDeclaredContextK(k) {
  return formatContextK(k * 1024)
}

// ─── 推理强度注册默认档（端差面上提 · 2026-10-10）────────────────────────────────────────────
// 原 = VSC 端差表 `thincoder-vscode/src/specs.mjs` `EFFORT_DEFAULT_PREFIXES`（CORE-UNIFICATION
// §2.13.4 #143「端侧自有」裁定）。桌面与 CLI 无此表 ⇒ 有档位枚举但无默认档时，思考强度钮恒显中性
// `"—"`（render-core `effortSelection` 的 `registeredDefault` 恒 undefined）——本表上提进核后三端
// 同源，VSC 端差表退场改为转口本函数。
const EFFORT_DEFAULT_PREFIXES = [
  ["deepseek-v4-flash-vision-exp", "high"],
  ["deepseek-v4-flash", "high"],
  // deepseek-v4.1-flash：与 `deepseek-v4-flash` 同物（`MODEL_SPECS` 行注明 —— V4.1-Flash 的 qwen-plan
  // 渠道名），`.1` ≠ `-` ⇒ 原表前缀不覆盖 ⇒ 单独立行（族默认档同 `high`）。2026-10-10 补。
  ["deepseek-v4.1-flash", "high"],
  ["deepseek-flash", "high"],
  ["deepseek-v4-pro", "high"],
  ["kimi", "max"],
  ["k3-256k", "high"],
  ["k3", "max"],
  ["glm-5", "max"],
  ["qwen3.7-max", "xhigh"],
  ["qwen3.8-max", "xhigh"],
  ["qwen3.7-flash", "high"],
  ["qwen3.8-flash", "high"],
  ["qwen3.8-omni-flash", "high"],
  ["qwen3.8-27b", "high"],
  ["qwen3.6-flash", "high"],
  ["qwen3.6-plus", "high"],
  ["qwen3.6-max-preview", "high"],
  ["qwen3.6-27b", "high"],
  ["qwen3.6-35b-a3b", "high"],
]

/** 注册默认档（最长前缀优先；用户覆写 `reasoningEffortDefault` 优先于内置表）。未命中 ⇒ undefined
 *  （端侧落占位「—」——不取枚举首项回落：effort 型族首项 = `none` ⇒ 换模型即静默关思考）。 */
export function effortDefaultFor(model) {
  const m = (typeof model === "string" ? model : "").toLowerCase()
  if (!m) return undefined
  const ov = overrideFor(model)?.reasoningEffortDefault
  if (ov !== undefined) return ov
  const scan = (s) => {
    let best = null
    for (const [prefix, value] of EFFORT_DEFAULT_PREFIXES) {
      if (s.startsWith(prefix) && (best === null || prefix.length > best[0].length)) best = [prefix, value]
    }
    return best ? best[1] : undefined
  }
  for (const cand of prefixCandidates(m)) {
    const hit = scan(cand)
    if (hit !== undefined) return hit
  }
  return undefined
}

/**
 * providerSpec(provider) — spec with the context resolution chain (PROVIDER.md §6「窗口解析链：五层」).
 * `providerSpecResolution` = the single traversal; `providerSpec` = `resolution.spec`.
 *
 * Chain (first available wins) — 单位差只在这里乘一次，且**解析乘点**全仓唯一（本函数内 L1；
 * 展示面的另一次在 `formatDeclaredContextK`，不回写解析值）：
 *   L1 `config.modelContext[模型]`（人工声明，K）→ ×1024
 *   L1.5 fork `modelOverrides[模型].context`（覆写，token）→ 不乘（fork 增层——见下）
 *   L1b 服务端实测（越窗 400 报文里的 `maximum context length is N`，token）→ 不乘
 *   L2 `/models` 自报（三字段任一，token）            → 不乘
 *   L3 `MODEL_SPECS` 静态表（token）                  → 不乘
 *   L4 `DEFAULT_SPEC`（256K，token）                  → 不乘
 *
 * 旧键 `providers[].context`（渠道级 K 覆盖）已于 2026-11-29 退役（用户裁定）：它不再是本链的一层，
 * 代码里不留读取面。仍写在配置文件里的该键静默忽略——要声明窗口请用 `config.modelContext`。
 *
 * 量级守卫（R32）：L1 的 K 值换算后 > 静态表 ×4（表无行时 = 4 × 256K）⇒ 照用 + 告警一次，
 * 不截断、不拒写——与 L1b ∥ L2 的 4× 守卫对称。守卫住在核里：值可能来自手改 JSON（不经任何界面），
 * 端上守不到；手改 ∥ CLI ∥ VSC ∥ 桌面四条来源在这里同判。
 *
 * 同步纯函数、零 IO：L1b ∥ L2 读 `model-context.mjs` 的模块级只读缓存（L1b 写面在越窗 400 报文落地时、L2 在 listModels
 * 成功拉取时），未命中即落下一层——providerSpec 在请求热路径上（每请求算预算），async 等于把 IO 塞进请求路径。
 *
 * Returns a COPY ({ ...spec, context }) when L1 / L1b / L2 supplies the window — the shared spec
 * object from SORTED_SPECS ∥ DEFAULT_SPEC must never be mutated, or the override would leak across
 * providers (T-C1). No L1 / L1.5 / L1b / L2 value ⇒ the shared spec object itself (zero-copy hot path).
 * `maxOutput` 仍取静态表 ∥ `DEFAULT_SPEC` ∥ fork 覆写叶，自报输出值不覆盖它；输出预留链见 `window-policy.mjs`
 * 的 `outputReserve`（`CONTEXT-COMPACTION.md` §2.2.3）。
 *
 * `matched` = `spec.maxOutput` 可信（静态表命中 ∥ fork 覆写表声明了 `maxOutput`；`false` ⇒ `spec` 是 `DEFAULT_SPEC`）。
 * 输出预留的兜底分支读它：静态表没有该模型且覆写未声明输出上限时改取「模型窗口 ÷ 4」（同档 §2.2.3）。
 *
 * `source` 闭集六值（`windowSource` 的唯一来源，不并类）：`modelContext` ∥ `override`（fork 模型级覆写——
 * 层序 = L1 `modelContext` > **L1.5 覆写 `context` 叶** > L1b `observed` > L2 自报 > L3 静态表 > L4 兜底；
 * 覆写的其余叶〔`maxOutput` ∥ `thinking` ∥ `reasoningEffortEnum` …〕不占层位——浅合并进每一层的生效 spec）∥
 * `observed` ∥ `list` ∥ `spec` ∥ `default`。
 * `observed` = 服务端在越窗 400 报文里自报的窗口（`provider/errors.mjs` 的 `observedContextFromText`
 * 解析、`model-context.mjs` 的 `recordObservedContext` 落地）——服务端只在报错里说真话，不取这个数，
 * 压缩线就按静态表立在服务端不接受的位置（2026-12-07 自建 vLLM 事故）。
 * `warnUnknownModel` 只在链落到 L3/L4 时触发（L1 / L1.5 / L1b / L2 供值时 256K 告警为假；已有覆写 ⇒ 不算未知，不警告）。
 * `settings` = 整份 config（读 `modelContext`）；人工声明住设置层顶层，不随渠道条目走
 * （用户 2026-12-03 裁定）——L1 因此由调用方经本参传入，不再从 provider 条目上读。
 */
export function providerSpecResolution(provider, settings) {
  const model = provider?.model ?? ""
  const hit = lookupSpec(model)
  const table = hit ?? DEFAULT_SPEC
  // fork · 模型级覆写（modelOverrides）：叶浅合并进生效 spec（覆写只写要改的叶——未写叶沿用表值 ∕ DEFAULT_SPEC）。
  // 上游 2026-12-03 收正后 `requestBudget` 只认本函数那一份 spec（调用方传入的 spec 不再参与取值）⇒ 覆写的
  // maxOutput 等叶必须从这里带出，否则覆写表在预算面上静默失效。各层守卫的基线仍取**表值**（`table.context`）。
  const ovEntry = overrideFor(model)
  const base = ovEntry ? { ...table, ...ovEntry } : table
  // `matched` = `spec.maxOutput` 可信（静态表命中 ∥ 覆写表声明了 maxOutput）——输出预留的兜底分支读它：
  // 两者皆无 ⇒ 改取「模型窗口 ÷ 4」（同档 §2.2.3）。
  const matched = hit !== null || (Number.isInteger(ovEntry?.maxOutput) && ovEntry.maxOutput > 0)
  // L1 — 人工声明（按模型，K 单位）。**解析面的 ×1024 只出现在这一处换算上**（L2 起是 token，不乘）
  // ——加第二个解析乘点 = 下一次单位事故。（展示面的 K→token 换算另在 `formatDeclaredContextK`，只出词、不回写解析值。）
  const manualK = manualContextK(provider, settings)
  if (manualK !== null) {
    // R32 — 人工声明的量级守卫（与 L2 的守卫对称）：换算后 > 静态表 ×4 ⇒ 照用 + 告警一次，
    // **不截断、不拒写**（异常值也可能为真；截断 = 静默改写真事实）。守卫住核——值可能来自手改 JSON
    // （不经任何界面），端上守不到；四条来源（手改 / CLI / VSC / 桌面）在这里同判。去重键 = 渠道 + 模型 + K 值。
    const declaredTokens = manualK * 1024
    if (declaredTokens > table.context * 4) {
      warnContextOnce(
        `declared-over-4x\0${provider?.name ?? ""}\0${model}\0${manualK}`,
        `[config] model "${model}" on provider "${provider?.name ?? ""}" declares context ${manualK}K (= ${declaredTokens} tokens), over 4x the spec value ${table.context} — using the declared value as-is (not truncated)`,
      )
    }
    return { spec: { ...base, context: declaredTokens }, source: "modelContext", matched }
  }
  // L1.5 — fork 模型级覆写：context 叶在场 ⇒ 用之（源 = "override"）。层序 = L1（modelContext）> 本层 > L1b（observed）> L2（list）> spec ∕ default。
  if (ovEntry && Number.isInteger(ovEntry.context) && ovEntry.context > 0) {
    const declaredTokens = ovEntry.context
    if (declaredTokens > table.context * 4) {
      warnContextOnce(
        `override-over-4x\0${provider?.name ?? ""}\0${model}\0${declaredTokens}`,
        `[config] model "${model}" (modelOverrides key "${overrideKeyFor(model)}") declares context ${declaredTokens}, over 4x the spec value ${table.context} — using the declared value as-is (not truncated)`,
      )
    }
    return { spec: { ...base, context: declaredTokens }, source: "override", matched }
  }
  // L1b — 服务端实测（400 越窗报文里的 `maximum context length is N`）。排在人工声明与模型覆写之后、列表自报之前：
  // 400 是针对**真实请求**的拒绝，比 `/models` 的宣言更贴近事实；L1 / L1.5 是用户明确声明，仍最高。
  // 未实测 ⇒ 落下一层，行为与本层不存在时逐位相同。
  const observedTokens = observedContextTokens(provider)
  if (observedTokens !== null) {
    // R34 — 与 L1 ∥ L2 同构的量级守卫：服务端报了一个离谱的大值（网关写错上游窗口）时，
    // 照用不截断，但要留一行——否则下一次排查只看得见「窗口莫名变成 N×」，不知道谁写的。
    if (observedTokens > table.context * 4) {
      warnContextOnce(
        `observed-over-4x\0${provider?.name ?? ""}\0${model}\0${observedTokens}`,
        `[provider] server reported context ${observedTokens} tokens for "${model}" on "${provider?.name ?? ""}", over 4x the spec value ${table.context} — using the reported value as-is (not truncated)`,
      )
    }
    return { spec: { ...base, context: observedTokens }, source: "observed", matched }
  }
  // L2 — 列表自报（token，不乘）；异常大值照用 + 告警一次（R27——截断 = 静默改写真事实）
  const listedTokens = listedContextTokens(provider)
  if (listedTokens !== null) {
    const staticValue = table.context
    if (listedTokens > staticValue * 4) {
      const endpoint = String(provider?.baseURL ?? "").replace(/\/+$/, "")
      warnContextOnce(
        `listed-over-4x\0${endpoint}\0${model}\0${listedTokens}`,
        `[config] model "${model}" on ${endpoint} reports context ${listedTokens}, over 4x the spec value ${staticValue} — using the reported value as-is (not truncated)`,
      )
    }
    return { spec: { ...base, context: listedTokens }, source: "list", matched }
  }
  // L3 — 静态表命中；L4 — DEFAULT_SPEC 兜底（未知模型告警只在这里；已有覆写 ⇒ 不算未知——与 composeSpec 同判）
  if (hit) return { spec: base, source: "spec", matched }
  if (ovEntry === null) warnUnknownModel(model)
  return { spec: base, source: "default", matched }
}

export function providerSpec(provider, settings) {
  return providerSpecResolution(provider, settings).spec
}

/**
 * assistantEchoMessage(response, spec, thinkingMode) — the tool-round assistant message pushed onto the
 * machine line (D-CC22, #109 — live-push face of the echo-safety family; single construction
 * point, CONTEXT-COMPACTION.md §6.10 #9). 机制正文 = `docs/core/design/AGENT-LOOP.md` §5.4。
 *
 * 取值次序固定，第三参只参与「手里没有原文」那一支：
 *  - `reasoningEcho:"required"` 族（deepseek / kimi / mimo / qwen4-35b-a3b）握着非空 `response.reasoning` ⇒ 逐字带上
 *    `reasoning_content`，其值就是那串原文，不改写——**不因 `thinkingMode === false` 省键**（关闭标记不保证
 *    服务端没有思考，丢掉手里已有的原文会让带 `tools` 的下一轮缺回声）；
 *  - 同族没有非空原文且 `thinkingMode === true` ⇒ **写空串**并写 `echo:missing` 留痕事件（provider、model、
 *    toolCount），不抛错（#2645 降级、#2647 改正写法）。服务端拒的是缺键，空串是合法的「没有原文」编码：
 *    真机读数——同一具 39 条失败请求体只把缺失的键补成空串即 200，键缺失则 400；
 *  - 同族没有非空原文且 `thinkingMode === false` ⇒ 不带该键、不抛错——需求 §7「非思考模式下服务端不返回该字段，
 *    此时不带它，不算缺陷」；
 *  - `optional` ∥ 未声明的族（含 `spec` 为 `null` 与 DEFAULT_SPEC）⇒ 不带该键。
 *
 * 边界（无默认值）：`response` 未传 ⇒ 点名报错；`spec` 未传（`undefined`）⇒ 点名报错；`thinkingMode`
 * 未传 ∥ 非布尔 ⇒ 各自点名报错。`spec` 传 `null` 是合法的「未声明族」值——服务端 live 工具轮在名字不可解
 * ∥ 缺核时回落的正是它，不带该键、不抛错。`thinkingMode` 由 `isThinkingRequest(modelParams, spec)` 算出
 * （`thincoder-core/think-off.mjs`，经 `config.mjs` 转口）；本函数不重算模式。
 * `response.toolCalls` 为空 ⇒ 入口报错并点名 `toolCalls`：工具轮消息必须带工具调用，不写成 `tool_calls: []`。
 * 纯文本轮走同档的 `assistantTextMessage`，回声键的取值次序与边界与之逐条相同。
 *
 * 思考签名（PROVIDER.md §10 图像与签名）：`tool_calls[].extra_content` 在场才带（缺 ⇒ 键不存在——无签名上游键集逐字不变）。
 *
 * 调用点：`thincoder-core/agent/turn-loop.mjs`（主循环）· `thincoder-core/advisor/loop.mjs`（评审镜像）·
 * `bench/lib/client.mjs`（bench 客户端）——各自解析自己的 spec 面、
 * 各自算好自己的模式；服务端 live 工具轮 = `thincoder-server/src/agent/chat-compact.mjs` 的 `assistantTurnOf`
 * （动载后调用）；VSC 转口 `thincoder-vscode/src/specs.mjs` 的 `providerSpec` ∕ `assistantEchoMessage` 再导出
 * （本仓零调用点）。
 */
export function assistantEchoMessage(response, spec, thinkingMode, provider = null) {
  if (response === undefined || response === null) throw new Error("assistantEchoMessage: response is required — 工具轮消息由调用方手里那次响应构造，本函数不替调用方补默认")
  if (spec === undefined) throw new Error("assistantEchoMessage: spec is required — 传该族的规格（未声明的族传 null），本函数不替调用方补默认")
  if (thinkingMode === undefined) throw new Error("assistantEchoMessage: thinkingMode is required — 传 isThinkingRequest(modelParams, spec) 的结果，本函数不替调用方补默认")
  if (typeof thinkingMode !== "boolean") throw new Error(`assistantEchoMessage: thinkingMode must be a boolean — 收到 ${typeof thinkingMode}`)
  const toolCalls = Array.isArray(response.toolCalls) ? response.toolCalls : []
  if (toolCalls.length === 0) throw new Error("assistantEchoMessage: toolCalls is empty — 工具轮消息必须带工具调用；纯文本轮不经本函数构造，也不写 tool_calls: []")
  const msg = {
    role: "assistant",
    content: response.content || null,
    tool_calls: toolCalls.map((tc) => ({
      id: tc.id, type: "function",
      function: { name: tc.name, arguments: tc.arguments },
      ...(tc.extra_content ? { extra_content: tc.extra_content } : {}),
    })),
  }
  if (spec?.reasoningEcho === "required") {
    const echo = response.reasoning
    if (typeof echo === "string" && echo !== "") {
      msg.reasoning_content = echo
    } else if (thinkingMode) {
      // 思考模式下服务端没给回声：写空串 + 留痕，不抛错（#2645 降级、#2647 把省键改成空串）。
      // 服务端拒的是缺键；空串是合法的「没有原文」编码（真机：补键 200、缺键 400）。
      msg.reasoning_content = ""
      logEvent("echo:missing", { provider: provider?.name ?? undefined, model: provider?.model ?? undefined, toolCount: toolCalls.length, thinkingMode })
    }
  }
  return msg
}

/**
 * assistantTextMessage(response, spec, thinkingMode, provider) — 纯文本轮的 assistant 消息（无工具调用）。
 *
 * 与 `assistantEchoMessage` 同住一个取值次序：有非空 `response.reasoning` 就逐字带上；`required` 族、
 * `thinkingMode` 为真而无原文时写空串并留痕；其余情形不带该键。差别只有一条——不带 `tool_calls`。
 * 机制正文 = `docs/core/design/AGENT-LOOP.md` §5.4（写面是回声键的源头）。
 *
 * 边界同档：`response` ∥ `spec` ∥ `thinkingMode` 缺一在入口点名报错；`spec` 传 `null` 是合法的「未声明族」。
 */
export function assistantTextMessage(response, spec, thinkingMode, provider = null) {
  if (response === undefined || response === null) throw new Error("assistantTextMessage: response is required — 消息由调用方手里那次响应构造，本函数不替调用方补默认")
  if (spec === undefined) throw new Error("assistantTextMessage: spec is required — 传该族的规格（未声明的族传 null），本函数不替调用方补默认")
  if (thinkingMode === undefined) throw new Error("assistantTextMessage: thinkingMode is required — 传 isThinkingRequest(modelParams, spec) 的结果，本函数不替调用方补默认")
  if (typeof thinkingMode !== "boolean") throw new Error(`assistantTextMessage: thinkingMode must be a boolean — 收到 ${typeof thinkingMode}`)
  const msg = { role: "assistant", content: response.content || null }
  if (spec?.reasoningEcho === "required") {
    const echo = response.reasoning
    if (typeof echo === "string" && echo !== "") {
      msg.reasoning_content = echo
    } else if (thinkingMode) {
      msg.reasoning_content = ""
      logEvent("echo:missing", { provider: provider?.name ?? undefined, model: provider?.model ?? undefined, toolCount: 0, thinkingMode })
    }
  }
  return msg
}
