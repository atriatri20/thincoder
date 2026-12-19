/**
 * Planning next moves 执行器：模型调用、实时呈现、task 同步与 B 段注入。
 * 触发判定和状态追踪留在 planning-step.mjs；本档只在发出时把规划 prompt 落线（#325 `commitTailMessages`，
 * `transient` 标记），绝不执行规划 toolCalls。
 *
 * 恢复要点（用户裁定，2026-12-04）：
 *  - 单次模型调用；不设四段输出契约、不做无效重试（DeepSeek 常不按格式办，严格契约会把它的规划整轮吞掉）；
 *  - 返回中一切 `toolCalls` 原样忽略、绝不执行（零工具调用副作用），但**不因它整次判无效**；
 *  - 思考流与正文按到达顺序实时流向三端规划块，不做「验证通过后才呈现」的缓冲；
 *  - **思考流只可用于呈现，绝不回注执行轮**：只有正文（content 剥掉 `<task_sync>` 后）才形成 B 段；
 *  - 拿到响应即消费本次触发位（与原本一致），失败（异常）时才走原退避。
 */
import { chat } from "../provider/index.mjs"
import { parseModelRef } from "../config.mjs"
import { assembleRequestMessages, pushInject, commitTailMessages } from "../context.mjs"
import { createTaskSyncStreamFilter, extractAndApplyPlanningTaskSync } from "./task-lifecycle.mjs"
import { addGoalTokens } from "./goal-state.mjs"
import {
  CODE_FILE_RE,
  DOC_FILE_RE,
  filterGraphMissing,
  filterSeedsByLayer,
  graphRawSignature,
  mergedGraphFullRead,
  normalizeRelPath,
  orderSeedTargets,
  shouldSuppressSiblings,
} from "./planning-graph-guardrail.mjs"
import {
  PLAN_DRIFT_WARN_STRIDE,
  PLAN_DRIFT_WARN_TURN,
  PLAN_FAIL_NOTIFY_MAX_CHARS,
  TRIGGER_LABELS,
  buildPlanningPromptMessage,
  capPlanTextForInject,
  describeAdvisorScope,
  extractLastRealUserGoal,
  loadPlanningChecklist,
  summarizeGoalForAnchor,
} from "./planning-prompt.mjs"
// 失败退避记账（台账 #211）：零依赖叶档——本档被 `planning-step.mjs` 再导出，反向 import 它即成环。
import { clearPlanningFailStreak, recordPlanningFailure } from "./planning-fail.mjs"
import { isWebSearchTool, preferredWebSearchTool } from "./setup-reminders.mjs"

/** 解析规划步使用的 provider：未配置覆写时原样返回 `agent.provider`（保前缀缓存）。 */
export function resolvePlanningProvider(agent, cfg) {
  const base = agent?.provider
  if (!base) return null
  const rawModel = typeof cfg?.model === "string" && cfg.model.trim() ? cfg.model.trim() : null
  const effort = typeof cfg?.reasoningEffort === "string" && cfg.reasoningEffort.trim() ? cfg.reasoningEffort.trim() : null
  if (!rawModel && !effort) return base

  let resolved = { ...base }
  if (rawModel) {
    const list = agent.providers?.length ? agent.providers : agent.config?.providersList ?? [base]
    const parsed = parseModelRef(rawModel, list)
    if (parsed.ok) resolved = { ...parsed.provider, model: parsed.model }
    else resolved = { ...base, model: rawModel }
  }
  return resolved
}

/** 会话模型语义参数叠加规划步自己的 reasoningEffort 覆写。 */
export function resolvePlanningModelParams(agent, cfg) {
  const out = { ...(agent?.modelParams ?? {}) }
  const effort = typeof cfg?.reasoningEffort === "string" && cfg.reasoningEffort.trim() ? cfg.reasoningEffort.trim() : null
  if (effort) out.reasoningEffort = effort
  return out
}

