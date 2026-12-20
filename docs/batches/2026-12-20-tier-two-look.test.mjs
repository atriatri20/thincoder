/** 批档测试（fork 2026-12-20 · 第二档 · 观感四项）：工具行去卡片（样式契约）、上下文用量圆环（纯判据 + 接线）、
 *  界面字号（取值域 ∕ 归一 ∕ 持久化 ∕ 设置面提交序）、侧栏拖宽（算式 ∕ 键盘步进 ∕ 解析 + 骨架与重绘契约）、词表两语。
 *  纯 node（`registerHooks` 解 `/rc/`）；DOM 面用极简 stub。 */
import { registerHooks } from "node:module"
import { pathToFileURL } from "node:url"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { readFileSync } from "node:fs"

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, "..", "..")
const url = (rel) => pathToFileURL(join(ROOT, rel)).href
registerHooks({
  resolve(spec, context, next) {
    if (spec.startsWith("/rc/")) return { url: url(`thincoder-render-core/${spec.slice(4)}`), shortCircuit: true, format: "module" }
    if (spec.startsWith("@thincoder/core/")) return { url: url(`thincoder-core/${spec.slice("@thincoder/core/".length)}`), shortCircuit: true, format: "module" }
    return next(spec, context)
  },
})

import { test } from "node:test"
import assert from "node:assert/strict"

const mod = (rel) => import(url(rel))
const source = (rel) => readFileSync(join(ROOT, rel), "utf8")

/* ── 项 4 · 工具行去卡片 ───────────────────────────── */
test("① 工具行去卡片：卡壳三件与圆角全撤；头行弱化色单行、悬停只提亮文字；展开结果 = 行下淡填充圆角块", async () => {
  const css = source("thincoder-desktop/renderer/beauty.css")
  const block = css.match(/^\.block-tool \{([^}]*)\}/m)?.[1] ?? ""
  for (const decl of ["border: 0;", "border-radius: 0;", "background: transparent;", "box-shadow: none;"]) assert.ok(block.includes(decl), `.block-tool 缺 ${decl}`)
  assert.match(css, /^\.tool-head \{[^}]*border-radius: 0;[^}]*color: var\(--fg-muted\);/m, "头行弱化色、无圆角")
  assert.match(css, /^\.tool-head:not\(:disabled\):hover \{ background: transparent; color: var\(--fg\); \}/m, "悬停只提亮文字、不出底")
  assert.match(css, /^\.tool-result \{[^}]*border: 0;[^}]*border-radius: 10px;[^}]*background: color-mix\(in srgb, var\(--fg\) 5%, transparent\);/m, "结果区淡填充圆角块、无描边")
  const after = css.slice(css.indexOf("/* 工具行去卡片"))
  assert.equal(/\.block-tool \{[^}]*border: 1px solid var\(--line\)/.test(after.slice(0, after.indexOf("/* 错误横幅"))), false, "旧卡壳规则零存")
})

/* ── 项 5 · 上下文用量圆环 ─────────────────────────── */
test("② 圆环虚线：比例钳制（<0 ∕ >100 ∕ 非数）；弧长 = 周长 × 占用比", async () => {
  const { ringDash, RING_CIRCUMFERENCE, clampRatio } = await mod("thincoder-desktop/renderer/context-ring.mjs")
  const full = ringDash(100)
  assert.equal(full.dashOffset, 0)
  assert.equal(full.dasharray, `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`)
  assert.equal(ringDash(0).dashOffset, RING_CIRCUMFERENCE)
  assert.equal(ringDash(150).dashOffset, 0, "实时读数可越 100 ⇒ 钳到满环")
  assert.equal(ringDash(-5).dashOffset, RING_CIRCUMFERENCE)
  assert.equal(ringDash(null).dashOffset, RING_CIRCUMFERENCE)
  assert.equal(ringDash("50").dashOffset, RING_CIRCUMFERENCE / 2, "数值串同值")
  assert.ok(Math.abs(RING_CIRCUMFERENCE - 2 * Math.PI * 10) < 1e-9, "半径 10（ZCode ContextIcon 同值）")
  assert.equal(clampRatio(NaN), 0)
  assert.equal(clampRatio(1.5), 1)
})

