/**
 * model-menu-pure.test.mjs — 模型菜单三件纯件（`#1529` 拆缝）的常驻用例：候选三态 ∥ 面板落位。
 * 判据来源 = `docs/render-core/design/RENDER-CORE.md` §5 条 6（空表 ≠ 未到；锚零矩形 ⇒ 视口居中）。
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { computePlacement } from "../composer/model-menu-place.mjs"
import { menuStateOf, shouldBlockSendForModel } from "../composer/model-menu-state.mjs"

const VIEWPORT = { width: 1200, height: 800 }

test("menuStateOf 态一 · 候选未到（null ∥ undefined）⇒ loading", () => {
  assert.equal(menuStateOf(null), "loading")
  assert.equal(menuStateOf(undefined), "loading")
})

test("menuStateOf 态二 · 已到且空（[]）⇒ empty，不是 loading", () => {
  assert.equal(menuStateOf([]), "empty")
})

test("menuStateOf 态三 · 有候选 ⇒ list", () => {
  assert.equal(menuStateOf([{ id: "deepseek-chat", provider: "deepseek" }]), "list")
})

test("computePlacement 零矩形（锚无 CSS 盒）⇒ 面板视口居中", () => {
  const zero = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }
  const pos = computePlacement({ anchorRect: zero, viewport: VIEWPORT, panelHeight: 300, panelWidth: 270 })
  assert.equal(pos.left, 465) // (1200 − 270) / 2
  assert.equal(pos.top, 250) // (800 − 300) / 2
  assert.ok(Math.abs(pos.left + 270 / 2 - VIEWPORT.width / 2) <= 2)
  assert.ok(Math.abs(pos.top + 300 / 2 - VIEWPORT.height / 2) <= 2)
})

test("computePlacement 正常锚 ⇒ 与旧公式逐值相等（下方有位 ⇒ 贴锚下沿）", () => {
  const rect = { left: 700, top: 100, right: 800, bottom: 140, width: 100, height: 40 }
  const pos = computePlacement({ anchorRect: rect, viewport: VIEWPORT, panelHeight: 300, up: false })
  assert.equal(pos.left, Math.max(4, Math.min(rect.left, VIEWPORT.width - 270)))
  assert.equal(pos.top, rect.bottom + 4)
  // 右侧无位 ⇒ 横向夹到视口宽 − 面板宽
  const edge = computePlacement({ anchorRect: { ...rect, left: 1100 }, viewport: VIEWPORT, panelHeight: 300, up: false })
  assert.equal(edge.left, VIEWPORT.width - 270)
})

test("computePlacement up:true ⇒ 翻上；下方无位亦翻上（夹到 ≥ 4）", () => {
  const rect = { left: 300, top: 100, right: 400, bottom: 140, width: 100, height: 40 }
  assert.equal(computePlacement({ anchorRect: rect, viewport: VIEWPORT, panelHeight: 300, up: true }).top, Math.max(4, rect.top - 300 - 4))
  const tight = { left: 300, top: 300, right: 400, bottom: 340, width: 100, height: 40 }
  assert.equal(computePlacement({ anchorRect: tight, viewport: { width: 1200, height: 400 }, panelHeight: 300, up: false }).top, 4)
})

// ── 发之前模型门（2026-12-07 · 台账 #176）────────────────────────────────────────────────────────
// 判据来自 `RENDER-CORE.md` 需求 RC-C1 与设计 §4.1：候选已有而没选 ⇒ 拦；其余两态放行。

test("shouldBlockSendForModel · 候选已到且非空 + 未选 ⇒ 拦（这是唯一该拦的一态）", () => {
  assert.equal(shouldBlockSendForModel([{ id: "m-1" }], ""), true)
  assert.equal(shouldBlockSendForModel([{ id: "m-1" }], null), true)
  assert.equal(shouldBlockSendForModel([{ id: "m-1" }], undefined), true)
  // 选了就放行
  assert.equal(shouldBlockSendForModel([{ id: "m-1" }], "m-1"), false)
})

test("shouldBlockSendForModel · 候选未到（loading）⇒ 放行——否则会误伤已有 prefs 的模型", () => {
  // `applyModels([])` 在候选空时清空选中项且不回落 `prefs`：此刻选中项为空，但用户可能其实有模型
  assert.equal(shouldBlockSendForModel(null, null), false)
  assert.equal(shouldBlockSendForModel(undefined, null), false)
})

test("shouldBlockSendForModel · 传访问器（`models: () => _models` 的真实形状）也判得出来", () => {
  // 2026-12-07 评审第 3 轮 #1 的回归位：panel 递进来的就是函数，不解引用则判定永远落 loading。
  assert.equal(shouldBlockSendForModel(() => [{ id: "m-1" }], ""), true, "访问器返回非空 + 未选 ⇒ 拦")
  assert.equal(shouldBlockSendForModel(() => [{ id: "m-1" }], "m-1"), false, "访问器返回非空 + 已选 ⇒ 放行")
  assert.equal(shouldBlockSendForModel(() => [], ""), false, "访问器返回空表 ⇒ 放行")
  assert.equal(shouldBlockSendForModel(() => null, ""), false, "访问器返回 null ⇒ loading ⇒ 放行")
})

test("shouldBlockSendForModel · 已到但空（empty）⇒ 放行——弹出来只会是空菜单", () => {
  assert.equal(shouldBlockSendForModel([], null), false)
  assert.equal(shouldBlockSendForModel([], "m-1"), false)
})
