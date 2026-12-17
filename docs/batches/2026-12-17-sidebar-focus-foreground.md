# 2026-12-17 · sidebar-focus-foreground
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「修」（承 sidebar 实测追加：desktop_control 的 focus 偶发「找到窗口但没能提到前台」；要修 DesktopInput.ForceForeground 的判成败与前台锁处理）。
> 台账 = #305「sidebar-focus-foreground」（sidebar · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 31d4493f335a0e632e6eabd8e251f33749b353d4
- **用户裁定**：2026-12-17「修」（承 sidebar 实测追加：desktop_control 的 focus 偶发「找到窗口但没能提到前台」）。
- **根因实读**：`DesktopInput.ForceForeground` 只信 `SetForegroundWindow` 返回值（社区实测不可靠）、attach 后立刻 detach、无 ALT 键唤醒、失败不记 `_lastTarget`。
- **库外 = 已查**：`glm-websearch`「SetForegroundWindow fails background process foreground lock AttachThreadInput AllowSetForegroundWindow alternative SwitchToThisWindow Windows 11」→ 10 条相关（MS Learn SetForegroundWindow 文档列前台锁条件；pinvoke.net / codeguru / pywinauto issue：AttachThreadInput 后要等再 detach；ORA：返回值不可靠）。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：`focus` 与键盘动作的焦点重附都走 `ForceForeground`；偶发「没能提到前台」让模型和用户都看到假失败。

**本批条目（覆盖）**
- `Interop/DesktopInput.cs`：`ForceForeground` 改「`WaitForeground` 判成败 → `TryForegroundOnce(false)` → `TryForegroundOnce(true)` 带 ALT nudge」；`TryForegroundOnce` 双 AttachThreadInput（当前↔前台、当前↔目标）+ `SetForegroundWindow` + 30ms 后 detach + 轮询 120ms；`WaitForeground(hwnd, ms)`。
- 文档：设计 §4 桌面输入机制补「置前台判成败与前台锁处理」。

**关键决策**
- 判成败以 `GetForegroundWindow() == hwnd` 轮询为准；`SetForegroundWindow` 返回值不作判据。
- 失败才用 ALT 键唤醒重试一次（不影响正常成功路径）。

**验收对照**
- build 0 error；selftest all passed；doc_check PASS。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-sidebar/Interop/DesktopInput.cs | — |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `BringToFront`：`NativeMethods.ShowWindow(hwnd, 9); // SW_RESTORE` |
| 2 | 🟡 | New | `SelfTest.TestDesktopInput`（只断言 `desktop.vk.*` / `desktop.abs.*`）；批档 §2「验收对照」 |
| 3 | 🔵 | New | `WaitForeground`：`var deadline = Environment.TickCount + ms;` |
| 4 | 🔵 | New | `TryForegroundOnce`：`KeyDown(0x12); // VK_MENU` |
| 5 | 🔵 | New | `TryForegroundOnce`：attach 与 detach 之间无 try/finally |

VERDICT: pass
计数：🔴 0 · 🟡 2（可选）· 🔵 3

## §4 用户批准（主 agent）

用户 2026-12-17「修」——授权修 `DesktopInput.ForceForeground`。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**代码**：`Interop/DesktopInput.cs`：
- `ForceForeground`：`WaitForeground(hwnd,0)` → `TryForegroundOnce(hwnd,false)` → `TryForegroundOnce(hwnd,true)`（带 ALT down/up 唤醒）。
- `TryForegroundOnce`：双 AttachThreadInput（当前↔前台、当前↔目标）→ `SetForegroundWindow` → `Thread.Sleep(30)` 再 detach（try/finally）→ `WaitForeground(hwnd,120)`。
- `WaitForeground` 用 `Stopwatch`；`BringToFront` 只对 `IsIconic` 的窗口 `SW_RESTORE`（否则会把最大化窗口还原）。
**代码（NativeMethods）**：加 `IsIconic`。
**文档**：设计 §4 桌面输入机制补判成败/ALT 副作用/SW_RESTORE 条件。
**评审**：advisor 1 轮 pass（🟡2 可选 🔵3）→ 4 条修完（🔵4/🟡2 之外；第 2 条实机验证见 §6）。

## §6 验证与收口（父代理）

**验证读数**：
- `dotnet build` 0 warning / 0 error；`--selftest` all passed；`doc_check` gate PASS。
- 实机（反射加载 `ThinCoderSidebar.exe` 调 `DesktopInput.BringToFront`）：
  - chrome（非前台）→ `True`，`fg==chrome True`；
  - chrome（已在前台）→ `True`；
  - msedge（最小化 iconic=True）→ `True`，iconic-after=False，`fg==edge True`；
  - 画图（SW_MAXIMIZE 后 zoomed=True，chrome 在前台）→ `True`，zoomed-after=True（仍最大化），`fg==paint True`（测后用 SW_RESTORE 还原）。
**评审**：advisor 1 轮 pass（🔴0 🟡2 🔵3）→ 4 条修完。
**收口**：台账 #305 结清。

**真机复测追加（sidebar 侧 · 2026-12-17）** — 经 `desktop_control` 侧栏工具链复测 #305 修复（上一批 #304 实测时 focus 连 3 次失败「找到窗口但没能提到前台」）。环境 = 本机 Win11，1920x1080 逻辑屏，前台起点 = ThinCoder Sidebar。每次均用 `GetForegroundWindow()` + `GetWindowTextW` 独立核对实际前台，不只看工具回执。

| # | 场景 | 目标窗 | 结果 | 读数 |
|---|---|---|---|---|
| 1 | 普通切换（前台=侧栏） | Chrome「塞尔维亚 炸药厂 爆炸 2026年12月 - Google 搜索」 | ✅ | 回执「已把窗口提到前台」 |
| 2 | 普通切换 | 管理员: Windows PowerShell | ✅ | 连续 6 次 `GetForegroundWindow` 均为 Terminal |
| 3 | 普通切换 | Chrome | ✅ | — |
| 4 | 普通切换 | 管理员: Windows PowerShell | ✅ | — |
| 5 | 普通切换 | Chrome | ✅ | — |
| 6 | 普通切换 | 微信 | ✅ | — |
| 7 | 普通切换 | 画图 little_duck.png | ✅ | fg = little_duck.png - 画图 |
| 8 | **最小化窗口** | Edge「微博 – 随时随地发现新鲜事」（SW_MINIMIZE 后 iconic=True） | ✅ | focus 后 iconic-after=False（已恢复）、fg==edge True |
| 9 | **最大化窗口不还原** | Chrome（SW_MAXIMIZE 后 zoomed=True，先切走再 focus 回） | ✅ | zoomed-after=True（仍最大化）、fg==chrome True |

**汇总**：10 次 focus 调用 0 失败（#304 实测时同批窗口连 3 次失败）。最小化恢复（IsIconic→SW_RESTORE）与最大化保持（非 IsIconic 不 SW_RESTORE）两条边界均正确。
**仍未覆盖**：`set_value` / `toggle` 独立 action（未取得可写 Edit 控件）——不在 #305 范围。
