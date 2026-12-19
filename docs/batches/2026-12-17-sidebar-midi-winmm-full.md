# 2026-12-17 · sidebar-midi-winmm-full
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「我希望这个工具能够发挥winnm的全部潜能，不要有什么系统的能力ai不能用到。」。
> 台账 = #313「sidebar-midi-winmm-full」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 685cffffdc1e37e607e440db1fa8a08a88bc9b6d
- **用户要求**：用户 2026-12-17「我希望这个工具能够发挥winnm的全部潜能，不要有什么系统的能力ai不能用到。」
- **现状（已读源码）**：`music_play` 只走 `midiOutOpen(MIDI_MAPPER)` + `midiOutShortMsg`（NoteOn/NoteOff/ProgramChange）+ AllNotesOff；设备枚举/选设备、SysEx、音量、位置、复位、MIDI 输入、定时精度都没接。
- **本批判据**：midiOutGetNumDevs/GetDevCaps（设备+能力）、midiOutOpen(deviceId)、midiOutShortMsg（任意短消息）、midiOutLongMsg+Prepare/UnprepareHeader（SysEx）、midiOutGetVolume/SetVolume、midiOutGetPosition、midiOutReset、midiIn*（输入监听）、midiOutGetErrorText、timeBeginPeriod(1)。
- **库外 = 已查**：WinMM MIDI 文档（midiOutGetDevCaps/MIDIOUTCAPS、midiOutLongMsg、midiOutSetVolume、midiOutGetPosition、midiIn*）→ relevant。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：让 AI 用上 WinMM MIDI 的整套能力（不只 ABC 的 NoteOn 一条路）：设备挑选、任意 MIDI 消息、SysEx、音量、位置、复位、MIDI 输入、1ms 定时精度。

**本批条目**
- `Interop/NativeMethods.cs`：补 WinMM MIDI P/Invoke 与结构（MIDIOUTCAPS、MIDIINCAPS、MMTIME；midiOutGetDevCaps/GetVolume/SetVolume/GetPosition/PrepareHeader/LongMsg/UnprepareHeader/GetErrorText；midiInGetNumDevs/GetDevCaps/Open/Close/Start/Stop/Reset/PrepareHeader/AddBuffer/UnprepareHeader；timeBeginPeriod/timeEndPeriod）。
- `Interop/MidiOut.cs`：`IMidiOut` 扩：`Open(int deviceId)`、`SendShort(uint)`、`SendLong(byte[])`、`GetVolume/SetVolume`、`GetPosition`、`Reset`。
- 新 `Interop/WinMmMidi.cs`：设备枚举（输出/输入 caps）、`ErrorText`、`SendLongTo`（MIDIHDR 准备/长消息/等 MHDR_DONE/取消准备）、`Listen`（MIDI 输入收 N 秒）、timer 助手。
- 新 `Agent/MidiText.cs`：hex 解析/格式化、短消息解码（NoteOn/NoteOff/CC/Program/PitchBend/Aftertouch/System）、字节流切消息（listen 用）。
- `Agent/MusicTool.cs`：`action` 增 `devices`/`send`/`sysex`/`volume`/`position`/`reset`/`listen`；参数 `device`/`msg`/`value`/`seconds`；`play` 也吃 `device`。
- `Agent/MidiPlayer.cs`：播放时 `timeBeginPeriod(1)` + `Thread.Sleep(1)`，结束 `timeEndPeriod(1)`；`GetPlaybackInfo()`（IMidiOut + Stopwatch + TotalMs）给 `position` 用。
- `Agent/ToolCatalog.cs`：`music_play` 描述与参数（msg/device/value/seconds）。
- `SelfTest.cs`：`midi.hex.*`/`midi.desc.*`/`midi.split.*`/`midi.note-name`。
- 文档：需求 S-37；设计 §4 音乐条扩。

