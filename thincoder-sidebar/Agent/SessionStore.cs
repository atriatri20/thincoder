// 设计 = docs/sidebar/design/PROJECT.md §4 ∥ §5
using System;
using System.Collections.Generic;
using System.IO;
using System.Text;

namespace ThinCoder.Sidebar.Agent
{
    internal sealed class SessionRecord
    {
        public string Id = "";
        public string Title = "";
        public string Model = "";
        public long CreatedAt;
        public long UpdatedAt;
        public List<Dictionary<string, object>> Messages = new List<Dictionary<string, object>>();
    }

    /// <summary>
    /// 会话落盘：`~/.thincoder/sidebar-sessions/&lt;id&gt;.json`（一文件一会话）
    /// + 元数据索引 `index.json`（列表只读索引，不把带图消息的 base64 全量解析）。
    /// </summary>
    internal static class SessionStore
    {
        private static readonly object Sync = new object();

        public static string Dir
        {
            get { return Path.Combine(ConfigReader.ConfigDir, "sidebar-sessions"); }
        }

        private static string IndexPath
        {
            get { return Path.Combine(Dir, "index.json"); }
        }

        /// <summary>id 只允许 32 位十六进制（Guid.ToString("N")）——桥送来的 id 是外部输入，不得拼成任意路径。</summary>
        public static bool ValidId(string id)
        {
            if (string.IsNullOrEmpty(id) || id.Length != 32) return false;
            foreach (var c in id)
            {
                var ok = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
                if (!ok) return false;
            }
            return true;
        }

        public static SessionRecord Create()
        {
            var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            return new SessionRecord
            {
                Id = Guid.NewGuid().ToString("N"),
                Title = "新会话",
                CreatedAt = now,
                UpdatedAt = now
            };
        }

        public static bool Save(SessionRecord session)
        {
            if (session == null || !ValidId(session.Id)) return false;
            try
            {
                lock (Sync)
                {
                    Directory.CreateDirectory(Dir);
                    session.UpdatedAt = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
                    var obj = new Dictionary<string, object>
                    {
                        { "id", session.Id },
                        { "title", session.Title },
                        { "model", session.Model },
                        { "createdAt", session.CreatedAt },
                        { "updatedAt", session.UpdatedAt },
                        { "messages", session.Messages }
                    };
                    File.WriteAllText(SessionPath(session.Id), Json.Stringify(obj), new UTF8Encoding(false));
                    UpsertIndex(session);
                }
                return true;
            }
            catch
            {
                return false;
            }
        }

        /// <summary>只读索引的元数据（Messages 为空）；要消息正文再 Load(id)。</summary>
        public static List<SessionRecord> List()
        {
            var list = new List<SessionRecord>();
            try
            {
                lock (Sync)
                {
                    var index = ReadIndex();
                    if (index == null) index = RebuildIndex();
                    foreach (var obj in index)
                    {
                        var rec = MetaOf(obj);
                        if (rec != null) list.Add(rec);
                    }
                }
                list.Sort((a, b) => b.UpdatedAt.CompareTo(a.UpdatedAt));
            }
            catch
            {
                // 读不了索引就当没有会话。
            }
            return list;
        }

        public static SessionRecord Load(string id)
        {
            if (!ValidId(id)) return null;
            try
            {
                lock (Sync)
                {
                    var file = SessionPath(id);
                    return File.Exists(file) ? LoadFile(file) : null;
                }
            }
            catch
            {
                return null;
            }
        }

        public static void Delete(string id)
        {
            if (!ValidId(id)) return;
            try
            {
                lock (Sync)
                {
                    var file = SessionPath(id);
                    if (File.Exists(file)) File.Delete(file);
                    var index = ReadIndex();
                    if (index != null)
                    {
                        var kept = new List<Dictionary<string, object>>();
                        foreach (var obj in index)
                        {
                            var sid = obj.ContainsKey("id") && obj["id"] != null ? obj["id"].ToString() : "";
                            if (sid != id) kept.Add(obj);
                        }
                        WriteIndex(kept);
                    }
                }
            }
            catch
            {
                // 删不掉就留着。
            }
        }

