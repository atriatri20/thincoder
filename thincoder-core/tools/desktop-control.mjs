/**
 * desktop-control.mjs — 桌面控制工具（台账 #278 鼠标面 ∥ #279 键盘面 · 2026-12-15 用户裁定）。
 *
 * 用户裁定的原话：「我就是要演示的时候帅一下，别的慢慢来，先有这个，再研究怎么做
 * 安全了，别一开始就为了安全，损失功能。」⇒ **纯视觉坐标点击 + 键盘输入先行，安全机制后研。**
 *
 * 这是什么：对着当前屏幕（多模态模型先用 `screen_capture` 看到画面）给出一个物理像素坐标，
 * 把光标移过去、按下、松开——操作任何 GUI 元素，无需该元素有 API、CLI 或 DOM。键盘面同族：
 * 往焦点窗口打字、发快捷键、把窗口提到前台——**不依赖目标窗口有无输入句柄**。这是 browser
 * （DOM 级）与 bash（命令行）都够不到的那第三只手：任意桌面软件。
 *
 * 典型闭环（演示用）：
 *   1. `screen_capture` → 看到当前界面（含目标按钮/输入框的像素位置）
 *   2. `desktop_control { action:"click", x, y }` → 移过去点下去；`{ action:"type", text }` → 打字
 *   3. `screen_capture` → 回读，确认生效
 *
 * 能力门与 `screen_capture` / `read_image` 同门（`specForModel(model).multimodal`）：
 * 坐标是人（或多模态模型看图）定的，没有图就无从定位——非视觉模型不挂本工具。
 *
 * 平台：**仅 Windows**。
 * - 鼠标：win32 走 user32 `SetCursorPos` + `mouse_event`（实测 `SetProcessDPIAware()` 后
 *   `SetCursorPos(600,400)` 回读精确 600,400，与 `screen_capture` 的 `CopyFromScreen`
 *   同一物理像素坐标系 ⇒ 截图上量到的坐标可直接喂进来）。
 * - 拖拽（#285 `drag`）：走 `SendInput` 的 `MOUSEEVENTF_MOVE|ABSOLUTE|VIRTUALDESK`（同一 PowerShell 进程内
 *   完成按下 → steps 步插值 → 松开）——`SetCursorPos` 生成的移动 Win11 画图不认（down/move/up
 *   实测只画出起点一个点，画不出线）。
 * - 键盘：win32 走 user32 `SendInput`（#279 实测：记事本 type "AB123" → Ctrl+A → Ctrl+C →
 *   剪贴板回读 `AB123` 精确命中；CJK 走 `KEYEVENTF_UNICODE` scan 通道，不经键盘布局）。
 * linux（xdotool）/ darwin（cliclick）未实现——遇到显式拒，不猜命令。
 *
 * 参数：
 * - action（必填）：鼠标 move ∥ click ∥ double ∥ right ∥ middle ∥ down ∥ up ∥ scroll ∥ drag（从 x,y 拖到 toX,toY）；
 *   键盘 type（输文字）∥ key（单键）∥ hotkey（组合键）∥ focus（按标题提窗口到前台）。
 * - x / y：**鼠标动作必填**（物理像素坐标，虚拟桌面原点；多屏左侧/上方可为负）；drag 时是按下点。
 * - toX / toY（drag 必填）：拖拽终点坐标（物理像素）。
 * - steps（drag 可选，默认 10，钳 2–50）：中间移动步数。
 * - clicks（可选，默认 1）：`double` 强制 2，其余鼠标动作用它调单击重复次数。
 * - amount（可选，默认 1，scroll 专用）：滚轮格数，正 = 上滚、负 = 下滚。
 * - text（type 专用，必填）：要输入的文本，1–2000 字符（换行按 Enter 键发：\n ∥ \r\n 折为一个；制表符会被目标控件消费）。
 * - key（key ∥ hotkey 专用，必填）：键名——字母数字单字符 ∥ Enter ∥ Tab ∥ Escape ∥ Backspace ∥
 *   Delete ∥ Insert ∥ Home ∥ End ∥ PageUp ∥ PageDown ∥ 方向键 ∥ F1–F12。
 * - modifiers（hotkey 可选）：修饰键数组，元素 ∈ Ctrl ∥ Alt ∥ Shift ∥ Meta，≤4 个。
 * - window（focus 专用，必填）：窗口标题匹配（`FindWindowW` 精确匹配，Unicode；失配时降级为
 *   标题子串匹配（多处命中 AMBIGUOUS 拒），台账 #281——解决未保存标记 `*` 打崩精确匹配的问题）。
 * - verify（可选，默认 false）：动作成功执行后自动附一张全屏回读图（复用 `screenCaptureTool`
 *   的既有执行体，零重复实现）——回执变 `{ text, images }` JSON 走多模态注入链，一个调用
 *   闭环「动作 + 看图」。不挂 verify 时回执仍是纯文本确认行。回读失败不改判动作成败
 *   （动作已经发生了），失败原因附在 text 尾部如实上报。`null` 按类型门拒（null 不是布尔也不是
 *   未传）——与 screen_capture 的 `region` 不同口径（region 有显式 `!== null` 豁免）。
 *
 * 安全注记（**本批有意不做**，按用户裁定「安全后研」）：
 * - 无审批闸——每个动作都直接执行，不弹确认。这是演示件的取舍：功能先行。
 * - 无坐标预检——不判断 (x,y) 是否命中危险控件（删除/发送/支付）；坐标由调用方（模型看图）负责。
 * - 无撤销——点下去/敲进去就是真的，不可回滚。
 * 这些缺口是**已知且有意**的，不是漏写；真要收安全面另起一批（见台账 #278 / #279）。
 */

import { execFileSync } from "node:child_process"
import { resolvePowerShellHost, POWERSHELL_FALLBACK } from "../ps-host.mjs"
import { specForModel } from "../model-specs.mjs"
import { DESC } from "./shared.mjs"
import { screenCaptureTool } from "./screen-capture.mjs"

/** 动作全集（鼠标九 + 键盘四）——工具 schema enum 与校验共用同一数组（单源）。 */
export const ACTIONS = [
  "move", "click", "double", "right", "middle", "down", "up", "scroll", "drag",
  "type", "key", "hotkey", "focus",
]