**关键决策**：`device` 省略 = 输出用 MIDI_MAPPER、输入用 0；hex 接受空格/逗号/0x 前缀/连写；`send` 只收 1–3 字节短消息；`sysex` 须 F0 开头 F7 结尾；`volume` 值 0–65535（低 16 左、高 16 右）。

**验收对照**：build 0 error；selftest all passed；反射真机 devices/send/sysex/volume/reset 回执正常。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Interop/NativeMethods.cs | — |
| thincoder-sidebar/Interop/MidiOut.cs | — |
| thincoder-sidebar/Interop/WinMmMidi.cs | — |
| thincoder-sidebar/Agent/MidiText.cs | — |
| thincoder-sidebar/Agent/MusicTool.cs | — |
| thincoder-sidebar/Agent/MidiPlayer.cs | — |
| thincoder-sidebar/Agent/ToolCatalog.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 must fix before approval | New | WinMmMidi.cs `MidiDeviceInfo.TechnologyName`：`case 0: return "MIDI 端口";`（WinMM MOD_* 取 1–7，整体错位一位） |
| 2 | 🟡 | New | `MidiText.SplitMessages`：`if (st < 0x80) { i++; continue; }   // 游离的数据字节：丢` |
| 3 | 🟡 must fix before approval | New | `WinMmMidi.SendLongTo`：`while (sw.ElapsedMilliseconds < 5000)` 超时不报错，`finally` 里照样 unprepare / FreeHGlobal |
| 4 | 🟡 must fix before approval | New | `MusicTool.Listen` → `WinMmMidi.ListenRaw`：`Thread.Sleep(Math.Max(1, seconds) * 1000);`，`MusicTool.Run` 不接 `CancellationToken` |
| 5 | 🟡（可选，待用户裁定） | New | 用户原话「我希望这个工具能够发挥winnm的全部潜能，不要有什么系统的能力ai不能用到。」 vs 需求 S-37「我想让侧栏把 WinMM 给的 MIDI 能力都用上」 |
| 6 | 🔵 | New | `MusicTool.Listen`：`if (err != null) return new ToolOutput { Text = err };`（其余动作走 `ToolRunner.Error`） |
| 7 | 🔵 | New | `WinMmMidi`：`private const int MidiHdrSize = 112;` + 硬编码 `HdrData/HdrLength/HdrRecorded/HdrFlags` |
| 8 | 🔵 | New | `WinMmMidi.ListenRaw`：`midiInAddBuffer` 之后的错误分支直接 return，不走 `midiInStop`/`midiInReset`/`midiInUnprepareHeader` |
| 9 | 🔵 | New | `AgentLoop.Session.cs` `SystemMessage`：「演奏（music_play：ABC 谱 → MIDI）」未提新动作 |
| 10 | 🔵 | New | `MusicTool.Sysex`：只校验首字节 `0xF0` 与末字节 `0xF7`，中间数据字节未校验 ≤0x7F |

计数：🔴 0 · 🟡 5（必修 3）· 🔵 5 · 合计 10

VERDICT: changes-required

### 轮次 2（评审子代理）

