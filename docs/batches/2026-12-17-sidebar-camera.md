# 2026-12-17 · sidebar-camera
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「摄像头呢？我觉得也可以接。」。
> 台账 = #317「sidebar-camera」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = c2e5d2d38199bbb56c1cbca433a78cbfcbca06ea
- **用户要求**：用户 2026-12-17「摄像头呢？我觉得也可以接。」
- **现状（已读）**：侧栏八件工具（#316 后）；本机 `Get-PnpDevice` / `Win32_PnPEntity` 无 Camera/Image 设备（没接摄像头）；`mfplat.dll` / `mfreadwrite.dll` / `mf.dll` 在 System32。
- **本批判据**：用 Media Foundation（`MFEnumDeviceSources` + `IMFSourceReader.ReadSample`）做 `camera_capture`：`devices` 列摄像头；`capture` 拍一帧（RGB32）→ Bitmap → PNG/JPEG → `ImageDataUrl`；`device`（默认 0）、`timeout`（默认 5 秒）、`format`（png|jpg）；`capture` 走视觉门、`devices` 纯文本。
- **库外 = 已查**：MS Learn「audio-video-capture-in-media-foundation」（`MFCreateAttributes` → `MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE` = `MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_GUID`）relevant；codeofview「Camera Capture (Windows)」（`MFEnumDeviceSources` → `IMFMediaSource` → `IMFSourceReader` → `SetCurrentMediaType` → `ReadSample` → `Lock` 缓冲区）relevant；GUID `8AC3587A-4AE7-42D8-99E0-0A6013EEF90F`（alax.info）relevant。
- **本机导出表实查（LoadLibrary+GetProcAddress）**：`mfplat.dll` 有 `MFStartup` / `MFShutdown` / `MFCreateAttributes` / `MFCreateMediaType`，无 `MFEnumDeviceSources` / `MFCreateSourceReaderFromMediaSource`；`MFEnumDeviceSources` 在 `mf.dll`，`MFCreateSourceReaderFromMediaSource` 在 `mfreadwrite.dll`。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：让 AI 能打开摄像头拍一帧（看眼前的东西）；Media Foundation 是 Windows 自带的摄像头接口，不需额外装驱动包。

**本批条目**
- 新 `Agent/CameraTool.cs`：`Run(args, ctx, ct)` → `devices` ∥ `capture`（默认 capture）；Media Foundation COM interop（`[ComImport]` 接口声明 + `mfplat.dll` P/Invoke：`MFStartup` / `MFCreateAttributes` / `MFEnumDeviceSources` / `MFCreateSourceReaderFromMediaSource` / `MFCreateMediaType`）；`devices` 逐项 `GetAllocatedString(FRIENDLY_NAME)`；`capture`：`IMFActivate.ActivateObject(IMFMediaSource)` → `MFCreateSourceReaderFromMediaSource` → 设输出 `MFVideoFormat_RGB32` → `GetCurrentMediaType` 读 `MF_MT_FRAME_SIZE`（高 32 宽 / 低 32 高）→ `ReadSample` 循环（带 `timeout`、取消）→ `ConvertToContiguousBuffer` → `Lock` 拷 bytes → `Bitmap(w,h,w*4,Format32bppRgb)` → PNG/JPEG → `ToolOutput.ImageDataUrl`（>15MB 拒）；整段在工作者线程 + 超时 + 取消；`capture` 走视觉门，`devices` 纯文本；`TryFormat`/`FrameSizeOf` 纯函数。
- `Agent/ToolCatalog.cs`：第 9 件 `camera_capture`；注释 八件→九件。
- `Agent/ToolRunner.cs`：`ExecuteAsync` 加 case（传 `ct`）；`Summarize` 加摄像头分支；注释 八件→九件、视觉门注释补 camera_capture 的 capture。
- `Agent/AgentLoop.Session.cs`：系统提示加摄像头。
- `SelfTest.cs`：`catalog.nine`；`TestCamera`（`camera.format.*` / `camera.size.*`）。
- 文档：需求 S-39 + §1 首版能力 + §3 约定 + 视觉门句；设计 §4 摄像头条、工具数九件、视觉门句。

**关键决策**：Media Foundation COM interop（[ComImport] 接口 + P/Invoke，不用 COM 引用）；输出请求 RGB32（`MFVideoFormat_RGB32`，`{00000016-…}`）；`capture` 走视觉门、`devices` 纯文本；同 `scanner_scan` 一样在工作者线程 + 超时 + 取消。

**验收对照**：build 0 error；selftest all passed；doc_check PASS；反射真机：`devices` →「摄像头：0 个…」；`capture`（未启视觉）→ 视觉门拒；`capture`（启视觉、无摄像头）→ 可读错；`format`/`timeout` 越界 → 可读错。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Agent/CameraTool.cs | 新建 ~350 行 |
| thincoder-sidebar/Agent/ToolCatalog.cs | — |
| thincoder-sidebar/Agent/ToolRunner.cs | — |
| thincoder-sidebar/Agent/AgentLoop.Session.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `CameraTool.cs`：`MFEnumDeviceSources` / `MFCreateSourceReaderFromMediaSource` 的 `[DllImport("mfplat.dll", ExactSpelling = true, PreserveSig = true)]`；本机 System32 导出表：mfplat.dll 无这两符号，`MFEnumDeviceSources` 在 mf.dll，`MFCreateSourceReaderFromMediaSource` 在 mfreadwrite.dll；设计 §4「摄像头（#317）」同错 |
| 2 | 🔵 | New | `CameraTool.cs` `GrabFrame`：`int copy = Math.Min(need, (int)Math.Min(curLen, (uint)need));` → `Marshal.Copy(bits, raw, 0, copy);`，`curLen < need` 时余量保持 0 仍按成功返回 |
| 3 | 🔵 | New | `CameraTool.cs` `RunWorker`：`Media Foundation 调用放一根工作者线程，带超时并响应取消——取消只让调用方不再等` —— 超时路径同样留下持有设备的后台线程，注释未覆盖 |

