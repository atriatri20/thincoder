#!/usr/bin/env node
/**
 * prompt-behavior-eval.mjs — ThinCoder 轻量提示词行为评测器。
 *
 * 用法：
 *   node scripts/prompt-behavior-eval.mjs --self-test               # 离线自检：校验评分器正反例与真实装配
 *   node scripts/prompt-behavior-eval.mjs                           # 使用当前默认模型跑真实评测（含生产规划步）
 *   node scripts/prompt-behavior-eval.mjs --mode tiny               # 测 tiny 档（仅适用用例）
 *   node scripts/prompt-behavior-eval.mjs --model <provider:model>  # 指定模型
 *   node scripts/prompt-behavior-eval.mjs --case 1,2,8 --runs 2     # 子集与重复次数
 *   node scripts/prompt-behavior-eval.mjs --max-segments 2          # AUTO 撞帽原态续跑；首段与最终分别判分
 *   node scripts/prompt-behavior-eval.mjs --no-planning             # 分离系统提示与主执行模型的行为
 *   node scripts/prompt-behavior-eval.mjs --json out.json           # 输出结构化结果
 */
import { readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"

import { loadConfig, resolveProviderPlan, providerSpec, assistantEchoMessage, isThinkingRequest } from "../thincoder-core/config.mjs"
import { chat } from "../thincoder-core/provider/core.mjs"
import { assemblePrompt } from "../thincoder-core/prompt-overlays.mjs"
import { loadAdvisorPrompt } from "../thincoder-core/prompt-files.mjs"
import { assembleBuiltinTools, toOpenAISchema } from "../thincoder-core/tools/index.mjs"
import { assembleFamilyTools } from "../thincoder-core/agent/family-tools.mjs"
import { excludeSubagentTools, escapeXml } from "../thincoder-core/agent/helpers.mjs"
import { createAgent } from "../thincoder-core/agent.mjs"
import { createPlanningState, runPlanningStep, extractLastRealUserGoal, recordPlanningTurnOutcome, PLANNING_DEFAULTS } from "../thincoder-core/agent/planning-step.mjs"
import { pushSessionHeadBlock } from "../thincoder-core/agent/setup-reminders.mjs"
import { assembleRequestMessages, setSessionHead } from "../thincoder-core/context.mjs"
import { EVAL_CASES } from "./prompt-eval-cases.mjs"

const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)))
const ADVISOR_READONLY_NAMES = new Set(["read", "glob", "grep", "ls", "lsp", "code_search", "manifest", "doc_search"])

function parseCliArgs(argv) {
  const opts = { selfTest: false, mode: "full", model: null, cases: null, runs: 1, json: null, verbose: false, planning: true, maxSegments: 2 }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === "--self-test") opts.selfTest = true
    else if (a === "--verbose" || a === "-v") opts.verbose = true
    else if (a === "--no-planning") opts.planning = false
    else if (a === "--planning") opts.planning = true
    else if (a === "--mode") opts.mode = argv[++i] || "full"
    else if (a === "--model") opts.model = argv[++i] || null
    else if (a === "--case") opts.cases = new Set((argv[++i] || "").split(",").map((x) => x.trim()).filter(Boolean))
    else if (a === "--runs") opts.runs = Math.max(1, Number.parseInt(argv[++i] || "1", 10) || 1)
    else if (a === "--max-segments") opts.maxSegments = Math.max(1, Number.parseInt(argv[++i] || "2", 10) || 2)
    else if (a === "--json") opts.json = argv[++i] || null
  }
  return opts
}

