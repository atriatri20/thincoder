# 2026-12-15 · screen_capture 屏捕工具（TUI 调试）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户 2026-12-15 裁定「我要的就是截屏器，比如本地调试 thincoder TUI，或 ssh 远端跑 TUI，希望截图调试」——现有 read_image 只读**已存在的图文件**，不产生图；屏捕要新工具。
> 台账 = #277「screen_capture 屏捕工具（TUI 调试）」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = d48bc763833fbb764b960182f07da7813141e267
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：用户 2026-12-15 裁定「我要的就是截屏器，比如本地调试 thincoder TUI，或 ssh 远端跑 TUI，希望截图调试」。现状：`read_image` 只读**已存在的图文件**，不产生图；屏捕要新工具。不做会怎样：TUI 布局/颜色/边框的视觉调试只能靠用户人工看屏描述。不选更便宜的做法：给 `read_image` 加第三形——它的形检以「取到一个路径」为轴（本地 path ∥ 远端 sshId+remotePath），屏捕的第一动作是调平台屏捕 API、不取任何输入路径，硬塞进 read_image 会让它的参数面变成三种互斥形。**关键洞察**：ssh 远端 TUI 的画面画在**本地终端**（ssh 只传文本流）⇒ 两种场景都是本地屏捕，远端无需任何动作、无需 X11、无需图形栈——不需要「远端屏捕」这个看似更大的面。

**本批条目**：新工具 `screen_capture`（核 `tools/screen-capture.mjs`）：拍本地屏幕 ∥ `region` 指定区域 ⇒ 回执 `{ text, images }` JSON（与 read_image 同形同注入链）。注册闸同 read_image（`specForModel(model).multimodal` 才挂）——核 `assembleBuiltinTools` 与端 `tool-table.mjs` 两处同门。非视觉模型显式拒（不毒化会话）；临时 PNG 落 `tmpdir()` 不删（与 read_image 同口径）。平台实现：Windows = PowerShell `System.Drawing.CopyFromScreen` ∥ Linux = `import -window root`（区域 `-crop`，需 X11）∥ macOS = `screencapture -x`（区域 `-R`）。设计档落点 = `docs/core/design/TOOLS.md` §6.7（新节）；需求 = `docs/cli/requirements/FEATURES.md` §1。

**机制设计**：描述链 = 母版 `tool-docs/screen_capture.md`（常驻句）+ `{{knowledge:tool-screen-capture}}` 锚展开（知识主题含两场景 ∥ region 语义 ∥ 平台面 ∥ 与 read_image 分工）；naked 档锚不展开（只剩常驻句）。10s 命令超时 ∥ 15MB 上限 ∥ 暂存名 pid+毫秒戳+4 字节随机段（并行安全，#276 #4 同形）。naked 白名单**不扩**——三件不变（#271 的裁定面未变，扩不扩是用户裁量）。

**受影响文件与测试覆盖**：源码 = 核 `screen-capture.mjs`（新档）∥ 核 `tools/index.mjs`（import + imageOk 门）∥ 端 `tools/index.mjs` ∥ 端 `agent/tool-table.mjs`（mm 数组）；描述链 = 母版 ∥ 知识主题两新档；测试 = `test/integration/screen-capture-tool.test.mjs` 5 用例。验收对照：U277-1→描述链 ∥ U277-2→视觉闸 ∥ U277-3→region 形检（含负坐标合法支）∥ U277-4→真拍端到端 ∥ U277-5→三平台命令字面。

**关键决策**：独立工具不塞 read_image 第三形（形检轴不同）；两种场景都是本地屏捕（ssh 远端 TUI 画在本地终端）；注册闸与 read_image 同门；naked 白名单不动。

**上抛项**：Linux ∥ macOS 平台命令面只有源码文本锁（U277-5），未真机实测（本机 Windows）——真机失败时错句原样上抛可诊断。

**受影响文件（机读清单）**

