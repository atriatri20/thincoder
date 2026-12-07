// 批内单测（#176 · 2026-12-07）——无 `defaultModel` 时的入口处置。随批档删除，不进集成面。
import { test } from "node:test"
import assert from "node:assert/strict"

import { createSessionHandlers } from "../../thincoder-cli/src/acp/handlers-session.mjs"

const mkHandlers = (agent) => {
  let ran = 0
  const sessions = new Map([["1", { agent, run: async () => { ran += 1 } }]])
  const handlers = createSessionHandlers({
    getCwd: () => process.cwd(),
    sessions,
    notifyRef: { current: () => {} },
    requestRef: { current: () => {} },
    createSession: async () => {},
    requireConfigured: () => ({}),
    releaseClosedSlot: () => {},
    log: () => {},
  })
  return { handlers, runs: () => ran }
}

test("① session/prompt 在会话无模型时拒发，并点名 set_config_option(model) / 默认模型", async () => {
  const { handlers, runs } = mkHandlers({ provider: { name: "p", model: null }, config: { agent: {} } })
  const r = await handlers["session/prompt"]({ sessionId: "1", prompt: [{ type: "text", text: "hi" }] })
  assert.ok(r?.error, "必须拒")
  assert.equal(r.error.code, -32602, "INVALID_PARAMS")
  assert.match(r.error.message, /no model selected/, "必须点名")
  assert.match(r.error.message, /set_config_option/, "必须给出选模型的路径")
  assert.equal(runs(), 0, "零副作用：会话的 run 一次都不许被调")
})

test("② session/prompt 在会话已有模型时照常放行（客户端可能已 set_config_option 选过）", async () => {
  const { handlers, runs } = mkHandlers({ provider: { name: "p", model: "m-1" }, config: { agent: {} } })
  const r = await handlers["session/prompt"]({ sessionId: "1", prompt: [{ type: "text", text: "hi" }] })
  assert.equal(r?.error, undefined, "不该拒")
  assert.equal(r?.stopReason, "end_turn")
  assert.equal(runs(), 1, "run 被调一次")
})

test("③ 建造面不受影响：session/load ∥ session/list 一类不因缺模型被拒（凭据门只看 key）", () => {
  const { handlers } = mkHandlers({ provider: { name: "p", model: null }, config: { agent: {} } })
  // `session/close` 走同一道 requireConfigured；本夹具的门恒放行 ⇒ 它必须能进到「未知会话」
  // 之外的正常路径（此处给未知 id，验证的是**没被模型门拦**——那条门只在 prompt 上）。
  const r = handlers["session/close"]({ sessionId: "nope" })
  assert.equal(r?.error, undefined, "close 对未知会话静默返回 {}，绝不该因缺模型报错")
})
