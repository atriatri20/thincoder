# 2026-12-17 · sidebar-scanner
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「应该把windows的扫描仪接口接进sidebar」。
> 台账 = #316「sidebar-scanner」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 6a3829a3906f4b52834fe5660a8ccc1f30ca9f69
- **用户要求**：用户 2026-12-17「应该把windows的扫描仪接口接进sidebar」。
- **现状（已读）**：侧栏七件工具（`read_file`/`write_file`/`run_command`/`read_image`/`screen_capture`/`desktop_control`/`music_play`）没有扫描仪入口；本机 `C:\Windows\System32\wiaaut.dll` 在、`New-Object -ComObject WIA.DeviceManager` 能建、`DeviceInfos.Count = 0`（当前没连扫描仪）。
- **本批判据**：拿 Windows 图像采集（WIA）做 `scanner_scan`：`devices` 枚举扫描仪；`scan` 连接 → `Item.Transfer(FormatID)` → `SaveFile` → `ImageDataUrl`：`dpi`（WIA_IPA_XRES/YRES 6147/6148）、`color`（WIA_IPA_DATATYPE 6146：1 color / 2 gray / 4 bw）、`format`（PNG `{B96B3CAF-0728-11D3-9D7B-0000F81EF32E}` / JPEG `{B96B3CAE-…}`）。
- **库外 = 已查**：WIA FormatID 常量（MS Learn wiaaut FormatID）→ wiaFormatPNG / wiaFormatJPEG GUID relevant；WIA_IPA_DATATYPE 常量值（query「WIA_IPA_DATATYPE 6146 WIA_DATA_COLOR WIA_DATA_GRAYSCALE WIA_DATA_THRESHOLD values 1 2 4 wiadef.h」→ mingw-w64 wiadef.h：WIA_DATA_THRESHOLD=0 / WIA_DATA_DITHER=1 / WIA_DATA_GRAYSCALE=2 / WIA_DATA_COLOR=3 / WIA_DATA_COLOR_THRESHOLD=4 / WIA_DATA_COLOR_DITHER=5，relevant；MS Learn WIA_IPA_DATATYPE 只列常量名、指向 wiadef.h）——据此把初稿的 1/2/4 改成 3/2/0；WIA 属性 ID 6146/6147/6148（社区样例）。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：让 AI 能把纸面扫进侧栏（WIA 是 Windows 自带的扫描仪接口，不需要额外装驱动包）。

**本批条目**
- 新 `Agent/ScannerTool.cs`：`Run(args, ctx)` → `devices` ∥ `scan`（默认 scan）；`devices` 走 `Type.GetTypeFromProgID("WIA.DeviceManager")` → `DeviceInfos` 逐项读 Name/DeviceID；`scan`：`Connect()` → `Items.Item(1)` → 设 6146/6147/6148 → `item.Transfer(guid)` → `ImageFile.SaveFile(tmp)` → 读 bytes → `ToolOutput.ImageDataUrl`（与 `screen_capture` 同一条图片管线），临时文件删掉；整套调用放 STA 线程 + 超时；`scan` 走视觉门（未启用视觉本地拒），`devices` 纯文本不限；`TryDatatype`/`TryFormat` 纯函数。
- `Agent/ToolCatalog.cs`：第 8 件 `scanner_scan`（action/device/dpi/color/format）；注释 七件→八件。
- `Agent/ToolRunner.cs`：`ExecuteAsync` 加 case；`Summarize` 加扫描分支；注释 七件→八件。`IsVisionGated` 不加（gate 在 `ScannerTool.Run` 内只对 `scan` 判）。
- `Agent/AgentLoop.Session.cs`：系统提示加扫描。
- `thincoder-sidebar.csproj`：加 `<Reference Include="Microsoft.CSharp" />`（`dynamic` late-binding 需要）。
- `SelfTest.cs`：`catalog.seven` → `catalog.eight`；`TestScanner`：`scanner.color.*`、`scanner.format.*`。
- 文档：需求 S-38 + §1 首版能力 + §3 约定；设计 §4 加「扫描」条。

