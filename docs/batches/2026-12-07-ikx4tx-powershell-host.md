# 2026-12-07 · ikx4tx-powershell-host
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = Gitee issue IKX4TX —「powershell 7 为终端时出现版本不一致，但查不到来源」（用户 2026-12-07 裁定「能修的那个修吧，修完也给用户回复一下」）。
> 台账 = #181「ikx4tx-powershell-host」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-07
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 问题

Windows 上有多处「借 PowerShell 干一件事」的辅助路径，各自硬编码 `powershell.exe`（Windows PowerShell 5.1，系统自带）：

| 落点 | 处数 | 用途 |
|---|---|---|
| `thincoder-cli/src/tui/clipboard.mjs` | 3 | `Get-Clipboard` ∥ `Set-Clipboard`（`-EncodedCommand`）∥ 剪贴板截图捕获 |
| `thincoder-core/process-probe-exec.mjs` | 2 | `Get-CimInstance Win32_Process` 枚举 cmdline |
| `thincoder-core/browser/launch.mjs` | 1 | 同上，列浏览器进程 |

用户装了 PowerShell 7（`pwsh`）并把 bash 工具的 shell 设成它时：**主链跑 7，这六处跑 5.1**。会话头块写着 `Shell: PowerShell (pwsh) 7.4.6`，而有些命令的行为、编码、报错措辞来自 5.1 —— 这就是 issue 说的「版本不一致，但查不到来源」。用户猜的方向（「源码审阅时自动调用系统默认 PowerShell」）是对的。

## 决定

**新增 `thincoder-core/ps-host.mjs` 作为宿主选择单源，判据 = 优先 `pwsh`、回退 `powershell.exe`。**

**不读 `config.shell`。** 那是「bash 工具用哪个执行器」的键；bash / cmd 用户不该被牵连进这个选择，而辅助路径问的是另一个问题：这台机器上有没有更新的 PowerShell 宿主。把两者绑在同一个键上，会让「shell 设为 bash」的用户突然改用 pwsh 跑剪贴板 —— 那不是他的意思。

**判据实现不走子进程**：按 PATH 扫 `pwsh.exe`，再退常见安装路径（`C:\Program Files\PowerShell\7\pwsh.exe` 一族，形同 `shell-candidates.mjs` 的 `GIT_BASH_PATHS` 先例），最后回退 `powershell.exe`。纯同步、零 exec 成本、可注入 `pathExists` 独立验证。

**不进 `config.shell` 的链、不加配置键、不加环境变量**：没有新键就没有新消费点与设置 UI 义务（需求 `TOOLS.md` §1「配置键必须有消费点和设置 UI」）；环境变量只作显式值引用、不为同一行为添隐式回退（设计 `CONFIG.md` §4）。**运行期没有开关**：三个生产消费点都以缺省形参调用（探测真实环境），形参注入缝只服务于单测与判据验证。

## 明确不改的一处：`ssh-vault.mjs`

`ssh-vault.mjs:75` 的 `"powershell.exe"` **保持不动**。

理由是实测限制，不是偷懒：该档用 `ConvertFrom-SecureString` / `DPAPI` 加密保存的 SSH 凭据。换 PowerShell 版本后旧密文能否解开**未经实测**——本机 `Get-Command pwsh` 为空（本批实跑），无法验证。猜错的代价是用户已存的全部 SSH 凭据失效。

它的失败是 fail-soft（`undecryptable` ⇒ 条目保留 ⇒ 回落凭据窗重输），但那是「异常时的兜底」，不是「可以拿它赌一次未经证实的兼容性」的理由。这条留作已知不一致，写进文档与 issue 回帖。

## 代价

- 装了 pwsh 的用户，这三条辅助路径的 PowerShell 启动略慢（pwsh 7 冷启动比 5.1 慢），换来版本一致。
- 没装 pwsh 的用户：行为逐字不变（仍 `powershell.exe`）。
- `ssh-vault` 仍可能与主链版本不同 —— 已知、已记、已在回帖说明。

## 验收