```
| 档 | 分拆方案 |
|---|---|
| thincoder-core/tools/screen-capture.mjs | 不拆：新档 175 行，两线皆未越 |
| thincoder-core/tools/index.mjs | —（两处定点改） |
| thincoder-vscode/src/tools/index.mjs | 不拆：既有 183 行 + 2 行 |
| thincoder-vscode/src/agent/tool-table.mjs | 不拆：既有 217 行 + 1 行 |
| test/integration/screen-capture-tool.test.mjs | —（批内单测，随收口删除） |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

### 轮次 1 · 全范围代码评审（对象声明：核 `tools/screen-capture.mjs` ∥ 核 `tools/index.mjs` ∥ 端 `src/agent/tool-table.mjs` ∥ 端 `src/tools/index.mjs`；范围外上下文 = `docs/core/design/TOOLS.md` §6.7 ∥ `docs/cli/requirements/FEATURES.md` §1）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `thincoder-core/tools/screen-capture.mjs` · `captureCommand` 的 win32 支：`return \`powershell -NoProfile -Command "${ps...}"\`` 把整段脚本包进双引号，而脚本体内含双引号字面（`$bmp.Save('${outputPath...})', [System.Drawing.Imaging.ImageFormat]::Png)` 之外的 region 分支 `[System.Drawing.Graphics]::FromImage` 一带无引号、但 `Add-Type -AssemblyName System.Drawing;` 之后的字符串定界与 `CopyFromScreen(${x},${y},0,0,$bmp.Size)` 同处双引号串内）——cmd.exe 的外层双引号在脚本内第一个 `"` 处闭合，后半段成为第二个参数；PowerShell 收到含未闭合语法的片段时报「缺少右 )」。修法：整段脚本改经 base64（`-EncodedCommand`）或写临时 `.ps1` 再跑，两条都不经过 cmd 的引号解析。 |
| 2 | 🟡 | New | `captureCommand` 的 region 校验 `region.split(",").map(s => parseInt(s.trim(), 10))` + `Number.isFinite`：`parseInt` 的返回是整数或 `NaN`，`isFinite` 对两者都能过——`"1,2,3,4,5"` 与 `"1,2,3.9,4"` 在 win32 ∥ linux 支都不拒，前者多出未用字段、后者被截成 3 后照拼命令；darwin 支（`screencapture -x -R ${region}`）连 parseInt 都不过、原样拼接。同一机制三处写法不同 ⇒ 校验收敛到一处、拒绝形统一。 |
| 3 | 🟡 | New | `captureCommand` 的 darwin 支 `screencapture -x -R ${region} '${outputPath}'` 未复用 win32 ∥ linux 支的数值解析（后两支解析后重拼数值）——model 传 `"0,0,1e3,2"` 这类非规范数值时，darwin 把字面交给 `screencapture`，由平台层报与其余两支不同形的错。 |
| 4 | 🟡 | New | `test/integration/screen-capture-tool.test.mjs` 的 `U277-5` 注记「`process.platform` 只读，注入假平台跑不到」——Node 的 `process.platform` 是可写数据属性，`defineProperty` 可在同进程内假造平台，故 Linux ∥ darwin 两支可行为测试而非只锁源码文本。当前这条测试锁的是 `screen-capture.mjs` 的源码字面（`assert.match(src, /import -window root '\$\{outputPath\}'/)` 一类），改一处措辞即红、改错行为却绿。 |
| 5 | 🟡 | New | `thincoder-core/tools/screen-capture.mjs` 的 `captureCommand`：`outputPath.replace(/\\/g, "\\\\")` 之后嵌进单引号 PS 串——PS 单引号串内只有 `''` 一个转义（`'` → `''`），没有反斜杠转义；该写法只在用户名/临时目录名不含 `'` 时成立。 |
| 6 | 🔵 | New | `screen-capture.mjs` 的 `const stat = readFileSync(tempFile)`：变量名 `stat` 装的是 Buffer 内容，同档下文 `stat.length` ∥ `stat.toString("base64")` 读起来像 fs 的 `Stats`。 |
| 7 | 🔵 | New | `thincoder-vscode/src/agent/tool-table.mjs` 的 `mm` 局部上方，同一条注释「多模态项抽 `mm` 局部（§2.1A 认可消重形态——行为等价）。」连写两遍（第二遍尾部多出「`screen_capture` 同门装配（台账 #277）」）。 |
| 8 | 🔵 | New | `screen-capture.mjs` 的视觉闸错句尾行「模型不支持图像——可 spawn 一个视觉模型子代理（subagent model 参数指视觉渠道）用 read_image 读图」——该出路只对 `read_image` 成立（它收已有文件），屏捕要的是产生新图；错句与 `file.mjs` 的 `readImageTool` 逐字同形，是照抄带过来的路由。 |

