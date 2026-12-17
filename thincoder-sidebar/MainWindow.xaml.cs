// 设计 = docs/sidebar/design/PROJECT.md §2 ∥ §3
using System;
using System.Collections.Generic;
using System.Globalization;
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
        private const double DefaultWidthDip = 400.0;
        private const double CollapsedDip = 28.0;
        private const int AppBarCallbackOffset = 0x51;

        private AppBarHost _appBar;
        private Bridge _bridge;
        private AgentLoop _agent;
        private System.Windows.Forms.NotifyIcon _tray;
        private IntPtr _hwnd;

        private double _widthDip = DefaultWidthDip;
        private bool _collapsed;
        private bool _resizeDirty;
        private bool _dragging;
        private double _virtualWidthDip;

        public MainWindow()
        {
            InitializeComponent();
            SourceInitialized += OnSourceInitialized;
            Loaded += OnLoaded;
            Closing += OnClosing;
        }

        private void OnSourceInitialized(object sender, EventArgs e)
        {
            var state = StateStore.Load();
            _widthDip = Math.Max(280, Math.Min(720, state.Width));
            _collapsed = state.Collapsed;

            _hwnd = new WindowInteropHelper(this).Handle;
            var hwnd = _hwnd;
            var source = HwndSource.FromHwnd(hwnd);
            if (source != null) source.AddHook(WndProc);
            _appBar = new AppBarHost(hwnd, NativeMethods.WM_USER + AppBarCallbackOffset);
            Width = CurrentWidthDip();
            _appBar.Register(DipToPixels(CurrentWidthDip()));
            Height = SystemParameters.WorkArea.Height;
        }

        private double CurrentWidthDip()
        {
            return _collapsed ? CollapsedDip : _widthDip;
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
                    // 拖拽预览每帧的 SetWindowPos 也会发 WM_WINDOWPOSCHANGED；预览期不转发，否则每帧一次 ABM_WINDOWPOSCHANGED。
                    if (!_appBar.IsPreviewing) _appBar.NotifyWindowPosChanged();
                }
            }
            return IntPtr.Zero;
        }

        private async void OnLoaded(object sender, RoutedEventArgs e)
        {
            SetupTray();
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
                // 历史回放的缩略图走这个虚拟主机（不再把图片 base64 塞进桥消息）；主机名从 ImageStore.UrlHost 派生，避免两处字面量漂移。
                try
                {
                    Directory.CreateDirectory(ImageStore.Dir);
                    var imgHost = new Uri(ImageStore.UrlHost).Host;
                    Web.CoreWebView2.SetVirtualHostNameToFolderMapping(
                        imgHost, ImageStore.Dir, CoreWebView2HostResourceAccessKind.Allow);
                }
                catch (Exception ex) { Log.Info("sidebarimg host mapping failed: " + ex.Message); }
                // 桥要从 UI 线程写 WebView2（AgentLoop 的 delta ∥ confirm 都来自后台线程）。
                _bridge = new Bridge(json => Dispatcher.BeginInvoke(new Action(() =>
                {
                    try { Web.CoreWebView2.PostWebMessageAsJson(json); }
                    catch (Exception ex) { Log.Info("post web message failed: " + ex.Message); }
                })));
                _agent = new AgentLoop(_bridge);
                Web.CoreWebView2.WebMessageReceived += OnWebMessage;
                Web.CoreWebView2.Navigate("https://sidebar.local/index.html");
                _agent.Initialize();
                SendUi();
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

        // ── 窗口宽度 / 收起 / 托盘 ────────────────────────────────────

        private void ApplyWidth()
        {
            var dip = CurrentWidthDip();
            Width = dip;
            if (_appBar != null && _appBar.IsRegistered) _appBar.SetWidth(DipToPixels(dip));
        }

        /// <summary>拖拽中的轻量预览：只改 Win32 窗口宽度（不跑 SHAppBarMessage）。</summary>
        private void PreviewDragWidth()
        {
            var dip = CurrentWidthDip();
            Width = dip;
            if (_appBar != null && _appBar.IsRegistered) _appBar.PreviewWidth(DipToPixels(dip));
        }

        private void SaveWindowState()
        {
            var st = StateStore.Load();
            st.Width = (int)Math.Round(_widthDip);
            st.Collapsed = _collapsed;
            StateStore.Save(st);
        }

        private void SetCollapsed(bool collapsed)
        {
            _collapsed = collapsed;
            ApplyWidth();
            SaveWindowState();
            SendUi();
        }

        private void SendUi()
        {
            if (_bridge == null) return;
            _bridge.Send("ui", new Dictionary<string, object>
            {
                { "collapsed", _collapsed },
                { "width", _widthDip }
            });
        }

        private void SetupTray()
        {
            try
            {
                _tray = new System.Windows.Forms.NotifyIcon();
                _tray.Icon = System.Drawing.SystemIcons.Application;
                _tray.Text = "ThinCoder Sidebar";
                _tray.Visible = true;
                var menu = new System.Windows.Forms.ContextMenuStrip();
                var toggle = new System.Windows.Forms.ToolStripMenuItem("显示/隐藏");
                toggle.Click += (s, e) => ToggleVisible();
                var exit = new System.Windows.Forms.ToolStripMenuItem("退出");
                exit.Click += (s, e) => Close();
                menu.Items.Add(toggle);
                menu.Items.Add(exit);
                _tray.ContextMenuStrip = menu;
                _tray.DoubleClick += (s, e) => ToggleVisible();
            }
            catch
            {
                // 托盘失败不影响主窗口。
            }
        }

        private void ToggleVisible()
        {
            if (Visibility == Visibility.Visible)
            {
                Hide();
                // 隐藏时抬 AppBar（ABM_REMOVE）：不然屏幕上仍留着一条不可见的保留带。
                if (_appBar != null) _appBar.Dispose();
            }
            else
            {
                Show();
                if (_appBar != null) _appBar.Register(DipToPixels(CurrentWidthDip()));
                ApplyWidth();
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

            // 窗口级消息不依赖 _agent。
            if (type == "ui_resize_start")
            {
                // 新的拖拽开始：不依赖上一轮 end 是否收到，虚拟宽度从当前宽重新起算，预览态也清掉。
                _dragging = false;
                _resizeDirty = false;
                if (_appBar != null) _appBar.EndPreview();
                return;
            }
            if (type == "ui_resize" && payload != null)
            {
                double dx = 0;
                if (payload.ContainsKey("dx") && payload["dx"] != null)
                    double.TryParse(payload["dx"].ToString(), NumberStyles.Float, CultureInfo.InvariantCulture, out dx);
                if (dx != 0 && !_collapsed)
                {
                    // 用「未夹紧的虚拟宽度」累计：夹紧后的超限位移不丢，回程先把超出段走完，指针与边框不错位。
                    if (!_dragging) { _dragging = true; _virtualWidthDip = _widthDip; }
                    _virtualWidthDip -= dx;
                    var next = WidthMath.Clamp(_virtualWidthDip);
                    if (next != _widthDip)
                    {
                        _widthDip = next;
                        _resizeDirty = true;
                        PreviewDragWidth();
                    }
                }
                return;
            }
            if (type == "ui_resize_end")
            {
                _dragging = false;
                // 没真改过宽（点了一下热区 / 已夹在 280 ∥ 720）就不提交，免得白跑一趟 QUERYPOS ∥ SETPOS 与写盘。
                if (!_resizeDirty) return;
                _resizeDirty = false;
                // 松手才提交：QUERYPOS ∥ SETPOS 一次，把新宽度写进 shell 的工作区。
                if (_appBar != null && _appBar.IsRegistered) _appBar.Position();
                SaveWindowState();
                SendUi();
                return;
            }
            if (type == "ui_collapse")
            {
                var collapsed = payload != null && payload.ContainsKey("collapsed") && payload["collapsed"] is bool && (bool)payload["collapsed"];
                SetCollapsed(collapsed);
                return;
            }
            if (type == "ui_request")
            {
                // 页面脚本就绪后主动来问：除了窗口状态，把 config/sessions/history 全量重发一遍
                // （启动时 Initialize 发的那批可能早于页面加载，被 WebView2 丢掉）。
                SendUi();
                if (_agent != null) _agent.ResendState();
                return;
            }
            if (type == "quit")
            {
                Close();
                return;
            }
            if (type == "image_open" && payload != null)
            {
                var id = payload.ContainsKey("id") && payload["id"] != null ? payload["id"].ToString() : null;
                var caption = payload.ContainsKey("caption") && payload["caption"] != null ? payload["caption"].ToString() : null;
                ImageViewerWindow.Open(this, id, caption, message =>
                {
                    if (_bridge != null)
                        _bridge.Send("notice", new Dictionary<string, object> { { "message", message } });
                });
                return;
            }

            if (_agent == null) return;

            if (type == "send" && payload != null && payload.ContainsKey("text"))
            {
                var text = payload["text"] == null ? "" : payload["text"].ToString();
                List<Dictionary<string, object>> attach = null;
                if (payload.ContainsKey("attach"))
                {
                    var arr = payload["attach"] as object[];
                    if (arr != null)
                    {
                        attach = new List<Dictionary<string, object>>();
                        foreach (var a in arr)
                        {
                            var d = a as Dictionary<string, object>;
                            if (d != null) attach.Add(d);
                        }
                    }
                }
                _agent.Submit(text, attach);
            }
            else if (type == "stop")
            {
                _agent.Stop();
            }
            else if (type == "retry")
            {
                _agent.Retry();
            }
            else if (type == "continue_loop")
            {
                _agent.Continue();
            }
            else if (type == "turn_limit_declined")
            {
                _agent.DiscardTurnLimit();
            }
            else if (type == "confirm" && payload != null)
            {
                var id = payload.ContainsKey("id") && payload["id"] != null ? payload["id"].ToString() : null;
                var allow = payload.ContainsKey("allow") && payload["allow"] is bool && (bool)payload["allow"];
                var allowDesktop = payload.ContainsKey("allowDesktop") && payload["allowDesktop"] is bool && (bool)payload["allowDesktop"];
                var allowWrite = payload.ContainsKey("allowWrite") && payload["allowWrite"] is bool && (bool)payload["allowWrite"];
                var allowCommand = payload.ContainsKey("allowCommand") && payload["allowCommand"] is bool && (bool)payload["allowCommand"];
                _agent.ResolveConfirm(id, allow, allowDesktop, allowWrite, allowCommand);
            }
            else if (type == "setting" && payload != null)
            {
                var vision = payload.ContainsKey("vision") && payload["vision"] is bool && (bool)payload["vision"];
                _agent.SetVision(vision);
            }
            else if (type == "settings_set" && payload != null)
            {
                _agent.SetSettings(payload);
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
            else if (type == "session_rename" && payload != null)
            {
                var id = payload.ContainsKey("id") && payload["id"] != null ? payload["id"].ToString() : null;
                var title = payload.ContainsKey("title") && payload["title"] != null ? payload["title"].ToString() : null;
                _agent.RenameSession(id, title);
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
            if (_tray != null)
            {
                try { _tray.Visible = false; _tray.Dispose(); }
                catch { }
            }
        }
    }
}
