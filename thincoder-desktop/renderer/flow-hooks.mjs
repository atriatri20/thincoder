/**
 * flow-hooks.mjs — 对话流构造刻钩子登记（fork 2026-12-20 · 对齐 ZCode 4 「折叠态随数据走」）。
 *
 * 背景：流面每次整树构造（`mountChat`）∥ 帧内整窗重撑（`settleFrame`）都产出**新节点**——历史预载每并入一页，
 * 上游即整窗重建一次。fork 的「工作过程折叠」原是 DOM 后处理（观察器 + 200ms 去抖补折叠类）⇒ 每次重建后
 * 有一段「末轮全展开」的中间态被画出来再收起（长会话 = 四万像素高 → 五千像素的整幅跳变，空白帧之源）。
 *
 * 本档 = 依赖倒置的落点：构树面（`views/chat.mjs`）在**两个读数前时刻**同步调用 `runAfterConstruct`——
 *   ① 整树构造：树已建、未挂（折叠在脱离树上落形 ⇒ 挂上即终态，零展开态布局）；
 *   ② 帧内结构步（尾段 ∕ 头段的摘 ∕ 造 ∕ 刷）全部做完、`t1` 读数之前（⇒ 上游的补偿算式量的是折叠后的高度）。
 * 钩子形 `(tree, model, flow) => void`：`tree` = 本刻的新节点面（① 脱离树 ∕ ② 在位流根）；`flow` = 在位流根
 * （挂在流根上的态标记〔稠密态〕取此，不取脱离树）。多家登记按登记序全跑；单家抛错只记错不外抛——
 * fork 后处理不得打断上游挂载。零 `node:` ∕ 零裸包。
 */
const hooks = new Set()

/** 登记构造刻钩子 `(tree, model, flow) => void`；返回注销函数（重复注销幂等）。 */
export function registerAfterConstruct(hook) {
  if (typeof hook !== "function") return () => {}
  hooks.add(hook)
  return () => { hooks.delete(hook) }
}

/** 构造刻同步调用（单一入口——调用面不判空；未登记 ∕ 根缺位 ⇒ 零动作）。 */
export function runAfterConstruct(tree, model, flow = tree) {
  if (tree === null || tree === undefined || hooks.size === 0) return
  for (const hook of hooks) {
    try {
      hook(tree, model, flow)
    } catch (error) {
      console.error("[flow-hooks] 构造刻钩子抛错：", error)
    }
  }
}

/** 清空登记（测试隔离用）。 */
export function resetAfterConstruct() {
  hooks.clear()
}
