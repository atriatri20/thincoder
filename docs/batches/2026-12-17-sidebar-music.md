# 2026-12-17 · sidebar-music
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「两种栈能够都支持吗？只需要在sidebar做。」→「可以，新栈以后再测，先测通老的就行。」→「或者新栈等以后再加，你先把抽象层做了。」。
> 台账 = #309「sidebar-music」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = aff5a0ca6d1a188313ae3e9b0439e26942b96138
- **用户要求**：用户 2026-12-17「两种栈能够都支持吗？只需要在sidebar做。」→「可以，新栈以后再测，先测通老的就行。」→「或者新栈等以后再加，你先把抽象层做了。」——在 sidebar 里做 MIDI 输出抽象层（`IMidiOut`）+ WinMM 老栈后端 + ABC 谱到事件表 + `music_play` 工具；Windows MIDI Services 新栈以后按同一接口接。
- **实读现状**：sidebar 现有六件工具（`ToolCatalog` / `ToolRunner`）；仓库无音乐/音频代码。`docs/sidebar/design/PROJECT.md` §4 的工具清单没有音乐项。
- **本机**：Win11 23H2（`Build=22631.6199`）——Windows MIDI Services 要 25H2+（官方页「currently 25h2 and later」∥ GitHub releases「Minimum OS version: Windows 11 25h2」），本机没有；WinMM 被官方说明为在 25H2 上 repoint 到新服务，仍可用。
- **库外 = 已查**：`Windows MIDI Services supported OS` → Microsoft 官方页 ∥ GitHub releases（限 25H2+）；`WinMM repointed` → SDK overview 页（「The existing WinMM and WinRT MIDI 1.0 APIs have been repointed to the new Windows Service」）。
- **本批判据**：抽象层先落地（`IMidiOut` 接口 + `WinMmMidiOut` 实现 + 工厂），ABC 子集解析成事件表，`music_play` 工具播出去；新栈后端以后加，不动接口。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：用户要「agent 看谱或编曲就能播放」。没有工具就只能嘴上说；把 MIDI 输出抽成 `IMidiOut` 一层，事件流与后端解耦——现在 WinMM（本机 23H2 能跑），以后 Windows MIDI Services（25H2+）按同一接口接入，只换实现。

**本批条目（覆盖）**
- `Interop/MidiOut.cs`（新）：`IMidiOut`（`Name`/`Open`/`NoteOn`/`NoteOff`/`ProgramChange`/`AllNotesOff`/`Close`）+ `WinMmMidiOut`（winmm `midiOutGetNumDevs`/`midiOutOpen`/`midiOutShortMsg`/`midiOutReset`/`midiOutClose`，`MIDI_MAPPER`）+ `MidiOut.Create()` 工厂（现在返回 WinMM）。
- `Agent/AbcNotation.cs`（新）：ABC 子集解析 → `MusicScore`（`Title` / `TempoBpm` / `Program` / `Notes[]`：`StartMs` / `DurMs` / `Note` / `Velocity` / `TotalMs`）。
- `Agent/MidiPlayer.cs`（新）：后台线程按 `StartMs` 发 NoteOn/NoteOff，可 `Stop()`。
- `Agent/MusicTool.cs`（新）：`music_play` 工具（`action` = play | stop；`abc` 文本或 `path` 文件）。
- `Interop/NativeMethods.cs`：winmm 5 个 P/Invoke。
- `Agent/ToolCatalog.cs`：第 7 件工具 `music_play`；`Agent/ToolRunner.cs`：`Summarize` 与 `ExecuteAsync` 分派。
- `SelfTest.cs`：`catalog.seven` + `abc.*` 断言（音高/八度/升降号/时值/和弦/休止/调号/速度/总时长）。
- 文档：sidebar 需求 S-36 + §3 首版约定；设计 §4 音乐条。

**关键决策**
- 抽象层：`IMidiOut` + `MidiOut.Create()` 工厂；新栈后端（WinRT `Windows.Devices.Midi2`）以后接同一接口，本批不动接口。
- 本批只用 WinMM 后端（本机 23H2 可用）；Windows MIDI Services 要 25H2 + SDK runtime，以后。
- `music_play` 不需要确认卡（只发声、不写文件）。
- ABC 子集：头 `T`/`M`/`L`/`Q`/`K`/`%%MIDI program`；音名 A–G a–g + `^`/`_`/`=` + `'`/`,`；时值数字与 `/`；休止 `z`/`x`；和弦 `[CEG]`；小节线；调号升降。多声部 `V:` 与反复记号不展开（忽略）。

