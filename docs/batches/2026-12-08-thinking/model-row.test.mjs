/**
 * 批内单测（台账 #184）：桌面候选行投影的档位值域。
 * 跟批档走，收口时删除。
 *
 * 锁的是**行为**：给定 thinkOff ∥ effortEnum，产出什么档位序列。
 * 不断言由此渲染出的 DOM，也不断言按钮文案（那部分靠真机与代码审查）。
 */
import test from "node:test"
import assert from "node:assert/strict"
import { modelRowOf, REASONING_NONE, REASONING_NEUTRAL } from "../../thincoder-desktop/renderer/model-rows.mjs"

test("可关 + 无枚举 ⇒ 补中性档在最前（qwen4-35b-a3b 就是这个形态）", () => {
  const row = modelRowOf({ id: "qwen4-35b-a3b", effortEnum: [], thinkOff: true }, "bailian")
  assert.deepEqual(row.reasoning, [REASONING_NEUTRAL, REASONING_NONE])
  // 中性档必须在「关闭」之前——它是「开」，读起来是从开到关
  assert.equal(row.reasoning[0], "")
  assert.equal(row.reasoning[1], "none")
})

test("可关 + 有枚举 ⇒ 枚举在前、「关闭」在末，且不补中性档", () => {
  const row = modelRowOf({ id: "m", effortEnum: ["low", "high"], thinkOff: true }, "p")
  assert.deepEqual(row.reasoning, ["none", "low", "high"])
  assert.ok(!row.reasoning.includes(""), "有真实档位时不该再补中性档")
})

test("不可关 + 有枚举 ⇒ 只有枚举（无「关闭」可选）", () => {
  assert.deepEqual(modelRowOf({ id: "m", effortEnum: ["high"], thinkOff: false }, "p").reasoning, ["high"])
})

test("不可关 + 无枚举 ⇒ 空档位（菜单显「不支持推理」说明行）", () => {
  assert.deepEqual(modelRowOf({ id: "m", effortEnum: [], thinkOff: false }, "p").reasoning, [])
})

test("枚举里的空串与重复值被剔除", () => {
  assert.deepEqual(modelRowOf({ id: "m", effortEnum: ["", "high", "high", null], thinkOff: true }, "p").reasoning, ["none", "high"])
})

test("id 缺失或非串 ⇒ 弃项（null）", () => {
  assert.equal(modelRowOf({ effortEnum: [], thinkOff: true }, "p"), null)
  assert.equal(modelRowOf({ id: 42, effortEnum: [], thinkOff: true }, "p"), null)
  assert.equal(modelRowOf(null, "p"), null)
})

test("provider 落到 label ∥ group（核件面形不变）", () => {
  const row = modelRowOf({ id: "m", effortEnum: [], thinkOff: true }, "openai")
  assert.equal(row.label, "m")
  assert.equal(row.provider, "openai")
  assert.equal(row.group, "openai")
})
