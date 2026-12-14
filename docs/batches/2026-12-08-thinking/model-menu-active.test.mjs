/** 批内单测（台账 #184）：推理钮 active 的统一判据。跟批档走，收口时删除。 */
import test from "node:test"
import assert from "node:assert/strict"
import { reasoningActive } from "../../thincoder-render-core/composer/model-menu.mjs"

test("中性档与关闭都不置 active，真实档位才置 active", () => {
  assert.equal(reasoningActive(""), false, "中性档 = 未设，不冒充已选档位")
  assert.equal(reasoningActive("none"), false)
  assert.equal(reasoningActive("enabled"), true)
  assert.equal(reasoningActive("high"), true)
})
