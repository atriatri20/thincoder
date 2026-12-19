// 设计 = docs/sidebar/design/PROJECT.md §3
using System;
using System.IO;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace ThinCoder.Sidebar
{
    /// <summary>
    /// 图片查看弹窗（独立 WPF 窗口，不受侧栏 280–720 DIP 宽度限制）：
    /// 滚轮 / ＋− 按钮 / 键盘 + − 缩放（10%–800%）、按住左键拖动平移、「适应」与「100%」、Esc 关。
    /// </summary>
    public partial class ImageViewerWindow : Window
    {
        private readonly ScaleTransform _scale = new ScaleTransform(1, 1);
        private readonly BitmapSource _bitmap;
        private double _zoom = 1.0;
        private bool _panning;
        private Point _panStart;
        private double _panH, _panV;

        private ImageViewerWindow(BitmapSource bitmap, string caption)
        {
            InitializeComponent();
            _bitmap = bitmap;
            Pic.Source = bitmap;
            Pic.Width = bitmap.PixelWidth;      // 按像素尺寸铺：100% 时 1 DIP = 1 像素，与 InfoText 一个口径
            Pic.Height = bitmap.PixelHeight;
            Pic.LayoutTransform = _scale;
            InfoText.Text = (string.IsNullOrEmpty(caption) ? "" : caption + " · ") +
                bitmap.PixelWidth + "×" + bitmap.PixelHeight;
            Loaded += (s, e) => FitToWindow();
            Scroll.LostMouseCapture += (s, e) =>
            {
                // 捕获被夺走（Alt-Tab 等）：复位平移态，不然鼠标再进窗就一路拖着图走。
                if (!_panning) return;
                _panning = false;
                Scroll.Cursor = Cursors.Arrow;
            };
        }

        /// <summary>
        /// 按落盘图 id 打开查看窗（解码在后台线程，不卡侧栏）。
        /// 失败两类分开报：id 非法 / 文件不在盘上 ⇒ 「找不到」；解码异常 ⇒ 「无法解码」。
        /// </summary>
        public static void Open(Window owner, string id, string caption, Action<string> onError)
        {
            var path = Agent.ImageStore.PathOf(id);
            if (path == null)
            {
                if (onError != null) onError("图片文件找不到，打不开");
                return;
            }

            Task.Run(() =>
            {
                BitmapSource bmp = null;
                string error = null;
                try { bmp = Decode(path); }
                catch { error = "图片无法解码（格式可能不受支持），打不开"; }
                owner.Dispatcher.BeginInvoke(new Action(() =>
                {
                    if (bmp == null)
                    {
                        if (onError != null) onError(error);
                        return;
                    }
                    var w = new ImageViewerWindow(bmp, caption);
                    if (owner.IsVisible) w.Owner = owner;
                    w.Show();
                }));
            });
        }

        private static BitmapSource Decode(string path)
        {
            using (var ms = new MemoryStream(File.ReadAllBytes(path)))
            {
                var b = new BitmapImage();
                b.BeginInit();
                b.CacheOption = BitmapCacheOption.OnLoad;
                b.StreamSource = ms;
                b.EndInit();
                b.Freeze();
                return b;
            }
        }

        private void ApplyZoom(double z)
        {
            _zoom = z;
            _scale.ScaleX = z;
            _scale.ScaleY = z;
            ZoomText.Text = Math.Round(z * 100) + "%";
            Scroll.UpdateLayout();
        }

        /// <summary>手动缩放（夹在 10%–800%），并把滚动位置比例保持（焦点在视口中心）。</summary>
        private void SetZoom(double z)
        {
            var clamped = ZoomMath.Clamp(z);
            if (Math.Abs(clamped - _zoom) < 1e-6) return;
            double cx = Scroll.ScrollableWidth > 0 ? Scroll.HorizontalOffset / Scroll.ScrollableWidth : 0.5;
            double cy = Scroll.ScrollableHeight > 0 ? Scroll.VerticalOffset / Scroll.ScrollableHeight : 0.5;
            ApplyZoom(clamped);
            Scroll.ScrollToHorizontalOffset(cx * Scroll.ScrollableWidth);
            Scroll.ScrollToVerticalOffset(cy * Scroll.ScrollableHeight);
        }

        private void FitToWindow()
        {
            if (_bitmap == null) return;
            double vw = Scroll.ViewportWidth, vh = Scroll.ViewportHeight;
            if (vw <= 0 || vh <= 0) return;
            ApplyZoom(ZoomMath.Fit(vw, vh, Pic.Width, Pic.Height));
            Scroll.ScrollToHorizontalOffset(0);
            Scroll.ScrollToVerticalOffset(0);
        }

        private void OnWheel(object sender, MouseWheelEventArgs e)
        {
            SetZoom(_zoom * (e.Delta > 0 ? 1.15 : 1 / 1.15));
            e.Handled = true;
        }

        private void OnZoomIn(object sender, RoutedEventArgs e) { SetZoom(_zoom * 1.25); }
        private void OnZoomOut(object sender, RoutedEventArgs e) { SetZoom(_zoom / 1.25); }
        private void OnFit(object sender, RoutedEventArgs e) { FitToWindow(); }
        private void OnActual(object sender, RoutedEventArgs e) { SetZoom(1.0); }

        private void OnMouseDown(object sender, MouseButtonEventArgs e)
        {
            var pos = e.GetPosition(Scroll);
            // 点在滚动条上（在视口之外）时不抢：交给滚动条自己。
            if (pos.X < 0 || pos.Y < 0 || pos.X >= Scroll.ViewportWidth || pos.Y >= Scroll.ViewportHeight) return;
            _panning = true;
            _panStart = pos;
            _panH = Scroll.HorizontalOffset;
            _panV = Scroll.VerticalOffset;
            Scroll.CaptureMouse();
            Scroll.Cursor = Cursors.SizeAll;
        }

        private void OnMouseMove(object sender, MouseEventArgs e)
        {
            if (!_panning) return;
            var pos = e.GetPosition(Scroll);
            Scroll.ScrollToHorizontalOffset(_panH - (pos.X - _panStart.X));
            Scroll.ScrollToVerticalOffset(_panV - (pos.Y - _panStart.Y));
        }

        private void OnMouseUp(object sender, MouseButtonEventArgs e)
        {
            if (!_panning) return;
            _panning = false;
            Scroll.ReleaseMouseCapture();
            Scroll.Cursor = Cursors.Arrow;
        }

        private void OnKeyDown(object sender, KeyEventArgs e)
        {
            if (e.Key == Key.Escape) { Close(); e.Handled = true; }
            else if (e.Key == Key.OemPlus || e.Key == Key.Add) { SetZoom(_zoom * 1.25); e.Handled = true; }
            else if (e.Key == Key.OemMinus || e.Key == Key.Subtract) { SetZoom(_zoom / 1.25); e.Handled = true; }
            else if (e.Key == Key.D0 || e.Key == Key.NumPad0) { SetZoom(1.0); e.Handled = true; }
            else if (e.Key == Key.F) { FitToWindow(); e.Handled = true; }
        }
    }
}
