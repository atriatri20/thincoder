/** 批档测试（fork 2026-12-20 · 对话流落形批 · 第一档项 1 步骤一）：构造刻钩子（多家登记 ∕ 抛错隔离）、稠密态判据、
 *  跟随意图（有效期 ∕ 滚动键 ∕ 滚动条命中 ∕ 接线登记）、流面源码契约（`onFollow` 在位、停跟随设门、同尾跳过账面一致门、
 *  读数前半钩子）、同尾跳过后的帧计划（账面窗起点随前插同步 ⇒ 下一实帧零作业）、轮导航数据面（轮目录读完整历史 ∕ 窗头
 *  下标 ∕ 轨距恒定 ∕ 跳转出口接线）、推理钉底批（批内入队、出口一次冲刷 ∕ `pinReasoning` ∕ `paintChat` 接线）。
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

/* ── 构造刻钩子 ─────────────────────────────────────── */
test("① 构造刻钩子：多家按登记序全跑；单一钩子抛错只记错不外抛、后续钩子照跑", async () => {
  const hooks = await mod("thincoder-desktop/renderer/flow-hooks.mjs")
  hooks.resetAfterConstruct()
  const ran = []
  const errors = []
  const origError = console.error
  console.error = (...args) => errors.push(args.map(String).join(" "))
  try {
    hooks.registerAfterConstruct(() => ran.push("a"))
    hooks.registerAfterConstruct(() => { throw new Error("boom") })
    hooks.registerAfterConstruct((tree, model, flow) => ran.push(`c:${flow === root ? "flow" : "?"}`))
    const root = { id: "root" }
    hooks.runAfterConstruct({ id: "tree" }, { blocks: [] }, root)
    assert.deepEqual(ran, ["a", "c:flow"])
    assert.equal(errors.length, 1)
    assert.match(errors[0], /boom/)
  } finally {
    console.error = origError
    hooks.resetAfterConstruct()
  }
})

test("② 构造刻钩子：注销后不再调用；根缺位零动作；非函数登记被拒", async () => {
  const hooks = await mod("thincoder-desktop/renderer/flow-hooks.mjs")
  hooks.resetAfterConstruct()
  let calls = 0
  const off = hooks.registerAfterConstruct(() => { calls += 1 })
  hooks.registerAfterConstruct(null)
  hooks.runAfterConstruct(null, {})
  hooks.runAfterConstruct({}, {})
  off()
  off()
  hooks.runAfterConstruct({}, {})
  assert.equal(calls, 1)
  hooks.resetAfterConstruct()
})

/* ── 稠密态 ─────────────────────────────────────────── */
test("③ 稠密判据：窗内块数 > 300 才稠密；非数 ∕ 缺 ⇒ 非稠密", async () => {
  const { isDense, DENSE_BLOCKS } = await mod("thincoder-desktop/renderer/chat-density.mjs")
  assert.equal(DENSE_BLOCKS, 300)
  assert.equal(isDense(150), false)
  assert.equal(isDense(300), false)
  assert.equal(isDense(301), true)
  assert.equal(isDense(5000), true)
  assert.equal(isDense(undefined), false)
  assert.equal(isDense(Number.NaN), false)
})

test("④ 稠密标记：按窗内块数落流根类名（幂等）；根缺位 ⇒ null 零动作", async () => {
  const { syncDensity, DENSE_CLASS } = await mod("thincoder-desktop/renderer/chat-density.mjs")
  const classes = new Set()
  const flow = { classList: { toggle: (name, force) => (force ? classes.add(name) : classes.delete(name)) } }
  assert.equal(syncDensity(flow, 150), false)
  assert.equal(classes.has(DENSE_CLASS), false)
  assert.equal(syncDensity(flow, 450), true)
  assert.equal(classes.has(DENSE_CLASS), true)
  assert.equal(syncDensity(flow, 150), false)
  assert.equal(classes.has(DENSE_CLASS), false)
  assert.equal(syncDensity(null, 450), null)
  assert.equal(syncDensity({}, 450), null)
})

