// 设计 = docs/sidebar/design/PROJECT.md §5
using System;
using System.IO;
using System.Text;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>侧栏日志：只记 URL / 状态 / 工具名 / 错误；不记密钥与请求体。</summary>
    internal static class Log
    {
        private static readonly object Sync = new object();

        public static string LogPath
        {
            get { return Path.Combine(ConfigReader.ConfigDir, "sidebar-logs", "sidebar.log"); }
        }

        public static void Info(string message)
        {
            try
            {
                lock (Sync)
                {
                    var dir = Path.GetDirectoryName(LogPath);
                    if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                    File.AppendAllText(LogPath,
                        DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + message + Environment.NewLine,
                        new UTF8Encoding(false));
                }
            }
            catch
            {
                // 日志写失败不影响业务。
            }
        }
    }
}
