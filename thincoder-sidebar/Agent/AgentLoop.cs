// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Globalization;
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
        private const string DefaultTitle = "新会话";

        private readonly Bridge _bridge;
        private readonly ToolContext _ctx = new ToolContext();
        private readonly Dictionary<string, TaskCompletionSource<bool>> _pending = new Dictionary<string, TaskCompletionSource<bool>>();
        private readonly object _pendingLock = new object();
        private readonly HashSet<string> _deletedSessions = new HashSet<string>();

        private SessionRecord _session;
        private CancellationTokenSource _cts;
        private volatile bool _busy;
        private volatile bool _desktopSessionAllowed;
        private volatile bool _writeSessionAllowed;
        private volatile bool _commandSessionAllowed;
        private bool _workDirChosen;
        private int _maxTurns = 12;
        private string _systemPrompt = "";

        public AgentLoop(Bridge bridge)
        {
            _bridge = bridge;
        }

        public void Initialize()
        {
            var state = StateStore.Load();
            _ctx.WorkDir = state.WorkDir;
            _workDirChosen = state.WorkDirChosen;
            _ctx.VisionEnabled = IsVisionModel(state, state.CurrentModel);

            if (_session == null) LoadLatestSession();
            SendConfig();
            SendSessions();
            SendHistory();
            Log.Info("sidebar start");
        }

        private static bool IsVisionModel(SidebarState state, string modelRef)
        {
            if (state == null || state.VisionModels == null || string.IsNullOrEmpty(modelRef)) return false;
            foreach (var m in state.VisionModels)
            {
                if (string.Equals(m, modelRef, StringComparison.OrdinalIgnoreCase)) return true;
            }
            return false;
        }

        // ── 会话 ────────────────────────────────────────────────────

        private void LoadLatestSession()
        {
            var list = SessionStore.List();
            _session = list.Count > 0 ? SessionStore.Load(list[0].Id) : null;
            if (_session == null)
            {
                _session = SessionStore.Create();
                SaveSession(_session);
            }
        }

        private void ResetSessionAllows()
        {
            _desktopSessionAllowed = false;
            _writeSessionAllowed = false;
            _commandSessionAllowed = false;
        }

        public void NewSession()
        {
            if (_busy) Stop();
            _session = SessionStore.Create();
            SaveSession(_session);
            ResetSessionAllows();
            SendSessions();
            SendHistory();
        }

        public void SwitchSession(string id)
        {
            if (_busy) Stop();
            var rec = SessionStore.Load(id);
            if (rec == null)
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", "会话不存在：" + id } });
                return;
            }
            _session = rec;
            ResetSessionAllows();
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
            if (_busy) Stop();
            if (!string.IsNullOrEmpty(id)) _deletedSessions.Add(id);
            SessionStore.Delete(id);
            if (_session != null && _session.Id == id)
            {
                _session = null;
                LoadLatestSession();
                ResetSessionAllows();
            }
            SendSessions();
            SendHistory();
        }

        public void RenameSession(string id, string title)
        {
            if (string.IsNullOrEmpty(id) || string.IsNullOrEmpty(title)) return;
            var rec = SessionStore.Load(id);
            if (rec == null) return;
            rec.Title = title.Length > 60 ? title.Substring(0, 60) : title;
            if (SessionStore.Save(rec) && _session != null && _session.Id == id) _session.Title = rec.Title;
            SendSessions();
        }

        private void SaveSession(SessionRecord session)
        {
            if (session != null && _deletedSessions.Contains(session.Id)) return;
            if (SessionStore.Save(session)) return;
            _bridge.Send("notice", new Dictionary<string, object>
            {
                { "message", "会话未能落盘（重启会丢）：" + SessionStore.Dir }
            });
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
                    var item = new Dictionary<string, object> { { "role", displayRole }, { "text", text } };
                    var imgRef = FirstImageRef(m);
                    if (imgRef != null)
                    {
                        var data = ImageStore.LoadDataUrl(imgRef);
                        if (data != null) item["image"] = data;
                    }
                    items.Add(item);
                }
            }
            _bridge.Send("history", new Dictionary<string, object>
            {
                { "items", items },
                { "usage", UsageEstimate() }
            });
        }

        private static string FirstImageRef(Dictionary<string, object> m)
        {
            if (!m.ContainsKey("content")) return null;
            var parts = m["content"] as System.Collections.IList;
            if (parts == null) return null;
            foreach (var p in parts)
            {
                var d = p as Dictionary<string, object>;
                if (d == null || !d.ContainsKey("image_url")) continue;
                var iu = d["image_url"] as Dictionary<string, object>;
                if (iu == null || !iu.ContainsKey("url") || iu["url"] == null) continue;
                var url = iu["url"].ToString();
                if (url.StartsWith(ImageStore.Scheme, StringComparison.Ordinal)) return url.Substring(ImageStore.Scheme.Length);
            }
            return null;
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

        private long UsageEstimate()
        {
            if (_session == null) return 0;
            long chars = 0;
            foreach (var m in _session.Messages)
            {
                if (m.ContainsKey("content")) chars += ContentText(m["content"]).Length;
                if (m.ContainsKey("tool_calls") && m["tool_calls"] != null)
                {
                    try { chars += Json.Stringify(m["tool_calls"]).Length; }
                    catch { }
                }
            }
            return chars / 4;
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
            _ctx.VisionEnabled = IsVisionModel(state, modelRef);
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
            var state = StateStore.Load();
            var modelRef = string.IsNullOrEmpty(state.CurrentModel) ? "" : state.CurrentModel;
            if (string.IsNullOrEmpty(modelRef))
            {
                var s = ConfigReader.Load();
                if (string.IsNullOrEmpty(s.Error)) modelRef = s.Provider.Name + ":" + s.Model;
            }
            state.VisionModels.RemoveAll(m => string.Equals(m, modelRef, StringComparison.OrdinalIgnoreCase));
            if (enabled && !string.IsNullOrEmpty(modelRef)) state.VisionModels.Add(modelRef);
            if (!StateStore.Save(state))
            {
                _bridge.Send("notice", new Dictionary<string, object> { { "message", "视觉设置未能落盘（重启会丢）" } });
            }
            _ctx.VisionEnabled = enabled;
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

        /// <summary>设置面板：温度（空=跟 config）、系统提示（空=默认）、最大回合、字号。</summary>
        public void SetSettings(Dictionary<string, object> payload)
        {
            if (payload == null) return;
            var state = StateStore.Load();
            if (payload.ContainsKey("temperature")) state.Temperature = (payload["temperature"] ?? "").ToString();
            if (payload.ContainsKey("systemPrompt")) state.SystemPrompt = (payload["systemPrompt"] ?? "").ToString();
            if (payload.ContainsKey("maxTurns"))
            {
                int t;
                if (int.TryParse((payload["maxTurns"] ?? "").ToString(), out t)) state.MaxTurns = Math.Max(1, Math.Min(40, t));
            }
            if (payload.ContainsKey("fontSize")) state.FontSize = (payload["fontSize"] ?? "中").ToString();
            if (!StateStore.Save(state))
            {
                _bridge.Send("notice", new Dictionary<string, object> { { "message", "设置未能落盘（重启会丢）" } });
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

            var modelRef = settings.Provider.Name + ":" + settings.Model;
            _ctx.VisionEnabled = IsVisionModel(state, modelRef);

            _bridge.Send("config", new Dictionary<string, object>
            {
                { "provider", settings.Provider.Name },
                { "model", settings.Model },
                { "modelRef", modelRef },
                { "providers", ConfigReader.ListProviders() },
                { "workdir", _ctx.WorkDir },
                { "vision", _ctx.VisionEnabled },
                { "needWorkDir", !_workDirChosen },
                { "warning", combined },
                { "usage", UsageEstimate() },
                { "version", typeof(AgentLoop).Assembly.GetName().Version.ToString() },
                { "settings", new Dictionary<string, object>
                    {
                        { "temperature", state.Temperature ?? "" },
                        { "systemPrompt", state.SystemPrompt ?? "" },
                        { "maxTurns", state.MaxTurns },
                        { "fontSize", string.IsNullOrEmpty(state.FontSize) ? "中" : state.FontSize }
                    }
                }
            });
        }

        // ── 对话循环 ────────────────────────────────────────────────

        public void Submit(string text)
        {
            Submit(text, null);
        }

        public void Submit(string text, List<Dictionary<string, object>> attachments)
        {
            if (_busy)
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", "上一条还在跑，先等它完或点停止" } });
                return;
            }

            var state = StateStore.Load();
            _ctx.WorkDir = state.WorkDir;
            _workDirChosen = state.WorkDirChosen;

            var settings = ConfigReader.Load(ConfigReader.ConfigPath, string.IsNullOrEmpty(state.CurrentModel) ? null : state.CurrentModel);
            if (!string.IsNullOrEmpty(settings.Error))
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", settings.Error } });
                return;
            }

            var modelRef = settings.Provider.Name + ":" + settings.Model;
            _ctx.VisionEnabled = IsVisionModel(state, modelRef);

            // 图像附件走视觉门：没启用就不发。
            if (attachments != null)
            {
                foreach (var a in attachments)
                {
                    var kind = a.ContainsKey("kind") && a["kind"] != null ? a["kind"].ToString() : "text";
                    if (kind == "image" && !_ctx.VisionEnabled)
                    {
                        _bridge.Send("error", new Dictionary<string, object>
                        {
                            { "message", "未启用视觉：先在侧栏底部勾「本模型支持图像输入」再发图片附件" }
                        });
                        return;
                    }
                }
            }

            ApplySettings(state, settings);

            if (_session == null) LoadLatestSession();

            _cts = new CancellationTokenSource();
            _busy = true;
            var ct = _cts.Token;
            Task.Run(() => RunAsync(settings, text, attachments, ct));
        }

        private void ApplySettings(SidebarState state, SidebarSettings settings)
        {
            double t;
            if (!string.IsNullOrEmpty(state.Temperature)
                && double.TryParse(state.Temperature, NumberStyles.Float, CultureInfo.InvariantCulture, out t))
            {
                settings.Temperature = t;
            }
            _maxTurns = Math.Max(1, Math.Min(40, state.MaxTurns));
            _systemPrompt = state.SystemPrompt ?? "";
        }

        public void Stop()
        {
            if (_cts != null) _cts.Cancel();
        }

        /// <summary>重试：丢弃最后一条用户消息之后的 assistant/tool 项，从那条用户消息重跑。</summary>
        public void Retry()
        {
            if (_busy)
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", "上一条还在跑，先等它完或点停止" } });
                return;
            }
            if (_session == null) return;

            int last = -1;
            for (int i = _session.Messages.Count - 1; i >= 0; i--)
            {
                var r = _session.Messages[i].ContainsKey("role") && _session.Messages[i]["role"] != null
                    ? _session.Messages[i]["role"].ToString() : "";
                if (r == "user") { last = i; break; }
            }
            if (last < 0)
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", "没有可重试的用户消息" } });
                return;
            }

            _session.Messages.RemoveRange(last + 1, _session.Messages.Count - last - 1);
            SaveSession(_session);

            var state = StateStore.Load();
            _ctx.WorkDir = state.WorkDir;
            _workDirChosen = state.WorkDirChosen;
            var settings = ConfigReader.Load(ConfigReader.ConfigPath, string.IsNullOrEmpty(state.CurrentModel) ? null : state.CurrentModel);
            if (!string.IsNullOrEmpty(settings.Error))
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", settings.Error } });
                return;
            }
            _ctx.VisionEnabled = IsVisionModel(state, settings.Provider.Name + ":" + settings.Model);
            ApplySettings(state, settings);
            EnsureSystemMessage(_session);
            _session.Model = settings.Provider.Name + ":" + settings.Model;
            SaveSession(_session);
            SendHistory();

            _cts = new CancellationTokenSource();
            _busy = true;
            var ct = _cts.Token;
            var session = _session;
            Task.Run(() => LoopWithHandling(session, settings, ct));
        }

        public void ResolveConfirm(string id, bool allow, bool allowDesktopSession, bool allowWriteSession, bool allowCommandSession)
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
            if (allow && allowWriteSession) _writeSessionAllowed = true;
            if (allow && allowCommandSession) _commandSessionAllowed = true;
            tcs.TrySetResult(allow);
        }

        private async Task RunAsync(SidebarSettings settings, string userText, List<Dictionary<string, object>> attachments, CancellationToken ct)
        {
            var session = _session;
            try
            {
                EnsureSystemMessage(session);
                session.Messages.Add(BuildUserMessage(userText, attachments));
                if (string.IsNullOrEmpty(session.Title) || session.Title == DefaultTitle)
                {
                    session.Title = userText.Length > 24 ? userText.Substring(0, 24) : userText;
                }
                session.Model = settings.Provider.Name + ":" + settings.Model;
                SaveSession(session);
                SendSessions();
            }
            catch (Exception ex)
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", ex.Message } });
                _busy = false;
                return;
            }

            await LoopWithHandling(session, settings, ct).ConfigureAwait(false);
        }

        private async Task LoopWithHandling(SessionRecord session, SidebarSettings settings, CancellationToken ct)
        {
            try
            {
                await RunLoopAsync(session, settings, ct).ConfigureAwait(false);
            }
            catch (OperationCanceledException)
            {
                SaveSession(session);
                _bridge.Send("done", new Dictionary<string, object> { { "stopped", true }, { "usage", UsageEstimate() }, { "sessionId", session.Id } });
            }
            catch (Exception ex)
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", ex.Message }, { "sessionId", session.Id } });
            }
            finally
            {
                _busy = false;
            }
        }

        private async Task RunLoopAsync(SessionRecord session, SidebarSettings settings, CancellationToken ct)
        {
            var client = new OpenAiClient();
            for (int turn = 0; turn < _maxTurns; turn++)
            {
                ct.ThrowIfCancellationRequested();
                var wire = ImageStore.Materialize(session.Messages);
                var result = await client.StreamAsync(
                    settings, wire, ToolCatalog.Definitions(),
                    delta => _bridge.Send("delta", new Dictionary<string, object> { { "text", delta }, { "sessionId", session.Id } }),
                    ct).ConfigureAwait(false);

                if (result.Cancelled)
                {
                    if (!string.IsNullOrEmpty(result.Content))
                    {
                        session.Messages.Add(new Dictionary<string, object> { { "role", "assistant" }, { "content", result.Content } });
                    }
                    SaveSession(session);
                    _bridge.Send("done", new Dictionary<string, object> { { "stopped", true }, { "usage", UsageEstimate() }, { "sessionId", session.Id } });
                    return;
                }

                if (!string.IsNullOrEmpty(result.Error))
                {
                    SaveSession(session);
                    _bridge.Send("error", new Dictionary<string, object> { { "message", result.Error }, { "sessionId", session.Id } });
                    return;
                }

                if (result.ToolCalls.Count == 0)
                {
                    session.Messages.Add(new Dictionary<string, object> { { "role", "assistant" }, { "content", result.Content } });
                    SaveSession(session);
                    _bridge.Send("done", new Dictionary<string, object> { { "usage", UsageEstimate() }, { "sessionId", session.Id } });
                    return;
                }

                session.Messages.Add(AssistantWithToolCalls(result));
                foreach (var tc in result.ToolCalls)
                {
                    await HandleToolCallAsync(session, tc, ct).ConfigureAwait(false);
                }
                SaveSession(session);
                SendSessions();
            }

            _bridge.Send("error", new Dictionary<string, object> { { "message", "超过最大回合数：" + _maxTurns }, { "sessionId", session.Id } });
        }

        private static Dictionary<string, object> BuildUserMessage(string text, List<Dictionary<string, object>> attachments)
        {
            if (attachments == null || attachments.Count == 0)
            {
                return new Dictionary<string, object> { { "role", "user" }, { "content", text } };
            }

            var parts = new List<object>();
            if (!string.IsNullOrEmpty(text)) parts.Add(new Dictionary<string, object> { { "type", "text" }, { "text", text } });

            foreach (var a in attachments)
            {
                var kind = a.ContainsKey("kind") && a["kind"] != null ? a["kind"].ToString() : "text";
                if (kind == "image")
                {
                    var dataUrl = a.ContainsKey("data") && a["data"] != null ? a["data"].ToString() : null;
                    var id = ImageStore.Save(dataUrl);
                    if (id == null)
                    {
                        parts.Add(new Dictionary<string, object> { { "type", "text" }, { "text", "（图片附件未能落盘，已跳过）" } });
                        continue;
                    }
                    parts.Add(new Dictionary<string, object>
                    {
                        { "type", "image_url" },
                        { "image_url", new Dictionary<string, object> { { "url", ImageStore.Scheme + id } } }
                    });
                }
                else
                {
                    var name = a.ContainsKey("name") && a["name"] != null ? a["name"].ToString() : "附件";
                    var content = a.ContainsKey("text") && a["text"] != null ? a["text"].ToString() : "";
                    parts.Add(new Dictionary<string, object> { { "type", "text" }, { "text", "【附件 " + name + "】\n" + content } });
                }
            }
            return new Dictionary<string, object> { { "role", "user" }, { "content", parts } };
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

        private async Task HandleToolCallAsync(SessionRecord session, ToolCall tc, CancellationToken ct)
        {
            ct.ThrowIfCancellationRequested();

            Dictionary<string, object> args;
            try { args = Json.ParseObject(tc.Arguments ?? "{}") ?? new Dictionary<string, object>(); }
            catch { args = new Dictionary<string, object>(); }

            var visionBlocked = !_ctx.VisionEnabled && ToolRunner.IsVisionGated(tc.Name);
            var needsConfirm = !visionBlocked && ToolRunner.NeedsConfirm(tc.Name)
                && !(tc.Name == "desktop_control" && _desktopSessionAllowed)
                && !(tc.Name == "write_file" && _writeSessionAllowed)
                && !(tc.Name == "run_command" && _commandSessionAllowed);
            if (needsConfirm)
            {
                var id = Guid.NewGuid().ToString("N");
                var tcs = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                lock (_pendingLock) _pending[id] = tcs;
                _bridge.Send("confirm", new Dictionary<string, object>
                {
                    { "id", id },
                    { "tool", tc.Name },
                    { "summary", ToolRunner.Summarize(tc.Name, args, _ctx) },
                    { "desktopOption", tc.Name == "desktop_control" },
                    { "writeOption", tc.Name == "write_file" },
                    { "commandOption", tc.Name == "run_command" }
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
                    session.Messages.Add(new Dictionary<string, object>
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
                Log.Info("tool " + tc.Name);
                output = await ToolRunner.ExecuteAsync(tc.Name, args, _ctx, ct).ConfigureAwait(false);
            }
            catch (OperationCanceledException) { throw; }
            catch (Exception ex)
            {
                output = new ToolOutput { Text = "工具执行出错：" + ex.Message };
            }

            session.Messages.Add(ToolMessage(tc, output));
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

            // 图落盘成文件，messages 里存引用（会话 JSON 不内嵌 base64）。
            var id = ImageStore.Save(output.ImageDataUrl);
            if (id == null)
            {
                // 落盘失败：不把 base64 塞进会话记录（S-17）；保留文字并注明。
                return new Dictionary<string, object>
                {
                    { "role", "tool" },
                    { "tool_call_id", tc.Id },
                    { "content", output.Text + "\n（图像未能落盘，未随会话保存）" }
                };
            }
            var url = ImageStore.Scheme + id;
            var parts = new List<object>
            {
                new Dictionary<string, object> { { "type", "text" }, { "text", output.Text } },
                new Dictionary<string, object>
                {
                    { "type", "image_url" },
                    { "image_url", new Dictionary<string, object> { { "url", url } } }
                }
            };
            return new Dictionary<string, object>
            {
                { "role", "tool" },
                { "tool_call_id", tc.Id },
                { "content", parts }
            };
        }

        private void EnsureSystemMessage(SessionRecord session)
        {
            var fresh = SystemMessage();
            if (session.Messages.Count > 0
                && session.Messages[0].ContainsKey("role")
                && session.Messages[0]["role"] != null
                && session.Messages[0]["role"].ToString() == "system")
            {
                // 提示词会改版：老会话里存的是旧版系统提示，每次跑前刷成当前版本。
                session.Messages[0] = fresh;
            }
            else
            {
                session.Messages.Insert(0, fresh);
            }
        }

        private Dictionary<string, object> SystemMessage()
        {
            var content = _systemPrompt;
            if (string.IsNullOrEmpty(content))
            {
                content =
                    "你是 ThinCoder Sidebar 的助手：在 Windows 右侧常驻栏里帮用户完成本机上的活。" +
                    "可用工具读写文件、执行 PowerShell 命令、读图、截屏、操作桌面。" +
                    "写文件、执行命令、操作桌面之前需要用户确认；图像类工具需要用户已启用视觉。" +
                    "工具返回错误或没有返回图像时，照实告诉用户并停下，绝不猜测或编造工具没给你的内容" +
                    "（例如没拿到画面就不要描述屏幕上有什么）。" +
                    "回答用用户的语言。";
            }
            return new Dictionary<string, object>
            {
                { "role", "system" },
                { "content", content }
            };
        }
    }
}