test("⑤ 稠密装配：构造刻按模型窗内块数同步标记（流根取第三参，不取脱离树）", async () => {
  const hooks = await mod("thincoder-desktop/renderer/flow-hooks.mjs")
  const { attachDensity, DENSE_CLASS } = await mod("thincoder-desktop/renderer/chat-density.mjs")
  hooks.resetAfterConstruct()
  const made = []
  const flowOf = (n) => ({ classList: { toggle: (name, force) => made.push(`${name}:${force}`) } })
  const { detach } = attachDensity()
  hooks.runAfterConstruct({ id: "tree" }, { blocks: new Array(150).fill({}) }, flowOf())
  hooks.runAfterConstruct({ id: "tree" }, { blocks: new Array(450).fill({}) }, flowOf())
  hooks.runAfterConstruct({ id: "tree" }, {}, flowOf())
  detach()
  hooks.runAfterConstruct({ id: "tree" }, { blocks: new Array(450).fill({}) }, flowOf())
  assert.deepEqual(made, [`${DENSE_CLASS}:false`, `${DENSE_CLASS}:true`, `${DENSE_CLASS}:false`])
  hooks.resetAfterConstruct()
})

/* ── 跟随意图 ───────────────────────────────────────── */
test("⑥ 意图有效期：登记后在有效期内判近期，过期即不近期；clear 清零", async () => {
  const { createScrollIntent, INTENT_TTL_MS } = await mod("thincoder-desktop/renderer/chat-follow.mjs")
  let now = 10_000
  const intent = createScrollIntent({ now: () => now })
  assert.equal(intent.recent(), false)
  intent.mark()
  assert.equal(intent.recent(), true)
  now += INTENT_TTL_MS - 1
  assert.equal(intent.recent(), true)
  now += 1
  assert.equal(intent.recent(), false)
  intent.mark()
  now += 500
  intent.mark() // 续期
  now += INTENT_TTL_MS - 1
  assert.equal(intent.recent(), true)
  intent.clear()
  assert.equal(intent.recent(), false)
})

test("⑦ 滚动键：方向 ∕ 翻页 ∕ 首尾 ∕ 空格 ∕ Tab 算；字母 ∕ 回车 ∕ 输入区编辑键不算", async () => {
  const { isScrollKey } = await mod("thincoder-desktop/renderer/chat-follow.mjs")
  for (const key of ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " ", "Tab"]) assert.equal(isScrollKey({ key }), true, key)
  assert.equal(isScrollKey({ key: "", code: "Space" }), true)
  for (const key of ["a", "Enter", "Backspace", "Shift", "ArrowLeft"]) assert.equal(isScrollKey({ key }), false, key)
  assert.equal(isScrollKey(undefined), false)
})

test("⑧ 滚动条命中：客户区外 ∕ 边框盒内算（右竖条 ∕ 下横条）；客户区内不算", async () => {
  const { hitsScrollbar } = await mod("thincoder-desktop/renderer/chat-follow.mjs")
  const box = { left: 100, top: 50, clientWidth: 800, clientHeight: 600, offsetWidth: 815, offsetHeight: 615 }
  assert.equal(hitsScrollbar({ ...box, clientX: 899, clientY: 300 }), false) // 客户区内
  assert.equal(hitsScrollbar({ ...box, clientX: 900, clientY: 300 }), true) // 右竖条首像素
  assert.equal(hitsScrollbar({ ...box, clientX: 914, clientY: 300 }), true) // 右竖条末像素
  assert.equal(hitsScrollbar({ ...box, clientX: 915, clientY: 300 }), false) // 边框盒外
  assert.equal(hitsScrollbar({ ...box, clientX: 400, clientY: 650 }), true) // 下横条
  assert.equal(hitsScrollbar({ ...box, clientX: 400, clientY: 665 }), false) // 下横条之外
  assert.equal(hitsScrollbar({ ...box, clientX: 950, clientY: 700 }), false) // 双向都出界
})