**验收对照**
- build 0 error；`--selftest` all passed（含 `abc.*`）；`doc_check` PASS；本机 `midiOutGetNumDevs` 读数可读；真机播放可试。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Interop/MidiOut.cs | — |
| thincoder-sidebar/Interop/NativeMethods.cs | — |
| thincoder-sidebar/Agent/AbcNotation.cs | — |
| thincoder-sidebar/Agent/MidiPlayer.cs | — |
| thincoder-sidebar/Agent/MusicTool.cs | — |
| thincoder-sidebar/Agent/ToolCatalog.cs | — |
| thincoder-sidebar/Agent/ToolRunner.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | New | `AbcNotation.ParseTempo` 只取 `=` 后数字 ∥ `msPerWhole = 240000.0 / Math.Max(1, bpm)` |
| 2 | 🟡 | New | `AbcNotation.ReadPitch`「if (!hasAcc) acc = keysig[idx];」（无小节内临时升降号状态） |
| 3 | 🟡 | New | `AbcNotation.Parse` 的和弦分支守卫只认 `[` 后紧跟 `\|` 或数字，`[K:G]`/`[V:1]` 落入和弦分支 |
| 4 | 🟡 | New | `MidiPlayer.Stop`「t.Join(500)」∥ `MidiPlayer.Play`「_stop = false;」（跨运行的共享停止标志） |
| 5 | 🟡 | New | `MidiPlayer.Run` 的 `catch` 空块 ∥ `WinMmMidiOut.Send`「NativeMethods.midiOutShortMsg(_hmo, msg);」（返回码未看） |
| 6 | 🟡 | New | docs/sidebar/design §4「工具（v1 六件）」∥ docs/sidebar/requirements §1「首版能力 = 对话 + 文件读写 + 命令执行 + 读图 + 拍屏幕 + 操作桌面。」 |
| 7 | 🔵 | New | `ToolCatalog` 类注「v1 六件工具的 OpenAI function 定义（JSON Schema）」∥ `ToolRunner` 类注「六件工具的确认判据、摘要与分发」 |
| 8 | 🔵 | New | `AgentLoop.SystemMessage`「可用工具读写文件、执行 PowerShell 命令、读图、截屏、操作桌面。」 |
| 9 | 🔵 | New | `MusicTool.Run`「var action = (Args.Str(args, "action") ?? "play").Trim().ToLowerInvariant();」 |

VERDICT: pass
计数：🔴 0 · 🟡 6 · 🔵 3

## §4 用户批准（主 agent）

- 用户 2026-12-17 裁定：先做抽象层 + WinMM 老栈（「可以，新栈以后再测，先测通老的就行。」→「或者新栈等以后再加，你先把抽象层做了。」），范围只在 sidebar（「只需要在sidebar做。」）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（主 agent）**
- `Interop/MidiOut.cs`（新）：`IMidiOut` 抽象（`Name`/`Open`/`NoteOn`/`NoteOff`/`ProgramChange`/`AllNotesOff`/`Close`）+ `WinMmMidiOut`（winmm） + `MidiOut.Create()` 工厂（唯一入口）。
- `Interop/NativeMethods.cs`：winmm 5 个 P/Invoke（`midiOutGetNumDevs`/`midiOutOpen`/`midiOutShortMsg`/`midiOutReset`/`midiOutClose`）+ `MIDI_MAPPER`。
- `Agent/AbcNotation.cs`（新）：ABC 子集解析 → `MusicScore`（`Title`/`TempoBpm`/`Program`/`Notes[]`/`TotalMs`）。
- `Agent/MidiPlayer.cs`（新）：每播放一个 `Playback` 上下文（各自 Stop 标志 + 线程）；6ms 步进发 NoteOn/NoteOff；异常记 `Log.Info`。
- `Agent/MusicTool.cs`（新）：`music_play` 工具（`action`=play|stop，`abc` ∥ `path`）。
- `Agent/ToolCatalog.cs`：第 7 件 `music_play`；`Agent/ToolRunner.cs`：`Summarize` + `ExecuteAsync` 分派；`Agent/AgentLoop.Session.cs`：默认系统提示加「演奏（music_play：ABC 谱 → MIDI）」。
- `SelfTest.cs`：`catalog.seven` + `TestAbcNotation`（`abc.*`）。
- 文档：需求 S-36、§1 首版能力、§3 首版约定；设计 §4 音乐条 +「工具（v1 七件）」。
- 评审 1 轮 pass + 9 条可选（6🟡 + 3🔵）全修：Q 单位折算、小节内临时升降号（小节线回落调号）、inline 字段跳过、MidiPlayer 每播放独立 Stop 标志与异常日志、`midiOutShortMsg` 返回码检查、docs/类注/系统提示件数、`action` 空串默认 play。

## §6 验证与收口（父代理）

**验证与收口**
- `dotnet build`：0 warning / 0 error（评审修后重跑）。
- `ThinCoderSidebar.exe --selftest`：all passed（含 `catalog.seven`、`abc.*`）。
- `doc_check(mode=gate)`：PASS。
- `advisor(type=code)`：VERDICT pass（9 条可选发现已全修）。
- 真机：`midiOutGetNumDevs=1`（WinMM 输出设备存在）；侧栏（pid 21452）经它自己的 `music_play` 播 C 大调音阶 → 回执「开始演奏《C Major Scale》：8 个音，4 秒，速度 120（MIDI 后端：winmm）」，日志 `20:18:31 tool music_play`。
- 未做（如实）：Windows MIDI Services 新栈后端（本机 23H2，要 25H2 + SDK runtime）；接口已留（`IMidiOut` + `MidiOut.Create()`）；「听到声音」未由我确认（回执与日志确认调用链）。
