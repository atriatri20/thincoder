/**
 * Google 通道的回合顺序（`PROVIDER.md` §10「回合顺序」）：Gemini 判的是**回放出来的回合序列**，
 * 不是工具声明、也不是签名。一手现场 = `google-gemini/gemini-cli` #11814「对话历史以一次 function call
 * 开头」即 400 `Please ensure that function call turn comes immediately after a user turn or after a
 * function response turn.`；同仓 #26956 = 「多个 function response 连着发、孤儿响应」。
 *
 * 三条 wire 判据（本档断言的就是这三条）：① 首条是 user 回合；② 含 `functionCall` 的 model 回合紧跟一个
 * 带同数量、同序 `functionResponse` 的 user 回合；③ 无 owner 的 `functionResponse` 不上街。
 * 纯函数面：零网络、零临时仓，只喂消息数组。
 */
import { test } from "node:test"
import assert from "node:assert/strict"

import { convertMessages, SKIP_THOUGHT_SIGNATURE } from "../../thincoder-core/provider/google.mjs"

const callsOf = (contents) => contents.flatMap((c) => (c.parts ?? []).filter((p) => p.functionCall))
const respsOf = (contents) => contents.flatMap((c) => (c.parts ?? []).filter((p) => p.functionResponse))
const shapeOf = (contents) => contents.map((c) => [c.role, (c.parts ?? []).map((p) => (p.functionCall ? "call" : p.functionResponse ? "resp" : "text"))])
const call = (id, name) => ({ id, type: "function", function: { name, arguments: "{}" } })

/** 三条 wire 判据一次判完：断言在「它该失败的地方」也成立（违规形态各有一条用例）。 */
function assertLegalTurns(contents, label) {
  assert.ok(contents.length > 0, `${label}：产物不得为空`)
  assert.equal(contents[0].role, "user", `${label}：首条必须是 user 回合 —— ${JSON.stringify(contents)}`)
  for (let i = 0; i < contents.length; i++) {
    const turn = contents[i]
    assert.ok(Array.isArray(turn.parts) && turn.parts.length > 0, `${label}：第 ${i} 条是空回合`)
    if (i > 0) assert.notEqual(contents[i - 1].role, turn.role, `${label}：第 ${i} 条与上一条同角色（${turn.role} 连发）`)
    const calls = (turn.parts ?? []).filter((p) => p.functionCall).map((p) => p.functionCall.name)
    const resps = (turn.parts ?? []).filter((p) => p.functionResponse).map((p) => p.functionResponse.name)
    if (turn.role === "user" && resps.length) {
      const prev = contents[i - 1]
      assert.equal(prev?.role, "model", `${label}：第 ${i} 条的 functionResponse 前面不是 model 回合`)
      assert.deepEqual(resps, (prev?.parts ?? []).filter((p) => p.functionCall).map((p) => p.functionCall.name),
        `${label}：第 ${i} 条的响应必须与紧邻上一条的调用同名同序`)
    }
    if (turn.role === "model" && calls.length) {
      const next = contents[i + 1]
      assert.equal(next?.role, "user", `${label}：第 ${i} 条含 functionCall 的 model 回合后面不是 user 回合`)
      assert.deepEqual((next?.parts ?? []).filter((p) => p.functionResponse).map((p) => p.functionResponse.name), calls,
        `${label}：第 ${i} 条的调用必须在紧跟的 user 回合里按序各有一条响应`)
    }
  }
}

test("Google 回合顺序：历史以 function call 开头 ⇒ 前置 user 回合（一手现场 #11814）", () => {
  const contents = convertMessages([
    { role: "assistant", content: "", tool_calls: [call("read_0", "read")] },
    { role: "tool", tool_call_id: "read_0", content: "PINEAPPLE" },
    { role: "assistant", content: "done" },
    { role: "user", content: "next" },
  ])
  assertLegalTurns(contents, "首条即 functionCall")
  assert.equal(contents[0].role, "user", "首条必须是新补的 user 回合，而不是 model 回合先上街")
  assert.match(String(contents[0].parts[0]?.text ?? ""), /conversation continued from the history below/, `前置回合要与 anthropic 的 CONTINUED_HISTORY_TEXT 同义：${JSON.stringify(contents[0])}`)
  assert.equal(respsOf(contents)[0]?.functionResponse?.response?.result, "PINEAPPLE", "补的前置回合不得吞掉真实工具结果")
})

test("Google 回合顺序：队头孤儿结果整条退出，用户正文照旧", () => {
  const contents = convertMessages([
    { role: "tool", tool_call_id: "read_0", content: "orphan" },
    { role: "user", content: "what now" },
    { role: "assistant", content: "ok" },
  ])
  assertLegalTurns(contents, "队头孤儿结果")
  assert.equal(respsOf(contents).length, 0, "没有 owner 的结果不得上街")
  assert.match(String(contents[0].parts[0]?.text ?? ""), /what now/, "同一条消息里的用户正文要留下")
})

