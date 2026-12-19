// 设计 = docs/sidebar/design/PROJECT.md §3
using System;

namespace ThinCoder.Sidebar
{
    /// <summary>图片查看窗的缩放纯数学：夹紧 [10%, 800%] 与「适应窗口」系数。</summary>
    internal static class ZoomMath
    {
        public const double Min = 0.1;
        public const double Max = 8.0;

        public static double Clamp(double zoom)
        {
            return Math.Max(Min, Math.Min(Max, zoom));
        }

        /// <summary>把 w×h 的图放进 vw×vh 视口的系数（不放大超过 100%；可低于 Clamp 下限——大图也得能整张放进视口）。</summary>
        public static double Fit(double vw, double vh, double w, double h)
        {
            if (vw <= 0 || vh <= 0 || w <= 0 || h <= 0) return 1.0;
            return Math.Min(1.0, Math.Min(vw / w, vh / h));
        }
    }
}
