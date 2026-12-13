/**
 * agent/post-turn.mjs — post-turn bookkeeping
 * Injected after each tool-execution turn: timers, pending reminders,
 * stall detection. (goal mode 的退出点钩子归 `agent/turn-loop.mjs`——本档不再注入目标。)
 */
import { tryCanonicalize, FILE_MUTATORS } from "./helpers.mjs"
import { takeExpiredTimers, injectTimerReminders, timerWakeEnabled } from "./timers.mjs"
import { isWebSearchTool, preferredWebSearchTool } from "./setup-reminders.mjs"
import { DIAG_PROBE_TOOLS, isDiagnosticProbeCall, isToolResultError } from "./planning-step.mjs"
import { advanceTaskUpdateTurns } from "./task-lifecycle.mjs"
// 账目要求行续挂（§8.2「要求行的在场范围」）：静态 import 安全，但依据不是「不成环」——本档**已经在**
// 一条既有静态环上：post-turn → digest-account → agent-tools/async-settle → agent/spawn-child →
// agent.mjs → agent/turn-loop → post-turn（每一跳都是静态 import，逐跳已核，评审 #213 实测）。
// 新增边不改变那条环的性质：ESM 容忍它，本档的运行期调用都在导出之后。下一个读者按这条判据判新增 import
// ——**别读成「这里不存在环」**，它存在；安全的是「新增一条同性质边」，不是「保持无环」。
import { carrierField } from "../agent-tools/async-settle.mjs"
import { digestAccountLine, settleDigestedNow } from "./digest-account.mjs"
import { pushInject } from "../context.mjs"

export const STALL_WINDOW_SIZE = 5
export const STALL_THRESHOLD = 3

// 排障联网检索轻提醒（AGENT-LOOP.md §7.2）：规划步关闭时的兜底轻提醒；每次用户回合（run）内至多触发 1 次，
// 仅在 depth=0 且活工具表确有联网搜索工具时生效；通过 B 段 `pushInject` 一次性投递，不进永久历史、不破系统前缀缓存。
export const DIAG_PROBE_NUDGE_AT = 3
export const DIAG_ERROR_NUDGE_AT = 2
// run 级累计线（2026-12-12 批 #227）：连续线会被一次交错的 read/grep 清零，模型可以穿插着盲探十几轮
// 而提醒永不触发 —— 而规则侧（`prompts/common.md` §碰到问题先搜，不等提醒）要求「同一诊断路径第 2 次
// 盲试之前必须先查外部来源」。本计数跨轮累计、不随非探针轮清零，只被搜索调用或 `sent` 静默。
// 6 = 高于连续线才不误伤正常交错作业（探针间穿插读改是常态），且一个 run 六次诊断探针零次搜网已是可观盲探。
export const DIAG_PROBE_TOTAL_NUDGE_AT = 6

/** 创建单次用户回合（run）内的排障联网提醒状态。 */
export function createWebSearchNudgeState() {
  return { probeStreak: 0, errorStreak: 0, probeTotal: 0, searched: false, sent: false }
}

/**
 * 评估本工具轮后是否需要注入一次排障联网检索轻提醒（纯状态更新 + 返回注入串 | `null`）。
 * 触发条件（任一满足即发，单次 run 至多发 1 条）：
 *  1. 连续 `DIAG_PROBE_NUDGE_AT`（3）个工具轮全由诊断/探针类工具（`ssh` send/read、`bash`/`read_history`/`process`）组成，未改文件也未搜网；
 *  2. 连续 `DIAG_ERROR_NUDGE_AT`（2）个工具轮出现工具失败或 `Error:` 返回且本轮尚未搜网；
 *  3. run 级累计 `DIAG_PROBE_TOTAL_NUDGE_AT`（6）次诊断探针且仍未搜网 —— `probeTotal` 不随非探针轮清零（只被搜索调用或 `sent` 静默）。
 * 任一联网搜索/抓页工具一旦调用即永久静默本 run；普通代码读改（`read`/`edit` 等）与 `ssh` 连接/传输动作将 `probeStreak` 复位，不误报；
 * 它们不清 `probeTotal` —— 累计线存在的意义就是抓住「探针之间穿插读改」这一形态。
 */
