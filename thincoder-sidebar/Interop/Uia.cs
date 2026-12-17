// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Automation;

namespace ThinCoder.Sidebar.Interop
{
    /// <summary>
    /// UI Automation：按窗口取控件树 / 按名找控件 / 调用 / 设值 / 切换。
    /// 全部调用放后台线程带超时——UIA 对忙碌目标会阻塞（跨进程 COM 调用）。
    /// </summary>
    internal static class Uia
    {
        public const int MaxNodes = 200;
        public const int MaxMatches = 20;

        /// <summary>后台线程跑 UIA 调用，超时抛 TimeoutException；被调方异常原样抛出。</summary>
        public static T WithTimeout<T>(Func<T> fn, int timeoutMs = 8000)
        {
            var task = Task.Run(fn);
            try
            {
                if (!task.Wait(timeoutMs))
                    throw new TimeoutException("UIA 调用超时（" + timeoutMs + "ms；调用可能仍在后台执行，先观察，不要立即重试）");
            }
            catch (AggregateException ae)
            {
                // Wait 对 faulted 任务抛 AggregateException：把被调方原始异常摊出来（「没找到控件」等错误不丢）。
                throw ae.GetBaseException();
            }
            return task.Result;
        }

        /// <summary>按标题（子串）找窗口 → 它的 AutomationElement；没给标题用前台窗口。</summary>
        public static AutomationElement Root(string windowTitle, out IntPtr hwnd)
        {
            if (!string.IsNullOrEmpty(windowTitle))
            {
                hwnd = DesktopInput.FindWindowByTitle(windowTitle);
                if (hwnd == IntPtr.Zero) throw new InvalidOperationException("没找到窗口：" + windowTitle);
            }
            else
            {
                hwnd = NativeMethods.GetForegroundWindow();
                if (hwnd == IntPtr.Zero) throw new InvalidOperationException("没有前台窗口");
            }
            var el = AutomationElement.FromHandle(hwnd);
            if (el == null) throw new InvalidOperationException("取不到窗口的 UIA 根元素");
            return el;
        }

        /// <summary>按 name ∥ automationId 条件（AND）找后代，按 controlType 子串后筛。</summary>
        public static List<AutomationElement> Find(AutomationElement root, string name, string automationId, string controlType, int max)
        {
            Condition cond = Condition.TrueCondition;
            if (!string.IsNullOrEmpty(name))
                cond = new PropertyCondition(AutomationElement.NameProperty, name);
            if (!string.IsNullOrEmpty(automationId))
            {
                Condition idCond = new PropertyCondition(AutomationElement.AutomationIdProperty, automationId);
                if (ReferenceEquals(cond, Condition.TrueCondition)) cond = idCond;
                else cond = new AndCondition(cond, idCond);
            }

            var found = root.FindAll(TreeScope.Descendants, cond);
            var list = new List<AutomationElement>();
            foreach (AutomationElement el in found)
            {
                if (!string.IsNullOrEmpty(controlType))
                {
                    var typeName = "";
                    try { typeName = el.Current.ControlType.ProgrammaticName; } catch { }
                    if (typeName.IndexOf(controlType, StringComparison.OrdinalIgnoreCase) < 0) continue;
                }
                list.Add(el);
                if (list.Count >= max) break;
            }
            return list;
        }

        public static string Describe(AutomationElement el)
        {
            string type = "", name = "", id = "";
            bool enabled = true;
            System.Windows.Rect rect = System.Windows.Rect.Empty;
            try { type = el.Current.ControlType.ProgrammaticName.Replace("ControlType.", ""); } catch { }
            try { name = el.Current.Name ?? ""; } catch { }
            try { id = el.Current.AutomationId ?? ""; } catch { }
            try { enabled = el.Current.IsEnabled; } catch { }
            try { rect = el.Current.BoundingRectangle; } catch { }

            var sb = new StringBuilder();
            sb.Append('[').Append(string.IsNullOrEmpty(type) ? "?" : type).Append("] \"").Append(name).Append('"');
            if (!string.IsNullOrEmpty(id)) sb.Append(" #").Append(id);
            if (!rect.IsEmpty)
                sb.Append(" (").Append((int)rect.Left).Append(",").Append((int)rect.Top).Append(" ")
                  .Append((int)rect.Width).Append("x").Append((int)rect.Height).Append(")");
            if (!enabled) sb.Append(" [disabled]");
            return sb.ToString();
        }

        public static string ListText(List<AutomationElement> els)
        {
            var sb = new StringBuilder();
            for (int i = 0; i < els.Count; i++)
                sb.Append(i).Append(": ").AppendLine(Describe(els[i]));
            return sb.ToString().TrimEnd();
        }

