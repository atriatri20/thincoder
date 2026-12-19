# 2026-12-17 · sidebar-music-polyphony
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「你看一下sidebar的会话，它多声部的midi放不出来，变成轮流放了。」。
> 台账 = #310「sidebar-music-polyphony」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 5a12e6c298a32d26059a8fbbd503c8b76524d4ff
- **用户要求**：用户 2026-12-17「你看一下sidebar的会话，它多声部的midi放不出来，变成轮流放了。」
- **实读现状**：sidebar 会话 f469 最后一次 `music_play`（idx 953）传的 abc 是双声部：`…K:C\nV:1\n<旋律>\nV:2\n<伴奏>`；回执「252 个音，80 秒」——单声部版 101 个音 40 秒，正好翻倍 ⇒ 两段串行。
- **根因**：`AbcNotation.Parse` 把 body 当一条流：`V:1`/`V:2` 行被当普通字符跳过，两个声部的音符首尾相接、共用同一个 `now`。
- **本批判据**：`V:` 行切声部 → 每声部独立时间线（从 0 起）与独立临时升降号状态 → 合并后按 `StartMs` 稳定排序；`TotalMs` 取声部最大值。
- **库外 = 已查**：B 类：无外部面（ABC 多声部语法为既有知识面）。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：多声部（旋律+伴奏）谱要同时发声，现在变成轮播——用户听到长度直接翻倍、杂乱。

**本批条目（覆盖）**
- `Agent/AbcNotation.cs`：`Parse` 按 `V:` 行切声部（`V:1` / `V:2 name="..."` 取首 token）；新增 `ParseVoice`（每声部独立 `now` 从 0、独立 `accState`）；解析完 `OrderBy(StartMs)` 稳定合并；`TotalMs` = 各声部最大。单声部行为不变。
- `SelfTest.cs`：`abc.poly.count` / `abc.poly.parallel` / `abc.poly.total` 三条断言。
- 文档：设计 §4 音乐条「多声部 `V:` 按声部分轨并行…（#310）」；需求 S-36 通过条件加「多声部（`V:` 分段）按声部并行发声、不首尾相接」。

**关键决策**
- 声部时间线各自从 0 起（标准 ABC 多声部对齐）；不展开反复；`V:` 的属性（name= 等）忽略。
- 合并用 LINQ `OrderBy`（稳定排序）保持同拍和弦/多声部原有次序。

**验收对照**
- build 0 error；selftest all passed（含 `abc.poly.*`）；doc_check PASS；会话里那份 V:1/V:2 谱 `TotalMs` 应回到 ~40s（不再 80s）。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Agent/AbcNotation.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

**第 1 轮 · 全范围代码评审（AbcNotation.cs / SelfTest.cs）**

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | AbcNotation.cs Parse 的 `line.StartsWith("V:", StringComparison.Ordinal)` 与 ParseVoice 的「inline 字段（[K:G] / [V:1] 等）：整段跳过，不算音也不推进时间」；需求 §5「用户可见的功能缺口不得静默略过」 |
| 2 | 🟡 | New | AbcNotation.cs Parse 的 `voiceBodies[curVoice].Append(line).Append('\n');` 与 ParseVoice 音符分支的 `now += durMs;` |
| 3 | 🔵 | New | SelfTest.cs TestAbcNotation 的 `poly` 用例与 `abc.poly.parallel` |
| 4 | 🔵 | New | AbcNotation.cs `Parse` |
| 5 | 🔵 | New | 批档 §2 验收对照「会话里那份 V:1/V:2 谱 `TotalMs` 应回到 ~40s」（§5/§6 无读数） |

计数：🔴 0 · 🟡 2（均须在批准前修）· 🔵 3
VERDICT: changes-required

### 轮次 2（评审子代理）

**第 2 轮 · 全范围复核（AbcNotation.cs / SelfTest.cs / ToolCatalog.cs）**

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | AbcNotation.ParseMusic 的 inline 字段分支「inline 字段（[K:G]、[M:4/4] 等）：整段跳过，不算音也不推进时间」；需求 §5「用户可见的功能缺口不得静默略过」、S-36「调号、时值、速度、和弦、休止、八度与升降号按谱面走」 |
| 2 | 🔵 | New | AbcNotation.Parse 的 `V:` 字段行分支：`music.Append("\n[V:").Append(VoiceIdOf(line.Substring(2))).Append("]\n");` 之后 `continue` |
| 3 | 🔵 | New | AbcNotation.VoiceIdOf 的 `var sp = id.IndexOf(' ');` |
| 4 | 🔵 | New | AbcNotation.ParseMusic 的 `var e = s.IndexOf(']', p + 1);   // [| 或 |1 之类的小节记号` |
| 5 | 🔵 | New | 批档 §5/§6 仍为空；§2 验收对照「会话里那份 V:1/V:2 谱 `TotalMs` 应回到 ~40s」 |

计数：🔴 0 · 🟡 1（须在批准前修）· 🔵 4
VERDICT: changes-required

### 轮次 3（评审子代理）

