# Sidebar 产品定性 · 需求

> 共享契约 = `docs/core/requirements/PROJECT.md`；机制与界面 = `docs/sidebar/design/PROJECT.md`。

## 1. 定位

Sidebar（ThinCoder Sidebar，中文「侧栏」）是 Windows 桌面右侧的一条常驻窄栏（Windows appbar）：用户运行其他程序时它始终可见，栏内是一个自带 agent 的对话界面。

与 CLI / VS Code 扩展 / Desktop 同级，但运行时独立：壳与 agent 都用 .NET 重写，不依赖 Node 运行时，不引入 Rust。配置面只读共享同一份 `config.json`（用户主目录的 `.thincoder` 下）。

首版能力 = 对话 + 文件读写 + 命令执行。

## 2. 功能需求（用户故事）

### S-1 右缘停靠

我打开侧栏应用，它就出现在主屏右侧边缘（一道从屏幕顶到底的窄栏）；我把别的窗口最大化时，那个窗口停在栏的左边，不被栏压住；退出侧栏后，屏幕恢复原样。

通过条件：任一最大化窗口的右缘 = 侧栏左缘；退出后最大化窗口重新铺满可用区。

### S-2 与前台程序并存

我在别的程序里来回切换时，侧栏一直留在屏幕右侧看得见；我没点它的时候它不抢焦点；别的程序进全屏时，它让位。

通过条件：切换前台程序后侧栏仍可见、焦点仍在用户刚点的那个窗口上；全屏应用在前时栏不在最上层。

### S-3 用现有配置直接对话

我打开侧栏就能提问——模型和渠道来自 CLI 里配过的那份 `~/.thincoder/config.json`（`defaultModel` + `providers[]`），不用重配；回答是一段段流式出现的，能连续多轮。

通过条件：在已配好 provider 的机器上不额外配置直接提问得到流式回答；`config.json` 缺失或 `defaultModel` 指向 v1 不支持的 `format`（anthropic / google / responses）时，界面明确说出哪条不支持，不静默失败。

### S-4 文件读写

我让 agent 读一个文件、或改一个文件；它做完后侧栏里看得到读了什么、改了什么。

通过条件：读到的内容出现在对话里；写入真的落到磁盘并显示改动；写入之前有确认。

### S-5 命令执行

我让 agent 跑一条命令（比如 `git status`），侧栏里能看到它在哪个目录跑的、输出是什么。

通过条件：命令在选定的工作目录里执行，stdout/stderr 显示在对话中；执行之前有确认。

### S-6 停止与报错

回答到一半我能点停止；模型报错或渠道连不上时，侧栏显示真实的报错原因，而不是一直转圈。

通过条件：停止后流停止并有提示；错误显示其真实文本。

## 3. 首版约定

- 工作目录：第一次打开侧栏时选一个工作目录，之后记住。
- 工具确认：写文件与执行命令之前要确认；读文件不询问。
- 会话：v1 对话不落盘——重启即新会话。

## 4. 共享契约适用性

对照 `docs/core/requirements/PROJECT.md` §3 的 C1–C9：

| 契约 | 适用 | 说明 |
|---|---|---|
| C1 配置共享 | 适用（只读） | 读用户配置的子集：`providers[]`、`defaultModel`、`modelParams`、`modelContext`；敏感值支持 `${env:VAR}` 引用，路径支持 `~` 展开 |
| C4 自定义协议 | 部分适用 | v1 只支持 `openai` 形 SSE 渠道；`anthropic` / `google` / `responses` 形明确报不支持 |
| C2 会话共享 | 不适用（v1） | 对话不落盘，重启即新会话 |
| C3 Provider 预设、C5–C8 渠道与模型选择 | 不适用（v1） | 端侧不自建预设表，也不改渠道与密钥（配置只读） |
| C9 记忆 | 不适用（v1） | 不接 core 的记忆与索引能力 |

## 5. 边界

- 不依赖 Node 运行时；不引入 Rust。
- 语言例外：本产品用 C# 与 .NET Framework 4.8，是本仓「以原生 JavaScript ESM 为主」的一个例外，不改其他端的技术口径。
- 配置只读：不在侧栏里改渠道或密钥；配置仍由 CLI、VS Code 扩展、Desktop 写。
- v1 只支持 OpenAI 形流式渠道。
- AppBar 只挂主显示器（Windows `SHAppBarMessage` 的限制）；不做副屏停靠。
- 不做文件树、编辑器、终端面板。
- 用户可见的功能缺口不得静默略过。

## 6. 非功能

- 技术栈：.NET Framework 4.8 + WPF + WebView2；WebView2 运行时 Win11 预装，Win10 缺失时给出安装提示。
- 分发：便携 exe 加少量 dll（WebView2 控件与 loader），不携带 .NET 运行时，不引第三方运行期依赖。
- DPI：显式 PerMonitorV2。
- 退出时 `ABM_REMOVE`，系统工作区恢复原样。
- 密钥不回显、不写日志。