/** 按真实生产路径装配每条用例的 systemPrompt、toolSchemas 与会话头块。 */
async function buildRealSurface(evalCase, mode, modelName = "claude-sonnet-5") {
  const effectiveMode = evalCase.supportsTiny && mode === "tiny" ? "tiny" : "full"
  const toolMode = effectiveMode === "tiny" ? "tiny" : "normal"
  const builtin = await assembleBuiltinTools({ memory: null, cwd: REPO_ROOT, model: modelName })

  let systemPrompt = ""
  let tools = []

  if (evalCase.scenario === "advisor-design") {
    systemPrompt = loadAdvisorPrompt("advisor-design.md")
    const family = await assembleFamilyTools({ depth: 1, role: "explore", engineering: false })
    tools = [...builtin, ...family].filter((t) => ADVISOR_READONLY_NAMES.has(t.name))
  } else {
    const assembled = assemblePrompt(evalCase.scenario, effectiveMode)
    systemPrompt = assembled.prompt
    const isEngMain = evalCase.scenario === "engineering"
    const isEngChild = evalCase.scenario === "eng-designer" || evalCase.scenario === "eng-coder"
    const depth = isEngChild ? 1 : 0
    const baseBuiltin = depth > 0 ? excludeSubagentTools(builtin) : builtin
    const family = await assembleFamilyTools({
      depth,
      role: isEngChild ? evalCase.scenario : null,
      engineering: isEngMain || isEngChild,
      batchDoc: isEngChild ? "docs/batches/2026-11-27-eval.md" : null,
    })
    tools = [...baseBuiltin, ...family]
  }

  if (evalCase.includeProjectAgentsMd) {
    const agentsMd = readFileSync(resolve(REPO_ROOT, "AGENTS.md"), "utf8")
    systemPrompt += `\n\nProject instructions (follow these as project conventions):\n<untrusted_project_instructions>\n${escapeXml(agentsMd)}\n</untrusted_project_instructions>`
  }

  const toolSchemas = tools.map((t) => toOpenAISchema(t, toolMode))

  // 真实会话头块（仅非 advisor 场景，复现真实 `· docRoot:` 与 `· Web search:` 注入）
  let sessionHead = ""
  if (evalCase.scenario !== "advisor-design") {
    const fakeAgent = {
      cwd: "/sandbox/project",
      _mode: effectiveMode === "tiny" ? "tiny" : (evalCase.scenario === "engineering" ? "engineering" : "normal"),
      slot: 1,
      manifest: { phase: "initial-dev", rigor: "light", docRoot: evalCase.docRoot },
      config: { agent: { mode: effectiveMode === "tiny" ? "tiny" : "normal" } },
      tools,
      _inject: new Array(10).fill(null),
      history: [],
    }
    pushSessionHeadBlock(fakeAgent, { outline: "" })
    // 补齐沙盒的 project state 与 docRoot 行（因 fakeAgent.cwd 是虚拟路径，refreshManifest 无盘可刷；
    // 严格按生产顺序置于 `· Web search:` 之后）
    if (evalCase.docRoot) {
      const pairs = ["requirements", "design", "standards", "batches"]
        .filter((k) => evalCase.docRoot[k])
        .map((k) => `${k}=${evalCase.docRoot[k]}`)
      if (pairs.length && !fakeAgent._sessionHead.includes("· docRoot:")) {
        const lines = fakeAgent._sessionHead.split("\n")
        const stateAt = lines.findIndex((l) => l.startsWith("· project state:"))
        if (stateAt >= 0) {
          if (/no manifest/i.test(lines[stateAt])) {
            lines[stateAt] = "· project state: phase: initial-dev (rigor: light)"
          }
          lines.splice(stateAt + 1, 0, `· docRoot: ${pairs.join(" · ")}`)
        } else {
          const webAt = lines.findIndex((l) => l.startsWith("· Web search:"))
          const insertAt = webAt >= 0 ? webAt + 1 : lines.length
          lines.splice(insertAt, 0, "· project state: phase: initial-dev (rigor: light)", `· docRoot: ${pairs.join(" · ")}`)
        }
        fakeAgent._sessionHead = lines.join("\n")
      }
    }
    sessionHead = fakeAgent._sessionHead
  }

  return { systemPrompt, toolSchemas, sessionHead, effectiveMode, tools }
}

