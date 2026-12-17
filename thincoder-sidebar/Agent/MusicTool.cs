// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Globalization;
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

            Player.Stop();   // 先停旧曲、放掉旧句柄：不然 midiOutOpen 会报 WinMM 4（设备被占用）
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
            var warn = (score.Warnings.Count > 0 ? "；注意：谱里有被忽略的字段：" + string.Join("、", score.Warnings) : "")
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

            bool owned = false;
            IMidiOut midi = null;
            lock (Player.SyncRoot)   // 借播放句柄期间挡住播放线程的 Close（#314）
            {
                try
                {
                    midi = OpenMidi(args, out owned);
                    midi.SendShort(packed);
                }
                catch (Exception ex) { if (owned && midi != null) { try { midi.Dispose(); } catch { } } return ToolRunner.Error(ex.Message); }
                if (owned) { try { midi.Dispose(); } catch { } }
            }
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

            bool owned = false;
            IMidiOut midi = null;
            lock (Player.SyncRoot)   // 借播放句柄期间挡住播放线程的 Close（#314）
            {
                try
                {
                    midi = OpenMidi(args, out owned);
                    midi.SendLong(bytes, ct);
                }
                catch (Exception ex) { if (owned && midi != null) { try { midi.Dispose(); } catch { } } return ToolRunner.Error(ex.Message); }
                if (owned) { try { midi.Dispose(); } catch { } }
            }
            var hex = MidiText.HexOf(bytes);
            if (hex.Length > 96) hex = hex.Substring(0, 93) + "…";
            return new ToolOutput { Text = "已发送 SysEx（" + bytes.Length + " 字节）：" + hex };
        }

        private static ToolOutput Volume(Dictionary<string, object> args)
        {
            long? v = null;
            var raw = Args.Str(args, "value");
            if (raw != null)
            {
                long parsed;
                if (!long.TryParse(raw.Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out parsed) || parsed < 0 || parsed > 0xFFFFFFFFL)
                    return ToolRunner.Error("value 应在 0–4294967295（0xFFFFFFFF；低 16 位是左声道、高 16 位是右声道）");
                v = parsed;
            }
            lock (Player.SyncRoot)   // 借播放句柄期间挡住播放线程的 Close（#314）
            {
                bool owned = false;
                IMidiOut midi = null;
                try
                {
                    midi = OpenMidi(args, out owned);
                    if (v.HasValue)
                    {
                        var rc = midi.SetVolume((uint)v.Value);
                        if (rc == 0)
                            return new ToolOutput { Text = "MIDI 音量设为 " + v.Value + "（左 " + (v.Value & 0xFFFF) + "，右 " + ((v.Value >> 16) & 0xFFFF) + "）" };
                        if (rc == 8)   // MMSYSERR_NOTSUPPORTED → 自动退化成通道 1 的 CC7（通道音量）
                        {
                            int cc = MidiText.Cc7FromVolume((uint)v.Value);
                            midi.SendShort((uint)(0xB0 | (7 << 8) | (cc << 16)));
                            var note = owned ? "；注意：这条 CC7 发在临时端口上（端口随即关闭），设备可能会重置通道音量（播放中且省略 device 时才会走正在用的端口）" : "";
                            return new ToolOutput { Text = "midiOutSetVolume 不支持（" + WinMmMidi.ErrorText(rc) + "）；已改用通道 1 的 CC7 = " + cc + "（由 value " + v.Value + " 换算）代替" + note };
                        }
                        return ToolRunner.Error("midiOutSetVolume 失败：" + WinMmMidi.ErrorText(rc) + VolumeHint);
                    }
                    uint vol;
                    var rc2 = midi.GetVolume(out vol);
                    if (rc2 == 0) return new ToolOutput { Text = "MIDI 音量 " + vol + "（左 " + (vol & 0xFFFF) + "，右 " + ((vol >> 16) & 0xFFFF) + "）" };
                    if (rc2 == 8)
                        return ToolRunner.Error("midiOutGetVolume 失败：" + WinMmMidi.ErrorText(rc2) + "；读不了音量，设音量可用 value（会自动退化成通道 1 的 CC7）");
                    return ToolRunner.Error("midiOutGetVolume 失败：" + WinMmMidi.ErrorText(rc2) + VolumeHint);
                }
                catch (Exception ex) { return ToolRunner.Error(ex.Message); }
                finally { if (owned && midi != null) { try { midi.Dispose(); } catch { } } }
            }
        }

        private static ToolOutput Position()
        {
            var info = Player.GetPlaybackInfo();
            if (info == null) return new ToolOutput { Text = "当前没在播放（没有打开的 MIDI 输出）" };
            // WinMM 的 MIDI 输出没有位置查询 API（midiOutGetPosition 不存在，waveOutGetPosition 才有），
            // 进度用播放线程的 Stopwatch（#314）。
            return new ToolOutput
            {
                Text = "播放中：" + Math.Round(info.ElapsedMs / 1000.0, 1) + " / " + Math.Round(info.TotalMs / 1000.0, 1)
                    + " 秒（进度来自播放线程 Stopwatch）"
            };
        }

        private static ToolOutput Reset(Dictionary<string, object> args)
        {
            bool didPlaying = false;
            lock (Player.SyncRoot)
            {
                var info = Player.GetPlaybackInfo();
                if (info != null && info.Midi != null)
                {
                    try
                    {
                        var r0 = info.Midi.Reset();
                        if (r0 != 0) return ToolRunner.Error("midiOutReset 失败：" + WinMmMidi.ErrorText(r0));
                        didPlaying = true;
                    }
                    catch (Exception ex) { return ToolRunner.Error(ex.Message); }
                }
            }
            if (didPlaying)
            {
                Player.Stop();   // 重新看：这里在锁外 join 播放线程（Stop 内还有 AllNotesOff）
                return new ToolOutput { Text = "已复位 MIDI 输出（midiOutReset，播放中的那个设备）：所有音停" };
            }
            IMidiOut midi = MidiOut.Create();
            try
            {
                midi.Open(DeviceArg(args));
                var rc = midi.Reset();
                if (rc != 0)
                {
                    try { midi.Dispose(); } catch { }
                    return ToolRunner.Error("midiOutReset 失败：" + WinMmMidi.ErrorText(rc));
                }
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

        private const string VolumeHint = "（该设备/驱动不支持 midiOut 音量：改用 send 发 CC——`B0 07 xx` 通道音量、`B0 0B xx` 表情）";

        /// <summary>播放中复用 MidiPlayer 的句柄（不再开第二个端口，否则 WinMM 4 设备被占用）；借来的句柄不能 Dispose。</summary>
        private static IMidiOut OpenMidi(Dictionary<string, object> args, out bool owned)
        {
            if (!Args.Int(args, "device").HasValue)
            {
                var info = Player.GetPlaybackInfo();
                if (info != null && info.Midi != null) { owned = false; return info.Midi; }
            }
            var m = MidiOut.Create();
            try { m.Open(DeviceArg(args)); }
            catch { try { m.Dispose(); } catch { } throw; }
            owned = true;
            return m;
        }

        private static int DeviceArg(Dictionary<string, object> args)
        {
            var d = Args.Int(args, "device");
            return d.HasValue ? d.Value : -1;
        }
    }
}