/** 键名 → 虚拟键码（winuser.h）。字母数字用单字符，特殊键名查此表——查不到显式拒，不猜码。 */
const VK = {
  enter: 0x0d, tab: 0x09, escape: 0x1b, backspace: 0x08, delete: 0x2e,
  insert: 0x2d, home: 0x24, end: 0x23, pageup: 0x21, pagedown: 0x22,
  left: 0x25, up: 0x26, right: 0x27, down: 0x28,
  f1: 0x70, f2: 0x71, f3: 0x72, f4: 0x73, f5: 0x74, f6: 0x75,
  f7: 0x76, f8: 0x77, f9: 0x78, f10: 0x79, f11: 0x7a, f12: 0x7b,
}
/** 修饰键名 → 虚拟键码。 */
const MOD_VK = { ctrl: 0x11, alt: 0x12, shift: 0x10, meta: 0x5b }

/** 鼠标动作表（SetCursorPos 通道）——`drag` 不走 `mouseScript`（走 `dragScript` / SendInput）；
 *  `actionCommand` 先判 `action === "drag"`，所以它不在本表里。 */
const MOUSE_ACTIONS = ["move", "click", "double", "right", "middle", "down", "up", "scroll"]
/** 键盘动作集（焦点链与焦点诊断的判据）。 */
const KEYBOARD_ACTIONS = new Set(["type", "key", "hotkey"])
/** 鼠标点击族（含 #285 drag）——把焦点给了光标下的窗口；#282 起不再清空 lastFocus，改从回执的 fg 武装新目标。 */
const MOUSE_FOCUS_CHANGERS = new Set(["click", "double", "right", "middle", "down", "up", "drag"])
const MAX_TEXT = 2000
/** 换行 settle（毫秒，台账 #284）：Enter 后连发后续字符会赛跑（无等待 4 轮 2 错；C5/C10/B10 各 4/4 过）——
 *  单源：TypeString 的 Sleep 与 execute 的 timeout 预算都用它（评审 #3）。 */
const NEWLINE_SETTLE_MS = 10

/** 最近一次焦点目标（窗口句柄 + class）——#281 焦点链；#282 起以 HWND 为身份（同 class 多窗口不再错挑）。
 *  focus 与鼠标点击族（click ∥ double ∥ right ∥ middle ∥ down ∥ up ∥ drag）都会更新它；键盘动作在发键的
 *  同一次 PowerShell 调用内先重附它（HWND 仍有效就按 HWND，失效再按 class 兜底）。
 *  模块级：进程内共享。VSC 多会话同宿主时 A 会话的目标可能被 B 会话的键盘动作重附——
 *  已知局限，收多会话隔离时改判（每会话一份）。 */
let lastFocus = null

/** 焦点目标的 HWND 字面量（纯数字串才放行，否则 0 ⇒ 脚本走 class 兜底）。 */
function hwndLiteral(v) {
  const s = String(v ?? "").trim()
  return /^\d+$/.test(s) ? s : "0"
}

/** 进程内串行队列（台账 #282）：dispatch 相位二把 readonly 工具放进并发批（Promise.all）——
 *  桌面是单份共享资源，并发的 desktop_control 若交错会让 lastFocus 的读写乱序。用一条
 *  promise 链把 execute 体按调用序串起来（只影响本工具，不动 dispatch 的批规则）。 */
let serialTail = Promise.resolve()
function serialize(task) {
  const run = serialTail.then(task, task)
  serialTail = run.then(() => {}, () => {})
  return run
}

/** 文本 → base64（UTF-16LE）。经 base64 通道进 PowerShell：文本内容永不参与 PS 解析——
 *  引号、$、反斜杠一律绊不倒（台账 #281 根因：csString 的 \" 转义在 PS 双引号串里不是
 *  转义而是「反斜杠 + 串终止」，含引号文本必 ParserError；base64 通道让这类错从根上消失）。 */
function b64(s) {
  return Buffer.from(s ?? "", "utf16le").toString("base64")
}

/**
 * win32 动作命令。导出供测试断言命令形（与 screen_capture 的 captureCommand 同形）。
 *
 * 鼠标：`SetCursorPos` + `mouse_event`（标志位见函数内）∥ `SetProcessDPIAware` 声明本进程懂
 * 高 DPI——**关键**：不声明则 Windows 对进程做 DPI 虚拟化，坐标被缩放、与物理像素截图对不上。
 * 键盘：`SendInput`（type 走 `KEYEVENTF_UNICODE` scan 通道，CJK 免键盘布局；key/hotkey 走 vk 通道）。
 * 每次调用起新 PowerShell 进程 ⇒ 每次动作都是全新的 attach-thread 焦点尝试，进程间无状态残留。
 *
 * 前置焦点（台账 #281 ∥ #282）：focus / 点击族解析出的目标（HWND + class）随动作链带进键盘动作——
 * `SetForegroundWindow` 与 `SendInput` 在**同一 PowerShell 进程**内，窗口被中途抢走时
 * 重附一次再发键，把跨进程焦点漂移收敛到动作内部。
 *
 * @param {string} action — 见 ACTIONS
 * @param {object} o — { x, y, clicks, amount, steps, toX, toY, text, key, modifiers, window, focusClass, focusHwnd }
 * @returns {{file:string,args:string[]}}
 */
export function actionCommand(action, o = {}) {
  if (!ACTIONS.includes(action)) {
    // 错句不自带工具名前缀（台账 #278 评审 #5）：调用点单点加——与 screen_capture 先例同口径。
    throw new Error(`unsupported action "${action}" — expected one of ${ACTIONS.join(", ")}`)
  }

  if (action === "drag") return dragScript(o)
  if (MOUSE_ACTIONS.includes(action)) {
    return mouseScript(action, o)
  }
  if (action === "focus") return focusScript(o)
  if (action === "type") return typeScript(o)
  return keyScript(action, o) // key ∥ hotkey 共用 vk/chord 通道
}

