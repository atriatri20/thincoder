// 设计 = docs/sidebar/design/PROJECT.md §4
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.ExceptionServices;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace ThinCoder.Sidebar.Agent
{
    /// <summary>camera_capture 工具（#317）：Media Foundation 摄像头——列摄像头、拍一帧。</summary>
    internal static class CameraTool
    {
        // Media Foundation 常量（mfobjects.h / mfreadwrite.h）
        private static Guid MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE = new Guid("c60ac5fe-252a-478f-a0ef-bc8fa5f7cad3");
        private static Guid MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_GUID = new Guid("8ac3587a-4ae7-42d8-99e0-0a6013eef90f");
        private static Guid MF_DEVSOURCE_ATTRIBUTE_FRIENDLY_NAME = new Guid("60d0e559-52f8-4fa2-bbce-acdb34a8ec01");
        private static Guid MF_MT_MAJOR_TYPE = new Guid("48eba18e-f8c9-4687-bf11-0a74c9f96a8f");
        private static Guid MF_MT_SUBTYPE = new Guid("f7e34c9a-42e8-4714-b74b-cb29d72c35e5");
        private static Guid MF_MT_FRAME_SIZE = new Guid("1652c33d-d6b2-4012-b834-72030849a37d");
        private static Guid MFMediaType_Video = new Guid("73646976-0000-0010-8000-00aa00389b71");
        private static Guid MFVideoFormat_RGB32 = new Guid("00000016-0000-0010-8000-00aa00389b71");
        private const uint MF_VERSION = 0x00020070;
        private const uint MF_SOURCE_READER_FIRST_VIDEO_STREAM = 0xFFFFFFFC;
        private const long MaxBytes = 15L * 1024 * 1024;

        public static ToolOutput Run(Dictionary<string, object> args, ToolContext ctx, CancellationToken ct)
        {
            var action = (Args.Str(args, "action") ?? "").Trim().ToLowerInvariant();
            if (action.Length == 0) action = "capture";
            if (action == "devices") return Devices(ct);
            if (action == "capture")
            {
                if (!ctx.VisionEnabled)
                    return ToolRunner.Error("未启用视觉：没有拿到任何画面、也没有发出带图请求（先在侧栏底部勾「本模型支持图像输入」）。" +
                        "请直接告诉用户看不到，不要猜测或描述画面内容。");
                return Capture(args, ct);
            }
            return ToolRunner.Error("未知 action：" + action + "（devices | capture）");
        }

        private static ToolOutput Devices(CancellationToken ct)
        {
            try
            {
                return RunWorker(() =>
                {
                    int hr = MFStartup(MF_VERSION, 0);
                    if (hr < 0) return ToolRunner.Error("MFStartup 失败：0x" + hr.ToString("X8"));
                    try
                    {
                        IMFAttributes attrs;
                        hr = MFCreateAttributes(out attrs, 1);
                        if (hr < 0) return ToolRunner.Error("MFCreateAttributes 失败：0x" + hr.ToString("X8"));
                        try
                        {
                            hr = attrs.SetGUID(ref MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE, ref MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_GUID);
                            if (hr < 0) return ToolRunner.Error("设置设备类型属性失败：0x" + hr.ToString("X8"));
                            IntPtr devArray;
                            uint count;
                            hr = MFEnumDeviceSources(attrs, out devArray, out count);
                            if (hr < 0) return ToolRunner.Error("MFEnumDeviceSources 失败：0x" + hr.ToString("X8"));
                            var sb = new StringBuilder();
                            sb.Append("摄像头：").Append(count).Append(" 个");
                            try
                            {
                                for (int i = 0; i < (int)count; i++)
                                {
                                    IntPtr actPtr = Marshal.ReadIntPtr(devArray, i * IntPtr.Size);
                                    var act = (IMFActivate)Marshal.GetObjectForIUnknown(actPtr);
                                    string nm = "";
                                    try { nm = ActivateName(act); } catch { }
                                    sb.Append("\n  [").Append(i).Append("] ").Append(nm.Length > 0 ? nm : "(无名)");
                                    Release(act);
                                }
                            }
                            finally
                            {
                                for (int i = 0; i < (int)count; i++) Marshal.Release(Marshal.ReadIntPtr(devArray, i * IntPtr.Size));
                                Marshal.FreeCoTaskMem(devArray);
                            }
                            if (count == 0) sb.Append("\n（没接摄像头）");
                            sb.Append("\n（`device` 参数写上面的序号；省略默认 0）");
                            return new ToolOutput { Text = sb.ToString() };
                        }
                        finally { Release(attrs); }
                    }
                    finally { MFShutdown(); }
                }, 15000, ct);
            }
            catch (OperationCanceledException) { throw; }
            catch (Exception ex) { return ToolRunner.Error("枚举摄像头失败：" + ex.Message); }
        }

        private static ToolOutput Capture(Dictionary<string, object> args, CancellationToken ct)
        {
            int device = Args.Int(args, "device") ?? 0;
            int timeoutSec = Args.Int(args, "timeout") ?? 5;
            if (timeoutSec < 1 || timeoutSec > 30) return ToolRunner.Error("timeout 应在 1–30 秒（默认 5）");
            string fmtName, mime;
            if (!TryFormat(Args.Str(args, "format"), out fmtName, out mime))
                return ToolRunner.Error("format 应是 png | jpg");

            try
            {
                return RunWorker(() =>
                {
                    int hr = MFStartup(MF_VERSION, 0);
                    if (hr < 0) return ToolRunner.Error("MFStartup 失败：0x" + hr.ToString("X8"));
                    try
                    {
                        IMFAttributes attrs;
                        hr = MFCreateAttributes(out attrs, 1);
                        if (hr < 0) return ToolRunner.Error("MFCreateAttributes 失败：0x" + hr.ToString("X8"));
                        try
                        {
                            hr = attrs.SetGUID(ref MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE, ref MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_GUID);
                            if (hr < 0) return ToolRunner.Error("设置设备类型属性失败：0x" + hr.ToString("X8"));
                            IntPtr devArray;
                            uint count;
                            hr = MFEnumDeviceSources(attrs, out devArray, out count);
                            if (hr < 0) return ToolRunner.Error("MFEnumDeviceSources 失败：0x" + hr.ToString("X8"));
                            try
                            {
                                if (count == 0) return ToolRunner.Error("没有找到摄像头（MFEnumDeviceSources = 0）");
                                if (device < 0 || device >= (int)count)
                                    return ToolRunner.Error("摄像头序号超界：" + device + "（共 " + count + " 个，先跑 devices 看）");
                                IntPtr actPtr = Marshal.ReadIntPtr(devArray, device * IntPtr.Size);
                                var act = (IMFActivate)Marshal.GetObjectForIUnknown(actPtr);
                                try
                                {
                                    string name = "";
                                    try { name = ActivateName(act); } catch { }
                                    var src = ActivateSource(act);
                                    try { return GrabFrame(src, name, device, fmtName, mime, timeoutSec, ct); }
                                    finally { Release(src); }
                                }
                                finally { Release(act); }
                            }
                            finally
                            {
                                for (int i = 0; i < (int)count; i++) Marshal.Release(Marshal.ReadIntPtr(devArray, i * IntPtr.Size));
                                Marshal.FreeCoTaskMem(devArray);
                            }
                        }
                        finally { Release(attrs); }
                    }
                    finally { MFShutdown(); }
                }, (timeoutSec + 20) * 1000, ct);
            }
            catch (OperationCanceledException) { throw; }
            catch (Exception ex) { return ToolRunner.Error("摄像头采集失败：" + ex.Message); }
        }

        private static ToolOutput GrabFrame(IMFMediaSource src, string name, int device, string fmtName, string mime, int timeoutSec, CancellationToken ct)
        {
            IMFSourceReader reader;
            int hr = MFCreateSourceReaderFromMediaSource(src, IntPtr.Zero, out reader);
            if (hr < 0) return ToolRunner.Error("MFCreateSourceReaderFromMediaSource 失败：0x" + hr.ToString("X8"));
            try
            {
                IMFMediaType mt;
                hr = MFCreateMediaType(out mt);
                if (hr < 0) return ToolRunner.Error("MFCreateMediaType 失败：0x" + hr.ToString("X8"));
                try
                {
                    mt.SetGUID(ref MF_MT_MAJOR_TYPE, ref MFMediaType_Video);
                    mt.SetGUID(ref MF_MT_SUBTYPE, ref MFVideoFormat_RGB32);
                    hr = reader.SetCurrentMediaType(MF_SOURCE_READER_FIRST_VIDEO_STREAM, IntPtr.Zero, mt);
                    if (hr < 0) return ToolRunner.Error("摄像头不支持 RGB32 输出（SetCurrentMediaType 0x" + hr.ToString("X8") + "）");
                }
                finally { Release(mt); }

                int w = 0, h = 0;
                IMFMediaType cur;
                hr = reader.GetCurrentMediaType(MF_SOURCE_READER_FIRST_VIDEO_STREAM, out cur);
                if (hr >= 0 && cur != null)
                {
                    ulong packed;
                    if (cur.GetUINT64(ref MF_MT_FRAME_SIZE, out packed) >= 0) FrameSizeOf(packed, out w, out h);
                    Release(cur);
                }
                if (w <= 0 || h <= 0) return ToolRunner.Error("摄像头没给出画面尺寸（MF_MT_FRAME_SIZE）");

                IMFSample sample = null;
                var deadline = DateTime.UtcNow.AddSeconds(timeoutSec);
                while (DateTime.UtcNow < deadline)
                {
                    if (ct.IsCancellationRequested) throw new OperationCanceledException(ct);
                    uint si, flags;
                    long ts;
                    hr = reader.ReadSample(MF_SOURCE_READER_FIRST_VIDEO_STREAM, 0, out si, out flags, out ts, out sample);
                    if (hr < 0) return ToolRunner.Error("ReadSample 失败：0x" + hr.ToString("X8"));
                    if (sample != null) break;
                }
                if (sample == null) return ToolRunner.Error("等 " + timeoutSec + " 秒没拿到摄像头画面");

                try
                {
                    IMFMediaBuffer buf;
                    hr = sample.ConvertToContiguousBuffer(out buf);
                    if (hr < 0) return ToolRunner.Error("ConvertToContiguousBuffer 失败：0x" + hr.ToString("X8"));
                    try
                    {
                        IntPtr bits;
                        uint maxLen, curLen;
                        hr = buf.Lock(out bits, out maxLen, out curLen);
                        if (hr < 0) return ToolRunner.Error("IMFMediaBuffer.Lock 失败：0x" + hr.ToString("X8"));
                        byte[] raw;
                        try
                        {
                            int stride = w * 4;
                            int need = stride * h;
                            if ((long)curLen < need)
                                return ToolRunner.Error("摄像头帧缓冲只有 " + curLen + " 字节，小于 " + w + "x" + h + " 需要的 " + need + " 字节（没拿到完整画面）");
                            raw = new byte[need];
                            Marshal.Copy(bits, raw, 0, need);
                        }
                        finally { buf.Unlock(); }

                        byte[] outBytes;
                        var gch = GCHandle.Alloc(raw, GCHandleType.Pinned);
                        try
                        {
                            using (var bmp = new Bitmap(w, h, w * 4, PixelFormat.Format32bppRgb, gch.AddrOfPinnedObject()))
                            using (var ms = new MemoryStream())
                            {
                                bmp.Save(ms, fmtName == "jpg" ? ImageFormat.Jpeg : ImageFormat.Png);
                                outBytes = ms.ToArray();
                            }
                        }
                        finally { gch.Free(); }

                        if (outBytes.Length > MaxBytes)
                            return ToolRunner.Error("摄像头画面超过 15MB（" + outBytes.Length + " 字节）；换 format jpg 再试");

                        return new ToolOutput
                        {
                            Text = "已拍到：" + (name.Length > 0 ? "《" + name + "》" : "摄像头 " + device) + "，" + w + "x" + h + "，" + fmtName + "，" + outBytes.Length + " 字节",
                            ImageDataUrl = "data:" + mime + ";base64," + Convert.ToBase64String(outBytes)
                        };
                    }
                    finally { Release(buf); }
                }
                finally { Release(sample); }
            }
            finally { Release(reader); }
        }

        /// <summary>MF_MT_FRAME_SIZE（UINT64：高 32 位宽、低 32 位高）拆开（#317）。</summary>
        public static void FrameSizeOf(ulong packed, out int width, out int height)
        {
            width = (int)(packed >> 32);
            height = (int)(packed & 0xFFFFFFFF);
        }

        /// <summary>format 名 → 名字与 MIME（#317）。</summary>
        public static bool TryFormat(string text, out string name, out string mime)
        {
            var f = (text ?? "png").Trim().ToLowerInvariant();
            name = f;
            mime = null;
            if (f == "png") { mime = "image/png"; return true; }
            if (f == "jpg" || f == "jpeg") { name = "jpg"; mime = "image/jpeg"; return true; }
            return false;
        }

        private static string ActivateName(IMFActivate act)
        {
            string name;
            uint len;
            if (act.GetAllocatedString(ref MF_DEVSOURCE_ATTRIBUTE_FRIENDLY_NAME, out name, out len) >= 0 && name != null) return name;
            return "";
        }

        private static IMFMediaSource ActivateSource(IMFActivate act)
        {
            Guid iid = typeof(IMFMediaSource).GUID;
            IntPtr p;
            int hr = act.ActivateObject(ref iid, out p);
            if (hr < 0) throw new InvalidOperationException("IMFActivate.ActivateObject 失败：0x" + hr.ToString("X8"));
            try { return (IMFMediaSource)Marshal.GetObjectForIUnknown(p); }
            finally { Marshal.Release(p); }
        }

        private static void Release(object o)
        {
            try { if (o != null && Marshal.IsComObject(o)) Marshal.ReleaseComObject(o); } catch { }
        }

        /// <summary>Media Foundation 调用放一根工作者线程，带超时并响应取消——取消或超时都只让调用方不再等，后台线程仍会跑完并继续持有摄像头（不要立即重试，等它结束）（#317）。</summary>
        private static T RunWorker<T>(Func<T> body, int timeoutMs, CancellationToken ct)
        {
            T result = default(T);
            Exception error = null;
            var t = new Thread(() =>
            {
                try { result = body(); }
                catch (Exception ex) { error = ex; }
            });
            t.IsBackground = true;
            t.Start();
            var deadline = DateTime.UtcNow.AddMilliseconds(timeoutMs);
            while (!t.Join(100))
            {
                if (ct.IsCancellationRequested) throw new OperationCanceledException(ct);
                if (DateTime.UtcNow > deadline) throw new TimeoutException("摄像头操作超过 " + (timeoutMs / 1000) + " 秒没完成");
            }
            if (error != null) ExceptionDispatchInfo.Capture(error).Throw();
            return result;
        }

        // ---- Media Foundation P/Invoke ----

        [DllImport("mfplat.dll", ExactSpelling = true, PreserveSig = true)]
        private static extern int MFStartup(uint version, uint flags);

        [DllImport("mfplat.dll", ExactSpelling = true, PreserveSig = true)]
        private static extern int MFShutdown();

        [DllImport("mfplat.dll", ExactSpelling = true, PreserveSig = true)]
        private static extern int MFCreateAttributes(out IMFAttributes ppMFAttributes, uint cInitialSize);

        // MFEnumDeviceSources 在 mf.dll（mfplat.dll 没有）；#317 实查导出表
        [DllImport("mf.dll", ExactSpelling = true, PreserveSig = true)]
        private static extern int MFEnumDeviceSources(IMFAttributes pAttributes, out IntPtr ppDevices, out uint pcDevices);

        // MFCreateSourceReaderFromMediaSource 在 mfreadwrite.dll（mfplat.dll 没有）；#317 实查导出表
        [DllImport("mfreadwrite.dll", ExactSpelling = true, PreserveSig = true)]
        private static extern int MFCreateSourceReaderFromMediaSource(IMFMediaSource pMediaSource, IntPtr pAttributes, out IMFSourceReader ppSourceReader);

        [DllImport("mfplat.dll", ExactSpelling = true, PreserveSig = true)]
        private static extern int MFCreateMediaType(out IMFMediaType ppMFType);

        // ---- Media Foundation COM 接口（vtable 顺序按 mfobjects.h / mfreadwrite.h）

        [ComImport, Guid("2cd2d921-c447-44a7-a13c-4adabfc247e3"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        private interface IMFAttributes
        {
            [PreserveSig] int GetItem(ref Guid guidKey, IntPtr pValue);
            [PreserveSig] int GetItemType(ref Guid guidKey, out int pType);
            [PreserveSig] int CompareItem(ref Guid guidKey, IntPtr value, out bool pbResult);
            [PreserveSig] int Compare(IMFAttributes pTheirs, int matchType, out bool pbResult);
            [PreserveSig] int GetUINT32(ref Guid guidKey, out uint punValue);
            [PreserveSig] int GetUINT64(ref Guid guidKey, out ulong punValue);
            [PreserveSig] int GetDouble(ref Guid guidKey, out double pfValue);
            [PreserveSig] int GetGUID(ref Guid guidKey, out Guid pguidValue);
            [PreserveSig] int GetStringLength(ref Guid guidKey, out uint pcchLength);
            [PreserveSig] int GetString(ref Guid guidKey, [Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pwszValue, uint cchBufSize, out uint pcchLength);
            [PreserveSig] int GetAllocatedString(ref Guid guidKey, [MarshalAs(UnmanagedType.LPWStr)] out string ppwszValue, out uint pcchLength);
            [PreserveSig] int GetBlobSize(ref Guid guidKey, out uint pcbBlobSize);
            [PreserveSig] int GetBlob(ref Guid guidKey, IntPtr pBuf, uint cbBufSize, out uint pcbBlobSize);
            [PreserveSig] int GetAllocatedBlob(ref Guid guidKey, out IntPtr ppBuf, out uint pcbSize);
            [PreserveSig] int GetUnknown(ref Guid guidKey, ref Guid riid, out IntPtr ppv);
            [PreserveSig] int SetItem(ref Guid guidKey, IntPtr value);
            [PreserveSig] int DeleteItem(ref Guid guidKey);
            [PreserveSig] int DeleteAllItems();
            [PreserveSig] int SetUINT32(ref Guid guidKey, uint unValue);
            [PreserveSig] int SetUINT64(ref Guid guidKey, ulong unValue);
            [PreserveSig] int SetDouble(ref Guid guidKey, double fValue);
            [PreserveSig] int SetGUID(ref Guid guidKey, ref Guid guidValue);
            [PreserveSig] int SetString(ref Guid guidKey, [MarshalAs(UnmanagedType.LPWStr)] string wszValue);
            [PreserveSig] int SetBlob(ref Guid guidKey, IntPtr pBuf, uint cbBufSize);
            [PreserveSig] int SetUnknown(ref Guid guidKey, [MarshalAs(UnmanagedType.IUnknown)] object pUnknown);
            [PreserveSig] int LockStore();
            [PreserveSig] int UnlockStore();
            [PreserveSig] int GetCount(out uint pcItems);
            [PreserveSig] int GetItemByIndex(uint unIndex, out Guid pguidKey, IntPtr pValue);
            [PreserveSig] int CopyAllItems(IMFAttributes pDest);
        }

        [ComImport, Guid("7fee9e9a-4a89-47a6-899c-b6a53a70fb67"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        private interface IMFActivate : IMFAttributes
        {
            [PreserveSig] int ActivateObject(ref Guid riid, out IntPtr ppv);
            [PreserveSig] int DetachObject();
            [PreserveSig] int ShutdownObject();
        }

        [ComImport, Guid("44ae0fa8-ea31-4109-8d2e-4cae4997c555"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        private interface IMFMediaType : IMFAttributes
        {
        }

        [ComImport, Guid("279a808d-aec7-40c8-9c6b-a6b492c78a66"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        private interface IMFMediaSource
        {
        }

        [ComImport, Guid("70ae66f2-c809-4e4f-8915-bdcb406b7993"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        private interface IMFSourceReader
        {
            [PreserveSig] int GetStreamSelection(uint dwStreamIndex, [MarshalAs(UnmanagedType.Bool)] out bool pfSelected);
            [PreserveSig] int SetStreamSelection(uint dwStreamIndex, [MarshalAs(UnmanagedType.Bool)] bool fSelected);
            [PreserveSig] int GetNativeMediaType(uint dwStreamIndex, uint dwMediaTypeIndex, out IMFMediaType ppMediaType);
            [PreserveSig] int GetCurrentMediaType(uint dwStreamIndex, out IMFMediaType ppMediaType);
            [PreserveSig] int SetCurrentMediaType(uint dwStreamIndex, IntPtr pdwReserved, IMFMediaType pMediaType);
            [PreserveSig] int SetCurrentPosition(ref Guid guidTimeFormat, IntPtr pvarPosition);
            [PreserveSig] int ReadSample(uint dwReaderStreamIndex, uint dwControlFlags, out uint pdwActualStreamIndex, out uint pdwStreamFlags, out long pllTimestamp, out IMFSample ppSample);
            [PreserveSig] int Flush(uint dwStreamIndex);
            [PreserveSig] int GetServiceForStream(uint dwStreamIndex, ref Guid guidService, ref Guid riid, out IntPtr ppvObject);
            [PreserveSig] int GetPresentationAttribute(uint dwStreamIndex, ref Guid guidAttribute, IntPtr pvarAttribute);
        }

        [ComImport, Guid("c40a00f2-b93a-4d80-ae8c-5a1c634f58e4"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        private interface IMFSample : IMFAttributes
        {
            [PreserveSig] int GetSampleFlags(out uint pdwSampleFlags);
            [PreserveSig] int SetSampleFlags(uint dwSampleFlags);
            [PreserveSig] int GetSampleTime(out long phnsSampleTime);
            [PreserveSig] int SetSampleTime(long hnsSampleTime);
            [PreserveSig] int GetSampleDuration(out long phnsSampleDuration);
            [PreserveSig] int SetSampleDuration(long hnsSampleDuration);
            [PreserveSig] int GetBufferCount(out uint pdwBufferCount);
            [PreserveSig] int GetBufferByIndex(uint dwIndex, out IMFMediaBuffer ppBuffer);
            [PreserveSig] int ConvertToContiguousBuffer(out IMFMediaBuffer ppBuffer);
            [PreserveSig] int AddBuffer(IMFMediaBuffer pBuffer);
            [PreserveSig] int RemoveBufferByIndex(uint dwIndex);
            [PreserveSig] int RemoveAllBuffers();
            [PreserveSig] int GetTotalLength(out uint pcbTotalLength);
            [PreserveSig] int CopyToBuffer(IMFMediaBuffer pBuffer);
        }

        [ComImport, Guid("045fa593-8799-42b8-bc8d-8968c6453507"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        private interface IMFMediaBuffer
        {
            [PreserveSig] int Lock(out IntPtr ppbBuffer, out uint pcbMaxLength, out uint pcbCurrentLength);
            [PreserveSig] int Unlock();
            [PreserveSig] int GetCurrentLength(out uint pcbCurrentLength);
            [PreserveSig] int SetCurrentLength(uint cbCurrentLength);
            [PreserveSig] int GetMaxLength(out uint pcbMaxLength);
        }
    }
}