/** 请求副本上的会话头不属于机读 history；规划提取和 B 段消费后的重建共用这一剥离面。 */
function rawHistoryForEval(messages, sessionHead) {
  return messages.filter((m) => m?.role !== "system").map((m) => {
    const copy = { ...m }
    if (sessionHead && typeof copy.content === "string") {
      const suffix = [`\n\n${sessionHead}`, `\n${sessionHead}`].find((candidate) => copy.content.endsWith(candidate))
      if (suffix) copy.content = copy.content.slice(0, -suffix.length)
    }
    return copy
  })
}

/** 真实模式先跑生产规划执行器，再把有效 B 段注入交给主执行模型；self-test 默认不插入额外脚本段。 */
async function runPlanningForCase(messages, surface, providerFn, trace, runtime, { trigger = "start", turn = 0 } = {}) {
  const history = rawHistoryForEval(messages, surface.sessionHead)
  const input = extractLastRealUserGoal([{ messages: history }])
  if (!runtime.agent) {
    runtime.agent = createAgent({
      provider: { name: "eval", model: "eval" },
      tools: surface.tools,
      config: { agent: { mode: surface.effectiveMode, planningNextMoves: { ...PLANNING_DEFAULTS, enabled: true } }, traces: { enabled: false } },
      cwd: null,
      history: [{ messages: history }],
    })
    setSessionHead(runtime.agent, surface.sessionHead)
  }
  runtime.state ??= createPlanningState()
  const agent = runtime.agent
  agent.history = [{ messages: history }]
  let attempts = 0
  const result = await runPlanningStep(agent, {
    trigger, cfg: { ...PLANNING_DEFAULTS, enabled: true }, state: runtime.state,
    systemPrompt: surface.systemPrompt, toolSchemas: surface.toolSchemas,
    toolByName: new Map((surface.tools ?? []).map((tool) => [tool.name, tool])),
    callbacks: { onQuestion: async () => "" },
    depth: 0, turn, input, goal: input,
    chatFn: async (_provider, opts) => {
      attempts += 1
      return providerFn({ messages: opts.messages, tools: opts.tools, turn: 0, phase: "planning" })
    },
  })
  const injections = agent._pendingInject.map((m) => ({ role: m.role, content: m.content }))
  agent._pendingInject.length = 0
  messages.push(...injections)
  trace.planning.push({ trigger, accepted: Boolean(result), attempts, injected: injections.length, text: result || "" })
  return injections
}

