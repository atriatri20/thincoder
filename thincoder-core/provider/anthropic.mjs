/**
 * provider/anthropic.mjs — Anthropic Messages API (Claude)
 * Endpoint: POST https://api.anthropic.com/v1/messages
 * Docs: https://docs.anthropic.com/en/api/messages
 */

import { specForModel, requestBudget, policyBudget } from "../config.mjs"
import { proxyFetch } from "../proxy.mjs"
import { withUserAgent } from "../client-identity.mjs"
import { requestWithRetry } from "./retry.mjs"
import { effectiveFetchTimeoutMs, effectiveBodyIdleMs } from "./core.mjs"
import { assertPromptFits } from "./errors.mjs"
import { abortError, isUserInterrupt, markInterrupted } from "../abort-provenance.mjs"
// 推理回声的可空表示与累加（设计 = `docs/core/design/AGENT-LOOP.md` §5.4）——四条 transport 同一口径。
import { appendReasoning } from "./reasoning-echo.mjs"

const ANTHROPIC_VERSION = "2023-06-01"

/** OpenAI 语义 tool_choice → Anthropic tool_choice（2026-08-31 能力层）。
 *  传入值形态：undefined | "auto" | "required" | "none" | {type:"function",function:{name}} */
function mapToolChoice(choice) {
  if (choice === "auto") return { type: "auto" }
  if (choice === "required") return { type: "any" }
  if (choice === "none") return { type: "none" }
  if (choice && typeof choice === "object" && choice.function?.name) return { type: "tool", name: choice.function.name }
  throw new Error(`Invalid tool_choice for Anthropic format: ${JSON.stringify(choice).slice(0, 120)}`)
}


/** Convert OpenAI-format tools to Anthropic format */
export function normalizeTools(tools) {
  return (tools || []).map((t) => ({
    name: t.function.name,
    description: t.function.description || "",
    input_schema: t.function.parameters || { type: "object", properties: {} },
  }))
}

// PROVIDER.md §2.1 四条 transport 的请求形制 常量：告警码唯一发射点 = R7 分支；占位文案由批内单测逐字锁定。
const TOOL_ARGS_MALFORMED = "anthropic-tool-args-malformed"
const CONTINUED_HISTORY_TEXT = "[conversation continued from the history below]"
const EMPTY_TOOL_RESULT = "(no output)"
const RAW_ARGS_EXCERPT = 80

/** R6 ∥ R7：OpenAI 形 `arguments` → Anthropic `input`。
 *  缺 ∥ 空串 ∥ null ⇒ `{}`（R6，无告警）；非法 JSON ∥ 解析结果非普通对象 ⇒ `{}` + 告警（R7）。
 *  不抛：历史是持久的，抛错会让该会话此后每轮必死；真实结果仍在 tool_result 里（D-PR42）。 */
function toolInputOf(raw, toolName, warnings) {
  if (raw == null || raw === "") return {}
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    parsed = undefined
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    warnings.push({
      name: TOOL_ARGS_MALFORMED,
      message: `tool "${toolName}" arguments are not a JSON object — input sent as {} (raw: ${String(raw).slice(0, RAW_ARGS_EXCERPT)})`,
    })
    return {}
  }
  return parsed
}

/** R12：`image_url` part → Anthropic image 块（data URL ⇒ base64 source；其余 ⇒ url source）。 */
function imageBlockOf(part) {
  const url = part.image_url?.url || ""
  const data = url.match(/^data:([^;,]+);base64,(.*)$/s)
  if (data) return { type: "image", source: { type: "base64", media_type: data[1], data: data[2] } }
  return { type: "image", source: { type: "url", url } }
}

/** R2–R5 ∥ R12 ∥ 表外默认：单个 OpenAI part → Anthropic 块。 */
function blockOfPart(part) {
  if (!part || typeof part !== "object") return null
  if (part.type === "text") return { type: "text", text: part.text }
  if (part.type === "image_url") return imageBlockOf(part)
  // 表外默认：未列出的 part 类型原样直通（上游按类型拒收 = 显式失败），本层不静默丢弃
  return { ...part }
}

/** R8：tool 消息的 `content` → tool_result 内容；空 ∥ 缺失 ⇒ 占位（`record-results.mjs` 的 `pushReal` 原样推，无 stdout 的成功调用 = ""）。 */
function toolResultText(content) {
  if (typeof content === "string") return content === "" ? EMPTY_TOOL_RESULT : content
  if (content == null) return EMPTY_TOOL_RESULT
  return content // 表外（本仓只产出字符串）：原样透传，由上游显式判收
}

