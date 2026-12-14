/**
 * 批内单测（台账 #184）：`applySession` 的 effort 施加支。
 * 跟批档走，收口时删除。
 *
 * 锁的是**行为**：槽里 effort 的三种形态（键缺失 / 显式 null / 具体值）各自对
 * `agent.modelParams` 做什么。不断言内部实现细节。
 *
 * 背景：`effort: null` 有两种含义——「老槽没这个键（未设）」与「用户显式选了中性档（＝开）」。
 * 原实现用 `data.effort != null` 一刀切，把后者也当成"什么都不做"，于是上个会话残留的
 * `thinking: null`（关）会跟着过来，用户选了「推理」仍被关着。
 */
import test from "node:test"
import assert from "node:assert/strict"
import { applySession } from "../../thincoder-core/session-lifecycle.mjs"
import { createAgent } from "../../thincoder-core/agent.mjs"

const BASEURL = "https://dashscope.aliyuncs.com/compatible-mode/v1"
const PROVIDERS = [{ name: "bailian", baseURL: BASEURL, apiKey: "sk-test" }]

function agentWith(modelParams) {
  return {
    config: {},
    providers: PROVIDERS,
    provider: { name: "bailian", model: "qwen4-35b-a3b", baseURL: BASEURL, apiKey: "sk-test" },
    history: [],
    modelParams: { ...modelParams },
  }
}

const SLOT = { activeProvider: "bailian", activeModel: "qwen4-35b-a3b", history: [] }

test("槽 effort=null（用户显式选中性档）⇒ 清掉残留的关形与旧档位", () => {
  const agent = agentWith({ thinking: null, reasoningEffort: "high" })
  applySession(agent, { ...SLOT, effort: null })
  assert.equal(agent.modelParams.thinking, undefined, "残留 thinking:null 必须被清，否则仍关着")
  assert.equal(agent.modelParams.reasoningEffort, undefined, "旧档位也要清")
})

test("老槽无 effort 键 ⇒ 残留保持不动（零行为变更）", () => {
  const agent = agentWith({ thinking: null })
  applySession(agent, { ...SLOT })
  assert.equal(agent.modelParams.thinking, null, "键缺失时不该动既有状态")
})

test("槽 effort=null 时不动「非关形」的 thinking 形", () => {
  // 别的写面（如 /think on）设的 adaptive 形不属本支处置范围
  const agent = agentWith({ thinking: { type: "adaptive" } })
  applySession(agent, { ...SLOT, effort: null })
  assert.deepEqual(agent.modelParams.thinking, { type: "adaptive" }, "adaptive 不是关形，不该被清")
})

test("槽 effort=\"off\" ⇒ 设关形（enableThinking 族落 thinking=null）", () => {
  const agent = agentWith({})
  applySession(agent, { ...SLOT, effort: "off" })
  assert.equal(agent.modelParams.thinking, null, "qwen4 走 thinkOffVia=enableThinking ⇒ off 形为 null")
})

test("清残留不改写 config.modelParams（会话视图先断别名）", () => {
  const config = { modelParams: { thinking: null, reasoningEffort: "high", temperature: 0.2 } }
  const agent = agentWith({})
  agent.config = config
  agent.modelParams = config.modelParams // 模拟旧装配面的共享引用
  applySession(agent, { ...SLOT, effort: null })
  assert.deepEqual(config.modelParams, { thinking: null, reasoningEffort: "high", temperature: 0.2 })
  assert.notEqual(agent.modelParams, config.modelParams)
  assert.equal(agent.modelParams.temperature, 0.2, "非 effort 键必须保留")
})

test("createAgent 的会话 modelParams 是设置层的初始拷贝", () => {
  const config = { modelParams: { reasoningEffort: "high" } }
  const agent = createAgent({ provider: { name: "bailian", model: "qwen4-35b-a3b" }, config })
  agent.modelParams.reasoningEffort = "low"
  assert.equal(config.modelParams.reasoningEffort, "high")
})