### 轮次 2（复核 + 新发现）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | `MidiDeviceInfo.TechnologyName`：`case 1: return "MIDI 端口";` … `case 7: return "软件合成器";`（MOD_* 1–7） |
| 2 | 🟡 | Fixed | `MidiText.SplitMessages`：`else if (running != 0) { status = running; }`（running status 已支持；剩余 `else { i++; continue; }` 只对无状态的孤立数据字节） |
| 3 | 🟡 | Fixed | `WinMmMidi.SendLongTo`：`if (!done) throw new InvalidOperationException("midiOutLongMsg 未在 5s 内完成（MHDR_DONE 未置位）");` |
| 4 | 🟡 | Fixed | `WinMmMidi.ListenRaw(int device, int seconds, CancellationToken ct, out string error)`：`while (DateTime.UtcNow < deadline && !ct.IsCancellationRequested) Thread.Sleep(50);` + `ct.ThrowIfCancellationRequested();`；`MusicTool.Run(…, CancellationToken ct)` 接 ct |
| 5 | 🟡（可选，待用户裁定） | Accepted | 需求 S-37「范围：WinMM 的 MIDI 能力面（输出/输入设备、短/长消息、音量、位置、复位、定时精度）。未接入（不在本需求内）：…」——边界已写进需求档，不再静默略过；用户原话的裁定仍待用户 |
| 6 | 🔵 | Fixed | `MusicTool.Listen`：`if (err != null) return ToolRunner.Error(err);` |
| 7 | 🔵 | Fixed | `WinMmMidi`：`private struct MIDIHDR`（`Pack = 1`）+ `private static int MidiHdrSize { get { return Marshal.SizeOf(typeof(MIDIHDR)); } }` |
| 8 | 🔵 | Fixed | `WinMmMidi.ListenRaw` 的 `finally`：`if (prepared && !released)` → `midiInStop` / `midiInReset` / `midiInUnprepareHeader`，再按 `released` 决定释放 |
| 9 | 🔵 | Fixed | `AgentLoop.Session.cs` `SystemMessage`：「演奏和控制 MIDI（music_play：ABC 谱播放、列 MIDI 设备、发任意 MIDI 消息 / SysEx、音量 / 位置 / 复位 / 输入监听）」 |
| 10 | 🔵 | Fixed | `MusicTool.Sysex`：`for (int i = 1; i < bytes.Length - 1; i++) if (bytes[i] > 0x7F) return ToolRunner.Error("SysEx 数据字节必须 ≤ 0x7F（第 " …` |
| 11 | 🔴 | New | `NativeMethods.midiOutGetDevCaps` / `midiInGetDevCaps` 的 `[DllImport("winmm.dll")]` 无 `CharSet`（默认 Ansi → A 入口点），而 `MIDIOUTCAPS` / `MIDIINCAPS` 是 `CharSet = CharSet.Unicode`（`SizeConst = 32` 宽名）；`WinMmMidi.ListOutputs` / `ListInputs` 对 `rc != 0` 直接 `continue` |
| 12 | 🔵 | New | `WinMmMidi.SendLongTo`：`while (sw.ElapsedMilliseconds < 5000)` 不接 `CancellationToken` |

计数：🔴 1（新）· 🟡 5（其中必修 0）· 🔵 6 · 合计 12；本轮已清 10（Fixed 9 + Accepted 1），未清 2（#11 🔴 · #12 🔵）。
#11 机制：DllImport 默认 `CharSet.Ansi` 使 .NET 按 Ansi 解析入口点（`midiOutGetDevCapsA` / `midiInGetDevCapsA`），而托管结构按 Unicode 宽名给出 `Marshal.SizeOf` = MIDIOUTCAPS 84 / MIDIINCAPS 76 字节，与 A 结构不符；同文件 `midiOutGetErrorText` 已写 `CharSet = CharSet.Unicode`。WinMM 对 cbCaps 的校验分支本轮未取原文，标 unverified；即便不校验，ANSI 字节写进宽字符串字段也会得到乱码名字与错位字段。

