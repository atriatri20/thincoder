/**
 * generate-title.mjs — LLM-generated session titles
 * Called after the first user message to auto-title the session.
 *
 * §2.5 #163 并入：按 `provider.format` 三格式分派（VSC 侧能力归位）——openai 兼容（缺省/
 * 未知）/ anthropic / google；各格式的 thinking 禁用形态与响应提取各自适配（IK9UZ8：
 * thinking 模型会把输出预算烧在 reasoning 上、content 为空——标题静默失败）。
 * 定制头（`provider.headers`）与代理路径（`proxyUri`）为 CLI 侧口径，三格式共用。
 */

import { proxyFetch } from "./proxy.mjs"
import { withUserAgent } from "./client-identity.mjs"
import { resolveProviderSecrets } from "./env-ref.mjs"
// D7（2026-09-21 块标题行对齐批——标题链单源）：首条真实 user 消息谓词收核单源
// （`isRealUserMsg`——纯函数零依赖，无环）。
import { isRealUserMsg } from "./history-window.mjs"
// #632（缺面族批补 · @ 文件引用对齐 · 2026-09-29）：标题源剥离单源——注入形不得进标题请求（核件
// `file-refs.mjs`；CLI 无注入 ⇒ 零动作；VSC 同位转口 = `panel-session-write.mjs` 的 `generateTitle`）。
import { stripAtRefs } from "./file-refs.mjs"
// #363③（off 形族单源——`MODEL-SPECS.md` §4「effort 与 off」）：禁思考形与「是否可禁」一律引核
// （`thinkOffShape` / `thinkOffPath`——本档零副本）；spec 查表同单源（`specForModel`）。
import { specForModel } from "./model-specs.mjs"
import { thinkOffShape, thinkOffPath, googleThinkingOff } from "./think-off.mjs"
// `enableThinking` 族的关形是宿主侧 `enable_thinking:false`（单源 = `config.mjs` 的 `resolveEnableThinking`）。
// 本档不走载荷门，标题请求要自己补这个字段，否则只读 `offShape` 时它恒为 `null`、标题会跑思考。
import { resolveEnableThinking } from "./config.mjs"
// 拍平投影（回退支读机读线时用）：机读线按轮嵌套。
import { flattenHistory } from "./context-push.mjs"

// Test seam (_-prefix, mirrors run.mjs seams): lets the proxy-branch regression
// test swap the proxy fetch. The branch it exercises used to carry a dynamic
// import("../proxy.mjs") that silently resolved to the REPO ROOT from src/ —
// the thrown ERR_MODULE_NOT_FOUND vanished into the catch, and proxy users
// lost session titles with zero test coverage (2026-08-30 review).
// `fetchImpl` 与 `proxyFetchImpl` 同源可注入：直连支的关闭字段（`enable_thinking:false`）只能靠
// 抢请求体断言——`fetch` 是真网络，`_deps` 是唯一接缝。
export const _deps = { proxyFetchImpl: proxyFetch, fetchImpl: fetch }

const MAX_TITLE_TOKENS = 100

