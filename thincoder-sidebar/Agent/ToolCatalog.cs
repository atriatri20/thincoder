// 设计 = docs/sidebar/design/PROJECT.md §4
using System.Collections.Generic;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>v1 七件工具的 OpenAI function 定义（JSON Schema）。</summary>
    internal static class ToolCatalog
    {
        public static List<object> Definitions()
        {
            var list = new List<object>();

            list.Add(Function(
                "read_file",
                "Read a UTF-8 text file. Returns its content (optionally a slice).",
                Props(
                    "path", new Dictionary<string, object> { { "type", "string" }, { "description", "Path (absolute, or relative to the workdir)" } },
                    "offset", new Dictionary<string, object> { { "type", "integer" }, { "description", "0-based character offset" } },
                    "limit", new Dictionary<string, object> { { "type", "integer" }, { "description", "Max characters to return" } }),
                new[] { "path" }));

            list.Add(Function(
                "write_file",
                "Write a text file (overwrites). Requires user confirmation.",
                Props(
                    "path", new Dictionary<string, object> { { "type", "string" }, { "description", "Path to write" } },
                    "content", new Dictionary<string, object> { { "type", "string" }, { "description", "Full file content" } }),
                new[] { "path", "content" }));

            list.Add(Function(
                "run_command",
                "Run a PowerShell command in the workdir. Requires user confirmation.",
                Props(
                    "command", new Dictionary<string, object> { { "type", "string" }, { "description", "PowerShell command line" } }),
                new[] { "command" }));

            list.Add(Function(
                "read_image",
                "Read an image file (png/jpg/gif/webp, <=15MB) and return it for viewing.",
                Props(
                    "path", new Dictionary<string, object> { { "type", "string" }, { "description", "Image path" } }),
                new[] { "path" }));

            list.Add(Function(
                "screen_capture",
                "Capture the screen (or a region) as a PNG image.",
                Props(
                    "region", new Dictionary<string, object> { { "type", "string" }, { "description", "Optional x,y,width,height in screen pixels" } }),
                new string[0]));

            list.Add(Function(
                "desktop_control",
                "Operate the Windows desktop: move/click/drag/scroll the mouse, type text, press keys or hotkeys, bring a window to the foreground. Mouse actions take button (left/right/middle) and held modifiers; scroll takes horizontal; move takes dx/dy (relative); get_pos reads the cursor position. UI Automation actions (tree/find/invoke/set_value/toggle) locate controls by name or automationId without coordinates. Requires user confirmation.",
                Props(
                    "action", new Dictionary<string, object> { { "type", "string" }, { "description", "move | click | double | right | middle | down | up | get_pos | scroll | drag | type | key | hotkey | focus | tree | find | invoke | set_value | toggle" } },
                    "x", new Dictionary<string, object> { { "type", "integer" }, { "description", "Screen X (physical pixels)" } },
                    "y", new Dictionary<string, object> { { "type", "integer" }, { "description", "Screen Y (physical pixels)" } },
                    "dx", new Dictionary<string, object> { { "type", "integer" }, { "description", "Relative X delta (move)" } },
                    "dy", new Dictionary<string, object> { { "type", "integer" }, { "description", "Relative Y delta (move)" } },
                    "button", new Dictionary<string, object> { { "type", "string" }, { "description", "Mouse button: left | right | middle (click/double/down/up/drag; default left)" } },
                    "clicks", new Dictionary<string, object> { { "type", "integer" }, { "description", "Click count (1-50, default 1)" } },
                    "amount", new Dictionary<string, object> { { "type", "integer" }, { "description", "Scroll notches (-50..50; positive = up, or right when horizontal)" } },
                    "horizontal", new Dictionary<string, object> { { "type", "boolean" }, { "description", "Scroll horizontally (scroll)" } },
                    "toX", new Dictionary<string, object> { { "type", "integer" }, { "description", "Drag end X" } },
                    "toY", new Dictionary<string, object> { { "type", "integer" }, { "description", "Drag end Y" } },
                    "steps", new Dictionary<string, object> { { "type", "integer" }, { "description", "Drag steps (2-100, default 10)" } },
                    "text", new Dictionary<string, object> { { "type", "string" }, { "description", "Text to type (newline = Enter; long text is pasted via the clipboard)" } },
                    "key", new Dictionary<string, object> { { "type", "string" }, { "description", "Key name (Enter, Tab, Escape, ...) or a single character" } },
                    "modifiers", new Dictionary<string, object> { { "type", "array" }, { "items", new Dictionary<string, object> { { "type", "string" } } }, { "description", "Ctrl | Alt | Shift | Meta (held during key/hotkey/click/double/right/middle/drag; down/up reject it)" } },
                    "window", new Dictionary<string, object> { { "type", "string" }, { "description", "Window title (focus action; optional target window for UIA actions)" } },
                    "name", new Dictionary<string, object> { { "type", "string" }, { "description", "Control name (UI Automation: find/invoke/set_value/toggle)" } },
                    "automationId", new Dictionary<string, object> { { "type", "string" }, { "description", "Control AutomationId (UI Automation)" } },
                    "controlType", new Dictionary<string, object> { { "type", "string" }, { "description", "Control type filter, e.g. Button, Edit, CheckBox (UI Automation)" } },
                    "value", new Dictionary<string, object> { { "type", "string" }, { "description", "Value to set (set_value)" } },
                    "depth", new Dictionary<string, object> { { "type", "integer" }, { "description", "UI Automation tree depth (tree; default 3)" } },
                    "index", new Dictionary<string, object> { { "type", "integer" }, { "description", "Which match to act on when several (UI Automation; default 0)" } },
                    "verify", new Dictionary<string, object> { { "type", "boolean" }, { "description", "Attach a full-screen readback image" } }),
                new[] { "action" }));

            list.Add(Function(
                "music_play",
                "Play music from ABC notation: parse the score and send the notes to MIDI. Give `abc` text or a `path` to an .abc file; use action 'stop' to stop playback. Multi-voice scores: `V:1` / `V:2` lines or inline `[V:1]` switches — voices play in parallel. MIDI channels: `V:n channel=10` (1–16; 10 = GM drums) or `%%MIDI channel 10`; `V:n program=N` (0–127) picks an instrument for that voice.",
                Props(
                    "action", new Dictionary<string, object> { { "type", "string" }, { "description", "play | stop (default play)" } },
                    "abc", new Dictionary<string, object> { { "type", "string" }, { "description", "ABC notation text, e.g. \"X:1\\nT:Scale\\nM:4/4\\nL:1/4\\nQ:1/4=120\\nK:C\\nC D E F |\"" } },
                    "path", new Dictionary<string, object> { { "type", "string" }, { "description", "Path to an .abc file (used when abc is not given)" } }),
                new string[0]));

            return list;
        }

        private static Dictionary<string, object> Function(
            string name,
            string description,
            Dictionary<string, object> properties,
            string[] required)
        {
            var parameters = new Dictionary<string, object>
            {
                { "type", "object" },
                { "properties", properties },
                { "required", required }
            };
            return new Dictionary<string, object>
            {
                { "type", "function" },
                {
                    "function", new Dictionary<string, object>
                    {
                        { "name", name },
                        { "description", description },
                        { "parameters", parameters }
                    }
                }
            };
        }

        private static Dictionary<string, object> Props(params object[] pairs)
        {
            var props = new Dictionary<string, object>();
            for (int i = 0; i + 1 < pairs.Length; i += 2)
            {
                props[(string)pairs[i]] = pairs[i + 1];
            }
            return props;
        }
    }
}
