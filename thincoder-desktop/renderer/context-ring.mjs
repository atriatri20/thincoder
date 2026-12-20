/**
 * context-ring.mjs — 上下文用量圆环（fork 2026-12-20 · 第二档项 5 —— **实现参照 zai-org/ZCode
 * `packages/ui/src/components/ai-elements/context.tsx` `ContextIcon` + `chat-input-toolbar/contextUsage.tsx`**，
 * 用户点单「上下文用量圆环移到输入区工具栏」）：输入区控件行右端一枚 28px 幽灵钮，内嵌 14px 圆环
 * （viewBox 24 · 半径 10 · 线宽 4；底环 25% 透明度 · 进度弧 70% · 圆头 · 起点在 12 点）。
 * 悬停 ∕ 聚焦 ⇒ 行上方一张紧凑卡：标题 + 「已用 / 上限 (百分比)」+ 一条进度条 + 缓存命中率（≥ 78% 才出 —— ZCode 同门）。
 * 数据面（零新 IPC）：`store` 切片 `usage[会话键]`（核 `ev:usage` `ctxPct` —— 0–100 整数，实时读数可越 100）与
 * `usageTokens[会话键]`（`ctxTokens`）；缓存命中率 = `tokens[会话键]`（末次请求读数）的 `cacheHit / (cacheHit + cacheMiss)`。
 * 上限由两个读数反推（`已用 × 100 ÷ 百分比`）—— 事件不携上限，反推值与显示的百分比恒自洽（不另探模型规格：核的
 * 百分比分母是「预算上限」，可低于模型窗口，两者不同源）。无读数 ⇒ 圆环不出（ZCode 同判）。
 * 状态栏原「上下文 N%」段随之下线（读数移到这里，`views/statusline.mjs`）。
 * 纪律：刻度只写值变的面（幂等帧零写）；卡片挂 body（输入区重绘不撕）；零 `node:` ∕ 零裸包。
 */
import { t } from "./i18n.mjs"

/** 圆环几何（ZCode `ContextIcon` 同值）。 */
export const RING_RADIUS = 10
export const RING_CENTER = 12
export const RING_STROKE = 4
export const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS
/** 告警阈（百分比值 ≥ 此 ⇒ 圆环转警示色；与状态栏原读数同阈）。 */
export const USAGE_WARN = 80
/** 缓存命中率展示门（ZCode `CACHE_HIT_RATE_DISPLAY_THRESHOLD` 同值——只露出明显收益）。 */
export const CACHE_HIT_DISPLAY_MIN = 0.78
const SVG_NS = "http://www.w3.org/2000/svg"
const RING_KEYS = Object.freeze(["activeSession", "usage", "usageTokens", "tokens", "locale"])

/** 比例钳制：有限数 ⇒ 钳到 [0, 1]；其余 ⇒ 0。 */
export function clampRatio(value) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
}

/** 百分比归一（纯函数）：数 ∕ 数值串 ⇒ 有限数；其余 ⇒ 0。 */
export function numOf(raw) {
  const value = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw
  return typeof value === "number" && Number.isFinite(value) ? value : 0
}

/** 圆环虚线（纯函数）：百分比（可越 100 —— 钳到满环）⇒ `{ dasharray, dashOffset }`。 */
export function ringDash(percent) {
  const used = clampRatio(numOf(percent) / 100)
  return { dasharray: `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`, dashOffset: RING_CIRCUMFERENCE * (1 - used) }
}

/** 紧凑计数（950 ⇒ `950` · 95000 ⇒ `95k` · 1050000 ⇒ `1.1M`）。 */
export function fmtCompact(value) {
  const n = numOf(value)
  if (n >= 1e6) return `${Math.round(n / 1e5) / 10}M`
  if (n >= 1e3) return `${Math.round(n / 100) / 10}k`
  return String(Math.round(n))
}

/** 读数归一（纯函数）：`percent` 数字 ∧ > 0 ⇒ `{ percent, used, limit }`（`used` = 上下文令牌，缺 ⇒ 0；
 *  `limit` = 反推上限 —— 两读数齐备才给，否则 `null`）；其余 ⇒ `null`（零读数 —— 圆环不出）。 */