test("⑨ 接线：五类输入登记到流根（全捕获）；滚轮 ∕ 触摸 ∕ 按下即记，按键只记滚动键；注销后全摘", async () => {
  const { attachScrollIntent, createScrollIntent } = await mod("thincoder-desktop/renderer/chat-follow.mjs")
  const listeners = new Map()
  const root = {
    addEventListener: (type, fn, options) => listeners.set(type, { fn, options }),
    removeEventListener: (type) => listeners.delete(type),
  }
  let marks = 0
  const intent = { mark: () => { marks += 1 } }
  const off = attachScrollIntent(root, intent)
  assert.deepEqual([...listeners.keys()].sort(), ["keydown", "pointerdown", "touchmove", "touchstart", "wheel"])
  for (const { options } of listeners.values()) assert.equal(options.capture, true)
  for (const type of ["wheel", "touchstart", "touchmove", "pointerdown"]) { listeners.get(type).fn(); assert.equal(marks, 1, type); marks = 0 }
  listeners.get("keydown").fn({ key: "PageUp" })
  assert.equal(marks, 1)
  listeners.get("keydown").fn({ key: "a" })
  assert.equal(marks, 1)
  off()
  assert.equal(listeners.size, 0)
  assert.equal(typeof attachScrollIntent(null, intent), "function")
  assert.equal(typeof attachScrollIntent(root, null), "function")
})

/* ── 流面源码契约 ───────────────────────────────────── */
test("⑩ 滚动接线：onFollow 在位（未被注释吞掉）；onUnfollow 设门（只认近期滚动输入）", async () => {
  const app = source("thincoder-desktop/renderer/app.mjs")
  const onFollow = app.match(/^\s*onFollow: \(\) => store\.set\(setFollowing\(store\.get\(\), true\)\),?\s*$/m)
  assert.ok(onFollow, "onFollow 行须为独立代码行")
  assert.match(app, /^\s*onUnfollow: \(\) => \{ if \(followIntent\.recent\(\)\) store\.set\(setFollowing\(store\.get\(\), false\)\) \},/m)
  assert.match(app, /^attachScrollIntent\(document\.querySelector\(FLOW_SLOT\), followIntent\)$/m)
})

test("⑪ 同尾跳过：窗内块数 = 已挂块数才可跳；跳过时账面窗起点取当前模型值", async () => {
  const app = source("thincoder-desktop/renderer/app.mjs")
  assert.match(app, /state\.blocks\.length >= \(prev\?\.blocks\?\.length \?\? 0\) && chatFrame\.mounted\.length === model\.blocks\.length\) \{/)
  assert.match(app, /chatFrame = \{ state, mounted: chatFrame\.mounted, hidden: model\.hidden, tailKey: tailFp\(state\.blocks\) \}/)
  assert.doesNotMatch(app, /hidden: chatFrame\.hidden, tailKey/)
})

test("⑫ 构造刻钩子三处调用：整树构造（流根同传）+ 结算径读数 `t0` 前 + 读数 `t1` 前", async () => {
  const chat = source("thincoder-desktop/renderer/views/chat.mjs")
  assert.match(chat, /^ {2}runAfterConstruct\(tree, model, root\) \/\/ fork 钩子/m)
  const t0 = chat.indexOf("const t0 = model.following === true || moves === 0 ? null : readMetrics()")
  const before = chat.lastIndexOf("runAfterConstruct(root, model)", t0)
  const after = chat.indexOf("runAfterConstruct(root, model)", t0)
  assert.ok(before > 0 && after > t0, "读数前 ∕ 后各一处")
  assert.match(chat.slice(before - 200, before + 30), /plan\.refresh\.length \+ plan\.drop\.length \+ plan\.build\.length > 0\) runAfterConstruct\(root, model\)/)
})

