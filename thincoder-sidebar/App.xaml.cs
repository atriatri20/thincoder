// 设计 = docs/sidebar/design/PROJECT.md §1
using System;
using System.Windows;

namespace ThinCoder.Sidebar
{
    /// <summary>
    /// 入口：正常启动 → MainWindow（不激活显示，AppBar 由窗口自己注册）。
    /// `--selftest` → 只跑纯逻辑自检（无 UI），退出码 0 / 1。
    /// </summary>
    public partial class App : Application
    {
        protected override void OnStartup(StartupEventArgs e)
        {
            base.OnStartup(e);

            if (e.Args.Length > 0 && string.Equals(e.Args[0], "--selftest", StringComparison.OrdinalIgnoreCase))
            {
                Shutdown(SelfTest.Run() ? 0 : 1);
                return;
            }

            var window = new MainWindow();
            MainWindow = window;
            window.Show();
        }
    }
}