VERDICT: changes-required
计数：🔴 1 · 🟡 0 · 🔵 2

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | `CameraTool.cs` P/Invoke：`private static extern int MFEnumDeviceSources(IMFAttributes pAttributes, out IntPtr ppDevices, out uint pcDevices);` 现标 `[DllImport("mf.dll", ExactSpelling = true, PreserveSig = true)]`；`private static extern int MFCreateSourceReaderFromMediaSource(IMFMediaSource pMediaSource, IntPtr pAttributes, out IMFSourceReader ppSourceReader);` 现标 `[DllImport("mfreadwrite.dll", ExactSpelling = true, PreserveSig = true)]`；设计 §4「摄像头（#317）」已按函数分列 `mf.dll` / `mfreadwrite.dll` |
| 2 | 🔵 | Fixed | `CameraTool.cs` `GrabFrame`：`if ((long)curLen < need)` → `return ToolRunner.Error("摄像头帧缓冲只有 " + curLen + " 字节，小于 " + w + "x" + h + " 需要的 " + need + " 字节（没拿到完整画面）");`，随后 `Marshal.Copy(bits, raw, 0, need);`；设计 §4「摄像头（#317）」写明「`curLen` 小于 `w*4*h` 就报错，不静默补零」 |
| 3 | 🔵 | Fixed | `CameraTool.cs` `RunWorker` summary：「Media Foundation 调用放一根工作者线程，带超时并响应取消——取消或超时都只让调用方不再等，后台线程仍会跑完并继续持有摄像头（不要立即重试，等它结束）（#317）。」 |

VERDICT: pass
计数：🔴 0 · 🟡 0 · 🔵 0

## §4 用户批准（主 agent）

- 用户 2026-12-17「摄像头呢？我觉得也可以接。」。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（主 agent）**
- 新 `Agent/CameraTool.cs`：`Run(args, ctx, ct)` → `devices` ∥ `capture`（默认 capture）；Media Foundation COM interop（`[ComImport]` 接口声明 + P/Invoke：`mfplat.dll` 的 `MFStartup`/`MFShutdown`/`MFCreateAttributes`/`MFCreateMediaType`、`mf.dll` 的 `MFEnumDeviceSources`、`mfreadwrite.dll` 的 `MFCreateSourceReaderFromMediaSource`）；`devices` 逐项 `GetAllocatedString(FRIENDLY_NAME)`；`capture`：`ActivateObject(IMFMediaSource)` → `MFCreateSourceReaderFromMediaSource` → 输出 `MFVideoFormat_RGB32` → `MF_MT_FRAME_SIZE` → `ReadSample`（`timeout` 秒）→ `ConvertToContiguousBuffer` → `Lock`（`curLen < w*4*h` 报错）→ `Bitmap` → PNG/JPEG → `ImageDataUrl`（>15MB 拒）；工作者线程 + 超时 + 取消；`capture` 走视觉门；`TryFormat`/`FrameSizeOf` 纯函数。
- `Agent/ToolCatalog.cs`：第 9 件 `camera_capture`；注释 八件→九件。
- `Agent/ToolRunner.cs`：`ExecuteAsync` 加 case；`Summarize` 加摄像头分支；注释 九件/视觉门。
- `Agent/AgentLoop.Session.cs`：系统提示加摄像头。
- `SelfTest.cs`：`catalog.nine`；`TestCamera`（`camera.format.*`、`camera.size.split`）。
- 文档：需求 S-39 + §1 首版能力 + §3 约定 + 视觉门句；设计 §4 摄像头条、九件、视觉门句。
- 评审 2 轮：轮 1 changes-required（🔴 两个 P/Invoke DLL 错归属（导出表实查后改 mf.dll / mfreadwrite.dll）；🔵 帧缓冲短于预期报错；🔵 RunWorker 超时注释）→ 全修；轮 2 pass。

## §6 验证与收口（父代理）

**验证与收口**
- `dotnet build`：0 warning / 0 error；`--selftest` all passed；`doc_check(mode=gate)` PASS。
- 导出表实查（LoadLibrary+GetProcAddress）：`mfplat.dll` 有 `MFStartup`/`MFShutdown`/`MFCreateAttributes`/`MFCreateMediaType`、无 `MFEnumDeviceSources`/`MFCreateSourceReaderFromMediaSource`；前者在 `mf.dll`，后者在 `mfreadwrite.dll`。
- 真机反射（当前构建）：`devices` →「摄像头：0 个（没接摄像头）…」；`capture`（未启视觉）→「错误：未启用视觉：…请直接告诉用户看不到，不要猜测或描述画面内容。」；`capture`（启视觉、无摄像头）→「错误：没有找到摄像头（MFEnumDeviceSources = 0）」；`format=bmp` →「错误：format 应是 png | jpg」；`timeout=99` →「错误：timeout 应在 1–30 秒（默认 5）」。
- 未做 / unverified（如实）：本机无摄像头（`Win32_PnPEntity` 无 Camera/Image 设备），`capture` 的 `ActivateObject` / `SetCurrentMediaType` / `ReadSample` / 帧转换未在真机上跑过；RGB32 缓冲的排列（BGRX、正向行序）未在真机上验证。
