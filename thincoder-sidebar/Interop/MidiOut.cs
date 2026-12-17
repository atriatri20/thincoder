// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Runtime.InteropServices;
using System.Threading;

namespace ThinCoder.Sidebar.Interop
{
    /// <summary>
    /// MIDI 输出后端抽象（#309/#313）：WinMM 老栈与 Windows MIDI Services 新栈共用这一层。
    /// 播放事件（NoteOn / NoteOff / ProgramChange / AllNotesOff）与 WinMM 能力（任意短消息、长消息(SysEx)、
    /// 音量、位置、复位）解耦——返回 uint 的方法返回 WinMM 的 MMRESULT（0 = MMSYSERR_NOERROR）。
    /// </summary>
    internal interface IMidiOut : IDisposable
    {
        string Name { get; }
        void Open(int deviceId);           // -1 = MIDI_MAPPER（系统默认）；0..N-1 = 设备号（见 WinMmMidi.ListOutputs）
        void NoteOn(int channel, int note, int velocity);
        void NoteOff(int channel, int note);
        void ProgramChange(int channel, int program);
        void AllNotesOff();
        void SendShort(uint msg);           // 任意 1–3 字节短消息（#313）
        void SendLong(byte[] data, CancellationToken ct);   // SysEx / 长消息（midiOutLongMsg；#313）
        uint GetVolume(out uint volume);    // midiOutGetVolume（#313）
        uint SetVolume(uint volume);        // midiOutSetVolume（#313）
        uint GetPosition(out uint wType, out uint v1, out uint v2);   // midiOutGetPosition（#313）
        uint Reset();                       // midiOutReset（#313）
        void Close();
    }

    /// <summary>WinMM（winmm.dll）后端：midiOutOpen → midiOutShortMsg / midiOutLongMsg（25H2 上 WinMM 仍 repoint 到新服务）。</summary>
    internal sealed class WinMmMidiOut : IMidiOut
    {
        private IntPtr _hmo = IntPtr.Zero;

        public string Name { get { return "winmm"; } }

        public void Open(int deviceId)
        {
            if (_hmo != IntPtr.Zero) return;
            var count = NativeMethods.midiOutGetNumDevs();
            if (count == 0)
                throw new InvalidOperationException("没有可用的 MIDI 输出设备（WinMM 没找到合成器）");
            if (deviceId >= 0 && deviceId >= (int)count)
                throw new InvalidOperationException("MIDI 输出设备号超界：" + deviceId + "（共 " + count + " 个）");
            IntPtr h;
            uint id = deviceId >= 0 ? (uint)deviceId : NativeMethods.MIDI_MAPPER;
            var rc = NativeMethods.midiOutOpen(out h, id, IntPtr.Zero, IntPtr.Zero, 0);
            if (rc != 0) throw new InvalidOperationException("midiOutOpen 失败：" + WinMmMidi.ErrorText(rc));
            _hmo = h;
        }

        public void NoteOn(int channel, int note, int velocity)
        {
            Send((uint)((0x90 | (channel & 0x0F)) | ((note & 0x7F) << 8) | ((velocity & 0x7F) << 16)));
        }

        public void NoteOff(int channel, int note)
        {
            Send((uint)((0x80 | (channel & 0x0F)) | ((note & 0x7F) << 8)));
        }

        public void ProgramChange(int channel, int program)
        {
            Send((uint)((0xC0 | (channel & 0x0F)) | ((program & 0x7F) << 8)));
        }

        public void AllNotesOff()
        {
            if (_hmo == IntPtr.Zero) return;
            for (int ch = 0; ch < 16; ch++)
            {
                try { Send((uint)((0xB0 | ch) | (123 << 8))); }   // CC 123 All Notes Off
                catch { }
            }
            try { NativeMethods.midiOutReset(_hmo); } catch { }
        }

        public void SendShort(uint msg) { Send(msg); }

        public void SendLong(byte[] data, CancellationToken ct)
        {
            if (_hmo == IntPtr.Zero) throw new InvalidOperationException("MIDI 输出未打开");
            WinMmMidi.SendLongTo(_hmo, data, ct);
        }

        public uint GetVolume(out uint volume)
        {
            if (_hmo == IntPtr.Zero) throw new InvalidOperationException("MIDI 输出未打开");
            return NativeMethods.midiOutGetVolume(_hmo, out volume);
        }

        public uint SetVolume(uint volume)
        {
            if (_hmo == IntPtr.Zero) throw new InvalidOperationException("MIDI 输出未打开");
            return NativeMethods.midiOutSetVolume(_hmo, volume);
        }

        public uint GetPosition(out uint wType, out uint v1, out uint v2)
        {
            if (_hmo == IntPtr.Zero) throw new InvalidOperationException("MIDI 输出未打开");
            var mmt = new NativeMethods.MMTIME { wType = NativeMethods.TIME_TICKS };
            var rc = NativeMethods.midiOutGetPosition(_hmo, ref mmt, (uint)Marshal.SizeOf(typeof(NativeMethods.MMTIME)));
            wType = mmt.wType;
            v1 = mmt.v1;
            v2 = mmt.v2;
            return rc;
        }

        public uint Reset()
        {
            if (_hmo == IntPtr.Zero) throw new InvalidOperationException("MIDI 输出未打开");
            return NativeMethods.midiOutReset(_hmo);
        }

        public void Close()
        {
            if (_hmo == IntPtr.Zero) return;
            try { NativeMethods.midiOutReset(_hmo); } catch { }
            try { NativeMethods.midiOutClose(_hmo); } catch { }
            _hmo = IntPtr.Zero;
        }

        public void Dispose() { Close(); }

        private void Send(uint msg)
        {
            if (_hmo == IntPtr.Zero) throw new InvalidOperationException("MIDI 输出未打开");
            var rc = NativeMethods.midiOutShortMsg(_hmo, msg);
            if (rc != 0) throw new InvalidOperationException("midiOutShortMsg 失败：" + WinMmMidi.ErrorText(rc));
        }
    }

    /// <summary>MIDI 后端的唯一入口：现在返回 WinMM；Windows MIDI Services 新栈以后在这里按可用性接入。</summary>
    internal static class MidiOut
    {
        public static IMidiOut Create()
        {
            return new WinMmMidiOut();
        }
    }
}
