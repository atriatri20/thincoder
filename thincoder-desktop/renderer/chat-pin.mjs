/**
 * chat-pin.mjs — 推理内容区「钉底」批量径（fork 2026-12-20 · 入口 = `renderer/views/chat-text.mjs` `pinReasoning`）。
 * 原实现 = 每个新建推理块读一次 `scrollHeight`（`face.scrollTop = face.scrollHeight`），而读数落在挂载循环里——
 * 每次插入都把布局标脏 ⇒ 逐块读 = 逐块一次强制同步布局（样式 + 布局，单次代价随当前 DOM 规模涨）。渲染窗恒 ≤ 150 块时
 * 无感；长会话跳转（`app.mjs` `revealBlock`）把窗一次拉到数千块后，新挂的两百多个推理块各强制一次 ⇒ 真机实测
 * 229 次布局 3.3 秒 + 243 次样式重算 2.9 秒（5057 块会话，`pinReasoning` 自耗时占 92%）。
 * 改径：`runPinBatch(task)` 包住一帧 —— 批内读数只入队（零读）；批出口一次冲刷（首个读数强制一次布局，其后布局已净）。
 * 批外调用（单测直调 ∕ 帧外径）= 同步钉底，原行为不变。
 * 纪律：零 `node:` ∕ 零裸包；不持块数据（只持内容区元素，同帧即冲）。
 */
let depth = 0
const pending = new Set()

/** 钉底（`pinReasoning` 唯一出口）：批内入队；批外同步写。 */
export function pinFace(face) {
  if (!face) return
  if (depth > 0) {
    pending.add(face)
    return
  }
  face.scrollTop = face.scrollHeight
}

/** 批作用域：`task()` 内的钉底读数并入队，出口（含抛错径）一次冲刷；嵌套批只计最外层。 */
export function runPinBatch(task) {
  depth += 1
  try {
    return task()
  } finally {
    depth -= 1
    if (depth === 0) flushPins()
  }
}

/** 冲刷：只钉仍在树上的面（同帧被摘的节点不写）；返回实钉数。 */
export function flushPins() {
  if (pending.size === 0) return 0
  const faces = [...pending]
  pending.clear()
  let pinned = 0
  for (const face of faces) {
    if (face.isConnected !== true) continue
    face.scrollTop = face.scrollHeight
    pinned += 1
  }
  return pinned
}

/** 读面（单测 ∕ 诊断）：当前批深 ∕ 待钉数。 */
export function pinBatchState() {
  return { depth, pending: pending.size }
}
