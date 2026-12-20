/**
 * minimap.mjs — 会话轮导航栏（Codex ∕ ZCode 形 · 2026-10-04；**实现参照 zai-org/ZCode
 * `packages/ui/src/v4/ConversationTurnNavigator.tsx` + `conversationTurnNavigatorHelpers.ts`** —— 用户点单
 * 「拿 ZCode 当参考，不用自己造轮子」；第五轮的比例小地图形废除——用户「散开的」）：
 * 面 = 会话列左缘 Rail：**每条用户提问一根刻度，等距纵列**，与文档比例无关；
 * 视觉 = ZCode 同款「山峰」：活动刻度 scaleX 2.6 ∕ opacity 1，距离 1 → 1.7 ∕ 0.86，2 → 1.25 ∕ 0.72，
 * 余 1 ∕ 0.58（`barVisual` 同表）；活动轮 = 视口顶所在轮（滚动随动 ∕ 轨自滚保活动可见）；
 * 悬浮卡 = 用户预览（≤220 字 ∕ ≤2 段）+ 助手预览（同限）—— ZCode HoverCard 同构；点击跳对应提问
 * （**instant** —— unfollow 树重挂会取消 smooth，第五轮实测）。轮 < 2 ∕ 不可滚 ⇒ 整体退场。
 *
 * **数据面（2026-12-20 · ZCode `renderUnits` 轮目录同义）**：条目 = **完整历史数据**里的用户提问（`store.blocks`——
 * 历史预载链已把全部页读入状态），与已挂载的渲染窗无关。原扫 `.flow` DOM ⇒ 渲染窗恒为尾部 150 块之后只剩末几轮
 * （用户实测「统一显示 5 条，不知道对话长短」）。已挂块恒为尾侧 N 块 ⇒ 块下标 = 窗头下标（总块数 − N）+ 窗内序；
 * 活动轮只量已挂块。点击 = 跳转出口 `onJump(块下标)`（app.mjs `revealBlock`：先停跟；目标在窗外 ⇒ 渲染窗按需
 * 增长到含该块；返回节点后 instant 滚到位）——ZCode「目录全列、内容按需挂载」同义。
 * 轨距恒 10px、**不压缩**（用户裁定 2026-12-20：ZCode 对超量刻度也不压缩，视觉一致优先）：条目超出轨高 ⇒ 轨纵向自滚
 * （CSS `overflow-y: auto` ∕ 藏滚动条——鼠标在轨上滚动即滚轨；ZCode `estimateSize: () => 10` + `overflow-y-auto` 同形），
 * 活动刻度出轨 ⇒ 轨滚到其居中位（ZCode `scrollToIndex(active)` 同义）；轨原已滚到底 ⇒ 条目增减后仍粘底（新刻度不落在可视缘外）。
 * 更新径 = 流 MutationObserver（150ms 去抖）+ flow ResizeObserver + scroll（活动态随动）+ store 订阅（块序列变）。
 * 纪律：刻度持块下标（不持元素引用 —— 重渲染换节点，detach 引用 scrollIntoView 无操作 —— 真机实测）；
 * 查询缺席 ⇒ 空转；零 `node:` ∕ 零裸包。
 */
import { t } from "./i18n.mjs"

/** 轨距（像素）：ZCode `estimateSize: () => 10` 同值；恒定不压缩（超量由轨滚动承接）。 */
export const SLOT_PX = 10
/** 预览取材的截断长度（规整只看前两段——长正文不必全量扫）。 */
const PREVIEW_SOURCE_CHARS = 4000
/** 视口顶容差：块顶在视口顶下方 80px 以内仍算「已在视口顶」。 */
const ACTIVE_TOLERANCE_PX = 80

/** 预览规整（ZCode `normalizePreviewParagraphs` ∕ `truncatePreview` 同口径）：≤2 段 ∕ ≤220 字。 */
export function normalizePreview(text, { maxChars = 220, maxParagraphs = 2 } = {}) {
  const paragraphs = String(text ?? "")
    .trim()
    .split(/\n\s*\n/u)
    .map((paragraph) => paragraph.replace(/\s+/gu, " ").trim())
    .filter(Boolean)
    .slice(0, Math.max(1, maxParagraphs))
  const joined = paragraphs.join("\n")
  if (joined.length <= maxChars) return joined
  return `${joined.slice(0, Math.max(8, maxChars) - 3).trimEnd()}...`
}

