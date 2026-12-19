// 设计 = docs/sidebar/design/PROJECT.md §5
using System;
using System.Collections.Generic;
using System.IO;

namespace ThinCoder.Sidebar.Agent
{
    internal sealed class ProviderEntry
    {
        public string Name = "";
        public string BaseUrl = "";
        public string ApiKey = "";
        public string Format = "openai";
        public string ChatPath = "";
        public Dictionary<string, string> Headers = new Dictionary<string, string>();
    }

    internal sealed class SidebarSettings
    {
        public string Error;
        public string Warning;
        public ProviderEntry Provider;
        public string Model = "";
        public double? Temperature;
        public int MaxTurns = 200;
    }

    /// <summary>
    /// `%USERPROFILE%\.thincoder\config.json` 的只读子集（与 CLI / VSC / Desktop 同一份）。
    /// 只读、不写；不是核 loadConfig() 的镜像。子集面钉在 §5 的键名上。
    /// </summary>
    internal static class ConfigReader
    {
        public static string ConfigDir
        {
            get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".thincoder"); }
        }

        public static string ConfigPath
        {
            get { return Path.Combine(ConfigDir, "config.json"); }
        }

        public static SidebarSettings Load()
        {
            return Load(ConfigPath, null);
        }

        public static SidebarSettings Load(string path)
        {
            return Load(path, null);
        }

        /// <summary>modelOverride 非空时（`provider:model`）用它替掉 defaultModel（模型选择器选的）。</summary>
        public static SidebarSettings Load(string path, string modelOverride)
        {
            var result = new SidebarSettings();

            if (!File.Exists(path)) { result.Error = "未找到配置文件：" + path; return result; }

            string text;
            try { text = File.ReadAllText(path); }
            catch (Exception ex) { result.Error = "配置文件读不了：" + ex.Message; return result; }

            Dictionary<string, object> root;
            try { root = Json.ParseObject(text); }
            catch (Exception ex) { result.Error = "配置解析失败：" + ex.Message; return result; }
            if (root == null) { result.Error = "配置解析失败：根不是对象"; return result; }

            var modelRef = string.IsNullOrEmpty(modelOverride) ? GetString(root, "defaultModel") : modelOverride;
            if (string.IsNullOrEmpty(modelRef)) { result.Error = "defaultModel 未配置"; return result; }

            int colon = modelRef.IndexOf(':');
            if (colon <= 0 || colon == modelRef.Length - 1)
            {
                result.Error = "defaultModel 形应为 provider:model：" + modelRef;
                return result;
            }

            var providerName = modelRef.Substring(0, colon);
            result.Model = modelRef.Substring(colon + 1);

            var providerObj = FindProvider(root, providerName);
            if (providerObj == null) { result.Error = "找不到 provider：" + providerName; return result; }

            if (!BuildProvider(providerObj, providerName, result)) return result;
            result.Temperature = ReadTemperature(root);
            result.MaxTurns = ReadMaxTurns(root, result);
            return result;
        }

        /// <summary>只按渠道名装载（模型清单用）：不要求 defaultModel。</summary>
        public static SidebarSettings LoadProvider(string providerName)
        {
            var result = new SidebarSettings();

            if (!File.Exists(ConfigPath)) { result.Error = "未找到配置文件：" + ConfigPath; return result; }

            string text;
            try { text = File.ReadAllText(ConfigPath); }
            catch (Exception ex) { result.Error = "配置文件读不了：" + ex.Message; return result; }

            Dictionary<string, object> root;
            try { root = Json.ParseObject(text); }
            catch (Exception ex) { result.Error = "配置解析失败：" + ex.Message; return result; }
            if (root == null) { result.Error = "配置解析失败：根不是对象"; return result; }

            var providerObj = FindProvider(root, providerName);
            if (providerObj == null) { result.Error = "找不到 provider：" + providerName; return result; }

            BuildProvider(providerObj, providerName, result);
            return result;
        }

        private static bool BuildProvider(Dictionary<string, object> providerObj, string providerName, SidebarSettings result)
        {
            // v1 不代理：配置了 proxy:true 就明说（不静默略过，需求 §5）。
            if (string.Equals(GetString(providerObj, "proxy"), "true", StringComparison.OrdinalIgnoreCase))
            {
                result.Warning = "v1 不代理：provider " + providerName + " 的 proxy:true 未生效";
            }

            var entry = new ProviderEntry { Name = providerName };
            entry.BaseUrl = TrimSlash(GetString(providerObj, "baseURL"));
            if (string.IsNullOrEmpty(entry.BaseUrl))
            {
                result.Error = "provider " + providerName + " 缺 baseURL";
                return false;
            }

            var fmt = GetString(providerObj, "format");
            entry.Format = string.IsNullOrEmpty(fmt) ? "openai" : fmt;
            if (!string.Equals(entry.Format, "openai", StringComparison.OrdinalIgnoreCase))
            {
                result.Error = "不支持该渠道格式：" + entry.Format + "（v1 只支持 openai 形）";
                return false;
            }

            entry.ChatPath = GetString(providerObj, "chatPath") ?? "";
            entry.ApiKey = ResolveEnvRef(GetString(providerObj, "apiKey"), providerName, "apiKey", ref result.Error);
            if (result.Error != null) return false;

            FillHeaders(providerObj, entry, providerName, ref result.Error);
            if (result.Error != null) return false;

            result.Provider = entry;
            return true;
        }

        private static string ResolveEnvRef(string raw, string providerName, string what, ref string error)
        {
            if (raw == null) return "";
            const string prefix = "${env:";
            if (raw.StartsWith(prefix, StringComparison.Ordinal) && raw.EndsWith("}", StringComparison.Ordinal))
            {
                var varName = raw.Substring(prefix.Length, raw.Length - prefix.Length - 1);
                var value = Environment.GetEnvironmentVariable(varName);
                if (string.IsNullOrEmpty(value))
                {
                    error = "环境变量未设置：" + varName + "（provider " + providerName + " 的 " + what + "）";
                    return "";
                }
                return value;
            }
            return raw;
        }

        private static Dictionary<string, object> FindProvider(Dictionary<string, object> root, string name)
        {
            if (!root.ContainsKey("providers")) return null;
            var arr = root["providers"] as object[];
            if (arr == null) return null;
            foreach (var item in arr)
            {
                var p = item as Dictionary<string, object>;
                if (p != null && string.Equals(GetString(p, "name"), name, StringComparison.Ordinal)) return p;
            }
            return null;
        }

        private static void FillHeaders(Dictionary<string, object> provider, ProviderEntry entry, string providerName, ref string error)
        {
            if (!provider.ContainsKey("headers")) return;
            var headers = provider["headers"] as Dictionary<string, object>;
            if (headers == null) return;
            foreach (var kv in headers)
            {
                if (kv.Value == null) continue;
                entry.Headers[kv.Key] = ResolveEnvRef(kv.Value.ToString(), providerName, "header " + kv.Key, ref error);
                if (error != null) return;
            }
        }

        private static double? ReadTemperature(Dictionary<string, object> root)
        {
            if (!root.ContainsKey("modelParams")) return null;
            var mp = root["modelParams"] as Dictionary<string, object>;
            if (mp == null || !mp.ContainsKey("temperature") || mp["temperature"] == null) return null;
            double value;
            if (double.TryParse(mp["temperature"].ToString(),
                System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out value))
                return value;
            return null;
        }

        private static int ReadMaxTurns(Dictionary<string, object> root, SidebarSettings result)
        {
            // 跟核心同一把尺：config.json 的 agent.maxTurns（CLI 未设时按 200）。
            var agent = root.ContainsKey("agent") ? root["agent"] as Dictionary<string, object> : null;
            if (agent == null || !agent.ContainsKey("maxTurns") || agent["maxTurns"] == null) return 200;

            var raw = agent["maxTurns"].ToString();
            int v;
            if (!int.TryParse(raw, out v) || v <= 0)
            {
                AddWarning(result, "agent.maxTurns=" + raw + " 不可用（非正数），按 200 执行");
                return 200;
            }
            if (v > 500)
            {
                AddWarning(result, "agent.maxTurns=" + raw + " 超出侧栏范围（1–500），按 500 执行");
                return 500;
            }
            return v;
        }

        private static void AddWarning(SidebarSettings result, string text)
        {
            result.Warning = string.IsNullOrEmpty(result.Warning) ? text : result.Warning + "；" + text;
        }

        private static string GetString(Dictionary<string, object> obj, string key)
        {
            if (obj == null || !obj.ContainsKey(key) || obj[key] == null) return null;
            return obj[key].ToString();
        }

        private static string TrimSlash(string url)
        {
            return url == null ? null : url.TrimEnd('/');
        }

        public static string ExpandHome(string path)
        {
            if (string.IsNullOrEmpty(path)) return path;
            var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            if (path == "~") return home;
            if (path.StartsWith("~/", StringComparison.Ordinal) || path.StartsWith("~\\", StringComparison.Ordinal))
                return Path.Combine(home, path.Substring(2));
            return path;
        }

        /// <summary>渠道清单（模型选择器的第一级）：只给名字与 format（模型候选来自运行期 GET /models）。</summary>
        public static List<Dictionary<string, object>> ListProviders()
        {
            var list = new List<Dictionary<string, object>>();
            try
            {
                if (!File.Exists(ConfigPath)) return list;
                var root = Json.ParseObject(File.ReadAllText(ConfigPath));
                if (root == null || !root.ContainsKey("providers")) return list;
                var arr = root["providers"] as object[];
                if (arr == null) return list;
                foreach (var item in arr)
                {
                    var p = item as Dictionary<string, object>;
                    if (p == null) continue;
                    var name = GetString(p, "name");
                    if (string.IsNullOrEmpty(name)) continue;
                    var fmt = GetString(p, "format");
                    list.Add(new Dictionary<string, object>
                    {
                        { "name", name },
                        { "format", string.IsNullOrEmpty(fmt) ? "openai" : fmt }
                    });
                }
            }
            catch
            {
                // 读不了就不给渠道清单（config 面已经会报错）。
            }
            return list;
        }
    }
}
