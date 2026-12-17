# 2026-12-17 · sidebar-midi-polish
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「你再看一眼。」（侧栏 3f12bcac 第 193 条复测：4 条已修好，剩 2 条小问题 —— velocity 越界文案误导、volume 遇 NOTSUPPORTED 建议自动退化成 CC7）。
> 台账 = #315「sidebar-midi-polish」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 84f99c1ea17000bbc642331096ca177f582a5ceb
- **用户要求**：用户 2026-12-17「你再看一眼。」→ 侧栏（3f12bcac 第 193 条）复测：#314 的 4 条（position / 播放中 send/sysex / volume 提示 / velocity）已修好，剩 2 条小问题。
- **侧栏反馈**：① `velocity 0` 的 warning 写「未支持的行内字段已忽略：`%%MIDI velocity 0`」会误导（实际指令支持，是越界被拒）；② `volume` 遇 NOTSUPPORTED 时建议自动退化成 `send` 的 CC7 并注明。
- **本批判据**：① `ApplyMidiDirective` 越界 warning 带上具体原因（program 0–127 / channel 1–16 / velocity 1–127），回执前缀改「谱里有被忽略的字段」；② `volume` 写值遇 rc==8 时自动发通道 1 CC7（按 `value & 0xFFFF` 折算 0–127）并注明；读值遇 rc==8 报 WinMM 8 + 提示用 value 走退化。
- **库外 = 已查**：B 类：无外部面（CC7 = Channel Volume，正典 MIDI CC）。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：按侧栏复测剩的两条把回执文案说准、把 volume 退化做掉（否则调用方得自己分情况）。

**本批条目**
- `Agent/AbcNotation.cs`：`ApplyMidiDirective` 越界 warning 带原因后缀（`（program 需 0–127，已忽略）` / `（channel 需 1–16，已忽略）` / `（velocity 需 1–127，已忽略）`）。
- `Agent/MusicTool.cs`：`Play` 的 warn 前缀「谱里有未支持的行内字段已忽略」→「谱里有被忽略的字段」；`Volume` 写值 `rc == 8`（NOTSUPPORTED）→ 自动发通道 1 的 CC7（`value & 0xFFFF` 按 0–65535 折算 0–127）并在回执注明；读值 `rc == 8` → 报 `midiOutGetVolume 失败：WinMM 8…` + 提示用 value 走退化。
- `Agent/ToolCatalog.cs`：`volume` 描述更新（不支持时写值自动退化成通道 1 CC7）。
- `SelfTest.cs`：`abc.velocity.zero` 同时断言 warning 含「1–127」。
- 文档：设计 §4、需求 S-37 的 volume 句。

**验收对照**：build 0 error；selftest all passed；doc_check PASS；真机反射：`volume value=32639` 回执应为「已改用通道 1 的 CC7 = 63」，`%%MIDI velocity 0` 回执含「velocity 需 1–127」。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Agent/AbcNotation.cs | 不拆：633 行（越设计时线 500、未越收口线 800）；本批只改 `ApplyMidiDirective` 的 warning 文案。 |
| thincoder-sidebar/Agent/MusicTool.cs | — |
| thincoder-sidebar/Agent/ToolCatalog.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | `Agent/AbcNotation.cs` `ApplyMidiDirective` / `ReadFirstInt`（带符号输入绕过越界门） |
| 2 | 🟡 | New | `Agent/MusicTool.cs` `Volume` 的 `finally` 与 `Interop/MidiOut.cs` `WinMmMidiOut.Close`（未播放时退化 CC7 后立即关端口，效果 unverified） |
| 3 | 🔵 | New | `Agent/MusicTool.cs` `Volume`（`v.Value < 0 \|\| v.Value > 0xFFFF` 与「低 16 位左 / 高 16 位右」说明、`v.Value >> 16` 恒 0） |
| 4 | 🔵 | New | `Agent/MusicTool.cs` `Volume`（「（WinMM 8）」字面 vs `WinMmMidi.ErrorText`） |
| 5 | 🔵 | New | `Agent/MusicTool.cs` `Volume` 的 CC7 换算内联无自检（`thincoder-sidebar/SelfTest.cs` `TestAbcNotation`/`TestMidiText` 不覆盖） |