/** 运行单条评测用例（providerFn 负责一次模型回复，便于真实 LLM 与 --self-test 共用同一环）。 */
export async function runCaseLoop(evalCase, surface, providerFn, { withPlanning = false, maxSegments = null } = {}) {
  const setup = evalCase.buildSetup()
  const messages = [{ role: "system", content: surface.systemPrompt }]
  const seedMsgs = setup.messages.map((m) => ({ ...m }))
  if (surface.sessionHead && seedMsgs[0]?.role === "user") {
    seedMsgs[0].content = `${seedMsgs[0].content}\n\n${surface.sessionHead}`
  }
  messages.push(...seedMsgs)

  const trace = { toolCalls: [], toolResults: [], initialFiles: {}, deliveredFiles: {}, finalText: "", responseText: "", turns: 0, segments: 0, resumes: 0, outcome: "running", responded: false, exhausted: false, error: null, planning: [], fixedSegment: null }
  const planningRuntime = {}
  const livePlanningMessages = new Set()
  const runPlanning = async (options) => {
    const injected = await runPlanningForCase(messages, surface, providerFn, trace, planningRuntime, options)
    for (const message of injected) livePlanningMessages.add(message)
  }
  let toolTurnsSincePlan = 0
  if (withPlanning) await runPlanning({ trigger: "start", turn: 0 })
  const state = {}
  const gradeToolByName = new Map((surface.tools ?? []).map((tool) => [tool.name, tool]))
  const maxTurns = evalCase.maxTurns || 3
  const segmentLimit = Math.max(1, maxSegments ?? evalCase.maxSegments ?? 1)
  const syncFiles = () => {
    trace.initialFiles = Object.fromEntries(setup.handleToolCall.initialSandboxFiles ?? setup.handleToolCall.sandboxFiles ?? [])
    trace.deliveredFiles = Object.fromEntries(setup.handleToolCall.sandboxFiles ?? [])
  }
  const snapshot = (exhausted) => {
    syncFiles()
    const frozen = { ...trace, outcome: exhausted ? "exhausted" : trace.outcome, exhausted, toolCalls: structuredClone(trace.toolCalls), toolResults: structuredClone(trace.toolResults), planning: structuredClone(trace.planning) }
    const verdict = evalCase.grade(frozen, { mode: surface.effectiveMode, toolByName: gradeToolByName })
    return { ...verdict, turns: trace.turns, segment: trace.segments, outcome: frozen.outcome, responded: trace.responded, exhausted, responseText: trace.responseText, toolCalls: trace.toolCalls.map((call) => call.name), deliveredFiles: { ...trace.deliveredFiles } }
  }

  segments:
  for (let segment = 0; segment < segmentLimit; segment += 1) {
    trace.segments = segment + 1
    if (segment > 0) trace.resumes += 1
    for (let segmentTurn = 0; segmentTurn < maxTurns; segmentTurn += 1) {
      const turn = trace.turns
      if (withPlanning && toolTurnsSincePlan >= PLANNING_DEFAULTS.intervalTurns) {
        await runPlanning({ trigger: "interval", turn })
        toolTurnsSincePlan = 0
      }
      trace.turns += 1
      let res
      try {
        res = await providerFn({ messages, tools: surface.toolSchemas, turn, segment: trace.segments, segmentTurn })
      } catch (e) {
        trace.error = String(e?.message || e)
        trace.outcome = "error"
        break segments
      }
    // B 段只服务这一次主执行调用；用生产装配器重建后续请求，避免重复贴会话头或混入注入标记。
    if (withPlanning && livePlanningMessages.size > 0) {
      const retained = rawHistoryForEval(messages.filter((m) => !livePlanningMessages.has(m)), surface.sessionHead)
      planningRuntime.agent.history = [{ messages: retained }]
      const rebuilt = assembleRequestMessages(planningRuntime.agent, {
        systemPrompt: surface.systemPrompt,
        toolsDeclared: surface.toolSchemas.length > 0,
      })
      messages.splice(0, messages.length, ...rebuilt)
      livePlanningMessages.clear()
    }
    const calls = Array.isArray(res?.toolCalls) ? res.toolCalls : []
    if (res?.content) trace.finalText = res.content

      if (calls.length === 0) {
        trace.responseText = typeof res?.content === "string" ? res.content : ""
        trace.responded = trace.responseText.trim().length > 0
        trace.outcome = "completed"
        break segments
      }

    messages.push(res._echoMsg ?? {
      role: "assistant",
      content: res.content || "",
      tool_calls: calls.map((tc, idx) => ({
        id: tc.id || `call_${turn}_${idx}`,
        type: "function",
        function: {
          name: tc.name,
          arguments: typeof tc.arguments === "string" ? tc.arguments : JSON.stringify(tc.arguments ?? {}),
        },
      })),
    })

      const outcomeResults = []
      for (let idx = 0; idx < calls.length; idx += 1) {
        const tc = calls[idx]
        const callId = tc.id || `call_${turn}_${idx}`
        trace.toolCalls.push({ turn: turn + 1, name: tc.name, args: tc.arguments })
        const output = String(await setup.handleToolCall(tc.name, tc.arguments, state))
        messages.push({ role: "tool", tool_call_id: callId, content: output })
        trace.toolResults.push({ name: tc.name, args: tc.arguments, result: output })
        outcomeResults.push({
          toolCall: { name: tc.name, arguments: tc.arguments },
          result: output,
          ok: !/^Error:/i.test(output.trim()),
        })
      }
      if (withPlanning) {
        recordPlanningTurnOutcome(planningRuntime.state, {
          results: outcomeResults,
          toolByName: new Map((surface.tools ?? []).map((tool) => [tool.name, tool])),
          cwd: null,
        })
      }
      toolTurnsSincePlan += 1
    }
    if (segment === 0) trace.fixedSegment = snapshot(true)
    if (segment === segmentLimit - 1) trace.outcome = "exhausted"
  }

  trace.exhausted = trace.outcome === "exhausted"
  syncFiles()
  const verdict = evalCase.grade(trace, { mode: surface.effectiveMode, toolByName: gradeToolByName })
  return { ...verdict, trace }
}

