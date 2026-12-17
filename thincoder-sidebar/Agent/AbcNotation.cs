// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;

namespace ThinCoder.Sidebar.Agent
{
    internal sealed class MusicNote
    {
        public double StartMs;
        public double DurMs;
        public int Note;        // MIDI note 0..127
        public int Velocity;
        public int Channel;     // MIDI 通道 0..15（#312）
    }

    internal sealed class ProgramChange
    {
        public int Channel;
        public int Program;
    }

    internal sealed class MusicScore
    {
        public string Title = "";
        public int TempoBpm = 120;
        public int Program = 0;
        public List<ProgramChange> Programs = new List<ProgramChange>();   // 声部级 program=（#312）
        public List<MusicNote> Notes = new List<MusicNote>();
        public List<string> Warnings = new List<string>();   // 被忽略的行内字段（回执里说明）
        public bool HasTempoChange;                          // 谱里有行内/整行 Q: 变速
        public double TotalMs;
    }

    /// <summary>
    /// ABC 子集解析（#309/#310）：头 T/M/L/Q/K/%%MIDI program；音名 A–G a–g + ^_= + ' ,；
    /// 时值数字与 /；休止 z x；和弦 [CEG]；小节线；多声部 `V:` 行 ∥ 行内 `[V:id]` 分轨并行
    /// （各声部独立时间线从 0 起算、独立临时升降号状态）；行内 `[K:]` 换调、`[Q:]` 换速生效。
    /// 反复记号与 V 行的属性（name= 等）忽略；被忽略的行内字段与越界 `%%MIDI` 指令（带原因）记进 Warnings。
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

        private sealed class TempoState
        {
            public double MsPerWhole;       // 当前速度折算（行内 `[Q:]` / 整行 Q: 改；全局共享）
            public bool Changed;
        }

        private sealed class VoiceState
        {
            public int[] Keysig;            // 当前调号（行内 `[K:]` 可改）
            public int[] Acc;               // 小节内临时升降号状态（小节线回落 Keysig）
            public double Now;              // 该声部当前时间（ms）
            public TempoState Tempo;        // 全局速度（各声部共享；Q 是全局的）
            public int Channel;             // 该声部 MIDI 通道 0..15（V: channel= / %%MIDI channel；#312）
            public int Velocity = 80;       // 音符力度（%%MIDI velocity；#314）
            public List<MusicNote> Notes = new List<MusicNote>();
        }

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
            int defaultChannel = 0;   // 0-based；`%%MIDI channel N`（1–16）改它
            int velocity = 80;        // `%%MIDI velocity N`（1–127）改它；#314
            var voiceChannel = new Dictionary<string, int>(StringComparer.Ordinal);   // 声部 id → 0-based 通道（V: channel=）
            var voiceProgram = new Dictionary<string, int>(StringComparer.Ordinal);   // 声部 id → program（V: program=）
            var warnings = new List<string>();

            // 体文本：字段行不拼进来；`V:` 统一转成 `[V:id]` 标记（行尾的音符保留），供 ParseMusic 切声部
            var music = new StringBuilder();
            string headerVoice = null;
            bool inBody = false;

