# 2026-12-17 · sidebar-midi-fixes
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「你工具描述没更新吧？sidebar说你没改。」（侧栏 3f12bcac 会话第 145 条反馈：midiOutGetPosition 不存在、播放中 send/sysex/volume 设备占用、volume 本机不支持、力度写死 80）。
> 台账 = #314「sidebar-midi-fixes」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = cc8f216f6f9ef5bd78c53c3caf71c760dca59acc
- **用户要求**：用户 2026-12-17「你工具描述没更新吧？sidebar说你没改。」——侧栏（3f12bcac 会话第 145 条）对 #313 的实测反馈。
- **侧栏反馈**：① 🔴 `midiOutGetPosition` 在 winmm.dll 里不存在，`position` 永远报「找不到入口点」；② 🟡 播放中 `send`/`sysex`/`volume` 新开端口 → `midiOutOpen 失败：WinMM 4 设备被占用`；③ 🟡 `volume` 本机无效（WinMM 8 NOTSUPPORTED，建议导向 `send` 的 CC7/CC11）；④ 🔵 力度写死 80；⑤ 🔵 `listen` 本机无输入设备测不到。
- **我方核实**：PowerShell GetProcAddress 导出表：`midiOutGetPosition` NO、`waveOutGetPosition` YES、`midiOutGetVolume`/`SetVolume`/`GetDevCapsW`/`LongMsg`/`midiInOpen` YES → ①②③ 属实。工具描述在 #313 已更新（侧栏第 100 条未读码直接调 `devices` 即证），但描述里 `position` / `volume` 的说法要随修同步。
- **本批判据**：删 `midiOutGetPosition` P/Invoke + `IMidiOut.GetPosition`；`position` 只用播放线程 `Stopwatch`（elapsed/total）；`send`/`sysex`/`volume` 播放中复用 `MidiPlayer` 现用句柄；`play` 先 `Player.Stop()` 再开新端口；volume 失败提示 CC7/CC11；`%%MIDI velocity N` 调力度。
- **库外 = 已查**：winmm.dll 导出表实查（GetProcAddress）→ `midiOutGetPosition` 不存在（relevant）。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：修侧栏实测出的 3 个真问题（position 挂在不存在导出上、播放中发不了消息、volume 无提示）+ 2 个改进（力度可调、描述对齐）。

**本批条目**
- `Interop/NativeMethods.cs`：删 `midiOutGetPosition` 声明、`MMTIME` 结构、`TIME_*` 常量。
- `Interop/MidiOut.cs`：`IMidiOut`/`WinMmMidiOut` 删 `GetPosition`。
- `Agent/MusicTool.cs`：`Position()` 只用 `GetPlaybackInfo()` 的 elapsed/total；新增 `OpenMidi(args, out owned)`——`device` 省略且正在播放时复用 `MidiPlayer` 现用句柄（借来的不 Dispose）；`Play` 先 `Player.Stop()` 再 `midi.Open`；`volume` 失败带 CC7/CC11 提示。
- `Agent/AbcNotation.cs`：`VoiceState.Velocity`（默认 80）；头/体 `%%MIDI velocity N`（1–127）；音符带 `state.Velocity`。
- `Agent/ToolCatalog.cs`：`music_play` 描述更新（position 为 Stopwatch 进度；volume 设备可能不支持 → 用 send CC7/CC11；`%%MIDI velocity N`；播放中 send/sysex/volume 复用句柄）。
- `SelfTest.cs`：`abc.velocity.header` / `abc.velocity.body`。
- 文档：需求 S-37 通过条件（去 midiOutGetPosition、加句柄复用与 velocity）；设计 §4 音乐条。

**验收对照**：build 0 error；selftest all passed；doc_check PASS；真机反射：`position` 不再报错、播放中 `send` 成功（不再是 WinMM 4）、连发 `play` 不再 WinMM 4。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Interop/NativeMethods.cs | — |
| thincoder-sidebar/Interop/MidiOut.cs | — |
| thincoder-sidebar/Agent/MusicTool.cs | — |
| thincoder-sidebar/Agent/AbcNotation.cs | 不拆：633 行（越设计时线 500、未越收口线 800）；本批只加 `%%MIDI velocity` 并抽出共用的 `ApplyMidiDirective`，未动 `Parse`/`ParseMusic` 的边界；拆分另开批。 |
| thincoder-sidebar/Agent/ToolCatalog.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | 批次档 §2「受影响文件（机读清单）」里 `thincoder-sidebar/Agent/AbcNotation.cs` 那行的方案格只有 `—`；CODE-TIER §2.1（设计时 500 线）· METHODOLOGY F-R24b |
| 2 | 🔵 | New | `thincoder-sidebar/Interop/MidiOut.cs` · `IMidiOut` 类型注释「音量、位置、复位」 |
| 3 | 🔵 | New | `MusicTool.OpenMidi` ∥ `MidiPlayer.Run` 的 finally `midi.Close()` |
| 4 | 🔵 | New | `MusicTool.Reset` |
| 5 | 🔵 | New | `AbcNotation.Parse` 的 `%%MIDI velocity` 分支 |
| 6 | 🔵 | New | `AbcNotation.Parse` / `AbcNotation.ParseMusic` |

计数：🔴 0 · 🟡 1（must fix before approval）· 🔵 5

