/**
 * browser/page-logs.mjs — 页内可观测面：console 日志环 ∥ 网络请求日志环 ∥ dialog 自动兜底
 * （BROWSER-TOOL.md §2.2 console / network 行 ∥ §6 KD-32 / KD-33 —— 批 #275）。
 *
 * 两条环都是**会话级**收集：订阅走会话的 CDP 连接（`cdp.on` 多订阅者安全），会话重开即复位
 * （与 `state.net` 同拍——跨会话的旧日志不得冒充新会话的事实）。环上限 500 条（丢最旧——可观测面
 * 不承诺全量，承诺「最近的看得见」）。
 *
 * dialog（KD-32）：页面弹 `alert` / `confirm` / `prompt` 会阻塞页面主线程等一个没有人能给的回应——
 * 后续一切 evaluate / wait 悬挂到动作预算到点。兜底 = 订阅 `Page.javascriptDialogOpening` ⇒ 记一条
 * 计数 ⇒ 立刻 `Page.handleJavaScriptDialog({ accept: false })`（保守关闭：alert ⇒ 取消语义、prompt ⇒
 * 空值——页面看到的就是「用户点了取消」）。计数由 `session.mjs` 的 runSerial 在动作前后取差 ⇒ 该动作
 * 回执尾行注记（模型因此知道「刚才有一次 dialog 被关了」，不会把取消后的页面态当成原生状态）。
 * **不做对话框的人工应答面**——那要求一个跨动作的暂停/恢复机制（§9 已裁不做动作级暂停）。
 *
 * 网络环的归并键 = CDP `requestId`（三个事件都携它）：requestWillBeSent 建档 ∥ responseReceived 补
 * 状态行 ∥ loadingFinished ∥ loadingFailed 收口。inflight 计数仍归 session.mjs（wait 谓词面），
 * 本档只多存一份日志形——两读一源（事件流），不再各订一份。
 *
 * 回执文法与上限同族（N-BT3）：正文 ≤8000 字符 + 截断标记；超限时报的是**最新的一段**（`newestWindow`
 * ——从最新往回收集能放得下的连续段，编号取环内真号）。不从头部取：环丢的是最旧的，而人要看的
 * 永远是刚发生的那几件——从头部截会把它们全部挡在门外。
 * 免审（§3.1）：console ∥ network 是纯读观测面；回执内容按不可信外部数据处理（N-BT2——来源标注在首行）。
 */

const LOG_RING_MAX = 500
const MAX_RECEIPT_CHARS = 8_000

const state = {
  console: [],       // { at, level, text, url, line }
  network: [],       // { id, url, method, resourceType, status, mimeType, failed, errorText, bytesReceived, startedAt, endedAt }
  dialogs: 0,        // 会话开启以来的累计数（runSerial 取差 —— 动作期内新弹了几次）
  attached: null,    // 已订阅的连接
  detach: [],        // 该连接的退订函数（reset 时逐个调——见 attach 头注）
}

function pushRing(ring, entry) {
  ring.push(entry)
  if (ring.length > LOG_RING_MAX) ring.splice(0, ring.length - LOG_RING_MAX)
}

/** CDP RemoteObject 列表 → 可读文本（string 直取；对象取 value ∥ description——不 stringify 整个 preview）。 */
function argText(args) {
  const parts = []
  for (const a of args ?? []) {
    if (a?.type === "string" && typeof a.value === "string") parts.push(a.value)
    else if (a?.value !== undefined) parts.push(String(a.value))
    else if (a?.description !== undefined) parts.push(String(a.description))
    else parts.push(a?.type ?? "?")
  }
  return parts.join(" ")
}

/** 可观测面单例（会话句柄面消费——动作模块之间不互相 import，DAG 单向）。 */
export const pageLogs = {
  /** 会话复位单点（开启 ∥ failSession ∥ close 共用）：环与计数全清，**并退订旧连接**。
   *  退订不可省：`failSession` 后、新连接建立前那个窗口里，旧连接的缓冲事件仍可能送到——不退订就会把
   *  上一条会话的事件记到「本会话」名下（与本条自己的「重开即清」相反）。 */
  reset() {
    for (const off of state.detach) {
      try { off() } catch { /* 连接已断——退订本身失败无后果 */ }
    }
    state.detach = []
    state.attached = null
    state.console = []
    state.network = []
    state.dialogs = 0
  },

  dialogCount() {
    return state.dialogs
  },

  /** 订阅事件面（会话开启后调用一次；连接断后监听器随连接消失——复位再开时重订阅）。 */
  attach(cdp) {
    if (state.attached === cdp) return
    state.attached = cdp
    const sub = (method, handler) => state.detach.push(cdp.on(method, handler))

    sub("Runtime.consoleAPICalled", (p) => {
      pushRing(state.console, {
        at: Date.now(),
        level: String(p?.type ?? "log"),
        text: argText(p?.args),
        url: p?.stackTrace?.callFrames?.[0]?.url ?? null,
        line: p?.stackTrace?.callFrames?.[0]?.lineNumber ?? null,
      })
    })

    sub("Log.entryAdded", (p) => {
      const e = p?.entry
      if (!e) return
      pushRing(state.console, {
        at: Date.now(),
        level: `${e.source ?? "browser"}/${e.level ?? "info"}`,
        text: String(e.text ?? ""),
        url: e.url ?? null,
        line: e.lineNumber ?? null,
      })
    })

    sub("Network.requestWillBeSent", (p) => {
      pushRing(state.network, {
        id: String(p?.requestId ?? ""),
        url: p?.request?.url ?? "",
        method: p?.request?.method ?? "",
        resourceType: p?.type ?? "",
        status: null,
        mimeType: null,
        failed: false,
        errorText: null,
        bytesReceived: null,
        startedAt: Date.now(),
        endedAt: null,
      })
    })

    sub("Network.responseReceived", (p) => {
      const entry = state.network.find((e) => e.id === String(p?.requestId ?? ""))
      if (!entry) return
      entry.status = p?.response?.status ?? entry.status
      entry.mimeType = p?.response?.mimeType ?? null
    })

    sub("Network.loadingFinished", (p) => {
      const entry = state.network.find((e) => e.id === String(p?.requestId ?? ""))
      if (!entry) return
      entry.bytesReceived = p?.encodedDataLength ?? null
      entry.endedAt = Date.now()
    })

    sub("Network.loadingFailed", (p) => {
      const entry = state.network.find((e) => e.id === String(p?.requestId ?? ""))
      if (!entry) return
      entry.failed = true
      entry.errorText = String(p?.errorText ?? "failed")
      entry.endedAt = Date.now()
    })

    sub("Page.javascriptDialogOpening", (p) => {
      state.dialogs += 1
      // 保守关闭（KD-32）：accept:false —— 页面看到「取消」。命令失败（会话已断 ∥ dialog 已被处理）不抛：
      // 兜底本身不得成为新的失败源。
      cdp.call("Page.handleJavaScriptDialog", { accept: false }).catch(() => {})
      void p
    })
  },
}