            foreach (var raw in abc.Replace("\r\n", "\n").Split('\n'))
            {
                var line = raw.Trim();
                if (!inBody)
                {
                    if (line.StartsWith("%%MIDI", StringComparison.OrdinalIgnoreCase))
                    {
                        ApplyMidiDirective(line, warnings, ref program, ref defaultChannel, ref velocity);
                        continue;
                    }
                    if (line.Length >= 2 && char.IsLetter(line[0]) && line[1] == ':')
                    {
                        var tag = char.ToUpperInvariant(line[0]);
                        var val = line.Substring(2).Trim();
                        if (tag == 'T' && title.Length == 0) title = val;
                        else if (tag == 'M') meter = ParseMeter(val);
                        else if (tag == 'L') unit = ParseFraction(val);
                        else if (tag == 'Q') bpm = ParseTempo(val);
                        else if (tag == 'K') { key = val; inBody = true; }
                        else if (tag == 'V')
                        {
                            var va = ParseVoiceLine(val, warnings);
                            headerVoice = va.Id;
                            if (va.Channel >= 1 && va.Channel <= 16) voiceChannel[va.Id] = va.Channel - 1;
                            if (va.Program >= 0) voiceProgram[va.Id] = va.Program;
                        }
                        continue;
                    }
                    if (line.Length == 0) continue;
                    inBody = true;
                }

                // body
                if (line.StartsWith("X:", StringComparison.Ordinal)) break;     // 下一条曲子
                if (line.Length >= 2 && char.IsLetter(line[0]) && line[1] == ':')
                {
                    var btag = char.ToUpperInvariant(line[0]);
                    if (btag == 'V')
                    {
                        var va = ParseVoiceLine(line.Substring(2), warnings);
                        music.Append("\n[V:").Append(va.Id).Append("]");
                        if (va.Music.Length > 0) music.Append(' ').Append(va.Music);   // V:1 C D → 行尾的乐谱保留
                        music.Append('\n');
                        if (va.Channel >= 1 && va.Channel <= 16) voiceChannel[va.Id] = va.Channel - 1;
                        if (va.Program >= 0) voiceProgram[va.Id] = va.Program;
                    }
                    else if (btag == 'K' || btag == 'Q' || btag == 'M' || btag == 'L' || btag == 'T' || btag == 'P')
                    {
                        // 整行的转调/变速等字段：转成行内标记交给 ApplyInlineField（K/Q 生效，其余进 Warnings）
                        music.Append("\n[").Append(line).Append("]\n");
                    }
                    continue;   // 其余字段行（w:/W: 歌词等）：跳过
                }
                if (line.StartsWith("%", StringComparison.Ordinal)) { music.Append(line).Append('\n'); continue; }   // 注释 / MIDI 指令（%%MIDI channel 由 ParseMusic 认）
                music.Append(line).Append('\n');
            }

            if (unit < 0) unit = meter < 0.75 ? 1.0 / 16 : 1.0 / 8;
            var msPerWhole = 240000.0 / Math.Max(1, bpm);

            var keysig = new int[7];
            var ks = KeySharps(key);
            if (ks > 0) for (int i = 0; i < ks && i < 7; i++) keysig[LetterIndex(SharpOrder[i])] = 1;
            else for (int i = 0; i < -ks && i < 7; i++) keysig[LetterIndex(FlatOrder[i])] = -1;

            if (headerVoice != null) music.Insert(0, "\n[V:" + headerVoice + "]\n");
            var tempo = new TempoState { MsPerWhole = msPerWhole };
            var states = ParseMusic(music.ToString(), keysig, unit, tempo, warnings, voiceChannel, voiceProgram, defaultChannel, velocity);

            var programs = new List<ProgramChange>();
            foreach (var kv in voiceProgram)
            {
                int ch;
                if (!voiceChannel.TryGetValue(kv.Key, out ch)) ch = defaultChannel;
                programs.Add(new ProgramChange { Channel = ch, Program = kv.Value });
            }

            double totalMs = 0;
            var all = new List<MusicNote>();
            foreach (var st in states.Values)
            {
                if (st.Now > totalMs) totalMs = st.Now;
                all.AddRange(st.Notes);
            }
            // 稳定排序：相等 StartMs（和弦/多声部同拍）保持原顺序
            score.Notes = all.OrderBy(n => n.StartMs).ToList();

