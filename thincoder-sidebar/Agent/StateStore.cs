// 设计 = docs/sidebar/design/PROJECT.md §5
using System;
using System.Collections.Generic;
using System.IO;
using System.Text;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>侧栏自己的少量状态（工作目录、设置里「本模型支持图像输入」的勾）。不是 config.json。</summary>
    internal sealed class SidebarState
    {
        public string WorkDir;
        public bool WorkDirChosen;
        public bool VisionModel;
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
                WorkDir = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                VisionModel = false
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
                    state.WorkDirChosen = string.Equals(obj["workdirChosen"].ToString(), "true", StringComparison.OrdinalIgnoreCase);
                }
                if (obj.ContainsKey("visionModel") && obj["visionModel"] != null)
                {
                    state.VisionModel = string.Equals(obj["visionModel"].ToString(), "true", StringComparison.OrdinalIgnoreCase);
                }
            }
            catch
            {
                // 状态文件坏了就回默认值——它是本端私有状态，不是业务门。
            }
            return state;
        }

        public static void Save(SidebarState state)
        {
            try
            {
                Directory.CreateDirectory(ConfigReader.ConfigDir);
                var obj = new Dictionary<string, object>
                {
                    { "workdir", state.WorkDir },
                    { "workdirChosen", state.WorkDirChosen },
                    { "visionModel", state.VisionModel }
                };
                File.WriteAllText(StatePath, Json.Stringify(obj), new UTF8Encoding(false));
            }
            catch
            {
                // 状态写失败不阻塞会话（不是业务门）；界面已经拿到当前值。
            }
        }
    }
}