function mouseScript(action, { x, y, clicks = 1, amount = 1 }) {
  if (!Number.isInteger(x) || !Number.isInteger(y)) {
    throw new Error(`x and y must be integers (received ${typeof x}, ${typeof y})`)
  }
  // mouse_event 的标志位（winuser.h）——只列本工具用到的。
  const flags = {
    leftDown: 0x0002, leftUp: 0x0004,
    rightDown: 0x0008, rightUp: 0x0010,
    middleDown: 0x0020, middleUp: 0x0040,
    wheel: 0x0800,
  }
  const lines = [
    'Add-Type @"',
    'using System;',
    'using System.Runtime.InteropServices;',
    'public class DC {',
    '  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);',
    '  [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint data, int buttons, uint extra, IntPtr e);',
    '  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();',
    '  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();',
    '  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassNameW(IntPtr hWnd, System.Text.StringBuilder text, int maxCount);',
    '  public static string FgInfo() { var sb = new System.Text.StringBuilder(256); IntPtr h = GetForegroundWindow(); GetClassNameW(h, sb, 256); return h.ToInt64() + "|" + sb.ToString(); }',
    '}',
    '"@',
    '[void][DC]::SetProcessDPIAware()',
    `[void][DC]::SetCursorPos(${x},${y})`,
  ]

  // 键序（buttonDown + buttonUp）——double 是两次 leftDown+leftUp 连发。
  const down = { left: flags.leftDown, right: flags.rightDown, middle: flags.middleDown }
  const up = { left: flags.leftUp, right: flags.rightUp, middle: flags.middleUp }
  const btn = action === "right" ? "right" : action === "middle" ? "middle" : "left"
  const n = action === "double" ? 2 : Math.max(1, clicks)

  if (action === "move") {
    // 只移不点——SetCursorPos 已在上面执行，此处无键。
  } else if (action === "scroll") {
    // WHEEL_DELTA = 120/格；负滚轮的 wire 形是 32 位补码的无符号表示（`(-120) >>> 0`），
    // 不是置位标志位——用错值方向会反过来。（台账 #278 评审 #1：格数已真生效。）
    const data = (amount * 120) >>> 0
    lines.push(`[DC]::mouse_event(${flags.wheel}, ${data}, 0, 0, [IntPtr]::Zero)`)
  } else if (action === "down") {
    lines.push(`[DC]::mouse_event(${down[btn]}, 0, 0, 0, [IntPtr]::Zero)`)
  } else if (action === "up") {
    lines.push(`[DC]::mouse_event(${up[btn]}, 0, 0, 0, [IntPtr]::Zero)`)
  } else {
    for (let i = 0; i < n; i++) {
      lines.push(`[DC]::mouse_event(${down[btn]}, 0, 0, 0, [IntPtr]::Zero)`)
      lines.push(`[DC]::mouse_event(${up[btn]}, 0, 0, 0, [IntPtr]::Zero)`)
    }
  }
  // #282：鼠标点击族会给光标下的窗口焦点——回执带上「现在的前台窗口」身份（hwnd|class），
  // execute 拿它武装 lastFocus，click→type 链从此有目标可重附（旧法：清空 class ⇒ 无链）。
  // 评审 #1：发完点击先等焦点落定（150ms）再取 FgInfo——否则最后一次 click 可能拿到旧前台。
  const tail = MOUSE_FOCUS_CHANGERS.has(action)
    ? 'Start-Sleep -Milliseconds 150; Write-Output ("CLICK-OK fg=" + [DC]::FgInfo())'
    : 'Write-Output "CLICK-OK"'
  return encode(lines.join("\n") + "\n" + tail)
}

/** #285 拖拽：Win11 画图不认 `SetCursorPos` 生成的移动（down → move → up 只画出起点一个点）——
 *  所以在**一个 PowerShell 进程**内用 `SendInput` 的 `MOUSEEVENTF_MOVE|ABSOLUTE|VIRTUALDESK` 走完
 *  整段拖拽：移到起点 → 左键按下 → steps 步插值移动到终点 → 松开（try/finally 保证松开）。
 *  绝对坐标按**虚拟桌面**归一成 0..65535：`SM_XVIRTUALSCREEN(76)`/`SM_YVIRTUALSCREEN(77)` 取原点
 *  （可为负——左侧副屏）、`SM_CXVIRTUALSCREEN(78)`/`SM_CYVIRTUALSCREEN(79)` 取宽高；
 *  与工具契约的虚拟桌面坐标一致（评审 #1：旧形按主屏归一，负坐标落点全错）。
 *  回执 tail 与点击族同形：`DRAG-OK fg=<hwnd>|<class>`（150ms settle 后取 FgInfo，供 lastFocus 武装）。 */
function dragScript({ x, y, toX, toY, steps = 10 }) {
  if (!Number.isInteger(x) || !Number.isInteger(y)) {
    throw new Error(`x and y must be integers (received ${typeof x}, ${typeof y})`)
  }
  if (!Number.isInteger(toX) || !Number.isInteger(toY)) {
    throw new Error(`toX and toY must be integers (received ${typeof toX}, ${typeof toY})`)
  }
  if (!Number.isInteger(steps)) {
    throw new Error(`steps must be an integer (received ${typeof steps})`)
  }
  const n = Math.min(50, Math.max(2, steps))
  const lines = [
    'Add-Type @"',
    'using System;',
    'using System.Runtime.InteropServices;',
    'public class DD {',
    '  public struct KI { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }',
    '  public struct MI { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }',
    '  public struct HI { public uint uMsg; public ushort wParamL; public ushort wParamH; }',
    '  public struct INPUT { public uint type; public IU u; }',
    '  [StructLayout(LayoutKind.Explicit)]',
    '  public struct IU {',
    '    [FieldOffset(0)] public MI mi;',
    '    [FieldOffset(0)] public KI ki;',
    '    [FieldOffset(0)] public HI hi;',
    '  }',
    '  [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] inputs, int size);',
    '  [DllImport("user32.dll")] static extern int GetSystemMetrics(int n);',
    '  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();',
    '  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();',
    '  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassNameW(IntPtr hWnd, System.Text.StringBuilder text, int maxCount);',
    '  static int Size = Marshal.SizeOf(typeof(INPUT));',
    '  static int VX, VY, VW, VH;',
    '  public static void Init() { VX = GetSystemMetrics(76); VY = GetSystemMetrics(77); VW = GetSystemMetrics(78); VH = GetSystemMetrics(79); }',
    '  static void MoveTo(int x, int y) {',
    '    INPUT i = new INPUT(); i.type = 0;',
    '    i.u.mi.dx = (int)((long)(x - VX) * 65535 / (VW - 1)); i.u.mi.dy = (int)((long)(y - VY) * 65535 / (VH - 1));',
    '    i.u.mi.dwFlags = 0x0001 | 0x8000 | 0x4000;',
    '    uint r = SendInput(1, new INPUT[]{ i }, Size);',
    '    if (r != 1) throw new Exception("SendInput move was not delivered");',
    '  }',
    '  static void Btn(uint f) {',
    '    INPUT i = new INPUT(); i.type = 0; i.u.mi.dwFlags = f;',
    '    uint r = SendInput(1, new INPUT[]{ i }, Size);',
    '    if (r != 1) throw new Exception("SendInput button event was not delivered");',
    '  }',
    '  public static void Drag(int x1, int y1, int x2, int y2, int steps) {',
    '    MoveTo(x1, y1); System.Threading.Thread.Sleep(60);',
    '    Btn(0x0002);',
    '    try {',
    '      System.Threading.Thread.Sleep(60);',
    '      for (int i = 1; i <= steps; i++) {',
    '        int cx = x1 + (int)Math.Round((double)(x2 - x1) * i / steps);',
    '        int cy = y1 + (int)Math.Round((double)(y2 - y1) * i / steps);',
    '        MoveTo(cx, cy); System.Threading.Thread.Sleep(12);',
    '      }',
    '      System.Threading.Thread.Sleep(60);',
    '    } finally { Btn(0x0004); }',
    '  }',
    '  public static string FgInfo() { var sb = new System.Text.StringBuilder(256); IntPtr h = GetForegroundWindow(); GetClassNameW(h, sb, 256); return h.ToInt64() + "|" + sb.ToString(); }',
    '}',
    '"@',
    '[void][DD]::SetProcessDPIAware()',
    '[DD]::Init()',
    `[DD]::Drag(${x}, ${y}, ${toX}, ${toY}, ${n})`,
    'Start-Sleep -Milliseconds 150',
    'Write-Output ("DRAG-OK fg=" + [DD]::FgInfo())',
  ]
  return encode(lines.join("\n"))
}