test("⑭ 回底收窗：跟滚态的后续帧把超出初始窗的窗限收回（不在翻回跟滚的那一帧；声明序在 `following` 之后）", async () => {
  const app = source("thincoder-desktop/renderer/app.mjs")
  const decl = app.indexOf("const following = state.following === true", app.indexOf("function paintChatFrame("))
  const rule = app.indexOf("if (following && prev?.following === true && chatLimit > MAX_RENDER_BLOCKS) chatLimit = MAX_RENDER_BLOCKS")
  assert.ok(decl > 0 && rule > decl, "收窗规则须在 following 声明之后（之前 = 暂时性死区，整帧抛错流空白）")
  const nextWindow = app.indexOf("chatLimit = nextWindow(", rule)
  assert.ok(nextWindow > rule, "收窗先于增长门")
})

/* ── 设置搜索（纯判据）──────────────────────────────── */
test("⑮ 查询拆词与命中：空白分词 ∕ 大小写不敏感 ∕ 全含才命中 ∕ 空查询恒命中", async () => {
  const { splitTerms, matches, countHits } = await mod("thincoder-desktop/renderer/settings-search.mjs")
  assert.deepEqual(splitTerms("  并发  Pool  "), ["并发", "pool"])
  assert.deepEqual(splitTerms(""), [])
  assert.equal(matches("", "anything"), true)
  assert.equal(matches("并发 池", "Eng-coder 并发池"), true)
  assert.equal(matches("并发 池", "新会话默认模式"), false)
  assert.equal(matches("POOL", "其他角色并发池"), false)
  assert.equal(countHits(["a b", "c a", "x y"], "a"), 2)
})

test("⑯ 描述树行文本：行 = settings-row ∥ settings-field-row（嵌套行归最外层）；文本含子树字符串与可读属性、不含 title", async () => {
  const { rowTextsOf } = await mod("thincoder-desktop/renderer/settings-search.mjs")
  const tree = { tag: "div", props: { class: "settings-section-body" }, children: [
    { tag: "div", props: { class: "settings-field-row" }, children: [{ tag: "label", props: { class: "settings-field-label", title: "不该入" }, children: ["新会话默认模式"] }, { tag: "input", props: { class: "settings-field", placeholder: "模式" } }] },
    { tag: "div", props: { class: "settings-row", "aria-label": "渠道 A" }, children: [{ tag: "div", props: { class: "settings-row settings-row-sub" }, children: ["代理"] }] },
    { tag: "p", props: {}, children: "散文本不入" },
  ] }
  const texts = rowTextsOf(tree)
  assert.equal(texts.length, 2)
  assert.match(texts[0], /新会话默认模式/)
  assert.match(texts[0], /模式/) // 占位属性入
  assert.doesNotMatch(texts[0], /不该入/) // title 不入
  assert.match(texts[1], /渠道 A/) // 行自身可及名
  assert.match(texts[1], /代理/) // 嵌套行归最外层行
  assert.equal(rowTextsOf({ tag: "div", children: "纯字符串" }).length, 0)
  assert.equal(rowTextsOf(null).length, 0)
})

test("⑰ DOM 行文本与描述树同口径：文本内容 + 可读属性（行自身 ∕ 后代），不含 title；装配入口在位", async () => {
  const { domRowText } = await mod("thincoder-desktop/renderer/settings-search.mjs")
  const el = (attrs) => ({ getAttribute: (name) => (name in attrs ? attrs[name] : null) })
  const row = {
    textContent: "Eng-coder 并发池 4",
    getAttribute: (name) => (name === "aria-label" ? "并发上限" : null),
    querySelectorAll: (sel) => (sel.includes("aria-label") ? [el({ title: "不入", placeholder: "池上限" })] : []),
  }
  assert.equal(domRowText(row), "Eng-coder 并发池 4 并发上限 池上限")
  assert.match(source("thincoder-desktop/renderer/app.mjs"), /^attachSettingsSearch\(\{ store \}\)/m)
  assert.match(source("thincoder-desktop/renderer/app.mjs"), /^import \{ attachSettingsSearch \} from "\.\/settings-search\.mjs"/m)
})

