// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace ThinCoder.Sidebar.Interop
{
    /// <summary>桌面输入：光标、鼠标键、滚轮、拖拽、Unicode 打字、按键 / 热键、按标题提窗口；焦点链。</summary>
    internal static class DesktopInput
    {
        /// <summary>上次 focus ∥ 点击落的顶层窗口（hwnd）——键盘动作前用它重附前台。</summary>
        private static IntPtr _lastTarget;

        /// <summary>最近一次键盘动作前重附焦点的说明（空串 = 没动过焦点）。</summary>
        public static string LastFocusNote = "";

        public static void MoveTo(int x, int y)
        {
            NativeMethods.SetCursorPos(x, y);
        }

        /// <summary>记住某个屏幕点下的顶层窗口（点击族用，供后续键盘动作重附焦点）。</summary>
        public static void RememberPointTarget(int x, int y)
        {
            var hwnd = NativeMethods.WindowFromPoint(new NativeMethods.POINT { X = x, Y = y });
            if (hwnd == IntPtr.Zero) return;
            var root = NativeMethods.GetAncestor(hwnd, NativeMethods.GA_ROOT);
            if (root != IntPtr.Zero) _lastTarget = root;
        }

        public static void Click(uint downFlag, uint upFlag, int clicks)
        {
            for (int i = 0; i < clicks; i++)
            {
                NativeMethods.mouse_event(downFlag, 0, 0, 0, UIntPtr.Zero);
                NativeMethods.mouse_event(upFlag, 0, 0, 0, UIntPtr.Zero);
                Thread.Sleep(30);
            }
        }

        public static void LeftDown() { NativeMethods.mouse_event(NativeMethods.MOUSEEVENTF_LEFTDOWN, 0, 0, 0, UIntPtr.Zero); }
        public static void LeftUp() { NativeMethods.mouse_event(NativeMethods.MOUSEEVENTF_LEFTUP, 0, 0, 0, UIntPtr.Zero); }

        public static void Scroll(int amount)
        {
            NativeMethods.mouse_event(NativeMethods.MOUSEEVENTF_WHEEL, 0, 0, unchecked((uint)(amount * 120)), UIntPtr.Zero);
        }

        /// <summary>
        /// 拖拽用 SendInput 的绝对坐标移动（而不是 SetCursorPos）：后者生成的移动 Win11 画图不认（只画出起点一个点）。
        /// </summary>
        public static void Drag(int x1, int y1, int x2, int y2, int steps)
        {
            if (steps < 2) steps = 2;
            if (steps > 100) steps = 100;   // 上界：每步 10ms，模型给个 100000 会卡死（且 int 乘法会溢出）
            MoveAbsolute(x1, y1);
            Thread.Sleep(30);
            LeftDown();
            Thread.Sleep(30);
            for (int i = 1; i <= steps; i++)
            {
                var x = (int)(x1 + (long)(x2 - x1) * i / steps);
                var y = (int)(y1 + (long)(y2 - y1) * i / steps);
                MoveAbsolute(x, y);
                Thread.Sleep(10);
            }
            Thread.Sleep(30);
            LeftUp();
        }

        public static void MoveAbsolute(int x, int y)
        {
            var vx = NativeMethods.GetSystemMetrics(NativeMethods.SM_XVIRTUALSCREEN);
            var vy = NativeMethods.GetSystemMetrics(NativeMethods.SM_YVIRTUALSCREEN);
            var vw = NativeMethods.GetSystemMetrics(NativeMethods.SM_CXVIRTUALSCREEN);
            var vh = NativeMethods.GetSystemMetrics(NativeMethods.SM_CYVIRTUALSCREEN);
            int nx, ny;
            AbsoluteFromScreen(x, y, vx, vy, vw, vh, out nx, out ny);
            var input = new NativeMethods.INPUT
            {
                type = NativeMethods.INPUT_MOUSE_TYPE,
                mi = new NativeMethods.MOUSEINPUT
                {
                    dx = nx,
                    dy = ny,
                    dwFlags = NativeMethods.MOUSEEVENTF_MOVE | NativeMethods.MOUSEEVENTF_ABSOLUTE | NativeMethods.MOUSEEVENTF_VIRTUALDESK
                }
            };
            var sent = NativeMethods.SendInput(1, new[] { input }, Marshal.SizeOf(typeof(NativeMethods.INPUT)));
            if (sent != 1)
                throw new InvalidOperationException("SendInput 被拒（Win32 " + Marshal.GetLastWin32Error() + "）");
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

        public static void TypeText(string text)
        {
            LastFocusNote = "";
            if (string.IsNullOrEmpty(text)) return;
            EnsureForeground();
            foreach (var c in text)
            {
                var down = UnicodeInput(c, false);
                var up = UnicodeInput(c, true);
                SendInputs(new[] { down, up });
                Thread.Sleep(5);
            }
        }

        public static void PressKey(string keyName, string[] modifiers)
        {
            LastFocusNote = "";
            var vk = VkOf(keyName);
            if (vk == 0) throw new InvalidOperationException("未知按键：" + keyName);

            EnsureForeground();

            var mods = new byte[0];
            if (modifiers != null)
            {
                mods = new byte[modifiers.Length];
                for (int i = 0; i < modifiers.Length; i++) mods[i] = ModifierOf(modifiers[i]);
            }

            foreach (var m in mods) KeyDown(m);
            KeyDown(vk);
            KeyUp(vk);
            for (int i = mods.Length - 1; i >= 0; i--) KeyUp(mods[i]);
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
            if (name.Length == 1) return (byte)char.ToUpperInvariant(name[0]);
            return 0;
        }

        private static void KeyDown(byte vk)
        {
            if (vk != 0) NativeMethods.keybd_event(vk, 0, 0, UIntPtr.Zero);
        }

        private static void KeyUp(byte vk)
        {
            if (vk != 0) NativeMethods.keybd_event(vk, 0, NativeMethods.KEYEVENTF_KEYUP, UIntPtr.Zero);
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
            NativeMethods.SendInput((uint)inputs.Length, inputs, Marshal.SizeOf(typeof(NativeMethods.INPUT)));
        }
    }
}
