/**
 * sidebar-width.mjs — 侧栏拖宽（fork 2026-12-20 · 第二档项 7）：**chrome 级直写面**（沿 `pool-width.mjs` 同律 —— 不落 store
 * 切片 ∥ 不进帧分派面 ∥ 零 IPC）。数值参照 ZCode `app-shell/WorkspaceShellLayout.tsx`：默认 ∕ 最小 264px，最大 = 窗宽的一半。
 * 单一权威链：未拖过（无存储值）⇒ **零内联写**（`--sidebar-w` 缺省 = 样式表的 264px）；拖过 ⇒ 以用户值为唯一决策者。
 * 界 = CSS 单落点（`beauty.css` `.sidebar { width: var(--sidebar-w, 264px); min-width: 264px; max-width: 50vw }`）：
 * 越界钳制归样式，松手后**读回实宽**落存储（所见即所存）。
 * 交互（指针事件族，监听挂 `document` ∕ `window` 而非拖柄 —— 侧栏每次重绘整树重挂，拖柄若在重绘中被换掉，
 * 捕获在它身上的监听与指针捕获一并失效；挂在外层则拖动跨重绘不断）：按下（记起始宽 + 起始 x · `preventDefault` ·
 * `body.sidebar-resizing`）⇒ 拖动预览（`next = 起始宽 + (当前x − 起始x)` ⇒ CSSOM 变量写，rAF 合帧）⇒ 松手落定
 * （刷一拍 ⇒ 读回实宽 ⇒ 归一写回 + 落存储 + 撤类）；`pointerup` ∥ `pointercancel` 同径。
 * 键盘（拖柄聚焦）：→ +16px ∕ ← −16px（即改即存）。
 * 持久化 = 渲染面 `localStorage`（键 `thincoder.sidebar.width` · 整数 px）；读 ∥ 写皆捕获 + `console.error`（零静默）。
 * 注入缝 `{ doc, win, storage }` ⇒ 平 node 直测；零 `store` ∥ 零 `events` 依赖；零 `node:` ∕ 零裸包。
 */
import { t } from "./i18n.mjs"

const KEY = "thincoder.sidebar.width" // 存储键（整数 px 串）
const ANCHOR = "[data-sidebar-resizer]" // 拖柄锚（骨架单源 = `renderer/index.html`，静态件住侧栏槽内）
const SIDEBAR = '[data-slot="sidebar"]'
const ACTIVE_CLASS = "sidebar-resizing" // 拖动期 body 类（`beauty.css`：全局 col-resize + 禁选）
/** 取值域：最小 = 默认宽；键盘步长。上限由样式（窗宽一半）钳制。 */
export const SIDEBAR_MIN = 264
export const KEY_STEP = 16

/** 值解析（纯函数）：串且正有限数 ⇒ 数值；其余 ⇒ `null`（视同未拖过）。 */
export function parseWidth(raw) {
  if (typeof raw !== "string" || raw.trim() === "") return null
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? value : null
}

/** 拖动算式（纯函数）：`起始宽 + (当前x − 起始x)`，取整后钳到 [最小, 窗宽一半]。 */
export function nextWidth(startWidth, startX, clientX, viewportWidth) {
  const raw = Math.round((Number(startWidth) || 0) + ((Number(clientX) || 0) - (Number(startX) || 0)))
  const max = Math.max(SIDEBAR_MIN, Math.round((Number(viewportWidth) || 0) / 2))
  return Math.min(max, Math.max(SIDEBAR_MIN, raw))
}

/** 键盘步进（纯函数）：`ArrowRight` ∕ `ArrowLeft` ⇒ 步进后的宽；其余键 ⇒ `null`（零动作）。 */
export function keyboardWidth(currentWidth, key, viewportWidth) {
  if (key !== "ArrowRight" && key !== "ArrowLeft") return null
  const step = key === "ArrowRight" ? KEY_STEP : -KEY_STEP
  return nextWidth(currentWidth, 0, step, viewportWidth)
}

/** 读存储（捕获 + 零静默）：缺 storage / 读抛 ⇒ `null`（视同未拖过）。 */
function readStored(storage) {
  if (!storage || typeof storage.getItem !== "function") return null
  try {
    return parseWidth(storage.getItem(KEY))
  } catch (error) {
    console.error("[sidebar-width] read failed:", error)
    return null
  }
}

