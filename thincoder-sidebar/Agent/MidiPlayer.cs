// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Threading;
using ThinCoder.Sidebar.Interop;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>按 MusicNote 的 StartMs/DurMs 把音符发给 IMidiOut（#309）：一根后台线程，6ms 走一次表。</summary>
    internal sealed class MidiPlayer
    {
        /// <summary>一次播放的上下文：每个新播放各带自己的停止标志，不用实例字段当跨运行的开关。</summary>
        private sealed class Playback
        {
            public volatile bool Stop;
            public Thread Thread;
            public IMidiOut Midi;       // #313：活着的后端（position 用）
            public Stopwatch Sw;        // #313：播放进度
            public double TotalMs;
        }

        /// <summary>#313：正在播放时的进度（给 music_play 的 position 动作）。</summary>
        public sealed class PlaybackInfo
        {
            public IMidiOut Midi;
            public double ElapsedMs;
            public double TotalMs;
        }

        private readonly object _sync = new object();
        private Playback _current;

        /// <summary>#314：句柄「借出 / 关闭」互斥用的锁（MusicTool 借播放句柄做 send/sysex/volume 时持有它）。</summary>
        public object SyncRoot { get { return _sync; } }

        public bool IsPlaying
        {
            get { var pb = _current; return pb != null && pb.Thread != null && pb.Thread.IsAlive; }
        }

        public void Play(MusicScore score, IMidiOut midi)
        {
            Stop();
            var pb = new Playback { Midi = midi, Sw = Stopwatch.StartNew(), TotalMs = score.TotalMs };
            var thread = new Thread(() => Run(score, midi, pb)) { IsBackground = true, Name = "sidebar-midi" };
            pb.Thread = thread;
            lock (_sync) _current = pb;
            try { thread.Start(); }
            catch
            {
                lock (_sync) { if (_current == pb) _current = null; }
                try { midi.Close(); } catch { }
                throw;
            }
        }

        public void Stop()
        {
            Playback pb;
            lock (_sync) { pb = _current; _current = null; }
            if (pb == null) return;
            pb.Stop = true;
            if (pb.Thread != null && pb.Thread.IsAlive && pb.Thread != Thread.CurrentThread) pb.Thread.Join(500);
        }

        /// <summary>#313：正在播放时的进度信息；没在播 ⇒ null。</summary>
        public PlaybackInfo GetPlaybackInfo()
        {
            lock (_sync)
            {
                var pb = _current;
                if (pb == null || pb.Thread == null || !pb.Thread.IsAlive) return null;
                return new PlaybackInfo
                {
                    Midi = pb.Midi,
                    ElapsedMs = pb.Sw != null ? pb.Sw.Elapsed.TotalMilliseconds : 0,
                    TotalMs = pb.TotalMs
                };
            }
        }

        private void Run(MusicScore score, IMidiOut midi, Playback pb)
        {
            try
            {
                WinMmMidi.BeginFineTimer();   // timeBeginPeriod(1)：1ms 定时精度（#313）
                midi.ProgramChange(0, score.Program);
                foreach (var pc in score.Programs) midi.ProgramChange(pc.Channel, pc.Program);
                var notes = new List<MusicNote>(score.Notes);
                notes.Sort((a, b) => a.StartMs.CompareTo(b.StartMs));
                var dueOffs = new List<NoteOffEntry>();
                var sw = Stopwatch.StartNew();
                int next = 0;
                while (!pb.Stop && (next < notes.Count || dueOffs.Count > 0))
                {
                    var now = sw.Elapsed.TotalMilliseconds;
                    for (int k = dueOffs.Count - 1; k >= 0; k--)
                    {
                        if (dueOffs[k].DueMs <= now)
                        {
                            midi.NoteOff(dueOffs[k].Channel, dueOffs[k].Note);
                            dueOffs.RemoveAt(k);
                        }
                    }
                    while (next < notes.Count && notes[next].StartMs <= now)
                    {
                        midi.NoteOn(notes[next].Channel, notes[next].Note, notes[next].Velocity);
                        dueOffs.Add(new NoteOffEntry { DueMs = notes[next].StartMs + notes[next].DurMs, Note = notes[next].Note, Channel = notes[next].Channel });
                        next++;
                    }
                    Thread.Sleep(1);
                }
                if (pb.Stop) midi.AllNotesOff();
            }
            catch (Exception ex)
            {
                // 播放线程出异常不能崩进程；记日志（工具回执已发出）。
                Log.Info("midi play error: " + ex.Message);
            }
            finally
            {
                WinMmMidi.EndFineTimer();
                lock (_sync) { try { midi.Close(); } catch { } }   // 与 OpenMidi 借句柄互斥（#314）
            }
        }

        private struct NoteOffEntry
        {
            public double DueMs;
            public int Note;
            public int Channel;
        }
    }
}