function typeScript({ text, focusClass, focusHwnd }) {
  if (typeof text !== "string" || text.length === 0) {
    throw new Error(`text is required for type (received ${typeof text})`)
  }
  if (text.length > MAX_TEXT) {
    throw new Error(`text too long: ${text.length} chars (max ${MAX_TEXT})`)
  }
  // KEYEVENTF_UNICODE（0x0004）按下；松开必须置 KEYEVENTF_KEYUP（0x0002）——只置 0x8000
  // 不含 KEYUP，Windows 会把松开当第二次 keydown（台账 #279 评审 #1）。scan 通道带码点，
  // CJK/emoji 免键盘布局转换。
  // 换行（#283）：\n 走 UNICODE 字符通道只是个码点 0x0A，目标控件不把它当换行（实测 203 字符
  // 全挤一行，行 1 列 204）——改为发 VK_RETURN（0x0D，scan 0x1C）的按下 + 松开；\r\n 折成一个换行。
  // 实测混编陷阱：字符事件与 VK Enter 混在同一个 SendInput 数组里顺序会乱（「\n\n空」变成
  // 「空」后落一个换行）——所以**分段发**：字符蓄满一批先 SendInput，再单独发 Enter 的按下+松开。
  // 换行后 settle 10ms（台账 #284）：无等待时连续换行竞态——探针 4 轮 2 轮错位（`\n\n` 丢一个
  // 换行/错落到下一个字后）；C5/C10/B10 各 4/4 通过。不插 `SendKey` 的 40ms（太重）。
  // 每换行 10ms ⇒ exec 超时预算随换行数伸缩（见 execute 的 nlCount / timeoutMs）。
  // 文本经 base64 通道进 PS（台账 #281）：内容永不参与 PS 解析，引号/$/反斜杠绊不倒。
  // INPUT 数组构建在 C# 内完成（台账 #281 实测：PS 侧 New-Object List[DK+INPUT] → ToArray()
  // 对 explicit-layout union 结构体封送为 0 事件；C# 内构建正常——纯 PS 对照探针定性）。
  // 前置焦点（台账 #281）：focus 解析出的 class 随链带入——SendInput 之前在同一 PowerShell
  // 进程内重附目标窗口，窗口被中途抢走时重附再发键（跨进程焦点漂移收敛到动作内部）。
  const lines = [
    'Add-Type @"',
    'using System;',
    'using System.Runtime.InteropServices;',
    'public class DK {',
    '  public struct KI { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }',
    '  public struct MI { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }',
    '  public struct HI { public uint uMsg; public ushort wParamL; public ushort wParamH; }',
    '  public struct INPUT { public uint type; public IU u; }',
    '  [StructLayout(LayoutKind.Explicit)]',
    '  public struct IU {',
    '    [FieldOffset(0)] public KI ki;',
    '    [FieldOffset(0)] public MI mi;',
    '    [FieldOffset(0)] public HI hi;',
    '  }',
    '  [DllImport("user32.dll")] public static extern uint SendInput(uint n, INPUT[] inputs, int size);',
    '  static int Size = Marshal.SizeOf(typeof(INPUT));',
    '  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowW(string cls, string title);',
    '  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);',
    '  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();',
    '  public static IntPtr FindByClass(string cls) { return FindWindowW(cls, null); }',
    '  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);',
    '  public static uint TypeString(string text) {',
    '    var arr = new System.Collections.Generic.List<INPUT>();',
    '    uint sent = 0; int expected = 0;',
    '    for (int k = 0; k < text.Length; k++) {',
    '      char ch = text[k];',
    '      if (ch == (char)13 && k + 1 < text.Length && text[k + 1] == (char)10) continue;',
    '      if (ch == (char)13 || ch == (char)10) {',
    '        if (arr.Count > 0) { sent += SendInput((uint)arr.Count, arr.ToArray(), Size); arr.Clear(); }',
    '        INPUT d = new INPUT(); d.type = 1; d.u.ki.wVk = 0x0D; d.u.ki.wScan = 0x1C; d.u.ki.dwFlags = 0;',
    '        INPUT u = new INPUT(); u.type = 1; u.u.ki.wVk = 0x0D; u.u.ki.wScan = 0x1C; u.u.ki.dwFlags = 0x0002;',
    '        sent += SendInput(2, new INPUT[]{ d, u }, Size);',
    `        System.Threading.Thread.Sleep(${NEWLINE_SETTLE_MS});`,
    '        expected += 2;',
    '        continue;',
    '      }',
    '      INPUT i = new INPUT(); i.type = 1; i.u.ki.wScan = (ushort)ch; i.u.ki.dwFlags = 0x0004; arr.Add(i);',
    '      INPUT j = new INPUT(); j.type = 1; j.u.ki.wScan = (ushort)ch; j.u.ki.dwFlags = 0x0006; arr.Add(j);',
    '      expected += 2;',
    '    }',
    '    if (arr.Count > 0) sent += SendInput((uint)arr.Count, arr.ToArray(), Size);',
    '    if (sent != (uint)expected) throw new Exception("SendInput sent " + sent + "/" + expected + " — key events were not delivered");',
    '    return sent;',
    '  }',
    '}',
    '"@',
    `$text = [System.Text.Encoding]::Unicode.GetString([System.Convert]::FromBase64String("${b64(text)}"))`,
    `$focusClass = [System.Text.Encoding]::Unicode.GetString([System.Convert]::FromBase64String("${b64(focusClass)}"))`,
    `$focusHwnd = [Int64]${hwndLiteral(focusHwnd)}`,
    '$refocus = "none"',
    'if ($focusHwnd -ne 0 -or $focusClass -ne "") {',
    '  $h = [IntPtr]::Zero',
    '  if ($focusHwnd -ne 0 -and [DK]::IsWindow([IntPtr]$focusHwnd)) { $h = [IntPtr]$focusHwnd }',
    '  elseif ($focusClass -ne "") { $h = [DK]::FindByClass($focusClass) }',
    '  if ($h -eq [IntPtr]::Zero) { $refocus = "miss" }',
    '  else { [void][DK]::SetForegroundWindow($h); Start-Sleep -Milliseconds 200; if ([DK]::GetForegroundWindow() -eq $h) { $refocus = "ok" } else { $refocus = "denied" } }',
    '}',
    '$fg = [DK]::GetForegroundWindow()',
    '$r = [DK]::TypeString($text)',
    '$fgAfter = [DK]::GetForegroundWindow()',
    'Write-Output ("TYPE-OK foreground=0x{0:X} sent={1} fgAfter=0x{2:X} refocus={3}" -f $fg.ToInt64(), $r, $fgAfter.ToInt64(), $refocus)',
  ]
  return encode(lines.join("\n"))
}