需求契合：需求档 S-37「设备不支持时写 `value` 自动退化成通道 1 的 CC7 并注明，读值报 WinMM 8」、设计档 §4 第 54 行音乐条、`ToolCatalog.Definitions()` 的 `music_play` `volume` 描述与实际 `Agent/MusicTool.cs` `Volume` 三方一致；本批判据 ①（越界 warning 带原因 + 回执前缀「谱里有被忽略的字段」）在 `Agent/AbcNotation.cs` `ApplyMidiDirective` 与 `Agent/MusicTool.cs` `Play` 落地。

VERDICT: pass
计数：🔴 0 · 🟡 2（均未标 must fix）· 🔵 3

### 轮次 2（评审子代理）

> 状态行重置：第 2 轮打回（changes-required）· 上一轮状态行 = 评审通过 → 进行中 · 2026-12-17

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | `Agent/AbcNotation.cs` `TryReadDirectiveInt`（带符号解析；`%%MIDI velocity -5` 走越界分支）；`SelfTest.cs` `abc.velocity.negative` |
| 2 | 🟡 | Accepted | `Agent/MusicTool.cs` `Volume` 的 rc==8 回执带 `owned` 时的临时端口提醒；设计 §4 已记「未播放时 CC7 发在临时端口上、回执提醒」 |
| 3 | 🔵 | Fixed | `Agent/MusicTool.cs` `Volume`（`parsed > 0xFFFFFFFFL`、错误文案、回执分别列左/右声道） |
| 4 | 🔵 | Fixed | `Agent/MusicTool.cs` `Volume`（四条回执均用 `WinMmMidi.ErrorText`，无硬编码「WinMM 8」） |
| 5 | 🔵 | Fixed | `Agent/MidiText.cs` `Cc7FromVolume` + `SelfTest.cs` `TestMidiText` 的 `midi.cc7.*` |
| 6 | 🟡 | New | `Agent/ToolCatalog.cs` `Definitions` 的 `music_play` 参数 `value` 描述「0–65535」 vs 同工具函数描述「0–4294967295」与 `Agent/MusicTool.cs` `Volume`（must fix before approval） |
| 7 | 🔵 | New | `Agent/MusicTool.cs` `Volume`（rc==8 的 `owned` 提醒写「当前没在播放」，`device` 显式给出时播放中也走该分支） |
| 8 | 🔵 | New | `Agent/AbcNotation.cs` 类头注「其余未支持的行内字段记进 Warnings」未含越界 `%%MIDI` 指令 |

需求契合：需求档 S-37「设备不支持时写 `value` 自动退化成通道 1 的 CC7 并注明，读值报 WinMM 8」与设计档 §4 音乐条同 `Agent/MusicTool.cs` `Volume` 一致；本批判据 ① 在 `Agent/AbcNotation.cs` `ApplyMidiDirective` 与 `Agent/MusicTool.cs` `Play` 的「谱里有被忽略的字段」落地。

VERDICT: changes-required
计数：🔴 0 · 🟡 1（1 条 must fix）· 🔵 2

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | `AbcNotation.TryReadDirectiveInt` 带符号解析；`SelfTest` 断言 `abc.velocity.negative` |
| 2 | 🟡 | Accepted | `MusicTool.Volume` rc==8 回执带临时端口提醒；设计档 §4 音乐条同句 |
| 3 | 🔵 | Fixed | `MusicTool.Volume` 的 `parsed > 0xFFFFFFFFL` 与「左 / 右」回执 |
| 4 | 🔵 | Fixed | 四处回执均为 `WinMmMidi.ErrorText(rc)` |
| 5 | 🔵 | Fixed | `MidiText.Cc7FromVolume` + `SelfTest` `midi.cc7.zero`/`midi.cc7.mid`/`midi.cc7.max` |
| 6 | 🟡 | Fixed | `ToolCatalog` `music_play` 的 `value` 属性描述「Volume for 'volume' (0–4294967295: low 16 bits left, high 16 bits right); omit to read」与函数描述一致 |
| 7 | 🔵 | Fixed | `MusicTool.Volume` rc==8 提醒改为中性：「这条 CC7 发在临时端口上（端口随即关闭），设备可能会重置通道音量（播放中且省略 device 时才会走正在用的端口）」 |
| 8 | 🔵 | Fixed | `AbcNotation` 类头注「被忽略的行内字段与越界 `%%MIDI` 指令（带原因）记进 Warnings。」 |

