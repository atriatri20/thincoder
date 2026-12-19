/**
 * settings-models.js — model-menu slot mounting + consult-row interactions
 * (split out of settings.js): subagent slots, advisor slot, consult rows.
 */
import { t } from "./i18n.js"
import { openModelMenu } from "./model-menu.js"
import { SS, labelFor, effortPayloadValue } from "./settings-state.js"
import { buildEffortSelect } from "./settings-widgets.js"
// 环 import（延迟解引用——两模块顶层零跨环读取，环安全）：会诊弹窗（#1054）消费本档行族两件
// （`mountSlot` ∥ `setRowModel`），本档入口改开框反向消费其 `openConsultDialog`。
import { openConsultDialog } from "./settings-consult-dialog.js"

/** Read every consult row's live state from the DOM (including half-filled — a rebuild
 *  must re-render them intact instead of dropping the user's in-progress row). */
export function readConsultRowsFromDom() {
  const rows = []
  document.querySelectorAll("#consult-rows .consult-row").forEach((row) => {
    rows.push({
      provider: row.dataset.provider || "",
      model: row.dataset.model || "",
      effort: row.querySelector(".consult-effort")?.value ?? null,
    })
  })
  return rows
}

/** Complete rows for saving (≤5). Half-filled rows are simply not saved yet —
 *  they stay in the DOM and become part of the payload once completed.
 *  effort 落盘前归一：「—」（未注册占位）/ `none`（= 关思考）/ 空 ⇒ null（删键不写字面——§14.10）；
 *  读取面 `readConsultRowsFromDom` 保持原始值（行重建要原样回灌）。 */
export function collectConsultRows() {
  return readConsultRowsFromDom()
    .filter((r) => r.provider && r.model)
    .slice(0, 5)
    .map((r) => ({ ...r, effort: effortPayloadValue(r.effort) }))
}

/** Wire add/remove/cascade for consult rows (idempotent — called after each buildSettings). */
export function mountModelMenus() {
  // subagent slots (stored as "provider:model" — CLI compatible)
  for (const id of ["global", "explore", "plan", "coder", "eng-coder", "eng-designer"]) {
    const slot = document.getElementById("submodel-slot-" + id)
    if (!slot || slot.dataset.mounted === "1") continue
    slot.dataset.mounted = "1"
    const models = SS.getModels?.() || []
    const raw = slot.dataset.value || ""
    const sep = raw.indexOf(":")
    const value = sep > 0 ? { provider: raw.slice(0, sep), model: raw.slice(sep + 1) } : null
    const btn = document.createElement("button")
    btn.type = "button"
    btn.className = "key-btn model-menu-btn"
    btn.textContent = raw || t("settings.inherit")
    btn.addEventListener("click", (e) => {
      e.stopPropagation()
      openModelMenu({
        anchorEl: btn, models, value,
        onPick: (picked) => {
          const v = picked.provider + ":" + picked.model
          slot.dataset.value = v
          btn.textContent = v
          refreshClearBtn(slot)
          fireAgentSave()
        },
      })
    })
    slot.replaceChildren(btn)
    // ✕ next to the trigger — clears back to inherit
    if (raw) {
      const clr = document.createElement("button")
      clr.type = "button"
      clr.className = "model-menu-clear"
      clr.title = t("settings.inherit")
      clr.textContent = "✕"
      clr.addEventListener("click", (e) => {
        e.stopPropagation()
        slot.dataset.value = ""
        btn.textContent = t("settings.inherit")
        refreshClearBtn(slot)
        fireAgentSave()
      })
      slot.appendChild(clr)
    }
  }
  // 规划步模型槽（CONFIG.md §5.7）：与 subagent 槽同形（值 = `provider:model` 复合串；空 = 继承会话模型）。
  // 挂载早于 consult 行——id 独立（`planning-model-slot`，非 `submodel-slot-*` 族），故单独注册一次。
  // 保存发 `planning-model-changed` 事件（`settings-agent.js` 监听 ⇒ `autoSaveAgent(["planningNextMoves"])`）：
  // `fireAgentSave()` 走 `SLOT_FIELDS`（含 subagentModel/subagentModels/advisor/consultModels，**不含** planningNextMoves），
  // 复用它会让用户选了规划模型却静默不保存。✕ 亦自建（不走 `refreshClearBtn`——那个 ✕ 调 `fireAgentSave()`，
  // 同样丢本组；也不走 `mountSlot` 的 `if (onClear && provider && model)`——本槽 provider 恒空，初挂载不渲染 ✕）。
  {
    const planSlot = document.getElementById("planning-model-slot")
    if (planSlot && planSlot.dataset.mounted !== "1") {
      planSlot.dataset.mounted = "1"
      const firePlanSave = () => planSlot.dispatchEvent(new window.Event("planning-model-changed", { bubbles: true }))
      const btn = document.createElement("button")
      btn.type = "button"
      btn.className = "key-btn model-menu-btn"
      btn.textContent = planSlot.dataset.value || t("settings.pickModel")
      btn.addEventListener("click", (e) => {
        e.stopPropagation()
        // 现值即时读 `dataset.value`（**不捕获挂载时的 `raw`**——否则 pick 后再开菜单以旧值预选）。
        const cur = planSlot.dataset.value || ""
        const sep = cur.indexOf(":")
        openModelMenu({
          anchorEl: btn,
          models: SS.getModels?.() || [],
          value: sep > 0 ? { provider: cur.slice(0, sep), model: cur.slice(sep + 1) } : null,
          onPick: ({ provider, model }) => {
            planSlot.dataset.value = provider + ":" + model
            btn.textContent = provider + ":" + model
            planSlot.querySelector(".model-menu-clear")?.remove()
            planSlot.appendChild(clearBtn())
            // 强度档候选随新规划模型重建（面板 push 不重绘——见 `refreshPlanningEffort`）。
            refreshPlanningEffort(model)
            firePlanSave()
          },
        })
      })
      const clearBtn = () => {
        const clr = document.createElement("button")
        clr.type = "button"
        clr.className = "model-menu-clear"
        clr.title = t("settings.inherit")
        clr.textContent = "✕"
        clr.addEventListener("click", (e) => {
          e.stopPropagation()
          planSlot.dataset.value = ""
          btn.textContent = t("settings.pickModel")
          clr.remove()
          // 回继承会话模型 ⇒ 强度档候选随会话模型重算。
          refreshPlanningEffort("")
          firePlanSave()
        })
        return clr
      }
      planSlot.replaceChildren(btn)
      if (planSlot.dataset.value) planSlot.appendChild(clearBtn())
    }
  }
  document.querySelectorAll("#consult-rows .consult-row").forEach((row) => {
    mountSlot(row.querySelector(".consult-model-slot"), {
      provider: row.dataset.provider || "",
      model: row.dataset.model || "",
      onPick: ({ provider, model }) => setRowModel(row, provider, model),
    })
  })
  const advSlot = document.getElementById("adv-model-slot")
  if (advSlot) {
    mountSlot(advSlot, {
      provider: advSlot.dataset.provider || "",
      model: advSlot.dataset.model || "",
      onPick: (picked) => {
        advSlot.dataset.provider = picked.provider
        advSlot.dataset.model = picked.model
        advSlot.querySelector(".model-menu-btn").textContent = labelFor(picked.provider) + " · " + picked.model
        refreshAdvisorEffort(picked.model)
        refreshClearBtn(advSlot, picked.provider, picked.model)
        fireAgentSave()
      },
      onClear: () => {
        advSlot.dataset.provider = ""
        advSlot.dataset.model = ""
        advSlot.querySelector(".model-menu-btn").textContent = t("settings.inherit")
        refreshAdvisorEffort(null)
        refreshClearBtn(advSlot)
        fireAgentSave()
      },
    })
  }
}