function keyScript(action, { key, modifiers, focusClass, focusHwnd }) {
  const vk = resolveKey(key, "key")
  if (action === "key") {
    return vkScript(`$fg = [DK2]::GetForegroundWindow(); [void][DK2]::SendKey([uint16]${vk}); $fgAfter = [DK2]::GetForegroundWindow(); Write-Output ("KEY-OK foreground=0x{0:X} sent=1 fgAfter=0x{1:X} refocus={2}" -f $fg.ToInt64(), $fgAfter.ToInt64(), $refocus)`, focusClass, focusHwnd)
  }
  // hotkey：修饰键先全部按下 → 目标键按下 → 目标键松开 → 修饰键逆序松开（标准 chord 序）。
  if (!Array.isArray(modifiers) || modifiers.length === 0 || modifiers.length > 4) {
    throw new Error(`modifiers must be an array of 1-4 names (received ${Array.isArray(modifiers) ? modifiers.length : typeof modifiers})`)
  }
  const mods = modifiers.map((m) => {
    const v = MOD_VK[String(m).toLowerCase()]
    if (v === undefined) throw new Error(`unknown modifier "${m}" — expected one of ${Object.keys(MOD_VK).join(", ")}`)
    return v
  })
  // params uint[]：PowerShell 调用点直传逗号列表（`SendChord(65, 17)`）——数组字面量
  // `new uint[]{…}` 在 5.1 的表达式语法里非法（#279 探针实测）。
  return vkScript(`$fg = [DK2]::GetForegroundWindow(); [void][DK2]::SendChord([uint16]${vk}, ${mods.join(", ")}); $fgAfter = [DK2]::GetForegroundWindow(); Write-Output ("CHORD-OK foreground=0x{0:X} sent=1 fgAfter=0x{1:X} refocus={2}" -f $fg.ToInt64(), $fgAfter.ToInt64(), $refocus)`, focusClass, focusHwnd)
}

/** key ∥ hotkey 共用的 vk 通道脚本骨架：INPUT 结构 + SendKey(ushort) + SendChord(ushort, params uint[])。
 *  focusHwnd / focusClass 任一非空时先在同一进程内重附目标窗口（#282 起 HWND 优先、class 兜底），$refocus 报告重附结果。 */
function vkScript(call, focusClass, focusHwnd) {
  const lines = [
    'Add-Type @"',
    'using System;',
    'using System.Runtime.InteropServices;',
    'using System.Threading;',
    'public class DK2 {',
    '  public struct KI { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }',
    '  public struct MI { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }',
    '  public struct HI { public uint uMsg; public ushort wParamL; public ushort wParamH; }',
    '  public struct INPUT { public uint type; public IU u; }',
    '  [StructLayout(LayoutKind.Explicit)]',
    '  public struct IU {',
    '    [FieldOffset(0)] public KI ki;',
    '    [FieldOffset(0)] public MI mi;',
    '    [FieldOffset(0)] public HI hi;',
    '  }',
    '  [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] inputs, int size);',
    '  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowW(string cls, string title);',
    '  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);',
    '  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();',
    '  public static IntPtr FindByClass(string cls) { return FindWindowW(cls, null); }',
    '  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);',
    '  static int Size = Marshal.SizeOf(typeof(INPUT));',
    '  static uint Send(ushort vk, uint flags) {',
    '    INPUT i = new INPUT(); i.type = 1; i.u.ki.wVk = vk; i.u.ki.dwFlags = flags;',
    '    uint r = SendInput(1, new INPUT[]{ i }, Size);',
    '    if (r != 1) throw new Exception("SendInput returned " + r + " (expected 1) — key event was not delivered");',
    '    return r;',
    '  }',
    '  public static void SendKey(ushort vk) {',
    '    Send(vk, 0); Thread.Sleep(40); Send(vk, 0x0002);',
    '  }',
    '  public static void SendChord(ushort vk, params uint[] mods) {',
    '    for (int i = 0; i < mods.Length; i++) Send((ushort)mods[i], 0);',
    '    Send(vk, 0); Thread.Sleep(40);',
    '    Send(vk, 0x0002);',
    '    for (int i = mods.Length - 1; i >= 0; i--) Send((ushort)mods[i], 0x0002);',
    '  }',
    '}',
    '"@',
    `$focusClass = [System.Text.Encoding]::Unicode.GetString([System.Convert]::FromBase64String("${b64(focusClass)}"))`,
    `$focusHwnd = [Int64]${hwndLiteral(focusHwnd)}`,
    '$refocus = "none"',
    'if ($focusHwnd -ne 0 -or $focusClass -ne "") {',
    '  $h = [IntPtr]::Zero',
    '  if ($focusHwnd -ne 0 -and [DK2]::IsWindow([IntPtr]$focusHwnd)) { $h = [IntPtr]$focusHwnd }',
    '  elseif ($focusClass -ne "") { $h = [DK2]::FindByClass($focusClass) }',
    '  if ($h -eq [IntPtr]::Zero) { $refocus = "miss" }',
    '  else { [void][DK2]::SetForegroundWindow($h); Start-Sleep -Milliseconds 200; if ([DK2]::GetForegroundWindow() -eq $h) { $refocus = "ok" } else { $refocus = "denied" } }',
    '}',
    call,
  ]
  return encode(lines.join("\n"))
}

