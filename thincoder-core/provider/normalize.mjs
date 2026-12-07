/**
 * provider/normalize.mjs — pre-send payload normalization (2026-08-31 extract).
 *
 * Split from core.mjs (TODO #2: 420 lines, past the 300 advisory). These two
 * pure functions sanitize the message array right before it hits the wire;
 * no dependency on chat()/retry logic. core.mjs re-exports them so
 * provider/index.mjs keeps its import paths.
 */

const RASTER_IMAGE_URL = /^data:image\/(png|jpe?g|gif|webp);base64,/

/** 历史图片累计字节预算（D-PR32——40MB 级请求体的保守下界，留两张大图余量；可调）。 */
export const IMAGE_HISTORY_BYTES_BUDGET = 32 * 1024 * 1024

/** 图片驱逐占位文本（D-PR32 逐字）。 */
const IMAGE_BUDGET_PLACEHOLDER = "[image omitted — dropped to keep the request under the history image budget]"

/** 图片拒绝剥除占位文本（PROVIDER.md §10 图像与签名 逐字——逐图原位替换）。 */
export const IMAGE_REJECTED_PLACEHOLDER = "[image omitted — the provider rejected the image payload; dropped from history so the session can continue. Re-read a smaller copy if the image is still needed.]"

/** 单 part 的 base64 载荷长度（仅 data URL；非 data 引用不过请求体、零计账）。 */
function imagePartBytes(p) {
  if (p?.type !== "image_url") return 0
  const url = p.image_url?.url
  if (typeof url !== "string" || !url.startsWith("data:")) return 0
  const comma = url.indexOf(",")
  return comma >= 0 ? url.length - comma - 1 : 0
}

/** 图像 part 替换核（D-PR32 字节驱逐 ∥ §6.26 拒绝剥除共用——`drop` = `${mi}:${pi}` 键集；
 *  命中 part 原位换 `placeholder`；copy-on-write：未命中消息原引用返回）。 */
function replaceImageParts(messages, drop, placeholder) {
  return messages.map((m, mi) => {
    const parts = m?.content
    if (!Array.isArray(parts)) return m
    let changed = false
    const next = parts.map((p, pi) => {
      if (!drop.has(`${mi}:${pi}`)) return p
      changed = true
      return { type: "text", text: typeof placeholder === "function" ? placeholder(p) : placeholder }
    })
    return changed ? { ...m, content: next } : m
  })
}

/**
 * 历史图片累计字节预算（D-PR32）：全部 image part 的 base64 载荷和超 budgetBytes 时，
 * 从**最老**图起替换为占位文本，直到剩余 ≤ 预算。纯函数 + 拷贝语义（未改动时返回原引用；
 * 改动时仅重建涉及的消息对象）——发送前对消息副本用；注入面对 `history` 本体回写（同函数同预算）。
 * @param {Array} messages
 * @param {number} [budgetBytes]
 * @param {string} [placeholder] 占位文本（缺省 = D-PR32 逐字原文——§6.26 新增参零扰）
 */
export function capHistoryImages(messages, budgetBytes = IMAGE_HISTORY_BYTES_BUDGET, placeholder = IMAGE_BUDGET_PLACEHOLDER) {
  if (!Array.isArray(messages)) return messages
  const hits = []
  let total = 0
  for (let mi = 0; mi < messages.length; mi++) {
    const parts = messages[mi]?.content
    if (!Array.isArray(parts)) continue
    for (let pi = 0; pi < parts.length; pi++) {
      const bytes = imagePartBytes(parts[pi])
      if (bytes <= 0) continue
      total += bytes
      hits.push({ mi, pi, bytes })
    }
  }
  if (total <= budgetBytes || hits.length === 0) return messages
  const drop = new Set()
  let remaining = total
  for (const hit of hits) {
    if (remaining <= budgetBytes) break
    drop.add(`${hit.mi}:${hit.pi}`)
    remaining -= hit.bytes
  }
  return replaceImageParts(messages, drop, placeholder)
}

/**
 * 图片拒绝剥除（PROVIDER.md §10 图像与签名）：全部 image part 一次原位换 `IMAGE_REJECTED_PLACEHOLDER`
 * （全剥——单图归因信息不存在；只剥最新 ⇒ 二连败）。copy-on-write：仅重建含图消息对象
 * （两线共享消息对象——人读线 `_fullHistory` 内图不动）；无图 ⇒ 原引用返回。
 * @param {Array} messages
 */
export function stripRejectedImages(messages) {
  if (!Array.isArray(messages)) return messages
  const drop = new Set()
  for (let mi = 0; mi < messages.length; mi++) {
    const parts = messages[mi]?.content
    if (!Array.isArray(parts)) continue
    for (let pi = 0; pi < parts.length; pi++) {
      if (parts[pi]?.type === "image_url") drop.add(`${mi}:${pi}`)
    }
  }
  if (drop.size === 0) return messages
  return replaceImageParts(messages, drop, IMAGE_REJECTED_PLACEHOLDER)
}