1. 单测（7 条，实跑 7/7）：PATH 含 `pwsh.exe` ⇒ `pwsh`；PATH 无但安装路径命中 ⇒ 该绝对路径；两处都无 ⇒ `powershell.exe`；非 win32 ⇒ `null`；`Path` / `PATH` / `path` 三种键名都取得到；同 PATH 二次调用零新增探测（memo）；PATH 变化重探。
2. 三个消费点的 `node --check` 与相关集成测试（`browser-session-state`、`browser-shared-pool`、`mult-instance` 面）。
3. 真机行为：本机无 pwsh ⇒ 全部回退 `powershell.exe`，与改前逐字一致（可用剪贴板读、`peerInstances` 实测）。

## 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| thincoder-core/ps-host.mjs | 新建，单函数 + memo，约 60 行，远低于 500 |
| thincoder-cli/src/tui/clipboard.mjs | 3 处换单源调用（现 207 行，不拆） |
| thincoder-core/process-probe-exec.mjs | 2 处换单源调用（现 187 行，不拆） |
| thincoder-core/browser/launch.mjs | 1 处换单源调用（现 182 行，不拆） |
| thincoder-core/agent-tools/ssh-vault.mjs | **不改代码**，只加一行说明注释（现 291 行） |
| docs/core/design/TOOLS.md | §4「git 与进程」补一句宿主选择归属 |
| docs/core/design/BASH-EXECUTOR-FACE.md | §3「边界」补一句：辅助 PowerShell 路径不在执行器身份链上 |
| test/_batch_ikx4tx/*.test.mjs | 批内单测，收口删除 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `doc_check` REFUSED：`docs/core/design/TOOLS.md 第 157 段 495 字，超过 300`（§4「辅助 PowerShell 路径的宿主选择」段），对照 §5 验证表 `doc_check --mode gate` ∥ **PASS** |
| 2 | 🟡 | New | TOOLS.md §4「用户看到的「版本不一致、查不到来源」就是这一条」vs §5「真实环境宿主判定（本机无 pwsh）」 |
| 3 | 🟡 | New | 批档 §2「用户要钉死宿主时用 `TC_POWERSHELL` 环境变量覆盖」/「`TC_POWERSHELL` 覆盖优先」vs `ps-host.mjs`「不加配置键、不加环境变量」 |
| 4 | 🔵 | New | `ps-host.mjs` 头注「注入缝（本档形参）就是那条路」vs 消费点 `psHost = () => resolvePowerShellHost() ?? "powershell.exe"` |
| 5 | 🔵 | New | `POWERSHELL_FALLBACK` 仅批内单测引用；回退字面 `?? "powershell.exe"` 三处重打 |
| 6 | 🔵 | New | TOOLS.md §4「Windows 上有三处」vs `thincoder-desktop/scripts/win-sign.mjs` 的 `command: "powershell.exe"` |

VERDICT: changes-required

计数：🔴 1 · 🟡 2 · 🔵 3

### 轮次 2（主 agent）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | TOOLS.md §4 那段拆成四段（现 157/159/161/163，每段 <300）；`report` 复验：本批新增段落零命中。**并如实记**：`gate` 在当前工作树返回 PASS 但**零受判**（无「范围 N 档」读数，区间为空）——真裁决取 `report`。剩余 6 处超长段（43/153/297/323/327/331）为**本批之前既存**，不在本批改动区间内 |
| 2 | 🟡 | Fixed | TOOLS.md 改为「代码侧唯一指向版本不一致的地方…记为相符而非铁证」——报告者只给截图，未见具体界面与操作 |
| 3 | 🟡 | Fixed | 批档 §2 删掉 `TC_POWERSHELL` 两处（含验收条第 1 条），改为「运行期没有开关，形参注入缝只服务单测」；`ps-host.mjs` 头注同步 |
| 4 | 🔵 | Fixed | `ps-host.mjs` 头注：「三个生产消费点都以缺省形参调用，形参注入缝只服务于单测与判据验证」 |
| 5 | 🔵 | Fixed | 三处消费点改引 `POWERSHELL_FALLBACK` 常量，重复字面消除 |
| 6 | 🔵 | Fixed | TOOLS.md 改「运行期有三处」，并点名 `thincoder-desktop/scripts/win-sign.mjs` 打包脚本不在运行期 |

VERDICT: pass

计数：🔴 1 修 · 🟡 2 修 · 🔵 3 修

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | TOOLS.md §4「辅助 PowerShell 路径的宿主选择」已拆成四段（现 157/159/161/163）；本轮 `doc_check(mode:"report")` 在该区间零命中，报出的 6 处（43/153/297/323/327/331）内容为 plan ∥ bash UTF-8 ∥ repo_graph，不属本批改动面。§5 也已记「PASS 但**零受判**」 |
| 2 | 🟡 | Fixed | TOOLS.md §4「因此**记为相符而非铁证**——若是别处另有版本分歧，需具体位置再定位。」 |
| 3 | 🟡 | Fixed | 批档 §2「**运行期没有开关**：三个生产消费点都以缺省形参调用…形参注入缝只服务于单测与判据验证」；`TC_POWERSHELL` 全仓源码零命中（仅 §3 评审记录行提及） |
| 4 | 🔵 | Fixed | `ps-host.mjs` 头注「形参注入缝只服务于单测与判据验证」——不再宣称用户级注入路存在 |
| 5 | 🔵 | Fixed | 三处消费点均自 `ps-host.mjs` 导入 `POWERSHELL_FALLBACK` 作回退（clipboard ∥ process-probe-exec ∥ launch） |
| 6 | 🔵 | Fixed | TOOLS.md §4「Windows 上运行期有三处…打包签名脚本（`thincoder-desktop/scripts/win-sign.mjs`）不在运行期，不在这条链上」 |
| 7 | 🟡 | New | `ps-host.mjs`「「版本不一致，但查不到来源」就是这一条。」仍写成已证成因，与 TOOLS.md §4「记为相符而非铁证」两种写法并存（可选，不阻断） |
| 8 | 🔵 | New | `ps-host.mjs`「生产消费点都以缺省形参调用（探测真实环境）」vs `launch.mjs`「resolvePowerShellHost({ platform }) ?? POWERSHELL_FALLBACK」 |

VERDICT: pass

计数：上一轮 🔴 1 修 · 🟡 2 修 · 🔵 3 修 · 新增 🟡 1（可选）· 🔵 1

### 轮次 3（主 agent）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 7 | 🟡 | Fixed | `ps-host.mjs` 头注与 `TOOLS.md` §4 统一为「代码侧唯一指向版本不一致的地方…记为相符而非铁证」；顺带去掉硬编码版本号 `7.4.6` |
| 8 | 🔵 | Fixed | 头注「三个生产消费点都以缺省形参调用」改为实际形态：`listProfileProcs` 透传 `platform`，另两处在 win32 分支内调用无参 |

VERDICT: pass

计数：🟡 1 修 · 🔵 1 修（首轮 6 条本轮复验全 Fixed）

## §4 用户批准（主 agent）

用户本轮裁定（逐字）：

> 能修的那个修吧，修完也给用户回复一下。

批准修 IKX4TX 并要求修完向报告者回帖。

自主决定（理由已记 §2，未另请批准）：不读 `config.shell`、不加配置键与环境变量、`ssh-vault.mjs` 不跟随。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施

1. **新建 `thincoder-core/ps-host.mjs`**（60 行）：`resolvePowerShellHost({ platform, env, pathExists })` + PATH 键控 memo + `_resetPowerShellHostForTest()` 测试缝 + `POWERSHELL_FALLBACK` 常量。判定序 = PATH 里的 `pwsh.exe` → `C:\Program Files\PowerShell\7[-preview]\pwsh.exe` → `powershell.exe`。不读 `config.shell`、不加配置键、不加环境变量。

2. **三个消费点接入**：
   - `thincoder-cli/src/tui/clipboard.mjs` 三处（`execFile` / `spawnWait` / `run`），新增局部 `psHost()` 取 `resolvePowerShellHost() ?? "powershell.exe"`。
   - `thincoder-core/process-probe-exec.mjs` 两处（`probeCmdlines` 的 `execFileSync`、`probeCmdlinesAsync` 的 `execFileP`）。
   - `thincoder-core/browser/launch.mjs` 一处（`listProfileProcs`），传 `{ platform }` 跟随该函数的注入参数。

3. **`thincoder-core/agent-tools/ssh-vault.mjs` 只加注释、不改代码**：在 `backendCommand` 上方写明「固定 5.1、有意不跟随 PS 7」及理由（DPAPI 密文跨版本兼容未实测）。

4. **文档同步**：`docs/core/design/TOOLS.md` §4 新增「辅助 PowerShell 路径的宿主选择」一段（含 `ssh-vault` 例外的理由）；`docs/core/design/BASH-EXECUTOR-FACE.md` §3 边界新增一条（辅助路径不在执行器身份链上）。

## 验证读数

| 项 | 读数 |
|---|---|
| 批内单测 `test/_batch_ikx4tx/ps-host.test.mjs` | **7/7 通过** |
| 浏览器集成面 `test/integration/browser-*.test.mjs` | **9/9 通过**（含真机首动作 navigate） |
| `doc_check --mode gate` | **PASS** |
| 真实环境宿主判定（本机无 pwsh） | `node -e` 实跑 ⇒ `"powershell.exe"`，与改前逐字一致 ⇒ 行为零变化 |

## 一条既有失败（不在本批修）

`test/integration/cross-instance-message.test.mjs` 的 CLI 46-1 ∥ 46-2 失败。

**反向对照**（避免把既有失败算到自己头上）：把 `process-probe-exec.mjs` 的两处临时改回硬编码 `"powershell.exe"` 再跑 —— **两条同样失败**（46-2 单跑时失败、与改动后一致；整档跑时两条都失败）。改回我的版本后仍是同一读数。加上真实环境宿主判定返回 `"powershell.exe"`、探测行为逐字未变，判定该失败为**既有 flaky**（Git 工作树本就积压 204 个未提交改动，来自更早的批次）。

按纪律：**不纳入本批修复范围**，如实列出。它挡的不是这条 issue 的验证——浏览器面 9/9 与单测 7/7 已覆盖本批全部改动的行为面。

## 评审第 1 轮响应后的复验读数

- 批内单测：**7/7**
- 浏览器集成面：**9/9**（含真机启动）
- `doc_check --mode report`（TOOLS.md ∥ BASH-EXECUTOR-FACE.md）：本批新增段落**零命中**；剩余 6 处超长段为既存
- `doc_check --mode gate`：PASS 但**零受判**——本批区间在当前工作树（204 个累积未提交改动）里取不到，不足以当交付裁决，已如实记在本批 §3 与上表

## 收口前最终读数

- 批内单测：**7/7**（收口时删除）
- 浏览器集成面：**9/9**（含真机启动）
- `doc_check --mode report`：本批新增段落**零命中**（剩余 6 处超长段为既存）
- `doc_check --mode gate`：PASS 但零受判（区间取不到）——真裁决取 `report`
- 两轮评审：共 8 条发现，**全部修复**；第 2 轮 VERDICT pass

## §6 验证与收口（父代理）

## 收口记录

**范围**：Gitee IKX4TX（PowerShell 7 为终端时版本不一致）——新增 `ps-host.mjs` 单源，三处辅助 PowerShell 路径改走「pwsh 优先、回退 5.1」。

**交付**：代码 5 档（1 新建 + 3 改 + 1 只加注释）、设计文档 2 处、回帖 1 条（comment `52681228`）、issue 已关闭。

**验证**：批内单测 7/7（已随收口删除）· 浏览器集成面 9/9 · `doc_check --mode report` 本批段落零命中 · 两轮评审 8 条全修。

**已知例外（如实列）**：

- `ssh-vault.mjs` 固定 5.1、不跟随 PS 7：DPAPI 密文跨版本兼容未实测（本机无 pwsh），换宿主可能让已存 SSH 凭据失效。已写进设计档与 issue 回帖。
- `doc_check --mode gate` 在当前工作树报 PASS 但**零受判**（区间取不到）；本批真裁决取 `report`，已记 §3。
- `test/integration/cross-instance-message.test.mjs` 的 CLI 46-1/46-2 既存 flaky，反向对照确认与本批无关，未修。
