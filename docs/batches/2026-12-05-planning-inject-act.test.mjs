/**
 * 单元验证：planning-inject-act（台账 #158）
 * 断言规划步 B 段注入前缀的新措辞（A1–A3）。
 * 复跑：node --test docs/batches/2026-12-05-planning-inject-act.test.mjs
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import http from "node:http"
import { runTurnLoop } from "../../thincoder-core/agent/turn-loop.mjs"

async function withMockOpenAI(replies, fn) {
  const seenRequests = []
  let idx = 0
  const server = http.createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"))
    seenRequests.push(body)
    const spec = replies[Math.min(idx++, replies.length - 1)]
    res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8" })
    const delta = {}
    if (spec.content) delta.content = spec.content
    res.write(JSON.stringify({ id: "c", choices: [{ index: 0, delta, finish_reason: null }] }) && `data: ${JSON.stringify({ id: "c", choices: [{ index: 0, delta, finish_reason: null }] })}\n\n`)
    res.write(`data: ${JSON.stringify({ id: "c", choices: [{ index: 0, delta: {}, finish_reason: "stop" }] })}\n\n`)
    res.write("data: [DONE]\n\n")
    res.end()
  })
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  const { port } = server.address()
  const provider = { name: "mock", api: "openai", baseURL: `http://127.0.0.1:${port}/v1`, apiKey: "k", model: "m" }
  try {
    return await fn({ provider, seenRequests })
  } finally {
    await new Promise((r) => server.close(r))
  }
}

const mkAgent = (provider) => ({
  history: [{ messages: [{ role: "user", content: "接手这个批档" }] }],
  config: { agent: { mode: "normal", planningNextMoves: { enabled: true }, maxTurns: 4 }, traces: { enabled: false } },
  provider,
  _pendingTimers: [], _pendingAsyncResults: [], _tasks: [],
  _advisorRound: 0, _totalUsage: { promptTokens: 0, completionTokens: 0 },
  _lastContextTokens: 0, _compactCount: 0, _emptyResponseRetries: 0,
  _contextBudget: { limit: 128000 },
})

test("A1/A2：规划注入前缀含新句、且仍以不提规划步的禁令结尾", async () => {
  await withMockOpenAI(
    [
      { content: "1. 开局规划：先建批档，再写 §2。" }, // 规划步
      { content: "批档已建。" },                       // 执行轮
    ],
    async ({ provider, seenRequests }) => {
      const agent = mkAgent(provider)
      await runTurnLoop(agent, {
        systemPrompt: "sys", toolSchemas: [], toolByName: new Map(),
        maxTurns: 4, threshold: 100000, streamOutput: false, callbacks: {},
        signal: undefined, depth: 0, autoTurn: false, upstreamTurn: false,
      })
      // 找到含注入前缀的那条消息（注回执行轮的那条带 System reminder 前缀）
      const injected = seenRequests
        .flatMap((r) => r.messages)
        .map((m) => (typeof m.content === "string" ? m.content : ""))
        .find((c) => c.includes("System reminder: Planning next moves"))
      assert.ok(injected, "应存在规划注入消息")
      // A1 新句在场
      assert.match(injected, /carry out the concrete next moves below by firing the first one's tool call in this turn/)
      // A1 旧措辞已移除
      assert.doesNotMatch(injected, /follow the concrete next moves below directly/)
      // A2 禁令结尾保留
      assert.match(injected, /Do not mention any checkpoint\/planning step or repeat the preamble to the user:/)
      // F3 等待例外在场
      assert.match(injected, /unless you are genuinely waiting on the user's decision/)
    },
  )
})

test("A3：注入前缀内不出现任何工具名（含 repo_graph）", async () => {
  await withMockOpenAI(
    [
      { content: "1. 开局规划：先建批档。" },
      { content: "ok" },
    ],
    async ({ provider, seenRequests }) => {
      const agent = mkAgent(provider)
      await runTurnLoop(agent, {
        systemPrompt: "sys", toolSchemas: [], toolByName: new Map(),
        maxTurns: 4, threshold: 100000, streamOutput: false, callbacks: {},
        signal: undefined, depth: 0, autoTurn: false, upstreamTurn: false,
      })
      const injected = seenRequests
        .flatMap((r) => r.messages)
        .map((m) => (typeof m.content === "string" ? m.content : ""))
        .find((c) => c.includes("System reminder: Planning next moves"))
      assert.ok(injected)
      assert.match(injected, /^\[System reminder: Planning next moves \(/)
      // 只取前缀句（到第一个换行为止 —— 注入正文可能自带工具名，不在本断言范围）
      const prefix = injected.split("\n")[0]
      const toolNames = ["read", "grep", "glob", "code_search", "doc_search", "manifest", "execute", "bash", "websearch", "question", "timer", "advisor", "repo_graph"]
      for (const t of toolNames) {
        assert.doesNotMatch(prefix, new RegExp(`\\b${t}\\b`), `前缀不应含工具名 ${t}`)
      }
    },
  )
})
