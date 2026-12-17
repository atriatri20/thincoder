// 设计 = docs/sidebar/design/PROJECT.md §5
using System;
using System.Collections.Generic;
using System.IO;
using System.Text;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>侧栏自己的少量状态：工作目录、模型、窗口宽度/收起、视觉按模型、设置。不是 config.json。</summary>
    internal sealed class SidebarState
    {
        public string WorkDir;
        public bool WorkDirChosen;
        public string CurrentModel = "";
        public int Width = 400;                    // DIP，280–720
        public bool Collapsed;                     // 收起成窄条
        public List<string> VisionModels = new List<string>();  // "provider:model"
        public string Temperature = "";            // 空 = 用 config 的 modelParams
        public string SystemPrompt = "";           // 空 = 默认系统提示
        public int MaxTurns = 12;
        public string FontSize = "中";
    }

    internal static class StateStore
    {
        public static string StatePath
        {
            get { return Path.Combine(ConfigReader.ConfigDir, "sidebar-state.json"); }
        }

        public static SidebarState Load()
        {
            var state = new SidebarState
            {
                WorkDir = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile)
            };
            try
            {
                if (!File.Exists(StatePath)) return state;
                var obj = Json.ParseObject(File.ReadAllText(StatePath));
                if (obj == null) return state;

                if (obj.ContainsKey("workdir") && obj["workdir"] != null)
                {
                    var wd = obj["workdir"].ToString();
                    if (!string.IsNullOrEmpty(wd)) state.WorkDir = ConfigReader.ExpandHome(wd);
                }
                if (obj.ContainsKey("workdirChosen") && obj["workdirChosen"] != null)
                {
                    state.WorkDirChosen = IsTrue(obj["workdirChosen"]);
                }
                if (obj.ContainsKey("currentModel") && obj["currentModel"] != null)
                {
                    state.CurrentModel = obj["currentModel"].ToString();
                }
                if (obj.ContainsKey("width") && obj["width"] != null)
                {
                    int w;
                    if (int.TryParse(obj["width"].ToString(), out w)) state.Width = Math.Max(280, Math.Min(720, w));
                }
                if (obj.ContainsKey("collapsed") && obj["collapsed"] != null)
                {
                    state.Collapsed = IsTrue(obj["collapsed"]);
                }
                if (obj.ContainsKey("visionModels") && obj["visionModels"] != null)
                {
                    var arr = obj["visionModels"] as object[];
                    if (arr != null)
                    {
                        foreach (var item in arr) if (item != null) state.VisionModels.Add(item.ToString());
                    }
                }
                else if (obj.ContainsKey("visionModel") && obj["visionModel"] != null && IsTrue(obj["visionModel"]))
                {
                    // 旧布尔字段迁移：记到当前模型上。
                    if (!string.IsNullOrEmpty(state.CurrentModel)) state.VisionModels.Add(state.CurrentModel);
                }
                if (obj.ContainsKey("temperature") && obj["temperature"] != null) state.Temperature = obj["temperature"].ToString();
                if (obj.ContainsKey("systemPrompt") && obj["systemPrompt"] != null) state.SystemPrompt = obj["systemPrompt"].ToString();
                if (obj.ContainsKey("maxTurns") && obj["maxTurns"] != null)
                {
                    int t;
                    if (int.TryParse(obj["maxTurns"].ToString(), out t)) state.MaxTurns = Math.Max(1, Math.Min(40, t));
                }
                if (obj.ContainsKey("fontSize") && obj["fontSize"] != null) state.FontSize = obj["fontSize"].ToString();
            }
            catch
            {
                // 状态文件坏了就回默认值——它是本端私有状态，不是业务门。
            }
            return state;
        }

        public static bool Save(SidebarState state)
        {
            try
            {
                Directory.CreateDirectory(ConfigReader.ConfigDir);
                var obj = new Dictionary<string, object>
                {
                    { "workdir", state.WorkDir ?? "" },
                    { "workdirChosen", state.WorkDirChosen },
                    { "currentModel", state.CurrentModel ?? "" },
                    { "width", state.Width },
                    { "collapsed", state.Collapsed },
                    { "visionModels", state.VisionModels.ToArray() },
                    { "temperature", state.Temperature ?? "" },
                    { "systemPrompt", state.SystemPrompt ?? "" },
                    { "maxTurns", state.MaxTurns },
                    { "fontSize", state.FontSize ?? "中" }
                };
                File.WriteAllText(StatePath, Json.Stringify(obj), new UTF8Encoding(false));
                return true;
            }
            catch
            {
                // 不阻塞会话（不是业务门），但把失败交回调用方去告知界面（重启即失是真实后果）。
                return false;
            }
        }

        private static bool IsTrue(object v)
        {
            return v != null && string.Equals(v.ToString(), "true", StringComparison.OrdinalIgnoreCase);
        }
    }
}
