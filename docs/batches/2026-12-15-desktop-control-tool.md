# 2026-12-15 · desktop_control 桌面控制工具
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户裁定（2026-12-15）：「我想装逼」「先有这个，再研究怎么做安全了，别一开始就为了安全损失功能」——纯视觉坐标点击路线先行，安全机制后研。。
> 台账 = #278「desktop_control 桌面控制工具」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 8ac44ae8029a3fcc462acfbc08d84565a40de41e
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

## 目的与代价链

用户要在演示里让模型**操作电脑上的软件**（装逼件，功能先行）。现状三只手全是程序化接口：bash（CLI）、browser（DOM）、ssh（远端命令行）——任何 GUI 元素都没有 API 可达。不做 = 这个场景永远够不到。不选更便宜的 A 案（UIAutomation 控件树）：用户裁定「别一开始就为了安全/准确损失功能」，纯视觉坐标点击（B 案）覆盖面最广、最演示得动。用户裁定原文：「我就是要演示的时候帅一下，别的慢慢来，先有这个，再研究怎么做安全了，别一开始就为了安全，损失功能。」

## 本批条目

- 覆盖：新工具 `desktop_control`（move/click/double/right/middle/down/up/scroll 八动作；x/y 物理像素坐标；仅 Windows）。
- 设计档落点：`docs/core/design/TOOLS.md` §6.8（新增节）∥ 需求 `docs/cli/requirements/FEATURES.md` §1 两处。
- 机制设计：user32 `SetCursorPos` + `mouse_event`，PowerShell `-EncodedCommand` + `execFileSync` argv（screen_capture 先例同形）；进程声明 `SetProcessDPIAware` 保证物理像素坐标无缩放偏移（实测回读精确）；能力门与 screen_capture/read_image 同门（`specForModel(model).multimodal`），四处注册镜像点数组追加零新机制。
- 安全面三条**有意不做**（用户裁定）：无审批闸 ∥ 无坐标预检 ∥ 无撤销；已知外溢 = `readonly: true` 使子代理装配面自动放行——收安全面时改判，已登记设计档 §6.8。
- 验收对照：真机探针（move 端到端 ∥ 非视觉模型两道闸拒 ∥ 注册面视觉挂/非视觉不挂 ∥ 校验拒三形 ∥ scroll wire 值双向）+ 既有回归 11/11 ∥ 10/10 绿 + `doc_check gate` PASS + advisor 评审六条全处置。
- 上抛项：无。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/tools/desktop-control.mjs | — |
| thincoder-core/tools/index.mjs | — |
| thincoder-core/tools/screen-capture.mjs | — |
| thincoder-vscode/src/tools/index.mjs | — |
| thincoder-vscode/src/agent/tool-table.mjs | — |

## §3 设计评审（评审子代理）
## §4 用户批准（主 agent）

## 裁决与边界

- 用户裁定（2026-12-15）：「我就是要演示的时候帅一下，别的慢慢来，先有这个，再研究怎么做安全了，别一开始就为了安全，损失功能。」⇒ 纯视觉坐标点击路线先行；审批闸 ∥ 坐标预检 ∥ 撤销三条安全面本批有意不接，登记在案、安全批另起。
- 平台范围：仅 Windows（linux xdotool ∥ darwin cliclick 显式拒，不猜命令）——装逼场景在用户本机，跨平台是后续裁量。
- naked 白名单不动（#271 裁定面仍是三件）。
- 子代理外溢（readonly 自动放行）如实登记为已知缺口，收安全面时改判。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

- `thincoder-core/tools/desktop-control.mjs`（新建，196 行）：`clickCommand`（八动作 → user32 P/Invoke PowerShell 脚本，base64 `-EncodedCommand`）∥ `desktopControlTool`（能力门二道闸 ∥ 仅 win32 ∥ 校验拒 ∥ 回执纯文本）。
- 注册四处：核 `tools/index.mjs`（import ∥ 注释 ∥ `imageOk` 数组）∥ VSC `src/tools/index.mjs`（import ∥ re-export）∥ VSC `src/agent/tool-table.mjs`（import ∥ `mm` 数组）。
- 描述面两档：`tool-docs/desktop_control.md`（用途句 + 知识锚）∥ `prompts/knowledge/tool-desktop-control.md`（坐标闭环三段 ∥ 参数 ∥ 注意四条）。
- 文档三层：需求 FEATURES.md（工具面清单 ∥ §1 段）∥ 设计 TOOLS.md §6.8（新节）∥ 代码头注。
- 评审处置六条（advisor #278）：#1 scroll `amount` 真生效（`amount * 120` 补码 wire 形，双向探针验证）∥ #2 跨工具 DPI 契约——screen_capture win32 支同声明 `SetProcessDPIAware`（VirtualScreen 出物理像素；高缩放机真修复，本机 100% 缩放行为不变）∥ #3 clicks/amount 类型错显式拒（缺省只在 undefined 折 1）∥ #5 错句单前缀（`clickCommand` 不自带工具名，调用点单点加）∥ #6 verb 全枚举表（去不可达回退）∥ #4 登记不修（screen_capture 无坐标接口，高缩放偏移登记在案）。修复期自纠一处：#2 首笔在全屏支重复拼接同一声明（PowerShell 重复 Add-Type 同名类型必炸全屏截图），复验前删除。
- 验证读数：真机 move 端到端（光标实移 + 回执）∥ double/right 回执 ✓ ∥ 非视觉模型 execute 拒 ∥ 注册面视觉挂/非视觉不挂 ✓ ∥ 校验拒（fly/浮点/字符串）✓ ∥ scroll wire 上 360 / 下 4294966936 ✓ ∥ screen_capture 全屏 187974B + 区域 19065B 真拍（DPI 声明支不炸）∥ 既有回归 11/11 ∥ 10/10 绿（tool-description-tiers ∥ tiny-mode ∥ tester-role）∥ `doc_check gate` PASS。
- 高缩放（≠100%）机器上的双工具坐标一致性：本机 100% 缩放无法实机验证——两侧同声明 DPI-aware 后理论上同出物理像素系，登记 unverified。

## §6 验证与收口（父代理）

## 收口记录

2026-12-15 收口。交付面：`desktop_control` 工具（八动作 ∥ 仅 Windows ∥ 能力门同 screen_capture）∥ 四处注册镜像 ∥ 描述面两档 ∥ 文档三层（需求 FEATURES ∥ 设计 TOOLS §6.8 ∥ 头注）∥ advisor 评审六条全处置（含父侧自纠的重复声明 bug）∥ 真机探针全绿 + 回归 21 档绿 + doc_check PASS。安全三条（审批 ∥ 预检 ∥ 撤销）按用户裁定**有意不做**，收安全面时另起一批（登记于设计档 §6.8 与本档 §4）。台账 #278 随本批核销。
