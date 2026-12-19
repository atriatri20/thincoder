# Sidebar 总体设计

> 需求 = `docs/sidebar/requirements/PROJECT.md`。
> 相邻：`docs/core/design/CONFIG.md`（配置源与只读子集）、`docs/core/design/PROVIDER.md`（渠道形制）。

## 1. 架构

单进程：WPF（.NET Framework 4.8，STA 主线程）承载窗口与 AppBar；同一进程内的 .NET agent 做模型调用与工具执行；界面住在 WebView2 里。

不依赖 Node 运行时，不引 Rust；与 `@thincoder/core` 零共用代码，唯一接口是只读的共享 `config.json`。

```text
WPF 主线程（STA）
  ├─ Window + AppBar（SHAppBarMessage）
  ├─ WebView2（UI 与控制桥）
  └─ Agent（async/await，向外打 SSE）
```

## 2. 窗口与 AppBar

- 窗口：WPF 无边框窗口（`WindowStyle=None`、`ResizeMode=NoResize`），贴主屏右侧；宽度可拖（280–720 DIP，默认 400），左边缘 6 DIP 拖拽热点（桥消息驱动，停手时落盘）；可收起成 ~28 DIP 窄条（只留「展开」钮）；宽度与收起态写 `sidebar-state.json`。
- 拖宽的做法：拖拽中只 `SetWindowPos` 预览（左缘 = 右缘 − 宽），不碰 `SHAppBarMessage`；松手才 `ABM_QUERYPOS` → `ABM_SETPOS` 提交并落盘；宽度按「未夹紧的虚拟宽度」累计（夹紧到 280–720 之后的超限位移不丢，回程先把超出段走完，指针与边框不错位）；前端用 `requestAnimationFrame` 合并 `pointermove`（一帧最多一条）；`Position()` 带重入保护（`ABM_SETPOS` 广播 `ABN_POSCHANGED` 会回调自己）。
- 托盘：`System.Windows.Forms.NotifyIcon`（系统图标）；菜单「显示/隐藏」「退出」；顶栏「退出」→ `Close()` → `Closing` 走 `ABM_REMOVE`。
- 注册：`SourceInitialized` 后经 `WindowInteropHelper` 取 HWND，用 `HwndSource.AddHook` 挂消息钩子；P/Invoke `SHAppBarMessage` 走 `ABM_NEW`（带 `uCallbackMessage`）→ `ABM_QUERYPOS` → `ABM_SETPOS`（`uEdge = ABE_RIGHT`）→ `SetWindowPos`。
- 通知：`ABN_POSCHANGED` 重新 `QUERYPOS` / `SETPOS`；`ABN_FULLSCREENAPP` 按 `lParam` 降或恢复 z-order；`WM_ACTIVATE`、`WM_WINDOWPOSCHANGED` 补发 `ABM_ACTIVATE` / `ABM_WINDOWPOSCHANGED`。
- 退出：`Closing` 时 `ABM_REMOVE`，让系统恢复工作区。
- 只挂主显示器：`SHAppBarMessage` 只对主屏生效；副屏不做停靠。
- DPI：清单声明 PerMonitorV2；位置宽度用 DIP、P/Invoke 时换算像素。
- 焦点：侧栏不抢焦点——启动、`ABN_POSCHANGED` 重新定位与后台流式更新都不得激活窗口（`SetWindowPos` 带 `SWP_NOACTIVATE`，不调 `Activate`）。只有用户点击栏内（WebView2 拿到鼠标）它才取得焦点；用户点回别的窗口即失焦。
- 判据：切前台程序或在流式输出时，`GetForegroundWindow()` 仍是用户最后点的那个窗口。

## 3. WebView2 宿主

