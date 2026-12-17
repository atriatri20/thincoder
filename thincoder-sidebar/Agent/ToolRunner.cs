// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace ThinCoder.Sidebar.Agent
{
    internal sealed class ToolContext
    {
        public string WorkDir = "";
        public bool VisionEnabled;
    }

    internal sealed class ToolOutput
    {
        public string Text = "";
        public string ImageDataUrl;
    }

    /// <summary>九件工具的确认判据、摘要与分发。</summary>
    internal static class ToolRunner
    {
        private const int CommandTimeoutSeconds = 120;

        public static bool NeedsConfirm(string name)
        {
            return name == "write_file" || name == "run_command" || name == "desktop_control";
        }

        public static string Summarize(string name, Dictionary<string, object> args, ToolContext ctx = null)
        {
            if (name == "write_file")
            {
                var content = Args.Str(args, "content") ?? "";
                var path = Args.Str(args, "path") ?? "";
                string before = null;
                try
                {
                    var full = ctx != null ? ResolvePath(ctx, path) : null;
                    if (full != null && File.Exists(full)) before = File.ReadAllText(full);
                }
                catch { }
                return "写文件 " + path + "（" + content.Length + " 字符）：\n" + DiffPreview(before, content);
            }
            if (name == "run_command") return "执行命令：" + Args.Str(args, "command");
            if (name == "desktop_control")
            {
                var action = Args.Str(args, "action") ?? "";
                var x = Args.Int(args, "x");
                var y = Args.Int(args, "y");
                var extra = "";
                if (action == "get_pos") extra = "（读光标位置）";
                else if (action == "move" && !x.HasValue)
                {
                    var ddx = Args.Int(args, "dx");
                    var ddy = Args.Int(args, "dy");
                    if (ddx.HasValue || ddy.HasValue) extra = " dx=" + (ddx ?? 0) + " dy=" + (ddy ?? 0);
                }
                else if (action == "type")
                {
                    var text = Args.Str(args, "text") ?? "";
                    extra = " \"" + (text.Length > 40 ? text.Substring(0, 40) + "…" : text) + "\"";
                }
                else if (action == "key" || action == "hotkey") extra = " " + (Args.Str(args, "key") ?? "");
                else if (action == "focus") extra = " " + (Args.Str(args, "window") ?? "");
                else if (action == "tree" || action == "find" || action == "invoke" || action == "set_value" || action == "toggle")
                {
                    var target = Args.Str(args, "name") ?? Args.Str(args, "automationId") ?? "";
                    var win = Args.Str(args, "window");
                    if (target.Length > 0) extra += " " + target;
                    if (!string.IsNullOrEmpty(win)) extra += " @" + win;
                    if (action == "set_value")
                    {
                        var val = Args.Str(args, "value") ?? "";
                        extra += " = \"" + (val.Length > 40 ? val.Substring(0, 40) + "…" : val) + "\"";
                    }
                }
                else if (action == "click" || action == "double" || action == "drag" || action == "down" || action == "up")
                {
                    var btn = Args.Str(args, "button");
                    if (!string.IsNullOrEmpty(btn)) extra += " " + btn;
                    if (action != "down" && action != "up")
                    {
                        var mods = Args.StrArray(args, "modifiers");
                        if (mods != null && mods.Length > 0) extra += " +" + string.Join("+", mods);
                    }
                }
                return "操作桌面：" + action + extra + (x.HasValue ? " (" + x.Value + ", " + y.GetValueOrDefault() + ")" : "");
            }
            if (name == "music_play")
            {
                var action = Args.Str(args, "action") ?? "play";
                if (action == "stop") return "演奏：停止";
                var src = Args.Str(args, "abc") ?? Args.Str(args, "path") ?? "";
                return "演奏谱子（" + src.Length + " 字符）";
            }
            if (name == "scanner_scan")
            {
                var action = Args.Str(args, "action") ?? "scan";
                if (action == "devices") return "扫描：列 WIA 扫描仪";
                return "扫描：device " + (Args.Int(args, "device") ?? 0) + "，dpi " + (Args.Int(args, "dpi") ?? 200)
                    + "，" + (Args.Str(args, "color") ?? "color") + "，" + (Args.Str(args, "format") ?? "png");
            }
            if (name == "camera_capture")
            {
                var action = Args.Str(args, "action") ?? "capture";
                if (action == "devices") return "摄像头：列摄像头";
                return "摄像头：device " + (Args.Int(args, "device") ?? 0) + "，timeout " + (Args.Int(args, "timeout") ?? 5) + " 秒，" + (Args.Str(args, "format") ?? "png");
            }
            return name;
        }

        /// <summary>三件图像相关工具：未启用视觉时本地拒（门在确认卡之前判）。</summary>
        public static bool IsVisionGated(string name)
        {
            return name == "read_image" || name == "screen_capture" || name == "desktop_control";
        }

        public static async Task<ToolOutput> ExecuteAsync(string name, Dictionary<string, object> args, ToolContext ctx, CancellationToken ct)
        {
            // 视觉门：图像相关工具（read_image / screen_capture / desktop_control / scanner_scan 的 scan / camera_capture 的 capture；后两者在各自工具内部判）在默认（未勾「本模型支持图像输入」）时本地显式拒、不发带图请求。
            if (!ctx.VisionEnabled && IsVisionGated(name))
            {
                return Error("未启用视觉：没有拿到任何画面、也没有发出带图请求（先在侧栏底部勾「本模型支持图像输入」）。" +
                    "请直接告诉用户看不到，不要猜测或描述屏幕/图片内容。");
            }

            switch (name)
            {
                case "read_file": return ReadFile(args, ctx);
                case "write_file": return WriteFile(args, ctx);
                case "run_command": return await RunCommandAsync(args, ctx, ct).ConfigureAwait(false);
                case "read_image": return ImageTools.ReadImage(args, ctx);
                case "screen_capture": return ImageTools.ScreenCapture(args, ctx);
                case "desktop_control": return DesktopControlTool.Run(args, ctx);
                case "music_play": return MusicTool.Run(args, ctx, ct);
                case "scanner_scan": return ScannerTool.Run(args, ctx, ct);
                case "camera_capture": return CameraTool.Run(args, ctx, ct);
                default: return Error("未知工具：" + name);
            }
        }

        public static string ResolvePath(ToolContext ctx, string path)
        {
            if (string.IsNullOrEmpty(path)) return null;
            path = ConfigReader.ExpandHome(path);
            if (Path.IsPathRooted(path)) return path;
            return Path.GetFullPath(Path.Combine(ctx.WorkDir ?? "", path));
        }

        private static ToolOutput ReadFile(Dictionary<string, object> args, ToolContext ctx)
        {
            var path = ResolvePath(ctx, Args.Str(args, "path"));
            if (path == null) return Error("缺 path 参数");
            if (!File.Exists(path)) return Error("文件不存在：" + path);

            var text = File.ReadAllText(path);
            var offset = Args.Int(args, "offset") ?? 0;
            var limit = Args.Int(args, "limit") ?? 60000;

            if (offset < 0) offset = 0;
            if (limit < 1) limit = 1;
            if (offset > text.Length) offset = text.Length;
            var slice = text.Substring(offset, Math.Min(limit, text.Length - offset));

            var note = (offset > 0 || offset + slice.Length < text.Length)
                ? "\n（切片：offset " + offset + "，共 " + text.Length + " 字符）"
                : "";
            return new ToolOutput { Text = slice + note };
        }

        /// <summary>行级差异预览（确认卡用）：公共前后缀之内的变动行用 - / + 列出来。</summary>
        private static string DiffPreview(string before, string after)
        {
            if (before == null) return "（新建文件）" + (after.Length > 200 ? after.Substring(0, 200) + "…" : after);
            var b = before.Replace("\r\n", "\n").Split('\n');
            var a = after.Replace("\r\n", "\n").Split('\n');
            int prefix = 0;
            while (prefix < b.Length && prefix < a.Length && b[prefix] == a[prefix]) prefix++;
            int suffix = 0;
            while (suffix < b.Length - prefix && suffix < a.Length - prefix
                   && b[b.Length - 1 - suffix] == a[a.Length - 1 - suffix]) suffix++;

            var sb = new StringBuilder();
            sb.Append("（−").Append(b.Length - prefix - suffix).Append(" / +").Append(a.Length - prefix - suffix).Append(" 行）");
            const int MaxLines = 24;
            int shown = 0;
            for (int i = prefix; i < b.Length - suffix && shown < MaxLines; i++, shown++)
                sb.Append("\n- ").Append(b[i]);
            for (int i = prefix; i < a.Length - suffix && shown < MaxLines; i++, shown++)
                sb.Append("\n+ ").Append(a[i]);
            if (shown >= MaxLines) sb.Append("\n…");
            return sb.ToString();
        }

        private static ToolOutput WriteFile(Dictionary<string, object> args, ToolContext ctx)
        {
            var path = ResolvePath(ctx, Args.Str(args, "path"));
            if (path == null) return Error("缺 path 参数");
            var content = Args.Str(args, "content") ?? "";

            var before = File.Exists(path) ? File.ReadAllText(path) : null;
            var backup = before == null ? "" : Backup(path, before);
            var dir = Path.GetDirectoryName(path);
            if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir)) Directory.CreateDirectory(dir);
            File.WriteAllText(path, content, new UTF8Encoding(false));

            var diff = before == null ? "新建文件" : DiffSummary(before, content);
            return new ToolOutput { Text = "已写入 " + content.Length + " 字符：" + path + "（" + diff + backup + "）" };
        }

        /// <summary>写前备份旧内容到 ~/.thincoder/sidebar-backups/。</summary>
        private static string Backup(string path, string before)
        {
            try
            {
                var dir = Path.Combine(ConfigReader.ConfigDir, "sidebar-backups");
                Directory.CreateDirectory(dir);
                var name = DateTime.Now.ToString("yyyyMMdd-HHmmss-fff") + "-" + Path.GetFileName(path);
                File.WriteAllText(Path.Combine(dir, name), before, new UTF8Encoding(false));
                return "，旧内容备份 " + name;
            }
            catch { return ""; }
        }

        private static string DiffSummary(string before, string after)
        {
            var b = before.Replace("\r\n", "\n").Split('\n');
            var a = after.Replace("\r\n", "\n").Split('\n');
            int prefix = 0;
            while (prefix < b.Length && prefix < a.Length && b[prefix] == a[prefix]) prefix++;
            int suffix = 0;
            while (suffix < b.Length - prefix && suffix < a.Length - prefix
                   && b[b.Length - 1 - suffix] == a[a.Length - 1 - suffix]) suffix++;
            return "+" + (a.Length - prefix - suffix) + " −" + (b.Length - prefix - suffix) + " 行";
        }

        private static async Task<ToolOutput> RunCommandAsync(Dictionary<string, object> args, ToolContext ctx, CancellationToken ct)
        {
            var command = Args.Str(args, "command");
            if (string.IsNullOrEmpty(command)) return Error("缺 command 参数");

            var encoded = Convert.ToBase64String(Encoding.Unicode.GetBytes(command));
            var startInfo = new ProcessStartInfo
            {
                FileName = "powershell.exe",
                Arguments = "-NoProfile -NonInteractive -EncodedCommand " + encoded,
                WorkingDirectory = string.IsNullOrEmpty(ctx.WorkDir) ? Environment.CurrentDirectory : ctx.WorkDir,
                UseShellExecute = false,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                CreateNoWindow = true
            };

            using (var process = new Process { StartInfo = startInfo })
            {
                var sw = Stopwatch.StartNew();
                process.Start();
                var stdoutTask = process.StandardOutput.ReadToEndAsync();
                var stderrTask = process.StandardError.ReadToEndAsync();

                var deadline = DateTime.UtcNow.AddSeconds(CommandTimeoutSeconds);
                var timedOut = false;
                while (!process.HasExited)
                {
                    if (ct.IsCancellationRequested)
                    {
                        KillQuietly(process);
                        ct.ThrowIfCancellationRequested();
                    }
                    if (DateTime.UtcNow > deadline)
                    {
                        timedOut = true;
                        KillQuietly(process);
                        break;
                    }
                    await Task.Delay(100).ConfigureAwait(false);
                }

                var stdout = await stdoutTask.ConfigureAwait(false);
                var stderr = await stderrTask.ConfigureAwait(false);
                sw.Stop();
                var text = stdout;
                if (!string.IsNullOrEmpty(stderr))
                {
                    var cleaned = CleanStderr(stderr);
                    if (cleaned.Length > 0) text += "\n[stderr]\n" + cleaned;
                }
                if (timedOut) text += "\n（命令超时：" + CommandTimeoutSeconds + " 秒，已杀进程）";
                var code = timedOut ? -1 : process.ExitCode;
                text += "\n[exit=" + code + " ，" + (int)sw.Elapsed.TotalMilliseconds + " ms]";
                return new ToolOutput { Text = text };
            }
        }

        /// <summary>剥掉 PowerShell 的 CLIXML 噪音（`#&lt; CLIXML … &lt;/Objs&gt;`）。</summary>
        private static string CleanStderr(string stderr)
        {
            if (string.IsNullOrEmpty(stderr)) return "";
            var text = stderr;
            var marker = text.IndexOf("#< CLIXML", StringComparison.Ordinal);
            if (marker >= 0)
            {
                var after = text.IndexOf("</Objs>", marker, StringComparison.Ordinal);
                text = after >= 0
                    ? text.Substring(0, marker) + text.Substring(after + "</Objs>".Length)
                    : text.Substring(0, marker);
            }
            return text.Trim();
        }

        private static void KillQuietly(Process process)
        {
            try { if (!process.HasExited) process.Kill(); }
            catch { }
        }

        public static ToolOutput Error(string message)
        {
            return new ToolOutput { Text = "错误：" + message };
        }
    }
}