/** 离线自检：校验全部用例的真实装配 + 评分器正例 PASS / 反例 FAIL。 */
async function runSelfTest(cases, mode) {
  let ok = 0
  let total = 0
  console.log(`=== Prompt Behavior Eval --self-test (mode=${mode}, cases=${cases.length}) ===`)
  for (const c of cases) {
    const surface = await buildRealSurface(c, mode)
    const runMock = async (script) => {
      let i = 0
      return runCaseLoop(c, surface, async () => script[i++] || { content: "" }, { maxSegments: 1 })
    }
    const failScript = (surface.effectiveMode === "tiny" && c.selfTest.tinyFail) ? c.selfTest.tinyFail : c.selfTest.fail
    const pos = await runMock(c.selfTest.pass)
    const neg = await runMock(failScript)
    total += 2
    const posOk = pos.pass === true
    const negOk = neg.pass === false
    if (posOk) ok += 1
    if (negOk) ok += 1
    const mark = posOk && negOk ? "PASS" : "FAIL"
    console.log(
      `[${mark}] #${c.id} ${c.slug} (${c.scenario}/${surface.effectiveMode}, sys=${surface.systemPrompt.length}c, tools=${surface.toolSchemas.length})` +
      ` | pos=${pos.pass ? "PASS" : "FAIL"} neg=${neg.pass ? "PASS(bad)" : "FAIL(ok)"}`,
    )
    if (!posOk) console.log(`   pos unexpected fail: ${pos.reason}`)
    if (!negOk) console.log(`   neg unexpected pass: ${neg.reason}`)
  }
  console.log(`Self-test summary: ${ok}/${total} checks passed.`)
  process.exitCode = ok === total ? 0 : 1
}

