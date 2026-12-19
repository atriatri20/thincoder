/**
 * agent/planning-step.mjs — Harness 驱动的独立「Planning next moves」规划步（AGENT-LOOP.md §7.3）。
 *
 * 目标：补齐轻量推理模型在长链路/复杂任务中容易隧道视野、盲从评审或过度工程的短板——由 Harness 在高价值节点
 * （开局 / 评审结论核实 / 设计席交付复查 / 异步消化与阶段复盘 / 压缩重定锚 / 连续报错 / 连续排障探测 / 长循环防跑偏 / 用户插话重定锚）
 * 主动插入 1 轮受控规划调用：
 *  - 请求参数与常规 `callModelTurn` 保持 100% 一致（同 `provider`、同 `tools`、不发 `tool_choice: "none"`，避免服务端切换模板分裂 KV 前缀缓存），
 *    经 `prompts/planning-next-moves.md` 禁调任何工具并在代码层忽略一切返回的 `toolCalls`（零工具调用副作用）；主会话普通模式下仅解析并剥离规划正文末尾的 `<task_sync>{...}</task_sync>` 标签静默同步内存任务清单；
 *  - 默认复用当前会话 provider 与 `assembleRequestMessages` 完整前缀（KV Prefix Cache 高命中）；
 *  - 支持通过 `agent.planningNextMoves.model` / `reasoningEffort` 单独配置更强规划模型或更高思考力度；
 *  - 输出实时流向三端独立「Planning next moves」块（**主会话**；子代理的规划进它自己的子代理块 —— 端侧先按 relay 前缀分流，前缀命中时读 `meta` 那一支不执行，见 AGENT-LOOP.md §7.3），
 *    并通过 B 段 `pushInject` 注入紧随其后的执行轮（不污染永久历史，失败时优雅降级不阻断主循环）。思考流只呈现、不回注：只有正文形成 B 段。
 */
import { isAbsolute, join } from "node:path"

import { DEFAULTS, resolveWorkMode } from "../config.mjs"
import { FILE_MUTATORS } from "./helpers.mjs"
import { isWebSearchTool } from "./setup-reminders.mjs"
import { isBashCodeFragmentCommand } from "../tools/bash.mjs"
import {
  CODE_FILE_RE,
  DOC_FILE_RE,
  GRAPH_PASSIVE_SEARCH_TOOLS,
  MAX_GRAPH_DOC_SEEDS,
  MAX_GRAPH_SEED_FILES,
  addToPool,
  normalizeRelPath,
  noteReadFootprint,
  resultSeedPaths,
} from "./planning-graph-guardrail.mjs"
// 失败退避的常量与记账（台账 #211）：住零依赖叶档而不是本档——本档末尾已 re-export runner，
// runner 反向 import 本档会成环，故两侧各自 import 那第三档。
import { isPlanTriggerMuted } from "./planning-fail.mjs"
export { PLAN_FAIL_ABANDON_AT, PLAN_FAIL_MUTE_TURNS, recordPlanningFailure, clearPlanningFailStreak } from "./planning-fail.mjs"

// 公开面原样再导出：既有 importer（`turn-loop.mjs` / `post-turn.mjs` / `run-stages.mjs` / `run-start.mjs`）不变。
export {
  PLAN_INJECT_MAX_CHARS,
  PLAN_REASONING_FALLBACK_MAX_CHARS,
  PLAN_DRIFT_WARN_TURN,
  buildPlanningPromptMessage,
  capPlanTextForInject,
  loadPlanningChecklist,
  summarizeGoalForAnchor,
  extractLastRealUserGoal,
} from "./planning-prompt.mjs"
export { injectPassiveGraphReadingPack } from "./planning-graph-guardrail.mjs"

/**
 * 规划步默认值。源单点 = `config-defaults.mjs` 的 `DEFAULTS.agent.planningNextMoves`（经 `config.mjs` re-export）；
 * 此处只做冻结副本，不得再写字面量 —— 两处硬写会分叉。副本防误改共享默认对象。
 */
