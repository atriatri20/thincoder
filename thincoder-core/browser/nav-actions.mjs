/**
 * browser/nav-actions.mjs — 导航与视口三动作：back（历史回退）∥ resize（视口尺寸）∥ find（快照内定位）
 * （BROWSER-TOOL.md §2.2 三行 ∥ §6 KD-35 —— 批 #275）。
 *
 * 会话能力一律经句柄取（`h.call` / `h.evalRaw` / `h.ensureSession` / `h.takeSnapshot` / `h.waitForReady`）——
 * 本档不 import `session.mjs`（DAG 单向，§5 拆分决定）。
 *
 * **back** = `Page.getNavigationHistory` → `Page.navigateToHistoryEntry`（历史环的上一格；环由浏览器维护，
 * 跨 navigate 存活）。回执与 navigate 同形（落地 URL + 内联新页快照——回退就是一次导航，语义同一口径）。
 * 环空（只有一条 about:blank 起步记录）⇒ 显式拒，不静默无操作。
 *
 * **resize** = `Emulation.setDeviceMetricsOverride`（视口尺寸 = 浏览器视口的 CSS 像素；
 * `deviceScaleFactor: 1` ∥ `mobile: false`——只动尺寸，不动 DPR 与移动标志）。回执读**页面实测**的
 * innerWidth/innerHeight（不是请求值——页面可能因滚动条或最小宽度而给出别的值，读实测才诚实）。
 *
 * **find** = 快照行过滤：取一份快照清单文本（`takeSnapshot`——一条 `Runtime.evaluate`，不是额外往返），
 * 按 text 不区分大小写筛元素行（`e<N> …` 行；页摘与截断标记行不参与筛选）。命中的 ref 就是清单里的原号——
 * 调用方**不必自己再拍一次快照**（F-BT4 的稳定键保证 ref 跨快照复用）。零命中 ⇒ 明示回执（含原快照规模
 * ——模型据此判断是「词不对」还是「清单被截断了」）。
 * 为什么现取而不消费缓存：消费缓存要在会话档多养一份「最近快照文本」的状态面，还得处理它与页面漂移的
 * 时序；而现取的那一条命令与 `navigate` / `back` 末尾做的是同一件事，收益是「筛的永远是当下的页面」。
 */

import { DEFAULT_MAX } from "./snapshot.mjs"

/** back（§2.2）：历史环回退一格；回执 = navigate 同形。 */
async function actBack(args, ctx, h) {
  await h.ensureSession(args)
  const info = await h.pageInfo()
  const history = await h.call("Page.getNavigationHistory")
  const entries = Array.isArray(history?.entries) ? history.entries : []
  const current = Number(history?.currentIndex ?? -1)
  if (current <= 0) {
    throw new Error("back: no history entry to go back to — this session's history starts at the current page")
  }
  const target = entries[current - 1]
  if (!target?.entryId) {
    throw new Error("back: the previous history entry is unreadable — run navigate instead")
  }
  await h.call("Page.navigateToHistoryEntry", { entryId: target.entryId })
  await h.waitForReady()
  const snap = await h.takeSnapshot({ max: DEFAULT_MAX })
  return `[back] ${info.url} → ${snap.url}\n${snap.text}`
}

/** resize（§2.2）：视口尺寸 override；回执读页面实测值。 */
async function actResize(args, ctx, h) {
  const width = Math.floor(Number(args.width))
  const height = Math.floor(Number(args.height))
  // 动作面自保（门面 `validateArgs` 已用 coord 挡过一道）：非有限值不得发 override——`NaN` 会被 CDP
  // 收成一个无法解释的尺寸，而那句话读起来像页面自己变窄了。
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error("resize requires positive width and height (CSS pixels)")
  }
  await h.ensureSession(args)
  await h.call("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  })
  const actual = await h.evalRaw("({ w: window.innerWidth, h: window.innerHeight })")
  const shownW = Number(actual?.w ?? width)
  const shownH = Number(actual?.h ?? height)
  const drifted = shownW !== width || shownH !== height
  return `[resize] ${width}×${height}${drifted ? ` → page reports ${shownW}×${shownH} (scrollbars or a minimum width may differ)` : ""}`
}

/** find（§2.2）：快照元素行过滤（一次 `takeSnapshot` = 一条 `Runtime.evaluate`，不额外产生 CDP 往返）；命中行携原 ref 号。 */
async function actFind(args, ctx, h) {
  await h.ensureSession(args)
  const wanted = String(args.text).toLowerCase()
  // 动作面自保（门面 `validateArgs` 已挡一道）：缺 text 不得静默搜字面 "undefined"——那是个永不命中的词，
  // 模型会把它读成「页面上真没有这个词」。
  if (typeof args.text !== "string" || args.text === "") {
    throw new Error("find requires text")
  }
  const snap = await h.takeSnapshot({ max: DEFAULT_MAX })
  const lines = snap.text.split("\n")
  const matched = lines.filter((line) => /^e\d+ /.test(line) && line.toLowerCase().includes(wanted))
  const total = lines.filter((line) => /^e\d+ /.test(line)).length
  if (matched.length === 0) {
    // 措词典实：本动作**现取了一份快照**再筛（不读缓存）——零命中是「这份当下的清单里没有这个词」，
    // 不是「清单旧了」；旧句「run snapshot to refresh it」会让模型白花一轮去拍一张一模一样的快照。
    return `[find] no element line contains "${args.text}" — searched a fresh snapshot (${total} element lines, taken just now); narrow the page or act on the page directly`
  }
  const shown = matched.slice(0, 20)
  const head = `[find] ${matched.length} of ${total} element lines contain "${args.text}" (refs are the snapshot's own — act on them directly)`
  const tail = matched.length > shown.length ? `\n[truncated: showing ${shown.length} of ${matched.length} — narrow the text]` : ""
  return `${head}\n${shown.join("\n")}${tail}`
}

/** 导航与视口三动作分发表（会话档并入总表——§13「对齐（形）」）。 */
export const NAV_ACTIONS = { back: actBack, resize: actResize, find: actFind }