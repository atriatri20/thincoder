/**
 * chat-follow.mjs — 对话流「跟随意图」登记（fork 2026-12-20 · 对齐 ZCode 4 时间线滚动锚：following = **用户滚动意图**）。
 *
 * 背景：上游滚动接线（`app.mjs` ← `views/chat-scroll.mjs`）按**几何**判上滚——任一 scroll 事件离底 ≥100px 即
 * `following = false`。但 scroll 事件不全是用户滚出来的：内容增减引起的钳位 ∕ 锚定调整同样派发。历史预载期布局未稳
 * （面板落位 ∕ 块真实高度回填），一次这样的瞬时事件就把长会话判成「用户上滚」——渲染窗随之逐页增长（150 → 1200+ 块）、
 * 视口停在离底 170px 处挂着「回到最新」药丸（真机冷启复现）。
 *
 * 判据：停跟只认**近期真实滚动输入**（滚轮 ∕ 触摸 ∕ 流内按键 ∕ 流内按下〔滚动条拖动 ∕ 选区拖曳自动滚 ∕ 中键自动滚〕），
 * 输入后 `INTENT_TTL_MS` 内的 scroll 事件才允许改写跟随态；程序化滚动（贴底 ∕ 药丸回底 ∕ 补偿）与布局事件零意图 ⇒ 不改。
 * 复跟（回到底 ⇒ `following = true`）仍走上游几何判据，不设门。
 * 纯判据零 DOM 依赖（`root` 只用 `addEventListener` ∕ 几何读数——假 root 可注入）；零 `node:` ∕ 零裸包。
 */

/** 意图有效期：末次滚动输入后这么久内的 scroll 事件才算用户滚动（平滑滚动尾部余波也在窗内）。 */
export const INTENT_TTL_MS = 1200

/** 流内可滚动按键（方向 ∕ 翻页 ∕ 首尾 ∕ 空格翻页；Tab = 键盘焦点游走引起的滚入视口同算用户导航）。 */
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " ", "Spacebar", "Tab"])

/** 按键是否滚动键（`event.key`，大小写敏感；`Space` 以 `event.code` 兜底）。 */
export function isScrollKey(event) {
  const key = event?.key
  return typeof key === "string" && SCROLL_KEYS.has(key) || event?.code === "Space"
}

/**
 * 指针是否落在滚动条上：客户区之外、边框盒之内（右竖条 ∕ 下横条）。`clientWidth/Height` 不含滚动条与边框，
 * `offsetWidth/Height` 含——无框容器下二者之差即滚动条厚。几何全由调用方给（可单测）。
 */
export function hitsScrollbar({ clientX, clientY, left, top, clientWidth, clientHeight, offsetWidth, offsetHeight }) {
  const x = clientX - left
  const y = clientY - top
  const onY = x >= clientWidth && x < offsetWidth
  const onX = y >= clientHeight && y < offsetHeight
  return onY || onX
}

/** 意图登记器（`now` 可注入——假钟单测）：`mark()` 记一次输入；`recent()` 判是否在有效期内；`clear()` 清零。 */
export function createScrollIntent({ now = () => Date.now(), ttl = INTENT_TTL_MS } = {}) {
  let lastAt = null
  return {
    mark() { lastAt = now() },
    recent(at = now()) { return lastAt !== null && at - lastAt < ttl },
    clear() { lastAt = null },
    get lastAt() { return lastAt },
  }
}

/**
 * 接线（装配一次）：在流根上登记四类输入 ⇒ `intent.mark()`。监听全 `passive` + 捕获（不拦事件、不吃默认行为）。
 * `keydown` 只在焦点位于流内时到达（流外按键〔输入区方向键〕滚的不是本流）。返回注销函数；根缺位 ⇒ 空操作。
 */
export function attachScrollIntent(root, intent) {
  if (!root || typeof root.addEventListener !== "function" || intent === null || intent === undefined) return () => {}
  const mark = () => intent.mark()
  const onKey = (event) => { if (isScrollKey(event)) mark() }
  root.addEventListener("wheel", mark, { passive: true, capture: true })
  root.addEventListener("touchstart", mark, { passive: true, capture: true })
  root.addEventListener("touchmove", mark, { passive: true, capture: true })
  root.addEventListener("pointerdown", mark, { passive: true, capture: true })
  root.addEventListener("keydown", onKey, { capture: true })
  return () => {
    root.removeEventListener("wheel", mark, { capture: true })
    root.removeEventListener("touchstart", mark, { capture: true })
    root.removeEventListener("touchmove", mark, { capture: true })
    root.removeEventListener("pointerdown", mark, { capture: true })
    root.removeEventListener("keydown", onKey, { capture: true })
  }
}
