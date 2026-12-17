// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using ThinCoder.Sidebar.Interop;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>desktop_control 的 action（坐标级键鼠 + UIA 五动作）；可选 verify 附一张全屏回读图。</summary>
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
                    DesktopInput.RememberPointTarget(Args.Int(args, "x").Value, Args.Int(args, "y").Value);
                    DesktopInput.Click(NativeMethods.MOUSEEVENTF_LEFTDOWN, NativeMethods.MOUSEEVENTF_LEFTUP, Args.Int(args, "clicks") ?? 1);
                    return Ok(action);

                case "double":
                    EnsurePoint(args);
                    DesktopInput.MoveTo(Args.Int(args, "x").Value, Args.Int(args, "y").Value);
                    DesktopInput.RememberPointTarget(Args.Int(args, "x").Value, Args.Int(args, "y").Value);
                    DesktopInput.Click(NativeMethods.MOUSEEVENTF_LEFTDOWN, NativeMethods.MOUSEEVENTF_LEFTUP, 2);
                    return Ok(action);

                case "right":
                    EnsurePoint(args);
                    DesktopInput.MoveTo(Args.Int(args, "x").Value, Args.Int(args, "y").Value);
                    DesktopInput.RememberPointTarget(Args.Int(args, "x").Value, Args.Int(args, "y").Value);
                    DesktopInput.Click(NativeMethods.MOUSEEVENTF_RIGHTDOWN, NativeMethods.MOUSEEVENTF_RIGHTUP, 1);
                    return Ok(action);

                case "middle":
                    EnsurePoint(args);
                    DesktopInput.MoveTo(Args.Int(args, "x").Value, Args.Int(args, "y").Value);
                    DesktopInput.RememberPointTarget(Args.Int(args, "x").Value, Args.Int(args, "y").Value);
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
                    return new ToolOutput { Text = "已输入 " + text.Length + " 个字符：\"" + snippet + "\"" + DesktopInput.LastFocusNote };

                case "key":
                    var keyName = Args.Str(args, "key");
                    if (keyName == null) throw new InvalidOperationException("key 需要 key 名");
                    DesktopInput.PressKey(keyName, Args.StrArray(args, "modifiers"));
                    return Ok(action + " " + keyName + DesktopInput.LastFocusNote);

                case "hotkey":
                    var hotKey = Args.Str(args, "key");
                    if (hotKey == null) throw new InvalidOperationException("hotkey 需要 key 名");
                    DesktopInput.PressKey(hotKey, Args.StrArray(args, "modifiers"));
                    return Ok(action + " " + hotKey + DesktopInput.LastFocusNote);

                case "focus":
                    var title = Args.Str(args, "window");
                    if (string.IsNullOrEmpty(title)) throw new InvalidOperationException("focus 需要 window 标题");
                    var hwnd = DesktopInput.FindWindowByTitle(title);
                    if (hwnd == IntPtr.Zero) return ToolRunner.Error("没找到窗口：" + title);
                    if (!DesktopInput.BringToFront(hwnd)) return ToolRunner.Error("找到窗口但没能提到前台：" + title);
                    return new ToolOutput { Text = "已把窗口提到前台：" + title };

                case "tree":
                case "find":
                case "invoke":
                case "set_value":
                case "toggle":
                    return UiaDispatch(action, args);

                default:
                    return ToolRunner.Error("未知 action：" + action);
            }
        }

        /// <summary>UIA 五动作（tree / find / invoke / set_value / toggle）：调用都带 8s 超时。</summary>
        private static ToolOutput UiaDispatch(string action, Dictionary<string, object> args)
        {
            var window = Args.Str(args, "window");
            var name = Args.Str(args, "name");
            var automationId = Args.Str(args, "automationId");
            var controlType = Args.Str(args, "controlType");
            var value = Args.Str(args, "value");
            var depth = Args.Int(args, "depth") ?? 3;
            var index = Args.Int(args, "index") ?? 0;

            try
            {
                if (action == "tree")
                {
                    var text = Uia.WithTimeout(() =>
                    {
                        IntPtr hwnd;
                        var root = Uia.Root(window, out hwnd);
                        return Uia.Tree(root, Math.Max(0, Math.Min(6, depth)), Uia.MaxNodes);
                    });
                    return new ToolOutput { Text = text };
                }

                if (string.IsNullOrEmpty(name) && string.IsNullOrEmpty(automationId))
                    throw new InvalidOperationException(action + " 需要 name 或 automationId");
                if (action == "set_value" && value == null)
                    throw new InvalidOperationException("set_value 需要 value");

                var result = Uia.WithTimeout(() =>
                {
                    IntPtr hwnd;
                    var root = Uia.Root(window, out hwnd);
                    var els = Uia.Find(root, name, automationId, controlType, Uia.MaxMatches);
                    if (els.Count == 0) throw new InvalidOperationException("没找到控件：" + (string.IsNullOrEmpty(name) ? automationId : name));
                    if (index < 0 || index >= els.Count) throw new InvalidOperationException("index 越界：共找到 " + els.Count + " 个匹配");
                    var el = els[index];
                    if (action == "find")
                        return "列出 " + els.Count + " 个匹配（最多列 " + Uia.MaxMatches + " 个，可能还有更多）：\n" + Uia.ListText(els);
                    if (action == "invoke") return Uia.Invoke(el, hwnd) + "：" + Uia.Describe(el);
                    if (action == "set_value") return Uia.SetValue(el, value) + "：" + Uia.Describe(el);
                    return Uia.Toggle(el) + "：" + Uia.Describe(el);
                });
                return new ToolOutput { Text = result };
            }
            catch (TimeoutException ex)
            {
                return ToolRunner.Error(ex.Message);
            }
            catch (Exception ex)
            {
                return ToolRunner.Error("UIA 失败：" + ex.Message);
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