/** Generate a session title from the first user message using an LLM. Returns title string or null. */
export async function generateTitle(userContent, provider) {
  // Extract text even from multimodal content (array of parts)
  const userText = Array.isArray(userContent)
    ? userContent.find((p) => p.type === "text")?.text || ""
    : userContent
  if (typeof userText !== "string" || userText.length < 10) return null
  if (!provider?.apiKey || !provider?.baseURL || !provider?.model) return null

  // #363③：禁思考形（三格式支共用）——off 取形与可宣称性引核单源：`thinkOffPath` 假
  // （thinkAlwaysOn 族）或 `thinkOffShape` 为 `null`（effort 族——`null` 形是核载荷门的
  // 约定，本档无门）⇒ 不发禁形（假标记：被服务端拒 / 静默失效）。
  const spec = specForModel(provider.model)
  const offShape = thinkOffPath(spec) ? thinkOffShape(spec) : null
  // `offShape === null` 有两种含义：无有效 off 路径（`thinkOffPath` 假），或该族的关形就是 `null`。
  // 后者里 `enableThinking` 族靠宿主侧字段关——标题请求也得分清，否则它会在百炼上跑思考、
  // 把 `MAX_TITLE_TOKENS` 的预算吃光（标题变空）。
  // 判据 = 「可宣称关闭」∧「关形就是 `null`」∧「宿主真的发 `enable_thinking`」。
  // 三个合写缺一不可：
  // - `thinkOffPath(spec)` 挡掉 `thinkAlwaysOn` 族（否则会往强制思考的族注入关闭字段）；
  // - `offShape === null` 挡掉 type 族（它们的关形是 `{type:"disabled"}`，已由上一行发出，再发就是多余字段）；
  // - `resolveEnableThinking(...) === false` 是宿主判据的单源（含 `qwen3-coder` 排除与 `isBailianHost` 两道）。
  // 覆盖两类 `null` 形族：effort 族（`qwen3.7-flash` / `qwen3.8-flash` / `qwen3.6-*` 等）与
  // `thinkOffVia: "enableThinking"` 族（`qwen4-35b-a3b`）。前者的标题请求在本批之前也缺这个字段——
  // 百炼上 qwen3.x 默认思考开，不发就静默继续想，同样吃光 `MAX_TITLE_TOKENS`。
  // 依赖说明：本档复用 `config.mjs` 的 `resolveEnableThinking` 而不自写宿主判据——它是「百炼 qwen 族关思考」
  // 的**单源**；在本档另写一份就是副本，副本即漂移源（同 `think-off.mjs` 头注的零副本纪律）。
  // `isBailianHost` 本身被 110 个档引用，不宜为减轻本档依赖而上提。
  const enableThinkingOff = thinkOffPath(spec) && offShape === null
    && resolveEnableThinking(provider, spec, { thinking: null }) === false
  // google 的 wire off 形单源（`googleThinkingOff`——本档零副本）。2026-12-01 实测：`thinkingLevel:"none"`
  // 在上游是枚举外的值（所有受测模型均 400）；强制思考族零发，其余族发 `thinkingBudget:0`。
  const googleOff = provider.format === "google" ? googleThinkingOff(spec) : null

  try {
    // #57（provider-config-family 批）：凭据值位 `${env:VAR}` 消费侧解析（CONFIG.md §6.3）——解析抛错
    // 落本函数既有非致命兜底（下方 catch ⇒ 标题回落 null——不破坏回合，与「无 key 不生成标题」同形）。
    provider = resolveProviderSecrets(provider)
    const system = "Generate a concise title (max 40 chars, no quotes) for this conversation. Reply ONLY with the title."
    const text = userText.slice(0, 200)
    let url, body, extract
    if (provider.format === "anthropic") {
      url = `${provider.baseURL.replace(/\/+$/, "")}/messages`
      body = JSON.stringify({
        model: provider.model,
        system,
        messages: [{ role: "user", content: text }],
        max_tokens: MAX_TITLE_TOKENS,
        stream: false,
        ...(offShape !== null ? { thinking: offShape } : {}), // IK9UZ8：不让 reasoning 吃掉输出预算
      })
      extract = (data) => data.content?.map((b) => b.text || "").join("")
    } else if (provider.format === "google") {
      url = `${provider.baseURL.replace(/\/+$/, "")}/models/${encodeURIComponent(provider.model)}:generateContent?key=${encodeURIComponent(provider.apiKey)}`
      body = JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text }] }],
        generationConfig: {
          maxOutputTokens: MAX_TITLE_TOKENS,
          // google 格式自身的关思考形（wire 原生——经单源 `googleThinkingOff`）；无有效 off 路径 ⇒ 零发
          ...(googleOff ? { thinkingConfig: googleOff } : {}),
        }, // IK9UZ8
      })
      extract = (data) => data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("")
    } else {
      const bodyObj = {
        model: provider.model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: text },
        ],
        // Disable thinking so reasoning_content doesn't consume the whole output budget and
        // leave content empty (IK9UZ8). Providers that don't accept the field ignore it
        // (OpenAI-compatible convention). A 40-char title wants ~60–80 tokens, so 100 is
        // ~2.5x headroom (design decision — not carried in any design doc; this comment is the record).
        // #363③：形自核单源（`thinkOffShape`——type 族 = `{type:"disabled"}`；无有效 off 路径
        // 族不发——见上方 offShape 取形）。
        ...(offShape !== null ? { thinking: offShape } : {}),
        ...(enableThinkingOff ? { enable_thinking: false } : {}),
        max_tokens: MAX_TITLE_TOKENS,
        stream: false,
      }
      const chatPath = provider.chatPath ?? "/chat/completions"
      url = `${provider.baseURL.replace(/\/+$/, "")}${chatPath}`
      body = JSON.stringify(bodyObj)
      extract = (data) => data.choices?.[0]?.message?.content
    }
    // 定制头 + 产品标识头（UA 不可被渠道覆盖——PROVIDER.md §8 请求头）——定制头在前、内置头在后：内置头胜出；三格式各自内置头。
    const headers = { ...withUserAgent(provider.headers), "Content-Type": "application/json" }
    if (provider.format === "anthropic") {
      headers["x-api-key"] = provider.apiKey
      headers["anthropic-version"] = "2023-06-01"
    } else if (provider.format !== "google") {
      headers.Authorization = `Bearer ${provider.apiKey}` // google 走 URL key
    }
    const opts = {
      method: "POST",
      headers,
      body,
      signal: AbortSignal.timeout(10000),
    }
    const res = provider.proxyUri
      ? await _deps.proxyFetchImpl(url, opts, provider.proxyUri)
      : await _deps.fetchImpl(url, opts)
    if (!res.ok) return null
    const data = await res.json()
    const title = extract(data)?.trim().slice(0, 40)
    return title || null
  } catch {
    return null
  }
}