export const PLANNING_DEFAULTS = Object.freeze({ ...DEFAULTS.agent.planningNextMoves })

/** 诊断/探针类工具集合（`ssh` 仅 `send`/`read`/缺省算探针，`connect`/`put`/`get`/`disconnect` 不计入）。 */
export const DIAG_PROBE_TOOLS = new Set(["ssh", "bash", "read_history", "process"])
const SSH_NON_PROBE_ACTIONS = new Set(["connect", "put", "get", "disconnect", "close", "list"])

function parseToolArgs(rawArgs) {
  if (!rawArgs) return null
  if (typeof rawArgs === "string") {
    try { return JSON.parse(rawArgs) } catch { return null }
  }
  return typeof rawArgs === "object" ? rawArgs : null
}

/** 判定单条工具执行结果是否属于「用 bash 切片抓源码碎片」。 */
export function isBashCodeFragmentCall(result) {
  if ((result?.toolCall?.name ?? "") !== "bash") return false
  const parsed = parseToolArgs(result?.toolCall?.arguments)
  return isBashCodeFragmentCommand(parsed?.command ?? "")
}

const ROUTINE_VERIFY_CMD_RE = /^(?:(?:cd\s+(?:"[^"]+"|'[^']+'|\S+)\s*(?:&&|;)\s*)|(?:[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|'[^']*'|\S+)\s+))*(?:node\s+--test\b|(?:npm|pnpm|yarn|bun)\s+(?:test|run\s+(?:test|build|lint|check|typecheck|verify)\b)|(?:npx|pnpm\s+exec)\s+(?:vitest|jest|mocha|tsc|eslint)\b|(?:vitest|jest|mocha|pytest|tsc|eslint)\b|go\s+test\b|cargo\s+(?:test|check|build|clippy)\b|dotnet\s+(?:test|build)\b|(?:mvn|gradle|gradlew)\s+(?:test|check|build)\b|git\s+(?:status|diff|log|show|rev-parse|branch)\b)/i

/** 判定 bash 命令是否属于常规本地测试/构建/只读校验（非外部环境排障探针）。 */
export function isRoutineVerificationCommand(command) {
  const s = String(command ?? "").trim()
  if (!s) return false
  return ROUTINE_VERIFY_CMD_RE.test(s)
}

/** 判定单条工具执行结果是否属于「诊断探针类调用」（`ssh` 连接/文件传输/断开、用 `bash` 切片读源码、常规本地测试/构建/git 状态均不计入）。 */
export function isDiagnosticProbeCall(result) {
  const name = result?.toolCall?.name ?? ""
  if (!DIAG_PROBE_TOOLS.has(name)) return false
  if (name === "bash") {
    if (isBashCodeFragmentCall(result)) return false
    const parsed = parseToolArgs(result?.toolCall?.arguments)
    if (isRoutineVerificationCommand(parsed?.command)) return false
    return true
  }
  if (name !== "ssh") return true
  const parsed = parseToolArgs(result?.toolCall?.arguments)
  if (!parsed) return true
  const action = typeof parsed.action === "string" ? parsed.action.trim().toLowerCase() : ""
  return !SSH_NON_PROBE_ACTIONS.has(action)
}

/** 判定单条工具结果是否为失败/报错。 */
export function isToolResultError(result) {
  if (!result) return false
  if (result.ok === false) return true
  const text = typeof result.result === "string"
    ? result.result
    : (typeof result.output === "string" ? result.output : "")
  if (text && /^Error:/i.test(text.trim())) return true
  return false
}

/** 判定单条工具执行结果是否属于同步 `advisor`（文档/设计或代码）评审结论返回；返回评审类型（`"design"|"code"|"unknown"`）或 `null`。 */
export function extractAdvisorReviewType(result) {
  if (!result || isToolResultError(result)) return null
  if ((result?.toolCall?.name ?? "") !== "advisor") return null
  const text = typeof result.result === "string"
    ? result.result
    : (typeof result.output === "string" ? result.output : "")
  if (text) {
    if (/^\s*Advisor:\s*(?:launch refused|async is required|async reviews are only available|review failure)/i.test(text)) return null
    if (/review started in the background|launched in background/i.test(text)) return null
  }
  const parsed = parseToolArgs(result?.toolCall?.arguments)
  if (parsed?.async === true) return null
  const t = typeof parsed?.type === "string" ? parsed.type.trim().toLowerCase() : ""
  return t === "design" || t === "code" ? t : "unknown"
}

/** 判定单条工具执行结果是否属于同步 `advisor` 评审结论返回（文档/设计或代码评审单列触发）。 */
export function isAdvisorReviewCall(result) {
  return extractAdvisorReviewType(result) !== null
}

/** 判定单条工具执行结果是否属于同步阻塞的 `eng-designer` 交付返回（异步 ack 与报错不计）。 */
export function isEngDesignerToolCall(result) {
  if (!result || isToolResultError(result)) return false
  if ((result?.toolCall?.name ?? "") !== "subagent") return false
  const parsed = parseToolArgs(result?.toolCall?.arguments)
  const action = typeof parsed?.action === "string" && parsed.action.trim() ? parsed.action.trim().toLowerCase() : "spawn"
  const role = typeof parsed?.role === "string" ? parsed.role.trim().toLowerCase() : ""
  return action === "spawn" && role === "eng-designer" && parsed?.async === false
}

/** 判定单条工具执行结果是否属于非评审/非设计席类阶段拐点（`step` / 其余同步阻塞 `subagent`；异步启动 ack 不算）。 */
export function isMilestoneToolCall(result) {
  if (!result || isToolResultError(result)) return false
  const name = result?.toolCall?.name ?? ""
  if (name === "step") return true
  if (name !== "subagent") return false
  if (isEngDesignerToolCall(result)) return false
  const parsed = parseToolArgs(result?.toolCall?.arguments)
  const action = typeof parsed?.action === "string" && parsed.action.trim() ? parsed.action.trim().toLowerCase() : "spawn"
  return (action === "spawn" || action === "escalate") && parsed?.async === false
}

/**
 * 分类一条真正投递进模型上下文的异步结果条目（调用点 = `deliverSettledAsync` / `collectSettledAsync`）：
 * - 已取消条目返回 `null`（未交付）；
 * - 有效 `advisor` 评审（非报错、非 `Advisor: review failure`）→ `{ kind: "advisor", role: "advisor", reviewType }`；
 * - 有效 `eng-designer` 交付（非报错）→ `{ kind: "engDesigner", role: "eng-designer" }`；
 * - 其余异步结果（`explore`/`eng-coder`/`escalate`/`consult`/`bg`/`browser` 或失败的评审/设计席）→ `{ kind: "async", role, ok }`。
 */
export function classifyDeliveredAsync(entry) {
  if (!entry || entry.cancelled === true) return null
  const role = typeof entry.role === "string" && entry.role.trim() ? entry.role.trim() : "subagent"
  const hasErr = entry.error != null
  if (role === "advisor") {
    const isReviewFailure = typeof entry.report === "string" && /^\s*Advisor:\s*review failure/i.test(entry.report)
    if (!hasErr && !isReviewFailure) {
      const t = entry.reviewType === "design" || entry.reviewType === "code" ? entry.reviewType : "unknown"
      return { kind: "advisor", role: "advisor", reviewType: t }
    }
    return { kind: "async", role: "advisor", ok: false }
  }
  if (role === "eng-designer") {
    if (!hasErr) return { kind: "engDesigner", role: "eng-designer" }
    return { kind: "async", role: "eng-designer", ok: false }
  }
  return { kind: "async", role, ok: !hasErr }
}

/**
 * 解析当前回合生效的规划步配置；不适用（未显式配置、已禁用、plan 模式、子代理上行问询轮 `upstreamTurn`）返回 `null`。
 * `tiny` / `normal` / `engineering` 三档主会话与**全部子代理**（`depth > 0`）均默认启用规划步
 *（2026-12-03 批，台账 #142：子代理的 `autoTurn` / `upstreamTurn` 均为 false，任务书作为首个
 * `user` 消息使 `shouldPlanOnStart` 成立，故 `onStart` 触发键在子代理上真实命中）。
 * 形参 `depth` 已删除（唯一调用方 `turn-loop.mjs` 同步去除实参）：生效面不再按深度区分。
 * 注意：真实会话经 `loadConfig()` 合并 `DEFAULTS.agent.planningNextMoves`（默认 `enabled: true`）；
 * 手工拼装极简 `config: { agent: { maxTurns } }` 的测试夹具未带该键 ⇒ 返回 `null`，不打乱脚本化桩序列。
 * 常规异步消化轮（`autoTurn: true, upstreamTurn: false`）与定时唤醒轮（`timerTurn: true`）均完整放行（不再锁死在 `advisorOnly`），
 * 首轮按投递来源单列触发，后续工具轮正常享有压缩/里程碑/连错/连探针/周期防跑偏规划。
 */
export function resolvePlanningConfig(agent, {
  autoTurn = false, upstreamTurn = false, timerTurn = false,
} = {}) {
  if (upstreamTurn) return null
  if (agent?.planMode === true) return null
  // 躺平档不跑规划步（台账 #263）：「其他都交给模型自己决定」——规划步是 Harness 的主动插入，
  // 与该档的语义正面相悖；判据经 resolveWorkMode（归一旧别名后取值），配置开关在其后照旧生效。
   // 躺平档与裸奔档（台账 #263 ∥ #264）：规划步不跑——「其他都交给模型自己决定」。
   if (resolveWorkMode(agent?.config?.agent) === "tangping" || resolveWorkMode(agent?.config?.agent) === "naked") return null
  const raw = agent?.config?.agent?.planningNextMoves
  if (!raw || raw === false) return null
  const obj = typeof raw === "object" && !Array.isArray(raw) ? raw : {}
  const merged = { ...PLANNING_DEFAULTS, ...obj }
  if (merged.enabled !== true) return null
  return { ...merged, autoTurn: Boolean(autoTurn), timerTurn: Boolean(timerTurn) }
}

/** 开局规划判据：不再按任务复杂度筛选，任意非空用户输入在首轮前一律先做开局规划。 */
export function shouldPlanOnStart(input) {
  const text = typeof input === "string" ? input.trim() : ""
  return text.length > 0
}

/** 判定单条工具执行结果是否属于「设置定时唤醒」（`timer` 非 `list`/`cancel` 且成功）。 */
export function isTimerSetCall(result) {
  if (!result || isToolResultError(result)) return false
  if ((result?.toolCall?.name ?? "") !== "timer") return false
  const parsed = parseToolArgs(result?.toolCall?.arguments)
  if (parsed && (parsed.list === true || parsed.cancel !== undefined)) return false
  return true
}

/** 创建单次回合（run）内的规划步追踪状态；从投递清单 `deliveredAsync` 初始化评审/设计席/异步消化触发位。 */
export function createPlanningState({ deliveredAsync = [], advisorReviewTypes = [] } = {}) {
  const advisorTypes = []
  let engDesignerHit = false
  const asyncDeliveredRoles = []
  const addAdvisor = (t) => {
    const norm = t === "design" || t === "code" ? t : "unknown"
    if (!advisorTypes.includes(norm)) advisorTypes.push(norm)
  }
  for (const t of Array.isArray(advisorReviewTypes) ? advisorReviewTypes : []) addAdvisor(t)
  for (const item of Array.isArray(deliveredAsync) ? deliveredAsync : []) {
    if (!item) continue
    if (item.kind === "advisor") addAdvisor(item.reviewType)
    else if (item.kind === "engDesigner") engDesignerHit = true
    else if (item.kind === "async") {
      const role = typeof item.role === "string" && item.role.trim() ? item.role.trim() : "subagent"
      if (!asyncDeliveredRoles.includes(role)) asyncDeliveredRoles.push(role)
    }
  }
  return {
    runsUsed: 0,
    turnsSincePlan: 0,
    probeStreak: 0,
    errorStreak: 0,
    searched: false,
    // searchHint 衰减重武装计数（批 #227 第二轮）：联网搜索命中归 0，此后每工具轮 +1；
    // `planning-prompt.mjs` 按 `PLAN_SEARCH_HINT_REARM_TURNS` 比对决定提示行是否再现。
    turnsSinceSearch: 0,
    justCompacted: false,
    milestoneHit: false,
    engDesignerHit,
    advisorReviewTypes: advisorTypes,
    asyncDeliveredRoles,
    bashCodeReadCount: 0,
    keyholeReadCount: 0,
    fullReadFiles: new Set(),
    touchedCodeFiles: new Set(),
    primaryTargetFiles: new Set(),
    guardSuggestedPaths: new Set(),
    graphRemindedCounts: new Map(),
    graphPassivePending: false,
    graphLastPassiveSignature: "",
    hasReadDocs: false,
    hasReadCode: false,
    hasMutatedFiles: false,
    mutatedCodeFiles: false,
    usedSsh: false,
    justSetTimer: false,
    // 用户在回合进行中被步边界 pickup 到一条排队消息 ⇒ 下一轮规划步按「插话」触发一次（只清本次消费）。
    queuedInputHit: false,
    // 上一次规划步失败的轮号（-1 = 未失败）；轮头据此跳过后紧随其后的那一轮，避免连打注定失败的调用。
    lastPlanFailTurn: -1,
    // 同一触发键的连续失败计数（Map<trigger, {n, turn}>）：连败达 `PLAN_FAIL_ABANDON_AT` 且该键
    // 自己的静默窗口（`turn - entry.turn <= PLAN_FAIL_MUTE_TURNS`）未过 ⇒ `pickPlanningTrigger` 跳过该键。
    // 窗口按**键**起算（读 `lastPlanFailTurn` 会让别的键的失败延长本键静默期），过期后计数不清、
    // 该键以连败上界状态重新参战（再失败即按新轮号重新静默一个窗口），成功后整键删除。
    // 详见 `planning-fail.mjs`；它不碰任何触发位。
    planFailStreaks: new Map(),
    // 上一次附带长偏航核对提醒的轮号（-1 = 未提醒），防止长任务里每次规划重复刷屏同一段提醒。
    lastDriftWarnTurn: -1,
  }
}

/** 撞帽续跑段（`resume: true`）沿用上一段规划步记忆，只合并本段新投递的异步结果并复位段内局部轮计数。 */
export function mergePlanningContinuationState(state, { deliveredAsync = [], advisorReviewTypes = [] } = {}) {
  if (!state) return createPlanningState({ deliveredAsync, advisorReviewTypes })
  const fresh = createPlanningState({ deliveredAsync, advisorReviewTypes })
  if (!Array.isArray(state.advisorReviewTypes)) state.advisorReviewTypes = []
  for (const t of fresh.advisorReviewTypes) {
    if (!state.advisorReviewTypes.includes(t)) state.advisorReviewTypes.push(t)
  }
  if (fresh.engDesignerHit) state.engDesignerHit = true
  if (!Array.isArray(state.asyncDeliveredRoles)) state.asyncDeliveredRoles = []
  for (const r of fresh.asyncDeliveredRoles) {
    if (!state.asyncDeliveredRoles.includes(r)) state.asyncDeliveredRoles.push(r)
  }
  state.turnsSincePlan = 0
  state.justSetTimer = false
  state.lastPlanFailTurn = -1
  return state
}

/** 每轮工具执行后更新规划步状态（累计轮数、纯探针连击、连续报错、评审结论、设计席交付、阶段拐点与定时唤醒让出）。 */
export function recordPlanningTurnOutcome(state, { results = [], toolByName = null, tools = [], cwd = null, sessionFullReadFiles = null } = {}) {
  if (!state) return
  const list = Array.isArray(results) ? results : []
  if (list.length === 0) {
    state.turnsSincePlan += 1
    // 无工具结果的轮次没有搜索发生 —— 衰减计数照常前进（它数的是「距上次搜索过了几轮」）。
    state.turnsSinceSearch = (state.turnsSinceSearch ?? 0) + 1
    state.justSetTimer = false
    return
  }

  let allProbe = true
  let hitSearch = false
  let hadError = false
  let hitEngDesigner = false
  let hitMilestone = false
  let setTimer = false
  let usedBashCodeRead = false
  let usedKeyholeRead = false
  let usedFullCodeRead = false
  let usedProperLookup = false
  if (!(state.fullReadFiles instanceof Set)) state.fullReadFiles = new Set()
  if (!(state.touchedCodeFiles instanceof Set)) state.touchedCodeFiles = new Set()
  if (!(state.primaryTargetFiles instanceof Set)) state.primaryTargetFiles = new Set()
  if (!(state.guardSuggestedPaths instanceof Set)) state.guardSuggestedPaths = new Set()
  if (!(state.graphRemindedCounts instanceof Map)) state.graphRemindedCounts = new Map()
  for (const r of list) {
    const name = r?.toolCall?.name ?? ""
    const errored = isToolResultError(r)
    if (errored) hadError = true
    if (name === "ssh") state.usedSsh = true
    if (isBashCodeFragmentCall(r)) usedBashCodeRead = true
    if (GRAPH_PASSIVE_SEARCH_TOOLS.has(name) || name === "repo_graph") {
      usedProperLookup = true
      const parsed = parseToolArgs(r?.toolCall?.arguments)
      const addSeed = (rawPath, { primary = false } = {}) => {
        const norm = normalizeRelPath(rawPath, cwd)
        if (!norm || state.guardSuggestedPaths.has(norm)) return
        // A3：搜索命中的文档档与代码档**分池**（判据与 `noteReadFootprint` 同一条）——
        // 否则 `grep`/`glob` 命中的 `.md` 会白占一个代码种子位，而层闸要到消费侧才判得出来。
        if (!(state.touchedDocFiles instanceof Set)) state.touchedDocFiles = new Set()
        const isDocSeed = DOC_FILE_RE.test(String(rawPath))
        const pool = isDocSeed ? state.touchedDocFiles : state.touchedCodeFiles
        const cap = isDocSeed ? MAX_GRAPH_DOC_SEEDS : MAX_GRAPH_SEED_FILES
        if (primary) state.primaryTargetFiles.add(norm)
        // 池满时挤掉最旧的，不拒收 —— 拒收会让文档池读满几份后永久锁死（与 `noteReadFootprint` 同一条）。
        if (addToPool(pool, norm, cap) && GRAPH_PASSIVE_SEARCH_TOOLS.has(name)) state.graphPassivePending = true
      }
      const rawGp = String(parsed?.path ?? (name === "repo_graph" ? parsed?.query : "") ?? "").trim()
      if (rawGp && CODE_FILE_RE.test(rawGp)) {
        const joinedGp = (name === "repo_graph" && parsed?.target && !isAbsolute(rawGp))
          ? join(String(parsed.target), rawGp)
          : rawGp
        addSeed(joinedGp, { primary: name === "repo_graph" })
      }
      if (!errored && GRAPH_PASSIVE_SEARCH_TOOLS.has(name)) {
        const resText = typeof r?.result === "string" ? r.result : ""
        for (const rawPath of resultSeedPaths(name, parsed, resText, cwd)) addSeed(rawPath)
      }
    }
    if (name === "read" && !errored) {
      usedProperLookup = true
      const parsed = parseToolArgs(r?.toolCall?.arguments)
      const rawPath = String(parsed?.path ?? parsed?.filePath ?? "").trim()
      if (rawPath) {
        // 规则本体（已读判定 + 种子采集 + 被动待发位）住 `planning-graph-guardrail.mjs` 的 noteReadFootprint。
        const foot = noteReadFootprint(state, rawPath, parsed, { cwd, sessionFullReadFiles })
        if (foot.usedFullCodeRead) usedFullCodeRead = true
        if (foot.usedKeyholeRead) usedKeyholeRead = true
      }
    }
    if (FILE_MUTATORS.has(name) && !errored) {
      state.hasMutatedFiles = true
      const parsed = parseToolArgs(r?.toolCall?.arguments)
      const directPath = String(parsed?.path ?? parsed?.filePath ?? parsed?.file ?? "").trim()
      const targetText = String(directPath || parsed?.patch || "")
      if (CODE_FILE_RE.test(targetText)) {
        state.mutatedCodeFiles = true
        // B4 的判据需要**改动面**：布尔只能回答「改没改」，回答不了「改了几个」。
        // 这里顺手记路径集合（布尔字段保留，别处按真值读它的地方不受影响）。
        if (!(state.mutatedCodeFilePaths instanceof Set)) state.mutatedCodeFilePaths = new Set()
        if (directPath && CODE_FILE_RE.test(directPath)) {
          const normMut = normalizeRelPath(directPath, cwd)
          if (normMut) {
            state.mutatedCodeFilePaths.add(normMut)
            state.primaryTargetFiles.add(normMut)
            state.touchedCodeFiles.add(normMut)
          }
        }
      }
    }
    const advisorType = extractAdvisorReviewType(r)
    if (advisorType) {
      if (!Array.isArray(state.advisorReviewTypes)) state.advisorReviewTypes = []
      if (!state.advisorReviewTypes.includes(advisorType)) state.advisorReviewTypes.push(advisorType)
    } else if (isEngDesignerToolCall(r)) {
      hitEngDesigner = true
    } else if (isMilestoneToolCall(r)) {
      hitMilestone = true
    }
    if (isTimerSetCall(r)) setTimer = true
    const tool = toolByName?.get?.(name) ?? (Array.isArray(tools) ? tools.find((t) => t?.name === name) : null) ?? { name }
    if (isWebSearchTool(tool)) {
      state.searched = true
      hitSearch = true
      allProbe = false
    } else if (FILE_MUTATORS.has(name) || !isDiagnosticProbeCall(r)) {
      allProbe = false
    }
  }

  state.justSetTimer = setTimer
  // 重武装计数：本轮命中搜索即归零；其余轮（含搜索后首轮）每轮 +1。
  // 必须按「本轮是否命中」判，不能按 `searched && turnsSinceSearch === 0` 反推——
  // 搜索后下一轮里这两个条件也成立，会把该 +1 的那轮误归零（单测抓到的真缺陷）。
  state.turnsSinceSearch = hitSearch ? 0 : (state.turnsSinceSearch ?? 0) + 1
  state.turnsSincePlan = setTimer ? 0 : state.turnsSincePlan + 1
  state.probeStreak = allProbe ? state.probeStreak + 1 : 0
  state.errorStreak = hadError ? state.errorStreak + 1 : 0
  state.bashCodeReadCount = usedBashCodeRead
    ? (state.bashCodeReadCount ?? 0) + 1
    : (usedFullCodeRead || usedProperLookup ? 0 : (state.bashCodeReadCount ?? 0))
  state.keyholeReadCount = usedKeyholeRead
    ? (state.keyholeReadCount ?? 0) + 1
    : (usedFullCodeRead ? 0 : (state.keyholeReadCount ?? 0))
  if (hitEngDesigner) state.engDesignerHit = true
  if (hitMilestone) state.milestoneHit = true
}

/** 判定当前轮头是否应触发一次规划步；返回触发键（`queuedInput|advisor|engDesigner|start|compaction|milestone|error|probe|interval`）或 `null`。 */
export function pickPlanningTrigger(state, cfg, { turn = 0, input = "" } = {}) {
  if (!state || !cfg) return null
  // 每 run 不设次数上限：规划步只在事件（插话/评审/设计席/里程碑/压缩）与节拍（连错/连探针/周期）上受约束，
  // 不在 run 内被总量封顶。用户裁定（2026-12-04）：成本从不是拒绝规划的考量依据，出错成本更高。
  // 上一轮刚失败过的规划步不重打：跳过紧随其后的一轮（退避），但不清探针/报错连击——那是工具侧的信号。
  if (turn > 0 && turn - (state.lastPlanFailTurn ?? -1) <= 1) return null
  // 静默判据（台账 #211）：同一触发键连败到 `PLAN_FAIL_ABANDON_AT` 且该键自己的窗口未过 ⇒ 本轮不打它。
  // 窗口按键起算（`isPlanTriggerMuted` 读该键上次失败轮）⇒ 规划模型恢复后自动重新参与判定。
  // 读侧门不碰任何触发位：`queuedInputHit` 一类原样留在 state 里，故需求 §2.5「不清除尚未消费的
  // 触发证据」逐字成立——静默的是注定失败的重复调用，不是未处理的证据（那条早已由主循环 pushReal 消费）。
  //
  // **静默后本分支让位、不接管本轮**（评审 #14-#5）：下面逐个键试，被静默的高优键跳过、后面的键继续试；
  // 若后面那些键都没证据且节拍到了，本轮落到 `interval`（或 `error` ∥ `probe`）。所以规划模型持续失败时
  // 用户可能看到「插话标签没了、改成长循环防跑偏复盘」——那**不是漏判**，而是高优证据缺席后按节律的合法回落。
  const muted = (key) => isPlanTriggerMuted(state, key, turn)
  const hasAdvisor = Array.isArray(state.advisorReviewTypes) && state.advisorReviewTypes.length > 0
  const hasAsyncDelivery = Array.isArray(state.asyncDeliveredRoles) && state.asyncDeliveredRoles.length > 0
  if (turn === 0) {
    if (state.queuedInputHit && cfg.onQueuedInput !== false && !muted("queuedInput")) return "queuedInput"
    if (hasAdvisor && cfg.onAdvisor !== false && !muted("advisor")) return "advisor"
    if (state.engDesignerHit && !muted("engDesigner")) return "engDesigner"
    if (hasAsyncDelivery && cfg.onMilestone !== false && !muted("milestone")) return "milestone"
    if (cfg.timerTurn && cfg.onStart) return "start"
    if (cfg.autoTurn) return null
    return cfg.onStart && shouldPlanOnStart(input) ? "start" : null
  }
  // 用户插话优先于一切机器信号：人当下说的话比评审结论、timer 等待态与冷却节拍都新，也不该被它们压住。
  if (state.queuedInputHit && cfg.onQueuedInput !== false && !muted("queuedInput")) return "queuedInput"
  // 刚设完非阻塞 timer 唤醒时让出本轮收口机会，不插入规划步打断等待态（防诱导模型 sleep 阻塞轮询）
  if (state.justSetTimer) return null
  if (hasAdvisor && cfg.onAdvisor !== false && !muted("advisor")) return "advisor"
  if (state.justCompacted && cfg.onCompaction && !muted("compaction")) return "compaction"
  if (state.engDesignerHit && !muted("engDesigner")) return "engDesigner"
  if ((state.milestoneHit || hasAsyncDelivery) && cfg.onMilestone && !muted("milestone")) return "milestone"
  if (state.turnsSincePlan < cfg.minCooldownTurns) return null
  if (cfg.errorThreshold > 0 && state.errorStreak >= cfg.errorThreshold && !muted("error")) return "error"
  if (cfg.probeThreshold > 0 && !state.searched && state.probeStreak >= cfg.probeThreshold && !muted("probe")) return "probe"
  if (cfg.intervalTurns > 0 && state.turnsSincePlan >= cfg.intervalTurns && !muted("interval")) return "interval"
  return null
}


/** 执行器与模型参数解析住在 planning-runner.mjs；原导入面保持不变。 */
export {
  runPlanningStep,
  resolvePlanningProvider,
  resolvePlanningModelParams,
} from "./planning-runner.mjs"