export function evaluateWebSearchNudge(state, { depth = 0, tools = [], toolByName = null, results = [] } = {}) {
  if (!state || state.sent || state.searched || depth !== 0) return null
  const list = Array.isArray(results) ? results : []
  if (list.length === 0) return null

  let allProbe = true
  let hadFailure = false
  for (const r of list) {
    const name = r?.toolCall?.name ?? ""
    const tool = toolByName?.get?.(name) ?? (Array.isArray(tools) ? tools.find((t) => t?.name === name) : null) ?? { name }
    if (isWebSearchTool(tool)) {
      state.searched = true
      state.probeStreak = 0
      state.errorStreak = 0
      return null
    }
    // 单次求值（评审 #227 轮次 1 🔵）：`isDiagnosticProbeCall` 内部要 JSON.parse 工具参数，
    // 对同一条结果调两次 = bash/ssh 结果被重复解析两遍。
    const probe = isDiagnosticProbeCall(r)
    if (probe) state.probeTotal += 1
    if (FILE_MUTATORS.has(name) || !probe) {
      allProbe = false
    }
    if (isToolResultError(r)) hadFailure = true
  }

  state.probeStreak = allProbe ? state.probeStreak + 1 : 0
  state.errorStreak = hadFailure ? state.errorStreak + 1 : 0

  if (
    state.probeStreak < DIAG_PROBE_NUDGE_AT && state.errorStreak < DIAG_ERROR_NUDGE_AT &&
    state.probeTotal < DIAG_PROBE_TOTAL_NUDGE_AT
  ) return null
  const preferred = preferredWebSearchTool(tools)
  if (!preferred) return null

  state.sent = true
  const reason = state.errorStreak >= DIAG_ERROR_NUDGE_AT
    ? `hit errors in ${state.errorStreak} consecutive turns`
    : state.probeStreak >= DIAG_PROBE_NUDGE_AT
      ? `spent ${state.probeStreak} consecutive turns running probes/diagnostics`
      : `accumulated ${state.probeTotal} diagnostic probe calls this run without searching the web`
  return `[System reminder: you have ${reason} without searching the web. If this involves an external tool, framework, inference engine, model, driver, or behavior you cannot fully explain from local output, search for known issues or official docs now using \`${preferred}\` before running more local probes or concluding.]`
}

// 设计轮轮数注入阈值（AGENT-LOOP.md §7.1「设计轮轮数提醒」· 台账 #1661）：
// 5 = 在 persona 判定点（过 7 轮未落盘 ⇒ 降级）之前 3 轮给出计数；8 = 与 persona 同一判定点；
// 15 = persona 的首版预算（注入串里的 15 一律由它插值——改常量即改注入文本，不另留字面）。
// 2 = 每条链的注入帽（两档各一条：5 轮计数条 + 8 轮骨架判定条）——到帽即静默；
// 无帽时判据只有下界，长链逐轮重发同形句（实测 600+ 轮 ⇒ 600+ 条）。
export const DESIGN_TURN_NOTICE_AT = 5
export const DESIGN_TURN_SKELETON_AT = 8
export const DESIGN_FIRST_VERSION_TURNS = 15
export const DESIGN_TURN_NOTICE_MAX = 2

/**
 * 设计轮轮数提醒（纯函数——注入串 | `null`；判据源 = 链内累计轮号 + 本设计轮是否落过盘 + 本链已注入条数）。
 * 逐字注入形 = `AGENT-LOOP.md` §7.1；角色表当前一行（`eng-designer`），
 * `eng-coder` 零注入（其零落笔面另由零落笔看门狗兜）。
 * **何时发（有上限、有去重）**：每条链两档各一条——`notices` 0 ⇒ 5 轮起常行；1 ⇒ 8 轮起降级行（未落盘）∥ 常行（已落盘）；
 * 到帽（`DESIGN_TURN_NOTICE_MAX`）⇒ 静默。注入的唯一作用是让模型看见「已用轮次 + 是否落过盘」，该信息只在 5 轮与 8 轮各改一次判断。
 * @param {{role?:string|null, turn?:number, wrote?:boolean, notices?:number}} o `turn` = 链内累计轮号（1 起）· `notices` = 本链已注入条数
 * @returns {string|null}
 */
