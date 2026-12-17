// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using ThinCoder.Sidebar.Interop;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>desktop_control 的 13 个 action；可选 verify 附一张全屏回读图。</summary>
    internal static class DesktopControlTool
    {
        public static ToolOutput Run(Dictionary<string, object> args, ToolContext ctx)
        {
            var action = (Args.Str(args, "action") ?? "").ToLowerInvariant();
            ToolOutput output;
            try
            {
                output = Dispatch(action, args);
            }
            catch (Exception ex)
            {
                return ToolRunner.Error("桌面操作失败：" + ex.Message);
            }

            if (Args.Flag(args, "verify"))
            {
                var shot = ImageTools.Capture(0, 0, 0, 0);
                if (shot.ImageDataUrl != null)
                {
                    output.ImageDataUrl = shot.ImageDataUrl;
                    output.Text = output.Text + "；回读：" + shot.Text;
                }
            }
            return output;
        }

        private static ToolOutput Dispatch(string action, Dictionary<string, object> args)
        {
            switch (action)
            {
                case "move":
                    EnsurePoint(args);
                    DesktopInput.MoveTo(Args.Int(args, "x").Value, Args.Int(args, "y").Value);
                    return Ok(action);

                case "click":
                    EnsurePoint(args);
                    DesktopInput.MoveTo(Args.Int(args, "x").Value, Args.Int(args, "y").Value);
                    DesktopInput.Click(NativeMethods.MOUSEEVENTF_LEFTDOWN, NativeMethods.MOUSEEVENTF_LEFTUP, Args.Int(args, "clicks") ?? 1);
                    return Ok(action);

                case "double":
                    EnsurePoint(args);
                    DesktopInput.MoveTo(Args.Int(args, "x").Value, Args.Int(args, "y").Value);
                    DesktopInput.Click(NativeMethods.MOUSEEVENTF_LEFTDOWN, NativeMethods.MOUSEEVENTF_LEFTUP, 2);
                    return Ok(action);

                case "right":
                    EnsurePoint(args);
                    DesktopInput.MoveTo(Args.Int(args, "x").Value, Args.Int(args, "y").Value);
                    DesktopInput.Click(NativeMethods.MOUSEEVENTF_RIGHTDOWN, NativeMethods.MOUSEEVENTF_RIGHTUP, 1);
                    return Ok(action);

                case "middle":
                    EnsurePoint(args);
                    DesktopInput.MoveTo(Args.Int(args, "x").Value, Args.Int(args, "y").Value);
                    DesktopInput.Click(NativeMethods.MOUSEEVENTF_MIDDLEDOWN, NativeMethods.MOUSEEVENTF_MIDDLEUP, 1);
                    return Ok(action);

                case "down":
                    DesktopInput.LeftDown();
                    return Ok(action);

                case "up":
                    DesktopInput.LeftUp();
                    return Ok(action);

                case "scroll":
                    DesktopInput.Scroll(Args.Int(args, "amount") ?? 1);
                    return Ok(action);

                case "drag":
                    EnsurePoint(args);
                    if (!Args.Int(args, "toX").HasValue || !Args.Int(args, "toY").HasValue)
                        throw new InvalidOperationException("drag 需要 toX / toY");
                    DesktopInput.Drag(
                        Args.Int(args, "x").Value, Args.Int(args, "y").Value,
                        Args.Int(args, "toX").Value, Args.Int(args, "toY").Value,
                        Args.Int(args, "steps") ?? 10);
                    return Ok(action);

                case "type":
                    var text = Args.Str(args, "text");
                    if (text == null) throw new InvalidOperationException("type 需要 text");
                    DesktopInput.TypeText(text);
                    var snippet = text.Length > 40 ? text.Substring(0, 40) + "…" : text;
                    return new ToolOutput { Text = "已输入 " + text.Length + " 个字符：\"" + snippet + "\"" };

                case "key":
                    var keyName = Args.Str(args, "key");
                    if (keyName == null) throw new InvalidOperationException("key 需要 key 名");
                    DesktopInput.PressKey(keyName, Args.StrArray(args, "modifiers"));
                    return Ok(action + " " + keyName);

                case "hotkey":
                    var hotKey = Args.Str(args, "key");
                    if (hotKey == null) throw new InvalidOperationException("hotkey 需要 key 名");
                    DesktopInput.PressKey(hotKey, Args.StrArray(args, "modifiers"));
                    return Ok(action + " " + hotKey);

                case "focus":
                    var title = Args.Str(args, "window");
                    if (string.IsNullOrEmpty(title)) throw new InvalidOperationException("focus 需要 window 标题");
                    var hwnd = DesktopInput.FindWindowByTitle(title);
                    if (hwnd == IntPtr.Zero) return ToolRunner.Error("没找到窗口：" + title);
                    if (!DesktopInput.BringToFront(hwnd)) return ToolRunner.Error("找到窗口但没能提到前台：" + title);
                    return new ToolOutput { Text = "已把窗口提到前台：" + title };

                default:
                    return ToolRunner.Error("未知 action：" + action);
            }
        }

        private static void EnsurePoint(Dictionary<string, object> args)
        {
            if (!Args.Int(args, "x").HasValue || !Args.Int(args, "y").HasValue)
                throw new InvalidOperationException("需要 x / y 坐标");
        }

        private static ToolOutput Ok(string action)
        {
            return new ToolOutput { Text = "已执行：" + action };
        }
    }
}