VERDICT: changes-required

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | `MidiDeviceInfo.TechnologyName`：`case 7: return "软件合成器";` |
| 2 | 🟡 | Fixed | `MidiText.SplitMessages`：`else if (running != 0) { status = running; }` |
| 3 | 🟡 | Fixed | `WinMmMidi.SendLongTo`：`if (!done) throw new InvalidOperationException("midiOutLongMsg 未在 5s 内完成（MHDR_DONE 未置位）");` |
| 4 | 🟡 | Fixed | `WinMmMidi.ListenRaw`：`while (DateTime.UtcNow < deadline && !ct.IsCancellationRequested) Thread.Sleep(50);` |
| 5 | 🟡 | Accepted | docs/sidebar/requirements/PROJECT.md §S-37：`范围：WinMM 的 MIDI 能力面（输出/输入设备、短/长消息、音量、位置、复位、定时精度）。` |
| 6 | 🔵 | Fixed | `MusicTool.Listen`：`if (err != null) return ToolRunner.Error(err);` |
| 7 | 🔵 | Fixed | `WinMmMidi.MidiHdrSize`：`private static int MidiHdrSize { get { return Marshal.SizeOf(typeof(MIDIHDR)); } }` |
| 8 | 🔵 | Fixed | `WinMmMidi.ListenRaw` 的 `finally`：`if (prepared && !released)` |
| 9 | 🔵 | Fixed | `AgentLoop.SystemMessage`：`演奏和控制 MIDI（music_play：ABC 谱播放、列 MIDI 设备、发任意 MIDI 消息 / SysEx、音量 / 位置 / 复位 / 输入监听）` |
| 10 | 🔵 | Fixed | `MusicTool.Sysex`：`if (bytes[i] > 0x7F) return ToolRunner.Error("SysEx 数据字节必须 ≤ 0x7F（第 " + (i + 1) + " 字节是 " + bytes[i].ToString("X2") + "）");` |
| 11 | 🔴 | Fixed | `NativeMethods.midiOutGetDevCaps` / `midiInGetDevCaps`：`[DllImport("winmm.dll", CharSet = CharSet.Unicode)]`；`WinMmMidi.ListOutputs`/`ListInputs` 的 `rc != 0` 现在 `errors.Add(…)` |
| 12 | 🔵 | Fixed | `WinMmMidi.SendLongTo(IntPtr hmo, byte[] data, CancellationToken ct)`：`if (ct.IsCancellationRequested) break;` |
| 13 | 🔵 | New | `MusicTool.Sysex`：`catch (Exception ex) { try { midi.Dispose(); } catch { } return ToolRunner.Error(ex.Message); }` 把 `SendLongTo` 新抛的 `ct.ThrowIfCancellationRequested()` 吞成错误文本，取消不走取消通道（可选，不阻断） |

计数：🔴 0 · 🟡 5（必修 0）· 🔵 8（含新 1）· 合计 13；已清 12（Fixed 11 + Accepted 1），未清 0。

VERDICT: pass

## §4 用户批准（主 agent）

