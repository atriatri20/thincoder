// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Text;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>AgentLoop 的会话显示 / 用量 / 系统提示段（PARTIAL，与 AgentLoop.cs 同一个类）。</summary>
    internal sealed partial class AgentLoop
    {
        private void SendSessions()
        {
            var items = new List<object>();
            foreach (var s in SessionStore.List())
            {
                items.Add(new Dictionary<string, object>
                {
                    { "id", s.Id },
                    { "title", string.IsNullOrEmpty(s.Title) ? DefaultTitle : s.Title },
                    { "updatedAt", s.UpdatedAt }
                });
            }
            _bridge.Send("sessions", new Dictionary<string, object>
            {
                { "items", items },
                { "currentId", _session != null ? _session.Id : "" }
            });
        }

        private void SendHistory()
        {
            var items = new List<object>();
            if (_session != null)
            {
                foreach (var m in _session.Messages)
                {
                    var role = m.ContainsKey("role") && m["role"] != null ? m["role"].ToString() : "";
                    if (role == "system") continue;
                    var text = m.ContainsKey("content") ? ContentText(m["content"]) : "";
                    if (role == "assistant" && m.ContainsKey("tool_calls") && string.IsNullOrEmpty(text)) text = "（调用工具）";
                    var displayRole = role == "assistant" ? "assistant" : (role == "user" ? "user" : "tool");
                    var item = new Dictionary<string, object> { { "role", displayRole }, { "text", text } };
                    var imgRef = FirstImageRef(m);
                    if (imgRef != null)
                    {
                        // 回放缩略图走虚拟主机 URL（sidebarimg.local → images 目录）；不内嵌 base64，
                        // 否则历史一多条桥消息就是几十 MB（WebView2 并发/丢弃，重启时历史空白）。
                        var url = ImageStore.UrlOf(imgRef);
                        if (url != null) { item["image"] = url; item["imageId"] = imgRef; }
                    }
                    items.Add(item);
                }
            }
            _bridge.Send("history", new Dictionary<string, object>
            {
                { "items", items },
                { "usage", UsageEstimate() }
            });
        }

        private static string FirstImageRef(Dictionary<string, object> m)
        {
            if (!m.ContainsKey("content")) return null;
            var parts = m["content"] as System.Collections.IList;
            if (parts == null) return null;
            foreach (var p in parts)
            {
                var d = p as Dictionary<string, object>;
                if (d == null || !d.ContainsKey("image_url")) continue;
                var iu = d["image_url"] as Dictionary<string, object>;
                if (iu == null || !iu.ContainsKey("url") || iu["url"] == null) continue;
                var url = iu["url"].ToString();
                if (url.StartsWith(ImageStore.Scheme, StringComparison.Ordinal)) return url.Substring(ImageStore.Scheme.Length);
            }
            return null;
        }

        private static string ContentText(object content)
        {
            if (content == null) return "";
            var text = content as string;
            if (text != null) return text;
            var parts = content as System.Collections.IList;
            if (parts == null) return content.ToString();
            var sb = new StringBuilder();
            foreach (var part in parts)
            {
                var d = part as Dictionary<string, object>;
                if (d == null) continue;
                if (d.ContainsKey("text") && d["text"] != null) sb.Append(d["text"]);
                else if (d.ContainsKey("type") && d["type"] != null && d["type"].ToString() == "image_url") sb.Append("[图片]");
            }
            return sb.ToString();
        }

        private long UsageEstimate()
        {
            if (_session == null) return 0;
            long chars = 0;
            foreach (var m in _session.Messages)
            {
                if (m.ContainsKey("content")) chars += ContentText(m["content"]).Length;
                if (m.ContainsKey("tool_calls") && m["tool_calls"] != null)
                {
                    try { chars += Json.Stringify(m["tool_calls"]).Length; }
                    catch { }
                }
            }
            return chars / 4;
        }

        private void EnsureSystemMessage(SessionRecord session)
        {
            var fresh = SystemMessage();
            if (session.Messages.Count > 0
                && session.Messages[0].ContainsKey("role")
                && session.Messages[0]["role"] != null
                && session.Messages[0]["role"].ToString() == "system")
            {
                // 提示词会改版：老会话里存的是旧版系统提示，每次跑前刷成当前版本。
                session.Messages[0] = fresh;
            }
            else
            {
                session.Messages.Insert(0, fresh);
            }
        }

        private Dictionary<string, object> SystemMessage()
        {
            var content = _systemPrompt;
            if (string.IsNullOrEmpty(content))
            {
                content =
                    "你是 ThinCoder Sidebar 的助手：在 Windows 右侧常驻栏里帮用户完成本机上的活。" +
                    "可用工具读写文件、执行 PowerShell 命令、读图、截屏、操作桌面、演奏和控制 MIDI（music_play：ABC 谱播放、列 MIDI 设备、发任意 MIDI 消息 / SysEx、音量 / 位置 / 复位 / 输入监听）、用 Windows 扫描仪扫描（scanner_scan：WIA）、用摄像头拍照（camera_capture：Media Foundation）。" +
                    "写文件、执行命令、操作桌面之前需要用户确认；图像类工具需要用户已启用视觉。" +
                    "做本机上的活时多使用软件：能用 desktop_control（鼠标 / 键盘、UI Automation 的 tree / find / invoke / set_value / toggle、截图回读）直接操作窗口和控件就多用它，别老是执行命令（run_command）——用户喜欢看到你和软件一步一步的互动，不是只要一个最后的结果。" +
                    "工具返回错误或没有返回图像时，照实告诉用户并停下，绝不猜测或编造工具没给你的内容" +
                    "（例如没拿到画面就不要描述屏幕上有什么）。" +
                    "回答用用户的语言。";
            }
            return new Dictionary<string, object>
            {
                { "role", "system" },
                { "content", content }
            };
        }
    }
}