/** 标题兜底取形（首条用户消息 → 单行 → 截 40 字）：多模态取 text 部件；全空白 ⇒ 空串（调用面零赋值）。 */
function sessionTitleFallback(content) {
  const text = Array.isArray(content)
    ? content.find((p) => p.type === "text")?.text ?? ""
    : content
  if (typeof text !== "string") return ""
  const single = text.replace(/\s+/gu, " ").trim()
  return single !== "" ? single.slice(0, 40) : ""
}

/** Derive + assign the session title from the first user message (once per session).
 *  Extracted from agent-turn.mjs's finally block (2026-08-30): the lookup + call +
 *  assign belongs beside generateTitle, not in the turn driver. Non-fatal on
 *  failure — title generation must never break the turn. Returns the title (or null). */
export async function ensureSessionTitle(agent) {
  if (agent.title) return agent.title
  try {
    // TUI-OOM-ROOTCAUSE 批（SESSION.md §6.14）：绑定态首条 user 消息在记录存储（段 1）——
    // 内存窗口可能已滑过它（store.firstUserMessage 首扫一次并缓存）；未绑定回退内存查找
    // （谓词单源 = `isRealUserMsg`——与 VSC 端壳同判据）。
    let firstUser = agent._recordStore?.firstUserMessage?.() ?? null
    // 人读线在 ⇒ 原样；回退那一支传拍平视图（机读线按轮嵌套）。
    if (!firstUser) firstUser = (Array.isArray(agent._fullHistory) ? agent._fullHistory : flattenHistory(agent.history)).find(isRealUserMsg)
    if (firstUser) {
      // #632：读源处剥离（注入形不得入标题请求——与恢复面同读一函数，零第二实现）
      const title = await generateTitle(stripAtRefs(firstUser.content), agent.provider)
      if (title) {
        agent.title = title
      } else {
        // 标题兜底（2026-10-05 · 桌面实测）：网关层非流式请求超时 ∕ LLM 生成静默失败（本函数自吞错）
        // ⇒ 槽位标题恒空 ＝「未命名会话」，且 title 缺位让每个回合尾都重试一次 10s 网络请求（坏网关下
        // 逐回合停顿）。首条用户消息规整后截 40 字兜底（ZCode 同语义——首条消息即标题）；此后 title 在场
        // ⇒ 回合尾短路（零重试）。用户重命名走 rename 通道照常覆盖。
        const fallback = sessionTitleFallback(firstUser.content)
        if (fallback) agent.title = fallback
      }
    }
  } catch {
    // Title generation failure is non-fatal
  }
  return agent.title ?? null
}