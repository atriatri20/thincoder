// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace ThinCoder.Sidebar.Interop
{
    /// <summary>一个 WinMM MIDI 设备的能力（#313）：输出有 tech/voices/notes/channelMask/音量，输入只有基本项。</summary>
    internal sealed class MidiDeviceInfo
    {
        public int Index;
        public string Name = "";
        public int Mid;
        public int Pid;
        public int DriverVersion;        // 高字节主版本、低字节次版本
        public int Technology;           // 仅输出设备（MOD_*，1–7）
        public int Voices;               // 仅输出设备
        public int Notes;                // 仅输出设备
        public int ChannelMask;          // 仅输出设备
        public bool SupportsVolume;      // dwSupport & MIDCAPS_VOLUME
        public bool SupportsLrVolume;    // dwSupport & MIDCAPS_LRVOLUME

        public string DriverVersionText
        {
            get { return ((DriverVersion >> 8) & 0xFF) + "." + (DriverVersion & 0xFF); }
        }

        /// <summary>MOD_*：1 MIDI 端口、2 合成器、3 方波合成器、4 FM 合成器、5 MIDI Mapper、6 波表合成器、7 软件合成器（mmsystem.h）。</summary>
        public string TechnologyName
        {
            get
            {
                switch (Technology)
                {
                    case 1: return "MIDI 端口";
                    case 2: return "合成器";
                    case 3: return "方波合成器";
                    case 4: return "FM 合成器";
                    case 5: return "MIDI Mapper";
                    case 6: return "波表合成器";
                    case 7: return "软件合成器";
                    default: return "类型 " + Technology;
                }
            }
        }
    }

    /// <summary>
    /// WinMM MIDI 的能力面（#313）：设备枚举与能力、SysEx（长消息）、错误文本、MIDI 输入监听、1ms 定时精度。
    /// 播放本身走 IMidiOut；这里放的是不依赖抽象层的 WinMM MIDI 函数。
    /// </summary>
    internal static class WinMmMidi
    {
        /// <summary>
        /// mmeapi.h 的 MIDIHDR（`<pshpack1.h>` 布局）：lpData / dwBufferLength / dwBytesRecorded / dwUser / dwFlags /
        /// lpNext / reserved / dwOffset / dwReserved[8]。x64 = 112 字节；用 Marshal.SizeOf 取 cb，不写死数字。
        /// </summary>
        [StructLayout(LayoutKind.Sequential, Pack = 1)]
        private struct MIDIHDR
        {
            public IntPtr lpData;
            public uint dwBufferLength;
            public uint dwBytesRecorded;
            public IntPtr dwUser;
            public uint dwFlags;
            public IntPtr lpNext;
            public IntPtr reserved;
            public uint dwOffset;
            public IntPtr r0, r1, r2, r3, r4, r5, r6, r7;   // dwReserved[8]
        }

        private const int MHDR_DONE = 0x00000001;

        private static int MidiHdrSize { get { return Marshal.SizeOf(typeof(MIDIHDR)); } }

        public static List<MidiDeviceInfo> ListOutputs(List<string> errors)
        {
            var list = new List<MidiDeviceInfo>();
            uint n = NativeMethods.midiOutGetNumDevs();
            for (uint i = 0; i < n; i++)
            {
                NativeMethods.MIDIOUTCAPS caps;
                var rc = NativeMethods.midiOutGetDevCaps(new UIntPtr(i), out caps, (uint)Marshal.SizeOf(typeof(NativeMethods.MIDIOUTCAPS)));
                if (rc != 0)
                {
                    if (errors != null) errors.Add("输出设备 [" + i + "] caps 查询失败：" + ErrorText(rc));
                    continue;
                }
                list.Add(new MidiDeviceInfo
                {
                    Index = (int)i,
                    Name = caps.szPname ?? "",
                    Mid = caps.wMid,
                    Pid = caps.wPid,
                    DriverVersion = (int)caps.vDriverVersion,
                    Technology = caps.wTechnology,
                    Voices = caps.wVoices,
                    Notes = caps.wNotes,
                    ChannelMask = caps.wChannelMask,
                    SupportsVolume = (caps.dwSupport & 0x0001) != 0,
                    SupportsLrVolume = (caps.dwSupport & 0x0002) != 0
                });
            }
            return list;
        }

        public static List<MidiDeviceInfo> ListInputs(List<string> errors)
        {
            var list = new List<MidiDeviceInfo>();
            uint n = NativeMethods.midiInGetNumDevs();
            for (uint i = 0; i < n; i++)
            {
                NativeMethods.MIDIINCAPS caps;
                var rc = NativeMethods.midiInGetDevCaps(new UIntPtr(i), out caps, (uint)Marshal.SizeOf(typeof(NativeMethods.MIDIINCAPS)));
                if (rc != 0)
                {
                    if (errors != null) errors.Add("输入设备 [" + i + "] caps 查询失败：" + ErrorText(rc));
                    continue;
                }
                list.Add(new MidiDeviceInfo
                {
                    Index = (int)i,
                    Name = caps.szPname ?? "",
                    Mid = caps.wMid,
                    Pid = caps.wPid,
                    DriverVersion = (int)caps.vDriverVersion
                });
            }
            return list;
        }

        /// <summary>WinMM 的 MMRESULT → 可读文本（midiOutGetErrorText）。</summary>
        public static string ErrorText(uint code)
        {
            if (code == 0) return "MMSYSERR_NOERROR";
            try
            {
                var sb = new StringBuilder(256);
                if (NativeMethods.midiOutGetErrorText(code, sb, (uint)sb.Capacity) == 0 && sb.Length > 0)
                    return "WinMM " + code + "：" + sb;
            }
            catch { }
            return "WinMM " + code;
        }

        /// <summary>midiOutLongMsg（SysEx）：准备头 → 发 → 等 MHDR_DONE（超时抛错）→ 取消准备。没确认取消准备就不释放内存。</summary>
        public static void SendLongTo(IntPtr hmo, byte[] data, CancellationToken ct)
        {
            if (data == null || data.Length == 0) throw new ArgumentException("长消息为空");
            var buf = Marshal.AllocHGlobal(data.Length);
            var hdr = AllocHdr(buf, data.Length);
            bool prepared = false;
            bool released = false;
            try
            {
                Marshal.Copy(data, 0, buf, data.Length);
                uint rc = NativeMethods.midiOutPrepareHeader(hmo, hdr, (uint)MidiHdrSize);
                if (rc != 0) throw new InvalidOperationException("midiOutPrepareHeader 失败：" + ErrorText(rc));
                prepared = true;
                rc = NativeMethods.midiOutLongMsg(hmo, hdr, (uint)MidiHdrSize);
                if (rc != 0) throw new InvalidOperationException("midiOutLongMsg 失败：" + ErrorText(rc));
                var sw = Stopwatch.StartNew();
                bool done = false;
                while (sw.ElapsedMilliseconds < 5000)
                {
                    if ((ReadHdr(hdr).dwFlags & MHDR_DONE) != 0) { done = true; break; }
                    if (ct.IsCancellationRequested) break;
                    Thread.Sleep(5);
                }
                if (!done && ct.IsCancellationRequested) ct.ThrowIfCancellationRequested();
                if (!done) throw new InvalidOperationException("midiOutLongMsg 未在 5s 内完成（MHDR_DONE 未置位）");
                rc = NativeMethods.midiOutUnprepareHeader(hmo, hdr, (uint)MidiHdrSize);
                if (rc != 0) throw new InvalidOperationException("midiOutUnprepareHeader 失败：" + ErrorText(rc));
                released = true;
            }
            finally
            {
                if (!prepared) released = true;
                else if (!released)
                {
                    // 没确认完成/取消准备就不释放内存：宁可留着，也不能 use-after-free
                    try
                    {
                        var rc2 = NativeMethods.midiOutUnprepareHeader(hmo, hdr, (uint)MidiHdrSize);
                        released = rc2 == 0;
                    }
                    catch { }
                }
                if (released)
                {
                    Marshal.FreeHGlobal(hdr);
                    Marshal.FreeHGlobal(buf);
                }
            }
        }

        /// <summary>
        /// 打开 MIDI 输入设备听 seconds 秒（可按 ct 提前取消），返回录到的原始字节流（可能为空）。
        /// error 非 null 表示没法监听（如没有输入设备、设备号超界）。ct 取消时抛 OperationCanceledException。
        /// </summary>
        public static byte[] ListenRaw(int device, int seconds, CancellationToken ct, out string error)
        {
            error = null;
            uint n = NativeMethods.midiInGetNumDevs();
            if (n == 0) { error = "没有 MIDI 输入设备（midiInGetNumDevs = 0）"; return new byte[0]; }
            if (device < 0) device = 0;
            if (device >= (int)n) { error = "MIDI 输入设备号超界：" + device + "（共 " + n + " 个）"; return new byte[0]; }

            IntPtr hmi;
            uint rc = NativeMethods.midiInOpen(out hmi, (uint)device, IntPtr.Zero, IntPtr.Zero, 0);
            if (rc != 0) { error = "midiInOpen 失败：" + ErrorText(rc); return new byte[0]; }

            int bufSize = 8192;
            var buf = Marshal.AllocHGlobal(bufSize);
            var hdr = AllocHdr(buf, bufSize);
            bool prepared = false;
            bool released = false;
            try
            {
                rc = NativeMethods.midiInPrepareHeader(hmi, hdr, (uint)MidiHdrSize);
                if (rc != 0) { error = "midiInPrepareHeader 失败：" + ErrorText(rc); return new byte[0]; }
                prepared = true;
                rc = NativeMethods.midiInAddBuffer(hmi, hdr, (uint)MidiHdrSize);
                if (rc != 0) { error = "midiInAddBuffer 失败：" + ErrorText(rc); return new byte[0]; }
                rc = NativeMethods.midiInStart(hmi);
                if (rc != 0) { error = "midiInStart 失败：" + ErrorText(rc); return new byte[0]; }
                var deadline = DateTime.UtcNow.AddSeconds(Math.Max(1, seconds));
                while (DateTime.UtcNow < deadline && !ct.IsCancellationRequested) Thread.Sleep(50);
                ct.ThrowIfCancellationRequested();
                NativeMethods.midiInStop(hmi);
                NativeMethods.midiInReset(hmi);   // 把 buffer 还给应用
                int recorded = (int)ReadHdr(hdr).dwBytesRecorded;
                var raw = new byte[0];
                if (recorded > 0 && recorded <= bufSize)
                {
                    raw = new byte[recorded];
                    Marshal.Copy(buf, raw, 0, recorded);
                }
                rc = NativeMethods.midiInUnprepareHeader(hmi, hdr, (uint)MidiHdrSize);
                released = rc == 0;
                return raw;
            }
            finally
            {
                if (prepared && !released)
                {
                    try { NativeMethods.midiInStop(hmi); } catch { }
                    try { NativeMethods.midiInReset(hmi); } catch { }
                    try { if (NativeMethods.midiInUnprepareHeader(hmi, hdr, (uint)MidiHdrSize) == 0) released = true; } catch { }
                }
                if (!prepared || released)
                {
                    Marshal.FreeHGlobal(hdr);
                    Marshal.FreeHGlobal(buf);
                }
                try { NativeMethods.midiInClose(hmi); } catch { }
            }
        }

        /// <summary>timeBeginPeriod(1)：把 WinMM 定时器精度提到 1ms（播放循环用；成对 timeEndPeriod）。</summary>
        public static bool BeginFineTimer()
        {
            try { return NativeMethods.timeBeginPeriod(1) == 0; } catch { return false; }
        }

        public static void EndFineTimer()
        {
            try { NativeMethods.timeEndPeriod(1); } catch { }
        }

        private static IntPtr AllocHdr(IntPtr data, int length)
        {
            var hdr = new MIDIHDR { lpData = data, dwBufferLength = (uint)length };
            var ptr = Marshal.AllocHGlobal(MidiHdrSize);
            Marshal.StructureToPtr(hdr, ptr, false);
            return ptr;
        }

        private static MIDIHDR ReadHdr(IntPtr ptr)
        {
            return (MIDIHDR)Marshal.PtrToStructure(ptr, typeof(MIDIHDR));
        }
    }
}
