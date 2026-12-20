/**
 * chat-density.mjs — 对话流「稠密态」标记（fork 2026-12-20 · 对齐 ZCode 4 时间线「贴底锚」语义）。
 *
 * 背景：美化层给对话块开了 `content-visibility: auto`（2026-10-06——全量挂载下屏外块跳过布局 ∕ 绘制）。但该特性的
 * 新挂块**首帧按估算高（320px）排版、下一帧才落真实高度**；视口上方被后处理强制排版的块还会在「真实高 ↔ 估算高」
 * 间单帧往返（真机实测 490 ↔ 320——每翻一次整段对话跳 170px，加载后持续 2~3 秒）。贴底写入落在估算布局上 ⇒
 * 之后内容再长出 170px = 「离底 170 + 回到最新药丸」之源；由此触发的 scroll 事件又被上游按几何判成「用户上滚」。
 *
 * 判据：渲染窗 ≤ `DENSE_BLOCKS`（跟随态恒 150 块——上游同款基线）⇒ 全窗真实排版，贴底即终高、零估算抖动；仅当窗因
 * 用户上滚翻旧历史增长超阈，才启用虚拟化（流根落 `flow-dense` 类 ⇒ `beauty.css` 的 `content-visibility` 规则生效）。
 * 标记在**构造刻同步**落（先于首次布局 ⇒ 稠密挂载不付「全量先排一遍再跳过」的代价）。
 * 零 `node:` ∕ 零裸包；判据纯函数可单测。
 */
import { registerAfterConstruct } from "./flow-hooks.mjs"

/** 稠密阈（窗内块数）：超过才启用 `content-visibility` 虚拟化。 */
export const DENSE_BLOCKS = 300
/** 流根稠密态类名（`beauty.css` 消费）。 */
export const DENSE_CLASS = "flow-dense"

/** 稠密判据：窗内块数 > 阈（非数 ∕ 缺 ⇒ 非稠密）。 */
export function isDense(count) {
  return Number.isFinite(count) && count > DENSE_BLOCKS
}

/** 把判据落到流根类名上（幂等）；根缺位 ∕ 无类名面 ⇒ `null`（零动作）。返回是否稠密。 */
export function syncDensity(flow, count) {
  if (flow === null || flow === undefined || typeof flow.classList?.toggle !== "function") return null
  const dense = isDense(count)
  flow.classList.toggle(DENSE_CLASS, dense)
  return dense
}

/** 装配（一次）：登记构造刻钩子 ⇒ 每次整树构造 ∕ 帧内结构步后按窗内块数同步标记。返回 `{ detach }`。 */
export function attachDensity() {
  const unregister = registerAfterConstruct((_tree, model, flow) => {
    syncDensity(flow, Array.isArray(model?.blocks) ? model.blocks.length : 0)
  })
  return { detach: unregister }
}
