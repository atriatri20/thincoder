# 2026-12-17 · sidebar-midi-channel
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「你看一下sidebar，他给你提意见了。」（侧栏 3f12bcac 会话：music_play 全发在同一通道、钢琴音色，没有通道 10 = GM 鼓）。
> 台账 = #312「sidebar-midi-channel」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = b3e521de36cb3e3df3407998810f008f93f118b9
- **用户要求**：用户 2026-12-17「你看一下sidebar，他给你提意见了。」
- **侧栏意见**（3f12bcac「看看左边浏览器」会话）：「这个演奏工具把解析出来的所有音都按钢琴音色、在一个通道上发送，没有『通道 10 = GM 鼓』的概念」。
- **核实**：`MidiPlayer.Run` 里 `ProgramChange(0, score.Program)` / `NoteOn(0, …)` / `NoteOff(0, …)` 全硬编码通道 0 —— 属实。侧栏另一说「`[FAce]2` 被拆成单音顺序排列」经反射实测**不属实**：那份 ABC 的 `[FAce]` 四音 65/69/72/76 同 `StartMs=952.4`、`DurMs=317.5`（和弦正常）。另：它 comping 声部 `z6 [FAce]2 z2` 每小节只 10 份（L:1/12 的 4/4 要 12 份）→ 声部错位。
- **本批判据**：`MusicNote.Channel`（0–15）；`V:` 行属性 `channel=N`（1–16，10=GM 鼓）、`program=N`（0–127）生效；`%%MIDI channel N`（头部/声部内）生效；`MidiPlayer` 按音自己的通道发 NoteOn/NoteOff 并应用 per-voice program；回执列用到的通道。
- **库外 = 已查**：ABC 规范：`%%MIDI channel n`（1–16）、`%%MIDI program [c] n`（0–127）→ relevant（abcguide / abc standard 2.x）
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：侧栏想做鼓只能用钢琴音区假扮；有通道后同一套 GS Wavetable 的 GM 鼓组（ch10）就能用。

**本批条目**
- `Agent/AbcNotation.cs`：`MusicNote.Channel`；`VoiceState.Channel`；`VoiceLine`（`ParseVoiceLine` 替 `SplitVoiceLine`）认 `channel=`/`program=` 属性；头部 `%%MIDI channel N` 设默认通道；body 的 `%%MIDI channel N` 行保留进文本、`ParseMusic` 遇 `%` 行时解析；`MusicScore.Programs`（per-voice program）；音符写 `Channel`。
- `Agent/MidiPlayer.cs`：`NoteOn/NoteOff` 带 `note.Channel`，`NoteOffEntry.Channel`；开头发 `ProgramChange(0, score.Program)` + `score.Programs`。
- `Agent/MusicTool.cs`：回执加「通道：1,10」。
- `Agent/ToolCatalog.cs`：`music_play` 描述提 `channel=10` 鼓写法。
- `SelfTest.cs`：`abc.channel.voice/header/body`、`abc.program.attr`。
- 文档：设计 §4 音乐条（通道/音色）、需求 S-36 通过条件。

**关键决策**：ABC 的 channel 1–16 → 存 0-based `Channel`；`V:` 的 `program=` 0–127（ABC 惯例）；默认通道 0、默认 program = `score.Program`。

**验收对照**：build 0 error；selftest all passed；doc_check PASS；反射读 channel=9（10）。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Agent/AbcNotation.cs | — |
| thincoder-sidebar/Agent/MidiPlayer.cs | — |
| thincoder-sidebar/Agent/MusicTool.cs | — |
| thincoder-sidebar/Agent/ToolCatalog.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `AbcNotation.ParseMusic` 的 `%` 分支 `comment.IndexOf("channel", ...)` |
| 2 | 🟡 | New | `AbcNotation.StateFor` 只在新建时赋 `Channel`，而 `Parse` 的 `voiceChannel[va.Id]` 被更新 |
| 3 | 🔵 | New | `AbcNotation.TryReadVoiceField` 只取 `ParseVoiceLine(...).Id` |
| 4 | 🔵 | New | `AbcNotation.ParseVoiceLine` 的 `int.TryParse` / 越界分支静默丢弃 |

