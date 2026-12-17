// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>
    /// 侧栏的 agent：会话（落盘）+ 模型选择（渠道 → 模型）+ 单会话回答循环。
    /// </summary>
    internal sealed class AgentLoop
    {
        private const int MaxTurns = 12;
        private const string DefaultTitle = "新会话";

        private readonly Bridge _bridge;
        private readonly ToolContext _ctx = new ToolContext();
        private readonly Dictionary<string, TaskCompletionSource<bool>> _pending = new Dictionary<string, TaskCompletionSource<bool>>();
        private readonly object _pendingLock = new object();

        private SessionRecord _session;
        private CancellationTokenSource _cts;
        private volatile bool _busy;
        private volatile bool _desktopSessionAllowed;
        private bool _workDirChosen;

        public AgentLoop(Bridge bridge)
        {
            _bridge = bridge;
        }

        public void Initialize()
        {
            var state = StateStore.Load();
            _ctx.WorkDir = state.WorkDir;
            _ctx.VisionEnabled = state.VisionModel;
            _workDirChosen = state.WorkDirChosen;

            if (_session == null) LoadLatestSession();
            SendConfig();
            SendSessions();
            SendHistory();
        }

        // ── 会话 ────────────────────────────────────────────────────

        private void LoadLatestSession()
        {
            var list = SessionStore.List();
            _session = list.Count > 0 ? SessionStore.Load(list[0].Id) : null;
            if (_session == null)
            {
                _session = SessionStore.Create();
                SaveSession();
            }
        }

        public void NewSession()
        {
            if (_busy) { SendBusy(); return; }
            _session = SessionStore.Create();
            SaveSession();
            _desktopSessionAllowed = false; // 会话态开关不跨会话
            SendSessions();
            SendHistory();
        }

        public void SwitchSession(string id)
        {
            if (_busy) { SendBusy(); return; }
            var rec = SessionStore.Load(id);
            if (rec == null)
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", "会话不存在：" + id } });
                return;
            }
            _session = rec;
            _desktopSessionAllowed = false;
            if (!string.IsNullOrEmpty(rec.Model))
            {
                var state = StateStore.Load();
                if (state.CurrentModel != rec.Model)
                {
                    state.CurrentModel = rec.Model;
                    if (!StateStore.Save(state))
                    {
                        _bridge.Send("notice", new Dictionary<string, object> { { "message", "模型选择未能落盘（重启会丢）" } });
                    }
                }
                SendConfig();
            }
            SendSessions();
            SendHistory();
        }

        public void DeleteSession(string id)
        {
            if (_busy) { SendBusy(); return; }
            SessionStore.Delete(id);
            if (_session != null && _session.Id == id)
            {
                _session = null;
                LoadLatestSession();
                _desktopSessionAllowed = false;
            }
            SendSessions();
            SendHistory();
        }

        private void SaveSession()
        {
            if (SessionStore.Save(_session)) return;
            _bridge.Send("notice", new Dictionary<string, object>
            {
                { "message", "会话未能落盘（重启会丢）：" + SessionStore.Dir }
            });
        }

        private void SendBusy()
        {
            _bridge.Send("error", new Dictionary<string, object> { { "message", "正在回答中——先点停止或等它完，再切会话" } });
        }

        private void SendSessions()
        {
            var items = new List<object>();
            foreach (var s in SessionStore.List())
            {
                items.Add(new Dictionary<string, object>
                {
                    { "id", s.Id },
                    { "title", string.IsNullOrEmpty(s.Title) ? DefaultTitle : s.Title },
                    { "updatedAt", s.UpdatedAt }
                });
            }
            _bridge.Send("sessions", new Dictionary<string, object>
            {
                { "items", items },
                { "currentId", _session != null ? _session.Id : "" }
            });
        }

        private void SendHistory()
        {
            var items = new List<object>();
            if (_session != null)
            {
                foreach (var m in _session.Messages)
                {
                    var role = m.ContainsKey("role") && m["role"] != null ? m["role"].ToString() : "";
                    if (role == "system") continue;
                    var text = m.ContainsKey("content") ? ContentText(m["content"]) : "";
                    if (role == "assistant" && m.ContainsKey("tool_calls") && string.IsNullOrEmpty(text)) text = "（调用工具）";
                    var displayRole = role == "assistant" ? "assistant" : (role == "user" ? "user" : "tool");
                    items.Add(new Dictionary<string, object> { { "role", displayRole }, { "text", text } });
                }
            }
            _bridge.Send("history", new Dictionary<string, object> { { "items", items } });
        }

        private static string ContentText(object content)
        {
            if (content == null) return "";
            var text = content as string;
            if (text != null) return text;
            var parts = content as System.Collections.IList;
            if (parts == null) return content.ToString();
            var sb = new StringBuilder();
            foreach (var part in parts)
            {
                var d = part as Dictionary<string, object>;
                if (d == null) continue;
                if (d.ContainsKey("text") && d["text"] != null) sb.Append(d["text"]);
                else if (d.ContainsKey("type") && d["type"] != null && d["type"].ToString() == "image_url") sb.Append("[图片]");
            }
            return sb.ToString();
        }

        // ── 模型选择 / 设置 ──────────────────────────────────────────

        public void SetModel(string modelRef)
        {
            if (string.IsNullOrEmpty(modelRef)) return;
            var state = StateStore.Load();
            state.CurrentModel = modelRef;
            if (!StateStore.Save(state))
            {
                _bridge.Send("notice", new Dictionary<string, object> { { "message", "模型选择未能落盘（重启会丢）" } });
            }
            SendConfig();
        }

        public void RequestModels(string provider)
        {
            if (string.IsNullOrEmpty(provider)) return;
            Task.Run(async () =>
            {
                Dictionary<string, object> payload;
                try
                {
                    var settings = ConfigReader.LoadProvider(provider);
                    if (!string.IsNullOrEmpty(settings.Error))
                    {
                        payload = new Dictionary<string, object> { { "provider", provider }, { "error", settings.Error } };
                    }
                    else
                    {
                        using (var cts = new CancellationTokenSource(TimeSpan.FromSeconds(10)))
                        {
                            var res = await new OpenAiClient().ListModelsAsync(settings, cts.Token).ConfigureAwait(false);
                            payload = new Dictionary<string, object>
                            {
                                { "provider", provider },
                                { "models", res.Models },
                                { "error", res.Error ?? "" }
                            };
                        }
                    }
                }
                catch (Exception ex)
                {
                    payload = new Dictionary<string, object> { { "provider", provider }, { "error", ex.Message } };
                }
                try { _bridge.Send("models", payload); }
                catch { }
            });
        }

        public void SetVision(bool enabled)
        {
            _ctx.VisionEnabled = enabled;
            var state = StateStore.Load();
            state.VisionModel = enabled;
            if (!StateStore.Save(state))
            {
                _bridge.Send("notice", new Dictionary<string, object> { { "message", "视觉设置未能落盘（重启会丢）" } });
            }
            SendConfig();
        }

        public void SetWorkDir(string workDir)
        {
            if (string.IsNullOrEmpty(workDir)) return;
            _ctx.WorkDir = workDir;
            _workDirChosen = true;
            var state = StateStore.Load();
            state.WorkDir = workDir;
            state.WorkDirChosen = true;
            if (!StateStore.Save(state))
            {
                _bridge.Send("notice", new Dictionary<string, object> { { "message", "工作目录未能落盘（重启会丢）" } });
            }
            SendConfig();
        }

        private void SendConfig()
        {
            var state = StateStore.Load();
            var warning = "";
            var settings = ConfigReader.Load(ConfigReader.ConfigPath, string.IsNullOrEmpty(state.CurrentModel) ? null : state.CurrentModel);
            if (!string.IsNullOrEmpty(settings.Error) && !string.IsNullOrEmpty(state.CurrentModel))
            {
                // 记下的选模型已不可用（provider 被删等）⇒ 回落 defaultModel，不把界面卡在「配置不可用」。
                warning = "选的模型 " + state.CurrentModel + " 不可用（" + settings.Error + "），已回到 defaultModel";
                state.CurrentModel = "";
                if (!StateStore.Save(state))
                {
                    _bridge.Send("notice", new Dictionary<string, object> { { "message", "模型选择未能落盘（重启会丢）" } });
                }
                settings = ConfigReader.Load();
            }
            if (!string.IsNullOrEmpty(settings.Error))
            {
                _bridge.Send("config", new Dictionary<string, object>
                {
                    { "error", settings.Error },
                    { "providers", ConfigReader.ListProviders() }
                });
                return;
            }

            var combined = warning;
            if (!string.IsNullOrEmpty(settings.Warning))
            {
                combined = combined.Length > 0 ? combined + "；" + settings.Warning : settings.Warning;
            }

            _bridge.Send("config", new Dictionary<string, object>
            {
                { "provider", settings.Provider.Name },
                { "model", settings.Model },
                { "modelRef", settings.Provider.Name + ":" + settings.Model },
                { "providers", ConfigReader.ListProviders() },
                { "workdir", _ctx.WorkDir },
                { "vision", _ctx.VisionEnabled },
                { "needWorkDir", !_workDirChosen },
                { "warning", combined }
            });
        }

        // ── 对话循环 ────────────────────────────────────────────────

        public void Submit(string text)
        {
            if (_busy)
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", "上一条还在跑，先等它完或点停止" } });
                return;
            }

            var state = StateStore.Load();
            _ctx.WorkDir = state.WorkDir;
            _ctx.VisionEnabled = state.VisionModel;
            _workDirChosen = state.WorkDirChosen;

            var settings = ConfigReader.Load(ConfigReader.ConfigPath, string.IsNullOrEmpty(state.CurrentModel) ? null : state.CurrentModel);
            if (!string.IsNullOrEmpty(settings.Error))
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", settings.Error } });
                return;
            }

            if (_session == null) LoadLatestSession();

            _cts = new CancellationTokenSource();
            _busy = true;
            var ct = _cts.Token;
            Task.Run(() => RunAsync(settings, text, ct));
        }

        public void Stop()
        {
            if (_cts != null) _cts.Cancel();
        }

        public void ResolveConfirm(string id, bool allow, bool allowDesktopSession)
        {
            TaskCompletionSource<bool> tcs = null;
            if (id != null)
            {
                lock (_pendingLock)
                {
                    if (_pending.TryGetValue(id, out tcs)) _pending.Remove(id);
                }
            }
            if (tcs == null) return;
            if (allow && allowDesktopSession) _desktopSessionAllowed = true;
            tcs.TrySetResult(allow);
        }

        private async Task RunAsync(SidebarSettings settings, string userText, CancellationToken ct)
        {
            try
            {
                EnsureSystemMessage();
                _session.Messages.Add(new Dictionary<string, object> { { "role", "user" }, { "content", userText } });
                if (string.IsNullOrEmpty(_session.Title) || _session.Title == DefaultTitle)
                {
                    _session.Title = userText.Length > 24 ? userText.Substring(0, 24) : userText;
                }
                _session.Model = settings.Provider.Name + ":" + settings.Model;
                SaveSession();
                SendSessions();

                var client = new OpenAiClient();
                for (int turn = 0; turn < MaxTurns; turn++)
                {
                    ct.ThrowIfCancellationRequested();
                    var result = await client.StreamAsync(
                        settings, _session.Messages, ToolCatalog.Definitions(),
                        delta => _bridge.Send("delta", new Dictionary<string, object> { { "text", delta } }),
                        ct).ConfigureAwait(false);

                    if (result.Cancelled)
                    {
                        if (!string.IsNullOrEmpty(result.Content))
                        {
                            _session.Messages.Add(new Dictionary<string, object> { { "role", "assistant" }, { "content", result.Content } });
                        }
                        SaveSession();
                        _bridge.Send("done", new Dictionary<string, object> { { "stopped", true } });
                        return;
                    }

                    if (!string.IsNullOrEmpty(result.Error))
                    {
                        SaveSession();
                        _bridge.Send("error", new Dictionary<string, object> { { "message", result.Error } });
                        return;
                    }

                    if (result.ToolCalls.Count == 0)
                    {
                        _session.Messages.Add(new Dictionary<string, object> { { "role", "assistant" }, { "content", result.Content } });
                        SaveSession();
                        _bridge.Send("done", new Dictionary<string, object>());
                        return;
                    }

                    _session.Messages.Add(AssistantWithToolCalls(result));
                    foreach (var tc in result.ToolCalls)
                    {
                        await HandleToolCallAsync(tc, ct).ConfigureAwait(false);
                    }
                    SaveSession();
                    SendSessions();
                }

                _bridge.Send("error", new Dictionary<string, object> { { "message", "超过最大回合数：" + MaxTurns } });
            }
            catch (OperationCanceledException)
            {
                SaveSession();
                _bridge.Send("done", new Dictionary<string, object> { { "stopped", true } });
            }
            catch (Exception ex)
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", ex.Message } });
            }
            finally
            {
                _busy = false;
            }
        }

        private static Dictionary<string, object> AssistantWithToolCalls(ChatResult result)
        {
            var calls = new List<object>();
            foreach (var tc in result.ToolCalls)
            {
                calls.Add(new Dictionary<string, object>
                {
                    { "id", tc.Id },
                    { "type", "function" },
                    {
                        "function", new Dictionary<string, object>
                        {
                            { "name", tc.Name },
                            { "arguments", tc.Arguments }
                        }
                    }
                });
            }
            return new Dictionary<string, object>
            {
                { "role", "assistant" },
                { "content", result.Content.Length > 0 ? result.Content : null },
                { "tool_calls", calls }
            };
        }

        private async Task HandleToolCallAsync(ToolCall tc, CancellationToken ct)
        {
            ct.ThrowIfCancellationRequested();

            Dictionary<string, object> args;
            try { args = Json.ParseObject(tc.Arguments ?? "{}") ?? new Dictionary<string, object>(); }
            catch { args = new Dictionary<string, object>(); }

            var visionBlocked = !_ctx.VisionEnabled && ToolRunner.IsVisionGated(tc.Name);
            var needsConfirm = !visionBlocked && ToolRunner.NeedsConfirm(tc.Name)
                && !(tc.Name == "desktop_control" && _desktopSessionAllowed);
            if (needsConfirm)
            {
                var id = Guid.NewGuid().ToString("N");
                var tcs = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                lock (_pendingLock) _pending[id] = tcs;
                _bridge.Send("confirm", new Dictionary<string, object>
                {
                    { "id", id },
                    { "tool", tc.Name },
                    { "summary", ToolRunner.Summarize(tc.Name, args) },
                    { "desktopOption", tc.Name == "desktop_control" }
                });

                bool allow;
                using (ct.Register(() => { lock (_pendingLock) _pending.Remove(id); tcs.TrySetResult(false); }))
                {
                    allow = await tcs.Task.ConfigureAwait(false);
                }

                if (!allow)
                {
                    // 取消导致的 false 不算「用户拒绝」——抛出，让外层按「已停止」收尾。
                    ct.ThrowIfCancellationRequested();
                    _session.Messages.Add(new Dictionary<string, object>
                    {
                        { "role", "tool" },
                        { "tool_call_id", tc.Id },
                        { "content", "用户拒绝了该工具调用。" }
                    });
                    _bridge.Send("tool_result", new Dictionary<string, object> { { "name", tc.Name }, { "text", "已拒绝" } });
                    return;
                }
            }

            ct.ThrowIfCancellationRequested();

            ToolOutput output;
            try
            {
                output = await ToolRunner.ExecuteAsync(tc.Name, args, _ctx, ct).ConfigureAwait(false);
            }
            catch (OperationCanceledException) { throw; }
            catch (Exception ex)
            {
                output = new ToolOutput { Text = "工具执行出错：" + ex.Message };
            }

            _session.Messages.Add(ToolMessage(tc, output));
            _bridge.Send("tool_result", new Dictionary<string, object>
            {
                { "name", tc.Name },
                { "text", output.Text },
                { "image", output.ImageDataUrl }
            });
        }

        private static Dictionary<string, object> ToolMessage(ToolCall tc, ToolOutput output)
        {
            if (output.ImageDataUrl == null)
            {
                return new Dictionary<string, object>
                {
                    { "role", "tool" },
                    { "tool_call_id", tc.Id },
                    { "content", output.Text }
                };
            }

            var parts = new List<object>
            {
                new Dictionary<string, object> { { "type", "text" }, { "text", output.Text } },
                new Dictionary<string, object>
                {
                    { "type", "image_url" },
                    { "image_url", new Dictionary<string, object> { { "url", output.ImageDataUrl } } }
                }
            };
            return new Dictionary<string, object>
            {
                { "role", "tool" },
                { "tool_call_id", tc.Id },
                { "content", parts }
            };
        }

        private void EnsureSystemMessage()
        {
            var fresh = SystemMessage();
            if (_session.Messages.Count > 0
                && _session.Messages[0].ContainsKey("role")
                && _session.Messages[0]["role"] != null
                && _session.Messages[0]["role"].ToString() == "system")
            {
                // 提示词会改版：老会话里存的是旧版系统提示，每次跑前刷成当前版本。
                _session.Messages[0] = fresh;
            }
            else
            {
                _session.Messages.Insert(0, fresh);
            }
        }

        private static Dictionary<string, object> SystemMessage()
        {
            return new Dictionary<string, object>
            {
                { "role", "system" },
                {
                    "content",
                    "你是 ThinCoder Sidebar 的助手：在 Windows 右侧常驻栏里帮用户完成本机上的活。" +
                    "可用工具读写文件、执行 PowerShell 命令、读图、截屏、操作桌面。" +
                    "写文件、执行命令、操作桌面之前需要用户确认；图像类工具需要用户已启用视觉。" +
                    "工具返回错误或没有返回图像时，照实告诉用户并停下，绝不猜测或编造工具没给你的内容" +
                    "（例如没拿到画面就不要描述屏幕上有什么）。" +
                    "回答用用户的语言。"
                }
            };
        }
    }
}