export function usageSummary(usage, usageTokens, key) {
  const percent = usage !== null && typeof usage === "object" ? usage[key] : undefined
  if (typeof percent !== "number" || !Number.isFinite(percent) || percent <= 0) return null
  const used = usageTokens !== null && typeof usageTokens === "object" && typeof usageTokens[key] === "number" && Number.isFinite(usageTokens[key]) && usageTokens[key] > 0 ? usageTokens[key] : 0
  return { percent, used, limit: used > 0 ? Math.round((used * 100) / percent) : null }
}

/** 缓存命中率（纯函数）：末次请求读数的 `cacheHit / (cacheHit + cacheMiss)`；两数皆缺 ∕ 命中率 < 展示门 ⇒ `null`。 */
export function cacheHitRate(tokens, key) {
  const row = tokens !== null && typeof tokens === "object" ? tokens[key] : undefined
  if (row === null || typeof row !== "object") return null
  const hit = typeof row.cacheHit === "number" && Number.isFinite(row.cacheHit) ? row.cacheHit : 0
  const miss = typeof row.cacheMiss === "number" && Number.isFinite(row.cacheMiss) ? row.cacheMiss : 0
  if (hit + miss <= 0) return null
  const rate = hit / (hit + miss)
  return rate >= CACHE_HIT_DISPLAY_MIN ? rate : null
}

function svgEl(doc, tag, attrs) {
  const node = doc.createElementNS(SVG_NS, tag)
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value)
  return node
}