- `Microsoft.Web.WebView2.Wpf.WebView2` 控件放进窗口；`EnsureCoreWebView2Async` 后加载本地页面（虚拟主机名映射到安装目录的界面目录）。
- 桥：`CoreWebView2.WebMessageReceived`（JS→C#）与 `PostWebMessageAsJson`（C#→JS），消息形 `{ type, payload }`。
- 启动握手（#311）：页面脚本挂好监听后发 `ui_request`，C# 收到后回 `ui` 并全量重发 `config`/`sessions`/`history`（启动时 `Initialize()` 发的那批可能早于页面加载，被 WebView2 丢掉）；桥消息发送失败写日志。
- 界面 v1：顶栏（收起 ┃ 会话选择：新建 ∥ 切换 ∥ 删除 ∥ 改名 ∥ 搜索；模型选择：渠道 → 模型两级；退出钮）、对话流（Markdown 渲染：标题 / 无序·有序列表 / 表格（横向滚动）/ 粗体·斜体·删除线 / 行内码 / 引用 / 分隔线 / 围栏代码块 + 复制代码；回答气泡顶部的可折叠「思考」块）、输入框（可附图片/文本附件）、工具确认卡（「本会话允许「操作桌面/写文件/执行命令」」三个勾）、停止按钮、错误条（含「重试」）、设置面板（温度/系统提示/字号；回合上限只读显示）、页脚（「本模型支持图像输入」勾 ∥ 工作目录 ∥ 用量 ∥ 版本）、用量（会话 token 估数）、图像显示（≤96×72 小缩略图；点开独立查看窗看原图）、回合到限询问卡（继续 / 不用了）、首启工作目录引导弹层。
- 图片查看窗：点缩略图 → 桥 `image_open`（payload 带图 id）→ `ImageViewerWindow`（独立 WPF 窗口，不受侧栏 280–720 DIP 宽度限制，CenterScreen，Owner = 主窗）。缩放：滚轮 ∥ ＋− 按钮 ∥ `+`/`-` 键（10%–800%，`ZoomMath.Clamp`），左键拖动平移，「适应」（`ZoomMath.Fit`，不放大超过 100%）、「100%」，Esc 关；图源按 id 从 `ImageStore.PathOf` 取（校验 id，找不到弹 notice）。
- 密钥边界：`apiKey` 只在 C# 侧用于构造出站请求头；不过桥（不进 `PostWebMessageAsJson` 的 payload）、不进界面、不写日志、不进错误条。

## 4. .NET agent