/** 写存储（捕获 + 零静默 —— fail-soft：写失败仅记错，本次会话内照常生效）。 */
function writeStored(storage, value) {
  if (!storage || typeof storage.setItem !== "function") return
  try {
    storage.setItem(KEY, String(value))
  } catch (error) {
    console.error("[sidebar-width] write failed:", error)
  }
}

/** 拖柄可及名注入（`t("sidebar.resize")` ⇒ `aria-label`）：调用两处 = 词表置位点（装配 ∥ 语言切换）。 */
export function refreshSidebarResizerLabel({ doc = document, root = doc?.querySelector?.(ANCHOR) } = {}) {
  if (!root || typeof root.setAttribute !== "function") return
  root.setAttribute("aria-label", t("sidebar.resize"))
  root.title = ""
}

/** 装配入口（`renderer/app.mjs` 装配期一次）：读存储 ⇒ 内联 `--sidebar-w`（拖过才写）⇒ 拖柄接线。骨架缺位 ⇒ 空转。 */
export function initSidebarWidth({ doc = document, win = window, storage = win?.localStorage ?? null } = {}) {
  const docEl = doc.documentElement
  const apply = (value) => docEl.style.setProperty("--sidebar-w", `${value}px`) // 写径 = CSSOM（唯一写径）
  const stored = readStored(storage)
  if (stored !== null) apply(Math.max(SIDEBAR_MIN, Math.round(stored)))
  const anchor = () => doc.querySelector(ANCHOR)
  let dragging = false
  let startX = 0
  let startWidth = 0
  let pending = null
  let rafId = null

  /** 落定：读回侧栏实宽（样式钳制后的值）⇒ 归一写回 + 落存储。 */
  const settleWidth = () => {
    const sidebar = doc.querySelector(SIDEBAR)
    const width = sidebar ? Math.round(sidebar.getBoundingClientRect().width) : pending
    if (typeof width === "number" && Number.isFinite(width) && width >= SIDEBAR_MIN) {
      apply(width)
      writeStored(storage, width)
    }
    return width
  }

  /** 帧刷（rAF 合帧体）：写待值；无待值 ⇒ 零写。 */
  function flush() {
    rafId = null
    if (pending === null) return
    apply(pending)
    pending = null
  }

  /** 松手 ∕ `pointercancel` 同径落定：撤帧 + 同步落待值（不丢末位）⇒ 读回实宽落存储 + 撤类。 */
  function settle() {
    if (!dragging) return
    dragging = false
    if (rafId !== null) {
      win.cancelAnimationFrame(rafId)
      rafId = null
      if (pending !== null) {
        apply(pending)
        pending = null
      }
    }
    settleWidth()
    doc.body?.classList?.remove(ACTIVE_CLASS)
  }

  function onPointerDown(event) {
    const handle = event.target?.closest?.(ANCHOR)
    const sidebar = doc.querySelector(SIDEBAR)
    if (!handle || !sidebar || event.button !== 0) return
    dragging = true
    startX = event.clientX
    startWidth = sidebar.getBoundingClientRect().width
    // 指针捕获：拖出窗口再拖回来不丢事件（活动池拖柄同款）；捕获元素若被重绘换掉 ⇒ 捕获隐式释放，
    // 监听挂在外层 ⇒ 窗内的拖动照常不断。
    try {
      handle.setPointerCapture?.(event.pointerId)
    } catch (error) {
      console.error("[sidebar-width] pointer capture failed:", error)
    }
    event.preventDefault()
    doc.body?.classList?.add(ACTIVE_CLASS)
  }

  function onPointerMove(event) {
    if (!dragging) return
    pending = nextWidth(startWidth, startX, event.clientX, win.innerWidth)
    if (rafId === null) rafId = win.requestAnimationFrame(flush)
  }

  function onKeyDown(event) {
    const handle = event.target?.closest?.(ANCHOR)
    const sidebar = doc.querySelector(SIDEBAR)
    if (!handle || !sidebar) return
    const next = keyboardWidth(sidebar.getBoundingClientRect().width, event.key, win.innerWidth)
    if (next === null) return
    event.preventDefault?.()
    apply(next)
    settleWidth()
  }

  doc.addEventListener("pointerdown", onPointerDown)
  win.addEventListener("pointermove", onPointerMove)
  win.addEventListener("pointerup", settle)
  win.addEventListener("pointercancel", settle)
  doc.addEventListener("keydown", onKeyDown)
  refreshSidebarResizerLabel({ doc })
}