function focusScript({ window }) {
  if (typeof window !== "string" || window.length === 0) {
    throw new Error(`window title is required for focus (received ${typeof window})`)
  }
  // FindWindowW 精确标题匹配；attach-thread 是「从后台窗口置前台」的标准手法
  //（前台窗口的线程与目标窗口线程互 attach 后 SetForegroundWindow 才不被系统拒）。
  // 标题带未保存标记（记事本 `*`）时精确匹配必失配——FALLBACK 支（台账 #281）降级为
  // 「标题子串匹配（多处命中 AMBIGUOUS 拒）」，让调用方能拿到 class 继续链式打字。
  const lines = [
    'Add-Type @"',
    'using System;',
    'using System.Text;',
    'using System.Threading;',
    'using System.Runtime.InteropServices;',
    'public class DF {',
    '  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowW(string cls, string title);',
    '  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);',
    '  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();',
    '  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);',
    '  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();',
    '  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool attach);',
    '  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowTextW(IntPtr hWnd, StringBuilder text, int maxCount);',
    '  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassNameW(IntPtr hWnd, StringBuilder text, int maxCount);',
    '  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hWnd);',
    '  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);',
    '  [DllImport("user32.dll")] static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);',
    '  public static string Focus(string title) {',
    '    IntPtr h = FindWindowW(null, title);',
    '    if (h == IntPtr.Zero) return "NOTFOUND";',
    '    IntPtr fg = GetForegroundWindow();',
    '    if (fg.ToInt64() != 0) {',
    '      uint fgPid;',
    '      uint fgTid = GetWindowThreadProcessId(fg, out fgPid);',
    '      uint selfTid = GetCurrentThreadId();',
    '      AttachThreadInput(selfTid, fgTid, true);',
    '      SetForegroundWindow(h);',
    '      AttachThreadInput(selfTid, fgTid, false);',
    '    } else { SetForegroundWindow(h); }',
    '    Thread.Sleep(250);',
    '    if (GetForegroundWindow() != h) return "DENIED";',
    '    var sb = new StringBuilder(256);',
    '    GetClassNameW(h, sb, 256);',
    '    return "FOCUSED|" + sb.ToString() + "|" + h.ToInt64();',
    '  }',
    '  public static string Fallback(string title) {',
    '    var sb = new StringBuilder(256);',
    '    var hits = new System.Collections.Generic.List<IntPtr>();',
    '    EnumWindows(delegate(IntPtr h, IntPtr l) {',
    '      if (!IsWindowVisible(h)) return true;',
    '      sb.Clear(); GetWindowTextW(h, sb, 256);',
    '      string t = sb.ToString();',
    '      if (t.Length == 0) return true;',
    '      if (t.IndexOf(title, StringComparison.OrdinalIgnoreCase) >= 0) hits.Add(h);',
    '      return true;',
    '    }, IntPtr.Zero);',
    '    if (hits.Count == 0) return "NOTFOUND";',
    '    if (hits.Count > 1) return "AMBIGUOUS";',
    '    IntPtr tgt = hits[0];',
    '    IntPtr fg = GetForegroundWindow();',
    '    if (fg.ToInt64() != 0) {',
    '      uint fgPid;',
    '      uint fgTid = GetWindowThreadProcessId(fg, out fgPid);',
    '      uint selfTid = GetCurrentThreadId();',
    '      AttachThreadInput(selfTid, fgTid, true);',
    '      SetForegroundWindow(tgt);',
    '      AttachThreadInput(selfTid, fgTid, false);',
    '    } else { SetForegroundWindow(tgt); }',
    '    Thread.Sleep(250);',
    '    if (GetForegroundWindow() != tgt) return "DENIED";',
    '    sb.Clear(); GetClassNameW(tgt, sb, 256);',
    '    return "FOCUSED|" + sb.ToString() + "|" + tgt.ToInt64();',
    '  }',
    '}',
    '"@',
    `$title = [System.Text.Encoding]::Unicode.GetString([System.Convert]::FromBase64String("${b64(window)}"))`,
    '$r = [DF]::Focus($title)',
    'if ($r -eq "NOTFOUND") { $r = [DF]::Fallback($title) }',
    'if ($r -ne "FOCUSED" -and -not $r.StartsWith("FOCUSED|")) { throw ("focus " + $r + ": " + $title) }',
    '$class = ""',
    '$hwnd = ""',
    'if ($r.Contains("|")) { $parts = $r.Split("|"); $class = $parts[1]; if ($parts.Length -gt 2) { $hwnd = $parts[2] } }',
    'Write-Output ("FOCUS-OK|" + $hwnd + "|" + $class)',
  ]
  return encode(lines.join("\n"))
}

/** 键名 → vk：单字符（字母数字）直取码点；特殊键查 VK 表；查不到显式拒。 */
function resolveKey(key, field) {
  if (typeof key !== "string" || key.length === 0) {
    throw new Error(`${field} is required (received ${typeof key})`)
  }
  if (key.length === 1) {
    const c = key.toLowerCase()
    if (c >= "a" && c <= "z") return c.charCodeAt(0) - 0x20 // 'a' → 0x41
    if (c >= "0" && c <= "9") return key.charCodeAt(0)
    if (key >= "!" && key <= "~") return key.charCodeAt(0) // 符号键直传（scan 通道管不了符号布局，vk 直值是正解）
  }
  const v = VK[key.toLowerCase()]
  if (v === undefined) {
    throw new Error(`unknown key "${key}" — single characters or one of ${Object.keys(VK).join(", ")}`)
  }
  return v
}

/** PowerShell -EncodedCommand 封装（UTF-16LE base64——中文/引号不经命令行码页，宿主走仓内单源）。 */
function encode(ps) {
  // 非终止错误也让脚本停下（评审后自纠）：Add-Type 编译失败之类只写 $Error 而退出 0——
  // 脚本会拿着失败的 $r 继续跑并打出成功标记。Stop 让这类错误变成非零退出，不再伪装成功。
  const host = resolvePowerShellHost({ platform: "win32" }) ?? POWERSHELL_FALLBACK
  const encoded = Buffer.from(`$ErrorActionPreference = 'Stop'\n${ps}`, "utf16le").toString("base64")
  return { file: host, args: ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded] }
}

/**
 * 桌面控制工具：鼠标（光标/点击/滚轮）+ 键盘（打字/单键/组合键/提窗口）——操作任意 GUI。
 */
