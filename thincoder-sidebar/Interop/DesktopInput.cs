// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace ThinCoder.Sidebar.Interop
{
    /// <summary>桌面输入：光标、鼠标键、滚轮、拖拽、Unicode 打字、按键 / 热键、按标题提窗口。</summary>
    internal static class DesktopInput
    {
        public static void MoveTo(int x, int y)
        {
            NativeMethods.SetCursorPos(x, y);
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

        public static void Drag(int x1, int y1, int x2, int y2, int steps)
        {
            if (steps < 2) steps = 2;
            MoveTo(x1, y1);
            Thread.Sleep(30);
            LeftDown();
            Thread.Sleep(30);
            for (int i = 1; i <= steps; i++)
            {
                var x = x1 + (x2 - x1) * i / steps;
                var y = y1 + (y2 - y1) * i / steps;
                MoveTo(x, y);
                Thread.Sleep(10);
            }
            Thread.Sleep(30);
            LeftUp();
        }

        public static void TypeText(string text)
        {
            if (string.IsNullOrEmpty(text)) return;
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
            var vk = VkOf(keyName);
            if (vk == 0) throw new InvalidOperationException("未知按键：" + keyName);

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
            NativeMethods.ShowWindow(hwnd, 9); // SW_RESTORE
            return NativeMethods.SetForegroundWindow(hwnd);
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
                case "enter": return 0x0D;
                case "tab": return 0x09;
                case "escape":
                case "esc": return 0x1B;
                case "backspace": return 0x08;
                case "delete": return 0x2E;
                case "insert": return 0x2D;
                case "home": return 0x24;
                case "end": return 0x23;
                case "pageup": return 0x21;
                case "pagedown": return 0x22;
                case "arrowleft": return 0x25;
                case "arrowup": return 0x26;
                case "arrowright": return 0x27;
                case "arrowdown": return 0x28;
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
