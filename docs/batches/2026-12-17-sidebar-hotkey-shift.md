# 2026-12-17 · sidebar-hotkey-shift
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「你自己让它测」→ 侧栏实测 #306 发现 hotkey 大写 A + ctrl 未生效（Ctrl+Shift+A）。
> 台账 = #307「sidebar-hotkey-shift」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = df9b38d487596582dec348ac3f66b39da011057d
- **用户要求**：用户 2026-12-17「你自己让它测」→ 侧栏按 #306 测试窗实走 9 步，暂露：`hotkey` 配大写 `A` + `modifiers:["ctrl"]` 时 Ctrl+A 不生效（侧栏改用 `key "a"` + ctrl 就选中了）。
- **根因实读**：`DesktopInput.PressKey` 从 `VkKeyScan('A')` 拿 0x141（高字节 bit0=Shift）→ `needShift=true` → 发的是 Ctrl+Shift+A。字母大小写不改变虚拟键（都是 VK_A=0x41）；Shift 只应来自显式 modifiers。
- **本批判据**：`AutoShift(keyName, hasModifiers)` — VkKeyScan 需 Shift 才补，但带 modifiers 的字母键不补；`key` 与 `hotkey` 同路径。
- **库外 = 已查**：B 类：无外部面。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：模型用 `hotkey` 快捷键（Ctrl+A 全选等）时常写大写字母作键名；旧逻辑自动补 Shift → Ctrl+Shift+A，全选失败。

**本批条目（覆盖）**
- `Interop/DesktopInput.cs`：`PressKey` 的 `needShift` 改 `AutoShift(keyName, mods.Length > 0)`；新增 `AutoShift(keyName, hasModifiers)` 与 `IsLetterKey`；删不再用的 `NeedsShift`。
- `SelfTest.cs`：`desktop.vk.autoshift-lower` / `autoshift-upper` / `autoshift-ctrl-a` 3 条。
- 设计档 §4「桌面输入补全（#306）」一句补「带 `modifiers` 的字母键不自动补 Shift — #307 修」。

**关键决策**
- 字母键大小写不影响 VK；Shift 只在显式 modifiers 里给。
- 非字母符号键（如 `!`）仍按 VkKeyScan 自动补 Shift。

**验收对照**
- build 0 error；selftest all passed；doc_check PASS；真机 hotkey `A`+`ctrl` 能全选。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Interop/DesktopInput.cs | — |
| thincoder-sidebar/SelfTest.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔵 | New | `SelfTest.TestDesktopInput`「desktop.vk.autoshift-upper」 |
| 2 | 🔵 | New | `DesktopInput.AutoShift`（`hasModifiers && IsLetterKey` 分支，符号键一侧无断言） |
| 3 | 🔵 | New | `docs/sidebar/design/PROJECT.md` §4「桌面输入补全（#306）」的验收项 vs `PressKey` 组合路径 |

VERDICT: pass
计数：🔴 0 · 🟡 0 · 🔵 3（合计 3）

## §4 用户批准（主 agent）

用户 2026-12-17「你自己让它测」——授权按 #306 的测试窗实走，暴露 `hotkey` 大写 `A`+`ctrl` 失效后开本批修复。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施**：`Interop/DesktopInput.cs` 的 `PressKey` 改用纯函数 `AutoShift(keyName, mods.Length > 0)`；新增 `AutoShift` + `IsLetterKey`；删不再用的 `NeedsShift`。`SelfTest.cs`：`desktop.vk.autoshift-lower` / `autoshift-upper`（相对 `VkScanState`）/ `autoshift-ctrl-a` / `autoshift-symbol-mods` 4 条。设计档 §4「桌面输入补全（#306）」一句补「带 `modifiers` 的字母键不自动补 Shift——`hotkey` 大写 `A`+`ctrl` 是 Ctrl+A 不是 Ctrl+Shift+A，#307 修」。

## §6 验证与收口（父代理）

**验证**：`dotnet build` 0 warning / 0 error；`--selftest` all passed；`doc_check` gate PASS；advisor 1 轮 pass（🔴0 🟡0 🔵3，自检相对断言与符号键断言已补，真机复验已做）。
**真机复验（经侧栏 desktop_control，对「Sidebar Input Test」的 textbox）**：操作前 `T len=203 nl=0` → `click (600,358)` → `hotkey key="A" modifiers=["ctrl"]` → `key Delete` → tree 读 `status`：**`T len=0 nl=0 head=[]`**（全选后删空；上一轮同写法只删一个字符、剩 201）。侧栏自评：「#307 修复已确认生效」。
**收口**：台账 #307 结清。
