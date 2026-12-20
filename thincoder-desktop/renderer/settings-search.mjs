/**
 * settings-search.mjs — 设置面搜索（fork 2026-12-20 · 对齐 ZCode 4 设置页搜索：行过滤 ∕ 命中高亮 ∕ 导航命中数）。
 *
 * 面形：导航卡顶部的搜索框。上游设置树每次重绘整树重建（`mount-settings.mjs` 唯一重绘点）⇒ 本档在重建后回填——
 * 查询词 ∕ 焦点意图 ∕ 过滤态全部自持，重绘对用户不可见（输入途中不丢字 ∕ 不丢焦点）。
 * 行为：① 当前段按行过滤（行 = `.settings-row` ∕ `.settings-field-row`，嵌套行归最外层；行文本含**全部**查询词才留）
 *         + 命中行高亮 + 全空的组卡隐藏；
 *       ② 导航条目标各段命中数——他段经上游构树函数（`settingsModel` ∕ `settingsTree`）取行文本（纯描述符，零 DOM）；
 *       ③ 回车 = 跳到下一个有命中的段；Esc = 先清查询（查询已空则不拦——沿上游关面径）。
 * 纯判据（`splitTerms` ∕ `matches` ∕ `rowTextsOf` ∕ `countHits`）零 DOM 可单测。词面两语自持（不动上游词表——键数对账零涉）。
 * 零 `node:` ∕ 零裸包。
 */
import { NAV_SECTIONS, settingsModel, settingsTree } from "./views/settings.mjs"
import { locale } from "./i18n.mjs"

/** 搜索框槽位（`data-slot`）；CSS 消费面。 */
export const SEARCH_SLOT = "settings-search"
/** 未命中行 ∕ 空组卡的隐藏类；命中行的高亮类。 */
export const HIDE_CLASS = "settings-search-hide"
export const HIT_CLASS = "settings-search-hit"

const HOST_SEL = '[data-slot="settings"]'
const ROW_SEL = ".settings-row, .settings-field-row"
const ROW_RE = /\bsettings-(?:field-)?row\b/
/** 描述符里参与匹配的可读属性（可及名 ∕ 占位 ∕ 标签 ∕ 替代文本）。`title` 不入：描述树里有、落 DOM 时被上游丢
 *  （代理拨杆标签的 title）⇒ 两侧口径对不上（他段命中数虚高）。 */
const TEXT_PROPS = ["aria-label", "placeholder", "label", "alt"]
const TEXT_PROPS_SEL = "[aria-label], [placeholder], [label], [alt]"

const WORDS = {
  zh: { placeholder: "搜索设置", empty: "无匹配", hits: (n) => `${n} 项命中` },
  en: { placeholder: "Search settings", empty: "No matches", hits: (n) => `${n} match${n === 1 ? "" : "es"}` },
}
const word = (key, n) => {
  const entry = (WORDS[locale()] ?? WORDS.en)[key]
  return typeof entry === "function" ? entry(n) : entry
}

/** 查询词拆分：空白分词、归一小写（纯函数）。 */
export function splitTerms(query) {
  return String(query ?? "").trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
}

/** 命中判据：空查询恒命中；否则文本须含全部查询词（纯函数）。 */
export function matches(query, text) {
  const terms = splitTerms(query)
  if (terms.length === 0) return true
  const hay = String(text ?? "").toLocaleLowerCase()
  return terms.every((term) => hay.includes(term))
}

/** 描述符树 → 行文本表：行 = 类名含 `settings-row` ∥ `settings-field-row` 的节点（嵌套行归最外层）；
 *  文本 = 该行子树全部字符串 + 可读属性。 */
export function rowTextsOf(tree) {
  const out = []
  const textOf = (node) => {
    if (node === null || node === undefined) return ""
    if (typeof node !== "object") return `${node} `
    const props = node.props ?? {}
    let text = TEXT_PROPS.map((name) => (typeof props[name] === "string" ? `${props[name]} ` : "")).join("")
    const children = Array.isArray(node.children) ? node.children : node.children !== undefined && node.children !== null ? [node.children] : []
    for (const child of children) text += textOf(child)
    return text
  }
  const walk = (node) => {
    if (node === null || typeof node !== "object") return
    if (ROW_RE.test(String(node.props?.class ?? ""))) {
      out.push(textOf(node))
      return
    }
    const children = Array.isArray(node.children) ? node.children : node.children !== undefined && node.children !== null ? [node.children] : []
    for (const child of children) walk(child)
  }
  walk(tree)
  return out
}

/** 命中计数（纯函数）。 */
export function countHits(texts, query) {
  return texts.reduce((n, text) => n + (matches(query, text) ? 1 : 0), 0)
}

/** DOM 行文本：与描述符同口径（文本内容 + 行自身 ∕ 后代的可读属性）——当前段与他段的命中数才对得上。 */
export function domRowText(row) {
  let text = row.textContent ?? ""
  const props = (el) => { for (const name of TEXT_PROPS) { const value = el.getAttribute?.(name); if (typeof value === "string") text += ` ${value}` } }
  props(row)
  for (const el of row.querySelectorAll(TEXT_PROPS_SEL)) props(el)
  return text
}

/**
 * 装配（一次）：观察设置槽 ⇒ 树在则回填搜索框并施过滤。`store` 缺位 ⇒ 他段命中数不出（当前段过滤照常）。
 * 返回 `{ detach }`；槽缺位 ⇒ 空操作。
 */