- 循环：`messages`（system + user + assistant + tool 结果）→ 模型 SSE 流 → 增量送界面 → 汇聚 tool_calls → 执行工具 → 追加结果 → 继续；无 tool_calls 或用户停止则结束。
- 模型客户端：OpenAI 形 `{baseURL}{chatPath ?? "/chat/completions"}` 的 SSE；`HttpClient` 设 `Timeout = Timeout.InfiniteTimeSpan`、`HttpCompletionOption.ResponseHeadersRead`、逐行读 `data:` 到 `[DONE]`（.NET Framework 4.8 的约 60 秒断流坑）。
- 思考流：SSE `delta.reasoning_content`（DeepSeek/Qwen/Kimi）或 `delta.reasoning` 累计成 `ChatResult.Reasoning` 并送界面（桥消息 `thinking`，带 `sessionId`），渲染成回答气泡顶部的 `<details>`「思考」块（正文开始后折叠）；不写进会话 `messages`（不回发，免思考回声键 400）。
- 工具（v1 九件）：
  - 文件：`read_file`（`path`，可选 `offset`/`limit`）、`write_file`（`path`、`content`）——写先出确认卡。
  - 命令：`run_command`（`command`；`powershell.exe`，工作目录 = 选定工作目录）——先出确认卡。
  - 图像：`read_image`（`path`；png/jpg/gif/webp，>15MB 或 bmp 拒；svg 按文本返回）、`screen_capture`（可选 `region`，形 `x,y,width,height`）——只读取，不询问。
  - 桌面：`desktop_control`（`action` = move / click / double / right / middle / down / up / get_pos / scroll / drag / type / key / hotkey / focus / tree / find / invoke / set_value / toggle，加 `x`/`y`/`dx`/`dy`/`toX`/`toY`/`text`/`key`/`modifiers`/`button`/`clicks`/`amount`/`horizontal`/`steps`/`window`/`name`/`automationId`/`controlType`/`value`/`depth`/`index`/`verify`）——默认逐动作确认卡；会话内可勾「允许操作桌面」免问（默认关，会话结束失效）。
  - 桌面输入机制：drag 用 `SendInput` 的绝对坐标移动（`MOUSEEVENTF_MOVE|ABSOLUTE|VIRTUALDESK`，虚拟桌面 0..65535，`AbsoluteFromScreen`）；`SetCursorPos` 生成的移动 Win11 画图不认。键盘动作前 `EnsureForeground`：上次 focus/点击落的顶层窗口若已不是前台就重新提回前台，回执带「焦点已重附」说明；键名别名包括 `left/up/right/down`、`return`、`del`。置前台判成败看 `GetForegroundWindow() == hwnd`（`SetForegroundWindow` 返回值不可靠）：`AttachThreadInput`（当前线程 ↔ 前台线程 ∥ 目标线程）→ `SetForegroundWindow` → 等 30ms 再 detach → 轮询 120ms；不行再用 ALT 键唤醒（`VK_MENU` down/up，副作用：可能让当前前台应用进入菜单态，只在首次失败后发）重试一次；`SW_RESTORE` 只对最小化窗口（`IsIconic`）用，否则会把最大化窗口还原。
  - 桌面输入补全（#306）：鼠标动作统一 `SendInput`（移动=虚拟桌面绝对坐标；`click`/`double`/`right`/`middle`/`drag` 接受 `button`=left/right/middle 与 `modifiers`（按住→动作→松开）；`down`/`up` 只按 `button`（带 `modifiers` 明确报错）；`scroll` 的 `horizontal` 走 `MOUSEEVENTF_HWHEEL`；`clicks` 夹 1–50、`amount` 夹 ±50、`steps` 夹 2–100；`down` 后忘 `up` 或出错由 `ReleaseAllButtons` 兜底；`move` 支持 `dx/dy` 相对移动并回执落点，`get_pos` 回读光标）。键盘也走 `SendInput`（`MapVirtualKey` 扫描码 + 扩展键标志），单字符键用 `VkKeyScan` 按当前布局映射并自动补 Shift（需要 Ctrl/Alt 的字符明确报错不支持；旧法把 `-` 当 Insert 已修；带 `modifiers` 的字母键**不**自动补 Shift——`hotkey` 大写 `A`+`ctrl` 是 Ctrl+A 不是 Ctrl+Shift+A，#307 修）；未知 modifier 报错；`type` 的 `\n` 发 `VK_RETURN`、`\t` 发 Tab；文本 >200 字符或含代理对（emoji）走剪贴板 + Ctrl+V（会覆盖用户剪贴板，回执说明）。
  - 光标可见性（#308）：`move` 与 `click` 族的移动改分步平滑（`PathPoints` 每 ~24px 一步、1–60 步、末点=终点；`MoveSmooth` 每步 10ms；`drag` 起始也用），不再瞬移；`ImageTools.Capture`（`verify` 回读 ∥ `screen_capture`）在 `CopyFromScreen` 之后用 `GetCursorInfo` + `DrawIconEx` 把光标画进图（光标在捕获范围内才画）。
  - 音乐（#309）：`music_play`（`action` = play | stop；`abc` 文本 ∥ `path` 的 `.abc` 文件）——`AbcNotation.Parse` 把 ABC 子集解成 `MusicScore`（头 `T`/`M`/`L`/`Q`/`K`/`%%MIDI program`；音名 A–G a–g + `^`/`_`/`=` + `'`/`,`；时值数字与 `/`；休止 `z`/`x`；和弦 `[CEG]`；小节线；多声部 `V:` 行与行内 `[V:id]` 按声部分轨并行（各声部独立时间线从 0 起算、独立调号与临时升降号状态，合并后按 `StartMs` 稳定排序；#310）；整行与行内 `[K:]` 换调、`[Q:]` 换速生效（`Q:` 全局；变速时回执注明）；body 里的其余字段行与未支持的行内字段写进 `MusicScore.Warnings` 并在回执里说明；`V:` 行属性支持带空格的引号值；反复记号忽略）；`MidiPlayer` 一根后台线程按 `StartMs` 发 NoteOn/NoteOff（可 `stop`）；`MusicNote.Channel`（0–15）——`V:` 行 `channel=N`（1–16，10=GM 鼓通道）、`program=N`（0–127）与 `%%MIDI channel N`（头部/声部内）生效，回执列用到的通道（#312）。MIDI 输出走 `IMidiOut` 抽象（`Open(deviceId)`/`NoteOn`/`NoteOff`/`ProgramChange`/`AllNotesOff`/`SendShort`/`SendLong`/`GetVolume`/`SetVolume`/`Reset`/`Close`），工厂 `MidiOut.Create()`；当前实现 `WinMmMidiOut`（winmm `midiOutOpen`/`midiOutShortMsg`，25H2 上 WinMM repoint 到新服务仍可用），Windows MIDI Services 新栈以后按同一接口接（不做）。#313：`music_play` 另带 WinMM MIDI 全能力动作——`devices`（`WinMmMidi.ListOutputs/ListInputs`：`midiOutGetDevCaps` 的 `MIDIOUTCAPS` / `midiInGetDevCaps` 的 `MIDIINCAPS`）、`send`（`midiOutShortMsg`，任意 1–3 字节短消息）、`sysex`（`midiOutPrepareHeader`→`midiOutLongMsg`→等 `MHDR_DONE`→`midiOutUnprepareHeader`）、`volume`（`midiOutGetVolume`/`midiOutSetVolume`；`value` 0–0xFFFFFFFF，低 16 位左声道、高 16 位右声道；设备不支持时 `value` 自动退化成通道 1 的 CC7 并注明（未播放时 CC7 发在临时端口上、回执提醒），读值报 WinMM 8 + 提示；#315）、`position`（播放线程 `Stopwatch` 的 elapsed/total 秒；WinMM 的 MIDI 输出没有位置查询 API——`midiOutGetPosition` 不存在、`waveOutGetPosition` 才有；#314）、`reset`（`midiOutReset`）、`listen`（`midiInOpen`/`midiInAddBuffer`/`midiInStart` 收 N 秒，字节流由 `MidiText.SplitMessages` 切消息）；`device` 选设备（省略 = 输出 `MIDI_MAPPER`、输入 0；播放中 `send`/`sysex`/`volume` 省略 device 时复用 `MidiPlayer` 现用句柄，不另开端口；`play` 先 `Player.Stop()` 再开端口；#314）；`%%MIDI velocity N`（1–127）调力度；播放循环用 `timeBeginPeriod(1)` + 1ms sleep（结束 `timeEndPeriod(1)`）；错误用 `midiOutGetErrorText` 的文本。`MidiText`：hex 解析/格式化、短消息解码。`music_play` 不出确认卡（只发声、不写文件）。
  - 扫描（#316）：`scanner_scan`（`action` = `devices` ∥ `scan`，默认 `scan`）走 Windows 图像采集（WIA）late-bound COM（`Type.GetTypeFromProgID("WIA.DeviceManager")` + `dynamic`，不加 COM 引用）——`DeviceInfos`（1 基；`Item(i).Properties` 遍历找 Name、`DeviceID`）；`scan` = `info.Connect()` → `Items.Item(1)` → 设 `WIA_IPA_DATATYPE` 6146（`WIA_DATA_COLOR`=3 / `WIA_DATA_GRAYSCALE`=2 / `WIA_DATA_THRESHOLD`（1 位黑白）=0；见 `wiadef.h` 与 MS Learn WIA_IPA_DATATYPE）、`WIA_IPA_XRES`/`YRES` 6147/6148（`dpi` 50–1200，默认 200）→ `Item.Transfer(FormatID)`（PNG `{B96B3CAF-0728-11D3-9D7B-0000F81EF32E}` ∥ JPEG `{B96B3CAE-0728-11D3-9D7B-0000F81EF32E}`）→ `ImageFile.SaveFile(tmp)` → 读 bytes → `ToolOutput.ImageDataUrl`（与 `screen_capture` 同一条图片管线，临时文件删掉；图 >15MB 拒、提示降 dpi / 换 jpg）；整套调用在 STA 线程（`SetApartmentState(STA)`）上带超时跑并接 `CancellationToken`（停止能打断等待）；`devices` 纯文本不限视觉门，`scan` 走视觉门（未启用视觉本地拒）；`TryDatatype`/`TryFormat` 是纯函数（自检覆盖）；无设备/序号超界/无扫描项给可读错误。
  - 摄像头（#317）：`camera_capture`（`action` = `devices` ∥ `capture`，默认 `capture`）走 Media Foundation COM interop（`[ComImport]` 接口声明 + P/Invoke：`mfplat.dll` 的 `MFStartup` / `MFShutdown` / `MFCreateAttributes` / `MFCreateMediaType`，`mf.dll` 的 `MFEnumDeviceSources`，`mfreadwrite.dll` 的 `MFCreateSourceReaderFromMediaSource`；`MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE` = `MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_GUID` `{8ac3587a-4ae7-42d8-99e0-0a6013eef90f}`）——`devices` 逐项 `GetAllocatedString(FRIENDLY_NAME)`；`capture`：`IMFActivate.ActivateObject(IMFMediaSource)` → `MFCreateSourceReaderFromMediaSource` → 输出 `MFVideoFormat_RGB32` → `GetCurrentMediaType` 读 `MF_MT_FRAME_SIZE`（高 32 宽 / 低 32 高）→ `ReadSample` 循环（`timeout` 秒、默认 5）→ `ConvertToContiguousBuffer` → `Lock` 拷 bytes（`curLen` 小于 `w*4*h` 就报错，不静默补零）→ `Bitmap(w,h,w*4,Format32bppRgb)` → PNG/JPEG → `ToolOutput.ImageDataUrl`（>15MB 拒）；整段在工作者线程 + 超时 + 取消；`capture` 走视觉门，`devices` 纯文本；`TryFormat`/`FrameSizeOf` 纯函数（自检覆盖）；无摄像头/序号超界/超时给可读错误。
  - UI Automation（net48 自带 `System.Windows.Automation`；引用 `UIAutomationClient`/`UIAutomationTypes`）：`tree`（ControlView 控件树，`depth` 默认 3、最多 200 节点）、`find`（`name` ∥ `automationId` 条件 + `controlType` 后筛，`index` 选第几个；最多列 20 个匹配）、`invoke`（InvokePattern → Toggle → SelectionItem → ExpandCollapse；都没有就先把目标窗提回前台再回退坐标点击控件中心）、`set_value`（ValuePattern；缺 `value` 即拒）、`toggle`（TogglePattern ∥ SelectionItemPattern）；`window` 缺省用前台窗口；所有 UIA 调用放后台线程带 8s 超时（超时回执说明调用可能仍在后台，不要立即重试），失败/找不到控件给可读错误。
  - 视觉门：图像相关工具（`read_image`、`screen_capture`、`desktop_control`、`scanner_scan` 的 `scan`、`camera_capture` 的 `capture`；`scanner_scan` / `camera_capture` 的 `devices` 是纯文本、不设门）都要求模型能看图；未勾「本模型支持图像输入」时本地显式拒绝、不发带图请求，错误文本写明「没有画面、请如实说看不到，不要猜测」（不把锅甩给模型能力）；页脚里有「本模型支持图像输入」勾（默认关，勾了才允许调）。
  - 诚实约束（系统提示）：工具返回错误或没返回图像时，照实告诉用户并停下，绝不猜测/编造（如没拿到画面就不描述屏幕）。
  - 偏好互动（系统提示，#319）：做本机上的活多使用软件（能用 `desktop_control` 的鼠标 / 键盘 / UIA / 截图回读直接操作界面就多用它），别老是执行命令 `run_command`——用户喜欢看到互动，不是只要结果。
  - 图像通路：图像进 `messages` 用 OpenAI 内容部形——`{"type":"image_url","image_url":{"url":"data:image/png;base64,…"}}`（与文字部同在一条消息里）；`screen_capture` 与 `desktop_control` 的 `verify` 回执都是「文字 + 一张全屏回读图」；界面在对应回执里显示小缩略图（≤96×72，点开独立查看窗看原图）；`tool_result` 带 data URL + `imageId`，`history` 的缩略图用虚拟主机 URL `https://sidebarimg.local/<id>`（映射 images 目录，只读）+ `imageId`（落盘 id，供查看窗取图），桥消息不内嵌 base64 图；渠道拒收带图请求（HTTP 400）⇒ 显示真实报错。