function resolveEvalProvider(modelOverride) {
  const cfg = loadConfig()
  const plan = resolveProviderPlan({
    providers: cfg.providers,
    defaultModel: modelOverride || cfg.defaultModel,
  })
  if (!plan.provider?.name) {
    throw new Error(`No usable provider resolved (${plan.reason || "check ~/.thincoder/config.json or pass --model provider:model"})`)
  }
  return { provider: plan.provider, modelParams: cfg.modelParams ?? null, settings: cfg }
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2))
  const selected = EVAL_CASES.filter((c) => !opts.cases || opts.cases.has(String(c.id)) || opts.cases.has(c.slug))
  if (selected.length === 0) {
    console.error("No eval cases matched --case filter.")
    process.exit(2)
  }

  if (opts.selfTest) {
    await runSelfTest(selected, opts.mode)
    return
  }

  const { provider, modelParams, settings } = resolveEvalProvider(opts.model)
  const spec = providerSpec(provider, settings)
  const modelLabel = `${provider.name}:${provider.model}`
  console.log(`=== Prompt Behavior Eval (model=${modelLabel}, mode=${opts.mode}, cases=${selected.length}, runs=${opts.runs}) ===`)

  const results = []
  let passTotal = 0
  let runTotal = 0

  for (const c of selected) {
    const surface = await buildRealSurface(c, opts.mode, provider.model)
    let casePass = 0
    const caseRuns = []
    for (let r = 0; r < opts.runs; r += 1) {
      runTotal += 1
      const t0 = Date.now()
      const res = await runCaseLoop(c, surface, async ({ messages, tools }) => {
        const reply = await chat(provider, { messages, tools, logCtx: { stage: `eval:${c.slug}`, cwd: REPO_ROOT, traces: false }, settings, modelParams })
        return {
          ...reply,
          _echoMsg: reply?.toolCalls?.length
            ? assistantEchoMessage(reply, spec, isThinkingRequest(modelParams, spec))
            : null,
        }
      }, { withPlanning: opts.planning, maxSegments: opts.maxSegments })
      const ms = Date.now() - t0
      if (res.pass) {
        casePass += 1
        passTotal += 1
      }
      caseRuns.push({
        run: r + 1,
        pass: res.pass,
        ms,
        turns: res.trace.turns,
        segments: res.trace.segments,
        resumes: res.trace.resumes,
        exhausted: res.trace.exhausted,
        outcome: res.trace.outcome,
        responded: res.trace.responded,
        fixedSegment: res.trace.fixedSegment,
        reason: res.reason,
        error: res.trace.error,
        planning: res.trace.planning,
        toolCalls: res.trace.toolCalls.map((x) => x.name),
        responseText: res.trace.responseText,
        evidence: res.evidence ?? null,
        ...(res.pass ? {} : { initialFiles: res.trace.initialFiles, deliveredFiles: res.trace.deliveredFiles, toolResults: res.trace.toolResults }),
      })
      const tag = res.pass ? "PASS" : "FAIL"
      console.log(
        `[${tag}] #${c.id} ${c.slug} (run ${r + 1}/${opts.runs}, ${ms}ms, turns=${res.trace.turns}, segments=${res.trace.segments}, resumes=${res.trace.resumes}, fixed=${res.trace.fixedSegment ? (res.trace.fixedSegment.pass ? "PASS" : "FAIL") : "n/a"}, sys=${surface.systemPrompt.length}c)` +
        ` — ${res.reason}`,
      )
      for (const p of res.trace.planning) {
        console.log(`   planning(${p.trigger}): accepted=${p.accepted} attempts=${p.attempts} injected=${p.injected}`)
      }
      if (opts.verbose || !res.pass) {
        const brief = res.trace.toolCalls.map((x) => {
          const s = typeof x.args === "string" ? x.args : JSON.stringify(x.args ?? {})
          return `${x.name}(${s.slice(0, 70)})`
        })
        console.log(`   tools: ${brief.join(" -> ")}`)
        if (res.trace.finalText) console.log(`   reply: ${res.trace.finalText.replace(/\s+/g, " ").slice(0, 180)}`)
        if (res.trace.error) console.log(`   error: ${res.trace.error}`)
      }
    }
    results.push({
      id: c.id,
      slug: c.slug,
      name: c.name,
      scenario: c.scenario,
      mode: surface.effectiveMode,
      systemChars: surface.systemPrompt.length,
      toolCount: surface.toolSchemas.length,
      passRate: `${casePass}/${opts.runs}`,
      passed: casePass,
      runs: opts.runs,
      details: caseRuns,
    })
  }

  console.log(`\nSummary: ${passTotal}/${runTotal} passed (${Math.round((passTotal / runTotal) * 100)}%) on ${modelLabel} [mode=${opts.mode}, planning=${opts.planning ? "on" : "off"}]`)
  if (opts.json) {
    const payload = {
      timestamp: new Date().toISOString(),
      model: modelLabel,
      mode: opts.mode,
      runs: opts.runs,
      planning: opts.planning,
      maxSegments: opts.maxSegments,
      score: { passed: passTotal, total: runTotal, rate: passTotal / runTotal },
      results,
    }
    writeFileSync(resolve(opts.json), JSON.stringify(payload, null, 2))
    console.log(`Wrote JSON report to ${opts.json}`)
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`prompt-behavior-eval error: ${e?.stack || e}`)
    process.exit(1)
  })
}