/** 剥附件指引行（`[Attached images: …]` ∕ `[Attached file: …]`——用户块原文尾部的机器行，DOM 径由 `chat-images` 剥）。 */
export function stripAttachmentLines(text) {
  return String(text ?? "").replace(/^\[Attached (?:images?|files?):.*$/gmu, "").trim()
}

const previewOf = (text) => normalizePreview(String(text ?? "").slice(0, PREVIEW_SOURCE_CHARS))

/**
 * 轮目录（纯函数）：逐用户提问一条——`at` = 提问块在完整历史里的下标；用户预览 = 提问正文；
 * 助手预览 = 该轮内正文块（跳过消化回执行 `[digest-ack …]`）；轮内无正文 ⇒ 首个带文本的其它块。首块非用户 ⇒ 无头段零条目
 * （ZCode realUser 口径）。
 */
export function turnItemsOf(blocks) {
  const list = Array.isArray(blocks) ? blocks : []
  const raw = []
  let current = null
  for (let at = 0; at < list.length; at += 1) {
    const block = list[at]
    const kind = block?.kind
    const text = typeof block?.text === "string" ? block.text : ""
    if (kind === "user") {
      current = { at, userPreview: previewOf(stripAttachmentLines(text)), assistantTexts: [], fallback: "", error: false }
      raw.push(current)
    } else if (current === null) continue
    else if (kind === "error") current.error = true
    else if (text.trim() === "") continue
    else if (kind === "assistant" && !/^\[digest-ack\b/u.test(text)) current.assistantTexts.push(text)
    else if (current.fallback === "" && kind !== "assistant") current.fallback = text
  }
  return raw.map(({ at, userPreview, assistantTexts, fallback, error }) => ({
    at,
    userPreview,
    error,
    assistantPreview: assistantTexts.length > 0 ? previewOf(assistantTexts.join("\n\n")) : previewOf(fallback),
  }))
}

/** 窗头下标：已挂块恒为尾侧 N 块 ⇒ 窗内首块在完整历史里的下标 = 总块数 − N（非负钳 0）。 */
export function headIndexOf(blockCount, mountedCount) {
  return Math.max(0, (Number(blockCount) || 0) - (Number(mountedCount) || 0))
}

/** 活动条目解析（ZCode `resolveActiveUnitIndex` 简化口径）：视口顶落在哪轮 ⇒ 该轮；只量已挂块；
 *  一轮都不满足（视口顶在窗头上方的留白里）⇒ 首个已挂轮；缺 ⇒ -1。 */
export function resolveActiveIndex(items, flow, headIndex, mounted) {
  if (items.length === 0) return -1
  const flowTop = flow.getBoundingClientRect().top
  let active = -1
  let firstMounted = -1
  for (let index = 0; index < items.length; index += 1) {
    const ordinal = items[index].at - headIndex
    if (ordinal < 0 || ordinal >= mounted.length) continue
    if (firstMounted === -1) firstMounted = index
    if (mounted[ordinal].getBoundingClientRect().top - flowTop <= ACTIVE_TOLERANCE_PX) active = index
  }
  return active === -1 ? firstMounted : active
}

/** 山峰视觉（ZCode `resolveBarVisualState` 同表）：距离 0 → 2.6 ∕ 1；1 → 1.7 ∕ 0.86；2 → 1.25 ∕ 0.72；余 1 ∕ 0.58。 */
function barVisual(itemIndex, focusIndex) {
  if (focusIndex < 0) return { scale: 1, opacity: 0.58, focus: false }
  const distance = Math.abs(itemIndex - focusIndex)
  if (distance === 0) return { scale: 2.6, opacity: 1, focus: true }
  if (distance === 1) return { scale: 1.7, opacity: 0.86, focus: false }
  if (distance === 2) return { scale: 1.25, opacity: 0.72, focus: false }
  return { scale: 1, opacity: 0.58, focus: false }
}

/** 单帧重涂：条目签名 ∕ 轨距变 ⇒ 全量重建；否则仅刷活动态 ∕ 轨随动（悬浮期零重建 —— 卡不闪）。 */
function paint(strip, list, tip, flow, state) {
  const blocks = state.readBlocks()
  const items = turnItemsOf(blocks)
  const mounted = [...flow.querySelectorAll("[data-block-id]")]
  state.mounted = mounted
  state.headIndex = headIndexOf(blocks.length, mounted.length)
  const scrollable = flow.scrollHeight > flow.clientHeight * 1.15
  strip.toggleAttribute("data-empty", items.length < 2 || !scrollable)
  state.items = items
  if (items.length < 2 || !scrollable) {
    state.signature = ""
    return
  }
  const signature = items.map((item) => item.at).join("|")
  if (signature !== state.signature) {
    // 轨末粘附：重列前轨已滚到底（跟随中的常态）⇒ 重列后仍到底——条目增减时活动刻度往往未变（不触发轨随动），
    // 新刻度会落在轨的可视缘之外（真机：185 条时轨停在 747/757，末条被裁）。
    const rail = list.parentElement
    const atEnd = rail === null || rail.scrollTop >= rail.scrollHeight - rail.clientHeight - 1
    list.textContent = ""
    items.forEach((item, index) => {
      const button = document.createElement("button")
      button.type = "button"
      button.className = "minimap-item"
      button.style.height = `${SLOT_PX}px`
      button.style.transform = `translateY(${index * SLOT_PX}px)`
      button.dataset.index = String(index)
      button.dataset.userPreview = item.userPreview
      button.dataset.assistantPreview = item.assistantPreview
      if (item.error) button.dataset.error = ""
      button.setAttribute("aria-label", t("minimap.jump", { n: index + 1 }))
      const bar = document.createElement("span")
      bar.className = "minimap-bar"
      if (item.error) bar.classList.add("error")
      button.append(bar)
      button.addEventListener("click", () => {
        // 跳转出口在场 ⇒ 一律经它（先停跟——点击落在流外，没有滚动意图可判，否则下一帧贴底把视口拉回）。
        const target = typeof state.onJump === "function"
          ? state.onJump(item.at)
          : (state.mounted[item.at - state.headIndex]?.isConnected === true ? state.mounted[item.at - state.headIndex] : null)
        target?.scrollIntoView({ block: "start", behavior: "instant" })
        scheduleFrom(state)
      })
      button.addEventListener("mouseenter", () => {
        state.focus = Number(button.dataset.index)
        applyVisual(list, state.focus)
        tip.textContent = ""
        const user = document.createElement("p")
        user.className = "minimap-tip-user"
        user.textContent = button.dataset.userPreview
        const assistant = document.createElement("p")
        assistant.className = "minimap-tip-assistant"
        assistant.textContent = button.dataset.assistantPreview
        assistant.toggleAttribute("data-empty", button.dataset.assistantPreview === "")
        tip.append(user, assistant)
        // 定位 = 按钮视口 rect 相对会话列 + **边界夹取**（原 offsetTop 径未算轨滚动 ∕ 居中偏移 ⇒ 卡飞到顶部 —— 真机实测）。
        tip.setAttribute("data-visible", "")
        const columnRect = state.column.getBoundingClientRect()
        const buttonRect = button.getBoundingClientRect()
        const half = tip.offsetHeight / 2 + 12
        const center = buttonRect.top - columnRect.top + buttonRect.height / 2
        tip.style.top = `${Math.min(Math.max(center, half), Math.max(half, columnRect.height - half))}px`
      })
      button.addEventListener("mouseleave", () => {
        state.focus = -1
        applyVisual(list, state.focus)
        tip.removeAttribute("data-visible")
      })
      list.append(button)
    })
    list.style.height = `${items.length * SLOT_PX}px`
    if (rail !== null && atEnd) rail.scrollTop = rail.scrollHeight
    state.signature = signature
  }
  applyActive(list, flow, state)
}

/** 视觉态应用（山峰表 ⇒ 内联样式 → CSS 过渡）。 */
function applyVisual(list, focusIndex) {
  for (const button of list.children) {
    const visual = barVisual(Number(button.dataset.index), focusIndex)
    const bar = button.firstElementChild
    bar.style.transform = `scaleX(${visual.scale})`
    bar.style.opacity = String(visual.opacity)
    bar.classList.toggle("focus", visual.focus)
  }
}

/** 活动态解析 + 轨随动（活动条目出轨 ⇒ 轨滚到其居中位）。缓存的已挂块若已脱离树（重挂后、重涂前的空档）⇒ 现查。 */
function applyActive(list, flow, state) {
  const mounted = state.mounted.length > 0 && state.mounted[0].isConnected !== true
    ? [...flow.querySelectorAll("[data-block-id]")]
    : state.mounted
  const active = resolveActiveIndex(state.items, flow, state.headIndex, mounted)
  if (active === state.active) return
  state.active = active
  for (const button of list.children) {
    const index = Number(button.dataset.index)
    button.setAttribute("data-active", index === active ? "true" : "false")
  }
  const rail = list.parentElement
  const slotTop = active * SLOT_PX
  if (slotTop < rail.scrollTop || slotTop > rail.scrollTop + rail.clientHeight - SLOT_PX * 2) {
    rail.scrollTop = Math.max(0, slotTop - rail.clientHeight / 2)
  }
}

/** 去抖调度（150ms）：`state.timer` 持句柄。 */
function scheduleFrom(state) {
  if (state.timer !== 0) return
  state.timer = setTimeout(() => {
    state.timer = 0
    state.repaint()
  }, 150)
}

/**
 * 装配（一次性 —— `renderer/app.mjs` 消费）：容器缺位 ⇒ 空转；返回 `{ repaint }`。
 *  **定位面 = `.flow-area`（只包对话流），非 `.session`**（2026-10-10 修：后者还含会话控制条与输入区
 *  ⇒ `.minimap { inset-block: 0 }` 把刻度一路铺到输入框下方 —— 用户真机圈红「最低刻度落在输入区」。
 *  同 ZCode：导航栏挂 `@container/conversation`（对话区容器，与输入区兄弟）上、`inset-y-0` 只覆盖对话区）。
 *  `has-minimap` 仍落 `.session`（让位公式锚 = `.session.has-minimap .flow` —— 选择器零改）。
 *  `store` = 状态树（条目取 `state.blocks`——缺位 ⇒ 零条目）；`onJump(blockIndex)` = 跳转出口（返回目标节点；缺位 ⇒ 只跳已挂块）。 */
export function attachMinimap({ store = null, onJump = null } = {}) {
  const session = document.querySelector(".session")
  const flow = document.querySelector('[data-slot="flow"]')
  const area = document.querySelector(".flow-area") ?? session // 兜底：旧骨架（无 flow-area）退原径
  if (area === null || flow === null) return { repaint: () => {} }
  session?.classList.add("has-minimap")

  const strip = document.createElement("div")
  strip.className = "minimap"
  const rail = document.createElement("div")
  rail.className = "minimap-rail"
  const list = document.createElement("div")
  list.className = "minimap-list"
  rail.append(list)
  const tip = document.createElement("div")
  tip.className = "minimap-tip"
  strip.append(rail)
  area.append(strip, tip)

  // `column` 名沿旧（= 提示卡 ∕ 刻度条的定位面）——值与 `tip` 的 offsetParent 同源，rect 数学才自洽。
  const state = {
    signature: "", items: [], mounted: [], headIndex: 0, active: -1, focus: -1, column: area, onJump, timer: 0,
    readBlocks: () => (typeof store?.get === "function" ? store.get()?.blocks : []),
    repaint: () => paint(strip, list, tip, flow, state),
  }
  new MutationObserver(() => scheduleFrom(state)).observe(flow, { childList: true, subtree: true })
  if (typeof ResizeObserver === "function") new ResizeObserver(() => scheduleFrom(state)).observe(flow)
  if (typeof store?.subscribe === "function") {
    store.subscribe((next, changedKeys) => {
      const keys = Array.isArray(changedKeys) ? changedKeys : ["blocks"]
      if (keys.includes("blocks") || keys.includes("activeSession")) scheduleFrom(state)
    })
  }
  flow.addEventListener("scroll", () => applyActive(list, flow, state), { passive: true })
  rail.addEventListener("scroll", () => { state.focus = -1; applyVisual(list, state.focus) })

  state.repaint()
  return { repaint: state.repaint }
}
