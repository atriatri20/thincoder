/**
 * model-menu-state.mjs — 模型菜单候选三态纯件（`RENDER-CORE.md` §5 条 6「空表 ≠ 未到」的判据单源，零 DOM）。
 * `null`（候选未到）⇒ `"loading"` · 空数组（已到且空）⇒ `"empty"` · 有候选 ⇒ `"list"`。
 * 渲面两支（加载行 ∥ 无可用模型行）与单测共用同一判定——两处各写一遍会让「空表」退回「加载中」。
 */
export function menuStateOf(models) {
  if (!Array.isArray(models)) return "loading"
  return models.length === 0 ? "empty" : "list"
}

/**
 * 发之前模型门（2026-12-07 · 台账 #176）——**候选已有**而选中项为空才拦。
 *
 * 为什么不用「选中项为空」单独作判据：`applyModels([])` 在候选空时会把选中项**清空且不回落 `prefs`**，
 * 那一刻用户可能其实有模型（会话槽里存着），按空选中项拦就是误伤——消息发不出去、还弹一个空菜单。
 * 所以：`loading`（未到）与 `empty`（已到但空）都放行，交宿主侧 `assertProviderModel` 给可读错误；
 * 只有 `list`（候选已到且非空）而用户确实没选，才是「该让他选一次」。
 */
export function shouldBlockSendForModel(modelsOrGetter, selectedModel) {
  // **容忍访问器**：`createModelMenu` 的 `models` 是**函数**（`models: () => _models`）。调用方若直接把
  // `state.models` 递进来，`Array.isArray(函数)` 恒假 ⇒ 判定永远落 `loading` ⇒ 门形同不存在。
  // 这正是 2026-12-07 评审第 3 轮 #1 的真实事故（三端从未拦过一次）。这里解引用一次，两种形状都对。
  const models = typeof modelsOrGetter === "function" ? modelsOrGetter() : modelsOrGetter
  return menuStateOf(models) === "list" && !selectedModel
}
