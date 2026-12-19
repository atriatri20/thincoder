// 设计 = docs/sidebar/design/PROJECT.md §2
using System;

namespace ThinCoder.Sidebar
{
    /// <summary>拖宽的纯数学：未夹紧的虚拟宽度累计 + 夹紧到 [280, 720]。</summary>
    internal static class WidthMath
    {
        public const double Min = 280;
        public const double Max = 720;

        public static double Clamp(double virtualWidth)
        {
            return Math.Max(Min, Math.Min(Max, virtualWidth));
        }

        /// <summary>dx = 屏幕位移（向右为正）；拖左缘往左拖（dx&lt;0）宽度变大。</summary>
        public static double Step(double virtualWidth, double dx)
        {
            return virtualWidth - dx;
        }
    }
}