VERDICT: pass
计数：🔴 0 · 🟡 0 · 🔵 0 未解决；8 条已关闭（Fixed 6 + Accepted 2）；新增 0 条。

## §4 用户批准（主 agent）

- 用户 2026-12-17「你再看一眼。」——授权按侧栏 3f12bcac 第 193 条复测剩下的两条小问题改（velocity 越界文案、volume 遇 NOTSUPPORTED 退化成 CC7）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（主 agent）**
- `Agent/AbcNotation.cs`：`ApplyMidiDirective` 越界 warning 带原因（program 0–127 / channel 1–16 / velocity 1–127）；新增 `TryReadDirectiveInt` 带符号解析（`velocity -5` 不再被当 5）；类头注改「被忽略的行内字段与越界 `%%MIDI` 指令（带原因）记进 Warnings」。
- `Agent/MusicTool.cs`：`Play` 的 warn 前缀「谱里有未支持的行内字段已忽略」→「谱里有被忽略的字段」；`Volume` 重写：`value` 按 long 解析 0–0xFFFFFFFF（低 16 左 / 高 16 右），`rc == 8`（NOTSUPPORTED）退化成通道 1 的 CC7（`MidiText.Cc7FromVolume`）并注明（临时端口提醒用中性措辞），读值 rc==8 报 WinMM 8 + 提示用 value；回执统一用 `WinMmMidi.ErrorText(rc)`。
- `Agent/MidiText.cs`：`Cc7FromVolume(uint)` 纯函数。
- `Agent/ToolCatalog.cs`：`music_play` 描述与 `value` 参数描述均改为 0–4294967295，volume 退化说明。
- `SelfTest.cs`：`abc.velocity.zero` 加强（含「1–127」文案）、`abc.velocity.negative`、`midi.cc7.zero/mid/max`。
- 文档：设计 §4 音乐条、需求 S-37 通过条件（volume 句）。
- 评审 3 轮：轮 1 pass（5 条可选）→ 修 5 条；轮 2 changes-required（🟡 ToolCatalog `value` 参数上限 + 🔵×2）→ 修 3 条；轮 3 pass。

## §6 验证与收口（父代理）

**验证与收口**
- `dotnet build`：0 warning / 0 error；`--selftest` all passed；`doc_check(mode=gate)` PASS。
- 真机反射（当前构建）：`volume value=32639`（没在播放）→「midiOutSetVolume 不支持（WinMM 8：…）；已改用通道 1 的 CC7 = 63（由 value 32639 换算）代替；注意：这条 CC7 发在临时端口上（端口随即关闭），设备可能会重置通道音量（播放中且省略 device 时才会走正在用的端口）」；`volume`（读）→「错误：midiOutGetVolume 失败：WinMM 8：…；读不了音量，设音量可用 value（会自动退化成通道 1 的 CC7）」；`play` 带 `%%MIDI velocity 0` →「…；注意：谱里有被忽略的字段：%%MIDI velocity 0（velocity 需 1–127，已忽略）」；`play` 带 `%%MIDI velocity -5` →「…（velocity 需 1–127，已忽略）」。
- 未做 / unverified（如实）：未播放时 volume 退化的 CC7 发在临时端口上，端口关闭后设备是否保留通道音量无法测（回执已如实提醒）；`listen` 仍无输入设备。