export function attachSettingsSearch({ store } = {}) {
  const host = document.querySelector(HOST_SEL)
  if (!host) return { detach: () => {} }
  let query = ""
  let wantFocus = false
  let node = null
  let status = null
  let indexCache = null

  const activeNav = () => host.querySelector(".settings-page")?.getAttribute("data-nav") ?? null

  /** 他段行文本（按 state 身份缓存——state 不可变，换对象即失效）。 */
  const hitsFor = (name, state) => {
    if (indexCache?.state !== state) indexCache = { state, map: new Map() }
    if (!indexCache.map.has(name)) {
      let texts = []
      try {
        const model = settingsModel({ ...state, settings: { ...state.settings, nav: name } })
        texts = rowTextsOf(settingsTree(model))
      } catch {
        texts = []
      }
      indexCache.map.set(name, texts)
    }
    return countHits(indexCache.map.get(name), query)
  }

  const setHits = (item, count, terms) => {
    const next = terms.length > 0 && count > 0 ? String(count) : null
    if (item.getAttribute("data-hits") !== next) {
      if (next === null) item.removeAttribute("data-hits")
      else item.setAttribute("data-hits", next)
    }
  }

  /** 施过滤（幂等）：当前段行 ∕ 组卡 ∕ 读数 ∕ 导航徽标。 */
  const apply = () => {
    const content = host.querySelector(".settings-content")
    const nav = host.querySelector(".settings-nav")
    if (!content || !nav) return
    const terms = splitTerms(query)
    const all = [...content.querySelectorAll(ROW_SEL)]
    const rows = all.filter((row) => row.parentElement?.closest(ROW_SEL) === null)
    let hits = 0
    for (const row of rows) {
      const hit = terms.length === 0 || matches(query, domRowText(row))
      if (terms.length > 0 && hit) hits += 1
      row.classList.toggle(HIDE_CLASS, terms.length > 0 && !hit)
      row.classList.toggle(HIT_CLASS, terms.length > 0 && hit)
    }
    for (const form of content.querySelectorAll(".settings-form")) {
      const inner = form.querySelectorAll(ROW_SEL)
      form.classList.toggle(HIDE_CLASS, terms.length > 0 && inner.length > 0 && [...inner].every((row) => row.classList.contains(HIDE_CLASS)))
    }
    // 读数「值变才写」——本档自观察槽内子树：同值重写文本节点仍是变动记录 ⇒ 观察 → 施过滤 → 重写 → … 自激循环（真机：输入即崩）。
    if (status !== null) {
      const text = terms.length === 0 ? "" : hits > 0 ? word("hits", hits) : word("empty")
      if (status.textContent !== text) status.textContent = text
    }
    if (nav.hasAttribute("data-searching") !== terms.length > 0) nav.toggleAttribute("data-searching")
    const state = typeof store?.get === "function" ? store.get() : null
    const active = activeNav()
    for (const item of nav.querySelectorAll(".settings-nav-item[data-section]")) {
      const name = item.getAttribute("data-section")
      setHits(item, name === active ? hits : state !== null && NAV_SECTIONS.some((s) => s.name === name) ? hitsFor(name, state) : 0, terms)
    }
  }

  const jump = () => {
    const nav = host.querySelector(".settings-nav")
    const items = nav ? [...nav.querySelectorAll(".settings-nav-item[data-section]")] : []
    if (items.length === 0) return
    const at = items.findIndex((item) => item.classList.contains("active"))
    for (let step = 1; step <= items.length; step += 1) {
      const item = items[(at + step + items.length) % items.length]
      if (item.hasAttribute("data-hits")) {
        item.click()
        return
      }
    }
  }

  /** 回填搜索框（树重建后原节点已随旧树丢弃）。 */
  const inject = (nav) => {
    node = document.createElement("input")
    node.type = "search"
    node.className = "settings-search"
    node.setAttribute("data-slot", SEARCH_SLOT)
    node.setAttribute("aria-label", word("placeholder"))
    node.placeholder = word("placeholder")
    node.autocomplete = "off"
    node.value = query
    status = document.createElement("div")
    status.className = "settings-search-status"
    status.setAttribute("aria-live", "polite")
    nav.prepend(node, status)
    node.addEventListener("input", () => { wantFocus = true; query = node.value; apply() })
    node.addEventListener("focus", () => { wantFocus = true })
    // 失焦落到别的元素上才算离开搜索框（树重建移除节点时 relatedTarget 为空 ⇒ 保持焦点意图，重建后回焦）。
    node.addEventListener("blur", (event) => { if (event.relatedTarget !== null) wantFocus = false })
    node.addEventListener("keydown", (event) => {
      if (event.key === "Enter") { event.preventDefault(); jump() }
      else if (event.key === "Escape" && query !== "") { event.preventDefault(); event.stopPropagation(); query = ""; node.value = ""; apply() }
    })
    if (wantFocus) {
      node.focus()
      node.setSelectionRange(query.length, query.length)
    }
  }

  const sync = () => {
    const nav = host.querySelector(".settings-nav")
    if (nav === null) {
      // 设置面关（∥ 向导占槽）⇒ 查询与焦点意图清零（下次开面从空查询起）。
      query = ""
      wantFocus = false
      node = null
      status = null
      return
    }
    if (node === null || !node.isConnected) inject(nav)
    apply()
  }

  const observer = new MutationObserver(sync)
  observer.observe(host, { childList: true, subtree: true })
  sync()
  return { detach: () => observer.disconnect() }
}
