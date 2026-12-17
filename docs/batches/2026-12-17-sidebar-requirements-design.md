# 2026-12-17 · sidebar-requirements-design
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17 指令「可以，开工」：在 thincoder 仓内新建子项目 ThinCoder Sidebar（.NET Framework 4.8 + WPF + WebView2 壳、agent 亦 .NET 重写）的需求档与设计档。
> 台账 = #290「sidebar-requirements-design」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：AUTO 模式已开 · 用户 2026-12-17 回「可以，开工」授权本批
批起 sha = 9b5aaec31394e692c7e51c79d4053a5874b71ed0
- **用户裁定串**：右侧常驻栏做 .NET（.NET Framework 4.8 + WPF + WebView2），壳内 agent 亦 .NET 重写、不依赖 Node、不引 Rust；项目放 thincoder 仓内新子项目；v1 能力 = 对话 + 文件读写 + 命令执行；配置兼容现有共享 `config.json`（只读、OpenAI 形 v1）；命名 `thincoder-sidebar/` + `docs/sidebar/`（ThinCoder Sidebar / 中文「侧栏」）。
- **本批判据**：`docs/sidebar/requirements/PROJECT.md`（定位 / 用户故事 S-1…S-6 逐字 / 首版约定 / C1–C9 适用性 / 边界 / 非功能）与 `docs/sidebar/design/PROJECT.md`（架构 / AppBar / WebView2 / .NET agent / 配置只读子集 / 发行 / 验证）落盘；manifest 两条 docRoot 各补 `docs/sidebar/...`。
- **就位实读**：manifest 原 6 项 requirements + 6 项 design；`docs/sidebar/` 原不存在；仓内 0 个 .rs/.cs/.cpp；`thincoder-{sidebar,dock,rail,panel,appbar,edge}` 无重名。

- 库外 = 已查：".NET Framework 4.8 Windows 11 included WebView2 preinstalled" → 3 relevant ∥ "SHAppBarMessage primary display only" → 3 relevant ∥ ".NET Framework 4.8 HttpClient SSE 60 second timeout" → 2 relevant（Learn「Install .NET Framework on Windows and Windows Server」· Learn「Application Desktop Toolbars」· windows-rs `webview` readme · StackOverflow 76365654）。

- **自动推进**：未授权 · 结束原因 = 该批收口 · 时间 = 2026-12-17
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：为 Windows 屏幕右侧常驻栏（AppBar）新开一个 .NET 子项目，先把「要什么」「怎么搭」两档立住；不做则后续实施没有判据。选 .NET 而非延续 Node/Electron：用户明确要小体量、不依赖 Node 运行时、不引 Rust。

**本批条目（覆盖）**
- 需求档 `docs/sidebar/requirements/PROJECT.md`：定位、用户故事 S-1…S-6（逐字，用户 2026-12-17 过目）、首版约定、共享契约 C1–C9 适用性、边界、非功能。
- 设计档 `docs/sidebar/design/PROJECT.md`：单进程架构、WPF + AppBar（`SHAppBarMessage` / `HwndSource.AddHook`）、WebView2 宿主与桥、.NET agent 循环（SSE 客户端 / 三件工具 / 取消）、配置只读子集、发行、验证。
- manifest：`docRoot.requirements` 加 `docs/sidebar/requirements`、`docRoot.design` 加 `docs/sidebar/design`。

**关键决策**
- 语言例外：.NET Framework 4.8 是本仓「JS ESM 为主」的例外，不改其他端口径。
- 配置只读子集（不是 loadConfig 镜像，依 `docs/core/design/CONFIG.md` §5.7）；v1 只支持 OpenAI 形 SSE；不改 `config.json`。
- AppBar 只挂主显示器；退出 `ABM_REMOVE`。
- 工作目录首启选择并记住；写文件 / 执行命令前确认；v1 对话不落盘。

**验收对照**
- 两档存在、过 `doc_check` gate（已 PASS）。
- manifest 两条 docRoot 各含 sidebar 项。
- 用户故事与用户 2026-12-17 过目的文本逐字一致。

