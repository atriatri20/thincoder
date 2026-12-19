/**
 * model-rows.mjs — 候选行投影（零 import 纯函数）。
 *
 * 原住 `composer-sync.mjs`（`modelRowOf`）；2026-12-08 · 台账 #184 抽成本档：它的判据是纯端侧投影，
 * 既不碰 DOM 也不碰通道，抽出来才能在 Node 里直接测——留在装配档里会被一串 renderer 依赖拖住，
 * 只能靠真机验（本档抽出前，`qwen4-35b-a3b` 那个「只能关不能开」的缺陷就是这样漏过去的）。
 *
 * 值域单源 = `docs/desktop/design/UI.md` §1 ∥ `docs/render-core/design/RENDER-CORE.md` §4.1：
 * `thinkOff` 真 ⇒ `"none"`（核件「关闭」档）；余项 = `effortEnum` 去空去重；
 * **可关 ∧ 除「关闭」外无档 ⇒ 最前面补中性档 `""`**（核件按 `reasoning.enabled` 显示「推理」）。
 */

/** 核件「关思考」档字面（`reasoning.none` —— 两向映射的锚值）。 */
export const REASONING_NONE = "none"

/** 中性档字面：未设 effort ＝ 服务端默认。核件在含它的模型上把它显示成「推理」。 */
export const REASONING_NEUTRAL = ""

/**
 * 候选行 ⇒ 核件面形。`id` 缺 ⇒ `null`（弃项）。
 *
 * @param {{ id?: string, effortEnum?: string[], thinkOff?: boolean, effortDefault?: string }} row 主侧投影行
 * @param {string} provider 归属 provider（行面无则空串）
 * @returns {{ id: string, label: string, provider: string, group: string, reasoning: string[], effortDefault?: string } | null}
 */
export function modelRowOf(row, provider) {
  const levels = []
  if (row?.thinkOff === true) levels.push(REASONING_NONE)
  for (const member of Array.isArray(row?.effortEnum) ? row.effortEnum : []) {
    if (typeof member !== "string" || member === "" || levels.includes(member)) continue
    levels.push(member)
  }
  // 可关 ∧ 除「关闭」外没有别的档 ⇒ 最前面补中性档。
  // 没有这一档，`qwen4-35b-a3b` 这类「有 off 路径、无档位枚举」的模型下拉只剩「关闭」一项——
  // 用户能关不能开。写入侧 `resolveEffortPatch` 把它归 `null`（未设 ＝ 服务端默认 ＝ 开），
  // 读回经 `reasoningOf(null)` 仍是 `""` ⇒ 写后回读恒等。
  if (levels.length === 1 && levels[0] === REASONING_NONE) levels.unshift(REASONING_NEUTRAL)
  const id = typeof row?.id === "string" ? row.id : ""
  if (id === "") return null
  // fork（2026-10-10 接线）：透传主侧 `modelEntry` 经核 `effortDefaultFor` 的注册默认档（内置前缀表 ∕ 用户覆写）
  // 给核件 `effortSelection(levels, current, registeredDefault)`，会话无显式 effort 时钮显真档而非中性占位。
  const effortDefault = typeof row?.effortDefault === "string" && row.effortDefault !== "" ? row.effortDefault : null
  return { id, label: id, provider, group: provider, reasoning: levels, ...(effortDefault === null ? {} : { effortDefault }) }
}