**关键决策**：用 late-bound COM（`dynamic` + `Type.GetTypeFromProgID`）而不是加 COM 引用（`wiaaut.dll` 系统自带，不必再分发 interop）；STA 线程 + 超时（WIA 是 COM）；`devices` 不受视觉门限、`scan` 走视觉门。

**验收对照**：build 0 error；selftest all passed；doc_check PASS；反射真机：`devices` →「WIA 扫描仪：0 台…」；`scan`（未启视觉）→ 视觉门拒；`scan`（启视觉）→ 无扫描仪可读错。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Agent/ScannerTool.cs | 新建 ~200 行 |
| thincoder-sidebar/Agent/ToolCatalog.cs | — |
| thincoder-sidebar/Agent/ToolRunner.cs | — |
| thincoder-sidebar/Agent/AgentLoop.Session.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
| thincoder-sidebar/thincoder-sidebar.csproj | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `thincoder-sidebar/Agent/ScannerTool.cs` `TryDatatype`「datatype = 1 / 2 / 4」∥ `docs/sidebar/design/PROJECT.md` §4 扫描条「color=1/gray=2/bw=4」；批档 §1「库外 = 已查」只到「WIA 属性 ID 6146/6147/6148（社区样例）」；批档 §2 验收对照只有 devices=0 ∥ 视觉门 |
| 2 | 🟡 | New | `thincoder-sidebar/Agent/ScannerTool.cs` `Scan` 无尺寸上限 ∥ `thincoder-sidebar/Agent/ImageTools.cs`「图片超过 15MB」「屏捕 PNG 超过 15MB」；`thincoder-sidebar/Agent/ImageStore.cs` `Materialize` |
| 3 | 🔵 | New | `docs/sidebar/design/PROJECT.md` §4「工具（v1 七件）」「视觉门：三件图像相关工具都要求模型能看图」；`docs/sidebar/requirements/PROJECT.md` §3「勾了才允许调这三个读图类工具」 |
| 4 | 🔵 | New | `thincoder-sidebar/Agent/ScannerTool.cs` `PngGuid` 上注「WIA FormatID（wiaut — FormatID Constants）」 |
| 5 | 🔵 | New | `thincoder-sidebar/Agent/ScannerTool.cs` `RunSta` 不接 `CancellationToken` ∥ `thincoder-sidebar/Agent/ToolRunner.cs` `RunCommandAsync` 的 `ct.IsCancellationRequested` |

VERDICT: changes-required

计数：🔴 0 · 🟡 2（#1 必须修 · #2 可选）· 🔵 3 · 共 5 条

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | `ScannerTool.TryDatatype` 现映 color→3 / gray→2 / bw→0 ∥ design §4「`WIA_DATA_COLOR`=3 / `WIA_DATA_GRAYSCALE`=2 / `WIA_DATA_THRESHOLD`（1 位黑白）=0；见 `wiadef.h` 与 MS Learn WIA_IPA_DATATYPE」 ∥ 批档 §1「库外 = 已查」已带 query 与 wiadef.h 的取值表 |
| 2 | 🟡 | Fixed | `ScannerTool.MaxBytes` ＋「扫描图超过 15MB（」∥ design §4「图 >15MB 拒、提示降 dpi / 换 jpg」 |
| 3 | 🔵 | Fixed | design §4「工具（v1 八件）」；design §4 视觉门与 requirements §3 都列四件「`read_image`、`screen_capture`、`desktop_control`、`scanner_scan` 的 `scan`；`devices` 是纯文本不限」 |
| 4 | 🔵 | Fixed | `ScannerTool.PngGuid` 上注「WIA FormatID（wiaaut — FormatID Constants）」 |
| 5 | 🔵 | Fixed | `ScannerTool.RunSta` 接 `CancellationToken`：「if (ct.IsCancellationRequested) throw new OperationCanceledException(ct);」 |
| 6 | 🔵 | New | `ScannerTool.RunSta`「if (ct.IsCancellationRequested) throw new OperationCanceledException(ct);」——取消只打断调用方的等待，STA 线程上的 WIA 调用（设备与临时文件）仍在后台跑到完成或进程退出 |
| 7 | 🔵 | New | `ToolRunner.ExecuteAsync` 注释「// 视觉门：三件图像相关工具在默认（未勾「本模型支持图像输入」）时本地显式拒、不发带图请求。」与 design §4 视觉门的四件（含 `scanner_scan` 的 `scan`）不一致 |