/** R8 ∥ R9 ∥ R10：user 消息内 `tool_result` 恒在其它块之前（官方约束，§6.27 R8）。 */
function toolResultsFirst(blocks) {
  if (!blocks.some((b) => b.type === "tool_result")) return blocks
  return [...blocks.filter((b) => b.type === "tool_result"), ...blocks.filter((b) => b.type !== "tool_result")]
}

/**
 * PROVIDER.md §2.1 四条 transport 的请求形制：OpenAI 形态会话历史 → Anthropic Messages API 形态（纯函数）。
 * 返回 `{ messages, warnings }`（I5 ∥ I6）；入参零写——历史是四条通道共用的持久表示。
 * system 已由 `chat()` 抽到顶层（R1），本函数只处理其余消息。
 */
export function convertMessages(messages) {
  const out = []
  const warnings = []
  const push = (role, blocks) => {
    if (blocks.length === 0) return // R13：空块消息丢弃（上游拒收空 content 数组——I3）
    const ordered = role === "user" ? toolResultsFirst(blocks) : blocks
    const last = out[out.length - 1]
    if (last && last.role === role) {
      // R10：转换后相邻同 role 合并，块按原序拼接（user 侧 tool_result 仍恒在前）
      last.content = role === "user" ? toolResultsFirst([...last.content, ...ordered]) : [...last.content, ...ordered]
      return
    }
    out.push({ role, content: ordered })
  }

  for (const m of messages) {
    if (!m || typeof m !== "object") continue
    if (m.role === "system") continue // R1：system 由 chat() 抽到顶层，永不进 messages
    if (m.role === "tool") {
      // R8 ∥ R9：tool 消息 ⇒ 含 tool_result 块的 user 消息（连续多条经 push 的合并自然并入同一条）
      push("user", [{ type: "tool_result", tool_use_id: m.tool_call_id, content: toolResultText(m.content) }])
      continue
    }
    const blocks = []
    if (typeof m.content === "string") {
      if (m.content !== "") blocks.push({ type: "text", text: m.content }) // R13：空串 ⇒ 零块
    } else if (Array.isArray(m.content)) {
      for (const part of m.content) {
        const block = blockOfPart(part)
        if (block) blocks.push(block)
      }
    }
    if (m.role === "assistant") {
      // R5：tool_calls 追加 tool_use 块；文本块在前、tool_use 块在后
      for (const tc of m.tool_calls ?? []) {
        if (!tc || typeof tc !== "object") continue
        blocks.push({
          type: "tool_use",
          id: tc.id,
          name: tc.function?.name,
          input: toolInputOf(tc.function?.arguments, tc.function?.name, warnings),
        })
      }
    }
    // user ∥ 未列出的 role：按 user 收口（出口 role 只允许 user/assistant——I1）
    push(m.role === "assistant" ? "assistant" : "user", blocks)
  }

  // R11：首条须 user（精简历史可 assistant 开头）；全空输入不造占位消息（I1）
  if (out.length > 0 && out[0].role !== "user") {
    out.unshift({ role: "user", content: [{ type: "text", text: CONTINUED_HISTORY_TEXT }] })
  }
  return { messages: out, warnings }
}

/** GH#37：Anthropic 思考载荷。上游实测（GitHub issue #37 附读数，同一网关 claude-sonnet-5-5 / opus-5-5）：
 *  `{type:"adaptive"}` ⇒ 真思考（thinking_tokens sonnet 76 / opus 70，块带 signature）；
 *  `{type:"between_tools"}` ⇒ 200 但 thinking_tokens=0（静默不思考）；
 *  `{type:"enabled", budget_tokens:N}` ⇒ 200 但 budget 被忽略、thinking_tokens=0。
 *  ⇒ 唯一可用表达是 adaptive，且它与非默认 temperature 互斥（同请求 400
 *  「does not support non-default temperature」）——故发它时必须删 temperature。
 *  判据：显式关（`thinking === null` ∥ `{type:"disabled"}`）⇒ 不发；档位非空且非 "none" ⇒ adaptive；
 *  其余 ⇒ 不发（Anthropic 缺省即不思考，不发就是关）。adaptive 由模型自决思考量，档位不调深度。 */