VERDICT: pass
计数：🔴 0 · 🟡 2（均为可选，不阻断）· 🔵 2

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | `AbcNotation.ParseMusic` 的 `%` 分支先判 `comment.StartsWith("%%MIDI", StringComparison.OrdinalIgnoreCase)`，普通注释不再被 `IndexOf("channel", …)` 命中；`SelfTest.TestAbcNotation` 的 `abc.channel.comment` 覆盖 |
| 2 | 🟡 | Fixed | `AbcNotation.ParseMusic` 行内声部标记分支在 `StateFor` 之后 `state.Channel = vch;`，重入声部取 `voiceChannel[vid]`；`SelfTest.TestAbcNotation` 的 `abc.channel.reentry` 覆盖 |
| 3 | 🔵 | Fixed | `AbcNotation.TryReadVoiceField` 回传 `channel`/`program`，`ParseMusic` 用 `vchAttr`/`vprogAttr` 写 `voiceChannel`/`voiceProgram`；`abc.channel.inline-attr` 覆盖 |
| 4 | 🔵 | Fixed | `AbcNotation.ParseVoiceLine` 越界与非整数分支走 `warnings.Add(key + "=" + val)`；`Parse` 头部与 `ParseMusic` body 的 `%%MIDI channel` 越界走 `warnings.Add(line)` / `warnings.Add(comment)`；`abc.channel.bad` 覆盖 |

残余观察（非本轮修复引入，不计入发现行）：`AbcNotation.Parse` 头部 `%%MIDI program` 越界仍静默丢弃——`if (num >= 0 && num <= 127) program = num;` 无 else 分支（🔵 文档卫生级）。

VERDICT: pass
计数：4 条旧条目，Fixed 4（🔴 0 / 🟡 2 / 🔵 2）；New 0。

## §4 用户批准（主 agent）

- 用户 2026-12-17「你看一下sidebar，他给你提意见了。」——授权按侧栏意见补 MIDI 通道/音色（GM 鼓通道 10）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（主 agent）**
- `Agent/AbcNotation.cs`：`MusicNote.Channel`（0–15）；`VoiceState.Channel`；`VoiceLine`/`ParseVoiceLine`（认 `channel=` 1–16、`program=` 0–127，越界/非整数进 `Warnings`）；`V:` 行与行内 `[V:… channel=]` → `voiceChannel`/`voiceProgram`（重入声部也更新 state.Channel）；头部 `%%MIDI channel N` → 默认通道；body `%%MIDI channel N` 行保留给 ParseMusic（要求 `%%MIDI` 前缀，普通注释不触发）；`MusicScore.Programs`；音符带 `Channel`。
- `Agent/MidiPlayer.cs`：`NoteOn`/`NoteOff` 用 `note.Channel`；`NoteOffEntry.Channel`；开头 `ProgramChange(0, score.Program)` + `score.Programs`。
- `Agent/MusicTool.cs`：回执加「通道：1,10」。
- `Agent/ToolCatalog.cs`：`music_play` 描述提 `channel=10` 鼓 / `program=N`。
- `SelfTest.cs`：`abc.channel.voice/header/body/comment/reentry/inline-attr/bad`、`abc.program.attr`。
- 文档：设计 §4 音乐条（`MusicNote.Channel`、channel/program 生效）；需求 S-36 通过条件加通道/音色。
- 评审 2 轮：轮 1 pass（2🟡+2🔵）→ 修 4 条；轮 2 pass（4 条全 Fixed）。
- 核实侧栏另一说：`[FAce]2` 实测是和弦（65/69/72/76 同 `StartMs=952.4`、`DurMs=317.5`）；它 comping 每小节 `z6 [FAce]2 z2` 只有 10 份（L:1/12 的 4/4 要 12 份）才是错位原因。

## §6 验证与收口（父代理）

**验证与收口**
- `dotnet build`：0 warning / 0 error；`--selftest` all passed（含 `abc.channel.*`、`abc.program.attr`）；`doc_check(mode=gate)` PASS。
- 反射实测（当前构建）：`[FAce]` 四音 65/69/72/76 同 `StartMs=952.4`、`DurMs=317.5` → 和弦正常（侧栏「拆成单音」判断不属实）。
- 未做（如实）：真机听鼓未验（用户可用 `V:n channel=10` 试）；Windows MIDI Services 新栈仍未做（#309 遗留）。
