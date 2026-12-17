// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.IO;
using ThinCoder.Sidebar.Interop;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>music_play 工具（#309）：ABC 谱 → 事件表 → 经 IMidiOut 播出去。</summary>
    internal static class MusicTool
    {
        private static readonly MidiPlayer Player = new MidiPlayer();

        public static ToolOutput Run(Dictionary<string, object> args, ToolContext ctx)
        {
            var action = (Args.Str(args, "action") ?? "").Trim().ToLowerInvariant();
            if (action.Length == 0) action = "play";
            if (action == "stop")
            {
                Player.Stop();
                return new ToolOutput { Text = "已停止演奏" };
            }
            if (action != "play") return ToolRunner.Error("未知 action：" + action + "（play | stop）");

            var abc = Args.Str(args, "abc");
            var path = Args.Str(args, "path");
            if (string.IsNullOrEmpty(abc) && !string.IsNullOrEmpty(path))
            {
                var full = ToolRunner.ResolvePath(ctx, path);
                if (full == null) return ToolRunner.Error("缺 abc 或 path 参数");
                if (!File.Exists(full)) return ToolRunner.Error("文件不存在：" + full);
                abc = File.ReadAllText(full);
            }
            if (string.IsNullOrEmpty(abc)) return ToolRunner.Error("缺 abc 或 path 参数");

            MusicScore score;
            try { score = AbcNotation.Parse(abc); }
            catch (Exception ex) { return ToolRunner.Error("ABC 解析失败：" + ex.Message); }
            if (score.Notes.Count == 0) return ToolRunner.Error("谱里没有可播的音符（ABC 文本为空或不是受支持的写法）");

            IMidiOut midi = MidiOut.Create();
            try { midi.Open(); }
            catch (Exception ex)
            {
                try { midi.Dispose(); } catch { }
                return ToolRunner.Error("MIDI 输出打不开：" + ex.Message);
            }

            Player.Play(score, midi);
            var title = score.Title.Length > 0 ? "《" + score.Title + "》" : "";
            var chList = new List<int>();
            foreach (var n in score.Notes) if (!chList.Contains(n.Channel)) chList.Add(n.Channel);
            chList.Sort();
            var chText = "；通道：" + string.Join(",", chList.ConvertAll(c => (c + 1).ToString()));
            var warn = (score.Warnings.Count > 0 ? "；注意：谱里有未支持的行内字段已忽略：" + string.Join("、", score.Warnings) : "")
                + (score.HasTempoChange ? "；谱里有变速（这里列的是开头速度）" : "");
            return new ToolOutput
            {
                Text = "开始演奏" + title + "：" + score.Notes.Count + " 个音，" + Math.Round(score.TotalMs / 1000.0, 1)
                    + " 秒，速度 " + score.TempoBpm + "（MIDI 后端：" + midi.Name + "）" + chText + warn
            };
        }
    }
}