function buildRing(doc) {
  const button = doc.createElement("button")
  button.type = "button"
  button.className = "ctx-ring"
  button.setAttribute("data-ctx-ring", "")
  const svg = svgEl(doc, "svg", { viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" })
  svg.append(
    svgEl(doc, "circle", { class: "ctx-ring-track", cx: String(RING_CENTER), cy: String(RING_CENTER), r: String(RING_RADIUS), fill: "none", stroke: "currentColor", "stroke-width": String(RING_STROKE), opacity: "0.25" }),
    svgEl(doc, "circle", { class: "ctx-ring-arc", cx: String(RING_CENTER), cy: String(RING_CENTER), r: String(RING_RADIUS), fill: "none", stroke: "currentColor", "stroke-width": String(RING_STROKE), "stroke-linecap": "round", transform: `rotate(-90 ${RING_CENTER} ${RING_CENTER})` }),
  )
  button.append(svg)
  return button
}

function buildCard(doc) {
  const card = doc.createElement("div")
  card.className = "ctx-card"
  card.setAttribute("data-ctx-card", "")
  card.setAttribute("role", "tooltip")
  card.hidden = true
  const head = doc.createElement("div")
  head.className = "ctx-card-head"
  const title = doc.createElement("span")
  title.className = "ctx-card-title"
  const sum = doc.createElement("span")
  sum.className = "ctx-card-sum"
  head.append(title, sum)
  const bar = doc.createElement("div")
  bar.className = "ctx-card-bar"
  const fill = doc.createElement("span")
  fill.className = "ctx-card-fill"
  bar.append(fill)
  const cache = doc.createElement("div")
  cache.className = "ctx-card-cache"
  const cacheLabel = doc.createElement("span")
  const cacheValue = doc.createElement("b")
  cache.append(cacheLabel, cacheValue)
  card.append(head, bar, cache)
  return { card, title, sum, fill, cache, cacheLabel, cacheValue }
}

const setText = (node, value) => { if (node.textContent !== value) node.textContent = value }

/** 装配入口（`renderer/app.mjs` 装配期一次，输入区挂好之后）：控件行缺位 ⇒ 返回空句柄（输入区后到时由订阅径补挂）。 */
export function attachContextRing({ store, doc = globalThis.document, win = globalThis.window } = {}) {
  if (!doc || typeof store?.subscribe !== "function") return { repaint: () => {} }
  const ring = buildRing(doc)
  const card = buildCard(doc)
  ring.hidden = true
  doc.body.append(card.card)
  let open = false

  /** 落位：圆环插到控件行的附加钮之前（附加钮不在 ⇒ 行尾）；已在位 ⇒ 零动作。返回是否已在树。 */
  const place = () => {
    if (ring.isConnected) return true
    const row = doc.querySelector("#controls-row")
    if (row === null) return false
    row.insertBefore(ring, row.querySelector("#attach-btn"))
    return true
  }

  /** 卡片定位：圆环正上方、右缘与圆环右缘齐平，视口夹取。 */
  const position = () => {
    const box = ring.getBoundingClientRect()
    const cardBox = card.card.getBoundingClientRect()
    const gap = 6
    const left = Math.max(8, Math.min(box.right - cardBox.width, win.innerWidth - cardBox.width - 8))
    card.card.style.left = `${Math.round(left)}px`
    card.card.style.top = `${Math.round(box.top - cardBox.height - gap)}px`
  }

  const hide = () => {
    open = false
    if (card.card.hidden !== true) card.card.hidden = true
  }

  const show = () => {
    if (ring.hidden === true) return
    const state = store.get()
    fillCard(state)
    open = true
    if (card.card.hidden === true) card.card.hidden = false
    position()
  }

  function fillCard(state) {
    const key = state?.activeSession ?? null
    const summary = usageSummary(state?.usage, state?.usageTokens, key)
    if (summary === null) return
    setText(card.title, t("context.title"))
    const percentText = `${summary.percent}%`
    setText(card.sum, summary.limit === null ? percentText : `${fmtCompact(summary.used)} / ${fmtCompact(summary.limit)} (${percentText})`)
    card.fill.style.width = `${clampRatio(summary.percent / 100) * 100}%`
    card.fill.dataset.warn = summary.percent >= USAGE_WARN ? "1" : "0"
    const rate = cacheHitRate(state?.tokens, key)
    const cacheShown = rate !== null
    if (card.cache.hidden === cacheShown) card.cache.hidden = !cacheShown
    if (cacheShown) {
      setText(card.cacheLabel, t("context.cacheHit"))
      setText(card.cacheValue, `${(rate * 100).toFixed(1)}%`)
    }
  }

  function paint(state) {
    if (!place()) return
    const key = state?.activeSession ?? null
    const summary = usageSummary(state?.usage, state?.usageTokens, key)
    if (summary === null) {
      if (ring.hidden !== true) { ring.hidden = true; hide() }
      return
    }
    if (ring.hidden === true) ring.hidden = false
    const dash = ringDash(summary.percent)
    const arc = ring.querySelector(".ctx-ring-arc")
    if (arc.getAttribute("stroke-dasharray") !== dash.dasharray) arc.setAttribute("stroke-dasharray", dash.dasharray)
    if (arc.getAttribute("stroke-dashoffset") !== String(dash.dashOffset)) arc.setAttribute("stroke-dashoffset", String(dash.dashOffset))
    const warn = summary.percent >= USAGE_WARN
    if ((ring.dataset.warn === "1") !== warn) ring.dataset.warn = warn ? "1" : "0"
    const label = t("context.usage", { percent: summary.percent })
    if (ring.getAttribute("aria-label") !== label) ring.setAttribute("aria-label", label)
    // 不写 `title`：`title-tips.mjs` 会把 title 接管成浮窗卡 ⇒ 与本件自带的用量卡叠出两张。
    if (open) { fillCard(state); position() }
  }

  ring.addEventListener("pointerenter", show)
  ring.addEventListener("pointerleave", hide)
  ring.addEventListener("focus", show)
  ring.addEventListener("blur", hide)
  win.addEventListener("resize", () => { if (open) position() })
  const detach = store.subscribe((state, changedKeys) => {
    const keys = Array.isArray(changedKeys) ? changedKeys : RING_KEYS
    if (!keys.some((key) => RING_KEYS.includes(key))) return
    paint(state)
  })
  paint(store.get())
  return { repaint: () => paint(store.get()), detach }
}