export function stripImagesForTextModel(messages, spec) {
  let changed = false
  const out = messages.map((m) => {
    if (!Array.isArray(m.content) || !m.content.some((p) => p?.type === "image_url")) return m
    let msgChanged = false
    const parts = m.content.map((p) => {
      if (p?.type !== "image_url") return p
      const url = p.image_url?.url || ""
      if (!url.startsWith("data:")) return p
      if (spec.multimodal && RASTER_IMAGE_URL.test(url)) return p
      msgChanged = true
      const reason = spec.multimodal
        ? `unsupported format ${url.match(/^data:([^;,]+)/)?.[1] || "unknown"}`
        : "this model does not support image input"
      return { type: "text", text: `[image omitted — ${reason}]` }
    })
    if (!msgChanged) return m
    changed = true
    return { ...m, content: parts }
  })
  return changed ? out : messages
}

/** GH#38 ∥ Gitee#IKUP8F/#IKK23Y：工具参数 JSON 有效性护栏（发送边界）。
 *  历史里 assistant 消息的 `tool_calls[].function.arguments` 是**持久字符串**：流式累积可能拼出断句/重复/
 *  截断的 JSON，而严格网关（DeepSeek 等）对整个请求做 JSON 校验 ⇒ 该会话此后每轮必 400、只能重开。
 *  本函数把非法值（解析失败 ∥ 解析结果不是普通对象）就地换成 `"{}"`，只改发送副本、不动历史。
 *  **空串也归 `{}`**（评审 #6）：无参数工具调用在流里去不到参数增量时停在 `""`（`sse.mjs` 的
 *  `mergeToolCalls` 以 `arguments: ""` 开槽），而 `""` 不是合法 JSON；对照面 `anthropic.mjs` 的
 *  `toolInputOf` 对空串正是返回 `{}`——两处判据必须一致，否则 OpenAI 形那条路仍会把 `""` 发出去。
 *  @returns {{messages: Array, repaired: number}} repaired = 被改写的调用条数。 */
export function sanitizeToolArguments(messages) {
  if (!Array.isArray(messages)) return { messages, repaired: 0 }
  let repaired = 0
  const out = messages.map((m) => {
    const calls = m?.role === "assistant" ? m?.tool_calls : null
    if (!Array.isArray(calls) || calls.length === 0) return m
    let hits = 0
    const nextCalls = calls.map((tc) => {
      const raw = tc?.function?.arguments
      if (typeof raw !== "string") return tc
      let parsed
      try { parsed = JSON.parse(raw) } catch { parsed = undefined }
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) return tc
      // 按**调用**计数（不是按消息）：`llm:tool-args:repaired` 的 `calls` 字段说的就是改了几条调用。
      hits += 1
      return { ...tc, function: { ...tc.function, arguments: "{}" } }
    })
    if (hits === 0) return m
    repaired += hits
    return { ...m, tool_calls: nextCalls }
  })
  return { messages: repaired > 0 ? out : messages, repaired }
}

/** 图像单边上限（像素）。来源 = DeepSeek 官方 vision Limits「Max image dimension: 8192 px per side」
 *  （同一请求内图 ≥15 张时再降为 4096）。spec 可用 `maxImageSide` 覆盖（其它多模态 provider 上限不同）。 */
export const IMAGE_MAX_SIDE_DEFAULT = 8_192
/** 头部嗅探字节数：JPEG 的 SOF 段可能排在较大的 EXIF 之后，取到 256KB 足够覆盖常见相机导出。 */
const IMAGE_HEAD_BYTES = 256 * 1024

/** 从 data URL 读位图尺寸（PNG ∥ GIF ∥ JPEG ∥ WebP）。读不出 ⇒ `null` —— 不猜、不拦。 */
function readImageSize(url) {
  const m = /^data:image\/(png|jpe?g|gif|webp);base64,/i.exec(url)
  if (!m) return null
  const b64 = url.slice(m[0].length)
  const chars = Math.min(b64.length, Math.ceil(IMAGE_HEAD_BYTES / 3) * 4)
  let buf
  try { buf = Buffer.from(b64.slice(0, chars), "base64") } catch { return null }
  const kind = m[1].toLowerCase()
  try {
    if (kind === "png") {
      if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
    }
    if (kind === "gif") {
      if (buf.length < 10 || buf.toString("ascii", 0, 3) !== "GIF") return null
      return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) }
    }
    if (kind === "webp") {
      if (buf.length < 30 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") return null
      const fourcc = buf.toString("ascii", 12, 16)
      if (fourcc === "VP8X") return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) }
      if (fourcc === "VP8L") {
        const bits = buf.readUInt32LE(21)
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
      }
      return null // VP8（有损）尺寸在帧头、位置不固定——不猜
    }
    // JPEG：扫段找 SOFn（C0–C3 / C5–C7 / C9–CB / CD–CF）
    if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null
    let o = 2
    while (o + 9 < buf.length) {
      if (buf[o] !== 0xff) { o += 1; continue }
      const marker = buf[o + 1]
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { o += 2; continue }
      const len = buf.readUInt16BE(o + 2)
      const isSof = (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)
      if (isSof) return { height: buf.readUInt16BE(o + 5), width: buf.readUInt16BE(o + 7) }
      if (len < 2) return null
      o += 2 + len
    }
    return null
  } catch { return null }
}