const desktopControlCore = {
  name: "desktop_control",
  description: DESC("desktop_control"),
  parameters: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: ACTIONS,
        description:
          'The action to perform. Pointer: "move" (reposition only) ∥ "click" (left single) ∥ "double" (left double) ∥ "right" (right single) ∥ "middle" (middle single) ∥ "down" (press and hold) ∥ "up" (release) ∥ "scroll" (wheel) ∥ "drag" (press at (x, y), move to (toX, toY) in steps, release). Keyboard: "type" (text, unicode-safe incl. CJK) ∥ "key" (single key) ∥ "hotkey" (modifier chord) ∥ "focus" (bring a window to foreground by title; exact match first, then a substring fallback that refuses ambiguous multiple matches).',
      },
      x: { type: "integer", description: "Target X coordinate in physical pixels (virtual-desktop origin; may be negative for screens left/above the primary). Required for pointer actions (for drag: the press point)." },
      y: { type: "integer", description: "Target Y coordinate in physical pixels (virtual-desktop origin; may be negative). Required for pointer actions." },
      clicks: { type: "integer", description: 'Number of clicks (default 1; "double" forces 2).' },
      amount: { type: "integer", description: "Scroll amount in wheel notches (scroll action only; positive = up, negative = down; default 1)." },
      toX: { type: "integer", description: "Drag end X coordinate in physical pixels (drag action only; required for drag)." },
      toY: { type: "integer", description: "Drag end Y coordinate in physical pixels (drag action only; required for drag)." },
      steps: { type: "integer", description: "Drag intermediate move steps (drag action only; default 10, clamped 2-50)." },
      text: { type: "string", description: "Text to type (type action only; 1-2000 chars, unicode incl. CJK; newlines are typed as the Enter key)." },
      key: { type: "string", description: 'Key name (key ∥ hotkey actions): single character or Enter ∥ Tab ∥ Escape ∥ Backspace ∥ Delete ∥ Insert ∥ Home ∥ End ∥ PageUp ∥ PageDown ∥ ArrowLeft ∥ ArrowRight ∥ ArrowUp ∥ ArrowDown ∥ F1-F12.' },
      modifiers: { type: "array", items: { type: "string", enum: ["Ctrl", "Alt", "Shift", "Meta"] }, maxItems: 4, description: "Modifier keys held during the target key (hotkey action only; 1-4 names)." },
      window: { type: "string", description: "Window title to bring to foreground (focus action only; exact match first, then a substring fallback; a substring matching multiple windows is refused as AMBIGUOUS; the resolved window is reused by subsequent keyboard actions)." },
      verify: { type: "boolean", description: "Capture the full screen after the action succeeds and attach the image to this result (one call = action + readback). Default false — the receipt stays a plain text line." },
    },
    required: ["action"],
  },
  readonly: true, // 不写文件；但**移动光标、按键**是真实副作用——见下
  // 注意：本工具不改文件系统，`readonly: true` 指它不产生磁盘写；它对**桌面**有真实副作用
  // （移动光标、按键、点击、提窗口）。审批闸按用户裁定本批不接（「安全后研」），故依赖 dispatch 的
  // readonly 分类会放行它——这是**有意的演示件形态**，不是漏配。收安全面时改判。
  multimodal: true, // verify:true 时回执 { text, images } 走注入链；不挂 verify 时回执纯文本——
  // JSON.parse 失败即落普通面（browser 十九个纯文本动作同形，record-results.mjs 的回落注记就是那条先例）

  async execute(args, ctx) {
    // 能力门（第二道，注册闸是第一道）：非视觉模型显式拒——坐标来自看图，没图无从定位。
    const model = ctx?.agent?.provider?.model
    if (model && !specForModel(model).multimodal) {
      throw new Error(
        `Model "${model}" does not support image input — desktop_control needs a vision model to locate on-screen targets. ` +
        `Ask the user to switch to a vision-capable provider.`
      )
    }

    if (process.platform !== "win32") {
      throw new Error(
        `desktop_control: unsupported platform "${process.platform}" — only Windows is implemented. ` +
        `Linux (xdotool) ∥ macOS (cliclick) are not yet wired.`
      )
    }

    const action = args?.action
    let lastForeground = null
    let focusWarn = ""
    let fgHandle = ""
    // 类型错显式拒、缺省只在 undefined 时取 1（台账 #278 评审 #3）——与 screen_capture 对非字符串 region
    // 显式拒同口径：静默折回默认值会把「传错了」说成「按默认做了」。
    if (args?.clicks !== undefined && !Number.isInteger(args.clicks)) {
      throw new Error(`desktop_control: clicks must be an integer (received ${typeof args.clicks})`)
    }
    if (args?.amount !== undefined && !Number.isInteger(args.amount)) {
      throw new Error(`desktop_control: amount must be an integer (received ${typeof args.amount})`)
    }
    if (args?.steps !== undefined && !Number.isInteger(args.steps)) {
      throw new Error(`desktop_control: steps must be an integer (received ${typeof args.steps})`)
    }
    // verify 类型错显式拒（与 clicks/amount 同口径）——且在任何副作用发生之前拒：动作已发生再报参数错等于骗人。
    if (args?.verify !== undefined && typeof args.verify !== "boolean") {
      throw new Error(`desktop_control: verify must be a boolean (received ${typeof args.verify})`)
    }
    const clicks = args?.clicks === undefined ? 1 : args.clicks
    const amount = args?.amount === undefined ? 1 : args.amount
    const steps = args?.steps === undefined ? 10 : args.steps

    // 鼠标动作的坐标必填在 actionCommand 里判（x/y 整数校验）；键盘动作不看 x/y。
    let argv
    try {
      argv = actionCommand(action, {
        x: args?.x, y: args?.y, clicks, amount, steps, toX: args?.toX, toY: args?.toY,
        text: args?.text, key: args?.key, modifiers: args?.modifiers, window: args?.window,
        focusClass: KEYBOARD_ACTIONS.has(action) ? (lastFocus?.cls ?? "") : "",
        focusHwnd: KEYBOARD_ACTIONS.has(action) ? (lastFocus?.hwnd ?? "") : "",
      })
    } catch (e) {
      // 评审 #5：前缀单点加——actionCommand 的错句不再自带 `desktop_control:`。
      throw new Error(`desktop_control: ${e.message}`)
    }

    try {
      // 台账 #284：type 每个换行带 10ms settle（见 TypeString）—— 超时预算随换行数伸缩，
      // 否则上限 2000 字符的纯换行文本会被 10s 固定预算掉。
      const nlCount = action === "type" && typeof args?.text === "string"
        ? (args.text.match(/\r\n|\r|\n/g) || []).length
        : 0
      const timeoutMs = 10_000 + nlCount * (NEWLINE_SETTLE_MS + 5)
      const out = execFileSync(argv.file, argv.args, { stdio: "pipe", timeout: timeoutMs, maxBuffer: 1024 * 1024 }).toString()
      // 成功标记是判据不是装饰（台账 #279 评审 #2）：脚本只在动作真实投递后打标记；
      // 标记缺席 = 键没打出去 / 窗口没提到前台，不得伪装成成功回执。
      const marker = { type: "TYPE-OK", key: "KEY-OK", hotkey: "CHORD-OK", focus: "FOCUS-OK" }[action]
      if (marker && !out.includes(marker)) {
        throw new Error(`action ${action} produced no success marker (${marker}) — the command ran but the action was not confirmed delivered`)
      }
      // 焦点链（台账 #281 ∥ #282）：focus 成功 → 记下 HWND + class，后续键盘动作在发键的
      // 同一次 PowerShell 调用内重附它（HWND 为身份，同 class 多窗口不再错挑）。
      // 鼠标点击族把焦点给了光标下的窗口 → 也从那次点击回执里武装新的焦点目标（click→type 链）。
      if (action === "focus") {
        const m = /FOCUS-OK\|([^|\r\n]*)\|(.*)/.exec(out)
        if (m) lastFocus = { hwnd: (m[1] || "").trim(), cls: (m[2] || "").trim() }
      } else if (MOUSE_FOCUS_CHANGERS.has(action)) {
        const m = /fg=(\d+)\|([^\r\n]*)/.exec(out)
        const hwnd = (m?.[1] || "").trim()
        lastFocus = hwnd && hwnd !== "0" ? { hwnd, cls: (m?.[2] || "").trim() } : null
      }
      // 焦点诊断（台账 #281 P1）：前台窗口句柄在发键前后各记一次——「字打给了谁」从此可判。
      const fg = /foreground=(0x[0-9A-F]+)\b/i.exec(out)?.[1]
      const fgAfter = /fgAfter=(0x[0-9A-F]+)/i.exec(out)?.[1]
      fgHandle = fg || ""
      if (fg && fgAfter && fg !== fgAfter && KEYBOARD_ACTIONS.has(action)) {
        lastForeground = { before: fg, after: fgAfter }
      } else {
        lastForeground = null
      }
      if (/refocus=miss/i.test(out)) {
        focusWarn = "the focus target window was gone — input went to whatever window had focus"
      }
      if (/refocus=denied/i.test(out)) {
        focusWarn = "could not bring the focus target window to the foreground — input went to whatever window had focus"
      }
    } catch (e) {
      // #282：focus 失败必须作废旧目标（半败不能留 stale 的 lastFocus 让下一次键盘动作重附错窗；
      // focusWarn 的「input went to whatever window had focus」也才逐字为真）。
      if (action === "focus") lastFocus = null
      const msg = e.stderr?.toString() || e.message || String(e)
      throw new Error(`desktop_control: command failed — ${msg}`)
    }

    let text = `[desktop_control: ${receipt(action, args)} · ${action}]`
    if (action === "focus" && lastFocus?.cls) {
      text = text.replace(/\]$/, ` · class=${lastFocus.cls}]`)
    }
    // #282：键盘动作回执常带前台窗口句柄——稳定打错窗口时「字打给了谁」也判得出来。
    if (KEYBOARD_ACTIONS.has(action) && fgHandle) {
      text = text.replace(/\]$/, ` · fg=${fgHandle}]`)
    }
    // 评审 #2：警示并进 text 后**继续**走 verify 分支——漂移分支恰是最需要回读判定的一支。
    if (lastForeground && KEYBOARD_ACTIONS.has(action)) {
      text += ` — ⚠ focus drift: input was sent, but the foreground window changed mid-action (before=${lastForeground.before} after=${lastForeground.after}) — it may have landed in the WRONG window; retry with focus first`
    }
    if (focusWarn) {
      text += ` — ⚠ ${focusWarn}`
    }
    if (args?.verify !== true) return text
    // 回读（台账 #280 用户裁定 B）：复用 screenCaptureTool 的既有执行体——视觉闸同门同 ctx，
    // 格式闸 ∥ 15MB 闸 ∥ 暂存名随机段全在那条路径上，零重复实现。
    // 平台守卫（评审 #2）：回读在 Linux/macOS 上必然失败，而那两台机器在上面的平台门已被显式拒——
    // 此守卫是纵深（直接 execute 绕过 schema 校验的路径也拿不到误导性的「回读失败」）。
    if (process.platform !== "win32") {
      return `${text} — verify readback requires Windows (the platform gate above refuses this tool elsewhere); the action itself succeeded, use screen_capture to read back manually`
    }
    try {
      const capture = JSON.parse(await screenCaptureTool.execute({}, ctx))
      // 评审 #3：把屏捕回执的落点（含 PNG 路径 ∥ 字节数）并进 text——模型拿到图也能
      // 拿到它的路径（要再看同一张 ∥ 转给别人 ∥ 复核落盘都靠它）。
      const shotLine = String(capture.text ?? "").replace(/^\[screen_capture:\s*/, "").replace(/\]$/, "").trim()
      return JSON.stringify({
        text: `${text} · verify readback attached — ${shotLine}`,
        images: capture.images,
      })
    } catch (e) {
      // 回读失败不改判动作成败（动作已经发生，截图失败不能把它收回）——如实附上原因，
      // 回执落普通面（非 JSON ⇒ record-results 原样入史），模型可从文字知道回读缺席。
      return `${text} — verify readback FAILED: ${e?.message || String(e)} (the action itself succeeded; use screen_capture to read back manually)`
    }
  },
}