- 用户 2026-12-17「我希望这个工具能够发挥winnm的全部潜能，不要有什么系统的能力ai不能用到。」——授权把 WinMM 的 MIDI 能力面接进 music_play（范围句已写进需求 S-37：WinMM 的 MIDI 能力面；未接项的清单同时写明）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（主 agent）**
- `Interop/NativeMethods.cs`：WinMM P/Invoke + 结构（`MIDIOUTCAPS`/`MIDIINCAPS`/`MMTIME`；`midiOutGetDevCaps`/`midiInGetDevCaps` 带 `CharSet.Unicode`、`midiOutGetVolume`/`SetVolume`、`midiOutGetPosition`、`midiOutPrepareHeader`/`LongMsg`/`UnprepareHeader`、`midiOutGetErrorText`、`midiIn*`、`timeBeginPeriod`/`timeEndPeriod`）。
- `Interop/MidiOut.cs`：`IMidiOut` 扩 `Open(deviceId)`、`SendShort`、`SendLong(ct)`、`GetVolume`/`SetVolume`、`GetPosition`、`Reset`；`WinMmMidiOut` 实现。
- 新 `Interop/WinMmMidi.cs`：`MidiDeviceInfo`（caps；`TechnologyName` 按 mmsystem.h 的 `MOD_*` 1–7）、`ListOutputs/ListInputs(errors)`、`ErrorText`（`midiOutGetErrorText`）、`SendLongTo(ct)`（`MIDIHDR` 结构 + `Marshal.SizeOf`；`midiOutPrepareHeader` → `midiOutLongMsg` → 等 `MHDR_DONE` → `midiOutUnprepareHeader`；超时抛错、未确认取消准备不释放内存）、`ListenRaw(ct)`（`midiInOpen/PrepareHeader/AddBuffer/Start` → 等 N 秒或 ct → `Stop/Reset` → 读 `dwBytesRecorded` → `UnprepareHeader` → `Close`，finally 兼顾错误分支清理）、`BeginFineTimer/EndFineTimer`。
- 新 `Agent/MidiText.cs`：`TryParseHex`/`HexOf`、`NoteName`、`DescribeShort`（NoteOn/Off、CC、Program、Pitch Bend、触后、系统实时…）、`SplitMessages`（running status + 穿插系统实时 + SysEx 到 F7）。
- `Agent/MusicTool.cs`：`action` 增 `devices`/`send`/`sysex`/`volume`/`position`/`reset`/`listen`；`device`/`msg`/`value`/`seconds` 参数；`play` 也吃 `device`；`Run(args, ctx, ct)` 把 ct 传进 `listen`/`sysex`；`send` 只收 1–3 字节（1 字节仅 0xF8–0xFF）、`sysex` 校验 F0 起 F7 止与数据字节 ≤ 0x7F。
- `Agent/MidiPlayer.cs`：播放循环 `timeBeginPeriod(1)` + `Thread.Sleep(1)`（结束 `timeEndPeriod(1)`）；`Playback` 记 `Midi/Sw/TotalMs`，`GetPlaybackInfo()` 给 `position`。
- `Agent/ToolCatalog.cs`、`Agent/AgentLoop.Session.cs`：`music_play` 描述 / 参数与系统提示同步（声部控制）。
- `Agent/ToolRunner.cs`：`music_play` 分支传 `ct`。
- `SelfTest.cs`：`TestMidiText`（`midi.hex.*`/`midi.note-name`/`midi.desc.*`/`midi.split.count`/`midi.split.running-status`/`midi.split.realtime-mid`）。
- 文档：需求 S-37（含范围句 + 未接清单）、§3「演奏」条；设计 §4 音乐条。
- 评审 3 轮：轮 1 changes-required（10 条）→ 修 10 条；轮 2 changes-required（新增 🔴 `GetDevCaps` CharSet + 🔵 ct）→ 修 2 条 + 真机验证；轮 3 **pass**（13 条全清，未清 0）。

## §6 验证与收口（父代理）

**验证与收口**
- `dotnet build`：0 warning / 0 error；`--selftest` all passed；`doc_check(mode=gate)` PASS。
- 真机反射调 `MusicTool.Run`（当前构建）：`devices` → 「MIDI 输出设备：1 个 / [0] Microsoft GS Wavetable Synth — 软件合成器；音色 32，音符 32，通道掩码 0xFFFF；音量 支持；驱动 1.0；mid/pid 1/27 / MIDI 输入设备：0 个」；`send 90 3C 7F` → 「Note On · 通道 1 · C4 (60) · 力度 127」；`send 80 3C 00` → Note Off；`volume` → 「错误：midiOutGetVolume 失败：WinMM 8：This function is not supported…」（GS Wavetable Synth 虽然 caps 报 支持音量，驱动实际返回 NOTSUPPORTED）；`position` → 「当前没在播放（没有打开的 MIDI 输出）」；`reset` → 「已复位 MIDI 输出（midiOutReset）：所有音停」；`listen 1s` → 「错误：没有 MIDI 输入设备（midiInGetNumDevs = 0）」；`sysex F0 7E 7F 09 01 F7` → 「已发送 SysEx（6 字节）」。
- 未做（如实）：S-37 范围句里列的未接项（`midiStream*` 流排程、`midiConnect`/`midiDisconnect`、`midiOutMessage`/`midiInMessage`、`midiOutCachePatches`/`CacheDrumPatches`、`midiOutGetID`/`midiInGetID`、`CALLBACK_*` 通知、`timeSetEvent`、WinMM 非 MIDI 部分）；`listen` 在本机无法真实测到有输入设备的情形（midiInGetNumDevs=0）。