**上抛项**：core 需求档 §2 语言行（「以原生 JavaScript ESM 为主」）是否加注例外 → 用户未定；本批不动 core 档。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| docs/sidebar/requirements/PROJECT.md | — |
| docs/sidebar/design/PROJECT.md | — |
```

- **现成件三答**：`existing:` 配置面的键形与语义约定已有文字（`docs/core/design/CONFIG.md` ∥ `docs/core/design/PROVIDER.md`）；`none found:` 本仓 0 个 `.cs`/`.csproj`，AppBar 与 WebView2 宿主在本仓无先例；`existing but unusable:` 核的 `config.mjs` ∥ `config-io.mjs` 是 Node 实现，.NET 端调不到 `loadConfig()`，`@thincoder/core` 的 agent 循环同样是 JS——必须重写。
- **督查证据行**：`docs/README.md` §10 已登记 sidebar 板块；`docs/core/requirements/DOC-SYSTEM.md` FR3 板块枚举加 sidebar；`docs/core/requirements/PROJECT.md` 句首引、§1 客户端枚举、§2 语言例外、§4 产品组成表已补 Sidebar；两份新档过 `doc_check` gate = PASS。

- **集成 delta**：无（本批只落需求档、设计档与 manifest，不增集成用例）。

## §3 设计评审（评审子代理）
**状态行**：评审通过（轮次 3 复核：上一轮 3 条全部 Fixed，无新增发现）



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | 需求档 §2 S-2「我没点它的时候它不抢焦点」＋通过条件「焦点仍在用户刚点的那个窗口上」；设计档 §2「窗口与 AppBar」无激活/焦点策略落点（§7 走查列「切前台」却无对应机制） |
| 2 | 🔴 | New | 需求档 §2 S-3 通过条件「`config.json` 缺失…时…不静默失败」＋§5 边界「用户可见的功能缺口不得静默略过」；设计档 §5 只有「`format` 不是 `openai` ⇒ 明确报」一条，配置缺失/不可读/解析失败无行为 |
| 3 | 🔴 | New | 需求档 §6「密钥不回显、不写日志」；设计档 §5 读 `apiKey` 与 `${env:VAR}`、§3 桥把 payload 交 WebView2，全文无密钥边界落点 |
| 4 | 🔴 | New | core 需求档 DOC-SYSTEM FR1「每个现役状态文档都能在地图中找到归属」＋N3「新增、移动或删除文档时，同轮更新地图和直接引用」；`docs/README.md` 只有 core/CLI/VSC/Desktop/render-core/Server 六块，无 sidebar 板块 |
| 5 | 🔴 | New | core 需求档 `docs/core/requirements/PROJECT.md` §1「CLI、VS Code 扩展和 Desktop 是同级独立客户端」·§2 语言行·§4 产品组成表四行；批档 §1 用户裁定串「项目放 thincoder 仓内新子项目」；sidebar 需求档 §1 已写「与 CLI / VS Code 扩展 / Desktop 同级」 |
| 6 | 🟡 | New | 批档 §1 无 `库外 = 已查` 行、§2 无督查证据行；设计档 §4「.NET Framework 4.8 的约 60 秒断流坑」·§2「`SHAppBarMessage` 只对主屏生效」·需求档 §6「WebView2 运行时 Win11 预装」 |
| 7 | 🟡 | New | 批档 §2 缺现成件三答（`existing:` / `none found:` / `existing but unusable:`） |
| 8 | 🔵 | New | 设计档 §5「只读子集不是核装载器的镜像（`docs/core/design/CONFIG.md` §5.7：端侧不复刻核的装载期归一）」vs CONFIG.md §5.7「端侧不得复刻核的装载期归一规则」＋同节 2026-11-30 用户裁定「端侧配置面 = 核 `loadConfig()` 的输出」；METHODOLOGY F7-3「业务端差需明确裁定」 |

VERDICT: changes-required
计数：🔴 5 · 🟡 2 · 🔵 1（阻断 5 条，须修改后再评）

### 轮次 2（评审子代理）

复核上一轮 8 条（证据均为本轮读到）：

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | 设计档 §2「焦点：侧栏不抢焦点——……`SWP_NOACTIVATE`，不调 `Activate`」＋「判据：……`GetForegroundWindow()` 仍是用户最后点的那个窗口」 |
| 2 | 🔴 | Fixed | 设计档 §5「配置不可用：`config.json` 不存在、读不了或 JSON 解析失败 ⇒ 界面顶部错误条说明真因……不发起模型请求」 |
| 3 | 🔴 | Fixed | 设计档 §3「密钥边界：`apiKey` 只在 C# 侧用于构造出站请求头；不过桥……不进界面、不写日志、不进错误条」 |
| 4 | 🔴 | Fixed | `docs/README.md` §10 Sidebar 文档索引行「项目 ｜ `sidebar/requirements/PROJECT.md` ｜ `sidebar/design/PROJECT.md`」 |
| 5 | 🔴 | Fixed | core `PROJECT.md` §1「CLI、VS Code 扩展、Desktop 与 Sidebar 是同级独立客户端」·§2 语言例外句·§4「Sidebar ｜ Windows 右侧常驻栏（appbar） ｜ 便携 exe 与 dll」；DOC-SYSTEM FR3「core、cli、vsc、desktop、render-core、server、sidebar 的板块归属」 |
| 6 | 🟡 | Fixed | 批档 §1「库外 = 已查：……→ 3 relevant ∥ ……」行；§2「督查证据行」 |
| 7 | 🟡 | Fixed | 批档 §2「现成件三答：`existing:` …… `none found:` …… `existing but unusable:` ……」 |
| 8 | 🔵 | Fixed | 设计档 §5「端差（明确裁定）：.NET 端调不到核的 `loadConfig()`……本端正是不得已复刻……引用 §5.7 的判据原文」 |

本轮新提：

| # | Severity | Status | Evidence |
|---|---|---|---|
| 9 | 🔴 | New | 需求档 §2 S-6 通过条件「停止后流停止并有提示；错误显示其真实文本」；设计档 §4「取消：`CancellationTokenSource` 贯穿 SSE 读与工具执行；停止按钮取消」——只有取消机制，无停止提示，也无模型/流错误经错误条显示真实文本的落点（§3 只把「错误条」列进界面元素，§5 的错误条只对配置不可用） |
| 10 | 🔴 | New | core `PROJECT.md` §3 C1「敏感值可显式引用环境变量，缺失时明确报错」＋sidebar 需求档 §4「C1 配置共享 ｜ 适用（只读）」；设计档 §5「归一：……`${env:VAR}` 解析……」只写解析，未写变量缺失时的行为（§5 配置不可用只覆盖文件缺失/读不了/解析失败） |
| 11 | 🟡 | New | 批档 §2 无集成 delta 行（§2 自检四件的第四件在 §2 无落点） |

VERDICT: changes-required
计数：🔴 2 · 🟡 1（上一轮 8 条全部 Fixed，阻断 2 条）

### 轮次 3（评审子代理）

### 轮次 3 复核（评审子代理）

复核上一轮 3 条（证据均为本轮读到）：

| # | Severity | Status | Evidence |
|---|---|---|---|
| 9 | 🔴 | Fixed | 设计档 §4「错误：模型或渠道出错（HTTP 非 2xx、连不上、流中断）⇒ 错误条显示真实报文文本并停掉转圈；不重试、不静默吞。」＋「停止：用户点停止 ⇒ 取消 `CancellationTokenSource`，流停止并在该条消息末尾提示「已停止」。」 |
| 10 | 🔴 | Fixed | 设计档 §5「`${env:VAR}` 未设置 ⇒ 明确报错：点名变量名与所属 provider，拒绝发起请求；不把空值或字面量 `${env:VAR}` 发出去。」 |
| 11 | 🟡 | Fixed | 批档 §2「- **集成 delta**：无（本批只落需求档、设计档与 manifest，不增集成用例）。」 |

本轮新提：无（两份 sidebar 档与 core `PROJECT.md` 全文复核，七条判据无新增发现）。

VERDICT: pass
计数：🔴 0 · 🟡 0 · 🔵 0（上一轮 3 条全部 Fixed，阻断 0 条）

## §4 用户批准（主 agent）

- 用户 2026-12-17 过目用户故事 S-1…S-6 原文与三个默认（工作目录首启选择、写/命令前确认、v1 对话不落盘）后回「可以」；对名字 `thincoder-sidebar/` + `docs/sidebar/` 回「可以」。
- 随后「可以，开工」——授权落盘范围 = 需求档 + 设计档 + manifest 两条 docRoot（不含代码实施）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



- 新建 `docs/sidebar/requirements/PROJECT.md`（2298 字符）：定位、用户故事 S-1…S-6（逐字）、首版约定、共享契约 C1–C9 适用性、边界、非功能。
- 新建 `docs/sidebar/design/PROJECT.md`（2820 字符）：架构、窗口与 AppBar、WebView2 宿主、.NET agent、配置只读子集、发行、验证。
- `PROJECT-MANIFEST.json`：`docRoot.requirements` 加 `docs/sidebar/requirements`；`docRoot.design` 加 `docs/sidebar/design`。
- 验证读数：`doc_check` gate（两份新档）= PASS。

## §6 验证与收口（父代理）

- **验证读数**：`doc_check` gate 对五份文档（两份新档 + `docs/README.md` + `docs/core/requirements/PROJECT.md` + `docs/core/requirements/DOC-SYSTEM.md`）= PASS；用户故事 S-1…S-6 与用户 2026-12-17 过目原文逐字一致；manifest `docRoot.requirements` / `docRoot.design` 各含 sidebar 项。
- **评审**：advisor 设计评审 3 轮——轮 1 changes-required（🔴5 🟡2 🔵1）→ 全部处置；轮 2 changes-required（🔴2 🟡1）→ 全部处置；轮 3 VERDICT pass（新提：无）。
- **收口**：新子项目需求档与设计档落盘，manifest 更新，`docs/README.md` §10 与 DOC-SYSTEM FR3、core `PROJECT.md` 三处登记 Sidebar；未做代码实施（本批只到两档）。
