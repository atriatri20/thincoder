// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>
    /// 单会话的 agent 循环：messages → SSE 流 → 增量送界面 → 汇聚 tool_calls → 确认 → 执行 → 追加结果 → 继续。
    /// 是会话态（不落盘）：重启即新会话。
    /// </summary>
    internal sealed class AgentLoop
    {
        private const int MaxTurns = 12;

        private readonly Bridge _bridge;
        private readonly List<Dictionary<string, object>> _messages = new List<Dictionary<string, object>>();
        private readonly Dictionary<string, TaskCompletionSource<bool>> _pending = new Dictionary<string, TaskCompletionSource<bool>>();
        private readonly ToolContext _ctx = new ToolContext();

        private CancellationTokenSource _cts;
        private bool _busy;
        private bool _desktopSessionAllowed;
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
            SendConfig();
        }

        public void SetVision(bool enabled)
        {
            _ctx.VisionEnabled = enabled;
            var state = StateStore.Load();
            state.VisionModel = enabled;
            StateStore.Save(state);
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
            StateStore.Save(state);
            SendConfig();
        }

        private void SendConfig()
        {
            var settings = ConfigReader.Load();
            if (!string.IsNullOrEmpty(settings.Error))
            {
                _bridge.Send("config", new Dictionary<string, object> { { "error", settings.Error } });
                return;
            }
            _bridge.Send("config", new Dictionary<string, object>
            {
                { "provider", settings.Provider.Name },
                { "model", settings.Model },
                { "workdir", _ctx.WorkDir },
                { "vision", _ctx.VisionEnabled },
                { "needWorkDir", !_workDirChosen },
                { "warning", settings.Warning ?? "" }
            });
        }

        public void Submit(string text)
        {
            if (_busy)
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", "上一条还在跑，先等它完或点停止" } });
                return;
            }

            var settings = ConfigReader.Load();
            if (!string.IsNullOrEmpty(settings.Error))
            {
                _bridge.Send("error", new Dictionary<string, object> { { "message", settings.Error } });
                return;
            }

            _cts = new CancellationTokenSource();
            _busy = true;
            var ct = _cts.Token;
            var stateSnapshot = StateStore.Load();
            _ctx.WorkDir = stateSnapshot.WorkDir;
            _ctx.VisionEnabled = stateSnapshot.VisionModel;
            _workDirChosen = stateSnapshot.WorkDirChosen;

            Task.Run(() => RunAsync(settings, text, ct));
        }

        public void Stop()
        {
            if (_cts != null) _cts.Cancel();
        }

        public void ResolveConfirm(string id, bool allow, bool allowDesktopSession)
        {
            TaskCompletionSource<bool> tcs;
            if (id != null && _pending.TryGetValue(id, out tcs))
            {
                _pending.Remove(id);
                if (allow && allowDesktopSession) _desktopSessionAllowed = true;
                tcs.TrySetResult(allow);
            }
        }

        private async Task RunAsync(SidebarSettings settings, string userText, CancellationToken ct)
        {
            try
            {
                if (_messages.Count == 0) _messages.Add(SystemMessage());
                _messages.Add(new Dictionary<string, object> { { "role", "user" }, { "content", userText } });

                var client = new OpenAiClient();
                for (int turn = 0; turn < MaxTurns; turn++)
                {
                    ct.ThrowIfCancellationRequested();
                    var result = await client.StreamAsync(
                        settings, _messages, ToolCatalog.Definitions(),
                        delta => _bridge.Send("delta", new Dictionary<string, object> { { "text", delta } }),
                        ct).ConfigureAwait(false);

                    if (!string.IsNullOrEmpty(result.Error))
                    {
                        _bridge.Send("error", new Dictionary<string, object> { { "message", result.Error } });
                        return;
                    }

                    if (result.ToolCalls.Count == 0)
                    {
                        _messages.Add(new Dictionary<string, object> { { "role", "assistant" }, { "content", result.Content } });
                        _bridge.Send("done", new Dictionary<string, object>());
                        return;
                    }

                    _messages.Add(AssistantWithToolCalls(result));
                    foreach (var tc in result.ToolCalls)
                    {
                        await HandleToolCallAsync(tc, ct).ConfigureAwait(false);
                    }
                }

                _bridge.Send("error", new Dictionary<string, object> { { "message", "超过最大回合数：" + MaxTurns } });
            }
            catch (OperationCanceledException)
            {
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

            var needsConfirm = ToolRunner.NeedsConfirm(tc.Name)
                && !(tc.Name == "desktop_control" && _desktopSessionAllowed);
            if (needsConfirm)
            {
                var id = Guid.NewGuid().ToString("N");
                var tcs = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                _pending[id] = tcs;
                _bridge.Send("confirm", new Dictionary<string, object>
                {
                    { "id", id },
                    { "tool", tc.Name },
                    { "summary", ToolRunner.Summarize(tc.Name, args) },
                    { "desktopOption", tc.Name == "desktop_control" }
                });

                bool allow;
                using (ct.Register(() => { _pending.Remove(id); tcs.TrySetResult(false); }))
                {
                    allow = await tcs.Task.ConfigureAwait(false);
                }

                if (!allow)
                {
                    // 取消导致的 false 不算「用户拒绝」——抛出，让外层按「已停止」收尾。
                    ct.ThrowIfCancellationRequested();
                    _messages.Add(new Dictionary<string, object>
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

            _messages.Add(ToolMessage(tc, output));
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
                    "回答用用户的语言。"
                }
            };
        }
    }
}
