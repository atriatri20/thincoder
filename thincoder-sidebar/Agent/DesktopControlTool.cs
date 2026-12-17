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
                DesktopInput.ReleaseAllButtons();   // 出错兜底：别让按着的鼠标键卡住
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
                {
                    int mx, my;
                    MoveTarget(args, out mx, out my);
                    DesktopInput.MoveSmooth(mx, my);
                    return new ToolOutput { Text = "已移动光标到 (" + mx + ", " + my + ")" };
                }

                case "get_pos":
                {
                    int gx, gy;
                    DesktopInput.GetCursor(out gx, out gy);
                    return new ToolOutput { Text = "光标位置：(" + gx + ", " + gy + ")" };
                }

                case "click":
                case "double":
                {
                    EnsurePoint(args);
                    MovePoint(args);
                    var button = ButtonOf(args);
                    var clicks = action == "double" ? 2 : DesktopInput.ClampClicks(Args.Int(args, "clicks") ?? 1);
                    DesktopInput.WithModifiers(Args.StrArray(args, "modifiers"), () => DesktopInput.Click(button, clicks));
                    return Ok(action);
                }

                case "right":
                case "middle":
                {
                    EnsurePoint(args);
                    MovePoint(args);
                    var button = action == "right" ? "right" : "middle";
                    DesktopInput.WithModifiers(Args.StrArray(args, "modifiers"), () => DesktopInput.Click(button, 1));
                    return Ok(action);
                }

                case "down":
                    RejectModifiersForButtonHold(args, action);
                    DesktopInput.ButtonDown(ButtonOf(args));
                    return Ok(action + " " + ButtonOf(args));

                case "up":
                    RejectModifiersForButtonHold(args, action);
                    DesktopInput.ButtonUp(ButtonOf(args));
                    return Ok(action + " " + ButtonOf(args));

                case "scroll":
                {
                    var amount = Args.Int(args, "amount") ?? 1;
                    var horizontal = Args.Flag(args, "horizontal");
                    DesktopInput.Scroll(amount, horizontal);
                    return Ok(action + (horizontal ? " horizontal " : " ") + DesktopInput.ClampScroll(amount));
                }

                case "drag":
                {
                    EnsurePoint(args);
                    if (!Args.Int(args, "toX").HasValue || !Args.Int(args, "toY").HasValue)
                        throw new InvalidOperationException("drag 需要 toX / toY");
                    var button = ButtonOf(args);
                    DesktopInput.WithModifiers(Args.StrArray(args, "modifiers"), () => DesktopInput.Drag(
                        Args.Int(args, "x").Value, Args.Int(args, "y").Value,
                        Args.Int(args, "toX").Value, Args.Int(args, "toY").Value,
                        Args.Int(args, "steps") ?? 10, button));
                    return Ok(action);
                }

                case "type":
                    var text = Args.Str(args, "text");
                    if (text == null) throw new InvalidOperationException("type 需要 text");
                    DesktopInput.TypeText(text);
                    var snippet = text.Length > 40 ? text.Substring(0, 40) + "…" : text;
                    var how = DesktopInput.UsesClipboard(text) ? "（走剪贴板粘贴，剪贴板内容被覆盖）" : "";
                    return new ToolOutput { Text = "已输入 " + text.Length + " 个字符" + how + "：\"" + snippet + "\"" + DesktopInput.LastFocusNote };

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

        /// <summary>移动目标：x/y（绝对）或 dx/dy（相对当前光标）。</summary>
        private static void MoveTarget(Dictionary<string, object> args, out int x, out int y)
        {
            var ax = Args.Int(args, "x");
            var ay = Args.Int(args, "y");
            if (ax.HasValue && ay.HasValue) { x = ax.Value; y = ay.Value; return; }
            var dx = Args.Int(args, "dx");
            var dy = Args.Int(args, "dy");
            if (dx.HasValue || dy.HasValue)
            {
                int cx, cy;
                DesktopInput.GetCursor(out cx, out cy);
                x = cx + (dx ?? 0);
                y = cy + (dy ?? 0);
                return;
            }
            throw new InvalidOperationException("move 需要 x/y（绝对）或 dx/dy（相对）");
        }

        private static void MovePoint(Dictionary<string, object> args)
        {
            var x = Args.Int(args, "x").Value;
            var y = Args.Int(args, "y").Value;
            DesktopInput.MoveSmooth(x, y);
            DesktopInput.RememberPointTarget(x, y);
        }

        /// <summary>down/up 只按 button；带 modifiers 明确报错（不静默丢，也不假称按住了修饰键）。</summary>
        private static void RejectModifiersForButtonHold(Dictionary<string, object> args, string action)
        {
            var mods = Args.StrArray(args, "modifiers");
            if (mods != null && mods.Length > 0)
                throw new InvalidOperationException(action + " 不支持 modifiers；按住修饰键点击/拖动请用 click / double / right / middle / drag 的 modifiers 参数（它们会自动按住再松开）");
        }

        private static string ButtonOf(Dictionary<string, object> args)
        {
            var b = (Args.Str(args, "button") ?? "left").ToLowerInvariant();
            if (b != "left" && b != "right" && b != "middle")
                throw new InvalidOperationException("未知鼠标键：" + b + "（可用：left / right / middle）");
            return b;
        }

        private static ToolOutput Ok(string action)
        {
            return new ToolOutput { Text = "已执行：" + action };
        }
    }
}