计数：🔴 1 · 🟡 4 · 🔵 3。必修 = #1（🔴）；其余 🟡 可选。

VERDICT: changes-required

### 轮次 2（评审子代理）

### 轮次 3 · 全范围复核（首查面重开：整档读 `thincoder-core/tools/screen-capture.mjs` ∥ `test/integration/screen-capture-tool.test.mjs`，并复核轮 2 八条处置的在盘形态）

轮 2 八条处置全部在盘复核通过：#1 `execFileSync` + `captureCommand` 返回 `{ file, args }` ∥ #2 `-crop` 几何符号随坐标（`captureCommand` linux 支 + U277-5 锁 `200x200-100+0`）∥ #3 单引号前置单点拒（三支共用）∥ #4 宿主走 `resolvePowerShellHost` / `POWERSHELL_FALLBACK`（`ps-host.mjs` 单源）∥ #6 工具名只在 `execute` 加一次前缀 ∥ #7 参数行 `captures the whole screen` ∥ #8 `System.Windows.Forms` 仅全屏支（U277-5 断言区域支不含 Forms）。注册链两镜像核实：核 `assembleBuiltinTools` 的 `imageOk ? [readImageTool, screenCaptureTool]` ∥ 端 `tool-table.mjs` 的 `mm` 数组同门；描述链母版 `tool-docs/screen_capture.md` + 知识主题 `prompts/knowledge/tool-screen-capture.md` 在册，U277-1 断言面成立。需求契合：用户裁定原话（批档 §1 编制行「我要的就是截屏器，比如本地调试 thincoder TUI，或 ssh 远端跑 TUI，希望截图调试」）对两场景均以本地屏捕覆盖，需求档 `docs/cli/requirements/FEATURES.md` 已同轮登记。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | 知识主题 `thincoder-core/prompts/knowledge/tool-screen-capture.md`「不传 = 截全屏（虚拟桌面）」vs 参数行 `screen-capture.mjs` region 描述「If omitted, captures the whole screen.」——轮 2 #7 已把参数行改平台中立（linux/darwin 的全屏不等于整个虚拟桌面），知识主题仍留「虚拟桌面」；两面同链渲染（normal 档同时在场），违 `docs/core/design/TOOLS.md` §1.4「两面不得相反」。建议知识主题同轮改平台中立措辞。 |
| 2 | 🔵 | New | `screenCaptureTool.execute`：`typeof args?.region === "string" ? args.region.trim() : null`——非字符串 region 静默转成全屏而非显式拒（对照 `read_image` 对缺/坏 path 显式拒：「path is required」）。建议非字符串时抛 `invalid region`。 |
| 3 | 🔵 | New | `test/integration/screen-capture-tool.test.mjs` U277-3 负坐标例与 U277-4 真拍经 `execFileSync` 实跑屏捕，依赖真实显示面——headless / 无显示环境会红（批内单测、随收口删除，影响面仅限本机复跑）。 |

计数：🔴 0 · 🟡 1（可选）· 🔵 2。必修 = 无。

VERDICT: pass

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（2026-12-15）**