function recordPlanningUsage(agent, response, callbacks) {
  if (!response?.usage) return
  callbacks?.onUsage?.(response.usage)
  agent._cacheHitTokens = (agent._cacheHitTokens ?? 0) + (response.usage.prompt_cache_hit_tokens ?? 0)
  agent._cacheMissTokens = (agent._cacheMissTokens ?? 0) + (response.usage.prompt_cache_miss_tokens ?? 0)
  if (agent.goal?.status === "active") addGoalTokens(agent, response.usage)
}

/**
 * 执行一次独立规划。原公开签名与行为保持：单次调用、toolCalls 忽略、实时呈现、
 * 思考流只呈现不回注、拿到响应即消费本次触发位；仅非用户中止异常走原失败退避。
 */
export async function runPlanningStep(agent, {
  trigger, cfg, state, systemPrompt, toolSchemas, toolByName, callbacks, signal, depth = 0, turn = 0, input = "",
  goal: explicitGoal = "", chatFn = chat, checklist = null,
}) {
  const provider = resolvePlanningProvider(agent, cfg)
  if (!provider) return null
  const planningModelParams = resolvePlanningModelParams(agent, cfg)
  const intervalNum = Number(cfg?.intervalTurns)
  const shortCadence = Number.isFinite(intervalNum) && intervalNum > 0 && intervalNum <= 2
  const tools = toolByName ? [...toolByName.values()] : (agent?.tools ?? [])
  const preferredSearch = preferredWebSearchTool(tools)
  const canAskUser = Boolean(
    (toolByName?.has?.("question") || tools.some((t) => t?.name === "question"))
    && typeof callbacks?.onQuestion === "function",
  )
  const taskTool = (depth === 0 && agent?.config?.agent?.engineering !== true)
    ? (toolByName?.get?.("task") ?? tools.find((t) => t?.name === "task") ?? null)
    : null
  const canSyncTask = Boolean(taskTool)
  const pendingTimerCount = Array.isArray(agent?._pendingTimers) ? agent._pendingTimers.length : 0
  const advisorReviewTypes = Array.isArray(state?.advisorReviewTypes) ? [...state.advisorReviewTypes] : []
  const asyncDeliveredRoles = Array.isArray(state?.asyncDeliveredRoles) ? [...state.asyncDeliveredRoles] : []
  // 恢复原目标优先级：本 run 起点主目标（explicitGoal → input → goal.condition）优先，
  // 最后才回退到 history 里最近一条真实用户消息。盘中插话只修正方向，不顶替主目标。
  const anchorGoal = explicitGoal || input || agent?.goal?.condition || extractLastRealUserGoal(agent?.history) || ""
  const goal = summarizeGoalForAnchor(anchorGoal)
  const guide = checklist ?? loadPlanningChecklist()
  let graphMissing = null
  const mergedFullRead = mergedGraphFullRead(agent, state)
  let sessionReadDocs = false
  let sessionReadCode = false
  for (const p of mergedFullRead) {
    if (DOC_FILE_RE.test(p)) sessionReadDocs = true
    if (CODE_FILE_RE.test(p)) sessionReadCode = true
  }
  const effectiveHasReadDocs = Boolean(state.hasReadDocs || sessionReadDocs)
  const effectiveHasReadCode = Boolean(state.hasReadCode || sessionReadCode)

  if (!(state.guardSuggestedPaths instanceof Set)) state.guardSuggestedPaths = new Set()
  if (!(state.graphRemindedCounts instanceof Map)) state.graphRemindedCounts = new Map()
  const pinnedPack = Array.isArray(agent?._graphReadingPack) ? agent._graphReadingPack : []
  for (const item of pinnedPack) {
    if ((item?.role === "caller" || item?.role === "sibling") && item?.path) {
      const k = normalizeRelPath(item.path, agent?.cwd)
      if (k) state.guardSuggestedPaths.add(k)
    }
  }
  // A3 + B1：与被动注入用**同一套**取种规则（点名目标 > 文档档一格 > 最近触碰 LIFO）。
  // 旧写法只拼 `touchedCodeFiles`，文档档分池之后它们会从这个通道彻底消失 —— 那等于
  // 「规划步看不到设计档」，比修之前更差。
  const seedTargets = orderSeedTargets(state)
  const hasGraphSeed = seedTargets.length > 0 || pinnedPack.length > 0
  if (agent?.cwd && trigger !== "compaction") {
    try {
      let rawMissing = null
      if (turn === 0 && trigger === "start") {
        const rawInput = anchorGoal || goal
        if (rawInput) {
          const { getTurnZeroGraphPack } = await import("../doc-graph.mjs")
          rawMissing = await getTurnZeroGraphPack(agent.cwd, rawInput, mergedFullRead)
        }
      } else if (turn > 0 && hasGraphSeed) {
        const { getMissingReadingPack } = await import("../doc-graph.mjs")
        rawMissing = await getMissingReadingPack(agent.cwd, {
          targetFiles: await filterSeedsByLayer(seedTargets, agent.cwd),
          fullReadFiles: mergedFullRead,
          pinnedPack,
        })
      }
      if (rawMissing && turn > 0 && graphRawSignature(rawMissing) === state.graphLastPassiveSignature) rawMissing = null
      graphMissing = filterGraphMissing(agent, state, rawMissing, {
        // B4：与被动注入同一判据（按改动面），评审轮额外压掉兄弟段。
        suppressSiblings: shouldSuppressSiblings(state) || trigger === "advisor",
      })
    } catch { /* 图谱护栏尽力而为，不阻断规划步 */ }
  }
  const lastDrift = Number.isFinite(state.lastDriftWarnTurn) ? state.lastDriftWarnTurn : -1
  const driftWarnDue = turn >= PLAN_DRIFT_WARN_TURN && (lastDrift < 0 || turn - lastDrift >= PLAN_DRIFT_WARN_STRIDE)
  if (driftWarnDue) state.lastDriftWarnTurn = turn
  const promptMsg = buildPlanningPromptMessage({
    trigger, searched: state.searched, turnsSinceSearch: state.turnsSinceSearch ?? 0, preferredSearch, canAskUser, canSyncTask, pendingTimerCount,
    goal, turn, tasks: agent?.tasks ?? [], turnsSinceTaskUpdate: agent?._turnsSinceTaskUpdate ?? 0,
    advisorReviewTypes, asyncDeliveredRoles, autoTurn: Boolean(cfg?.autoTurn), timerTurn: Boolean(cfg?.timerTurn),
    bashCodeReadCount: state.bashCodeReadCount ?? 0,
    keyholeReadCount: state.keyholeReadCount ?? 0,
    hasReadDocs: effectiveHasReadDocs,
    hasReadCode: effectiveHasReadCode,
    hasMutatedFiles: Boolean(state.hasMutatedFiles),
    mutatedCodeFiles: Boolean(state.mutatedCodeFiles),
    usedSsh: Boolean(state.usedSsh),
    graphMissing, checklist: guide, shortCadence, driftWarnDue,
  })
  const toolsDeclared = Array.isArray(toolSchemas) && toolSchemas.length > 0
  const baseMessages = assembleRequestMessages(agent, { systemPrompt, toolsDeclared })
  const planningMessage = { role: "user", content: promptMsg, transient: true }
  const messages = [...baseMessages, planningMessage]
  // 落线（append-only · #325）：规划 prompt 是本次请求的末条 —— 不落线的话下一轮它不在原位，就是分叉点。
  commitTailMessages(agent, [planningMessage])
  const label = trigger === "advisor"
    ? describeAdvisorScope(advisorReviewTypes).label
    : (trigger === "start" && cfg?.timerTurn)
      ? "定时唤醒规划"
      : (trigger === "milestone" && asyncDeliveredRoles.length > 0)
        ? "异步结果消化复盘"
        : (trigger === "interval" && shortCadence) ? "下一步规划" : (TRIGGER_LABELS[trigger] ?? trigger)
  const meta = { phase: "planning", trigger }
  const emitPlanChunk = (chunk) => {
    if (chunk) callbacks?.onReasoning?.(chunk, meta)
  }

  // 实时呈现：思考流按到达顺序直接流向规划块（子代理经 relay 前缀进自己的块）；正文经 task_sync 流式过滤器。
  callbacks?.onReasoning?.(`**[${label}]**\n`, meta)
  let streamedReasoning = false
  let streamedContent = false
  const tokenFilter = createTaskSyncStreamFilter((chunk) => {
    if (!chunk) return
    if (streamedReasoning && !streamedContent) emitPlanChunk("\n\n")
    streamedContent = true
    emitPlanChunk(chunk)
  })

  // 本次调用的请求面：规划 provider 与失败回退共用同一份（同 messages ∥ 同 tools ∥ 同 logCtx），
  // 只有 provider 一个变量不同——回退不是另一次规划，是同一次规划的第二次尝试。
  // 不带 `settings` ∥ `measuredPrompt`（评审 #14-#3 裁定）：发送面净判（窗口超限先压缩再出网）是主执行轮
  // `chat-call.mjs` 的面；规划步是旁路小调用，历来不复用它（本批之前就没有）。回退沿用同一请求面，
  // 与主执行轮不同参是既有语义、不是漏传——写明在此，防下一个读者当缺陷补。
  const callOpts = {
    modelParams: planningModelParams,
    messages,
    tools: toolSchemas,
    onToken: (tok) => { if (tok) tokenFilter.push(tok) },
    onReasoning: (r) => {
      if (!r) return
      streamedReasoning = true
      emitPlanChunk(r)
    },
    onWait: callbacks?.onWait,
    signal,
    logCtx: {
      stage: "planning",
      trigger,
      turn: turn + 1,
      depth,
      kind: "planning",
      session: agent._sessionStart ?? null,
      cwd: agent.cwd,
      traces: agent.config?.traces?.enabled !== false,
    },
  }
  // 失败处置（台账 #211）：告知用户 ∥ 记同一触发键连败 ∥ 保留既有两条退避。
  // 告知走规划块、不进 B 段：它是运行期事实（「这次规划模型没调通、已回退」），不是给模型的指令。
  // 文案只带 provider 给的原文——上游 verb 自报形态（`Rate limit not resolved` ∥ 具体 HTTP 码），
  // agent 层不另判状态码、不造第二套词表。
  const failPlanningStep = (err, fallbackErr) => {
    // 双失败时**两条原文都告知**（评审 #14-#2）：规划模型自己的原错才是用户要找的真凶（那条 429 verb），
    // 只报回退错会把它丢掉。各自按上限截断，回退错单列一行。
    const clip = (e) => String(e?.message ?? e ?? "unknown").slice(0, PLAN_FAIL_NOTIFY_MAX_CHARS)
    const head = fallbackErr
      ? `⚠️ [${label}] 规划模型未调通，且回退到会话模型也失败`
      : `⚠️ [${label}] 规划模型未调通`
    emitPlanChunk(`\n${head}：${clip(err)}\n${fallbackErr ? `回退失败：${clip(fallbackErr)}\n` : ""}`)
    state.turnsSincePlan = 0
    state.lastPlanFailTurn = turn
    recordPlanningFailure(state, trigger, turn)
    return null
  }
  let response
  try {
    response = await chatFn(provider, callOpts)
  } catch (err) {
    if (err?.name === "AbortError" || signal?.aborted) throw err
    // 回退（用户裁定 2026-12-10，台账 #211）：只有**用了独立规划模型**才回退——此时 429 ∥ 配额 ∥ 模型名
    // 写错都只打在那个渠道上，而主会话毫发无损，用户看到的只是「规划一直没成功」。判据取 provider 身份而
    // 不取 HTTP 状态码：同族失败形态还有 500 ∥ 认证失败 ∥ 网络断，且上游抛的是普通 Error（`status` 未挂），
    // 在 agent 层判状态码等于造第二套词表。回退一次、不递归。
    if (provider !== agent?.provider && agent?.provider) {
      try {
        response = await chatFn(agent.provider, callOpts)
      } catch (fallbackErr) {
        if (fallbackErr?.name === "AbortError" || signal?.aborted) throw fallbackErr
        return failPlanningStep(err, fallbackErr)
      }
    } else {
      return failPlanningStep(err)
    }
  }
  tokenFilter.flush()

  recordPlanningUsage(agent, response, callbacks)

  // 正文才形成 B 段；toolCalls 一律忽略（绝不执行），思考流不回注。
  const rawContent = typeof response?.content === "string" ? response.content : ""
  const taskSync = await extractAndApplyPlanningTaskSync(agent, rawContent, { taskTool, depth, signal })
  const planText = taskSync.cleanedText
  if (!planText && taskSync.synced && !streamedContent && !streamedReasoning) {
    emitPlanChunk(`[task 已同步] ${taskSync.receipt}`)
  }

  state.runsUsed += 1
  state.turnsSincePlan = 0
  state.lastPlanFailTurn = -1
  // 本次触发键的连败计数清零（台账 #211）：成功 ⇒ 该键退出静默候选，下次真失败才重新计数。
  clearPlanningFailStreak(state, trigger)
  // 仅清除本次实际消费掉的触发位，避免并发到达的其他高优证据（如 advisor + engDesigner）被误吞。
  if (trigger === "advisor") state.advisorReviewTypes = []
  else if (trigger === "engDesigner") state.engDesignerHit = false
  else if (trigger === "compaction") state.justCompacted = false
  else if (trigger === "milestone") { state.milestoneHit = false; state.asyncDeliveredRoles = [] }
  else if (trigger === "queuedInput") state.queuedInputHit = false
  else if (trigger === "probe") state.probeStreak = 0
  else if (trigger === "error") state.errorStreak = 0
  state.bashCodeReadCount = 0
  state.keyholeReadCount = 0

  const injectText = capPlanTextForInject(planText)
  const taskSyncPassthrough = taskSync.synced
    ? `\n[task 已在规划步静默同步：${taskSync.receipt}；主循环无需重复执行相同 task 更新]`
    : ""
  if (injectText) {
    let graphPassthrough = ""
    if (graphMissing) {
      const fmtMissing = (arr) => arr
        .filter((x) => x?.path && !injectText.includes(x.path))
        .map((x) => `${x.path}${x.lines ? ` (${x.lines}行)` : ""}`)
      const docsPart = fmtMissing(graphMissing.missingDocs ?? []).slice(0, 2)
      const targetsPart = fmtMissing(graphMissing.missingTargets ?? []).slice(0, 2)
      const callersPart = fmtMissing(graphMissing.missingCallers ?? []).slice(0, 2)
      const segs = []
      if (docsPart.length) segs.push(`需求/设计：${docsPart.join("、")}`)
      if (targetsPart.length) segs.push(`目标源码：${targetsPart.join("、")}`)
      if (callersPart.length) segs.push(`直接上游：${callersPart.join("、")}`)
      if (segs.length) graphPassthrough = `\n[图谱未读必读清单（请先并发整档 read）：${segs.join("；")}]`
    }
    pushInject(agent, {
      role: "user",
      content: `[System reminder: Planning next moves (${trigger}) completed — carry out the concrete next moves below by firing the first one's tool call in this turn: state your intent in one short line, then act on it in the same turn; do not stop after merely announcing the move, unless you are genuinely waiting on the user's decision. Do not mention any checkpoint/planning step or repeat the preamble to the user:\n${injectText}${graphPassthrough}${taskSyncPassthrough}]`,
    })
  } else if (taskSync.synced) {
    pushInject(agent, {
      role: "user",
      content: `[System reminder: Planning next moves (${trigger}) synced the task list (${taskSync.receipt}) — continue executing directly without repeating the same task update or mentioning any planning step.]`,
    })
  }
  return injectText || (taskSync.synced ? taskSync.receipt : null)
}