VERDICT: changes-required

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | 批次档 §2「受影响文件（机读清单）」AbcNotation 行第二列已写处置与理由（不拆 + 越设计时线 500/未越收口线 800 + 拆分另开批） |
| 2 | 🔵 | Fixed | `IMidiOut` 类型注释：能力清单已去掉「位置」，并新增「位置不在接口上：WinMM 没有 MIDI 输出位置 API」一行 |
| 3 | 🔵 | Fixed | `MidiPlayer.SyncRoot` + `Run` finally 的 `lock (_sync) { try { midi.Close(); } catch { } }`；`MusicTool.Send`／`Sysex`／`Volume` 都在 `lock (Player.SyncRoot)` 内借用句柄 |
| 4 | 🔵 | Fixed | `MusicTool.Reset` 播放中改走 `info.Midi.Reset()`，回执「已复位 MIDI 输出（midiOutReset，播放中的那个设备）：所有音停」 |
| 5 | 🔵 | Fixed | `AbcNotation.ApplyMidiDirective` 的 velocity 分支；`SelfTest` 的 `abc.velocity.zero` 断言 0 被拒并记 warning |
| 6 | 🔵 | Fixed | `AbcNotation.ApplyMidiDirective` 由头循环与 `ParseMusic` 共用，两份重复解析已合并 |
| 7 | 🔵 | New | `MusicTool.Reset` 非播放分支 `if (rc != 0) return …` 早退不 Dispose，WinMM 输出端口泄漏 |
| 8 | 🔵 | New | `AbcNotation.Parse` 的 velocity 注释（0–127）与 §2「头/体 `%%MIDI velocity N`（0–127）」与本批实现的 1–127 不符 |

计数：8 条（Fixed 6 / New 2）；未解决 🔴 0、未解决 🟡 0；新增 🔵 2，均为可选，不阻断。

VERDICT: pass

## §4 用户批准（主 agent）

- 用户 2026-12-17「你工具描述没更新吧？sidebar说你没改。」——授权按侧栏 3f12bcac 第 145 条的实测反馈修（position/设备占用/volume 提示/力度）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（主 agent）**
- `Interop/NativeMethods.cs`：删 `midiOutGetPosition` 声明、`MMTIME` 结构、`TIME_*` 常量（winmm.dll 导出表实查无此函数）。
- `Interop/MidiOut.cs`：`IMidiOut`/`WinMmMidiOut` 删 `GetPosition`；接口注释更新（位置不在接口上，WinMM 无 MIDI 输出位置 API）。
- `Agent/MusicTool.cs`：`Position()` 只用 `GetPlaybackInfo()` 的 elapsed/total；新增 `OpenMidi(args, out owned)`（`device` 省略且正在播放时复用 `MidiPlayer` 现用句柄，借来的不 Dispose）；`Play` 先 `Player.Stop()` 再 `midi.Open`；`Reset` 先在锁内对播放中的句柄 `Reset()` 再 `Stop()`（不再错开 MIDI_MAPPER），无播放时才按 `device` 开端口；`Send`/`Sysex`/`Volume` 包在 `lock (Player.SyncRoot)` 内（防播放线程 `Close` 竞态）；`volume` 失败带 `VolumeHint`（CC7/CC11）；`Reset` 提前返回补齐 Dispose。
- `Agent/MidiPlayer.cs`：新增 `SyncRoot`；`Run` 的 `finally` 关句柄放进 `lock (_sync)`。
- `Agent/AbcNotation.cs`：`VoiceState.Velocity`（默认 80）；`ApplyMidiDirective`（头循环与 `ParseMusic` 共用）解析 `%%MIDI program/channel/velocity`；velocity 取 1–127（0 记 warning）；音符带 `state.Velocity`。
- `Agent/ToolCatalog.cs`：`music_play` 描述（position = Stopwatch 进度；volume 可能不支持→send CC7/CC11；`%%MIDI velocity N` 1–127；播放中 send/sysex/volume 复用句柄）。
- `SelfTest.cs`：`abc.velocity.header` / `abc.velocity.body` / `abc.velocity.zero`。
- 文档：设计 §4 音乐条、需求 S-37 通过条件。
- 评审 2 轮：轮 1 changes-required（1🟡 + 5🔵）→ 修 6 条；轮 2 pass（另修 2 条新 🔵：Reset 提前返回 Dispose、注释/§2 的 velocity 范围）。

## §6 验证与收口（父代理）

**验证与收口**
- `dotnet build`：0 warning / 0 error；`--selftest` all passed；`doc_check(mode=gate)` PASS。
- 导出表实查（PowerShell GetProcAddress）：`midiOutGetPosition` NO、`waveOutGetPosition` YES、`midiOutGetVolume`/`SetVolume`/`GetDevCapsW`/`LongMsg`/`midiInOpen` YES。
- 真机反射（当前构建）：`play` →「开始演奏：8 个音，12 秒，速度 40（MIDI 后端：winmm）；通道：1」；播放中 `position` →「播放中：1.3 / 12 秒（进度来自播放线程 Stopwatch）」（不再报 midiOutGetPosition）；播放中 `send B0 07 64` →「已发送 B0 07 64：CC · 通道 1 · 控制器 7 = 100」；播放中再 `play` → 正常「开始演奏…」（不再 WinMM 4）；播放中 `reset` →「已复位 MIDI 输出（midiOutReset，播放中的那个设备）：所有音停」；reset 后 `position` →「当前没在播放（没有打开的 MIDI 输出）」。
- 未做（如实）：`listen` 本机无输入设备（`midiInGetNumDevs=0`）仍测不到；`volume` 本机 GS Wavetable 仍不支持（回执带 CC7/CC11 提示）。