/** Gitee#IKKR7R：超尺寸图片的发送前拦截。单边超上限的图**不发出去**（否则网关 400 拒整轮），
 *  原位换成占位文本并说明原因与建议——比「先 400、再靠 `image-heal` 全剥历史图」温和：
 *  只丢超限那一张，其余图与会话都留着。读不出尺寸的图原样通过（不猜）。
 *  真缩放需要图像编解码依赖，本仓不带；占位是把「发出去必被拒」换成「如实告知」。
 *  @param {Array} messages
 *  @param {number} [maxSide] 单边像素上限（缺省 8192）
 */
export function capOversizedImages(messages, maxSide = IMAGE_MAX_SIDE_DEFAULT) {
  if (!Array.isArray(messages) || !Number.isFinite(maxSide) || maxSide <= 0) return messages
  const sizes = new Map()   // `${mi}:${pi}` → "WxH"（不进历史对象——历史是四条通道共用的持久表示）
  for (let mi = 0; mi < messages.length; mi++) {
    const parts = messages[mi]?.content
    if (!Array.isArray(parts)) continue
    for (let pi = 0; pi < parts.length; pi++) {
      const p = parts[pi]
      if (p?.type !== "image_url") continue
      const url = p.image_url?.url
      if (typeof url !== "string" || !url.startsWith("data:")) continue
      const size = readImageSize(url)
      if (!size) continue
      if (size.width <= maxSide && size.height <= maxSide) continue
      sizes.set(`${mi}:${pi}`, `${size.width}x${size.height}`)
    }
  }
  if (sizes.size === 0) return messages
  // 按位置键精确替换（每个 part 自己的尺寸串）——copy-on-write：未命中的消息原引用返回。
  return messages.map((m, mi) => {
    const parts = m?.content
    if (!Array.isArray(parts)) return m
    let changed = false
    const next = parts.map((p, pi) => {
      const dims = sizes.get(`${mi}:${pi}`)
      if (!dims) return p
      changed = true
      return { type: "text", text: `[image omitted — ${dims} exceeds the provider's ${maxSide}px per-side limit; re-read a smaller copy to send it]` }
    })
    return changed ? { ...m, content: next } : m
  })
}

/**
 * Enforce the OpenAI tool-message protocol on the outgoing payload: every tool message must
 * immediately follow the assistant message declaring its tool_call_id, and every declared
 * tool_call must have a result. Strict providers (DeepSeek) reject the whole request with 400
 * ("Messages with role 'tool' must be a response to a preceding message with 'tool_calls'").
 * History can legitimately violate this — parallel read_image injects a user message between
 * tool results, compaction splits, interrupted sessions leave dangling tool_calls — so sanitize
 * at send time. History itself is left untouched.
 */
export function normalizeToolPairing(messages) {
  // Detach all tool messages; reinsert each right after its owner assistant.
  const toolById = new Map()
  const rest = []
  for (const m of messages) {
    if (m.role === "tool") {
      if (!toolById.has(m.tool_call_id)) toolById.set(m.tool_call_id, m)
    } else {
      rest.push(m)
    }
  }
  if (toolById.size === 0 && !messages.some((m) => m.role === "assistant" && m.tool_calls?.length)) {
    return messages // no tool messages AND no tool_calls declared — nothing to enforce
  }
  const out = []
  for (const m of rest) {
    out.push(m)
    if (m.role !== "assistant" || !m.tool_calls?.length) continue
    for (const tc of m.tool_calls) {
      if (!tc || typeof tc !== "object") continue // 空元素不携带 id：跳过，不让整个回合崩（#31）
      const t = toolById.get(tc.id)
      if (t) {
        toolById.delete(tc.id)
        out.push(t)
      } else {
        // Declared tool_call with no recorded result (interrupted session / compaction split)
        out.push({
          role: "tool",
          tool_call_id: tc.id,
          content: "[Tool result missing: the call was interrupted or its result was dropped by context compaction]",
        })
      }
    }
  }
  // Leftovers in toolById are orphans (owner assistant compacted away or never recorded) — dropped
  return out
}

