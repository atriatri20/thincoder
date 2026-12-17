// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Threading;
using ThinCoder.Sidebar.Interop;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>music_play 工具（#309/#312/#313）：ABC 谱播放 + WinMM MIDI 全能力的控制动作。</summary>
    internal static class MusicTool
    {
        private static readonly MidiPlayer Player = new MidiPlayer();

        public static ToolOutput Run(Dictionary<string, object> args, ToolContext ctx, CancellationToken ct)
        {
            var action = (Args.Str(args, "action") ?? "").Trim().ToLowerInvariant();
            if (action.Length == 0) action = "play";

            switch (action)
            {
                case "play": return Play(args, ctx);
                case "stop": Player.Stop(); return new ToolOutput { Text = "已停止演奏" };
                case "devices": return Devices();
                case "send": return Send(args);
                case "sysex": return Sysex(args, ct);
                case "volume": return Volume(args);
                case "position": return Position();
                case "reset": return Reset(args);
                case "listen": return Listen(args, ct);
            }
            return ToolRunner.Error("未知 action：" + action + "（play | stop | devices | send | sysex | volume | position | reset | listen）");
        }

        private static ToolOutput Play(Dictionary<string, object> args, ToolContext ctx)
        {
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
            try { midi.Open(DeviceArg(args)); }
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

        private static ToolOutput Devices()
        {
            var errors = new List<string>();
            var outs = WinMmMidi.ListOutputs(errors);
            var ins = WinMmMidi.ListInputs(errors);
            var sb = new StringBuilder();
            sb.Append("MIDI 输出设备：").Append(outs.Count).Append(" 个");
            foreach (var d in outs)
            {
                sb.Append("\n  [").Append(d.Index).Append("] ").Append(d.Name)
                    .Append(" — ").Append(d.TechnologyName)
                    .Append("；音色 ").Append(d.Voices)
                    .Append("，音符 ").Append(d.Notes)
                    .Append("，通道掩码 0x").Append(d.ChannelMask.ToString("X4"))
                    .Append("；音量 ").Append(d.SupportsVolume ? (d.SupportsLrVolume ? "支持（左/右）" : "支持") : "不支持")
                    .Append("；驱动 ").Append(d.DriverVersionText)
                    .Append("；mid/pid ").Append(d.Mid).Append("/").Append(d.Pid);
            }
            sb.Append("\nMIDI 输入设备：").Append(ins.Count).Append(" 个");
            foreach (var d in ins)
            {
                sb.Append("\n  [").Append(d.Index).Append("] ").Append(d.Name)
                    .Append(" — 驱动 ").Append(d.DriverVersionText)
                    .Append("；mid/pid ").Append(d.Mid).Append("/").Append(d.Pid);
            }
            sb.Append("\n（`device` 参数写上面的设备号；输出不写默认 MIDI_MAPPER 系统映射，输入不写默认 0）");
            if (errors.Count > 0) sb.Append("\n注意：").Append(string.Join("；", errors));
            return new ToolOutput { Text = sb.ToString() };
        }

        private static ToolOutput Send(Dictionary<string, object> args)
        {
            byte[] bytes;
            string err;
            if (!MidiText.TryParseHex(Args.Str(args, "msg"), out bytes, out err)) return ToolRunner.Error(err);
            if (bytes.Length > 3) return ToolRunner.Error("`send` 只发 1–3 字节短消息（长消息 / SysEx 用 `sysex`）");
            if (bytes[0] < 0x80) return ToolRunner.Error("短消息第一个字节必须是状态字节（0x80–0xFF）");
            if (bytes.Length == 1 && bytes[0] < 0xF8) return ToolRunner.Error("1 字节短消息只能是系统实时消息（0xF8–0xFF）");
            for (int i = 1; i < bytes.Length; i++)
                if (bytes[i] > 0x7F) return ToolRunner.Error("MIDI 数据字节必须 ≤ 0x7F（收到 " + bytes[i].ToString("X2") + "）");

            uint packed = bytes[0];
            if (bytes.Length > 1) packed |= (uint)bytes[1] << 8;
            if (bytes.Length > 2) packed |= (uint)bytes[2] << 16;

            IMidiOut midi = MidiOut.Create();
            try
            {
                midi.Open(DeviceArg(args));
                midi.SendShort(packed);
            }
            catch (Exception ex) { try { midi.Dispose(); } catch { } return ToolRunner.Error(ex.Message); }
            try { midi.Dispose(); } catch { }
            return new ToolOutput { Text = "已发送 " + MidiText.HexOf(bytes) + "：" + MidiText.DescribeShort(bytes) };
        }

        private static ToolOutput Sysex(Dictionary<string, object> args, CancellationToken ct)
        {
            byte[] bytes;
            string err;
            if (!MidiText.TryParseHex(Args.Str(args, "msg"), out bytes, out err)) return ToolRunner.Error(err);
            if (bytes[0] != 0xF0) return ToolRunner.Error("SysEx 应以 F0 开头（收到 " + bytes[0].ToString("X2") + "）");
            if (bytes[bytes.Length - 1] != 0xF7) return ToolRunner.Error("SysEx 应以 F7 结尾（收到 " + bytes[bytes.Length - 1].ToString("X2") + "）");
            for (int i = 1; i < bytes.Length - 1; i++)
                if (bytes[i] > 0x7F) return ToolRunner.Error("SysEx 数据字节必须 ≤ 0x7F（第 " + (i + 1) + " 字节是 " + bytes[i].ToString("X2") + "）");

            IMidiOut midi = MidiOut.Create();
            try
            {
                midi.Open(DeviceArg(args));
                midi.SendLong(bytes, ct);
            }
            catch (Exception ex) { try { midi.Dispose(); } catch { } return ToolRunner.Error(ex.Message); }
            try { midi.Dispose(); } catch { }
            var hex = MidiText.HexOf(bytes);
            if (hex.Length > 96) hex = hex.Substring(0, 93) + "…";
            return new ToolOutput { Text = "已发送 SysEx（" + bytes.Length + " 字节）：" + hex };
        }

        private static ToolOutput Volume(Dictionary<string, object> args)
        {
            var v = Args.Int(args, "value");
            if (v.HasValue && (v.Value < 0 || v.Value > 0xFFFF))
                return ToolRunner.Error("value 应在 0–65535（低 16 位是左声道、高 16 位是右声道）");
            IMidiOut midi = MidiOut.Create();
            try { midi.Open(DeviceArg(args)); }
            catch (Exception ex) { try { midi.Dispose(); } catch { } return ToolRunner.Error(ex.Message); }
            try
            {
                if (v.HasValue)
                {
                    var rc = midi.SetVolume((uint)v.Value);
                    if (rc != 0) return ToolRunner.Error("midiOutSetVolume 失败：" + WinMmMidi.ErrorText(rc));
                    return new ToolOutput { Text = "MIDI 音量设为 " + v.Value + "（左 " + (v.Value & 0xFFFF) + "，右 " + (v.Value >> 16) + "）" };
                }
                uint vol;
                var rc2 = midi.GetVolume(out vol);
                if (rc2 != 0) return ToolRunner.Error("midiOutGetVolume 失败：" + WinMmMidi.ErrorText(rc2));
                return new ToolOutput { Text = "MIDI 音量 " + vol + "（左 " + (vol & 0xFFFF) + "，右 " + (vol >> 16) + "）" };
            }
            finally { try { midi.Dispose(); } catch { } }
        }

        private static ToolOutput Position()
        {
            var info = Player.GetPlaybackInfo();
            if (info == null) return new ToolOutput { Text = "当前没在播放（没有打开的 MIDI 输出）" };
            var sb = new StringBuilder();
            sb.Append("播放中：").Append(Math.Round(info.ElapsedMs / 1000.0, 1)).Append(" / ").Append(Math.Round(info.TotalMs / 1000.0, 1)).Append(" 秒");
            try
            {
                uint wType, v1, v2;
                var rc = info.Midi.GetPosition(out wType, out v1, out v2);
                if (rc != 0) sb.Append("；midiOutGetPosition 失败：").Append(WinMmMidi.ErrorText(rc));
                else if (wType == NativeMethods.TIME_TICKS) sb.Append("；midiOutGetPosition：").Append(v1).Append(" tick");
                else if (wType == NativeMethods.TIME_MS) sb.Append("；midiOutGetPosition：").Append(v1).Append(" ms");
                else if (wType == NativeMethods.TIME_BYTES) sb.Append("；midiOutGetPosition：").Append(v1).Append(" 字节");
                else sb.Append("；midiOutGetPosition：wType=0x").Append(wType.ToString("X")).Append(" 值 ").Append(v1);
            }
            catch (Exception ex) { sb.Append("；midiOutGetPosition 出错：").Append(ex.Message); }
            return new ToolOutput { Text = sb.ToString() };
        }

        private static ToolOutput Reset(Dictionary<string, object> args)
        {
            Player.Stop();   // 正在播就先停（AllNotesOff 含 CC123 + midiOutReset）
            IMidiOut midi = MidiOut.Create();
            try
            {
                midi.Open(DeviceArg(args));
                var rc = midi.Reset();
                if (rc != 0) return ToolRunner.Error("midiOutReset 失败：" + WinMmMidi.ErrorText(rc));
            }
            catch (Exception ex) { try { midi.Dispose(); } catch { } return ToolRunner.Error(ex.Message); }
            try { midi.Dispose(); } catch { }
            return new ToolOutput { Text = "已复位 MIDI 输出（midiOutReset）：所有音停" };
        }

        private static ToolOutput Listen(Dictionary<string, object> args, CancellationToken ct)
        {
            var sec = Args.Int(args, "seconds");
            int seconds = sec.HasValue ? sec.Value : 3;
            if (seconds < 1) seconds = 1;
            if (seconds > 30) seconds = 30;
            var dev = Args.Int(args, "device");
            int device = dev.HasValue ? dev.Value : 0;
            string err;
            var raw = WinMmMidi.ListenRaw(device, seconds, ct, out err);
            if (err != null) return ToolRunner.Error(err);
            var msgs = MidiText.SplitMessages(raw);
            if (msgs.Count == 0) return new ToolOutput { Text = "监听了 " + seconds + " 秒 MIDI 输入：没收到消息" };
            var sb = new StringBuilder();
            sb.Append("监听了 ").Append(seconds).Append(" 秒 MIDI 输入：收到 ").Append(msgs.Count).Append(" 条");
            for (int i = 0; i < msgs.Count && i < 50; i++)
                sb.Append("\n  ").Append(MidiText.HexOf(msgs[i])).Append(" — ").Append(MidiText.DescribeShort(msgs[i]));
            if (msgs.Count > 50) sb.Append("\n  …另外 ").Append(msgs.Count - 50).Append(" 条");
            return new ToolOutput { Text = sb.ToString() };
        }

        private static int DeviceArg(Dictionary<string, object> args)
        {
            var d = Args.Int(args, "device");
            return d.HasValue ? d.Value : -1;
        }
    }
}