代码五处：核 `tools/screen-capture.mjs`（新档：`screenCaptureTool` + `captureCommand` 三平台分支）∥ 核 `tools/index.mjs`（import + `imageOk ? [readImageTool, screenCaptureTool]`）∥ 端 `tools/index.mjs`（import + export 镜像）∥ 端 `agent/tool-table.mjs`（mm 数组同门）。描述链两档：母版 `tool-docs/screen_capture.md`（常驻句 + 锚）∥ 知识主题 `prompts/knowledge/tool-screen-capture.md`（两场景 ∥ region ∥ 平台面 ∥ 分工）。文档三层：设计 TOOLS.md §6.7 ∥ 需求 FEATURES.md §1 ∥ 知识主题。desktop 面 grep 只一处注释引用（附件指引）——零改动。

**验证读数（全部实跑）**

- 屏捕探针四格全绿：全屏真拍 172KB（346ms）∥ 区域 62KB ∥ 非法 region 显式拒 ∥ 非视觉模型视觉闸在前。**`read_image` 回看那张 PNG 拍到的正是本会话的 TUI 画面**（ThinCoder 状态栏 ∥ 会话内容 ∥ Processing… 全在场）——用户裁定的「本地调试 TUI」场景当场自证。
- 描述链装配实测：normal 档 = 常驻句 + 锚展开（含两场景 ∥ region ∥ read_image 分工）∥ naked 档只剩常驻句（U277-1 锁死）。
- 批内单测 5/5 绿；既有回归合跑 20 pass / 0 fail · exit 0（`tool-description-tiers` 3 含 CJK 保留面 ∥ `tiny-mode` ∥ `tester-role` ∥ `tool-role-fitting` ∥ `work-mode-parity`）；`doc_check gate` PASS。
- 中途自纠两处：U277-3 初版把「负坐标」列入拒面（错——左侧副屏坐标为负是合法形）；Linux 分支注释谎称「import 不直持区域」并留「后续扩」——实为 `-crop WxH+X+Y` 直持，已改实现与注释。

**评审第 1 轮（changes-required，6 条）处置**：#1 🔴 win32 支拼外层双引号过 cmd.exe（脚本内双引号提前闭合 ∥ `Add-Type -AssemblyName` 实参含空格被切成两 token）⇒ 改 **base64 + `-EncodedCommand`**（cmd 层只见一个无空格 token），AssemblyName 实参加引号，路径含单引号显式拒；#2 🟡 region 三处写法不一（win32 ∥ linux 用 parseInt 截断且允许多段，darwin 字面直送）⇒ 抽 `parseRegion` 单点（恰四段 ∥ 整数 ∥ 正宽高，负坐标合法），三支共用解析值重拼；#3 删 VSC 重复注释行；#4 测试从源码文本锁改**行为级**——`Object.defineProperty` 假造 `process.platform` 断言三平台命令形（`captureCommand` 转导出），源码措辞锁退场；#5 `stat` → `buf`（与 readImageTool 同形）；#6 视觉闸错句出路改为「换 provider」（屏捕要产生图，spawn 子代理读图那条出路对它不成立）。

**修复后读数**：批内单测 5/5 绿（U277-5 已是行为级：解码 base64 验 `-EncodedCommand` 内容 ∥ 三平台命令形逐字 ∥ 非法 region 六例三支同错句 ∥ 未知平台显式拒）∥ **真拍复验**（win32 支改 EncodedCommand 后本机实测）：全屏 184KB（301ms）∥ 区域 36KB——真出图，不只看单测 ∥ 既有回归 20 pass / 0 fail · exit 0 ∥ `doc_check gate` PASS。

