/**
 * browser/form-actions.mjs — 表单动作两形：select（下拉选择）∥ upload（文件上传）
 * （BROWSER-TOOL.md §2.2 两行 ∥ §6 KD-34 —— 批 #275）。
 *
 * 会话能力一律经句柄取（`h.call` / `h.evalRaw` / `h.ensureSession` / `h.resolveRef` / `h.pageError`）——
 * 本档不 import `session.mjs`（DAG 单向，§5 拆分决定）。
 *
 * **为什么这两形需要新动作而不是 evaluate 凑**：
 * - `select` 走 evaluate 写 `el.value = "x"` 只改了值、不派发事件链——受控组件（React ∥ Vue）不会更新状态，
 *   而原生 `change` / `input` 才是页面等的那一拍。本动作按 option 的 `value` 优先、再按可见 label 匹配，
 *   命中后设值并派发 `input` ∥ `change`（真事件链，与 type 动作同一口径）。
 * - `upload` 走 evaluate 造不出 file input 的值——浏览器禁止脚本设置 `input.files`（安全边界）。
 *   唯一路径是 CDP `DOM.setFileInputFiles`（经 `DOM.getDocument` → `DOM.querySelector` 取 nodeId）。
 *
 * `upload` 过审批门（§3.1）：把宿主机文件送进页面 = 数据出网，与 click / evaluate 同一判据。
 * 路径存在性在**起浏览器之前**检（不先拉一台浏览器再报「文件不存在」）。
 * `select` 的 multiple 目标显式拒（多选项要逐个 option 设 selected 且派发序与浏览器原生不同——
 * 第一版不猜语义；指路 evaluate，是显式失败而非静默降级）。
 */

import { existsSync } from "node:fs"

const mark = (kind) => `/*thincoder-browser:${kind}*/`

/** select 的页侧表达式：按 value 优先、再按可见 label 匹配一个 option；命中即设值并派发 input ∥ change。 */
function selectExpression(selector, wanted) {
  return `${mark("select")}(function () {
  var el = document.querySelector(${JSON.stringify(selector)})
  if (!el) return { found: false }
  if (el.tagName !== "SELECT") return { found: true, tag: el.tagName, notSelect: true }
  if (el.multiple) return { found: true, tag: el.tagName, multiple: true }
  var options = el.options
  var byValue = -1
  var byLabel = -1
  for (var i = 0; i < options.length; i++) {
    if (options[i].value === ${JSON.stringify(wanted)}) { byValue = i; break }
  }
  if (byValue < 0) {
    for (var j = 0; j < options.length; j++) {
      var label = (options[j].label || options[j].textContent || "").trim()
      if (label === ${JSON.stringify(wanted)}) { byLabel = j; break }
    }
  }
  var idx = byValue >= 0 ? byValue : byLabel
  if (idx < 0) {
    var names = []
    for (var k = 0; k < options.length; k++) names.push(options[k].value)
    return { found: true, tag: el.tagName, noMatch: true, options: names.slice(0, 40) }
  }
  el.value = options[idx].value
  el.selectedIndex = idx
  el.dispatchEvent(new Event("input", { bubbles: true }))
  el.dispatchEvent(new Event("change", { bubbles: true }))
  return { found: true, tag: el.tagName, picked: options[idx].value, label: (options[idx].label || options[idx].textContent || "").trim() }
})()`
}

/** select（§2.2）：ref 目标；value 按 option 的 value 优先、再按可见 label 精确匹配（大小写敏感）。 */
async function actSelect(args, ctx, h) {
  await h.ensureSession(args)
  const info = await h.pageInfo()
  h.assertHostAllowed(info.url, ctx)
  const entry = h.resolveRef(args.ref)
  const wanted = String(args.value)
  const res = await h.evalRaw(selectExpression(entry.selector, wanted))
  if (!res?.found || res.tag) throw h.pageError(`ref ${args.ref} is stale (was "${entry.name}") — run snapshot again`)
  if (res.multiple) {
    throw h.pageError(`select on a multiple-select (${args.ref} "${entry.name}") is not supported by this action — pick options one at a time with evaluate (set \`option.selected\` then dispatch \`change\`)`)
  }
  if (res.noMatch) {
    const shown = (res.options ?? []).join(", ")
    throw h.pageError(`select on ${args.ref} "${entry.name}" has no option matching "${wanted}" — options: ${shown || "(none)"}`)
  }
  return `[select] ${args.ref} "${entry.name}" ← "${res.picked}"${res.label && res.label !== res.picked ? ` (${res.label})` : ""}`
}

/** upload（§2.2）：CDP `DOM.setFileInputFiles`（脚本改不了 `input.files`——唯一路径）；路径存在性前置检。 */
async function actUpload(args, ctx, h) {
  // 路径存在性在起浏览器之前检（schema 描述承诺的那一句）：不先拉一台浏览器再报「文件不存在」。
  const files = []
  for (const raw of args.files) {
    const abs = String(raw)
    if (!existsSync(abs)) throw new Error(`upload: no such file on this machine — "${abs}"`)
    files.push(abs)
  }
  await h.ensureSession(args)
  const info = await h.pageInfo()
  h.assertHostAllowed(info.url, ctx)
  const entry = h.resolveRef(args.ref)
  const doc = await h.call("DOM.getDocument", { depth: 0, pierce: false })
  const nodeId = doc?.root?.nodeId ?? 0
  const found = await h.call("DOM.querySelector", { nodeId, selector: entry.selector })
  if (!found?.nodeId) throw h.pageError(`ref ${args.ref} is stale (was "${entry.name}") — run snapshot again`)
  const tag = await h.evalRaw(tagExpression(entry.selector))
  // 非 file input 显式拒（设计档 §2.2 upload 行的「点名实拿到的 tag ∥ type」）：只比 tag 拦不住
  // `<input type="text">`——它会漏到 `DOM.setFileInputFiles` 手里，交回一句浏览器原始 CDP 错。
  if (tag && (tag.tag !== "INPUT" || tag.type !== "file")) {
    throw h.pageError(`upload requires a file input — ${args.ref} "${entry.name}" is <${tag.tag.toLowerCase()}${tag.type ? ` type="${tag.type}"` : ""}>`)
  }
  await h.call("DOM.setFileInputFiles", { files, nodeId: found.nodeId })
  return `[upload] ${args.ref} "${entry.name}" ← ${files.length} file(s): ${files.join(", ")}`
}

/** 页侧 tag+type 读表达式（upload 的门前置——`<input type="text">` 也是 INPUT，只比 tag 拦不住）。 */
function tagExpression(selector) {
  return `${mark("upload-tag")}(function () {
  var el = document.querySelector(${JSON.stringify(selector)})
  return el ? { tag: el.tagName, type: (el.getAttribute("type") || "").toLowerCase() } : null
})()`
}

/** 表单动作分发表（会话档并入总表——§13「对齐（形）」）。 */
export const FORM_ACTIONS = { select: actSelect, upload: actUpload }