        /// <summary>控件树（ControlView，深 depth、最多 maxNodes 个节点，带缩进）。</summary>
        public static string Tree(AutomationElement root, int depth, int maxNodes)
        {
            var sb = new StringBuilder();
            int count = 0;
            Walk(root, 0, depth, maxNodes, ref count, sb);
            if (count >= maxNodes) sb.AppendLine("…（节点数到上限 " + maxNodes + "）");
            return sb.ToString().TrimEnd();
        }

        private static void Walk(AutomationElement el, int level, int maxDepth, int maxNodes, ref int count, StringBuilder sb)
        {
            if (count >= maxNodes) return;
            sb.Append(new string(' ', level * 2)).AppendLine(Describe(el));
            count++;
            if (level >= maxDepth) return;
            AutomationElement child = null;
            try { child = TreeWalker.ControlViewWalker.GetFirstChild(el); } catch { }
            while (child != null && count < maxNodes)
            {
                Walk(child, level + 1, maxDepth, maxNodes, ref count, sb);
                try { child = TreeWalker.ControlViewWalker.GetNextSibling(child); } catch { child = null; }
            }
        }

        /// <summary>调用：InvokePattern → Toggle → SelectionItem → ExpandCollapse；都没就回退坐标点击控件中心。</summary>
        public static string Invoke(AutomationElement el, IntPtr hwnd)
        {
            object pattern;
            if (el.TryGetCurrentPattern(InvokePattern.Pattern, out pattern))
            {
                ((InvokePattern)pattern).Invoke();
                return "已调用（Invoke）";
            }
            if (el.TryGetCurrentPattern(TogglePattern.Pattern, out pattern))
            {
                ((TogglePattern)pattern).Toggle();
                return "已切换（Toggle）";
            }
            if (el.TryGetCurrentPattern(SelectionItemPattern.Pattern, out pattern))
            {
                ((SelectionItemPattern)pattern).Select();
                return "已选中（SelectionItem）";
            }
            if (el.TryGetCurrentPattern(ExpandCollapsePattern.Pattern, out pattern))
            {
                var ec = (ExpandCollapsePattern)pattern;
                if (ec.Current.ExpandCollapseState == ExpandCollapseState.Expanded) ec.Collapse();
                else ec.Expand();
                return "已展开/收起（ExpandCollapse）";
            }

            // 没有可用的 UIA pattern（自绘控件等）：回退为坐标点击控件中心。
            // 坐标点击打到的是屏幕该点最上层的窗口——目标窗若不在前台先提上来，否则可能点到遮挡它的窗口。
            if (hwnd != IntPtr.Zero && NativeMethods.GetForegroundWindow() != hwnd)
            {
                if (!DesktopInput.BringToFront(hwnd))
                    throw new InvalidOperationException("没有可用 UIA pattern，且目标窗口不在前台（提不到前台，无法回退坐标点击）");
            }
            var r = el.Current.BoundingRectangle;
            if (r.IsEmpty || r.Width <= 0 || r.Height <= 0)
                throw new InvalidOperationException("该控件没有可用的动作（没有 Invoke/Toggle/… pattern，也没有可点的矩形）");
            int cx = (int)Math.Round(r.Left + r.Width / 2);
            int cy = (int)Math.Round(r.Top + r.Height / 2);
            DesktopInput.MoveTo(cx, cy);
            DesktopInput.RememberPointTarget(cx, cy);
            DesktopInput.Click(NativeMethods.MOUSEEVENTF_LEFTDOWN, NativeMethods.MOUSEEVENTF_LEFTUP, 1);
            return "没有可用 UIA pattern，已回退为坐标点击控件中心 (" + cx + "," + cy + ")";
        }

        public static string SetValue(AutomationElement el, string value)
        {
            if (value == null) throw new InvalidOperationException("set_value 需要 value");
            object pattern;
            if (!el.TryGetCurrentPattern(ValuePattern.Pattern, out pattern))
                throw new InvalidOperationException("该控件不支持设值（没有 ValuePattern）");
            ((ValuePattern)pattern).SetValue(value);
            return "已设值";
        }

        public static string Toggle(AutomationElement el)
        {
            object pattern;
            if (el.TryGetCurrentPattern(TogglePattern.Pattern, out pattern))
            {
                ((TogglePattern)pattern).Toggle();
                return "已切换（Toggle）";
            }
            if (el.TryGetCurrentPattern(SelectionItemPattern.Pattern, out pattern))
            {
                var si = (SelectionItemPattern)pattern;
                if (si.Current.IsSelected) si.RemoveFromSelection();
                else si.Select();
                return "已切换选中（SelectionItem）";
            }
            throw new InvalidOperationException("该控件不支持切换（没有 Toggle / SelectionItem pattern）");
        }
    }
}
