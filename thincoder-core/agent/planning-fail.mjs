/**
 * agent/planning-fail.mjs — 规划步失败退避的常量与记账（台账 #211）。零依赖叶档。
 *
 * 为什么单独一档：`planning-step.mjs` 末尾已 `export { runPlanningStep } from "./planning-runner.mjs"`
 * ——step → runner 的导入方向已经存在，runner 再 import step 就成环。两侧都要读这两个常量与这本账，
 * 故它们住第三档（零 import，两侧各自 import 它，不成环）。与 `task-lifecycle.mjs` 同一惯例。
 *
 * 它答的问题是：规划模型（通常是配了独立 `agent.planningNextMoves.model` 的那个）持续失败时，
 * 同一个触发标签为什么每轮重现、以及什么时候该停手。
 */

/**
 * 同一触发键连续失败进入静默的连败上界。
 *
 * 为什么需要它：失败路径不清触发位（需求 `docs/core/requirements/AGENT-LOOP.md` §2.5「不清除尚未消费的
 * 触发证据」），而 `queuedInput` 在 `pickPlanningTrigger` 里是第一优先级且不受冷却约束 —— 规划模型
 * 持续 429 时同一个标签每轮重现，用户看到的是「一直在报插话」。
 *
 * 静默到上界的那条证据早已由主循环自己消费（`consumeQueuedInput` 已把它 pushReal 进上下文），
 * 所以停手停的是注定失败的重复调用，不是未处理的证据——与「不清除」的立法意图不冲突。
 */
export const PLAN_FAIL_ABANDON_AT = 3

/**
 * 静默窗口（工具轮数）。窗口从**该键自己**上一次失败起算，过期后该键自动重新参与判定：
 * 规划模型恢复即生效，不需要用户动手。
 *
 * 为什么按键记而不是读全局 `lastPlanFailTurn`：全局那一轮号是「任何规划失败后跳一轮」的退避门在读，
 * 语义与窗口不同。拿它当窗口起点会让**别的键的失败延长本键的静默期**——`queuedInput` 在轮 5 到上界、
 * `advisor` 在轮 6 失败一次，前者就被事实上多静默 10 轮。故窗口按 `planFailStreaks` 里该键自己的
 * 失败轮号算（评审 #14-#1）。
 *
 * 窗口过期后计数**不清**：键以连败上界的状态重新参战，再失败即按新轮号重新静默一个窗口。
 * 这不是永久封禁（规划模型可能恢复），也不是无节流的重试（每窗口只打一次）。
 * 成功则整键删除（`clearPlanningFailStreak`），下次真失败从 1 重新数。
 *
 * 两个常量都不进配置面：它们是失败退避参数，不是用户可调行为。
 */
export const PLAN_FAIL_MUTE_TURNS = 10

/**
 * 记一次规划失败到「同一触发键连败」账上（连败数 + 该次失败的轮号），返回该键是否已达静默上界。
 *
 * 只在失败路径调用（`planning-runner.mjs` 的 catch）。对侧是成功路径的 `clearPlanningFailStreak`。
 * `turn` 由调用方给：它是本窗口起点，缺省 0 只适用于测试夹具与无轮号上下文。
 */
export function recordPlanningFailure(state, trigger, turn = 0) {
  if (!state || !trigger) return false
  if (!(state.planFailStreaks instanceof Map)) state.planFailStreaks = new Map()
  const entry = { n: (state.planFailStreaks.get(trigger)?.n ?? 0) + 1, turn }
  state.planFailStreaks.set(trigger, entry)
  return entry.n >= PLAN_FAIL_ABANDON_AT
}

/**
 * 某触发键当前是否处于静默中（连败到上界 **且** 该键自己的静默窗口未过）。
 *
 * 它是 `pickPlanningTrigger` 的读侧门：**不碰任何触发位**——被静默的键它的 `queuedInputHit` 一类
 * 触发位原样留在 state 里，窗口过期后立刻重新参与判定。这样「不清除尚未消费的触发证据」逐字成立。
 */
export function isPlanTriggerMuted(state, trigger, turn = 0) {
  if (!(state?.planFailStreaks instanceof Map)) return false
  const entry = state.planFailStreaks.get(trigger)
  if (!entry || entry.n < PLAN_FAIL_ABANDON_AT) return false
  return turn - (entry.turn ?? 0) <= PLAN_FAIL_MUTE_TURNS
}

/** 清除某触发键的连败计数（规划成功后由 runner 调用；键不存在时零动作）。 */
export function clearPlanningFailStreak(state, trigger) {
  if (!(state?.planFailStreaks instanceof Map)) return
  state.planFailStreaks.delete(trigger)
}