test("⑱ 搜索读数值变才写（自观察槽内子树——同值重写 = 自激循环）；样式契约：两栏字段行 ∕ 搜索隐藏类", async () => {
  const search = source("thincoder-desktop/renderer/settings-search.mjs")
  assert.match(search, /if \(status\.textContent !== text\) status\.textContent = text/)
  const css = source("thincoder-desktop/renderer/beauty.css")
  assert.match(css, /grid-template-columns: minmax\(0, 1fr\) fit-content\(40rem\);/)
  assert.match(css, /^\.settings-search-hide \{ display: none !important; \}$/m)
})

/* ── 帧计划：跳过后的账 ─────────────────────────────── */
test("⑬ 同尾跳过后账面一致 ⇒ 下一实帧零作业（预载几十页后停跟 ∕ 流式首帧不再整窗重建）", async () => {
  const { flowStep } = await mod("thincoder-desktop/renderer/views/chat-stream.mjs")
  const { visibleWindow } = await mod("thincoder-desktop/renderer/store.mjs")
  const mk = (n) => Array.from({ length: n }, (_, i) => ({ id: i }))
  const atMount = mk(326)
  const win = visibleWindow(atMount, 150).visible
  const full = mk(5057 - 326).concat(atMount) // 前插 4731 块（同尾）
  const model = { blocks: visibleWindow(full, 150).visible, hidden: full.length - 150 }
  const stale = flowStep({ account: { mounted: win.map((block) => ({ block })), hidden: atMount.length - 150, ops: [] }, model, ops: [] })
  assert.equal(stale.build.length + stale.head.drop.length, 300, "对照：账面起点过期 ⇒ 尾段整重建 + 头段整摘")
  const synced = flowStep({ account: { mounted: win.map((block) => ({ block })), hidden: model.hidden, ops: [] }, model, ops: [] })
  assert.equal(synced.refresh.length + synced.drop.length + synced.build.length + synced.head.drop.length + synced.head.build.length, 0)
})

/* ── 轮导航（数据驱动）──────────────────────────────── */
test("⑲ 轮目录读完整历史：逐用户提问一条（`at` = 全量下标）；首块非用户 ⇒ 无头段；消化回执跳过 ∕ 无助手正文取轮内首个带文本块", async () => {
  const { turnItemsOf } = await mod("thincoder-desktop/renderer/minimap.mjs")
  const blocks = [
    { kind: "assistant", text: "前置（无头段）" },
    { kind: "user", text: "第一问\n[Attached images: a.png]\n" },
    { kind: "reasoning", text: "想一想" },
    { kind: "assistant", text: "[digest-ack 1] 回执" },
    { kind: "tool", text: "" },
    { kind: "error", text: "" },
    { kind: "assistant", text: "答一" },
    { kind: "user", text: "第二问" },
    { kind: "assistant", text: "答二" },
    { kind: "user", text: "第三问" },
    { kind: "reasoning", text: "只有推理" },
  ]
  const items = turnItemsOf(blocks)
  assert.deepEqual(items, [
    { at: 1, userPreview: "第一问", error: true, assistantPreview: "答一" },
    { at: 7, userPreview: "第二问", error: false, assistantPreview: "答二" },
    { at: 9, userPreview: "第三问", error: false, assistantPreview: "只有推理" },
  ])
  assert.deepEqual(turnItemsOf(null), [])
  assert.deepEqual(turnItemsOf([{ kind: "tool", text: "x" }]), [])
})