            score.Title = title;
            score.TempoBpm = bpm;
            score.Program = program;
            score.Programs = programs;
            score.Warnings = warnings;
            score.HasTempoChange = tempo.Changed;
            score.TotalMs = totalMs;
            return score;
        }

        /// <summary>扫乐谱文本：按 `[V:id]` 切声部（每声部独立时间线从 0 起 + 独立调号/升降号状态），返回各声部状态。</summary>
        private static Dictionary<string, VoiceState> ParseMusic(string s, int[] keysig, double unit, TempoState tempo, List<string> warnings,
            Dictionary<string, int> voiceChannel, Dictionary<string, int> voiceProgram, int defaultChannel, int defaultVelocity)
        {
            var states = new Dictionary<string, VoiceState>(StringComparer.Ordinal);
            var state = StateFor(states, "", keysig, tempo, defaultChannel, defaultVelocity);
            int p = 0;
            while (p < s.Length)
            {
                char c = s[p];
                if (c == '%')
                {
                    var e = s.IndexOf('\n', p);
                    var end = e < 0 ? s.Length : e;
                    var comment = s.Substring(p, end - p).Trim();
                    if (comment.StartsWith("%%MIDI", StringComparison.OrdinalIgnoreCase))
                    {
                        int p0 = -1, c0 = state.Channel, v0 = state.Velocity;
                        ApplyMidiDirective(comment, warnings, ref p0, ref c0, ref v0);
                        state.Channel = c0;      // %%MIDI channel N：当前声部换通道
                        state.Velocity = v0;     // %%MIDI velocity N：当前声部换力度
                    }
                    p = e < 0 ? s.Length : e + 1;
                    continue;
                }
                if (char.IsWhiteSpace(c) || c == '-' || c == '>' || c == '<' || c == '\\' || c == '&' || c == ']')
                {
                    p++;
                    continue;
                }
                if (c == '|' || c == ':')
                {
                    // 小节线：小节内的临时升降号作废，回落当前调号
                    Array.Copy(state.Keysig, state.Acc, 7);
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
                    string vid;
                    int after;
                    int vchAttr, vprogAttr;
                    if (TryReadVoiceField(s, p, warnings, out vid, out vchAttr, out vprogAttr, out after))
                    {
                        if (vchAttr >= 1 && vchAttr <= 16) voiceChannel[vid] = vchAttr - 1;
                        if (vprogAttr >= 0) voiceProgram[vid] = vprogAttr;
                        int vch;
                        if (voiceChannel.TryGetValue(vid, out vch))
                        {
                            state = StateFor(states, vid, keysig, tempo, vch, defaultVelocity);
                            state.Channel = vch;   // V: 行带 channel=：重入声部也生效
                        }
                        else
                        {
                            state = StateFor(states, vid, keysig, tempo, defaultChannel, defaultVelocity);
                        }
                        p = after;
                        continue;
                    }
                    if (p + 2 < s.Length && char.IsLetter(s[p + 1]) && s[p + 2] == ':')
                    {
                        // inline 字段：K: 换调、Q: 换速生效；其余记 warning
                        var close = s.IndexOf(']', p + 1);
                        var field = close < 0 ? s.Substring(p + 1) : s.Substring(p + 1, close - p - 1);
                        ApplyInlineField(field, state, warnings);
                        p = close < 0 ? s.Length : close + 1;
                        continue;
                    }
                    if (p + 1 < s.Length && s[p + 1] == '|') { p += 2; continue; }   // [| 双小节线
                    if (p + 1 < s.Length && char.IsDigit(s[p + 1]))
                    {
                        p++;                                                       // [1 / [2 房子记号：只跳 '[' 和数字
                        while (p < s.Length && char.IsDigit(s[p])) p++;
                        continue;
                    }
                    p++;
                    var pitches = new List<int>();
                    while (p < s.Length && s[p] != ']')
                    {
                        char ch = s[p];
                        if (char.IsWhiteSpace(ch)) { p++; continue; }
                        int midi2;
                        if (ReadPitch(s, ref p, state.Acc, out midi2)) { pitches.Add(midi2); continue; }
                        p++;
                    }
                    if (p < s.Length && s[p] == ']') p++;
                    double multChord;
                    p = ReadLength(s, p, out multChord);
                    var durChord = multChord * unit * state.Tempo.MsPerWhole;
                    foreach (var m in pitches)
                    {
                        if (m < 0 || m > 127) continue;
                        state.Notes.Add(new MusicNote { StartMs = state.Now, DurMs = durChord, Note = m, Velocity = state.Velocity, Channel = state.Channel });
                    }
                    state.Now += durChord;
                    continue;
                }
                if (c == 'z' || c == 'x')
                {
                    p++;
                    double multRest;
                    p = ReadLength(s, p, out multRest);
                    state.Now += multRest * unit * state.Tempo.MsPerWhole;
                    continue;
                }
                if (c == '^' || c == '_' || c == '=' || LetterIndex(c) >= 0)
                {
                    int midi;
                    if (!ReadPitch(s, ref p, state.Acc, out midi))
                    {
                        p++;   // 不认识的记号：跳过一个字符，不推进时间
                        continue;
                    }
                    double mult;
                    p = ReadLength(s, p, out mult);
                    var durMs = mult * unit * state.Tempo.MsPerWhole;
                    if (midi >= 0 && midi <= 127)
                        state.Notes.Add(new MusicNote { StartMs = state.Now, DurMs = durMs, Note = midi, Velocity = state.Velocity, Channel = state.Channel });
                    state.Now += durMs;
                    continue;
                }
                p++;
            }
            return states;
        }

        /// <summary>行内字段：`[K:...]` 换调（当前声部调号更新）、`[Q:...]` 换速；其余未支持的记进 warnings。</summary>
        private static void ApplyInlineField(string field, VoiceState state, List<string> warnings)
        {
            if (field.Length >= 2 && field[1] == ':')
            {
                var tag = char.ToUpperInvariant(field[0]);
                var val = field.Substring(2).Trim();
                if (tag == 'K')
                {
                    var ns = new int[7];
                    var kk = KeySharps(val);
                    if (kk > 0) for (int i = 0; i < kk && i < 7; i++) ns[LetterIndex(SharpOrder[i])] = 1;
                    else for (int i = 0; i < -kk && i < 7; i++) ns[LetterIndex(FlatOrder[i])] = -1;
                    state.Keysig = ns;
                    state.Acc = (int[])ns.Clone();
                    return;
                }
                if (tag == 'Q')
                {
                    state.Tempo.MsPerWhole = 240000.0 / Math.Max(1, ParseTempo(val));   // Q 是全局的：各声部共用这个速度
                    state.Tempo.Changed = true;
                    return;
                }
            }
            warnings.Add(field);
        }

        /// <summary>解析一行 `%%MIDI ...` 指令（#314 抽出共用）：program（0–127）/ channel（1–16→0-based）/ velocity（1–127）；越界（含负数）带原因记进 warnings。</summary>
        private static void ApplyMidiDirective(string line, List<string> warnings, ref int program, ref int channel0, ref int velocity)
        {
            var idx = line.IndexOf("program", StringComparison.OrdinalIgnoreCase);
            if (idx >= 0)
            {
                int num;
                if (TryReadDirectiveInt(line, idx + 7, out num) && num >= 0 && num <= 127) program = num;
                else warnings.Add(line + "（program 需 0–127，已忽略）");
            }
            var cidx = line.IndexOf("channel", StringComparison.OrdinalIgnoreCase);
            if (cidx >= 0)
            {
                int cn;
                if (TryReadDirectiveInt(line, cidx + 7, out cn) && cn >= 1 && cn <= 16) channel0 = cn - 1;
                else warnings.Add(line + "（channel 需 1–16，已忽略）");
            }
            var vidx = line.IndexOf("velocity", StringComparison.OrdinalIgnoreCase);
            if (vidx >= 0)
            {
                int vn;
                if (TryReadDirectiveInt(line, vidx + 8, out vn) && vn >= 1 && vn <= 127) velocity = vn;
                else warnings.Add(line + "（velocity 需 1–127，已忽略）");   // 0 会变 NoteOff，不收
            }
        }

        /// <summary>读指令后的带符号整数（#315）：`-5` → -5（ReadFirstInt 会把它当 5）。</summary>
        private static bool TryReadDirectiveInt(string line, int start, out int value)
        {
            value = 0;
            int i = start;
            while (i < line.Length && (line[i] == ' ' || line[i] == '\t')) i++;
            bool neg = false;
            if (i < line.Length && (line[i] == '-' || line[i] == '+')) { neg = line[i] == '-'; i++; }
            var sb = new StringBuilder();
            while (i < line.Length && char.IsDigit(line[i])) { sb.Append(line[i]); i++; }
            int n;
            if (sb.Length == 0 || !int.TryParse(sb.ToString(), out n)) return false;
            value = neg ? -n : n;
            return true;
        }

        private static VoiceState StateFor(Dictionary<string, VoiceState> states, string id, int[] keysig, TempoState tempo, int channel, int velocity)
        {
            VoiceState st;
            if (!states.TryGetValue(id, out st))
            {
                st = new VoiceState { Keysig = (int[])keysig.Clone(), Acc = (int[])keysig.Clone(), Tempo = tempo, Channel = channel, Velocity = velocity };
                states[id] = st;
            }
            return st;
        }

        /// <summary>识别行内声部标记 `[V:id]` / `[V:2 name="x"]`：返回 id 与 ']' 之后的位置。</summary>
        private static bool TryReadVoiceField(string s, int p, List<string> warnings, out string id, out int channel, out int program, out int after)
        {
            id = null;
            channel = 0;
            program = -1;
            after = p;
            if (p + 2 >= s.Length || s[p] != '[' || (s[p + 1] != 'V' && s[p + 1] != 'v') || s[p + 2] != ':') return false;
            var close = s.IndexOf(']', p + 3);
            if (close < 0) return false;
            var vl = ParseVoiceLine(s.Substring(p + 3, close - p - 3), warnings);
            id = vl.Id;
            channel = vl.Channel;
            program = vl.Program;
            after = close + 1;
            return true;
        }

        private sealed class VoiceLine
        {
            public string Id = "_";
            public string Music = "";
            public int Channel;          // ABC 里是 1–16；0 = 没写
            public int Program = -1;     // ABC 里是 0–127；-1 = 没写
        }

        /// <summary>
        /// `V:` 行的内容拆开：首个 token 是声部 id（按空白切）；其余属性 token（`name="Bass Guitar"`、`clef=bass`、
        /// `channel=N`、`program=N`）被认出（channel/program 采下），剩下的当该声部的乐谱文本。
        /// </summary>
        private static VoiceLine ParseVoiceLine(string rest, List<string> warnings)
        {
            var s = (rest ?? "").Trim();
            var v = new VoiceLine();
            int i = 0;
            while (i < s.Length && !char.IsWhiteSpace(s[i])) i++;
            if (i > 0) v.Id = s.Substring(0, i);
            while (i < s.Length)
            {
                while (i < s.Length && char.IsWhiteSpace(s[i])) i++;
                if (i >= s.Length) break;
                int start = i;
                bool inQuote = false;
                bool isAttr = s[start] == '"';
                int eq = -1;
                while (i < s.Length)
                {
                    var ch = s[i];
                    if (ch == '"') { inQuote = !inQuote; i++; continue; }
                    if (!inQuote && char.IsWhiteSpace(ch)) break;
                    if (!inQuote && ch == '=' && i > start) { isAttr = true; if (eq < 0) eq = i; }
                    i++;
                }
                if (isAttr)
                {
                    if (eq > start)
                    {
                        var key = s.Substring(start, eq - start).Trim().ToLowerInvariant();
                        var val = s.Substring(eq + 1, i - eq - 1).Trim().Trim('"');
                        int n;
                        if (int.TryParse(val, out n))
                        {
                            if (key == "channel")
                            {
                                if (n >= 1 && n <= 16) v.Channel = n;
                                else if (warnings != null) warnings.Add(key + "=" + val);
                            }
                            else if (key == "program")
                            {
                                if (n >= 0 && n <= 127) v.Program = n;
                                else if (warnings != null) warnings.Add(key + "=" + val);
                            }
                        }
                        else if (warnings != null && (key == "channel" || key == "program"))
                        {
                            warnings.Add(key + "=" + val);
                        }
                    }
                    continue;
                }
                v.Music = s.Substring(start).Trim();
                break;
            }
            return v;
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
