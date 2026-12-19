# 2026-12-15 · 发布轮：核·渲染核·CLI·VSC·桌面·server·官网（0.12.5 系 · 各端都发）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户 2026-12-15 指令「发版，各端都发。」＋「代码都先提交」——签入已完成（主仓 e38ced24c）；发布动作 = 用户门已授权（核·渲染核·CLI·VSC·桌面·server·官网 全端）；定号按 RELEASE.md §4.2 统一规则。。
> 台账 = #286「发布轮：核·渲染核·CLI·VSC·桌面·server·官网（0.12.5 系 · 各端都发）」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 7c946863d1ca189ada241546cd0547b003467f92
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

- **授权与范围**：用户 2026-12-15 指令「发版，各端都发。」「代码都先提交」——发布动作 = 用户门已开；签入已完成（主仓 e38ced24c，67 档）。本轮覆盖全端：核 · 渲染核 · CLI · VSC · 桌面 · server · 官网同步。
- **口径**：方案与判据单源 = `docs/RELEASE.md` §5 主线；上轮（0.12.4 系 · 桌面/server 晚发）的遗留本轮一并补上。
- **在途批**：#184 desktop-thinking-toggle ∥ #166 admin-agent-core-loop（用户 12-06 暂缓）∥ 2026-11-23-release-cli-vsc 三份旧记录仍在途，非本批范围，不动。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

方案单源 = `docs/RELEASE.md` §5 主线（核 → 渲染核 → CLI → VSC → 桌面 → server → 官网同步）；本节只记就位实读与定号。

**定号（§4.2 · 2026-12 月）**：核 `0.12.5`（已发 0.12.4 + 1）∥ 渲染核 `0.12.5`（随轮抬版）∥ CLI `0.12.89`（年内连续：0.12.88 + 1）∥ VSC `0.12.5`（已发 0.12.4 + 1）∥ 桌面 `0.12.4`（已发 0.12.3 + 1）∥ server `0.12.2`（已发 0.12.1 + 1）。

**就位实读（P1）**：工作树净（e38ced24c）∥ 五链 5 规范 0 漂移 ∥ registry：core 0.12.4 ∥ CLI 0.12.88 ∥ render-core 0.12.4 ∥ server 0.12.1 ∥ VSC 市场 0.12.4 ∥ npm whoami = xinbo-tech ∥ 四枚凭证（ALIYUN_KEY/SECRET ∥ VSCE_PAT ∥ OVSX_PAT）全 SET。

**tag 面**：v0.12.5 ∥ v0.12.4 ∥ v0.12.2 等裸 tag 被 8 月历史占用；按 §4.2-6 号照发、tag 让位；`v0.12.89` 空闲照打。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（主 agent）

### 轮次 1（advisor · 代码评审 / 发布批改动集）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | 已修 | `thincoder-desktop/package.json` 的 description 还写 `never published`，与 RELEASE.md §5.5（render-core 已入 npm 序列）矛盾 → 改为「file: link here; the package itself is published on npm」（3d23ba4f） |
| 2 | 🟡 | 维持前轮裁定 | check-vsix EXPECT 字面档数门与 RELEASE.md N5「档数取实读、不作字面」之争：前轮（#267 §3 轮 2）已裁 fail-closed 常量门是有意设计（沿档内随批收正惯例，本轮 69→71）；不改 RELEASE.md |
| 3 | 🟡 | 记账不动 | changelog.html CLI 节夹 v0.11.3 错插条目（正文含 VSIX 句）= 11 月存量；沿「changelog 只加不回改」与 §6.3 窗口前历史不回建，留后续窗口 |
| 4 | 🔵 | 已修 | check-vsix 注释指向 `CORE-UNIFICATION.md` §2.8 不存在 → 改指 §2（包与加载契约） |
| 5 | 🔵 | 已修 | changelog.html CLI v0.12.88 ∥ VSC v0.12.4 两条「图谱提示注入口关」残句 → 改「注入开关」（2 处），站点重部署并复核线上 |

VERDICT: pass
计数：🔴 0 · 🟡 3 · 🔵 2