- 取消：`CancellationTokenSource` 贯穿 SSE 读与工具执行；停止按钮取消。
- 孤立 tool_calls 修复（#318）：停止/出错可能留下「assistant 带 tool_calls 但没有对应 tool 消息」的历史（`RunLoopAsync` 先写 assistant 再逐条 `HandleToolCallAsync`，中途取消就断在中间），下一次请求会被 API 400 拒——每轮请求前 `AgentLoop.RepairToolCallMessages` 给缺 `tool_call_id` 的调用补一条 tool 消息并落盘；工具循环取消/异常时给当前与剩余未执行的调用各补一条「已停止」tool 消息再抛出。
- 会话：每个会话持有自己的 `messages`、标题（首句前 24 字）、模型引用；落盘 `~/.thincoder/sidebar-sessions/<id>.json`；新建 ∥ 切换 ∥ 删除由桥消息驱动（回答中切换/新建先取消当前回答，见下）；启动时载入最近更新的一份。
- 模型选择：默认 `defaultModel`；顶栏两级（渠道 → 模型），模型清单来自 `GET {baseURL}/models`（openai 形＋Bearer，解析 `data[].id`；失败给出原因并保留 `defaultModel` 可用）；界面里显示的组合就是当前选择（换渠道后默认选中的模型项也提交）；选中值存 `sidebar-state.json` 的 `currentModel`（`provider:model`）。
- 错误：模型或渠道出错（HTTP 非 2xx、连不上、流中断）⇒ 错误条显示真实报文文本并停掉转圈；不重试、不静默吞。异常链展开（外层的「发送请求时出错」不够，带上 `InnerException` 真因与目标 URL）；用户点停止引起的取消不报错（走「已停止」）。
- 停止：用户点停止 ⇒ 取消 `CancellationTokenSource`，流停止并在该条消息末尾提示「已停止」。
- 重试：错误条上的「重试」⇒ 丢弃最后一条用户消息之后的 assistant/tool 项，从那条用户消息重跑（不新增用户气泡）。
- 视觉按模型：「本模型支持图像输入」以 `provider:model` 为单位存在 `sidebar-state.json` 的 `visionModels[]`（旧布尔字段做迁移：true → 记为当前模型）。
- 本会话允许：`write_file` 与 `run_command` 各一个会话级允许（默认关，会话结束失效，不落盘）。
- 附件：用户在输入框附的图/文本作为 content parts 进本轮 user 消息；图像附件走视觉门（未启用则拒）。
- 回答中切会话：切换前先取消当前回答（标「已停止」）；`RunAsync` 持有自己那份 session 引用，不串会话。
- 命令回执：含 exit code 与耗时；stderr 剥掉 PowerShell CLIXML（`#< CLIXML` 起段）与首用模块进度噪音。
- 写文件：确认卡带行级 diff（新建则标「新建」）；写入前把旧内容备份到 `~/.thincoder/sidebar-backups/<时间戳>-<文件名>`。
- 会话：可改名（`index.json` 同步）、可按关键字搜索；会话里图像落盘 `~/.thincoder/sidebar-sessions/images/<id>.png`，messages 里存 `sidebarimg://<id>`，发请求前物化为 data URL，回放时缩略图走虚拟主机 URL `https://sidebarimg.local/<id>`（JSON 与 history 桥消息都不内嵌 base64）。
- 设置：温度、系统提示、字号存 `sidebar-state.json`（温度覆盖 `modelParams.temperature`；系统提示为空用默认）；回合上限不落本端 state——读 `config.json` 的 `agent.maxTurns`（未设则 200，夹在 1–500）。
- 回合上限：一轮 = 一次模型调用，上限读 config 的 `agent.maxTurns`（未设 200）；到上限不报错——发 `turn_limit`（带 turns）给界面弹「继续？」卡；点「继续」走 `Continue()`，消息一条不动接着跑（上限重新计）；点「不用了」就停在那里。
- 用量：会话 token 估算（全部消息字符/4）送界面（不读 SSE usage 字段）。
- 日志与版本：`~/.thincoder/sidebar-logs/sidebar.log`（只记 URL/状态/工具名/错误，不记密钥/请求体）；版本号在 Assemb lyVersion 与界面底栏。

