/**
 * usage-totals.mjs — 会话级 token 用量聚合（Gitee GH#35 · 批 2026-12-07-open-issues-fix）。
 *
 * 为什么需要它：用量原本只在内存（TUI 状态行 `state.tokens`），进程退出即丢；会话槽与
 * session-index 都没有用量列。培训/成本核算要的是「这个会话花了多少、哪个模型花的」——
 * 只能从聚合数字回答，不需要对话内容（所以与 `traces` 的隐私裁定不冲突，也不改它的默认开关）。
 *
 * 口径（需求逐字）：
 *  - 只累加 provider 真给的数。某次调用没有 `usage`、或某个键缺席 ⇒ **不计**（不补 0、不估算——
 *    估算值会与真金白银的账单对不上）。
 *  - 键名沿用 provider 统一出口的五键：`prompt_tokens` ∥ `completion_tokens` ∥
 *    `prompt_cache_hit_tokens` ∥ `prompt_cache_miss_tokens` ∥ `reasoning_tokens`。
 *  - `calls` 数的是**带 usage 的模型轮**（没有 usage 的调用不进分母——否则平均值会被拉低）。
 *
 * 落点：`agent._usageTotals`（`turn-loop.mjs` 每响应一处累加）→ `saveSession` 随槽摘要写进
 * 会话 manifest 的 `tokens` 字段。本档是叶档（零 import、纯函数），端壳与测试都能直接引。
 */

/** 空聚合。`byModel` 是普通对象（模型名做键），不是 Map——它要原样进 JSON manifest。 */
export function emptyUsageTotals() {
  return { prompt: 0, completion: 0, cacheHit: 0, cacheMiss: 0, reasoning: 0, calls: 0, byModel: {} }
}

const n = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0)

/**
 * 把一个 provider `usage` 并入聚合（返回**新对象**，不改入参——调用方可以安全地持旧值做比较）。
 * @param {object|null|undefined} totals 上一份聚合（缺省 = 从空开始）
 * @param {object|null|undefined} usage provider 返回的 usage
 * @param {string|null|undefined} model 本次调用的模型名（进 `byModel` 分桶；不可得 ⇒ 只进总量）
 * @returns {object} 新聚合；`usage` 不可用 ⇒ 原样返回入参（零累加，连 `calls` 都不加）
 */
export function addUsageTotals(totals, usage, model) {
  const base = totals && typeof totals === "object" ? totals : emptyUsageTotals()
  if (!usage || typeof usage !== "object") return base
  const prompt = n(usage.prompt_tokens)
  const completion = n(usage.completion_tokens)
  const cacheHit = n(usage.prompt_cache_hit_tokens)
  const cacheMiss = n(usage.prompt_cache_miss_tokens)
  // reasoning 的真实来源是 OpenAI 形的 `completion_tokens_details.reasoning_tokens`（core 层不产顶层
  // `reasoning_tokens` —— 评审 #5 核过全仓）；顶层键仍认，两种取到哪个算哪个，都没有 ⇒ 0。
  const reasoning = n(usage.reasoning_tokens ?? usage.completion_tokens_details?.reasoning_tokens)
  const next = {
    prompt: base.prompt + prompt,
    completion: base.completion + completion,
    cacheHit: base.cacheHit + cacheHit,
    cacheMiss: base.cacheMiss + cacheMiss,
    reasoning: base.reasoning + reasoning,
    calls: base.calls + 1,
    byModel: { ...(base.byModel ?? {}) },
  }
  if (typeof model === "string" && model !== "") {
    const prev = next.byModel[model] ?? { prompt: 0, completion: 0, cacheHit: 0, cacheMiss: 0, calls: 0 }
    next.byModel[model] = {
      prompt: prev.prompt + prompt,
      completion: prev.completion + completion,
      cacheHit: prev.cacheHit + cacheHit,
      cacheMiss: prev.cacheMiss + cacheMiss,
      calls: prev.calls + 1,
    }
  }
  return next
}

/** 两份聚合相加（stats 跨会话求和；`byModel` 逐模型相加）。 */
export function mergeUsageTotals(a, b) {
  const x = a && typeof a === "object" ? a : emptyUsageTotals()
  const y = b && typeof b === "object" ? b : emptyUsageTotals()
  const byModel = { ...(x.byModel ?? {}) }
  for (const [model, v] of Object.entries(y.byModel ?? {})) {
    const prev = byModel[model] ?? { prompt: 0, completion: 0, cacheHit: 0, cacheMiss: 0, calls: 0 }
    byModel[model] = {
      prompt: prev.prompt + n(v.prompt),
      completion: prev.completion + n(v.completion),
      cacheHit: prev.cacheHit + n(v.cacheHit),
      cacheMiss: prev.cacheMiss + n(v.cacheMiss),
      calls: prev.calls + n(v.calls),
    }
  }
  // 顶层六项也过归一（评审 #9）：清单可能是手改 / 旧版写的，非数会让 stats 印 NaN。
  return {
    prompt: n(x.prompt) + n(y.prompt),
    completion: n(x.completion) + n(y.completion),
    cacheHit: n(x.cacheHit) + n(y.cacheHit),
    cacheMiss: n(x.cacheMiss) + n(y.cacheMiss),
    reasoning: n(x.reasoning) + n(y.reasoning),
    calls: n(x.calls) + n(y.calls),
    byModel,
  }
}
