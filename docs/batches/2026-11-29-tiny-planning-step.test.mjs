import { test } from "node:test"
import assert from "node:assert/strict"
import { resolvePlanningConfig, PLANNING_DEFAULTS } from "../../thincoder-core/agent/planning-step.mjs"

test("tiny 模式主会话与子代理默认启用规划步，同时保留显式关闭 / planMode / upstreamTurn 拦截", () => {
  const tinyAgent = {
    config: { agent: { mode: "tiny", planningNextMoves: { ...PLANNING_DEFAULTS } } },
  }
  const cfg = resolvePlanningConfig(tinyAgent, { depth: 0, mode: "tiny" })
  assert.ok(cfg, "tiny 模式主会话应返回有效规划步配置")
  assert.equal(cfg.enabled, true)
  assert.equal(cfg.onStart, true)
  assert.equal(cfg.intervalTurns, PLANNING_DEFAULTS.intervalTurns)

  // 显式关闭（boolean false 或 enabled: false）依然生效
  assert.equal(
    resolvePlanningConfig({ config: { agent: { mode: "tiny", planningNextMoves: false } } }, { depth: 0, mode: "tiny" }),
    null,
  )
  assert.equal(
    resolvePlanningConfig({ config: { agent: { mode: "tiny", planningNextMoves: { enabled: false } } } }, { depth: 0, mode: "tiny" }),
    null,
  )

  // planMode、upstreamTurn 依然跳过；子代理自 2026-12-03 批（台账 #142）起与主会话同配置
  const childCfg = resolvePlanningConfig(tinyAgent, { depth: 1, mode: "tiny" })
  assert.ok(childCfg, "子代理应返回有效规划步配置（2026-12-03 批 #142）")
  assert.equal(childCfg.enabled, true)
  assert.equal(childCfg.intervalTurns, PLANNING_DEFAULTS.intervalTurns)
  assert.equal(resolvePlanningConfig(tinyAgent, { depth: 1, upstreamTurn: true }), null)
  assert.equal(resolvePlanningConfig({ ...tinyAgent, planMode: true }, { depth: 0, mode: "tiny" }), null)
  assert.equal(resolvePlanningConfig(tinyAgent, { depth: 0, mode: "tiny", autoTurn: true, upstreamTurn: true }), null)
})
