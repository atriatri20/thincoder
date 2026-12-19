# 2026-12-15 · read_image 远端取图（sshId + remotePath 一步看远端截图）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户裁定「看屏幕截图，这他妈能有多大」——远端截图要能一步进会话；不给 ssh ∥ bash 挂工具级 multimodal 旗（那会让该工具全部回执跳过 offload），改由 read_image 单点承载。
> 台账 = #276「read_image 远端取图（sshId + remotePath 一步看远端截图）」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 85dfc288ff1e6c8e5c071ef777bfd475201fee79
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：用户裁定「看屏幕截图，这他妈能有多大」——远端截图要一步进会话，而不是「落盘 → 再 read_image」两跳。不做会怎样：ssh 会话主机上的截图永远多一跳（先 get 再 read_image），对模型是两个工具调用、对用户是一轮延迟。不选更便宜的做法：给 ssh（或 bash）挂工具级 multimodal 旗——那两道旗是**工具级**的，挂上后该工具**所有**回执都跳过 offload（`agent/dispatch-run.mjs` 按 `tool?.multimodal` 判），与图多大无关；bash 侧远端截图本来就跑在 ssh 会话里、本地截图跑完直接 read_image，链路今天就是通的，为一个已能走的路付整工具 offload 回归不值。

**本批条目**：read_image 新增远端形两参（`sshId` + `remotePath`）；传输 = 既有 `transferSsh` 的 get（零新凭据面）；拉下的文件走同一条既有读图路径（格式闸 ∥ 15MB 闸 ∥ 视觉闸 ∥ 编码一条不重实现）。设计档落点 = `docs/core/design/TOOLS.md` §6.6（新节：挂在 read_image 不挂 ssh 的理由 ∥ 三沿用口径 ∥ 暂存点）；需求 = `docs/cli/requirements/FEATURES.md` §1 补远端形一句。

**机制设计**：`read_image` 的 `path` 改为可省（形检在 execute：两参皆缺 ∥ 只给 sshId 都在起传输之前显式拒）；暂存点名由 `scratchPathFor(remotePath)` 单点——带远端扩展名（评审 #1：不带 ⇒ 格式闸必报 Unsupported image format）∥ pid + 毫秒戳 + 4 字节随机段（评审 #4：只读工具可并行，同毫秒不得撞名）；远端无后缀不造假后缀（格式闸如实拒）；传输件动态 import（W8 契约②，`ssh-session.mjs` 静态链达 node:sqlite）；拉下的文件不删（与 get 同口径）。

**受影响文件与测试覆盖**：源码一处 `thincoder-core/tools/file.mjs`（+`scratchPathFor` 导出 ∥ execute 分流）；单测 `test/integration/read-image-remote-fetch.test.mjs` 5 用例（参数面 ∥ 缺参拒 ∥ 本地零回归 ∥ 传输失败上抛 ∥ 暂存点名）。验收对照：U276-1→参数面判据 ∥ U276-2→缺参形检 ∥ U276-3→本地面零回归（格式 ∥ 视觉闸未因新参而松）∥ U276-4→失败不吞 ∥ U276-5→评审 #1/#4 回归锁。

**关键决策**：挂 read_image 不挂 ssh（工具级旗的 offload 连带——见目的节）；三沿用不新立（传输 ∥ 不删 ∥ 失败返回）；bash 不加动作（链路已通）。

**上抛项**：无。

**受影响文件（机读清单）**