计数：🔴 0 · 🟡 0 · 🔵 2 · 共 2 条

VERDICT: pass

## §4 用户批准（主 agent）

- 用户 2026-12-17「应该把windows的扫描仪接口接进sidebar」。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（主 agent）**
- 新 `Agent/ScannerTool.cs`：`Run(args, ctx, ct)` → `devices` ∥ `scan`（默认 scan）；WIA late-bound COM（`Type.GetTypeFromProgID("WIA.DeviceManager")` + `dynamic`），整套调用在 STA 线程 + 超时 + 响应取消；`devices` 逐项读 Name/DeviceID；`scan`：`Connect()` → `Items.Item(1)` → 设 6146（`WIA_DATA_COLOR`=3 / `WIA_DATA_GRAYSCALE`=2 / `WIA_DATA_THRESHOLD`=0）/ 6147 / 6148 → `Item.Transfer(FormatID)`（PNG `{B96B3CAF-…}` ∥ JPEG `{B96B3CAE-…}`）→ `ImageFile.SaveFile(tmp)` → 读 bytes（>15MB 拒）→ `ToolOutput.ImageDataUrl`，临时文件删掉；`scan` 走视觉门（未启用视觉本地拒），`devices` 纯文本不限；`TryDatatype`/`TryFormat` 纯函数。
- `Agent/ToolCatalog.cs`：第 8 件 `scanner_scan`；注释 七件→八件。
- `Agent/ToolRunner.cs`：`ExecuteAsync` 加 case（传 `ct`）；`Summarize` 加扫描分支；注释 七件→八件、视觉门注释补上 scanner_scan。
- `Agent/AgentLoop.Session.cs`：系统提示加扫描。
- `thincoder-sidebar.csproj`：加 `<Reference Include="Microsoft.CSharp" />`（`dynamic` 需要）。
- `SelfTest.cs`：`catalog.eight`；`TestScanner`（`scanner.color.*` 3/2/0、`scanner.format.*`）。
- 文档：需求 S-38 + §1 首版能力 + §3 约定 + 视觉门句；设计 §4 扫描条、工具数八件、视觉门句。
- 评审 2 轮：轮 1 changes-required（2🟡 + 3🔵：datatype 数值来源 / 15MB 上限 / 计数 / 笔误 / CancellationToken）→ 全修；轮 2 pass（另修 2 条可选 🔵：RunSta 取消注释、视觉门注释）。

## §6 验证与收口（父代理）

**验证与收口**
- `dotnet build`：0 warning / 0 error；`--selftest` all passed；`doc_check(mode=gate)` PASS。
- 真机反射（当前构建）：`devices` →「WIA 扫描仪：0 台（没连扫描仪；接上后由 Windows 自带的 WIA 驱动提供）…」；`scan`（未启视觉）→「错误：未启用视觉：…请直接告诉用户看不到，不要猜测或描述扫描内容。」；`scan`（启视觉、无扫描仪）→「错误：没找到 WIA 扫描仪（WIA.DeviceManager.DeviceInfos = 0）」；`color=sepia` →「错误：color 应是 color | gray | bw」；`dpi=9999` →「错误：dpi 应在 50–1200（默认 200）」。
- 未做 / unverified（如实）：本机 `DeviceInfos.Count = 0`（没连扫描仪），`scan` 的 `Connect`/`Transfer`/`SaveFile` 链路与 `WIA_IPA_DATATYPE`/XRES/YRES 写入未在真机上跑过；`wiadef.h` 常量取自 mingw-w64 头文件与 MS Learn WIA_IPA_DATATYPE（本机无 SDK 头文件）。