## 5. 配置读取（只读子集）

- 源：用户主目录下 `.thincoder` 的 `config.json`（与 CLI / VS Code 扩展 / Desktop 同一份）。
- 读的键：`providers[]`（`name`、`baseURL`、`apiKey`、`format`、`chatPath`、`headers`）、`defaultModel`（`provider:model`）、`modelParams.temperature`、`agent.maxTurns`。v1 **不读** `proxy` 与 `modelContext`（没有代理实现、没有压缩面）——provider 带 `proxy:true` 时界面明示「v1 不代理」（不静默略过）。
- 归一：去掉 baseURL 尾斜杠；`${env:VAR}` 解析（apiKey 与 headers 同法）；`~` 展开；`model` 与 `context` 键已退役不读。
- `${env:VAR}` 未设置 ⇒ 明确报错：点名变量名与所属 provider，拒绝发起请求；不把空值或字面量 `${env:VAR}` 发出去。
- `format` 不是 `openai` ⇒ 明确报「不支持该渠道格式」。
- 配置不可用：`config.json` 不存在、读不了或 JSON 解析失败 ⇒ 界面顶部错误条说明真因（未找到 / 读不了 / 解析失败）与路径，不发起模型请求；不在侧栏里新建或修改配置（只读）。配置不可用与 `format` 不支持分开判、分开报。
- 不写 `config.json`：侧栏自己的少量状态写 `.thincoder` 下的 `sidebar-state.json`：`workdir`、`workdirChosen`、`currentModel`、`width`、`collapsed`、`visionModels[]`、`temperature`、`systemPrompt`、`fontSize`；「本会话允许…」是会话态、不落盘（会话结束失效）。
- 复用优先（`METHODOLOGY.md` F4-5）：`config.json` 已有同语义的键就直接读（`defaultModel`、`modelParams.temperature`、`agent.maxTurns`），不在 `sidebar-state.json` 另造平行项；本端 state 只放 config 没有的东西（窗口宽度/收起、`visionModels[]`、`currentModel`、`temperature` 覆盖、`systemPrompt`、`fontSize`）。
- 会话与附属文件：会话 `~/.thincoder/sidebar-sessions/<id>.json` + `index.json`；图像 `~/.thincoder/sidebar-sessions/images/<id>.png`；写文件备份 `~/.thincoder/sidebar-backups/`；日志 `~/.thincoder/sidebar-logs/sidebar.log`。
- 端差（明确裁定）：.NET 端调不到核的 `loadConfig()`（JS/Node 实现），只能自持一个只读子集；因此上面列的归一（去 baseURL 尾斜杠、`${env:VAR}` 解析、`~` 展开、退役键不读）都由本端自写。`docs/core/design/CONFIG.md` §5.7 的判据原文是「端侧不得复刻核的装载期归一规则」（理由：核改规则时端侧静默不跟随），本端正是不得已复刻——所以把子集面钉死在本条（键名逐条列出），核的归一规则变化时由本档同轮更新；键语义与核同义由 `docs/core/design/CONFIG.md` 与 `docs/core/design/PROVIDER.md` 背书。另：侧栏对 `agent.maxTurns` 夹 1–500（核无上界）——超 500 按 500 执行并在顶部 warning 说明。

