// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace ThinCoder.Sidebar.Agent
{
    internal sealed class ToolCall
    {
        public string Id = "";
        public string Name = "";
        public string Arguments = "";
    }

    internal sealed class ChatResult
    {
        public string Content = "";
        public string Reasoning = "";
        public List<ToolCall> ToolCalls = new List<ToolCall>();
        public string Error;
        public bool Cancelled;
    }

    internal sealed class ModelListResult
    {
        public List<string> Models = new List<string>();
        public string Error;
    }

    /// <summary>
    /// OpenAI 形 `{baseURL}{chatPath ?? "/chat/completions"}` 的 SSE 客户端。
    /// .NET Framework 4.8 的坑（SO 76365654）：HttpClient 默认约 60 秒断流——故 Timeout=Infinite + ResponseHeadersRead 流式读。
    /// </summary>
    internal sealed class OpenAiClient
    {
        private static readonly HttpClient Http = CreateClient();

        private static HttpClient CreateClient()
        {
            var client = new HttpClient();
            client.Timeout = Timeout.InfiniteTimeSpan;
            return client;
        }

        public async Task<ChatResult> StreamAsync(
            SidebarSettings settings,
            List<Dictionary<string, object>> messages,
            object tools,
            Action<string> onDelta,
            CancellationToken ct,
            Action<string> onReasoningDelta = null)
        {
            var result = new ChatResult();
            var path = string.IsNullOrEmpty(settings.Provider.ChatPath) ? "/chat/completions" : settings.Provider.ChatPath;
            var url = settings.Provider.BaseUrl + path;

            var body = new Dictionary<string, object>
            {
                { "model", settings.Model },
                { "stream", true },
                { "messages", messages }
            };
            if (tools != null) body["tools"] = tools;
            if (settings.Temperature.HasValue) body["temperature"] = settings.Temperature.Value;

            var request = new HttpRequestMessage(HttpMethod.Post, url);
            request.Content = new StringContent(Json.Stringify(body), Encoding.UTF8, "application/json");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", settings.Provider.ApiKey);
            foreach (var kv in settings.Provider.Headers) request.Headers.TryAddWithoutValidation(kv.Key, kv.Value);

            HttpResponseMessage response;
            try
            {
                response = await Http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, ct).ConfigureAwait(false);
                Log.Info("POST " + url + " -> " + (int)response.StatusCode);
            }
            catch (OperationCanceledException)
            {
                throw;
            }
            catch (Exception ex)
            {
                result.Error = "请求 " + url + " 失败：" + Describe(ex);
                Log.Info("request error: " + result.Error);
                return result;
            }

            var toolMap = new Dictionary<int, ToolCall>();
            var sawDone = false;
            try
            {
                using (response)
                {
                    using (ct.Register(() => { try { response.Dispose(); } catch { } }))
                    {
                        if (!response.IsSuccessStatusCode)
                        {
                            var errText = await response.Content.ReadAsStringAsync().ConfigureAwait(false);
                            result.Error = "HTTP " + (int)response.StatusCode + " " + response.ReasonPhrase + " " + Truncate(errText, 500);
                            Log.Info("http " + (int)response.StatusCode + " " + Truncate(errText, 200));
                            return result;
                        }

                        var stream = await response.Content.ReadAsStreamAsync().ConfigureAwait(false);
                        using (var reader = new StreamReader(stream, Encoding.UTF8))
                        {
                            while (true)
                            {
                                if (ct.IsCancellationRequested) { result.Cancelled = true; break; }
                                string line;
                                try { line = await reader.ReadLineAsync().ConfigureAwait(false); }
                                catch (Exception) when (ct.IsCancellationRequested) { result.Cancelled = true; break; }
                                if (line == null) break;
                                if (!line.StartsWith("data:", StringComparison.Ordinal)) continue;
                                var payload = line.Substring(5).Trim();
                                if (payload == "[DONE]") { sawDone = true; break; }
                                if (payload.Length == 0) continue;

                                Dictionary<string, object> chunk;
                                try { chunk = Json.ParseObject(payload); }
                                catch { continue; }
                                if (chunk == null) continue;
                                Accumulate(chunk, result, toolMap, onDelta, onReasoningDelta);
                            }
                        }
                    }
                }
            }
            catch (OperationCanceledException)
            {
                result.Cancelled = true;
            }
            catch (Exception) when (ct.IsCancellationRequested)
            {
                result.Cancelled = true;
            }

            if (ct.IsCancellationRequested) result.Cancelled = true;

            // 取消：把已经收到的部分回答带回去（外层会落档并回「已停止」），不把它报成错误。
            if (result.Cancelled) return result;

            // 没有 [DONE] 就 EOF = 流中断；不要把它当完整回答（设计 §4「流中断 ⇒ 真实报错」）。
            if (!sawDone)
            {
                result.Error = "流中断：没有收到 [DONE]（连接提前结束）";
                return result;
            }

            foreach (var kv in toolMap) result.ToolCalls.Add(kv.Value);
            return result;
        }

        internal static void Accumulate(
            Dictionary<string, object> chunk,
            ChatResult result,
            Dictionary<int, ToolCall> toolMap,
            Action<string> onDelta,
            Action<string> onReasoningDelta = null)
        {
            var choices = chunk.ContainsKey("choices") ? chunk["choices"] as object[] : null;
            if (choices == null || choices.Length == 0) return;
            var choice = choices[0] as Dictionary<string, object>;
            if (choice == null) return;
            var delta = choice.ContainsKey("delta") ? choice["delta"] as Dictionary<string, object> : null;
            if (delta == null) return;

            if (delta.ContainsKey("content") && delta["content"] != null)
            {
                var text = delta["content"].ToString();
                if (text.Length > 0)
                {
                    result.Content += text;
                    if (onDelta != null) onDelta(text);
                }
            }

            // 思考流：DeepSeek/Qwen/Kimi 给 reasoning_content，OpenRouter 等给 reasoning——都当思考文字收并转给界面。
            var reasoningText = "";
            if (delta.ContainsKey("reasoning_content") && delta["reasoning_content"] != null) reasoningText += delta["reasoning_content"].ToString();
            if (delta.ContainsKey("reasoning") && delta["reasoning"] != null) reasoningText += delta["reasoning"].ToString();
            if (reasoningText.Length > 0)
            {
                result.Reasoning += reasoningText;
                if (onReasoningDelta != null) onReasoningDelta(reasoningText);
            }

            var calls = delta.ContainsKey("tool_calls") ? delta["tool_calls"] as object[] : null;
            if (calls == null) return;

            foreach (var raw in calls)
            {
                var call = raw as Dictionary<string, object>;
                if (call == null) continue;

                int index = 0;
                if (call.ContainsKey("index") && call["index"] != null) int.TryParse(call["index"].ToString(), out index);

                ToolCall tc;
                if (!toolMap.TryGetValue(index, out tc)) { tc = new ToolCall(); toolMap[index] = tc; }
                if (call.ContainsKey("id") && call["id"] != null) tc.Id = call["id"].ToString();

                var fn = call.ContainsKey("function") ? call["function"] as Dictionary<string, object> : null;
                if (fn == null) continue;
                if (fn.ContainsKey("name") && fn["name"] != null) tc.Name = fn["name"].ToString();
                if (fn.ContainsKey("arguments") && fn["arguments"] != null) tc.Arguments += fn["arguments"].ToString();
            }
        }

        /// <summary>渠道的模型候选：`GET {baseURL}/models`（openai 形 + Bearer，解析 `data[].id`）。</summary>
        public async Task<ModelListResult> ListModelsAsync(SidebarSettings settings, CancellationToken ct)
        {
            var result = new ModelListResult();
            try
            {
                var request = new HttpRequestMessage(HttpMethod.Get, settings.Provider.BaseUrl + "/models");
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", settings.Provider.ApiKey);
                foreach (var kv in settings.Provider.Headers) request.Headers.TryAddWithoutValidation(kv.Key, kv.Value);

                using (var response = await Http.SendAsync(request, ct).ConfigureAwait(false))
                {
                    var text = await response.Content.ReadAsStringAsync().ConfigureAwait(false);
                    if (!response.IsSuccessStatusCode)
                    {
                        result.Error = "HTTP " + (int)response.StatusCode + " " + response.ReasonPhrase + " " + Truncate(text, 200);
                        return result;
                    }

                    var root = Json.ParseObject(text);
                    var data = root != null && root.ContainsKey("data") ? root["data"] as object[] : null;
                    if (data != null)
                    {
                        foreach (var item in data)
                        {
                            var d = item as Dictionary<string, object>;
                            if (d != null && d.ContainsKey("id") && d["id"] != null) result.Models.Add(d["id"].ToString());
                        }
                    }
                    result.Models.Sort(StringComparer.OrdinalIgnoreCase);
                }
            }
            catch (Exception ex)
            {
                result.Error = "请求 " + settings.Provider.BaseUrl + "/models 失败：" + Describe(ex);
            }
            return result;
        }

        /// <summary>异常链展开：.NET 的 HttpRequestException.Message 常只给「发送请求时出错」，真因在 InnerException。</summary>
        private static string Describe(Exception ex)
        {
            var sb = new StringBuilder();
            for (var e = ex; e != null; e = e.InnerException)
            {
                if (sb.Length > 0) sb.Append(" · ");
                sb.Append(e.Message);
            }
            return sb.ToString();
        }

        private static string Truncate(string text, int max)
        {
            if (text == null) return "";
            return text.Length <= max ? text : text.Substring(0, max) + "…";
        }
    }
}
