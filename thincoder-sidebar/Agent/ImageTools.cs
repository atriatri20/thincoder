// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using ThinCoder.Sidebar.Interop;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>read_image ∥ screen_capture 两件图像工具（结果 = 文字 + 一张 data URL 图）。</summary>
    internal static class ImageTools
    {
        private const long MaxBytes = 15L * 1024 * 1024;

        public static ToolOutput ReadImage(Dictionary<string, object> args, ToolContext ctx)
        {
            var path = ToolRunner.ResolvePath(ctx, Args.Str(args, "path"));
            if (path == null) return ToolRunner.Error("缺 path 参数");
            if (!File.Exists(path)) return ToolRunner.Error("图片不存在：" + path);

            var ext = Path.GetExtension(path).ToLowerInvariant();
            if (ext == ".svg")
            {
                return new ToolOutput { Text = File.ReadAllText(path) };
            }
            if (ext == ".bmp") return ToolRunner.Error("不支持 bmp 图片（请转成 png）");
            var mime = MimeOf(ext);
            if (mime == null) return ToolRunner.Error("不支持的图片格式：" + ext);

            var info = new FileInfo(path);
            if (info.Length > MaxBytes) return ToolRunner.Error("图片超过 15MB：" + info.Length + " 字节");

            var bytes = File.ReadAllBytes(path);
            return new ToolOutput
            {
                Text = "图片：" + path + "（" + info.Length + " 字节）",
                ImageDataUrl = "data:" + mime + ";base64," + Convert.ToBase64String(bytes)
            };
        }

        public static ToolOutput ScreenCapture(Dictionary<string, object> args, ToolContext ctx)
        {
            int x = 0, y = 0, width = 0, height = 0;
            var region = Args.Str(args, "region");
            if (!string.IsNullOrEmpty(region))
            {
                var parts = region.Split(',');
                if (parts.Length != 4
                    || !int.TryParse(parts[0].Trim(), out x)
                    || !int.TryParse(parts[1].Trim(), out y)
                    || !int.TryParse(parts[2].Trim(), out width)
                    || !int.TryParse(parts[3].Trim(), out height)
                    || width <= 0 || height <= 0)
                {
                    return ToolRunner.Error("region 形应为 x,y,width,height");
                }
            }
            return Capture(x, y, width, height);
        }

        public static ToolOutput Capture(int x, int y, int width, int height)
        {
            if (width <= 0 || height <= 0)
            {
                // 全屏 = 虚拟桌面（与 CLI screen_capture 的 VirtualScreen 同口径；副屏上的光标也才画得到）
                x = NativeMethods.GetSystemMetrics(NativeMethods.SM_XVIRTUALSCREEN);
                y = NativeMethods.GetSystemMetrics(NativeMethods.SM_YVIRTUALSCREEN);
                width = NativeMethods.GetSystemMetrics(NativeMethods.SM_CXVIRTUALSCREEN);
                height = NativeMethods.GetSystemMetrics(NativeMethods.SM_CYVIRTUALSCREEN);
            }
            try
            {
                using (var bitmap = new Bitmap(width, height))
                using (var graphics = Graphics.FromImage(bitmap))
                {
                    graphics.CopyFromScreen(x, y, 0, 0, new Size(width, height));
                    DrawCursor(graphics, x, y, width, height);
                    using (var stream = new MemoryStream())
                    {
                        bitmap.Save(stream, ImageFormat.Png);
                        var bytes = stream.ToArray();
                        if (bytes.Length > MaxBytes) return ToolRunner.Error("屏捕 PNG 超过 15MB");
                        return new ToolOutput
                        {
                            Text = "已拍屏幕 " + width + "x" + height,
                            ImageDataUrl = "data:image/png;base64," + Convert.ToBase64String(bytes)
                        };
                    }
                }
            }
            catch (Exception ex)
            {
                return ToolRunner.Error("屏捕失败：" + ex.Message);
            }
        }

        /// <summary>把当前光标画到截图上（GDI 的 CopyFromScreen 不含光标）——#308 B。</summary>
        private static void DrawCursor(Graphics graphics, int offsetX, int offsetY, int width, int height)
        {
            var ci = new NativeMethods.CURSORINFO { cbSize = Marshal.SizeOf(typeof(NativeMethods.CURSORINFO)) };
            if (!NativeMethods.GetCursorInfo(ref ci)) return;
            if ((ci.flags & NativeMethods.CURSOR_SHOWING) == 0 || ci.hCursor == IntPtr.Zero) return;
            var lx = ci.ptScreenPos.X - offsetX;
            var ly = ci.ptScreenPos.Y - offsetY;
            if (lx < 0 || ly < 0 || lx >= width || ly >= height) return;
            // 按光标位图左上角落点（箭头光标的 hotspot 就是 (0,0)，所以精确；I-beam 等会略偏右下）
            var hdc = graphics.GetHdc();
            try { NativeMethods.DrawIconEx(hdc, lx, ly, ci.hCursor, 0, 0, 0, IntPtr.Zero, NativeMethods.DI_NORMAL); }
            finally { graphics.ReleaseHdc(hdc); }
        }

        private static string MimeOf(string ext)
        {
            switch (ext)
            {
                case ".png": return "image/png";
                case ".jpg":
                case ".jpeg": return "image/jpeg";
                case ".gif": return "image/gif";
                case ".webp": return "image/webp";
                default: return null;
            }
        }
    }
}