export function resolveAnthropicThinking(modelParams) {
  if (modelParams?.thinking === null) return null
  const thinkType = modelParams?.thinking?.type
  if (thinkType === "disabled") return null
  // 三条写面的「开」标记落在**不同字段**上（评审 #3 逐条核过原文）：CLI `/think on` 同时写
  // `thinking:{type:"adaptive"}` 与 `reasoningEffort:"high"`；ACP 的 `applyConfigOption` 在
  // `case "thinking"` 只写 `thinking:{type:spec.thinkEnabledValue}`；VSC 的 `resolveReasoningMode("enabled")`
  // 非 effort 族同样只写 thinking。只认 effort 会让后两条写面一个思考字段都不发 —— UI 显 ON、服务端不思考，
  // 正是 GH#37 的原样复现。故任何非 "disabled" 的 type 值也算开：adaptive 是 Anthropic 唯一可用的开形。
  if (typeof thinkType === "string" && thinkType !== "") return { type: "adaptive" }
  const effort = modelParams?.reasoningEffort
  if (typeof effort !== "string" || effort.trim() === "" || effort === "none") return null
  return { type: "adaptive" }
}

/** GH#36：Anthropic prompt caching 断点（官方上限 4 个）。断点落在「稳定前缀的末尾」：
 *  tools 末项与最后两条消息的末块。实测（issue 附，同一 3527 token 前缀连发两次）：
 *  不带断点两次 input 均 3527、cache_read 恒 0；带断点第 2 次 input 16、cache_read 3511。
 *  **不动 system**：它的线上形态是字符串，改成块数组只为多挂一个断点，却改变了请求体的既有形状
 *  （既有集成断言 `body.system` 是 persona 文本）；而 Anthropic 的断点语义是「到此为止的前缀」——
 *  tools 末项那一个断点已经把 system 与 tools 一起覆盖，少标一个不损失缓存范围。
 *  不加开关：cache_control 是 Anthropic 正式特性；前缀不足 1024 token 时上游不缓存也不加收
 *  （短会话零代价），而不发断点让长会话按 7–8 倍全价重发历史。就地改写并返回同一个 body。 */
export function applyCacheBreakpoints(body) {
  const ephemeral = () => ({ type: "ephemeral" })
  if (Array.isArray(body.tools) && body.tools.length > 0) body.tools[body.tools.length - 1].cache_control = ephemeral()
  const msgs = Array.isArray(body.messages) ? body.messages : []
  for (const msg of msgs.slice(-2)) {
    if (typeof msg.content === "string") msg.content = [{ type: "text", text: msg.content }]
    if (Array.isArray(msg.content) && msg.content.length > 0) msg.content[msg.content.length - 1].cache_control = ephemeral()
  }
  return body
}

/** Build and send an Anthropic chat request. Returns the same shape as core.mjs chat.
 *  2026-08-31 会诊 #6：接入 rateGate/recordRate + 429 Retry-After 单次重试
 *  （原实现完全绕过 TPM/RPM 闸门与记账——用户配了 tpm 以为受控实际不受控）。
 *  注：5xx/网络退避重试未与 OpenAI 格式对齐（三 transport 共用那步工作量大，见报告）。 */