## §4 用户批准（主 agent）

用户门已开（§1 来源行）：用户 2026-12-15 指令「发版，各端都发。」「代码都先提交」——发布动作全端授权；定号按 RELEASE.md §4.2 统一规则（见 §2 定号表）。AUTO 模式全程免逐问批准。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



逐端实读（全 exit 0）：

- 签入：e38ced24c（67 档 · 12-15 各收口批剩量）→ bump commit 6a9af3a（含批档）→ 评审响应 3d23ba4f。
- 核 0.12.5：`npm publish --access public` exit 0 → 两段式 → 约 5 分钟上线（`npm view @thincoder/core version` = 0.12.5）；`check-pack --registry 0.12.5` 内容面相等（568 档 ∥ integrity 相等）；闭包缺口 0 ∥ 根集 127/127。
- 渲染核 0.12.5：`npm publish --access public` exit 0 → 上线（= 0.12.5）。
- CLI 0.12.89：集成 340/340 pass（仓根 `test/run.mjs`）∥ `npm publish`（prepublishOnly = release:check）exit 0 → 上线 0.12.89。
- VSC 0.12.5：`npm install --install-links` 物化（core/render-core 0.12.5）→ 凭据预验（ls-publishers ∥ ovsx verify-pat 均过）→ `publish:all`。**中途拦截一次**：check-vsix 断言 D/tool-docs 口径 69 陈旧（desktop_control ∥ screen_capture 新增 2 份 tool-doc ⇒ 实读 71），收正 `EXPECT["tool-docs"]` 69→71 后断言 B/D/E/F 全过；marketplace ✅ ∥ open-vsx ✅。收窗 dev 链恢复（npm install → npm link @thincoder/core → dev-link apply ∥ --check = 5 规范 0 漂移）。
- server 0.12.2：`npm publish --access public` exit 0（prepublishOnly 语法门 + npm test）→ 上线 0.12.2。
- 桌面 0.12.4：清 dist → `npm run package` 全链绿（物化 → electron-builder 签名已签 GlobalSign 1B89F84D… → check-dist 断言全过 → postpackage dev-link 5 规范）；产物 exe 113,765,808 B ∥ blockmap ∥ latest.yml；OSS 上传 3 件 exit 0；线上复核 exe HEAD 200 ∥ blockmap 200 ∥ latest.yml version=0.12.4。
- 官网：三页 14 处字面值换号（桌面 0.12.4 · CLI 0.12.89 · VSC 0.12.5 互不代入）∥ 三分节顶部各插新条目 ∥ DRY_RUN 预演 17 档 → 实传 17 uploaded 0 failed ∥ 线上复核绿（about 三端行 ∥ download 链与三号 ∥ changelog 页头与三节顶 ∥ latest.yml ∥ exe HEAD 200）∥ 站点仓 0aff14f + 评审响应 c4f088c 已推 origin。
- 推送：origin（gitee）main + tag v0.12.89 已推；**github 堵塞**：直连与代理均 Repository not found（沿 12-14/12-15 批同一外部阻塞，不属发布判据）。

## §6 验证与收口（父代理）

验证读数汇总：核 check-pack 闭包缺口 0（568 档 · 根集 127/127）∥ registry 复验内容面相等 ∥ 集成 340/340 pass（仓根 test/run.mjs）∥ VSC 断言 B/D/E/F 全过（tool-docs 口径收正 71 后）∥ 双市场 published ∥ server npm 上线 0.12.2 ∥ 桌面 check-dist 全过 + 签名已签 + OSS 三件 200 ∥ 线上三页 + latest.yml + exe HEAD 全绿 ∥ dev 链 5 规范 0 漂移 ∥ 评审 VERDICT pass（🟡3 全部处置：1 已修 ∥ 2 维持前裁 ∥ 3 记账不动；🔵2 已修）。未做：github 推送（外部阻塞上报）∥ 桌面 Linux 面（暂缓，按 §5.6 口径）。发布轮收口判据 = 三端 ∧ 官网同步：本轮全端（核·渲染核·CLI·VSC·桌面·server·官网）已达成。