test("③ 读数归一：百分比 > 0 才有读数；上限由两读数反推；缓存命中率 ≥ 78% 才出", async () => {
  const { usageSummary, cacheHitRate, fmtCompact, USAGE_WARN } = await mod("thincoder-desktop/renderer/context-ring.mjs")
  assert.deepEqual(usageSummary({ a: 28 }, { a: 50000 }, "a"), { percent: 28, used: 50000, limit: 178571 })
  assert.deepEqual(usageSummary({ a: 28 }, {}, "a"), { percent: 28, used: 0, limit: null }, "缺令牌 ⇒ 无上限（卡只显百分比）")
  assert.equal(usageSummary({ a: 0 }, { a: 100 }, "a"), null, "零读数 ⇒ 圆环不出")
  assert.equal(usageSummary({ a: -3 }, {}, "a"), null)
  assert.equal(usageSummary({}, {}, "a"), null)
  assert.equal(usageSummary(null, null, "a"), null)
  assert.equal(usageSummary(undefined, undefined, undefined), null)
  assert.equal(USAGE_WARN, 80)
  assert.equal(cacheHitRate({ a: { cacheHit: 78, cacheMiss: 22 } }, "a"), 0.78)
  assert.equal(cacheHitRate({ a: { cacheHit: 77, cacheMiss: 23 } }, "a"), null, "低于展示门 ⇒ 不出")
  assert.equal(cacheHitRate({ a: { cacheHit: 0, cacheMiss: 0 } }, "a"), null)
  assert.equal(cacheHitRate({ a: {} }, "a"), null)
  assert.equal(cacheHitRate({}, "a"), null)
  assert.equal(cacheHitRate(null, "a"), null)
  assert.equal(fmtCompact(950), "950")
  assert.equal(fmtCompact(95000), "95k")
  assert.equal(fmtCompact(1050000), "1.1M")
  assert.equal(fmtCompact(undefined), "0")
})

