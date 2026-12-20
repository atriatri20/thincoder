/**
 * ui-font.mjs — 界面字号（fork 2026-12-20 · 第二档项 6 —— **规格参照 ZCode `docs/ui/settings-appearance.md`**：
 * 数值输入 12–20px、默认 14；只驱动字号变量，根字号与图标 ∕ 布局尺寸不动）。
 * 机制 = **chrome 级状态直写**（沿 `theme.mjs` 三态 ∕ 主题色同律）：载体 = `documentElement` 的 inline `--fs`
 * （`theme.css` 基线 `--fs: 14px` 的唯一覆写点；缺省值 ⇒ 摘 inline —— 零覆写，上游样式单源不破）；
 * 单写者 = 本档（`initUiFont` 装配期一次 ∥ `setUiFont` 出口）；持久化 = 渲染面 `localStorage`（键 `thincoder.uiFont`）。
 * 消费面 = 全仓 `font-size: var(--fs)`（上游样式单源）+ `beauty.css` 的相对算式 `calc(var(--fs) ± Npx)`；
 * 字形 ∕ 图标钮保持固定像素（规格：图标和布局尺寸不随文字大小改变）。
 * 注入缝 `{ doc, storage }` ⇒ 平 node 直测；零 `store` ∥ 零 `events` 依赖（切片镜面由设置面出口写）；零 `node:` ∕ 零裸包。
 */

/** 存储键（整数 px 串）。 */
const KEY = "thincoder.uiFont"
/** 取值域与缺省（ZCode 规格同值）。 */
export const UI_FONT_MIN = 12
export const UI_FONT_MAX = 20
export const UI_FONT_DEFAULT = 14

/** 缺省存储（浏览器 `localStorage`；取面缺位 ∥ 访问抛 ⇒ `null`）。 */
function defaultStorage() {
  try {
    return globalThis.localStorage ?? null
  } catch (error) {
    console.error("[ui-font] localStorage unavailable:", error)
    return null
  }
}

/** 值归一（纯函数）：数 ∕ 数值串 ⇒ 取整后钳到取值域；其余（缺 ∥ 空串 ∥ 非数 ∥ 非有限）⇒ `null`（拒收 —— 调用面还原输入）。
 *  空串先判：`Number("")` 是 0，不先拦会被钳成下限 12。 */
export function normalizeUiFont(raw) {
  if (typeof raw === "string" && raw.trim() === "") return null
  const value = typeof raw === "string" ? Number(raw.trim()) : raw
  if (typeof value !== "number" || !Number.isFinite(value)) return null
  return Math.min(UI_FONT_MAX, Math.max(UI_FONT_MIN, Math.round(value)))
}

/** 读存储（捕获 + 零静默）：缺 storage / 读抛 / 非法 ⇒ `null`。 */
function readStored(storage) {
  if (!storage || typeof storage.getItem !== "function") return null
  try {
    return normalizeUiFont(storage.getItem(KEY))
  } catch (error) {
    console.error("[ui-font] uiFont read failed:", error)
    return null
  }
}

/** 写存储（捕获 + 零静默 —— fail-soft：写失败仅记错，本次会话内照常生效）。 */
function writeStored(storage, value) {
  if (!storage || typeof storage.setItem !== "function") return
  try {
    storage.setItem(KEY, String(value))
  } catch (error) {
    console.error("[ui-font] uiFont write failed:", error)
  }
}

/** 状态应用（**唯一写径**）：缺省值 ⇒ 摘 inline；否则 inline `--fs` 落地。 */
function applyFont(doc, value) {
  if (value === UI_FONT_DEFAULT) doc.documentElement.style.removeProperty("--fs")
  else doc.documentElement.style.setProperty("--fs", `${value}px`)
}

/** 装配入口（`renderer/app.mjs` 装配期一次）：读存储 ⇒ 归一 ⇒ 落地 ⇒ 返落地值（存储缺 ∥ 非法 ⇒ 缺省值，零写回）。 */
export function initUiFont({ doc = globalThis.document, storage = defaultStorage() } = {}) {
  const value = readStored(storage) ?? UI_FONT_DEFAULT
  applyFont(doc, value)
  return value
}

/** 出口（设置面数值输入 ⇒ 本径）：归一 ⇒ 应用 + 落存储 ⇒ 返落地值；非法 ⇒ `null` + 记错（零写零改）。 */
export function setUiFont(raw, { doc = globalThis.document, storage = defaultStorage() } = {}) {
  const value = normalizeUiFont(raw)
  if (value === null) {
    console.error(`[ui-font] setUiFont refused invalid value: ${String(raw)}`)
    return null
  }
  applyFont(doc, value)
  writeStored(storage, value)
  return value
}

/** 当前落地值（读面）：inline `--fs` 的整数 px；缺席 ∥ 非法 ⇒ 缺省值。 */
export function currentUiFont(doc = globalThis.document) {
  const raw = doc?.documentElement?.style?.getProperty?.("--fs") ?? ""
  return normalizeUiFont(raw.replace(/px$/u, "").trim()) ?? UI_FONT_DEFAULT
}