test("⑳ 轮导航几何：窗头下标 = 总块数 − 已挂数（非负钳 0）；轨距恒 10px 不压缩（超量由轨滚动承接——ZCode 同形，用户裁定）；附件指引行剥除", async () => {
  const { headIndexOf, stripAttachmentLines, SLOT_PX } = await mod("thincoder-desktop/renderer/minimap.mjs")
  assert.equal(headIndexOf(5057, 150), 4907)
  assert.equal(headIndexOf(5057, 5057), 0)
  assert.equal(headIndexOf(10, 150), 0)
  assert.equal(headIndexOf(undefined, 150), 0)
  assert.equal(SLOT_PX, 10)
  const minimap = source("thincoder-desktop/renderer/minimap.mjs")
  assert.equal(/slotPxFor|MIN_SLOT_PX/.test(minimap), false, "轨距压缩零存")
  assert.match(minimap, /button\.style\.height = `\$\{SLOT_PX\}px`/)
  assert.match(minimap, /list\.style\.height = `\$\{items\.length \* SLOT_PX\}px`/)
  assert.match(minimap, /const atEnd = rail === null \|\| rail\.scrollTop >= rail\.scrollHeight - rail\.clientHeight - 1/)
  assert.match(minimap, /if \(rail !== null && atEnd\) rail\.scrollTop = rail\.scrollHeight/, "重列前轨已到底 ⇒ 重列后仍到底（新刻度不落在轨的可视缘外）")
  const css = source("thincoder-desktop/renderer/beauty.css")
  const rail = css.slice(css.indexOf(".minimap-rail {"), css.indexOf("}", css.indexOf(".minimap-rail {")))
  assert.match(rail, /overflow-x: hidden;/, "轨只开放纵向滚动（山峰横向放大不得触发横向滚动条）")
  assert.match(rail, /overflow-y: auto;/, "条目超出轨高 ⇒ 轨纵向滚动（鼠标在轨上滚动即滚轨）")
  assert.equal(stripAttachmentLines("问\n[Attached images: a.png]\n[Attached file: b.pdf]"), "问")
  assert.equal(stripAttachmentLines(undefined), "")
})

test("㉑ 轮导航接线：条目取 `store.blocks`（不扫已挂 DOM）；点击经 `onJump` → `revealBlock`（先停跟 → 增窗 → 同步重画）；回底后补帧收窗", async () => {
  const app = source("thincoder-desktop/renderer/app.mjs")
  const minimap = source("thincoder-desktop/renderer/minimap.mjs")
  assert.match(minimap, /readBlocks: \(\) => \(typeof store\?\.get === "function" \? store\.get\(\)\?\.blocks : \[\]\)/)
  assert.match(minimap, /^  const items = turnItemsOf\(blocks\)$/m)
  assert.match(minimap, /typeof state\.onJump === "function"\s*\?\s*state\.onJump\(item\.at\)/)
  assert.match(minimap, /if \(keys\.includes\("blocks"\) \|\| keys\.includes\("activeSession"\)\) scheduleFrom\(state\)/)
  assert.match(app, /^attachMinimap\(\{ store, onJump: revealBlock \}\)/m)
  const start = app.indexOf("function revealBlock(index) {")
  const body = app.slice(start, app.indexOf("\n}\n", start))
  const unfollow = body.indexOf("if (state.following === true) store.set(setFollowing(state, false))")
  const grow = body.indexOf("if (chatLimit < blocks.length - index) chatLimit = blocks.length - index")
  const paint = body.indexOf("paintChat(store.get())")
  assert.ok(start > 0 && unfollow > 0 && grow > unfollow && paint > grow, "停跟 → 增窗 → 重画（序：停跟晚于重画则下一帧贴底拉回）")
  assert.match(app, /setTimeout\(\(\) => frame\.mark\(\["following"\]\), SMOOTH_MS \+ 80\)/)
})

