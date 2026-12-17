// 设计 = docs/sidebar/design/PROJECT.md §4
using System;

namespace ThinCoder.Sidebar.Interop
{
    /// <summary>
    /// MIDI 输出后端抽象（#309）：WinMM 老栈与 Windows MIDI Services 新栈共用这一层。
    /// 事件流（NoteOn / NoteOff / ProgramChange / AllNotesOff）与后端解耦——新栈以后按同一接口接。
    /// </summary>
    internal interface IMidiOut : IDisposable
    {
        string Name { get; }
        void Open();
        void NoteOn(int channel, int note, int velocity);
        void NoteOff(int channel, int note);
        void ProgramChange(int channel, int program);
        void AllNotesOff();
        void Close();
    }

    /// <summary>WinMM（winmm.dll）后端：midiOutOpen(MIDI_MAPPER) → midiOutShortMsg（25H2 上 WinMM 仍 repoint 到新服务）。</summary>
    internal sealed class WinMmMidiOut : IMidiOut
    {
        private IntPtr _hmo = IntPtr.Zero;

        public string Name { get { return "winmm"; } }

        public void Open()
        {
            if (_hmo != IntPtr.Zero) return;
            if (NativeMethods.midiOutGetNumDevs() == 0)
                throw new InvalidOperationException("没有可用的 MIDI 输出设备（WinMM 没找到合成器）");
            IntPtr h;
            var rc = NativeMethods.midiOutOpen(out h, NativeMethods.MIDI_MAPPER, IntPtr.Zero, IntPtr.Zero, 0);
            if (rc != 0) throw new InvalidOperationException("midiOutOpen 失败（返回 " + rc + "）");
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
            if (rc != 0) throw new InvalidOperationException("midiOutShortMsg 失败（返回 " + rc + "）");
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
