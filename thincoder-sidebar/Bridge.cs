// 设计 = docs/sidebar/design/PROJECT.md §3
using System;
using System.Collections.Generic;
using System.Web.Script.Serialization;

namespace ThinCoder.Sidebar
{
    /// <summary>JavaScriptSerializer 的薄封装（.NET FW 4.8 自带，不引 System.Text.Json）。</summary>
    internal static class Json
    {
        private static readonly JavaScriptSerializer Serializer = CreateSerializer();

        private static JavaScriptSerializer CreateSerializer()
        {
            var serializer = new JavaScriptSerializer();
            serializer.MaxJsonLength = int.MaxValue;
            serializer.RecursionLimit = 128;
            return serializer;
        }

        public static string Stringify(object value)
        {
            return Serializer.Serialize(value);
        }

        public static Dictionary<string, object> ParseObject(string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return null;
            return Serializer.DeserializeObject(text) as Dictionary<string, object>;
        }
    }

    /// <summary>C# → JS 的单向桥（WebView2 的 PostWebMessageAsJson）。消息形 { type, payload }。</summary>
    internal sealed class Bridge
    {
        private readonly Action<string> _post;

        public Bridge(Action<string> post)
        {
            _post = post;
        }

        public void Send(string type, object payload)
        {
            var message = new Dictionary<string, object>
            {
                { "type", type },
                { "payload", payload ?? new Dictionary<string, object>() }
            };
            _post(Json.Stringify(message));
        }
    }
}