test("④ 圆环接线：挂输入区之后装配；状态栏上下文段退场（段表零 `context`、模型不再装配、`contextSegment` 保留在场）；样式契约", async () => {
  const app = source("thincoder-desktop/renderer/app.mjs")
  assert.match(app, /^import \{ attachContextRing \} from "\.\/context-ring\.mjs"/m)
  assert.match(app, /^attachContextRing\(\{ store \}\)/m)
  assert.ok(app.indexOf("const composer = attachComposer(") < app.indexOf("attachContextRing({ store })"), "圆环装配在输入区之后（控件行先在位）")
  const ring = source("thincoder-desktop/renderer/context-ring.mjs")
  assert.match(ring, /row\.insertBefore\(ring, row\.querySelector\("#attach-btn"\)\)/, "圆环落在附加钮之前")
  assert.match(ring, /if \(arc\.getAttribute\("stroke-dashoffset"\) !== String\(dash\.dashOffset\)\)/, "弧长值变才写")
  assert.equal(/ring\.title = /.test(ring), false, "不写 title（会被 title 浮窗接管 ⇒ 叠出两张卡）")
  const status = source("thincoder-desktop/renderer/views/statusline.mjs")
  const segs = status.match(/export const STATUS_SEGMENTS = Object\.freeze\(\[([^\]]*)\]/s)?.[1] ?? ""
  assert.equal(/\b"context"/.test(segs), false, "段表零 context")
  assert.equal(/^ {4}contextSegment\(usage, usageTokens, active\),/m.test(status), false, "模型不再装配上下文段")
  assert.match(status, /^  attentionSegment, badgeCodes, elapsedSegment, enterSegment, ledgerSegment, quietSegment, stateSegment,$/m, "导入面去掉 contextSegment")
  assert.match(source("thincoder-desktop/renderer/views/statusline-segments.mjs"), /export function contextSegment\(/, "段构建器保留在场以备还原")
  const css = source("thincoder-desktop/renderer/beauty.css")
  assert.match(css, /^\.composer #controls-row \.ctx-ring \{[^}]*width: 28px; height: 28px;[^}]*margin-left: auto;/m, "右端组首件承担 auto 外边距")
  assert.match(css, /^\.composer #controls-row \.ctx-ring \+ #attach-btn \{ margin-left: 0; \}/m)
  assert.match(css, /^\.ctx-ring svg \{ width: 14px; height: 14px;/m)
})

/* ── 项 6 · 界面字号 ──────────────────────────────── */
function fontStub() {
  const inline = new Map()
  const store = new Map()
  const doc = { documentElement: { style: {
    setProperty: (name, value) => inline.set(name, value),
    removeProperty: (name) => inline.delete(name),
    getProperty: (name) => inline.get(name) ?? "",
  } } }
  const storage = { getItem: (key) => (store.has(key) ? store.get(key) : null), setItem: (key, value) => store.set(key, String(value)) }
  return { doc, storage, inline, store }
}

test("⑤ 界面字号取值域：归一取整钳位（12–20）、空串与非数拒收；装配缺省零内联写；出口落地 + 落存储；缺省值摘内联", async () => {
  const uiFont = await mod("thincoder-desktop/renderer/ui-font.mjs")
  const { normalizeUiFont, initUiFont, setUiFont, currentUiFont, UI_FONT_MIN, UI_FONT_MAX, UI_FONT_DEFAULT } = uiFont
  assert.deepEqual([UI_FONT_MIN, UI_FONT_MAX, UI_FONT_DEFAULT], [12, 20, 14])
  assert.equal(normalizeUiFont(16), 16)
  assert.equal(normalizeUiFont("16"), 16)
  assert.equal(normalizeUiFont(" 16 "), 16)
  assert.equal(normalizeUiFont(30), 20, "越界钳上限")
  assert.equal(normalizeUiFont(5), 12, "越界钳下限")
  assert.equal(normalizeUiFont(15.6), 16, "取整")
  assert.equal(normalizeUiFont(""), null, "空串拒收（Number('') 是 0 —— 不先拦会被钳成下限）")
  assert.equal(normalizeUiFont("   "), null)
  assert.equal(normalizeUiFont("abc"), null)
  assert.equal(normalizeUiFont(null), null)
  assert.equal(normalizeUiFont(undefined), null)
  assert.equal(normalizeUiFont(NaN), null)
  assert.equal(normalizeUiFont(Infinity), null)
  const a = fontStub()
  assert.equal(initUiFont({ doc: a.doc, storage: a.storage }), 14)
  assert.equal(a.inline.size, 0, "缺省 ⇒ 零内联写（上游样式单源不破）")
  assert.equal(a.store.size, 0, "缺省不写回")
  assert.equal(setUiFont(16, { doc: a.doc, storage: a.storage }), 16)
  assert.equal(a.inline.get("--fs"), "16px")
  assert.equal(a.store.get("thincoder.uiFont"), "16")
  assert.equal(setUiFont("30", { doc: a.doc, storage: a.storage }), 20)
  assert.equal(a.inline.get("--fs"), "20px")
  assert.equal(a.store.get("thincoder.uiFont"), "20")
  assert.equal(setUiFont("", { doc: a.doc, storage: a.storage }), null, "非法 ⇒ null")
  assert.equal(a.inline.get("--fs"), "20px", "非法 ⇒ 零写")
  assert.equal(setUiFont(14, { doc: a.doc, storage: a.storage }), 14)
  assert.equal(a.inline.has("--fs"), false, "缺省值 ⇒ 摘内联")
  assert.equal(a.store.get("thincoder.uiFont"), "14")
  const b = fontStub()
  b.store.set("thincoder.uiFont", "18")
  assert.equal(initUiFont({ doc: b.doc, storage: b.storage }), 18)
  assert.equal(b.inline.get("--fs"), "18px")
  assert.equal(currentUiFont(b.doc), 18)
  const c = fontStub()
  c.store.set("thincoder.uiFont", "99")
  assert.equal(initUiFont({ doc: c.doc, storage: c.storage }), 20, "存储值越界 ⇒ 钳")
  assert.equal(currentUiFont(c.doc), 20)
  assert.equal(currentUiFont(fontStub().doc), 14, "内联缺席 ⇒ 缺省")
})

test("⑥ 界面字号接线：外观段数值输入（取值域属性 + 回车 ∕ 失焦提交 + 先归一回写再提交）；出口写切片；重绘键含 `uiFont`；装配播种；皮肤文字字号全走相对算式", async () => {
  const view = source("thincoder-desktop/renderer/views/settings.mjs")
  assert.match(view, /^import \{ UI_FONT_DEFAULT, UI_FONT_MAX, UI_FONT_MIN, normalizeUiFont \} from "\.\.\/ui-font\.mjs"/m)
  assert.match(view, /^    uiFont: uiFontOf\(state\),$/m)
  assert.match(view, /class: "settings-row", "data-pref": "uiFont"/)
  const node = view.slice(view.indexOf("function uiFontNode(model, handlers)"), view.indexOf("function uiFontValue(model)"))
  assert.match(node, /type: "number", class: "settings-field settings-uifont-input"/)
  assert.match(node, /min: String\(UI_FONT_MIN\), max: String\(UI_FONT_MAX\), step: "1"/)
  assert.match(node, /onBlur: commit/)
  assert.match(node, /if \(event\?\.key !== "Enter"\) return/)
  assert.ok(node.indexOf("input.value = String(normalized)") < node.indexOf("onSet(input.value)"), "归一后的值须在出口之前写回（出口同步触发重绘）")
  assert.match(node, /if \(normalized === null\) \{\n +input\.value = String\(current\)[^\n]*\n +return\n +\}/, "非法 ⇒ 还原当前值、零提交")
  const exits = source("thincoder-desktop/renderer/mount-settings-exits.mjs")
  assert.match(exits, /^import \{ setUiFont \} from "\.\/ui-font\.mjs"/m)
  assert.match(exits, /const landed = setUiFont\(value\)\n {4}if \(landed === null\) return null\n {4}store\.set\(\{ uiFont: landed \}\)/)
  assert.match(exits, /onSetUiFont: \(value\) => setUiFontFace\(value\)/)
  assert.match(source("thincoder-desktop/renderer/mount-settings.mjs"), /export const SETTINGS_KEYS = Object\.freeze\(\["settings", "locale", "theme", "accent", "uiFont"\]\)/)
  const app = source("thincoder-desktop/renderer/app.mjs")
  assert.match(app, /^import \{ initUiFont \} from "\.\/ui-font\.mjs"/m)
  assert.match(app, /store\.set\(\{ theme: initTheme\(\), accent: initAccent\(\), uiFont: initUiFont\(\) \}\)/)
  const css = source("thincoder-desktop/renderer/beauty.css")
  // 写死像素的只应是字形件（伪元素图形 ∕ 图标钮）——规格：图标和布局尺寸不随文字大小变。按**规则选择器**判（规则体可跨行）。
  // 两种写法都判：`font-size: Npx` 声明与 `font: [字重] Npx/行高` 简写（发版前复核补——首版转换脚本只扫了声明，漏了 11 条简写：
  // 7 条文字补转、2 条字形件补登记、2 条本已登记；另有 📂 一处被误转，归回字形件）。
  const glyphSelectors = /^(?:\.msg-collapse-btn|\.header-toggle::before|\.win-btn::before|\.sidebar-toggle|\.sidebar-new::before|\.sidebar-new\.sidebar-open::before|\.sidebar-project-row::before|\.sidebar-project-remove|\.sidebar-settings::before|\.session-new::before|\.session-reasoning::before|\.composer #controls-row #send-btn::after|\.settings-icon-btn|\.chat-workhead > button::before|\.sidebar-item-project-icon::before|\.image-preview-btn|\.image-preview-pill \.image-preview-btn|\.msg-action-btn|\.sidebar-item-archive|\.sidebar-rename > button|\.pool-collapse)/
  const rules = [...css.matchAll(/^([^@\n][^{\n]*)\{([^}]*)\}/gm)]
  const pxRules = rules.filter((match) => /font-size:\s*[0-9.]+px/.test(match[2]))
  assert.ok(pxRules.length >= 15, `字形件规则读到了 ${pxRules.length} 条`)
  for (const match of pxRules) assert.match(match[1].trim(), glyphSelectors, `非字形件仍写死字号：${match[1].trim().slice(0, 70)}`)
  assert.equal(css.split("\n").filter((line) => /font-size:\s*[0-9.]+px/.test(line)).length, pxRules.length, "写死像素的行数 = 字形件规则数（一行一等式）")
  const shorthandPx = /font:\s*(?:[1-9]00\s+)?[0-9.]+px\s*\//
  const shorthandRules = rules.filter((match) => shorthandPx.test(match[2]))
  assert.ok(shorthandRules.length >= 2, `font 简写的字形件规则读到了 ${shorthandRules.length} 条`)
  for (const match of shorthandRules) assert.match(match[1].trim(), glyphSelectors, `非字形件的 font 简写仍写死字号：${match[1].trim().slice(0, 70)}`)
  assert.equal((css.match(new RegExp(shorthandPx.source, "g")) ?? []).length, shorthandRules.length, "写死像素的 font 简写处数 = 字形件规则数")
  // 文字随基线共 62 处：`font-size` 声明 55（改前 71 处写死 − 字形件 19 = 52 转换，一次性转换脚本 `fs-convert.mjs`；本批新增 3 条
  // = 用量卡摘要 + 核件输入区两条）+ `font` 简写 7（复核时补转）；另 1 处 `var(--fs)`。
  assert.equal((css.match(/font-size: calc\(var\(--fs\) [+-] [0-9.]+px\)/g) ?? []).length, 55, "皮肤文字字号（font-size 声明）走相对基线算式（52 转换 + 3 新增）")
  assert.equal((css.match(/font:\s*(?:[1-9]00\s+)?calc\(var\(--fs\) [+-] [0-9.]+px\)\s*\//g) ?? []).length, 7, "皮肤文字字号（font 简写）走相对基线算式（7 转换）")
  assert.equal((css.match(/font-size:\s*[0-9.]+px/g) ?? []).length, 19, "写死像素的 font-size 声明共 19 处（全是字形件）")
  assert.equal((css.match(/font-size: var\(--fs\)/g) ?? []).length, 1)
  const composerRule = css.slice(css.indexOf(".composer .ctrl-btn,"), css.indexOf(".composer #reasoning-btn,"))
  assert.match(composerRule, /\.mm-filter\.mm-filter \{ font-size: calc\(var\(--fs\) - 2px\); \}/, "核件输入区 12px 族字号相对基线")
  const composerRule2 = css.slice(css.indexOf(".composer #reasoning-btn,"), css.indexOf("/* ── 项 7"))
  assert.match(composerRule2, /\.mm-manage\.mm-manage \{ font-size: calc\(var\(--fs\) - 3px\); \}/, "核件输入区 11px 族字号相对基线")
  for (const selector of [".composer .ctrl-btn,", ".composer #attach-btn,", ".composer #abort-btn,", ".mm-panel.mm-panel,", ".auto-confirm-text.auto-confirm-text,"]) assert.ok(composerRule.includes(selector), `核件输入区覆写缺 ${selector}`)
})

/* ── 项 7 · 侧栏拖宽 ──────────────────────────────── */
test("⑦ 侧栏拖宽算式：起始宽 + 位移、取整、钳到 [264, 窗宽一半]；键盘步进 ±16；存储值解析", async () => {
  const { nextWidth, keyboardWidth, parseWidth, SIDEBAR_MIN, KEY_STEP } = await mod("thincoder-desktop/renderer/sidebar-width.mjs")
  assert.equal(SIDEBAR_MIN, 264)
  assert.equal(KEY_STEP, 16)
  assert.equal(nextWidth(264, 300, 510, 2560), 474)
  assert.equal(nextWidth(474, 800, 620, 2560), 294)
  assert.equal(nextWidth(264, 300, 100, 2560), 264, "下限 = 默认宽")
  assert.equal(nextWidth(264, 300, 3000, 2560), 1280, "上限 = 窗宽一半")
  assert.equal(nextWidth(264, 300, 3000, 900), 450, "窄窗上限随窗宽")
  assert.equal(nextWidth(264, 300.4, 400.6, 2560), 364, "先取整再算（100.2 ⇒ 100）")
  assert.equal(keyboardWidth(474, "ArrowRight", 2560), 490)
  assert.equal(keyboardWidth(474, "ArrowLeft", 2560), 458)
  assert.equal(keyboardWidth(1270, "ArrowRight", 2560), 1280, "键盘同受上限")
  assert.equal(keyboardWidth(270, "ArrowLeft", 2560), 264, "键盘同受下限")
  assert.equal(keyboardWidth(474, "Enter", 2560), null, "其余键零动作")
  assert.equal(parseWidth("474"), 474)
  assert.equal(parseWidth(" 474 "), 474)
  assert.equal(parseWidth(""), null)
  assert.equal(parseWidth("abc"), null)
  assert.equal(parseWidth("-5"), null)
  assert.equal(parseWidth("Infinity"), null)
  assert.equal(parseWidth(null), null)
  assert.equal(parseWidth(474), null, "非串不收")
})

test("⑧ 侧栏拖宽接线：骨架静态件在槽内；重绘只换内容根（不清槽）；监听挂外层；样式 = 变量宽度 + 264 下限 + 半窗宽上限；折叠态拖柄隐藏", async () => {
  const html = source("thincoder-desktop/renderer/index.html")
  assert.match(html, /<aside class="sidebar" data-slot="sidebar">[\s\S]*?<div class="sidebar-resizer" data-sidebar-resizer role="separator" aria-orientation="vertical" tabindex="0"><\/div>[\s\S]*?<\/aside>/, "拖柄是侧栏槽内的静态件")
  const sidebar = source("thincoder-desktop/renderer/mount-sidebar.mjs")
  const paint = sidebar.slice(sidebar.indexOf("function paintSidebar(handlers)"), sidebar.indexOf("// ─── 会话管理"))
  assert.match(paint, /const prev = \[\.\.\.root\.children\]\.find\(\(child\) => child\.classList\?\.contains\("sidebar-body"\)\)/)
  assert.match(paint, /if \(prev !== undefined\) prev\.replaceWith\(tree\)\n +else root\.append\(tree\)/)
  assert.equal(/clear\(root\)/.test(paint), false, "不再清槽（清槽会带走静态拖柄）")
  assert.doesNotMatch(sidebar, /^import \{[^}]*\bclear\b[^}]*\} from "\.\/dom\.mjs"/m, "`clear` 导入随删（否则是未用导入）")
  const width = source("thincoder-desktop/renderer/sidebar-width.mjs")
  assert.match(width, /^import \{ t \} from "\.\/i18n\.mjs"$/m)
  assert.match(width, /doc\.addEventListener\("pointerdown", onPointerDown\)/)
  assert.match(width, /win\.addEventListener\("pointermove", onPointerMove\)/)
  assert.match(width, /win\.addEventListener\("pointerup", settle\)/)
  assert.match(width, /win\.addEventListener\("pointercancel", settle\)/, "取消事件同径落定（否则 body 类滞留）")
  assert.match(width, /handle\.setPointerCapture\?\.\(event\.pointerId\)/)
  assert.match(width, /if \(!handle \|\| !sidebar \|\| event\.button !== 0\) return/, "只认拖柄上的主键按下")
  assert.match(width, /docEl\.style\.setProperty\("--sidebar-w"/, "CSSOM 唯一写径")
  assert.match(width, /if \(stored !== null\) apply\(Math\.max\(SIDEBAR_MIN, Math\.round\(stored\)\)\)/, "拖过才写内联")
  assert.match(width, /^export function refreshSidebarResizerLabel\(/m)
  const app = source("thincoder-desktop/renderer/app.mjs")
  assert.match(app, /^import \{ initSidebarWidth, refreshSidebarResizerLabel \} from "\.\/sidebar-width\.mjs"/m)
  assert.match(app, /^initSidebarWidth\(\) \/\/ /m, "装配一次（先于首绘可及面）")
  assert.equal((app.match(/^ {2,}refreshSidebarResizerLabel\(\)/gm) ?? []).length, 2, "可及名注入两处（boot 词表置位 ∥ locale 帧）")
  const css = source("thincoder-desktop/renderer/beauty.css")
  const rule = css.match(/^\.sidebar \{([^}]*)\}/m)?.[1] ?? ""
  assert.match(rule, /width: var\(--sidebar-w, 264px\);/)
  assert.match(rule, /min-width: 264px;/)
  assert.match(rule, /max-width: 50vw;/)
  assert.match(css, /^body\.sidebar-collapsed \.sidebar \{ width: 52px; min-width: 0; max-width: none; \}/m, "折叠态解除上下限")
  assert.match(css, /^body\.sidebar-collapsed \.sidebar-resizer \{ display: none; \}/m)
  assert.match(css, /^body\.sidebar-resizing \{ cursor: col-resize; user-select: none; \}/m)
})

/* ── 词表 ─────────────────────────────────────────── */
test("⑨ 词表两语：圆环三键 ∕ 侧栏拖柄 ∕ 界面字号两键", async () => {
  const { HOST_DICT } = await mod("thincoder-desktop/renderer/i18n.mjs")
  const { SETTINGS_DICT } = await mod("thincoder-desktop/renderer/i18n-settings.mjs")
  const views = SETTINGS_DICT.zh
  assert.equal(typeof SETTINGS_DICT.en["settings.uiFont"], "string", "设置词表 en 缺 settings.uiFont")
  for (const key of ["context.usage", "context.title", "context.cacheHit", "sidebar.resize"]) {
    for (const lang of ["en", "zh"]) assert.equal(typeof HOST_DICT[lang][key], "string", `HOST_DICT.${lang} 缺 ${key}`)
  }
  assert.match(HOST_DICT.zh["context.usage"], /\$\{percent\}/)
  for (const key of ["settings.uiFont", "settings.uiFont.hint"]) assert.equal(typeof views[key], "string", `设置词表缺 ${key}`)
  assert.equal(views["settings.uiFont"], "界面字号")
  assert.doesNotMatch(views["settings.uiFont.hint"], /rem|根字号/i, "文案不讲实现细节")
})