**第 3 轮 · 全范围复核与收敛（AbcNotation.cs / SelfTest.cs / MusicTool.cs / ToolCatalog.cs）**

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | AbcNotation.ParseMusic 的 inline 字段分支调 `ApplyInlineField(field, state, warnings)` 与 MusicTool 的 `score.Warnings`（`"；注意：谱里有未支持的行内字段已忽略："`） |
| 2 | 🔵 | Fixed | AbcNotation.Parse body 的 `V:` 分支：`if (after.Length > 0) music.Append(' ').Append(after);   // V:1 C D → 行尾的乐谱保留` |
| 3 | 🔵 | Fixed | AbcNotation.SplitVoiceLine 的 `Split(new[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries)` |
| 4 | 🔵 | Fixed | AbcNotation.ParseMusic 的 `// [1 / [2 房子记号：只跳 '[' 和数字`（`p++; while (p < s.Length && char.IsDigit(s[p])) p++; continue;`） |
| 5 | 🔵 | Unfixed | 批档 `## §5 实施记录（实施者：主 agent ∥ coder）` 与 `## §6 验证与收口（父代理）` 仍无正文；§2 验收对照「会话里那份 V:1/V:2 谱 `TotalMs` 应回到 ~40s」 |
| 6 | 🟡 | New | AbcNotation.SplitVoiceLine 的 `if (eq > 0) continue;` 与 `if (tk.Length > 0 && tk[0] == '"') continue;` + ParseMusic 的 `if (c == '"') { var e = s.IndexOf('"', p + 1); p = e < 0 ? s.Length : e + 1; continue; }`（`V:2 name="Bass Guitar"` 的余词进乐谱段，产生幽灵音符并可吞掉后续谱面） |
| 7 | 🟡 | New | AbcNotation.Parse body 字段行分支的 `continue;   // 其余字段行（K:/L:/M:/Q:/T:/p:/w:/W: …）：跳过，不当音符`；需求 §5「用户可见的功能缺口不得静默略过」（与第 2 轮 #1 同类：行内 `[K:]`/`[Q:]` 已生效，整行 `K:`/`Q:` 仍静默丢弃） |
| 8 | 🔵 | New | AbcNotation.Parse 的 `score.TempoBpm = bpm;`（行内 `[Q:]` 改速后回执仍报头部速度） |
| 9 | 🔵 | New | AbcNotation.ApplyInlineField 的 `state.MsPerWhole = 240000.0 / Math.Max(1, ParseTempo(val));`（速度只改当前声部，其余声部保持头部速度，会错位） |
| 10 | 🔵 | New | AbcNotation.Parse 头部循环的 `else if (tag == 'K') { key = val; inBody = true; }` 后 `continue;`（`K:` 之前或整首无 `K:` 时的 `V:` 行被当未知字段吞掉） |

新增：🔴 0 · 🟡 2（均为可选，不阻塞）· 🔵 3；上轮 5 条：4 Fixed · 1 Unfixed
VERDICT: pass

## §4 用户批准（主 agent）

- 用户 2026-12-17「你看一下sidebar的会话，它多声部的midi放不出来，变成轮流放了。」——授权修 `AbcNotation` 的多声部按声部并行。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（主 agent）**
- `Agent/AbcNotation.cs`：`Parse` 先收集乐谱文本（`V:` 行 → `[V:id]` 内联，行尾乐谱保留；整行 `K:`/`Q:`/`M:`/`L:`/`T:`/`P:` → `[字段]` 内联；头部 `V:` 记 `headerVoice`，music 开头补 `[V:id]`）；`ParseMusic` 扫描：`[V:id]` 切声部（每声部 `VoiceState` 带 `Keysig`/`Acc`/`Now`/`Notes`，从 0 起算）；`[K:]` 换调、`[Q:]` 换速（`TempoState` 全局共享，`Changed` 标记）；其余行内字段进 `Warnings`；`[|` 双小节线、`[1`/`[2` 房子记号不吞后续；`ReadPitch` 失败不推进时间；`SplitVoiceLine` 按引号感知拆属性（`name="Bass Guitar"`）并保留 `V:1 C D` 行尾乐谱；合并后 `OrderBy(StartMs)` 稳定排序；`TotalMs` = 各声部 `Now` 最大。
- `MusicScore` 加 `Warnings` / `HasTempoChange`；`MusicTool` 回执附 warning 与变速提示；`ToolCatalog` 的 `music_play` 描述补多声部写法。
- `SelfTest`：`abc.poly.count/start-zero/v2-second/total/uneven-count/uneven-total/reentry/inline`、`abc.field.skip`、`abc.inline-key/q/warning`、`abc.voice-line-music/voice-tab-id/voice-quoted-attr`、`abc.house`、`abc.body-kq`、`abc.header-v`。
- 文档：设计 §4 音乐条（多声部并行、行内/整行 K:/Q:、Warnings、V: 引号属性）；需求 S-36 通过条件加「多声部（`V:` 分段）按声部并行发声、不首尾相接」。
- 评审 3 轮：轮 1 changes-required（🟡2+🔵3）→ 修；轮 2 changes-required（🟡1+🔵4）→ 修；轮 3 pass（新增🟡2+🔵3 已顺修）。

## §6 验证与收口（父代理）

**验证与收口**
- `dotnet build`：0 warning / 0 error（每轮修后重跑）；`--selftest` all passed。
- `doc_check(mode=gate)`：PASS。
- 反射读数（当前构建，对会话里那份 `V:1`/`V:2` 双声部 ABC，1023 字符）：`notes=252`、`TotalMs=40000`（修前 80000）、`tempo=120`、`warnings=0`、`StartMs` min/max = `0 / 39000`。
- 未做（如实）：真机重放听声未做（用户可自听）；Windows MIDI Services 新栈仍未做（#309 遗留）。