/** 槽挂载（模型菜单触发钮——行族单点；会诊弹窗追加行同用 ⇒ 导出，`SETTINGS.md` §2.17 ②）。 */
export function mountSlot(slot, { provider, model, onPick, onClear }) {
  if (!slot || slot.dataset.mounted === "1") return
  slot.dataset.mounted = "1"
  const models = SS.getModels?.() || []
  const btn = document.createElement("button")
  btn.type = "button"
  btn.className = "key-btn model-menu-btn"
  btn.textContent = provider && model ? labelFor(provider) + " · " + model : t("settings.pickModel")
  btn.addEventListener("click", (e) => {
    e.stopPropagation()
    openModelMenu({ anchorEl: btn, models, value: provider && model ? { provider, model } : null, onPick })
  })
  slot.replaceChildren(btn)
  // ✕ clears the value back to inherit — plain, visible, always available when set
  if (onClear && provider && model) {
    const clr = document.createElement("button")
    clr.type = "button"
    clr.className = "model-menu-clear"
    clr.title = t("settings.inherit")
    clr.textContent = "✕"
    clr.addEventListener("click", (e) => { e.stopPropagation(); onClear() })
    slot.appendChild(clr)
  }
}

export function setRowModel(row, provider, model) {
  row.dataset.provider = provider
  row.dataset.model = model
  const btn = row.querySelector(".consult-model-slot .model-menu-btn")
  if (btn) btn.textContent = labelFor(provider) + " · " + model
  refreshRowEffort(row, model)
  document.getElementById("consult-rows")?.dispatchEvent(new window.Event("consult-rows-changed", { bubbles: true }))
}

function refreshRowEffort(row, model) {
  const old = row.querySelector(".consult-effort")
  const sel = buildEffortSelect({ model, current: old?.value, onChange: () => document.getElementById("consult-rows")?.dispatchEvent(new window.Event("consult-rows-changed", { bubbles: true })) })
  old?.remove()
  if (sel) row.insertBefore(sel, row.querySelector(".consult-del"))
}

