// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Globalization;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>工具参数取值（JavaScriptSerializer 给的是 Dictionary + int/string/bool 混装）。</summary>
    internal static class Args
    {
        public static string Str(Dictionary<string, object> args, string key)
        {
            if (args == null || !args.ContainsKey(key) || args[key] == null) return null;
            return args[key].ToString();
        }

        public static int? Int(Dictionary<string, object> args, string key)
        {
            var raw = Str(args, key);
            if (raw == null) return null;
            int value;
            if (int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out value)) return value;
            return null;
        }

        public static bool Flag(Dictionary<string, object> args, string key)
        {
            if (args == null || !args.ContainsKey(key) || args[key] == null) return false;
            var raw = args[key].ToString();
            return string.Equals(raw, "true", StringComparison.OrdinalIgnoreCase);
        }

        public static string[] StrArray(Dictionary<string, object> args, string key)
        {
            if (args == null || !args.ContainsKey(key)) return null;
            var arr = args[key] as object[];
            if (arr != null)
            {
                var list = new List<string>();
                foreach (var item in arr) if (item != null) list.Add(item.ToString());
                return list.ToArray();
            }
            var single = Str(args, key);
            if (single != null) return new[] { single };
            return null;
        }
    }
}