export async function chat(provider, { messages, tools, onToken, onReasoning, onWait, signal, toolChoice, parallelToolCalls, logCtx, measuredPrompt, reserveTokens, modelParams, settings }) {
  // Extract system message(s) — Anthropic uses top-level `system` field
  const systemMessages = []
  const chatMessages = []
  for (const m of messages) {
    if (m.role === "system") {
      systemMessages.push(typeof m.content === "string" ? m.content : JSON.stringify(m.content))
    } else {
      chatMessages.push(m)
    }
  }

  // PROVIDER.md §2.1：OpenAI 形态历史 → Messages API 形态（system 抽离之后、请求体组装之前）
  const { messages: adaptedMessages, warnings } = convertMessages(chatMessages)

  const spec = specForModel(provider.model)
  // §2.2 发送面：只读 maxTokens（输出合同）——请求体与发送前净判共用这一个对象，不各算一套。
  const budget = requestBudget(provider, undefined, reserveTokens, settings)
  const body = {
    model: provider.model,
    messages: adaptedMessages,
    stream: true,
    // §6.17 发送面同源：anthropic 恒发 max_tokens（显式 ?? 规格 maxOutput——原第三级兜底不可达已随本批删净，
    // §6.17「装配面不留第二算式」）
    max_tokens: budget.maxTokens,
  }
  if (systemMessages.length > 0) body.system = systemMessages.join("\n\n")
  if (tools?.length) body.tools = tools
  // 2026-08-31：tool_choice 能力层——OpenAI 语义映射到 Anthropic tool_choice
  // （auto→{type:"auto"} / required→{type:"any"} / none→{type:"none"} / 具体函数→{type:"tool",name}）
  if (toolChoice !== undefined) body.tool_choice = mapToolChoice(toolChoice)
  if (modelParams?.temperature != null) {
    let t = modelParams?.temperature
    // Anthropic API hard limit is 0-1; models without a declared tempRange still get clamped
    const [tMin, tMax] = spec.tempRange ?? [0, 1]
    t = Math.min(tMax, Math.max(tMin, t))
    t = Math.round(t * 100) / 100
    body.temperature = t
  }

  // GH#37：思考载荷（adaptive）——它与非默认 temperature 互斥，故发它时删掉刚设的 temperature。
  const thinking = resolveAnthropicThinking(modelParams)
  if (thinking) {
    body.thinking = thinking
    delete body.temperature
  }
  // GH#36：prompt caching 断点（system / tools / 末两条消息）。放在 body 全部组装完之后。
  applyCacheBreakpoints(body)

  // 2026-09-01：FETCH_TIMEOUT_MS 常量退役（绝对墙钟废除）——anthropic/responses 经 core.mjs 的
// effectiveFetchTimeoutMs 共用；响应头阶段 600s 默认，body 阶段 idle 超时。
  const headers = {
     ...withUserAgent(provider.headers), // 定制头 + 产品标识头（UA 不可被渠道覆盖——PROVIDER.md §8 请求头）；内置头在后故同名胜出
    "Content-Type": "application/json",
    "x-api-key": provider.apiKey,
    "anthropic-version": ANTHROPIC_VERSION,
  }

  // Active signal check
  if (signal?.aborted) throw abortError(signal, "provider", "transport-anthropic")

  // 会诊 #6：TPM/RPM 闸门 + 记账（rate.mjs 与 OpenAI 格式共用同一窗口）
  const { rateGate, recordRate, estimateRequestTokens } = await import("./rate.mjs")
  // §6.17 发送面净判：`estPrompt` = 输入侧**全量**（X 无 `max_tokens` 键 ⇒ 减项恒 0）——取调用方的
  // messages（含 system）而不是 body.messages：anthropic 的 system 是顶层字段（`body.system`），
  // 走 body 会把整块 system 漏在判据外。`estimated`（含 max_tokens）仍供 rateGate / recordRate。
  const estPrompt = estimateRequestTokens({ messages, tools })
  const estimated = estimateRequestTokens(body)
  // 预算面 = 体那一处已算好的同一个对象（§2.2）；判据优先取整量实测（§2.5）——不另算第二份。
  assertPromptFits(provider, estPrompt, logCtx, budget, measuredPrompt)
  await rateGate(provider, estimated, onWait, signal)

  // 2026-08-31：4xx/5xx/网络与 OpenAI 格式统一退避重试链（原仅 429 Retry-After 单次重试，
  // 5xx 直接抛——DeepSeek/Claude 排队 503 时其他格式可自动恢复，这里语义割裂）
  const response = await requestWithRetry(
    () => proxyFetch(`${provider.baseURL}/messages`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      // 2026-09-01：同 core.mjs——绝对墙钟废除（长生成被 10min 腰斩），signal 只保留用户取消链；
      // 响应头阶段仍用 fetchTimeoutMs（600s 默认），body 阶段由 parseAnthropicStream 读侧 idle 管
      signal,
      _headerTimeoutMs: effectiveFetchTimeoutMs(provider),
      _bodyIdleMs: effectiveBodyIdleMs(provider),
    }, provider.proxyUri),
    { signal, onWait, buildMessage: (status, text) => `Anthropic API error ${status}: ${text}` },
  )

  const result = await parseAnthropicStream(response, { onToken, onReasoning, signal })
  recordRate(provider, estimated, result.usage)
  const finished = finishAnthropic(result)
  finished.estimated = estPrompt // §6.17 自校准采样：den 与净判同口径
  // §6.27 告警投递：R7 的畸形参数告警并入既有 `_warnings` 机读线（消费面 agent/run-stages.mjs 的 `injectResponseReminders`）
  finished._warnings = [...(finished._warnings ?? []), ...warnings]
  return finished
}

/** Anthropic `stop_reason` ⇒ 核统一 `finishReason`（§6.31.7 F-DA5——归一只喂既有分类；
 *  余者原样透传）。缺席 ⇒ null（缺席支 = agent/run-stages.mjs 同面提醒 + 留痕）。 */
function mapAnthropicStopReason(reason) {
  if (reason === "end_turn" || reason === "stop_sequence") return "stop"
  if (reason === "tool_use") return "tool_calls"
  if (reason === "max_tokens") return "length"
  return reason
}

/** Convert the parsed stream to the core.mjs result shape (usage → OpenAI-compatible).
 *  展开 `...result` 保留 transport 标记（`interrupted` 等）——字面量重建会静默吞掉它们。 */