function refreshAdvisorEffort(model) {
  const wrap = document.getElementById("adv-effort")?.closest(".key-field")
  if (!wrap) return
  const sel = buildEffortSelect({ model, current: wrap.querySelector("select")?.value, className: "" })
  if (!sel) { wrap.remove(); return }
  sel.id = "adv-effort"
  sel.addEventListener("change", fireAgentSave)
  wrap.querySelector("select")?.replaceWith(sel)
}

/** 规划步强度档候选随规划模型 pick 重建（CONFIG.md §5.7）：候选 = 该规划模型 `effortEnum`。
 *  沿 `refreshAdvisorEffort` 同形——面板 push 不重绘（`notifyAgentSettingsRefreshed` 只 fire waiter），
 *  故换模型后必须就地重建 select，否则档位仍列旧模型的枚举、选中即被原样下发。
 *  `change` 绑到规划组的保存（`planning-model-changed` 的同组——直接 `autoSaveAgent` 在本档不可达，
 *  走 `planning-model-changed` 事件，由 `settings-agent.js` 监听发 `["planningNextMoves"]`）。 */
function refreshPlanningEffort(model) {
  const slotWrap = document.getElementById("planning-model-slot")?.closest(".key-field")
  if (!slotWrap) return
  const existing = document.getElementById("ag-planning-effort")
  const wrap = existing?.closest(".key-field")
  const sel = buildEffortSelect({ model, current: existing?.value, className: "" })
  if (!sel) { wrap?.remove(); return } // 新模型无枚举 ⇒ 退场（控件不出现）
  sel.id = "ag-planning-effort"
  sel.addEventListener("change", () => document.getElementById("planning-model-slot")?.dispatchEvent(new window.Event("planning-model-changed", { bubbles: true })))
  if (wrap && existing) { existing.replaceWith(sel); return }
  // 首帧无枚举 ⇒ 控件缺席：按新模型就地补建该行（插在规划模型槽之后——沿 `refreshRowEffort` 插入形）。
  const row = document.createElement("div")
  row.className = "key-field"
  const label = document.createElement("label")
  label.title = t("settings.planningEffortHelp")
  label.textContent = t("settings.planningEffort")
  row.append(label, sel)
  slotWrap.after(row)
}

/** Show/hide the ✕ clear button next to a submodel trigger based on current value. */
function refreshClearBtn(slot, provider, model) {
  const has = !!(provider !== undefined ? (provider && model) : slot.dataset.value)
  let clr = slot.querySelector(".model-menu-clear")
  if (has && !clr) {
    clr = document.createElement("button")
    clr.type = "button"
    clr.className = "model-menu-clear"
    clr.title = t("settings.inherit")
    clr.textContent = "✕"
    clr.addEventListener("click", (e) => {
      e.stopPropagation()
      slot.dataset.value = ""
      slot.dataset.provider = ""
      slot.dataset.model = ""
      slot.querySelector(".model-menu-btn").textContent = t("settings.inherit")
      // Advisor's effort dropdown follows ONLY the advisor slot — a subagent clear must not touch it
      if (slot.id === "adv-model-slot") refreshAdvisorEffort(null)
      refreshClearBtn(slot)
      fireAgentSave()
    })
    slot.appendChild(clr)
  } else if (!has) clr?.remove()
}

function fireAgentSave() {
  document.getElementById("consult-rows")?.dispatchEvent(new window.Event("consult-rows-changed", { bubbles: true }))
}

export function bindConsultRows() {
  const rows = document.getElementById("consult-rows")
  const addBtn = document.getElementById("consult-add")
  if (!rows || !addBtn) {
    console.error("[consult] container or add button missing — rows:", !!rows, "add:", !!addBtn)
    return
  }
  // 入口（#1054 改开框）：点击 = 开会诊添加弹窗；上限 5 = `.consult-row` 数 ≥ 5 ⇒ 钮 disabled
  // （行集变动随刷——「consult-rows-changed」两径：弹窗提交追加 ∥ 行 ✕ 删除）。
  addBtn.onclick = () => openConsultDialog()
  const refreshAddBtn = () => { addBtn.disabled = rows.querySelectorAll(".consult-row").length >= 5 }
  refreshAddBtn()
  rows.addEventListener("consult-rows-changed", refreshAddBtn)
  // #1058 容器级委托：逐行绑定 ⇒ `#consult-rows` 一件 click（追加行即点即删 —— 滞绑类免疫；`closest` 守卫式沿同面先例 `buildDialog`；事件名 ∥ 移除语义 ∥ 派发逐字同原）。
  rows.addEventListener("click", (e) => {
    const del = e.target.closest ? e.target.closest(".consult-del") : null
    if (!del) return
    del.closest(".consult-row")?.remove()
    rows.dispatchEvent(new window.Event("consult-rows-changed", { bubbles: true }))
  })
}
