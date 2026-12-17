// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace ThinCoder.Sidebar.Agent
{
    internal sealed class MusicNote
    {
        public double StartMs;
        public double DurMs;
        public int Note;        // MIDI note 0..127
        public int Velocity;
    }

    internal sealed class MusicScore
    {
        public string Title = "";
        public int TempoBpm = 120;
        public int Program = 0;
        public List<MusicNote> Notes = new List<MusicNote>();
        public double TotalMs;
    }

    /// <summary>
    /// ABC 子集解析（#309）：头 T/M/L/Q/K/%%MIDI program；音名 A–G a–g + ^_= + ' ,；
    /// 时值数字与 /；休止 z x；和弦 [CEG]；小节线。多声部 V: 与反复记号忽略（不展开）。
    /// </summary>
    internal static class AbcNotation
    {
        private static readonly int[] LetterPitch = { 0, 2, 4, 5, 7, 9, 11 };   // C D E F G A B
        private static readonly char[] SharpOrder = { 'F', 'C', 'G', 'D', 'A', 'E', 'B' };
        private static readonly char[] FlatOrder = { 'B', 'E', 'A', 'D', 'G', 'C', 'F' };

        private static readonly Dictionary<string, int> MajorKeySharps = new Dictionary<string, int>
        {
            { "C", 0 }, { "G", 1 }, { "D", 2 }, { "A", 3 }, { "E", 4 }, { "B", 5 }, { "F#", 6 }, { "C#", 7 },
            { "F", -1 }, { "Bb", -2 }, { "Eb", -3 }, { "Ab", -4 }, { "Db", -5 }, { "Gb", -6 }, { "Cb", -7 }
        };

        private static readonly Dictionary<string, int> MinorKeySharps = new Dictionary<string, int>
        {
            { "A", 0 }, { "E", 1 }, { "B", 2 }, { "F#", 3 }, { "C#", 4 }, { "G#", 5 }, { "D#", 6 }, { "A#", 7 },
            { "D", -1 }, { "G", -2 }, { "C", -3 }, { "F", -4 }, { "Bb", -5 }, { "Eb", -6 }, { "Ab", -7 }
        };

        public static MusicScore Parse(string abc)
        {
            var score = new MusicScore();
            if (string.IsNullOrEmpty(abc)) return score;

            string title = "";
            double unit = -1;          // <0 = 没有 L:
            double meter = 1.0;        // 默认 4/4
            int bpm = 120;
            string key = "C";
            int program = 0;

            var body = new StringBuilder();
            bool inBody = false;

            foreach (var raw in abc.Replace("\r\n", "\n").Split('\n'))
            {
                var line = raw.Trim();
                if (!inBody)
                {
                    if (line.StartsWith("%%MIDI", StringComparison.OrdinalIgnoreCase))
                    {
                        var idx = line.IndexOf("program", StringComparison.OrdinalIgnoreCase);
                        if (idx >= 0)
                        {
                            var num = ReadFirstInt(line.Substring(idx + 7));
                            if (num >= 0 && num <= 127) program = num;
                        }
                        continue;
                    }
                    if (line.Length >= 2 && line[1] == ':')
                    {
                        var tag = char.ToUpperInvariant(line[0]);
                        var val = line.Substring(2).Trim();
                        if (tag == 'T' && title.Length == 0) title = val;
                        else if (tag == 'M') meter = ParseMeter(val);
                        else if (tag == 'L') unit = ParseFraction(val);
                        else if (tag == 'Q') bpm = ParseTempo(val);
                        else if (tag == 'K') { key = val; inBody = true; }
                        continue;
                    }
                    if (line.Length == 0) continue;
                    inBody = true;
                }

                // body
                if (line.StartsWith("X:", StringComparison.Ordinal)) break;     // 下一条曲子
                if (line.StartsWith("%", StringComparison.Ordinal)) continue;   // 注释 / MIDI 指令
                if (line.Length >= 2 && (line[0] == 'w' || line[0] == 'W') && line[1] == ':') continue;   // 歌词
                body.Append(line).Append('\n');
            }

            if (unit < 0) unit = meter < 0.75 ? 1.0 / 16 : 1.0 / 8;
            var msPerWhole = 240000.0 / Math.Max(1, bpm);

            var keysig = new int[7];
            var ks = KeySharps(key);
            if (ks > 0) for (int i = 0; i < ks && i < 7; i++) keysig[LetterIndex(SharpOrder[i])] = 1;
            else for (int i = 0; i < -ks && i < 7; i++) keysig[LetterIndex(FlatOrder[i])] = -1;
            var accState = (int[])keysig.Clone();   // 小节内的临时升降号状态（遇小节线回落调号）

            var s = body.ToString();
            double now = 0;
            int p = 0;
            while (p < s.Length)
            {
                char c = s[p];
                if (char.IsWhiteSpace(c) || c == '-' || c == '>' || c == '<' || c == '\\' || c == '&' || c == ']')
                {
                    p++;
                    continue;
                }
                if (c == '|' || c == ':')
                {
                    // 小节线：小节内的临时升降号作废，回落调号
                    Array.Copy(keysig, accState, 7);
                    p++;
                    continue;
                }
                if (c == '(')
                {
                    p++;
                    while (p < s.Length && char.IsDigit(s[p])) p++;   // (3 三连音之类：忽略
                    continue;
                }
                if (c == '"') { var e = s.IndexOf('"', p + 1); p = e < 0 ? s.Length : e + 1; continue; }
                if (c == '!') { var e = s.IndexOf('!', p + 1); p = e < 0 ? s.Length : e + 1; continue; }
                if (c == '{') { var e = s.IndexOf('}', p + 1); p = e < 0 ? s.Length : e + 1; continue; }
                if (c == '[')
                {
                    if (p + 2 < s.Length && char.IsLetter(s[p + 1]) && s[p + 2] == ':')
                    {
                        // inline 字段（[K:G] / [V:1] 等）：整段跳过，不算音也不推进时间
                        var e = s.IndexOf(']', p + 1);
                        p = e < 0 ? s.Length : e + 1;
                        continue;
                    }
                    if (p + 1 < s.Length && (s[p + 1] == '|' || char.IsDigit(s[p + 1])))
                    {
                        var e = s.IndexOf(']', p + 1);   // [| 或 |1 之类的小节记号
                        p = e < 0 ? s.Length : e + 1;
                        continue;
                    }
                    p++;
                    var notes = new List<int>();
                    while (p < s.Length && s[p] != ']')
                    {
                        char ch = s[p];
                        if (char.IsWhiteSpace(ch)) { p++; continue; }
                        int midi;
                        if (ReadPitch(s, ref p, accState, out midi)) { notes.Add(midi); continue; }
                        p++;
                    }
                    if (p < s.Length && s[p] == ']') p++;
                    double mult;
                    p = ReadLength(s, p, out mult);
                    var durMs = mult * unit * msPerWhole;
                    foreach (var m in notes)
                    {
                        if (m < 0 || m > 127) continue;
                        score.Notes.Add(new MusicNote { StartMs = now, DurMs = durMs, Note = m, Velocity = 80 });
                    }
                    now += durMs;
                    continue;
                }
                if (c == 'z' || c == 'x')
                {
                    p++;
                    double mult;
                    p = ReadLength(s, p, out mult);
                    now += mult * unit * msPerWhole;
                    continue;
                }
                if (c == '^' || c == '_' || c == '=' || LetterIndex(c) >= 0)
                {
                    int midi;
                    bool ok = ReadPitch(s, ref p, accState, out midi);
                    double mult;
                    p = ReadLength(s, p, out mult);
                    var durMs = mult * unit * msPerWhole;
                    if (ok && midi >= 0 && midi <= 127)
                        score.Notes.Add(new MusicNote { StartMs = now, DurMs = durMs, Note = midi, Velocity = 80 });
                    now += durMs;
                    continue;
                }
                p++;
            }

            score.Title = title;
            score.TempoBpm = bpm;
            score.Program = program;
            score.TotalMs = now;
            return score;
        }

        private static int LetterIndex(char ch)
        {
            switch (char.ToUpperInvariant(ch))
            {
                case 'C': return 0;
                case 'D': return 1;
                case 'E': return 2;
                case 'F': return 3;
                case 'G': return 4;
                case 'A': return 5;
                case 'B': return 6;
                default: return -1;
            }
        }

        /// <summary>读一个音（前面可有 ^_=，后面可有 ' ,）：midi = 12*(octave+1) + 音名 + 变音。</summary>
        private static bool ReadPitch(string s, ref int p, int[] accState, out int midi)
        {
            midi = -1;
            int acc = 0;
            bool hasAcc = false;
            while (p < s.Length && (s[p] == '^' || s[p] == '_' || s[p] == '='))
            {
                if (s[p] == '^') acc++;
                else if (s[p] == '_') acc--;
                else acc = 0;
                hasAcc = true;
                p++;
            }
            if (p >= s.Length) return false;
            var idx = LetterIndex(s[p]);
            if (idx < 0) return false;
            int octave = char.IsLower(s[p]) ? 5 : 4;
            p++;
            while (p < s.Length && (s[p] == '\'' || s[p] == ','))
            {
                if (s[p] == '\'') octave++;
                else octave--;
                p++;
            }
            if (hasAcc) accState[idx] = acc; else acc = accState[idx];
            midi = 12 * (octave + 1) + LetterPitch[idx] + acc;
            return true;
        }

        /// <summary>读时值倍数：2 → 2，/ → 0.5，/2 → 0.5，// → 0.25，3/2 → 1.5；没有则不消耗。</summary>
        private static int ReadLength(string s, int p, out double mult)
        {
            mult = 1;
            int start = p;
            int num = 0;
            bool hasNum = false;
            while (p < s.Length && char.IsDigit(s[p])) { num = num * 10 + (s[p] - '0'); hasNum = true; p++; }
            int slashes = 0;
            while (p < s.Length && s[p] == '/') { slashes++; p++; }
            if (!hasNum && slashes == 0) return start;
            int den = 0;
            bool hasDen = false;
            if (slashes > 0)
            {
                while (p < s.Length && char.IsDigit(s[p])) { den = den * 10 + (s[p] - '0'); hasDen = true; p++; }
            }
            double numerator = hasNum ? num : 1;
            double denominator = 1;
            if (slashes > 0) denominator = hasDen ? den : Math.Pow(2, slashes);
            if (denominator <= 0) denominator = 1;
            mult = numerator / denominator;
            return p;
        }

        private static double ParseMeter(string v)
        {
            var t = (v ?? "").Trim();
            if (t == "C" || t == "C|") return 1.0;   // 4/4 ∥ 2/2 都是 1 个全音符
            return ParseFraction(t);
        }

        private static double ParseFraction(string v)
        {
            double value;
            return TryParseFraction(v, out value) ? value : 0.75;
        }

        private static bool TryParseFraction(string v, out double value)
        {
            value = 0;
            var t = (v ?? "").Trim();
            var sp = t.IndexOf(' ');
            if (sp > 0) t = t.Substring(0, sp);
            var parts = t.Split('/');
            double num, den;
            if (parts.Length == 2
                && double.TryParse(parts[0], NumberStyles.Float, CultureInfo.InvariantCulture, out num)
                && double.TryParse(parts[1], NumberStyles.Float, CultureInfo.InvariantCulture, out den)
                && den != 0)
            {
                value = num / den;
                return true;
            }
            return double.TryParse(t, NumberStyles.Float, CultureInfo.InvariantCulture, out value);
        }

        private static int ParseTempo(string v)
        {
            var t = (v ?? "").Trim();
            var eq = t.LastIndexOf('=');
            if (eq >= 0)
            {
                // Q:1/8=200 是 200 个八分音符每分钟 ⇒ 折算成四分音符 BPM = 200 × 1/8 ÷ 1/4
                var val = ReadFirstInt(t.Substring(eq + 1));
                if (val <= 0) return 120;
                double unit;
                if (TryParseFraction(t.Substring(0, eq), out unit) && unit > 0 && unit <= 1)
                    return (int)Math.Round(val * unit * 4);
                return val;
            }
            var n = ReadFirstInt(t);
            return n > 0 ? n : 120;
        }

        private static int ReadFirstInt(string t)
        {
            var digits = new StringBuilder();
            foreach (var ch in t ?? "")
            {
                if (char.IsDigit(ch)) digits.Append(ch);
                else if (digits.Length > 0) break;
            }
            int n;
            return digits.Length > 0 && int.TryParse(digits.ToString(), out n) ? n : -1;
        }

        private static int KeySharps(string key)
        {
            var k = (key ?? "").Trim();
            if (k.Length == 0) return 0;
            var token = k.Split(new[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries)[0];
            bool minor = false;
            if (token.EndsWith("major", StringComparison.OrdinalIgnoreCase)) token = token.Substring(0, token.Length - 5);
            else if (token.EndsWith("maj", StringComparison.OrdinalIgnoreCase)) token = token.Substring(0, token.Length - 3);
            else if (token.EndsWith("minor", StringComparison.OrdinalIgnoreCase)) { minor = true; token = token.Substring(0, token.Length - 5); }
            else if (token.Length > 1 && token.EndsWith("m", StringComparison.Ordinal)) { minor = true; token = token.Substring(0, token.Length - 1); }
            int n;
            if (minor) return MinorKeySharps.TryGetValue(token, out n) ? n : 0;
            return MajorKeySharps.TryGetValue(token, out n) ? n : 0;
        }
    }
}
