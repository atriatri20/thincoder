// 设计 = docs/sidebar/design/PROJECT.md §2 ∥ §3
using System;
using System.Collections.Generic;
using System.IO;
using System.Windows;
using System.Windows.Interop;
using Microsoft.Web.WebView2.Core;
using ThinCoder.Sidebar.Agent;
using ThinCoder.Sidebar.Interop;

namespace ThinCoder.Sidebar
{
    public partial class MainWindow : Window
    {
        private const double SidebarWidthDip = 400.0;
        private const int AppBarCallbackOffset = 0x51;

        private AppBarHost _appBar;
        private Bridge _bridge;
        private AgentLoop _agent;

        public MainWindow()
        {
            InitializeComponent();
            SourceInitialized += OnSourceInitialized;
            Loaded += OnLoaded;
            Closing += OnClosing;
        }

        private void OnSourceInitialized(object sender, EventArgs e)
        {
            var hwnd = new WindowInteropHelper(this).Handle;
            var source = HwndSource.FromHwnd(hwnd);
            if (source != null) source.AddHook(WndProc);
            _appBar = new AppBarHost(hwnd, NativeMethods.WM_USER + AppBarCallbackOffset);
            _appBar.Register(DipToPixels(SidebarWidthDip));
        }

        private int DipToPixels(double dip)
        {
            var source = PresentationSource.FromVisual(this);
            double scale = 1.0;
            if (source != null && source.CompositionTarget != null)
                scale = source.CompositionTarget.TransformToDevice.M11;
            return Math.Max(1, (int)Math.Round(dip * scale));
        }

        private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
        {
            const int WM_ACTIVATE = 0x0006;
            const int WM_WINDOWPOSCHANGED = 0x0047;
            if (_appBar != null)
            {
                if (msg == _appBar.CallbackMessage)
                {
                    _appBar.HandleCallback(wParam, lParam);
                    handled = true;
                }
                else if (msg == WM_ACTIVATE)
                {
                    _appBar.NotifyActivate();
                }
                else if (msg == WM_WINDOWPOSCHANGED)
                {
                    _appBar.NotifyWindowPosChanged();
                }
            }
            return IntPtr.Zero;
        }

        private async void OnLoaded(object sender, RoutedEventArgs e)
        {
            try
            {
                var userData = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "ThinCoder", "Sidebar", "WebView2");
                var env = await CoreWebView2Environment.CreateAsync(null, userData);
                await Web.EnsureCoreWebView2Async(env);

                var wwwroot = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "wwwroot");
                Web.CoreWebView2.SetVirtualHostNameToFolderMapping(
                    "sidebar.local", wwwroot, CoreWebView2HostResourceAccessKind.Allow);
                // 桥要从 UI 线程写 WebView2（AgentLoop 的 delta ∥ confirm 都来自后台线程）。
                _bridge = new Bridge(json => Dispatcher.BeginInvoke(new Action(() =>
                {
                    try { Web.CoreWebView2.PostWebMessageAsJson(json); }
                    catch { }
                })));
                _agent = new AgentLoop(_bridge);
                Web.CoreWebView2.WebMessageReceived += OnWebMessage;
                Web.CoreWebView2.Navigate("https://sidebar.local/index.html");
                _agent.Initialize();
            }
            catch (Exception ex)
            {
                // 缺运行时这一支：这个 API 自己会抛 WebView2RuntimeNotFoundException，不要让它把 catch 再打穿。
                string runtime = null;
                try { runtime = CoreWebView2Environment.GetAvailableBrowserVersionString(); }
                catch { }
                if (string.IsNullOrEmpty(runtime))
                {
                    MessageBox.Show(
                        "没有找到 WebView2 运行时。请先安装 Evergreen Runtime（https://developer.microsoft.com/microsoft-edge/webview2/）再重试。",
                        "ThinCoder Sidebar");
                }
                else
                {
                    MessageBox.Show("WebView2 初始化失败：" + ex.Message, "ThinCoder Sidebar");
                }
            }
        }

        private void OnWebMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            Dictionary<string, object> msg;
            try { msg = Json.ParseObject(e.WebMessageAsJson); }
            catch { return; }
            if (msg == null) return;

            var type = msg.ContainsKey("type") && msg["type"] != null ? msg["type"].ToString() : "";
            var payload = msg.ContainsKey("payload") ? msg["payload"] as Dictionary<string, object> : null;

            if (_agent == null) return;

            if (type == "send" && payload != null && payload.ContainsKey("text"))
            {
                _agent.Submit(payload["text"] == null ? "" : payload["text"].ToString());
            }
            else if (type == "stop")
            {
                _agent.Stop();
            }
            else if (type == "confirm" && payload != null)
            {
                var id = payload.ContainsKey("id") && payload["id"] != null ? payload["id"].ToString() : null;
                var allow = payload.ContainsKey("allow") && payload["allow"] is bool && (bool)payload["allow"];
                var allowDesktop = payload.ContainsKey("allowDesktop") && payload["allowDesktop"] is bool && (bool)payload["allowDesktop"];
                _agent.ResolveConfirm(id, allow, allowDesktop);
            }
            else if (type == "setting" && payload != null)
            {
                var vision = payload.ContainsKey("vision") && payload["vision"] is bool && (bool)payload["vision"];
                _agent.SetVision(vision);
            }
            else if (type == "pick_folder")
            {
                using (var dialog = new System.Windows.Forms.FolderBrowserDialog())
                {
                    dialog.Description = "选择工作目录";
                    if (dialog.ShowDialog() == System.Windows.Forms.DialogResult.OK)
                        _agent.SetWorkDir(dialog.SelectedPath);
                }
            }
            else if (type == "session_new")
            {
                _agent.NewSession();
            }
            else if (type == "session_switch" && payload != null)
            {
                _agent.SwitchSession(payload.ContainsKey("id") && payload["id"] != null ? payload["id"].ToString() : null);
            }
            else if (type == "session_delete" && payload != null)
            {
                _agent.DeleteSession(payload.ContainsKey("id") && payload["id"] != null ? payload["id"].ToString() : null);
            }
            else if (type == "model_set" && payload != null)
            {
                _agent.SetModel(payload.ContainsKey("model") && payload["model"] != null ? payload["model"].ToString() : null);
            }
            else if (type == "models_request" && payload != null)
            {
                _agent.RequestModels(payload.ContainsKey("provider") && payload["provider"] != null ? payload["provider"].ToString() : null);
            }
        }

        private void OnClosing(object sender, System.ComponentModel.CancelEventArgs e)
        {
            if (_appBar != null) _appBar.Dispose();
            if (_agent != null) _agent.Stop();
        }
    }
}
