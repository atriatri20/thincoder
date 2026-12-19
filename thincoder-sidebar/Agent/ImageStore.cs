// 设计 = docs/sidebar/design/PROJECT.md §4 ∥ §5
using System;
using System.Collections.Generic;
using System.IO;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>
    /// 会话里的图像落盘：`~/.thincoder/sidebar-sessions/images/&lt;id&gt;.png`。
    /// messages 里存 `sidebarimg://&lt;id&gt;`，发请求前 Materialize 成 data URL，回放时回读。
    /// </summary>
    internal static class ImageStore
    {
        public const string Scheme = "sidebarimg://";

        /// <summary>回放缩略图的虚拟主机（MainWindow 把它映射到 images 目录）——不再把 base64 塞进桥消息。</summary>
        public const string UrlHost = "https://sidebarimg.local/";

        public static string Dir
        {
            get { return Path.Combine(ConfigReader.ConfigDir, "sidebar-sessions", "images"); }
        }

        /// <summary>存 data URL → 返回 id（带扩展名）；失败 null。</summary>
        public static string Save(string dataUrl)
        {
            if (string.IsNullOrEmpty(dataUrl) || !dataUrl.StartsWith("data:", StringComparison.Ordinal)) return null;
            int comma = dataUrl.IndexOf(',');
            if (comma < 0) return null;
            var head = dataUrl.Substring(5, comma - 5);
            var mime = head.Split(';')[0];
            var ext = MimeToExt(mime);
            byte[] bytes;
            try { bytes = Convert.FromBase64String(dataUrl.Substring(comma + 1)); }
            catch { return null; }

            var id = Guid.NewGuid().ToString("N") + ext;
            try
            {
                Directory.CreateDirectory(Dir);
                File.WriteAllBytes(Path.Combine(Dir, id), bytes);
            }
            catch { return null; }
            return id;
        }

        public static string LoadDataUrl(string id)
        {
            if (!ValidId(id)) return null;
            try
            {
                var path = Path.Combine(Dir, id);
                if (!File.Exists(path)) return null;
                var bytes = File.ReadAllBytes(path);
                return "data:" + ExtToMime(id) + ";base64," + Convert.ToBase64String(bytes);
            }
            catch { return null; }
        }

        /// <summary>已落盘图的路径（校验 id）；非法 id 或文件不在盘上 ⇒ null。</summary>
        public static string PathOf(string id)
        {
            if (!ValidId(id)) return null;
            var path = Path.Combine(Dir, id);
            return File.Exists(path) ? path : null;
        }

        /// <summary>回放缩略图用的虚拟主机 URL（校验 id + 文件在盘上）；非法 id 或文件不在盘上 ⇒ null。</summary>
        public static string UrlOf(string id)
        {
            if (!ValidId(id)) return null;
            return File.Exists(Path.Combine(Dir, id)) ? UrlHost + id : null;
        }

        /// <summary>深拷贝 messages，把其中的 sidebarimg:// 引用替换成 data URL（给模型请求用）。</summary>
        public static List<Dictionary<string, object>> Materialize(List<Dictionary<string, object>> messages)
        {
            var copy = new List<Dictionary<string, object>>();
            foreach (var m in messages)
            {
                var clone = Json.ParseObject(Json.Stringify(m));
                if (clone == null) { copy.Add(m); continue; }
                ReplaceRefs(clone);
                copy.Add(clone);
            }
            return copy;
        }

        private static void ReplaceRefs(object node)
        {
            var dict = node as Dictionary<string, object>;
            if (dict != null)
            {
                foreach (var key in new List<string>(dict.Keys))
                {
                    var s = dict[key] as string;
                    if (s != null && s.StartsWith(Scheme, StringComparison.Ordinal))
                    {
                        var data = LoadDataUrl(s.Substring(Scheme.Length));
                        if (data != null) dict[key] = data;
                    }
                    else ReplaceRefs(dict[key]);
                }
                return;
            }
            var arr = node as object[];
            if (arr != null)
            {
                for (int i = 0; i < arr.Length; i++)
                {
                    var s = arr[i] as string;
                    if (s != null && s.StartsWith(Scheme, StringComparison.Ordinal))
                    {
                        var data = LoadDataUrl(s.Substring(Scheme.Length));
                        if (data != null) arr[i] = data;
                    }
                    else ReplaceRefs(arr[i]);
                }
            }
        }

        /// <summary>id 形如 32 位十六进制 + 扩展名（只收本端落的图，防路径穿越）。</summary>
        private static bool ValidId(string id)
        {
            if (string.IsNullOrEmpty(id) || id.Length < 34) return false;
            var dot = id.LastIndexOf('.');
            if (dot != 32) return false;
            for (int i = 0; i < 32; i++)
            {
                var c = id[i];
                var ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
                if (!ok) return false;
            }
            var ext = id.Substring(32).ToLowerInvariant();
            return ext == ".png" || ext == ".jpg" || ext == ".jpeg" || ext == ".gif" || ext == ".webp";
        }

        private static string MimeToExt(string mime)
        {
            switch ((mime ?? "").ToLowerInvariant())
            {
                case "image/jpeg":
                case "image/jpg": return ".jpg";
                case "image/gif": return ".gif";
                case "image/webp": return ".webp";
                default: return ".png";
            }
        }

        private static string ExtToMime(string id)
        {
            var ext = Path.GetExtension(id ?? "").ToLowerInvariant();
            switch (ext)
            {
                case ".jpg":
                case ".jpeg": return "image/jpeg";
                case ".gif": return "image/gif";
                case ".webp": return "image/webp";
                default: return "image/png";
            }
        }
    }
}
