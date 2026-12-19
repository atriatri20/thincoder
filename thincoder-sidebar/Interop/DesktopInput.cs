// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace ThinCoder.Sidebar.Interop
{
    /// <summary>
    /// 桌面输入：光标、鼠标键（左/右/中）、滚轮（纵/横）、拖拽、Unicode 打字、按键 / 热键、按标题提窗口；焦点链。
    /// 鼠标与键盘统一走 SendInput（绝对坐标 + 显式键/按钮标志）：SetCursorPos 生成的移动 Win11 画图不认。
    /// </summary>
    internal static class DesktopInput
    {
        /// <summary>上次 focus ∥ 点击落的顶层窗口（hwnd）——键盘动作前用它重附前台。</summary>
        private static IntPtr _lastTarget;

        /// <summary>最近一次键盘动作前重附焦点的说明（空串 = 没动过焦点）。</summary>
        public static string LastFocusNote = "";

        /// <summary>当前按着没松的鼠标键（down 之后忘了 up 会被释放在这里，出错时 ReleaseAllButtons 兜底）。</summary>
        private static readonly HashSet<string> PressedButtons = new HashSet<string>();

        // ── 坐标 ────────────────────────────────────────────────

        public static void GetCursor(out int x, out int y)
        {
            NativeMethods.POINT p;
            NativeMethods.GetCursorPos(out p);
            x = p.X;
            y = p.Y;
        }

        /// <summary>绝对坐标移动（SendInput 的虚拟桌面 0..65535 归一坐标）。</summary>
        public static void MoveTo(int x, int y)
        {
            var vx = NativeMethods.GetSystemMetrics(NativeMethods.SM_XVIRTUALSCREEN);
            var vy = NativeMethods.GetSystemMetrics(NativeMethods.SM_YVIRTUALSCREEN);
            var vw = NativeMethods.GetSystemMetrics(NativeMethods.SM_CXVIRTUALSCREEN);
            var vh = NativeMethods.GetSystemMetrics(NativeMethods.SM_CYVIRTUALSCREEN);
            int nx, ny;
            AbsoluteFromScreen(x, y, vx, vy, vw, vh, out nx, out ny);
            SendInputs(new[]
            {
                new NativeMethods.INPUT
                {
                    type = NativeMethods.INPUT_MOUSE_TYPE,
                    mi = new NativeMethods.MOUSEINPUT
                    {
                        dx = nx,
                        dy = ny,
                        dwFlags = NativeMethods.MOUSEEVENTF_MOVE | NativeMethods.MOUSEEVENTF_ABSOLUTE | NativeMethods.MOUSEEVENTF_VIRTUALDESK
                    }
                }
            });
        }

        /// <summary>
        /// 平滑移动的落点序列（纯函数，selftest 可测）：从起点到终点每约 24px 一步，至少 1 步、至多 60 步，
        /// 最后一点就是终点 (x1, y1)。距离为 0 时也返回终点（一步到位）。
        /// </summary>
        public static int[][] PathPoints(int x0, int y0, int x1, int y1)
        {
            var dx = x1 - x0;
            var dy = y1 - y0;
            var dist = Math.Sqrt((double)dx * dx + (double)dy * dy);
            var steps = (int)Math.Ceiling(dist / 24.0);
            if (steps < 1) steps = 1;
            if (steps > 60) steps = 60;
            var pts = new int[steps][];
            for (int i = 1; i <= steps; i++)
            {
                var t = (double)i / steps;
                pts[i - 1] = new[] { (int)Math.Round(x0 + dx * t), (int)Math.Round(y0 + dy * t) };
            }
            pts[steps - 1][0] = x1;
            pts[steps - 1][1] = y1;
            return pts;
        }

        /// <summary>平滑移动：从当前光标位置分步滑到 (x, y)，每步 10ms——让屏幕上的光标看得出在移动。</summary>
        public static void MoveSmooth(int x, int y)
        {
            int cx, cy;
            GetCursor(out cx, out cy);
            if (cx == x && cy == y) return;
            foreach (var p in PathPoints(cx, cy, x, y))
            {
                MoveTo(p[0], p[1]);
                Thread.Sleep(10);
            }
        }

        /// <summary>屏幕像素 → 虚拟桌面 0..65535 归一坐标（纯函数，便于 selftest）。</summary>
        public static void AbsoluteFromScreen(int x, int y, int vx, int vy, int vw, int vh, out int nx, out int ny)
        {
            nx = vw <= 1 ? 0 : Clamp65535((int)Math.Round((x - vx) * 65535.0 / (vw - 1)));
            ny = vh <= 1 ? 0 : Clamp65535((int)Math.Round((y - vy) * 65535.0 / (vh - 1)));
        }

        private static int Clamp65535(int v)
        {
            return v < 0 ? 0 : (v > 65535 ? 65535 : v);
        }

        /// <summary>记住某个屏幕点下的顶层窗口（点击族用，供后续键盘动作重附焦点）。</summary>
        public static void RememberPointTarget(int x, int y)
        {
            var hwnd = NativeMethods.WindowFromPoint(new NativeMethods.POINT { X = x, Y = y });
            if (hwnd == IntPtr.Zero) return;
            var root = NativeMethods.GetAncestor(hwnd, NativeMethods.GA_ROOT);
            if (root != IntPtr.Zero) _lastTarget = root;
        }

        // ── 鼠标键 ──────────────────────────────────────────────

        private static uint DownFlag(string button)
        {
            switch ((button ?? "left").ToLowerInvariant())
            {
                case "left": return NativeMethods.MOUSEEVENTF_LEFTDOWN;
                case "right": return NativeMethods.MOUSEEVENTF_RIGHTDOWN;
                case "middle": return NativeMethods.MOUSEEVENTF_MIDDLEDOWN;
                default: throw new InvalidOperationException("未知鼠标键：" + button + "（可用：left / right / middle）");
            }
        }

        private static uint UpFlag(string button)
        {
            switch ((button ?? "left").ToLowerInvariant())
            {
                case "left": return NativeMethods.MOUSEEVENTF_LEFTUP;
                case "right": return NativeMethods.MOUSEEVENTF_RIGHTUP;
                case "middle": return NativeMethods.MOUSEEVENTF_MIDDLEUP;
                default: throw new InvalidOperationException("未知鼠标键：" + button + "（可用：left / right / middle）");
            }
        }

        private static void MouseInput(uint flags, uint mouseData = 0)
        {
            SendInputs(new[]
            {
                new NativeMethods.INPUT
                {
                    type = NativeMethods.INPUT_MOUSE_TYPE,
                    mi = new NativeMethods.MOUSEINPUT { mouseData = mouseData, dwFlags = flags }
                }
            });
        }

        /// <summary>点一次/多次指定的鼠标键（clicks 夹 1..50，每次间隔 30ms）。</summary>
        public static void Click(string button, int clicks)
        {
            clicks = ClampClicks(clicks);
            var down = DownFlag(button);
            var up = UpFlag(button);
            for (int i = 0; i < clicks; i++)
            {
                MouseInput(down);
                MouseInput(up);
                Thread.Sleep(30);
            }
        }

        public static void ButtonDown(string button)
        {
            MouseInput(DownFlag(button));
            PressedButtons.Add((button ?? "left").ToLowerInvariant());
        }

        public static void ButtonUp(string button)
        {
            MouseInput(UpFlag(button));
            PressedButtons.Remove((button ?? "left").ToLowerInvariant());
        }

        /// <summary>把还按着的鼠标键都松开（出错 ∥ 中止时兜底，免得按键一直按着）。</summary>
        public static void ReleaseAllButtons()
        {
            if (PressedButtons.Count == 0) return;
            foreach (var b in new List<string>(PressedButtons))
            {
                try { MouseInput(UpFlag(b)); }
                catch { }
            }
            PressedButtons.Clear();
        }

        /// <summary>滚轮：纵向（WHEEL，正=上）或横向（HWHEEL，正=右）；amount 夹 -50..50。</summary>
        public static void Scroll(int amount, bool horizontal)
        {
            amount = ClampScroll(amount);
            if (amount == 0) return;
            MouseInput(horizontal ? NativeMethods.MOUSEEVENTF_HWHEEL : NativeMethods.MOUSEEVENTF_WHEEL,
                unchecked((uint)(amount * 120)));
        }

        /// <summary>
        /// 拖拽：SendInput 绝对坐标插值 + 指定鼠标键按下/松开（try/finally 保证松键）。
        /// steps 夹 2..100，每步 10ms。
        /// </summary>
        public static void Drag(int x1, int y1, int x2, int y2, int steps, string button)
        {
            steps = ClampSteps(steps);
            MoveSmooth(x1, y1);
            Thread.Sleep(30);
            ButtonDown(button);
            Thread.Sleep(30);
            try
            {
                for (int i = 1; i <= steps; i++)
                {
                    var x = (int)(x1 + (long)(x2 - x1) * i / steps);
                    var y = (int)(y1 + (long)(y2 - y1) * i / steps);
                    MoveTo(x, y);
                    Thread.Sleep(10);
                }
                Thread.Sleep(30);
            }
            finally
            {
                ButtonUp(button);
            }
        }

        // 参数夹紧（纯函数便于 selftest）
        public static int ClampClicks(int clicks) { return clicks < 1 ? 1 : (clicks > 50 ? 50 : clicks); }
        public static int ClampScroll(int amount) { return amount < -50 ? -50 : (amount > 50 ? 50 : amount); }
        public static int ClampSteps(int steps) { return steps < 2 ? 2 : (steps > 100 ? 100 : steps); }

        // ── 键盘 ────────────────────────────────────────────────

        /// <summary>按住修饰键（未知名字直接抛）；返回按下的 VK 列表，交给 ModifiersUp 松开。</summary>
        public static byte[] ModifiersDown(string[] modifiers)
        {
            if (modifiers == null || modifiers.Length == 0) return new byte[0];
            var vks = new byte[modifiers.Length];
            for (int i = 0; i < modifiers.Length; i++)
            {
                var vk = ModifierOf(modifiers[i]);
                if (vk == 0) throw new InvalidOperationException("未知修饰键：" + modifiers[i] + "（可用：ctrl / alt / shift / meta）");
                vks[i] = vk;
            }
            foreach (var vk in vks) KeyDown(vk);
            return vks;
        }

        public static void ModifiersUp(byte[] vks)
        {
            if (vks == null) return;
            for (int i = vks.Length - 1; i >= 0; i--) KeyUp(vks[i]);
        }

        /// <summary>按住 modifiers 做一件事再松开（click / drag 等组合动作）。</summary>
        public static void WithModifiers(string[] modifiers, Action body)
        {
            var vks = ModifiersDown(modifiers);
            try { body(); }
            finally { ModifiersUp(vks); }
        }

        public static void TypeText(string text)
        {
            LastFocusNote = "";
            if (string.IsNullOrEmpty(text)) return;
            EnsureForeground();

            if (UsesClipboard(text))
            {
                // 长文本（或含 emoji 这类代理对的文本）走剪贴板粘贴：逐字符 5ms 太慢 / 代理对单发不保证合成；注意会覆盖用户剪贴板。
                SetClipboardText(text);
                WithModifiers(new[] { "ctrl" }, () => { KeyDown(0x56); KeyUp(0x56); });   // Ctrl+V
                return;
            }

            for (int i = 0; i < text.Length; i++)
            {
                var c = text[i];
                if (c == '\r')
                {
                    if (i + 1 < text.Length && text[i + 1] == '\n') continue;   // \r\n 算一次换行
                    PressVk(0x0D);
                    continue;
                }
                if (c == '\n') { PressVk(0x0D); continue; }    // 换行发真 Enter（U+000A 控件不认）
                if (c == '\t') { PressVk(0x09); continue; }
                var down = UnicodeInput(c, false);
                var up = UnicodeInput(c, true);
                SendInputs(new[] { down, up });
                Thread.Sleep(5);
            }
        }

        private static void PressVk(byte vk)
        {
            KeyDown(vk);
            KeyUp(vk);
            Thread.Sleep(5);
        }

        public static void PressKey(string keyName, string[] modifiers)
        {
            LastFocusNote = "";
            var vk = VkOf(keyName);
            if (vk == 0) throw new InvalidOperationException("未知按键：" + keyName);

            EnsureForeground();

            var scanState = VkScanState(keyName);
            if (scanState < 0) throw new InvalidOperationException("当前键盘布局打不出这个字符：" + keyName);
            if ((scanState & 0x06) != 0)
                throw new InvalidOperationException("这个字符需要 Ctrl/Alt（AltGr）组合，当前不支持：" + keyName);

            var mods = ModifiersDown(modifiers);
            var needShift = AutoShift(keyName, mods.Length > 0);
            try
            {
                if (needShift) KeyDown(0x10);   // VK_SHIFT（单字符如 'A' '!' 需要）
                KeyDown(vk);
                KeyUp(vk);
            }
            finally
            {
                if (needShift) KeyUp(0x10);
                ModifiersUp(mods);
            }
        }

        /// <summary>type 是否走剪贴板粘贴（>200 字符或含代理对的 emoji）：回执也要照这句说明。</summary>
        public static bool UsesClipboard(string text)
        {
            return !string.IsNullOrEmpty(text) && (text.Length > 200 || HasSurrogate(text));
        }

        private static bool HasSurrogate(string s)
        {
            foreach (var c in s) if (char.IsSurrogate(c)) return true;
            return false;
        }

        /// <summary>单字符键的 VkKeyScan 高字节（Shift=1, Ctrl=2, Alt=4）；-1 = 当前布局打不出。</summary>
        public static int VkScanState(string name)
        {
            if (string.IsNullOrEmpty(name) || name.Length != 1) return 0;
            var v = NativeMethods.VkKeyScan(name[0]);
            if (v == -1) return -1;
            return (v >> 8) & 0xFF;
        }

        /// <summary>键盘动作前：若上次落的目标窗口已不是前台，就把它重新提到前台并记一条说明。</summary>
        private static void EnsureForeground()
        {
            LastFocusNote = "";
            if (_lastTarget == IntPtr.Zero) return;
            if (NativeMethods.GetForegroundWindow() == _lastTarget) return;
            var ok = ForceForeground(_lastTarget);
            LastFocusNote = ok ? "（焦点已重附到上次的目标窗口）" : "（焦点窗口变了，重附失败）";
        }

        public static IntPtr FindWindowByTitle(string title)
        {
            if (string.IsNullOrEmpty(title)) return IntPtr.Zero;
            IntPtr found = IntPtr.Zero;
            NativeMethods.EnumWindows((hwnd, lParam) =>
            {
                if (!NativeMethods.IsWindowVisible(hwnd)) return true;
                var sb = new StringBuilder(512);
                NativeMethods.GetWindowText(hwnd, sb, sb.Capacity);
                var text = sb.ToString();
                if (text.Length > 0 && text.IndexOf(title, StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    found = hwnd;
                    return false;
                }
                return true;
            }, IntPtr.Zero);
            return found;
        }

        public static bool BringToFront(IntPtr hwnd)
        {
            // SW_RESTORE 只对最小化窗口用：对已最大化的窗口用 SW_RESTORE 会把它还原成普通态（不是提到前台）。
            if (NativeMethods.IsIconic(hwnd)) NativeMethods.ShowWindow(hwnd, 9); // SW_RESTORE
            var ok = ForceForeground(hwnd);
            if (ok) _lastTarget = hwnd;   // 成功才记目标窗（成功判据是 GetForegroundWindow，不是 SetForegroundWindow 的返回值）
            return ok;
        }

        /// <summary>
        /// 把窗口提到前台。判成败看 GetForegroundWindow() == hwnd（SetForegroundWindow 的返回值不可靠）。
        /// 前台锁挡路时：AttachThreadInput → SetForegroundWindow（attach 后稍等再释放）；
        /// 仍不行就模拟一次 ALT 键唤醒（放行后续 SetForegroundWindow）重试一次。
        /// </summary>
        private static bool ForceForeground(IntPtr hwnd)
        {
            if (WaitForeground(hwnd, 0)) return true;
            if (TryForegroundOnce(hwnd, false)) return true;
            return TryForegroundOnce(hwnd, true);
        }

        private static bool TryForegroundOnce(IntPtr hwnd, bool altNudge)
        {
            var fg = NativeMethods.GetForegroundWindow();
            if (fg == hwnd) return true;

            if (altNudge)
            {
                // 前台锁（前景进程输入队列）会拒 SetForegroundWindow；发一次 ALT down/up 后系统会放行。
                // 已知副作用：单独一下 ALT 可能让当前前台应用进入菜单激活态（只在首次置前台失败后才发）。
                KeyDown(0x12); // VK_MENU
                KeyUp(0x12);
                Thread.Sleep(20);
            }

            uint fgThread = fg == IntPtr.Zero ? 0 : NativeMethods.GetWindowThreadProcessId(fg, IntPtr.Zero);
            uint targetThread = NativeMethods.GetWindowThreadProcessId(hwnd, IntPtr.Zero);
            uint curThread = NativeMethods.GetCurrentThreadId();
            bool attachedFg = false, attachedTarget = false;
            try
            {
                if (fgThread != 0 && fgThread != curThread)
                    attachedFg = NativeMethods.AttachThreadInput(curThread, fgThread, true);
                if (targetThread != 0 && targetThread != curThread && targetThread != fgThread)
                    attachedTarget = NativeMethods.AttachThreadInput(curThread, targetThread, true);

                NativeMethods.SetForegroundWindow(hwnd);
                Thread.Sleep(30);   // 立刻 detach 会把刚设好的前台退回去（社区实测）
            }
            finally
            {
                if (attachedTarget) NativeMethods.AttachThreadInput(curThread, targetThread, false);
                if (attachedFg) NativeMethods.AttachThreadInput(curThread, fgThread, false);
            }

            return WaitForeground(hwnd, 120);
        }

        /// <summary>轮询等 hwnd 成为前台窗口（上限 ms 毫秒；ms=0 只查一次）。</summary>
        private static bool WaitForeground(IntPtr hwnd, int ms)
        {
            var sw = System.Diagnostics.Stopwatch.StartNew();
            while (true)
            {
                if (NativeMethods.GetForegroundWindow() == hwnd) return true;
                if (sw.ElapsedMilliseconds >= ms) return false;
                Thread.Sleep(20);
            }
        }

        public static byte ModifierOf(string name)
        {
            switch ((name ?? "").ToLowerInvariant())
            {
                case "ctrl":
                case "control": return 0x11;
                case "alt": return 0x12;
                case "shift": return 0x10;
                case "meta":
                case "win": return 0x5B;
                default: return 0;
            }
        }

        public static byte VkOf(string name)
        {
            if (string.IsNullOrEmpty(name)) return 0;
            switch (name.ToLowerInvariant())
            {
                case "enter":
                case "return": return 0x0D;
                case "tab": return 0x09;
                case "escape":
                case "esc": return 0x1B;
                case "backspace": return 0x08;
                case "delete":
                case "del": return 0x2E;
                case "insert":
                case "ins": return 0x2D;
                case "home": return 0x24;
                case "end": return 0x23;
                case "pageup":
                case "pgup": return 0x21;
                case "pagedown":
                case "pgdn": return 0x22;
                case "arrowleft":
                case "left": return 0x25;
                case "arrowup":
                case "up": return 0x26;
                case "arrowright":
                case "right": return 0x27;
                case "arrowdown":
                case "down": return 0x28;
                case "space": return 0x20;
                case "f1": return 0x70;
                case "f2": return 0x71;
                case "f3": return 0x72;
                case "f4": return 0x73;
                case "f5": return 0x74;
                case "f6": return 0x75;
                case "f7": return 0x76;
                case "f8": return 0x77;
                case "f9": return 0x78;
                case "f10": return 0x79;
                case "f11": return 0x7A;
                case "f12": return 0x7B;
            }
            if (name.Length == 1)
            {
                // 符号/字母按当前键盘布局映射（旧实现用 char.ToUpperInvariant 当 VK：'-'→Insert、'.'→Delete 是错的）。
                var v = NativeMethods.VkKeyScan(name[0]);
                if (v == -1) return 0;
                return (byte)(v & 0xFF);
            }
            return 0;
        }

        /// <summary>
        /// 单字符键是否要自动补 Shift：VkKeyScan 说需要（'A' '!'），但带 modifiers 的字母键不补——
        /// Ctrl+A（大写 A）不该变成 Ctrl+Shift+A（字母大小写对虚拟键没有区别；Shift 要显式写进 modifiers）。
        /// </summary>
        public static bool AutoShift(string keyName, bool hasModifiers)
        {
            var scanState = VkScanState(keyName);
            if (scanState <= 0) return false;
            if ((scanState & 0x06) != 0) return false;
            if ((scanState & 0x01) == 0) return false;
            if (hasModifiers && IsLetterKey(keyName)) return false;
            return true;
        }

        private static bool IsLetterKey(string name)
        {
            return !string.IsNullOrEmpty(name) && name.Length == 1 && char.IsLetter(name[0]);
        }

        private static void KeyDown(byte vk)
        {
            if (vk != 0) SendInputs(new[] { KeyInput(vk, false) });
        }

        private static void KeyUp(byte vk)
        {
            if (vk != 0) SendInputs(new[] { KeyInput(vk, true) });
        }

        private static NativeMethods.INPUT KeyInput(byte vk, bool up)
        {
            var scan = NativeMethods.MapVirtualKey(vk, 0);
            uint flags = up ? NativeMethods.KEYEVENTF_KEYUP : 0;
            if (IsExtendedVk(vk)) flags |= NativeMethods.KEYEVENTF_EXTENDEDKEY;
            return new NativeMethods.INPUT
            {
                type = NativeMethods.INPUT_KEYBOARD_TYPE,
                ki = new NativeMethods.KEYBDINPUT
                {
                    wVk = vk,
                    wScan = (ushort)scan,
                    dwFlags = flags,
                    time = 0,
                    dwExtraInfo = IntPtr.Zero
                }
            };
        }

        private static bool IsExtendedVk(byte vk)
        {
            return (vk >= 0x21 && vk <= 0x28) || vk == 0x2D || vk == 0x2E || vk == 0x90 || vk == 0x2C;
        }

        private static NativeMethods.INPUT UnicodeInput(char c, bool up)
        {
            return new NativeMethods.INPUT
            {
                type = NativeMethods.INPUT_KEYBOARD_TYPE,
                ki = new NativeMethods.KEYBDINPUT
                {
                    wVk = 0,
                    wScan = c,
                    dwFlags = up
                        ? NativeMethods.KEYEVENTF_UNICODE | NativeMethods.KEYEVENTF_KEYUP
                        : NativeMethods.KEYEVENTF_UNICODE,
                    time = 0,
                    dwExtraInfo = IntPtr.Zero
                }
            };
        }

        private static void SendInputs(NativeMethods.INPUT[] inputs)
        {
            var sent = NativeMethods.SendInput((uint)inputs.Length, inputs, Marshal.SizeOf(typeof(NativeMethods.INPUT)));
            if (sent != (uint)inputs.Length)
                throw new InvalidOperationException("SendInput 被拒（Win32 " + Marshal.GetLastWin32Error() + "）");
        }

        /// <summary>把文本写进剪贴板（CF_UNICODETEXT）——长文本 type 走 Ctrl+V 用。</summary>
        public static void SetClipboardText(string text)
        {
            var data = Encoding.Unicode.GetBytes((text ?? "") + "\0");
            var hMem = NativeMethods.GlobalAlloc(NativeMethods.GMEM_MOVEABLE, (UIntPtr)data.Length);
            if (hMem == IntPtr.Zero) throw new InvalidOperationException("GlobalAlloc 失败（写剪贴板）");
            var ptr = NativeMethods.GlobalLock(hMem);
            if (ptr == IntPtr.Zero)
            {
                NativeMethods.GlobalFree(hMem);
                throw new InvalidOperationException("GlobalLock 失败（写剪贴板）");
            }
            try { Marshal.Copy(data, 0, ptr, data.Length); }
            finally { NativeMethods.GlobalUnlock(hMem); }

            if (!NativeMethods.OpenClipboard(IntPtr.Zero))
            {
                NativeMethods.GlobalFree(hMem);
                throw new InvalidOperationException("OpenClipboard 失败（Win32 " + Marshal.GetLastWin32Error() + "）");
            }
            try
            {
                NativeMethods.EmptyClipboard();
                if (NativeMethods.SetClipboardData(NativeMethods.CF_UNICODETEXT, hMem) == IntPtr.Zero)
                {
                    NativeMethods.GlobalFree(hMem);
                    throw new InvalidOperationException("SetClipboardData 失败（Win32 " + Marshal.GetLastWin32Error() + "）");
                }
            }
            finally { NativeMethods.CloseClipboard(); }
        }
    }
}