        private static string SessionPath(string id)
        {
            return Path.Combine(Dir, id + ".json");
        }

        private static SessionRecord LoadFile(string file)
        {
            try
            {
                var obj = Json.ParseObject(File.ReadAllText(file));
                if (obj == null) return null;
                var rec = MetaOf(obj);
                if (rec == null) return null;
                rec.Model = obj.ContainsKey("model") && obj["model"] != null ? obj["model"].ToString() : "";
                var msgs = obj.ContainsKey("messages") ? obj["messages"] as object[] : null;
                if (msgs != null)
                {
                    foreach (var m in msgs)
                    {
                        var d = m as Dictionary<string, object>;
                        if (d != null) rec.Messages.Add(d);
                    }
                }
                return rec;
            }
            catch
            {
                return null;
            }
        }

        private static SessionRecord MetaOf(Dictionary<string, object> obj)
        {
            if (obj == null) return null;
            var id = obj.ContainsKey("id") && obj["id"] != null ? obj["id"].ToString() : "";
            if (!ValidId(id)) return null;
            return new SessionRecord
            {
                Id = id,
                Title = obj.ContainsKey("title") && obj["title"] != null ? obj["title"].ToString() : "",
                CreatedAt = Long(obj, "createdAt"),
                UpdatedAt = Long(obj, "updatedAt")
            };
        }

        private static List<Dictionary<string, object>> ReadIndex()
        {
            try
            {
                if (!File.Exists(IndexPath)) return null;
                var root = Json.ParseObject(File.ReadAllText(IndexPath));
                if (root == null || !root.ContainsKey("items")) return null;
                var items = root["items"] as object[];
                if (items == null) return null;
                var list = new List<Dictionary<string, object>>();
                foreach (var item in items)
                {
                    var d = item as Dictionary<string, object>;
                    if (d != null) list.Add(d);
                }
                return list;
            }
            catch
            {
                return null;
            }
        }

        private static void WriteIndex(List<Dictionary<string, object>> items)
        {
            Directory.CreateDirectory(Dir);
            var root = new Dictionary<string, object> { { "items", items } };
            File.WriteAllText(IndexPath, Json.Stringify(root), new UTF8Encoding(false));
        }

        private static List<Dictionary<string, object>> RebuildIndex()
        {
            var items = new List<Dictionary<string, object>>();
            try
            {
                if (Directory.Exists(Dir))
                {
                    foreach (var file in Directory.GetFiles(Dir, "*.json"))
                    {
                        if (string.Equals(Path.GetFileName(file), "index.json", StringComparison.OrdinalIgnoreCase)) continue;
                        var rec = LoadFile(file);
                        if (rec == null) continue;
                        items.Add(new Dictionary<string, object>
                        {
                            { "id", rec.Id },
                            { "title", rec.Title },
                            { "updatedAt", rec.UpdatedAt }
                        });
                    }
                }
                WriteIndex(items);
            }
            catch
            {
                // 索引重建失败就用内存里这份。
            }
            return items;
        }

        private static void UpsertIndex(SessionRecord session)
        {
            var index = ReadIndex();
            if (index == null) index = RebuildIndex();
            var found = false;
            for (int i = 0; i < index.Count; i++)
            {
                if (index[i].ContainsKey("id") && index[i]["id"] != null && index[i]["id"].ToString() == session.Id)
                {
                    index[i] = new Dictionary<string, object>
                    {
                        { "id", session.Id },
                        { "title", session.Title },
                        { "updatedAt", session.UpdatedAt }
                    };
                    found = true;
                    break;
                }
            }
            if (!found)
            {
                index.Add(new Dictionary<string, object>
                {
                    { "id", session.Id },
                    { "title", session.Title },
                    { "updatedAt", session.UpdatedAt }
                });
            }
            WriteIndex(index);
        }

        private static long Long(Dictionary<string, object> obj, string key)
        {
            long value;
            if (obj.ContainsKey(key) && obj[key] != null && long.TryParse(obj[key].ToString(), out value)) return value;
            return 0;
        }
    }
}
