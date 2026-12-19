// 设计 = docs/sidebar/design/PROJECT.md §2
using System;
using System.Runtime.InteropServices;

namespace ThinCoder.Sidebar.Interop
{
    /// <summary>
    /// SHAppBarMessage 的生命周期：ABM_NEW → QUERYPOS → SETPOS → SetWindowPos；退出 ABM_REMOVE。
    /// 只挂主显示器（Windows 的 appbar 只对主屏生效）。
    /// 通知：ABN_POSCHANGED 乘算并重定；ABN_FULLSCREENAPP 降/恢复 z-order；
    /// WM_ACTIVATE / WM_WINDOWPOSCHANGED 由窗口转发进来补发 ABM_ACTIVATE / ABM_WINDOWPOSCHANGED。
    /// </summary>
    internal sealed class AppBarHost : IDisposable
    {
        private readonly IntPtr _hwnd;
        private readonly int _callbackMessage;
        private bool _registered;
        private int _widthPx;
        private bool _fullscreenApp;
        private bool _disposed;
        private int _lastLeft, _lastTop, _lastRight, _lastBottom;
        private bool _positioning;
        private bool _previewing;

        public AppBarHost(IntPtr hwnd, int callbackMessage)
        {
            _hwnd = hwnd;
            _callbackMessage = callbackMessage;
        }

        public int CallbackMessage
        {
            get { return _callbackMessage; }
        }

        /// <summary>拖拽预览中：此期间不转发 ABM_WINDOWPOSCHANGED、不响应 ABN_POSCHANGED（松手 Position 一下收回）。</summary>
        public bool IsPreviewing
        {
            get { return _previewing; }
        }

        public bool IsRegistered
        {
            get { return _registered; }
        }

        public bool Register(int widthPx)
        {
            _disposed = false;
            _widthPx = Math.Max(1, widthPx);
            var data = NewData();
            var ok = NativeMethods.SHAppBarMessage(NativeMethods.ABM_NEW, ref data);
            if (ok == UIntPtr.Zero) return false;
            _registered = true;
            Position();
            return true;
        }

        /// <summary>改宽度并重排（拖拽 ∥ 收起 ∥ 展开时用）。</summary>
        public void SetWidth(int widthPx)
        {
            var w = Math.Max(1, widthPx);
            if (w == _widthPx) return;
            _widthPx = w;
            Position();
        }

        /// <summary>按宽度重定到主屏右缘：QUERYPOS 让系统扣掉任务栏与别的 appbar，再钉回自己的宽度。</summary>
        public void Position()
        {
            if (!_registered || _positioning) return;
            _positioning = true;
            _previewing = false;
            try
            {
                var data = NewData();
                data.uEdge = NativeMethods.ABE_RIGHT;

                var monitor = NativeMethods.MonitorFromWindow(_hwnd, NativeMethods.MONITOR_DEFAULTTOPRIMARY);
                var info = new NativeMethods.MONITORINFO
                {
                    cbSize = Marshal.SizeOf(typeof(NativeMethods.MONITORINFO))
                };
                NativeMethods.GetMonitorInfo(monitor, ref info);

                // 提案 = 主屏整块；QUERYPOS 回报可用边（扣掉任务栏与别的 appbar）后，只把 Left 钉到 Right - 宽度。
                // （不要在 QUERYPOS 之后用 rc.Left 反推 Right·Left——那会把栏往左多推一个宽度，工作区缩成两倍宽。）
                data.rc.Top = info.rcMonitor.Top;
                data.rc.Bottom = info.rcMonitor.Bottom;
                data.rc.Left = info.rcMonitor.Left;
                data.rc.Right = info.rcMonitor.Right;

                NativeMethods.SHAppBarMessage(NativeMethods.ABM_QUERYPOS, ref data);
                data.rc.Left = data.rc.Right - _widthPx;
                NativeMethods.SHAppBarMessage(NativeMethods.ABM_SETPOS, ref data);

                _lastLeft = data.rc.Left;
                _lastTop = data.rc.Top;
                _lastRight = data.rc.Right;
                _lastBottom = data.rc.Bottom;

                NativeMethods.SetWindowPos(
                    _hwnd, IntPtr.Zero,
                    data.rc.Left, data.rc.Top,
                    data.rc.Right - data.rc.Left, data.rc.Bottom - data.rc.Top,
                    NativeMethods.SWP_NOZORDER | NativeMethods.SWP_NOACTIVATE);
            }
            finally
            {
                _positioning = false;
            }
        }

        /// <summary>
        /// 拖拽中的轻量预览：只 SetWindowPos 把左缘挪到 Right-width，不碰 SHAppBarMessage
        /// （QUERYPOS ∥ SETPOS 每步走一次 shell 同步 + 向所有 appbar/窗口广播重算工作区，跟手就毁了）。
        /// 松手后由 Position() 正式提交。
        /// </summary>
        public void PreviewWidth(int widthPx)
        {
            var w = Math.Max(1, widthPx);
            _widthPx = w;
            _previewing = true;
            if (!_registered || _lastRight <= _lastLeft) return;
            NativeMethods.SetWindowPos(
                _hwnd, IntPtr.Zero,
                _lastRight - w, _lastTop,
                w, _lastBottom - _lastTop,
                NativeMethods.SWP_NOZORDER | NativeMethods.SWP_NOACTIVATE);
        }

        /// <summary>拖拽被中断（没收到 end）时的兜底：清预览态，让回调恢复。</summary>
        public void EndPreview()
        {
            _previewing = false;
        }

        public void HandleCallback(IntPtr wParam, IntPtr lParam)
        {
            var note = wParam.ToInt32();
            if (note == NativeMethods.ABN_POSCHANGED)
            {
                // 预览期间不重排：松手时 Position() 一次收齐（否则每帧 QUERYPOS ∥ SETPOS 又回去了）。
                if (_previewing) return;
                Position();
            }
            else if (note == NativeMethods.ABN_FULLSCREENAPP)
            {
                _fullscreenApp = lParam != IntPtr.Zero;
                ApplyZOrder();
            }
        }

        public void NotifyActivate()
        {
            if (!_registered) return;
            var data = NewData();
            NativeMethods.SHAppBarMessage(NativeMethods.ABM_ACTIVATE, ref data);
        }

        public void NotifyWindowPosChanged()
        {
            if (!_registered) return;
            var data = NewData();
            NativeMethods.SHAppBarMessage(NativeMethods.ABM_WINDOWPOSCHANGED, ref data);
        }

        private void ApplyZOrder()
        {
            // 全屏应用在前：降到最底让位；退出全屏：回到最顶。
            var insertAfter = _fullscreenApp ? NativeMethods.HWND_BOTTOM : NativeMethods.HWND_TOPMOST;
            NativeMethods.SetWindowPos(
                _hwnd, insertAfter, 0, 0, 0, 0,
                NativeMethods.SWP_NOMOVE | NativeMethods.SWP_NOSIZE | NativeMethods.SWP_NOACTIVATE);
        }

        private NativeMethods.APPBARDATA NewData()
        {
            return new NativeMethods.APPBARDATA
            {
                cbSize = Marshal.SizeOf(typeof(NativeMethods.APPBARDATA)),
                hWnd = _hwnd,
                uCallbackMessage = _callbackMessage
            };
        }

        public void Dispose()
        {
            if (_disposed) return;
            _disposed = true;
            if (!_registered) return;
            var data = NewData();
            NativeMethods.SHAppBarMessage(NativeMethods.ABM_REMOVE, ref data);
            _registered = false;
        }
    }
}
