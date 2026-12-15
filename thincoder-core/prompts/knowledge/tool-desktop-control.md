aliases: 桌面控制, 点击, 鼠标, 键盘, 打字, 回读, desktop control, mouse, keyboard, verify

把光标移到屏幕上某个物理像素坐标并执行点击/滚轮，或往焦点窗口打字、发键/组合键、按标题提窗口到前台——操作任意桌面 GUI 元素（无需该元素有 API、CLI 或 DOM）。与 browser（DOM 级）和 bash（命令行）分工：这是够到任意桌面软件的第三只手。

**典型闭环（先看图，再动点，再回读）**：
1. `screen_capture` → 看到当前界面，找到目标元素的像素位置；
2. `desktop_control { action:"click", x, y }` → 移过去点下去；`{ action:"type", text }` → 打字；
3. 回读——加 `verify:true` 一次调用同时拿到动作回执与回读图（推荐），或另调 `screen_capture`。

坐标系与 `screen_capture` 截图**同一物理像素系**（虚拟桌面原点；多屏左侧/上方可为负）——截图上量到的坐标可直接喂进来。

参数：
- action（必填）：鼠标 move（只移不点）∥ click（左键单击）∥ double（双击）∥ right（右键）∥ middle（中键）∥ down（按下保持）∥ up（松开）——拖画请用 drag（Win11 画图不认 SetCursorPos 的 down/move/up 合成移动，画不出线）∥ scroll（滚轮）∥ drag（从 x,y 拖到 toX,toY）；键盘 type（输文字）∥ key（单键）∥ hotkey（组合键）∥ focus（按标题提窗口到前台）。
- x / y（鼠标动作必填）：目标物理像素坐标（整数）；drag 时是按下点。
- clicks（可选，默认 1）：单击次数；`double` 强制 2。
- amount（可选，默认 1，scroll 专用）：滚轮格数，正 = 上滚、负 = 下滚。
- toX / toY（drag 必填）：拖拽终点坐标（物理像素）。
- steps（drag 可选，默认 10，钳 2–50）：中间移动步数。
- text（type 专用）：要输入的文本，1–2000 字符（unicode 安全，CJK/emoji 走 scan 通道免键盘布局；换行按 Enter 键发，\n ∥ \r\n 折一个）。
- key（key ∥ hotkey 专用）：键名——单字符 ∥ Enter ∥ Tab ∥ Escape ∥ Backspace ∥ Delete ∥ Insert ∥ Home ∥ End ∥ PageUp ∥ PageDown ∥ 方向键 ∥ F1–F12。
- modifiers（hotkey 专用）：修饰键数组，元素 ∈ Ctrl ∥ Alt ∥ Shift ∥ Meta，1–4 个。
- window（focus 专用）：按标题把窗口提到前台（匹配次序见工具参数面）；解析出的 class 会被后续键盘动作在发键的那一次调用内重附。
- verify（可选，默认 false）：动作成功后自动附一张全屏回读图——回执携图进会话，一个调用同时拿到「动作成不成」与「画面变没变」。

注意：
- 平台：**仅 Windows**（鼠标 user32 `SetCursorPos` + `mouse_event`，进程声明 `SetProcessDPIAware` 后坐标无 DPI 偏移；`drag` 用 `SendInput` 的绝对坐标移动——`SetCursorPos` 生成的移动 Win11 画图不认，画不出线；键盘 user32 `SendInput`）。Linux（xdotool）∥ macOS（cliclick）未实现——遇到显式拒。
- 需要视觉模型（坐标来自看图定位；非视觉模型显式拒，与 `screen_capture` 同能力门）。
- **焦点链与诊断**：`focus` 解析出的窗口（HWND + class）会被后续 `type` ∥ `key` ∥ `hotkey` 在**发键的那一次 PowerShell 调用内**重附（每次动作起新进程，重附不跨调用；`refocus=ok` ∥ `miss` ∥ `denied`）；鼠标点击族（click ∥ double ∥ right ∥ middle ∥ down ∥ up ∥ drag）把焦点目标换成点击后的前台窗口（click→type 链）；键盘回执带 `· fg=0x…`。回执若带 `⚠ focus drift` ⇒ 字可能打给了别的窗口，先 `focus`/`click` 再重试打字。
- 10 秒超时（`type` 的文本含换行时预算随换行数放宽：每换行 +15ms）。回执：不带 verify 时是纯文本确认行（`[desktop_control: … · action]`）；带 `verify:true` 时回执携图（text + 一张全屏回读图）——回读失败不改判动作成败，失败原因附在文字里。
- **本工具对桌面有真实副作用**（移光标、按键、点击、提窗口），不写文件系统；点击与打字都不可撤销。