test("Google 回合顺序：内置工具结果没有声明面 ⇒ 只退出该条结果", () => {
  const contents = convertMessages([
    { role: "user", content: "search" },
    { role: "tool", tool_call_id: "web_search_call_1", content: "RESULT" },
    { role: "assistant", content: "done" },
  ])
  assertLegalTurns(contents, "内置工具孤儿结果")
  assert.equal(respsOf(contents).length, 0, "`web_search_call_*` 没有声明面 ⇒ 不得作为 functionResponse 上街")
})

test("Google 回合顺序：声明了调用但结果缺失 ⇒ 补占位响应，不整轮失败", () => {
  const contents = convertMessages([
    { role: "user", content: "go" },
    { role: "assistant", content: "", tool_calls: [call("read_0", "read")] },
    { role: "user", content: "[interrupted]" },
    { role: "assistant", content: "ok" },
  ])
  assertLegalTurns(contents, "调用无响应")
  const resp = respsOf(contents)[0]
  assert.equal(resp?.functionResponse?.name, "read", "补齐的占位要挂在原调用名下")
  assert.match(String(resp?.functionResponse?.response?.result ?? ""), /tool result missing/, "占位文本要说明这条结果不在")
  assert.equal(callsOf(contents).length, 1, "调用本身必须保住（丢调用会连带丢历史）")
})

test("Google 回合顺序：同一调用带重复结果 ⇒ 只发一条，多余的退出", () => {
  const contents = convertMessages([
    { role: "user", content: "go" },
    { role: "assistant", content: "", tool_calls: [call("read_0", "read")] },
    { role: "tool", tool_call_id: "read_0", content: "first" },
    { role: "assistant", content: "now text only" },
    { role: "tool", tool_call_id: "read_0", content: "duplicate" },
    { role: "user", content: "next" },
  ])
  assertLegalTurns(contents, "重复结果")
  assert.equal(respsOf(contents).length, 1, `一次调用只许一条响应：${JSON.stringify(respsOf(contents))}`)
  assert.equal(respsOf(contents)[0].functionResponse.response.result, "first", "留下的是与调用同组的那一条")
})

test("Google 回合顺序：合法往返的 content 逐条不变（回归面）", () => {
  const contents = convertMessages([
    { role: "system", content: "sys" },
    { role: "user", content: "read please" },
    { role: "assistant", content: "", tool_calls: [call("read_0", "read")] },
    { role: "tool", tool_call_id: "read_0", content: "PINEAPPLE" },
    { role: "assistant", content: "done" },
    { role: "user", content: "[turn block]" },
  ])
  assertLegalTurns(contents, "合法往返")
  assert.deepEqual(shapeOf(contents), [
    ["user", ["text"]],
    ["model", ["text", "call"]],
    ["user", ["resp"]],
    ["model", ["text"]],
    ["user", ["text"]],
  ], `合法历史的形状不得被修复改写：${JSON.stringify(contents)}`)
  assert.equal(callsOf(contents)[0].thoughtSignature, SKIP_THOUGHT_SIGNATURE, "签名哨兵那一手不受回合修复影响")
})

test("Google 回合顺序：并行调用按调用序取响应，夹在结果之间的注入文本降到响应之后", () => {
  const contents = convertMessages([
    { role: "user", content: "go" },
    { role: "assistant", content: "", tool_calls: [call("a_0", "read"), call("b_1", "bash")] },
    { role: "tool", tool_call_id: "a_0", content: "R1" },
    { role: "user", content: "[interrupted]" },
    { role: "tool", tool_call_id: "b_1", content: "R2" },
    { role: "assistant", content: "done" },
  ])
  assertLegalTurns(contents, "并行调用 + 中间注入")
  const userTurn = contents[2]
  assert.deepEqual(userTurn.parts.filter((p) => p.functionResponse).map((p) => p.functionResponse.name), ["read", "bash"],
    "响应必须按调用序排开")
  assert.equal(userTurn.parts.at(-1)?.text, "[interrupted]", "非响应 part 原样留在响应之后")
})

test("Google 回合顺序：首条是纯文本 model 回合（无 functionCall）也要前置 user 回合", () => {
  const contents = convertMessages([
    { role: "assistant", content: "ok" },
    { role: "user", content: "yo" },
  ])
  assertLegalTurns(contents, "首条即纯文本 model")
  assert.equal(contents[0].role, "user", "首条判据与「有没有 functionCall」无关")
  assert.match(String(contents[0].parts[0]?.text ?? ""), /conversation continued from the history below/)
  assert.equal(contents[1].parts[0]?.text, "ok", "被前置的真回合一个字不改")
})

test("Google 回合顺序：孤儿结果整条退出后剩的 model 回合，仍被前置 user 回合", () => {
  const contents = convertMessages([
    { role: "tool", tool_call_id: "read_0", content: "orphan" },
    { role: "assistant", content: "ok" },
  ])
  assertLegalTurns(contents, "孤儿结果 + model")
  assert.deepEqual(shapeOf(contents), [["user", ["text"]], ["model", ["text"]]], `产物必须是 user 打头：${JSON.stringify(contents)}`)
  assert.equal(respsOf(contents).length, 0, "那条孤儿结果不得上街")
})