function finishAnthropic(result) {
  const out = { ...result, finishReason: result.finishReason ?? null }
  const usage = result.usage
  if (!usage) return out
  out.usage = {
    prompt_tokens: usage.input_tokens ?? 0,
    completion_tokens: usage.output_tokens ?? 0,
    total_tokens: (usage.input_tokens ?? 0) + (usage.output_tokens ?? 0),
    prompt_cache_hit_tokens: usage.cache_read_input_tokens ?? 0,
    prompt_cache_miss_tokens: usage.cache_creation_input_tokens ?? 0,
  }
  return out
}

/**
 * Parse Anthropic SSE stream.
 * Events: message_start, content_block_start, content_block_delta, content_block_stop, message_delta, message_stop
 */
async function parseAnthropicStream(response, { onToken, onReasoning, signal }) {
  const result = { content: "", reasoning: null, toolCalls: [], usage: null, finishReason: null }
  const decoder = new TextDecoder()
  let buffer = ""
  const toolBlocks = new Map()

  const processEvent = (eventType, data) => {
    if (!data) return
    let json
    try { json = JSON.parse(data) } catch { return }

    switch (eventType) {
      case "message_start":
        if (json.message?.usage) result.usage = json.message.usage
        break
      case "content_block_start": {
        const block = json.content_block
        if (block?.type === "tool_use") {
          toolBlocks.set(json.index, { id: block.id, name: block.name, arguments: "" })
        }
        break
      }
      case "content_block_delta": {
        const delta = json.delta
        if (delta?.type === "text_delta" && delta.text) {
          result.content += delta.text
          onToken?.(delta.text)
        } else if (delta?.type === "thinking_delta" && delta.thinking) {
          result.reasoning = appendReasoning(result.reasoning, delta.thinking)
          onReasoning?.(delta.thinking)
        } else if (delta?.type === "input_json_delta" && delta.partial_json) {
          const block = toolBlocks.get(json.index)
          if (block) block.arguments += delta.partial_json
        }
        break
      }
      case "message_delta":
        if (json.usage) result.usage = json.usage
        // §6.31.7 F-DA5（#929 · 批 digest-accounting）：`stop_reason` 捕获——缺席 ⇒ 留 null（窄口）
        if (json.delta?.stop_reason) result.finishReason = mapAnthropicStopReason(json.delta.stop_reason)
        break
      case "message_stop":
        for (const [, block] of toolBlocks) {
          result.toolCalls.push({ id: block.id, name: block.name, arguments: block.arguments })
        }
        break
    }
  }

  if (!response.body) throw new Error("No stream response body")
  let currentEvent = ""
  let currentData = ""

  // 中断面（与 sse ∥ google ∥ responses 同形）：用户按停时保留已流出的正文并标 `interrupted`，
  // 不把整轮降级成一条 AbortError（否则内容不入历史、`turn-loop` 的 interrupted 分支也不进）。
  try {
    for await (const chunk of response.body) {
      if (isUserInterrupt(signal)) return markInterrupted(result, signal)
      buffer += decoder.decode(chunk, { stream: true })
      // BOM 剥除（会诊 #12）：首个 chunk 可能带 \uFEFF，否则 message_start 事件被静默丢失（含 usage）
      if (buffer.charCodeAt(0) === 0xfeff) buffer = buffer.slice(1)
      const lines = buffer.split("\n")
      buffer = lines.pop()

      for (const line of lines) {
        if (line.startsWith("event: ")) {
          if (currentEvent) processEvent(currentEvent, currentData)
          currentEvent = line.slice(7).trim()
          currentData = ""
        } else if (line.startsWith("data: ")) {
          currentData = line.slice(6).trim()
        } else if (line === "" || line === "\r") { // CRLF 空行是 "\r"（会诊 #13）
          if (currentEvent) processEvent(currentEvent, currentData)
          currentEvent = ""
          currentData = ""
        }
      }
    }
    // Flush remaining
    buffer += decoder.decode()
    for (const line of buffer.split("\n")) {
      if (line.startsWith("event: ")) {
        if (currentEvent) processEvent(currentEvent, currentData)
        currentEvent = line.slice(7)
      } else if (line.startsWith("data: ")) {
        currentData = line.slice(6)
      }
    }
    if (currentEvent) processEvent(currentEvent, currentData)
  } catch (e) {
    // 中止可能以 reason 对象 ∥ 非 AbortError 上抛（同 2026-12-01 批的实测）：信号是权威。
    if (isUserInterrupt(signal)) return markInterrupted(result, signal)
    throw e
  }

  return result
}