**评审第 2 轮（changes-required，8 条）处置**：#1 🔴 执行面改 `execFileSync` + argv 数组（`captureCommand` 返回 `{ file, args }`）——`execSync` 默认过 shell，含空格路径会被切；注记评审原断言「win32 EncodedCommand 仍被 cmd 切」在实测上不成立（base64 无空格无引号，cmd 原样透传），但修法按评审口径采纳以统一一处执行面。#2 🟡 `-crop` 几何符号随坐标走（负 x ⇒ `-100` 而非 `+-100`，ImageMagick 不认 `+-` 序列），U277-5 锁新形。#3 🟡 单引号落点拒**前置到 `captureCommand` 入口**、三支共用——旧形只装 win32 且顺序装反（`''` 转义是永不生效的死代码），已删。#4 🟡 win32 宿主改走仓内单源 `ps-host.mjs` 的 `resolvePowerShellHost()`（pwsh 优先 ∥ 回退 5.1），屏捕是第四处运行期 PowerShell 路径、不再硬编码。#5 判据句已在 §6 与批档写准（非视觉模型的拒在拍图之前——它挡的是「非视觉模型」，技术失败径本就不产文件、无残留）。#6 错句双重前缀消除（`captureCommand` 的错句不再自带 `screen_capture:`，工具名由 `execute` 统一加一次）。#7 参数行「full virtual desktop」改平台中立「whole screen」（linux/darwin 的「全屏」不等于整个虚拟桌面——两面不得相反，TOOLS §1.4）。#8 `System.Windows.Forms` 移进全屏支（region 支只用 Drawing）。测试 U277-5 同步升级为对 `{ file, args }` 的行为级断言（宿主单源 ∥ EncodedCommand 解码验内容 ∥ 三平台 argv ∥ 负坐标几何符号 ∥ 单引号三支同拒 ∥ 程序集按需装）。

**修复后读数**：批内单测 5/5 绿 ∥ **真拍复验**（argv 化后本机实测）：全屏 202KB（375ms）∥ 区域 41KB——真出图，不只看单测。

**评审第 3 轮（pass，3 条）处置**：#1 🟡 知识主题「不传 = 截全屏（虚拟桌面）」与参数行平台中立措辞相左（同链渲染违 §1.4）⇒ 主题改「截全屏（整屏；win32 取虚拟桌面，linux/darwin 取根窗口/整屏）」。#2 🔵 非字符串 `region` 静默转全屏 ⇒ 改显式拒（`invalid region — expected a "x,y,width,height" string (received number)`）——静默转全屏会把「传错了」说成「拍了全屏」。#3 🔵 批内单测的真拍例在 headless 环境会红 ⇒ 批内单测随收口删除、不留常驻红，知悉即可。

**终态读数**：批内单测 5/5 绿 ∥ 真拍复验（全屏 175KB ∥ 非字符串 region 显式拒当场验证）∥ 既有回归 20 pass / 0 fail · exit 0 ∥ `doc_check gate` PASS ∥ 评审三轮收敛（轮 1 六条全处置 → 轮 2 八条全处置 → 轮 3 pass）。

## §6 验证与收口（父代理）

**收口（2026-12-15）**：用户裁定「我要的就是截屏器，本地调试 thincoder TUI 或 ssh 远端 TUI 截图调试」已交付。新工具 `screen_capture`：拍本地屏幕 ∥ `region` 区域 ⇒ `{ text, images }` 一步进会话（与 read_image 同形同注入链 ∥ 同按多模态能力装配 ∥ 非视觉模型显式拒）。**关键洞察**：ssh 远端 TUI 的画面画在本地终端（ssh 只传文本流）⇒ 两种场景都是本地屏捕，远端零动作。当场自证：`read_image` 回看首拍 PNG，拍到的正是本会话 TUI 画面。执行面 = `execFileSync` argv 数组（不过 shell）∥ win32 宿主走 `ps-host.mjs` 单源 + base64 `-EncodedCommand` ∥ region 单点校验（负坐标合法 ∥ crop 几何符号随坐标）。判据句口径：非视觉模型的拒在拍图之前（技术失败径不产文件、无残留）。文档三层同轮：设计 TOOLS.md §6.7 ∥ 需求 FEATURES.md §1 ∥ 知识主题。评审三轮收敛（6 条 → 8 条 → pass，全部处置留档）。批内单测按纪律随收口删除。
