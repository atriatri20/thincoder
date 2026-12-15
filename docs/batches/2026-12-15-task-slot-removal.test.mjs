import { test } from "node:test"
import assert from "node:assert/strict"

import { applyCompression } from "../../thincoder-core/context.mjs"
import { INJECT_SLOTS, assembleRequestMessages } from "../../thincoder-core/context-push.mjs"

const makeAgent = (tasks) => ({
  history: [
    { messages: [{ role: "user", content: "问一" }, { role: "assistant", content: "答一" }] },
    { messages: [{ role: "user", content: "问二" }, { role: "assistant", content: "答二" }] },
    { messages: [{ role: "user", content: "问三" }, { role: "assistant", content: "答三" }] },
  ],
  provider: { name: "deepseek", model: "deepseek-chat" },
  config: { agent: {} },
  cwd: process.cwd(),
  tasks,
})

const summarySlotOf = (agent) => agent._inject?.[INJECT_SLOTS.indexOf("compaction-summary")]?.content ?? ""

test("A 段没有 tasks 格（assembleRequestMessages 的 turnBlock 不再有逐轮重发的任务表）", () => {
  assert.equal(INJECT_SLOTS.includes("tasks"), false)
})

test("压缩时刻任务表非空 ⇒ 压缩摘要正文后追加任务表快照，格与检查点同值", () => {
  const agent = makeAgent([{ status: "pending", title: "写测试" }, { status: "completed", title: "改代码" }])
  applyCompression(agent, 0, 4, "SUMMARY BODY", null, "")
  const summary = summarySlotOf(agent)
  assert.ok(summary.startsWith("SUMMARY BODY"), "摘要正文在前")
  assert.ok(summary.includes("Task list at compaction (snapshot):"), "附了任务表快照标题")
  assert.ok(summary.includes("- [pending] 写测试"))
  assert.ok(summary.includes("- [completed] 改代码"))
  assert.equal(agent._compactCheckpoint?.compactionSummary, summary, "检查点与格同值")
})

test("任务表为空或缺 tasks 字段 ⇒ 压缩摘要 = 摘要正文逐字", () => {
  for (const tasks of [[], undefined]) {
    const agent = makeAgent(tasks)
    applyCompression(agent, 0, 4, "SUMMARY BODY", null, "")
    assert.equal(summarySlotOf(agent), "SUMMARY BODY")
    assert.equal(agent._compactCheckpoint?.compactionSummary, "SUMMARY BODY")
  }
})

test("压缩后的请求里任务表只出现一处（压缩摘要那条，装配在对话之前）", () => {
  const agent = makeAgent([{ status: "pending", title: "写测试" }])
  applyCompression(agent, 0, 4, "SUMMARY BODY", null, "")
  const req = assembleRequestMessages(agent, { systemPrompt: "SYS", toolsDeclared: false })
  const carrying = req.filter((m) => String(m.content ?? "").includes("写测试"))
  assert.equal(carrying.length, 1, "任务表文本只出现一处")
  assert.ok(String(req[1]?.content ?? "").includes("Task list at compaction"), "它在 compaction-summary 格里、排在对话之前")
})