/* ── 推理钉底批 ─────────────────────────────────────── */
test("㉒ 钉底批：批外同步写（原行为）；批内只入队、出口一次冲刷；嵌套只计最外层；抛错径仍冲刷；离树面不写；同面重复只钉一次", async () => {
  const { pinFace, runPinBatch, flushPins, pinBatchState } = await mod("thincoder-desktop/renderer/chat-pin.mjs")
  const face = (name, connected = true) => {
    const self = { name, isConnected: connected, scrollTop: 0, reads: 0 }
    Object.defineProperty(self, "scrollHeight", { get() { this.reads += 1; return 500 } })
    return self
  }
  const a = face("a")
  pinFace(a)
  assert.deepEqual([a.scrollTop, a.reads], [500, 1], "批外 = 同步钉底")
  pinFace(null)
  const b = face("b"), c = face("c", false), again = face("again"), inner = face("inner")
  const out = runPinBatch(() => {
    pinFace(b)
    pinFace(c)
    pinFace(again)
    pinFace(again)
    assert.deepEqual([b.scrollTop, b.reads], [0, 0], "批内零读零写")
    assert.deepEqual(pinBatchState(), { depth: 1, pending: 3 }, "同面重复入队只计一次")
    runPinBatch(() => { pinFace(inner); assert.deepEqual(pinBatchState(), { depth: 2, pending: 4 }) })
    assert.deepEqual(pinBatchState(), { depth: 1, pending: 4 }, "嵌套批出口不冲刷（并入最外层）")
    assert.deepEqual([inner.scrollTop, inner.reads], [0, 0])
    return "ret"
  })
  assert.equal(out, "ret")
  assert.deepEqual([b.scrollTop, b.reads], [500, 1])
  assert.deepEqual([inner.scrollTop, inner.reads], [500, 1])
  assert.deepEqual([c.scrollTop, c.reads], [0, 0], "同帧离树的面不写")
  assert.deepEqual([again.reads], [1], "重复入队只钉一次")
  assert.deepEqual(pinBatchState(), { depth: 0, pending: 0 })
  const d = face("d")
  assert.throws(() => runPinBatch(() => { pinFace(d); throw new Error("boom") }), /boom/)
  assert.deepEqual([d.scrollTop, pinBatchState()], [500, { depth: 0, pending: 0 }], "抛错径仍冲刷、批深归零（否则此后钉底永滞队列）")
  assert.equal(flushPins(), 0)
})

test("㉓ 钉底批接线：`pinReasoning` 经 `pinFace`（逐块直读零存）；`paintChat` = `paintChatFrame` 外包 `runPinBatch`；`revealBlock` 走帧入口", async () => {
  const chatText = source("thincoder-desktop/renderer/views/chat-text.mjs")
  assert.match(chatText, /^import \{ pinFace \} from "\.\.\/chat-pin\.mjs"/m)
  assert.match(chatText, /^export function pinReasoning\(node\) \{\n  const face = [^\n]*querySelector\("\.reasoning-content"\) : null\n  if \(face\) pinFace\(face\)\n\}/m)
  assert.equal(chatText.includes("face.scrollTop = face.scrollHeight"), false, "逐块直读零存（读数只住 `chat-pin.mjs` 冲刷）")
  const pin = source("thincoder-desktop/renderer/chat-pin.mjs")
  assert.match(pin, /if \(face\.isConnected !== true\) continue\n    face\.scrollTop = face\.scrollHeight/)
  const app = source("thincoder-desktop/renderer/app.mjs")
  assert.match(app, /^function paintChat\(state = store\.get\(\)\) \{ return runPinBatch\(\(\) => paintChatFrame\(state\)\) \}$/m)
  assert.match(app, /^function paintChatFrame\(state = store\.get\(\)\) \{$/m)
  assert.match(app, /^import \{ runPinBatch \} from "\.\/chat-pin\.mjs"/m)
  const start = app.indexOf("function revealBlock(index) {")
  assert.match(app.slice(start, app.indexOf("\n}\n", start)), /paintChat\(store\.get\(\)\)/)
})