```
| 档 | 分拆方案 |
|---|---|
| thincoder-core/tools/file.mjs | 不拆：总 553 行越设计时线 500、未越收口线 800；越线为既有继承（本批仅新增约 45 行），fetchRemoteImage 与 readImageTool 同一关注点，拆出后原档仍越线——拆分不减反乱；下批若再长则该拆 |
| test/integration/read-image-remote-fetch.test.mjs | —（批内单测，随收口删除） |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

**第 1 轮全量代码评审（2026-12-15 · 评审子代理）**

评审对象：`thincoder-core/tools/file.mjs`（read_image 远端取图，台账 #276）∥ 判据档 = TOOLS.md §6.6 / §1.4 ∥ FEATURES.md §1 ∥ CODE-TIER.md。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `fetchRemoteImage` 的 `const scratch = join(tmpdir(), \`thincoder-read-image-${process.pid}-${Date.now()}\`)` 无扩展名；回落 `readImageTool.execute({ path: scratch }, ctx)` 里格式判据 = `const ext = abs.slice(abs.lastIndexOf(".") + 1).toLowerCase()` 再查 `IMAGE_EXTENSIONS[ext]` —— scratch 名不含任何图像扩展名 ⇒ 每次成功传输后必抛 `Unsupported image format`，远端取图整条链在端到端处断（scp 落盘名 = `basename(local)`，即 scratch 名，扩展名不会从远端带回）。批档 §5 的测试清单无成功传输用例（U276-4 只测失败上抛），故未红。修法：scratch 名带 `extname(remotePath)`（或固定伪扩展），让既有格式闸认得。 |
| 2 | 🟡 | New | 知识主题 `thincoder-core/prompts/knowledge/tool-read-image.md` 参数行仍写「path（必填）」，与 schema `required: []` 及参数行「Omit it when fetching from a remote host」相反 —— TOOLS.md §1.4「并列读两处，一处说必填而另一处说可选……就是缺陷」。must fix before closeout（文档面，父侧改）。 |
| 3 | 🟡 | New | 批档 §2 只有模板占位（状态行「（主 agent 写入时更新）」未落）：任务书、受影响文件机读清单、以及 CODE-TIER §2.1 的越线处置均缺位 —— `file.mjs` 现约 538 内容行（> 500 设计时线、≤ 800 收口线），按 §2.1 须在过程记录写拆分或不拆理由。协同项，父侧补记。 |
| 4 | 🔵 | New | scratch 名以 pid + `Date.now()` 为唯一性来源：只读工具可并行（TOOLS.md §2），同进程同毫秒两笔远端取图会撞同名，`overwrite:false` 使第二笔得「target exists」错。建议加随机后缀。 |

需求契合：用户裁定「看屏幕截图，这他妈能有多大」要远端截图一步进会话（批档 §1 编制行 ∥ 对话背景原话）；设计定案（§4）称「拉到的文件走同一条既有读图路径……一条不重实现」——实现结构相符，但发现 #1 使该路径端到端不通，声称与实做在此分叉。

计数：🔴 1 · 🟡 2 · 🔵 1

VERDICT: changes-required

### 轮次 2（评审子代理）

**第 2 轮核验评审（2026-12-15 · 评审子代理）**

只复核第 1 轮四条处置主张，逐条对照现盘。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | `file.mjs` `scratchPathFor`：`const ext = extname(String(remotePath ?? ""))` 拼入暂存名；`fetchRemoteImage` 回落 `readImageTool.execute({ path: scratch }, ctx)`；U276-5 端到端锁（带后缀暂存名真读过格式闸） |
| 2 | 🟡 | Fixed | `tool-read-image.md` 参数行「path（本地形必填；远端形可省）」∥ sshId + remotePath 行 —— 与 schema `required: []` 一致，不再相反 |
| 3 | 🟡 | Fixed | 批档 §2 任务书、机读清单（`file.mjs`「不拆：总 553 行越设计时线 500、未越收口线 800」）在册 |
| 4 | 🔵 | Fixed | `scratchPathFor`：`randomBytes(4).toString("hex")` 随机段；U276-5「两笔暂存名不同」断言 |

本批新增面复查（无新发现）：回落复用既有格式闸 ∥ 15MB 闸 ∥ 视觉闸（与 TOOLS.md §6.6「一条不重实现」相符）；`transferSsh` 失败返回可读句、原样上抛不包第二层；工程模式写门不触及本路径（`write-gate-ledger.mjs` 的 `LEDGER_ENTRY_TOOLS` 无 `read_image`，暂存点落 tmpdir 在项目外）；`required: []` 与 `editTool` 既有先例同形；`fetchRemoteImage` 在 `file.mjs` 内非零消费；远端形一句已在 FEATURES.md §1 落档。

计数：🔴 0 · 🟡 0 · 🔵 0（新增；上轮四条全 Fixed）

VERDICT: pass

## §4 用户批准（主 agent）

**设计定案（2026-12-15）**

- 远端取图挂在 `read_image` 上，不给 `ssh` 加动作：`multimodal` 是**工具级**旗（`agent/dispatch-run.mjs` 按 `tool?.multimodal` 判要不要跳 `offloadToolResult`）——挂到 ssh 上等于让该工具**所有**回执都不再落盘，与图多大无关；`read_image` 本来就带这道旗，远端形只是多一个取字节的前段 ⇒ 零新旗、零 offload 回归。
- 新两参 `sshId` ∥ `remotePath`（`path` 改为可省，形检在 execute：两参皆缺 ∥ 只给 sshId 都在**起传输之前**显式拒）；拉到的文件走**同一条**既有读图路径（格式闸 ∥ 15MB 闸 ∥ 视觉闸 ∥ 编码一条不重实现）。
- 三个口径沿用不新立：传输 = 既有 `transferSsh` 的 `get` ∥ 拉下的文件不删（落点是用户的盘，删它属 `delete`）∥ 失败**返回**可读句原样上抛。传输件**动态 import**（W8 契约②，`tools/ssh.mjs` 先例——`ssh-session.mjs` 静态链达 `node:sqlite`）。
- 暂存点 = `tmpdir()` 下 pid+毫秒戳唯一名 ⇒ `overwrite:false` 永不撞车。
- bash 侧**不加动作**：远端截图本来就跑在 ssh 会话里（远端命令写图 → `read_image` 取），本地截图跑完直接 `read_image(path)` ——链路今天就是通的；给 bash 挂 multimodal 旗要付的是整工具 offload 回归，换一个已经能走的路不付。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（2026-12-15）**

代码一处（`thincoder-core/tools/file.mjs`）：`readImageTool` 参数面加 `sshId` ∥ `remotePath` ∥ `required: []` ∥ execute 开头分流到 `fetchRemoteImage`（动态 import 传输件 → `transferSsh` get 到暂存点 → 回落 `readImageTool.execute({ path: scratch })`）∥ `import { tmpdir } from "node:os"`。`ssh.mjs` 与 `ssh-transfer.mjs` **一字未改**。

文档四层：设计 `TOOLS.md` 新 §6.6（挂在 read_image 不挂 ssh 的理由 ∥ 三沿用口径 ∥ 暂存点）∥ 需求 `docs/cli/requirements/FEATURES.md` §1 补远端形一句 ∥ 知识主题 `tool-read-image.md` 参数行与注意行 ∥ 模型面母版靠 `{{knowledge}}` 锚自动生效（零改）。

**验证读数（全部实跑）**

- 批内单测 `test/integration/read-image-remote-fetch.test.mjs`：**4/4 绿**（U276-1 参数面三在册 ∥ required 空 ∥ 旗是既有事实 ∥ U276-2 四格缺参显式拒 ∥ U276-3 本地面零回归：真读 PNG data-url ∥ 非视觉模型被视觉闸拒 ∥ svg 走文本面 ∥ U276-4 传输失败原样上抛不吞错）。
- 既有回归：`tester-role` 2/2 绿 ∥ `tool-description-tiers` 3/3 绿（50-5「CJK 只出现在登记保留面」未破）——合跑 **8 pass / 0 fail · exit 0**。
- `doc_check gate` **PASS**。
- 实施中一次自测误红：批内单测写死「116 bytes」，实解 base64 字面量是 85 字节 ⇒ 改为 `PNG.length` 实算 + 修断言串（文法 `, N bytes)`，`(` 不在 N 前面）。两次都是测试自己写错，不是实现回归。

**评审两轮收敛**：轮 1 四条全处置——#1 🔴 暂存名缺远端扩展名 ⇒ 成功传输后必报 `Unsupported image format`（拆出 `scratchPathFor(remotePath)` 带 `extname`；评审点名「批档无成功传输用例所以全绿照断」，本轮补 U276-5 端到端接缝锁）∥ #2 知识主题「path（必填）」与 `required: []` 相反 ⇒ 改「本地形必填；远端形可省」∥ #3 批档 §2 模板占位 ⇒ 补任务书、机读清单与 `file.mjs` 越线处置（总 553 行越设计时线 500、未越收口线 800，不拆并写理由）∥ #4 暂存名并行撞车 ⇒ pid + 毫秒戳 + 4 字节随机段。轮 2 核验：四条逐条 Fixed（评审附证据行），新增面复查零发现，VERDICT **pass**。

**终态读数**：批内单测 5/5 绿 ∥ 既有回归合跑（`tester-role` ∥ `tool-description-tiers` ∥ `tool-role-fitting` ∥ `batch-live-batch-lock` ∥ `grep-process-doc-mark`）48/48 绿 ∥ 合跑 50 pass / 0 fail · exit 0 ∥ `doc_check gate` PASS。

## §6 验证与收口（父代理）

**收口（2026-12-15）**：用户裁定「看屏幕截图，这他妈能有多大」——远端截图一步进会话已交付。`read_image` 收 `sshId` + `remotePath`：先经既有 `transferSsh` 的 get 拉到暂存点，再走同一条读图路径（格式 ∥ 15MB ∥ 视觉 ∥ 编码四道闸一条未重实现）。挂在这里而不是给 ssh ∥ bash 加动作或多模态旗，理由是 `multimodal` 属**工具级**旗——挂上即让该工具全部回执跳过 offload，与图多大无关。ssh 与 bash 两面**一字未改**。设计档 `TOOLS.md` 新 §6.6 ∥ 需求 `FEATURES.md` §1 ∥ 知识主题 `tool-read-image.md` 同轮落档；批内单测按纪律随收口删除。评审两轮收敛（轮 1 四条全处置：含一条 🔴「暂存名缺扩展名 ⇒ 成功传输也报格式不支持」的端到端硬伤 ∥ 轮 2 逐条 Fixed 判 pass）。