## 6. 发行

- `thincoder-sidebar/`：SDK-style `net48` + `UseWPF` 的 csproj；NuGet 只有 `Microsoft.Web.WebView2`（加仅构建期的 `Microsoft.NETFramework.ReferenceAssemblies`）。
- 框架引用：`System.Web` ∥ `System.Web.Extensions`（自带 `JavaScriptSerializer`，不引 System.Text.Json）∥ `System.Net.Http` ∥ `System.Drawing` ∥ `System.Windows.Forms`（UseWindowsForms，仅目录选择对话框）；`UIAutomationClient` ∥ `UIAutomationTypes`（net48 自带，供 desktop_control 的 UI Automation 五动作）；XAML 编译要 `System.Web` 在参考集里（缺则报 MC1000）。
- 产物：`ThinCoderSidebar.exe` 加 WebView2 控件 dll 与 `WebView2Loader.dll`（x64）——几 MB；不携带 .NET 运行时。
- 构建：`dotnet build`（缺 .NET Framework 引用程序集时加 `Microsoft.NETFramework.ReferenceAssemblies`）。
- 自检：`ThinCoderSidebar.exe --selftest`（纯逻辑、无 UI；退出码 0 ∥ 1）。
- Win10 没有 WebView2 运行时 ⇒ 提示并给 Evergreen bootstrapper。

## 7. 验证

- 真机走查（用户入口）：打开侧栏→看右缘停靠→最大化别的窗口→切前台→跑一句对话→读文件→写文件（确认）→跑命令（确认）→读一张图→拍屏幕→操作桌面（确认）→停止/报错→退出后看工作区恢复。
- 可注入纯函数做单元测试：配置子集解析（含 `${env:VAR}`、尾斜杠、不支持 format 的报错）、SSE 分帧解析、工具参数校验。
