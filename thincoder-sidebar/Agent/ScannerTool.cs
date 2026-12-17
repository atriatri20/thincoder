// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Runtime.ExceptionServices;
using System.Text;
using System.Threading;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>scanner_scan 工具（#316）：Windows 图像采集（WIA）——列扫描仪、扫一页成图。</summary>
    internal static class ScannerTool
    {
        // WIA FormatID（wiaaut — FormatID Constants）
        public const string PngGuid = "{B96B3CAF-0728-11D3-9D7B-0000F81EF32E}";
        public const string JpegGuid = "{B96B3CAE-0728-11D3-9D7B-0000F81EF32E}";
        private const long MaxBytes = 15L * 1024 * 1024;

        public static ToolOutput Run(Dictionary<string, object> args, ToolContext ctx, CancellationToken ct)
        {
            var action = (Args.Str(args, "action") ?? "").Trim().ToLowerInvariant();
            if (action.Length == 0) action = "scan";
            if (action == "devices") return Devices(ct);
            if (action == "scan")
            {
                if (!ctx.VisionEnabled)
                    return ToolRunner.Error("未启用视觉：没有拿到任何画面、也没有发出带图请求（先在侧栏底部勾「本模型支持图像输入」）。" +
                        "请直接告诉用户看不到，不要猜测或描述扫描内容。");
                return Scan(args, ct);
            }
            return ToolRunner.Error("未知 action：" + action + "（devices | scan）");
        }

        private static ToolOutput Devices(CancellationToken ct)
        {
            try
            {
                return RunSta(() =>
                {
                    dynamic infos = DeviceInfos();
                    int count = (int)infos.Count;
                    var sb = new StringBuilder();
                    sb.Append("WIA 扫描仪：").Append(count).Append(" 台");
                    for (int i = 1; i <= count; i++)
                    {
                        dynamic info = infos.Item(i);
                        string name = "";
                        string id = "";
                        try { name = DeviceName(info); } catch { }
                        try { id = (string)info.DeviceID; } catch { }
                        sb.Append("\n  [").Append(i - 1).Append("] ").Append(name.Length > 0 ? name : "(无名)").Append(" — ").Append(id);
                    }
                    if (count == 0) sb.Append("\n（没连扫描仪；接上后由 Windows 自带的 WIA 驱动提供）");
                    sb.Append("\n（`device` 参数写上面的序号；省略默认 0）");
                    return new ToolOutput { Text = sb.ToString() };
                }, 15000, ct);
            }
            catch (OperationCanceledException) { throw; }
            catch (Exception ex) { return ToolRunner.Error("枚举 WIA 设备失败：" + ex.Message); }
        }

        private static ToolOutput Scan(Dictionary<string, object> args, CancellationToken ct)
        {
            int device = Args.Int(args, "device") ?? 0;
            int dpi = Args.Int(args, "dpi") ?? 200;
            if (dpi < 50 || dpi > 1200) return ToolRunner.Error("dpi 应在 50–1200（默认 200）");
            string color;
            int datatype;
            if (!TryDatatype(Args.Str(args, "color"), out color, out datatype))
                return ToolRunner.Error("color 应是 color | gray | bw");
            string format, guid, mime;
            if (!TryFormat(Args.Str(args, "format"), out format, out guid, out mime))
                return ToolRunner.Error("format 应是 png | jpg");

            try
            {
                return RunSta(() =>
                {
                    dynamic infos = DeviceInfos();
                    int count = (int)infos.Count;
                    if (count == 0) return ToolRunner.Error("没找到 WIA 扫描仪（WIA.DeviceManager.DeviceInfos = 0）");
                    if (device < 0 || device >= count) return ToolRunner.Error("扫描仪序号超界：" + device + "（共 " + count + " 台，先跑 devices 看）");
                    dynamic info = infos.Item(device + 1);
                    string name = DeviceName(info);
                    dynamic dev = info.Connect();
                    dynamic items = dev.Items;
                    if ((int)items.Count < 1) return ToolRunner.Error("这台设备没有可用的扫描项（Items.Count = 0）");
                    dynamic item = items.Item(1);

                    var warns = new List<string>();
                    if (!SetProp(item.Properties, 6146, datatype)) warns.Add("color");   // WIA_IPA_DATATYPE
                    if (!SetProp(item.Properties, 6147, dpi)) warns.Add("x dpi");         // WIA_IPA_XRES
                    if (!SetProp(item.Properties, 6148, dpi)) warns.Add("y dpi");         // WIA_IPA_YRES

                    object result;
                    try { result = item.Transfer(guid); }
                    catch (Exception ex) { return ToolRunner.Error("扫描失败：" + ex.Message); }

                    string ext = format == "png" ? "png" : "jpg";
                    string tmp = Path.Combine(Path.GetTempPath(), "thincoder-scan-" + DateTime.Now.ToString("yyyyMMdd-HHmmssfff") + "." + ext);
                    try
                    {
                        ((dynamic)result).SaveFile(tmp);
                        var bytes = File.ReadAllBytes(tmp);
                        if (bytes.Length == 0) return ToolRunner.Error("扫描失败：WIA 存出来的文件是空的");
                        if (bytes.Length > MaxBytes)
                            return ToolRunner.Error("扫描图超过 15MB（" + bytes.Length + " 字节）；降 dpi 或换 format jpg 再试");
                        int w = 0, h = 0;
                        try { using (var img = Image.FromFile(tmp)) { w = img.Width; h = img.Height; } } catch { }
                        var text = "已扫描：" + (name.Length > 0 ? "《" + name + "》" : "设备 " + device) + "，" + w + "x" + h
                            + "，dpi " + dpi + "，" + color + "，" + format + "，" + bytes.Length + " 字节"
                            + (warns.Count > 0 ? "；注意：这些属性没设上（设备可能不支持，按默认扫的）：" + string.Join("、", warns) : "");
                        return new ToolOutput { Text = text, ImageDataUrl = "data:" + mime + ";base64," + Convert.ToBase64String(bytes) };
                    }
                    finally { try { if (File.Exists(tmp)) File.Delete(tmp); } catch { } }
                }, 120000, ct);
            }
            catch (OperationCanceledException) { throw; }
            catch (Exception ex) { return ToolRunner.Error("扫描失败：" + ex.Message); }
        }

        /// <summary>color 名 → WIA_IPA_DATATYPE（6146）值：WIA_DATA_COLOR=3、WIA_DATA_GRAYSCALE=2、WIA_DATA_THRESHOLD（1 位黑白）=0（wiadef.h；#316）。</summary>
        public static bool TryDatatype(string text, out string name, out int datatype)
        {
            var c = (text ?? "color").Trim().ToLowerInvariant();
            name = c;
            datatype = 0;
            if (c == "color") { datatype = 3; return true; }
            if (c == "gray" || c == "grey") { name = "gray"; datatype = 2; return true; }
            if (c == "bw") { datatype = 0; return true; }
            return false;
        }

        /// <summary>format 名 → WIA FormatID GUID 与 MIME（#316）。</summary>
        public static bool TryFormat(string text, out string name, out string guid, out string mime)
        {
            var f = (text ?? "png").Trim().ToLowerInvariant();
            name = f;
            guid = null;
            mime = null;
            if (f == "png") { guid = PngGuid; mime = "image/png"; return true; }
            if (f == "jpg" || f == "jpeg") { name = "jpg"; guid = JpegGuid; mime = "image/jpeg"; return true; }
            return false;
        }

        private static dynamic DeviceInfos()
        {
            var t = Type.GetTypeFromProgID("WIA.DeviceManager");
            if (t == null) throw new InvalidOperationException("WIA 不可用：WIA.DeviceManager 没注册（wiaaut.dll）");
            dynamic dm = Activator.CreateInstance(t);
            return dm.DeviceInfos;
        }

        private static string DeviceName(dynamic info)
        {
            try
            {
                dynamic props = info.Properties;
                int n = (int)props.Count;
                for (int i = 1; i <= n; i++)
                {
                    dynamic p = props.Item(i);
                    if (((string)p.Name) == "Name") return (string)p.Value;
                }
            }
            catch { }
            return "";
        }

        private static bool SetProp(dynamic props, int id, int value)
        {
            try
            {
                dynamic p = props.Item(id);
                p.Value = value;
                return true;
            }
            catch { return false; }
        }

        /// <summary>WIA 是 COM：整套调用放一根 STA 线程，带超时并响应取消——取消只会让调用方不再等，STA 线程上的 WIA 调用在后台跑到完成（#316）。</summary>
        private static T RunSta<T>(Func<T> body, int timeoutMs, CancellationToken ct)
        {
            T result = default(T);
            Exception error = null;
            var t = new Thread(() =>
            {
                try { result = body(); }
                catch (Exception ex) { error = ex; }
            });
            t.SetApartmentState(ApartmentState.STA);
            t.IsBackground = true;
            t.Start();
            var deadline = DateTime.UtcNow.AddMilliseconds(timeoutMs);
            while (!t.Join(100))
            {
                if (ct.IsCancellationRequested) throw new OperationCanceledException(ct);
                if (DateTime.UtcNow > deadline) throw new TimeoutException("WIA 操作超过 " + (timeoutMs / 1000) + " 秒没完成");
            }
            if (error != null) ExceptionDispatchInfo.Capture(error).Throw();
            return result;
        }
    }
}
