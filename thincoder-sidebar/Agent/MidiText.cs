// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Text;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>
    /// music_play 的 MIDI 文本工具（#313）：十六进制消息解析/格式化、短消息解码、原始字节流切成消息。
    /// </summary>
    internal static class MidiText
    {
        private static readonly string[] NoteNames = { "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B" };

        public static string NoteName(int note)
        {
            var n = ((note % 12) + 12) % 12;
            return NoteNames[n] + (note / 12 - 1);
        }

        /// <summary>十六进制字节：接受空格/逗号/分号分隔，或连写（903C7F），可带 0x 前缀。</summary>
        public static bool TryParseHex(string text, out byte[] bytes, out string error)
        {
            bytes = null;
            error = null;
            if (text == null || text.Trim().Length == 0)
            {
                error = "缺 msg（十六进制字节，如 \"90 3C 7F\"）";
                return false;
            }
            var list = new List<byte>();
            var tokens = text.Split(new[] { ' ', '\t', '\r', '\n', ',', ';' }, StringSplitOptions.RemoveEmptyEntries);
            foreach (var raw in tokens)
            {
                var tok = raw.Trim();
                if (tok.StartsWith("0x", StringComparison.OrdinalIgnoreCase)) tok = tok.Substring(2);
                if (tok.Length == 0) continue;
                if (tok.Length <= 2)
                {
                    byte b;
                    if (!TryHexByte(tok, out b)) { error = "看不懂的十六进制字节：" + raw; return false; }
                    list.Add(b);
                }
                else
                {
                    if (tok.Length % 2 != 0) { error = "十六进制字节数不整：" + raw; return false; }
                    for (int i = 0; i < tok.Length; i += 2)
                    {
                        byte b;
                        if (!TryHexByte(tok.Substring(i, 2), out b)) { error = "看不懂的十六进制字节：" + raw; return false; }
                        list.Add(b);
                    }
                }
            }
            if (list.Count == 0) { error = "msg 里没有字节"; return false; }
            bytes = list.ToArray();
            return true;
        }

        private static bool TryHexByte(string s, out byte b)
        {
            b = 0;
            if (s.Length == 0 || s.Length > 2) return false;
            int v = 0;
            foreach (var ch in s)
            {
                int d;
                if (ch >= '0' && ch <= '9') d = ch - '0';
                else if (ch >= 'a' && ch <= 'f') d = ch - 'a' + 10;
                else if (ch >= 'A' && ch <= 'F') d = ch - 'A' + 10;
                else return false;
                v = v * 16 + d;
            }
            b = (byte)v;
            return true;
        }

        public static string HexOf(byte[] bytes)
        {
            var sb = new StringBuilder();
            foreach (var b in bytes)
            {
                if (sb.Length > 0) sb.Append(' ');
                sb.Append(b.ToString("X2"));
            }
            return sb.ToString();
        }

        /// <summary>1–3 字节短消息（或单字节系统实时）的人话说明。</summary>
        public static string DescribeShort(byte[] b)
        {
            if (b == null || b.Length == 0) return "";
            int st = b[0];
            int d1 = b.Length > 1 ? b[1] : 0;
            int d2 = b.Length > 2 ? b[2] : 0;
            if (st >= 0xF0)
            {
                switch (st)
                {
                    case 0xF0: return "SysEx 开始";
                    case 0xF1: return "MTC 四分之一帧（值 " + d1 + "）";
                    case 0xF2: return "歌曲位置指针 " + ((d1 << 7) | d2);
                    case 0xF3: return "歌曲选择 " + d1;
                    case 0xF6: return "Tune Request";
                    case 0xF7: return "SysEx 结束 (EOX)";
                    case 0xF8: return "时钟 (Clock)";
                    case 0xFA: return "开始 (Start)";
                    case 0xFB: return "继续 (Continue)";
                    case 0xFC: return "停止 (Stop)";
                    case 0xFE: return "活动感知 (Active Sensing)";
                    case 0xFF: return "复位 (Reset)";
                    default: return "系统消息 0x" + st.ToString("X2");
                }
            }
            int ch = (st & 0x0F) + 1;
            switch (st & 0xF0)
            {
                case 0x80: return "Note Off · 通道 " + ch + " · " + NoteName(d1) + " (" + d1 + ") · 力度 " + d2;
                case 0x90: return (d2 == 0 ? "Note On（力度 0 即 Note Off）" : "Note On") + " · 通道 " + ch + " · " + NoteName(d1) + " (" + d1 + ") · 力度 " + d2;
                case 0xA0: return "键压 · 通道 " + ch + " · " + NoteName(d1) + " (" + d1 + ") · " + d2;
                case 0xB0: return "CC · 通道 " + ch + " · 控制器 " + d1 + " = " + d2;
                case 0xC0: return "Program Change · 通道 " + ch + " · 音色 " + d1;
                case 0xD0: return "通道压 · 通道 " + ch + " · " + d1;
                case 0xE0:
                    {
                        int bend = (d2 << 7) | d1;
                        return "Pitch Bend · 通道 " + ch + " · " + (bend - 8192) + "（" + bend + "/16383）";
                    }
            }
            return "MIDI " + HexOf(b);
        }

        /// <summary>#315：32 位 WinMM 音量（低 16 位 = 左声道）→ CC7 0–127（四舍五入，夹 0–127）。</summary>
        public static int Cc7FromVolume(uint volume)
        {
            double left = volume & 0xFFFF;
            return Math.Min(127, (int)Math.Round(left * 127.0 / 65535.0));
        }

        /// <summary>把 MIDI 输入录到的原始字节流切成一条条消息：支持 running status（省略重复的状态字节）；
        /// 系统实时字节（0xF8–0xFF）单字节成条且不打断正在累积的通道消息；SysEx 到 F7。</summary>
        public static List<byte[]> SplitMessages(byte[] data)
        {
            var list = new List<byte[]>();
            if (data == null || data.Length == 0) return list;
            int i = 0;
            int running = 0;   // 运行状态：上一个通道状态字节
            while (i < data.Length)
            {
                byte b = data[i];
                if (b >= 0xF8) { list.Add(new[] { b }); i++; continue; }   // 系统实时：单字节，不影响 running status
                if (b >= 0xF0)
                {
                    if (b == 0xF0)
                    {
                        int j = i + 1;
                        while (j < data.Length && data[j] != 0xF7) j++;
                        int end = Math.Min(data.Length, j + 1);
                        var sysex = new byte[end - i];
                        Array.Copy(data, i, sysex, 0, sysex.Length);
                        list.Add(sysex);
                        i = end;
                        running = 0;
                        continue;
                    }
                    int need0 = SystemDataBytes(b);
                    int len0 = 1 + need0;
                    if (i + len0 > data.Length) break;
                    var m0 = new byte[len0];
                    Array.Copy(data, i, m0, 0, len0);
                    list.Add(m0);
                    i += len0;
                    running = 0;   // 系统通用消息不沿用 running status
                    continue;
                }
                int status;
                if (b >= 0x80) { status = b; i++; running = status; }
                else if (running != 0) { status = running; }                  // running status：不消耗状态字节
                else { i++; continue; }                                       // 没状态也没 running：散字节，丢
                int need = ChannelDataBytes(status);
                var msg = new byte[1 + need];
                msg[0] = (byte)status;
                int got = 0;
                bool aborted = false;
                while (got < need && i < data.Length)
                {
                    byte d = data[i];
                    if (d >= 0xF8) { list.Add(new[] { d }); i++; continue; }  // 实时字节可插在数据中间
                    if (d >= 0x80) { aborted = true; break; }                 // 新状态字节打断：本消息作废，外层重看
                    msg[1 + got] = d; got++; i++;
                }
                if (aborted) continue;
                if (got < need) break;
                list.Add(msg);
            }
            return list;
        }

        private static int ChannelDataBytes(int status)
        {
            int high = status & 0xF0;
            if (high == 0xC0 || high == 0xD0) return 1;
            if (high >= 0x80 && high <= 0xE0) return 2;
            return 0;
        }

        private static int SystemDataBytes(int status)
        {
            switch (status)
            {
                case 0xF1: return 1;
                case 0xF2: return 2;
                case 0xF3: return 1;
                default: return 0;   // F4/F5/F6/F7
            }
        }
    }
}