/** 一条 console 的行形（`<level> <text> (<url>:<line>)`）。 */
function consoleLine(e) {
  const where = e.url ? ` (${e.url}${e.line != null ? `:${e.line}` : ""})` : ""
  return `${e.level} ${e.text}${where}`
}

/**
 * 从**最新**往回收集能放得下的连续段（返回索引升序的数组）。
 * 为何不从头部取：环封在 500 条、丢的是最旧的，而人要看的永远是**刚发生的那几件**——
 * 从头部取会把它们全部截在门外（实测：500 条在册时从头部只能看到最早 195 条，最新的 r519 不在回执里）。
 * 编号取环内真号（不从 0 重编）⇒ `detail` 的 `index` 与 `list` 看到的编号永远对得上。
 */
function newestWindow(entries, lineOf) {
  const keep = []
  let used = 0
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const line = lineOf(entries[i], i)
    const next = used === 0 ? line.length : used + 1 + line.length
    if (next > MAX_RECEIPT_CHARS) break
    keep.push(i)
    used = next
  }
  return keep.reverse()
}

/** 一条网络请求的行形（`#<idx> <METHOD> <status|failed|pending> <type> <ms> <url>`）。
 *  failed 行带因由（头 60 字符）——不带的话一条失败请求看起来像一条普通的 failed，而「为什么失败」
 *  正是读这行的人要的东西；收口事件被环上限挤掉、errorText 未记下时至少说「未记下」。 */
function networkLine(e, idx) {
  const reason = e.errorText ? ` (${String(e.errorText).slice(0, 60)})` : e.failed ? " (reason not recorded)" : ""
  const stateText = e.failed ? `failed${reason}` : e.status !== null ? String(e.status) : "pending"
  const ms = e.startedAt && e.endedAt ? `${e.endedAt - e.startedAt}ms` : ""
  return `#${idx} ${e.method} ${stateText}${e.resourceType ? ` ${e.resourceType}` : ""}${ms ? ` ${ms}` : ""} ${e.url}`
}

/** console / network 两动作（§2.2）：纯读观测面 —— 免审（§3.1）。
 *  导出键 = 动作名本身（会话档的 `ACTION_TABLE` 直接 spread 本表——键名不是动作名就路由不到）。 */
export const OBSERVABILITY_ACTIONS = {
  async console(_args, _ctx, _h) {
    const entries = state.console
    const header = `[console] ${entries.length} entr${entries.length === 1 ? "y" : "ies"} (this session — reset on reopen)`
    if (entries.length === 0) return `${header}\n(no console output collected yet)`
    const keep = newestWindow(entries, consoleLine)
    const shown = keep.map((i) => consoleLine(entries[i], i))
    const text = `${header}\n${shown.join("\n")}`
    if (keep.length < entries.length) {
      return `${text}\n[truncated: showing the newest ${keep.length} of ${entries.length} — clear the log or narrow what the page logs]`
    }
    return text
  },

  async network(args, _ctx, _h) {
    const op = String(args?.op ?? "list")
    if (!["list", "detail", "clear"].includes(op)) {
      throw new Error(`unknown network op "${op}" — ops: list, detail, clear`)
    }
    if (op === "clear") {
      const n = state.network.length
      state.network = []
      return `[network clear] ${n} request(s) removed (this session's log)`
    }
    if (op === "detail") {
      const idx = Number(args?.index)
      if (!Number.isInteger(idx) || idx < 0 || idx >= state.network.length) {
        throw new Error(`network detail requires an index within the current log (0-${Math.max(0, state.network.length - 1)}; run network op=list for the indexed listing)`)
      }
      return `[network detail #${idx}] ${JSON.stringify(state.network[idx], null, 2)}`
    }
    const header = `[network] ${state.network.length} request(s) logged (this session — reset on reopen)`
    if (state.network.length === 0) return `${header}\n(no requests collected yet — navigate first)`
    const keep = newestWindow(state.network, networkLine)
    const shown = keep.map((i) => networkLine(state.network[i], i))
    const text = `${header}\n${shown.join("\n")}`
    if (keep.length < state.network.length) {
      return `${text}\n[truncated: showing the newest ${keep.length} of ${state.network.length} — clear the log, then act again]`
    }
    return text
  },
}