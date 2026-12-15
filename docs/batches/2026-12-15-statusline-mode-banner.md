# 2026-12-15 · CLI 状态栏工作模式常显——五档全显式（含 normal ∥ tangping ∥ naked）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户 2026-12-15 指令「cli和vsc端先发一版」后续报障「切换到躺平和光屁股模式没有模式状态显示」并裁定「normal模式也要显式」——CLI 状态栏把工作模式常显显式化，五档全显（status-line.mjs 只特判 ENG/TINY 两枚横幅是根因）。。
> 台账 = #268「CLI 状态栏工作模式常显——五档全显式（含 normal ∥ tangping ∥ naked）」（cli · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：进行中
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 86594f24dbd3a0804f5d3d1b115ecfd20572bdc9
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

方案：`status-line.mjs` 新增 `MODE_LABELS` 词面表（五档闭集 → TINY/NORMAL/ENG/TANGPING/NAKED），横幅改读核 `resolveWorkMode` 单源——删 ENG 旧布尔与 TINY 逐档特判，五档恒显；色面保留既有区分（engineering 亮绿 `C.advisor`，其余 `C.tool`）。需求 F21 与设计 TUI.md §4 同轮收正。

**受影响文件（机读清单）**
| 档 | 分拆方案 |
|---|---|
| thincoder-cli/src/tui/status-line.mjs | 不拆——改后仍 < 300 行，未越收口线（800），无分拆需求 |

授权口径：用户 2026-12-15 实机报障 + 裁定「normal 也要显式」——范围 = 五档全显式，无自由发散。

## §3 设计评审（评审子代理）
## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施记录（主 agent · 2026-12-15）：
- 改动：`thincoder-cli/src/tui/status-line.mjs` —— `MODE_LABELS` 表 + `renderStatus` 横幅段改单源读取；ENG 旧布尔显示判据退役（mode 是唯一权威，CONFIG §5.4）。
- 文档：`docs/cli/requirements/TUI.md` F21（五命令同面 + 五档恒显判据）∥ `docs/cli/design/TUI.md` §4（横幅契约段）。
- 验证读数：① 行为探针（实跑 `renderStatus`）五档横幅全真（tiny/normal/engineering/tangping/naked 各含对应词面）；旧布尔残面（无 mode 键 + engineering:true）显 NORMAL——单源语义正确。② 直导集成测试 `context-percent-calibrated` ∥ `context-window-derivation` 4/4 pass exit 0。③ doc-check gate PASS。④ grep 穷尽：`tinyBanner`/`engBanner` 无其他消费方，唯一调用方 `render-frame.mjs` 仅转发 import。
- 未验：真机 TTY 目视——交用户实机确认（收敛判据 = 用户看到五档横幅）。

## §6 验证与收口（父代理）