/** 导出面（#282）：execute 经进程内串行队列——桌面是单份共享资源，并发的 desktop_control
 *  调用（dispatch 把 readonly 工具放进并发批）按调用序依次执行，lastFocus 读写不交错。 */
export const desktopControlTool = {
  ...desktopControlCore,
  execute: (args, ctx) => serialize(() => desktopControlCore.execute(args, ctx)),
}

/** 回执一句话——动作 + 关键参数（不含文本内容本身，避免长回执刷屏）。 */
function receipt(action, args) {
  const { x, y } = args || {}
  switch (action) {
    case "move": return `moved to (${x}, ${y})`
    case "click": return `clicked at (${x}, ${y})`
    case "double": return `double-clicked at (${x}, ${y})`
    case "right": return `right-clicked at (${x}, ${y})`
    case "middle": return `middle-clicked at (${x}, ${y})`
    case "down": return `pressed down at (${x}, ${y})`
    case "up": return `released at (${x}, ${y})`
    case "scroll": return `scrolled at (${x}, ${y}) by ${args.amount ?? 1} notch(es)`
    case "drag": return `dragged from (${x}, ${y}) to (${args.toX}, ${args.toY})`
    case "type": return `typed ${String(args.text ?? "").length} char(s)`
    case "key": return `pressed ${args.key}`
    case "hotkey": return `pressed ${(args.modifiers || []).join("+")}+${args.key}`
    case "focus": return `focused window "${String(args.window ?? "").slice(0, 60)}"`
    default: return action
  }
}