export function designTurnReminder({ role, turn, wrote, notices } = {}) {
  if (role !== "eng-designer") return null
  const used = Number(turn ?? 0)
  if (!Number.isFinite(used) || used < DESIGN_TURN_NOTICE_AT) return null
  const sent = Number(notices ?? 0)
  if (!Number.isFinite(sent) || sent >= DESIGN_TURN_NOTICE_MAX) return null
  const budget = DESIGN_FIRST_VERSION_TURNS
  const normal = `[System reminder: design round turn ${used}/${budget} — ${wrote ? "something has been written to disk" : "nothing has been written to disk yet"}. First version budget is ${budget} turns; past 7 turns with nothing landed the rule is a skeleton + unresolved list.]`
  if (sent === 0) return normal
  if (used < DESIGN_TURN_SKELETON_AT) return null
  if (wrote) return normal
  return `[System reminder: design round turn ${used}/${budget} — nothing has been written to disk yet. The 7-turn mark has passed with nothing landed: degrade the delivery NOW — write the skeleton (design doc + batch record §2) plus an unresolved list, then refine in place.]`
}

/**
 * Inject all post-turn events into agent history.
 * Must be called after every tool-execution turn within runAgent's loop.
 */
export function injectPostTurn(agent, results, recentCallSigs, callbacks, turn, { suspDriven = false, depth = 0, toolByName = null, searchNudgeState = null } = {}) {
  // 待发队（B 段）不再倒进机读线：队由装配面直接读取（`assembleRequestMessages`），
  // 本处只负责在工具批收尾消费「已送达上一轮 LLM 请求」的投递副本（按 `_sentInjectRefs` 对象引用集精准剔除）。
  // 先清旧再注新：避免把本轮 `chat()` 返回后（响应警告 / 工具执行期 `eng` & `context` & `plan` /
  // `recordToolResults` / 下方到期 timer）新写入的下轮提醒一并清掉，且免疫中途 `filter` 删旧导致的下标偏移；
  // 直接单测无 `_sentInjectRefs` 时回退清空此前旧队。
  // 清的是副本：`_pendingAsyncResults` 账本一条不动（投递恒一次，清副本不触发再投递）。
  if (Array.isArray(agent._pendingInject) && agent._pendingInject.length > 0) {
    if (agent._sentInjectRefs instanceof Set) {
      agent._pendingInject = agent._pendingInject.filter((m) => !agent._sentInjectRefs.has(m))
    } else {
      agent._pendingInject = []
    }
  }
  agent._sentInjectRefs = null

  // 账目要求行续挂（§8.2「要求行的在场范围」）：首条随投递活到上一个请求就离场（上方刚按已送达集
  // 剔除它），而消化轮里模型常先做工具、后判报告——到那时它手上已无「还欠一条签收」这条提示，
  // 于是转头去查状态、或干脆结束本轮（实测形态 = 把已送达的报告读成「还在送达途中」）。
  // 此处按容器现算未签收清单再投一条，下一个请求即在场；签收后清单为空 ⇒ `digestAccountLine`
  // 给 `null` ⇒ 自然停，不需要另立停止条件。投的是要求行、不是报告：只含 id 清单，
  // 「同一报告只投一次」（§9.1）与本条无关。同一时刻只有一份在场——下一条请求发出后，
  // 本条即进 `_sentInjectRefs` 被上方剔除。
  //
  // **先销账、再算清单**（§8.2「签收即时可见」· 台账 #213 重开轮）：顺序不能反。销账原先只在
  // run 收尾跑一次，于是模型本轮已写的 `[digest-ack #id] digested` 留在落痕里、条却仍在容器里 ⇒
  // 本处按容器算出的清单仍含它 ⇒ 续挂同一条 ⇒ 模型再签一次。实测该形态 = 同一 id 的 ack 在
  // 一个会话里刷到几十次（#1×69 ∥ #4×56 ∥ #5×42），而末尾 `Still open` 仍是那条。模型每轮都在
  // 照要求行办事，错的是机器没把签收结果回给它。`settleDigestedNow` 只销 `digested` 一支、
  // 不计数不升级（未签收计数与升级仍归 run 收尾的 `accountDigestRound`，口径 = 消化轮不是工具批）。
  // **会话态门**（评审 #213 🟡 · 与见账 pass 同判据）：`_daSession` 缺席的那一支（headless / 直连
  // `runAgent`）上 `accountDigestRound` 根本不跑（`run-stages.mjs` 的会话态门），条永无可能被签收——
  // 在那里续挂要求行就是开一张永远关不掉的账，每个请求都在场且指向一份永不结算的清单。旗标只看轮型、
  // 不看会话态，所以这道门必须由本处补：让「有要求行」与「有账目 pass 会消费它」两处同判。
  if (agent._digestAccountRound === true && carrierField(agent, "_daSession") === true) {
    settleDigestedNow(agent)
    const line = digestAccountLine(agent)
    if (line) pushInject(agent, { role: "user", content: line })
  }

  // Expired timers — inject reminders when thinking budget is up
  // AGENT-LOOP-ASYNC-POOL.md §6.30.2：过滤 / 注入语义单源于 `agent/timers.mjs`（CLI 空闲闩 /
  // 挂起窗同读）；本处 = 回合边界轮询调用点。
  // 批 async-delivery-formalize（§6.34.2 行 5）：驱动面 ∧ `timerWakeEnabled` ⇒ 不在工具轮收尾注入
  // （到期件留在途零出列）——交付交空闲面（挂起窗 ∥ 前台空闲闩）；开关关 ∨ 回退面 ⇒ 逐字保持。
  if (!(suspDriven && timerWakeEnabled(agent))) {
    injectTimerReminders(agent, takeExpiredTimers(agent))
  }

  // Stall detection —— 暂停注入（设计档 §7.1「暂停注入」）：重复调用提醒不注入，签名累积与判定一并停用。
  // 代码保留可恢复：恢复时把下面那条改为 `pushInject(agent, { role: "user", content })`。

  // Goal status injection 已退役（goal mode 改由退出点裁判驱动——设计 = docs/core/design/GOAL.md §3）：
  // 目标不再每回合注入一条提醒；裁判判 not_yet 时由 `turn-loop.mjs` 注入裁判理由。

  // 设计轮轮数注入（AGENT-LOOP.md §7.1 · 台账 #1661）：轮号取 `_currentTurn`（链内累计、续跑不重置），
  // 写入痕迹取 `_touchedFiles`（六件写工具）∥ `_batchWrites`（batch 成功写盘计数）——两者与注入帽计数
  // `_designTurnNotices` 都在 resume 保留集内 ⇒ 续跑段沿用前段痕迹；段内 `turn` 形参不参与判据。
  // 注入帽计数与注入同址自增（判据与自增一处，不写第二份）。
  const designReminder = designTurnReminder({
    role: agent._role,
    turn: agent._currentTurn ?? 0,
    wrote: (agent._touchedFiles ?? []).length > 0 || (agent._batchWrites ?? 0) > 0,
    notices: agent._designTurnNotices ?? 0,
  })
  if (designReminder) {
    pushInject(agent, { role: "user", content: designReminder })
    agent._designTurnNotices = (agent._designTurnNotices ?? 0) + 1
  }

  if (searchNudgeState) {
    const tools = toolByName ? [...toolByName.values()] : (agent?.tools ?? [])
    const searchNudge = evaluateWebSearchNudge(searchNudgeState, { depth, tools, toolByName, results })
    if (searchNudge) pushInject(agent, { role: "user", content: searchNudge })
  }

  // §7.4（AGENT-LOOP.md）：仅维护任务清单未更新轮数供规划步参考，不向消息流注入打扰提醒。
  advanceTaskUpdateTurns(agent, { depth, results })

  callbacks.onTurnEnd?.(agent, turn)
}
