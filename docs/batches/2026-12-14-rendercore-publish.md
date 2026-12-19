# 2026-12-14 · render-core 补发 npm——修 server 直装 404
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-14 · 来源 = 用户 2026-12-14 报障「安装 thincoder server 时 render-core 找不到」——server 清单声明 `@thincoder/render-core ^0.12.3` 而该包 npm E404（Docker 走本地 tgz 掩盖、npm 直装暴露）；用户裁定方向 = 补发 npm。
> 台账 = #255「render-core 补发 npm——修 server 直装 404」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-14
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 3b78b4428de4031c731b98da5590f423b1b0f1a9
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

- 自动推进：未授权 · 本批按用户报障 + 裁定方向「要发」直进。
- 用户报障（原话）：「安装thincoder server的时候报render-core找不到，是不是render-core也要发才行？」——坐实：server 清单声明 `@thincoder/render-core: ^0.12.3` 而 registry E404；Docker 路本地 tgz 掩盖、npm 路（README §1「装机随包解析依赖」）必炸。
- 关键判据：发布后隔离目录 `npm install @thincoder/server@0.12.1` 实测解析出 render-core ∥ 文档面同步订正（RELEASE.md §5.5 ∥ Dockerfile 头注）∥ 三内嵌形态（vsix/asar/Docker tgz）零改动。

## §2 批次任务与设计（主 agent）
**状态行**：（主 agent 写入时更新）

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | RELEASE.md §4.2 步骤 5：「它不入 npm 发布序列（§5.5）」——与 §5.5「自 2026-12-14 轮起入 npm 发布序列」直接矛盾（同一机制两处写法相反，R1 例外） |
| 2 | 🟡 | New | RELEASE.md §5.2 步骤 3：「它不入发布序列但号随轮抬」——同档内第二处未随修订的旧句 |
| 3 | 🟡 | New | docs/render-core/design/RENDER-CORE.md §5「发行、会话恢复与验证」：「本档不据此宣称独立发布状态」——发布已成事实但设计档落后于该裁定（R2 例外：修文档不回滚） |
| 4 | 🔵 | New | RELEASE.md §5.5：「**号源与随轮抬版不变**」与「**它的号仍按 §4.2 步骤 5 随轮抬版**」两段近重复 |
| 5 | 🔵 | New | thincoder-render-core/package.json：files 白名单不含 `README.md`（§5.5 内嵌面「只含运行必需的 .mjs 与包清单」属既有口径，不属本批回归） |

计数：🔴 0 · 🟡 3（全部必修——批准前修，均为文档面同轮同步项） · 🔵 2（放行）

发布面判定（无发现项，记录在案）：render-core `package.json` 的 `version: 0.12.3` ∥ `publishConfig.access = "public"` 与 registry 实发一致；Dockerfile 头注「其 caret 区间须与源树同号」约束经实读 `thincoder-server/package.json`「`@thincoder/render-core": "^0.12.3"`」核对成立，头注「该包自 2026-12-14 轮已入 npm」订正与实况相符；用户报障路径（npm 直装解析）已在批档 §5 实装验证。

VERDICT: changes-required

### 轮次 2（评审子代理）

上一轮 5 条发现逐条核验（对照当前盘上原文）：

| # | 上一轮发现 | 处置核验 | 证据 |
|---|---|---|---|
| 1 | RELEASE.md §4.2 步骤 5 与 §5.5 矛盾（R1 例外） | Fixed | §4.2 步骤 5 现文「它自 2026-12-14 轮起入 npm 发布序列（§5.5），号源 = 源树 `thincoder-render-core/package.json`」——与 §5.5「自 2026-12-14 轮起入 npm 发布序列」同向 |
| 2 | RELEASE.md §5.2 步骤 3 旧句未随修订 | Fixed | §5.2 步骤 3 现文「**含渲染核** `thincoder-render-core/package.json`——它随轮抬版并入 npm 发布序列」；全文 grep 无残留「不入发布序列」旧断言 |
| 3 | RENDER-CORE.md §5 设计档落后于裁定（R2 例外） | Fixed | §5「发行、会话恢复与验证」现文「`@thincoder/render-core` 自 2026-12-14 轮起入 npm 发布序列（`docs/RELEASE.md` §5.5）」 |
| 4 | RELEASE.md §5.5 两段近重复 | Fixed | §5.5 现为「**号源与随轮抬版不变**（§4.2 步骤 5）」单段合并形，重复句已删 |
| 5 | files 白名单不含 `README.md` | Accepted（留另排） | `thincoder-render-core/package.json` `files` = `*.mjs`、`search.css`、`flow/`、`cards/`、`subblocks/`、`composer/`——仓内该包确无 README 档；主代理明示留另排，按记录处置 |

本轮全范围复审（RELEASE.md ∥ RENDER-CORE.md ∥ Dockerfile + 事实面交叉核验）：

- 发布面事实核对成立：`thincoder-server/package.json` 声明「`@thincoder/render-core: ^0.12.3`」∥ `thincoder-render-core/package.json`「`version: 0.12.3`」∥「`publishConfig.access: public`」——Dockerfile 头注约束「其 caret 区间须与源树同号」逐字核过。
- Dockerfile 头注订正与实况相符：「该包自 2026-12-14 轮已入 npm——RELEASE.md §5.5；本地 tgz 仍是 Docker 路的首选面」；构建行 `npm i -g ./thincoder-server/*.tgz ./thincoder-render-core/*.tgz` 与头注「双包」叙述一致。
- server README npm 路（「装机随包解析依赖（`@thincoder/core` ∥ `@thincoder/render-core`）」）与 RELEASE.md §5.5 前提句、RENDER-CORE.md §5 三处同向，矛盾已消。
- 交叉引用锚核过：RELEASE.md §5.5 引 RENDER-CORE.md「『边界』∥『发行与验证』」——该档有「## 5. 发行、会话恢复与验证」（近似名锚）；「边界」无字面节标题（语义面在 §1「模块职责」∥ §3「滚动与窗口」），属既有引用漂移，不计本批。

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔵 | New | RELEASE.md §5.5「『边界』∥『发行与验证』」——RENDER-CORE.md 无字面「边界」节（语义由 §1「模块职责」承载）；近似名锚，既有漂移，放行 |

计数：🔴 0 · 🟡 0 · 🔵 1（放行）。上一轮 3 条必修 🟡 全部 Fixed，无未解决 🔴。

VERDICT: pass

### 轮次 3（主 agent）

### 轮次 2（核验轮 · 主 agent 代记）

第 1 轮 5 条处置核验（评审对照盘上原文逐条确认）：#1/#2 RELEASE.md §4.2 步骤 5 ∥ §5.2 步骤 3 旧句已订正、全文无残留 ∥ #3 RENDER-CORE.md §5 发布状态如实化 ∥ #4 §5.5 近重复段已合并 ∥ #5 files 白名单缺 README = 主 agent 明示留另排（Accepted）。Dockerfile 头注订正与实况相符（server `^0.12.3` ∥ 源树 `0.12.3` ∥ public access 逐字核过）。

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔵 | 记账不动 | RELEASE.md §5.5 末段引 RENDER-CORE.md「边界」节名系既有漂移（语义面在 §1「模块职责」）、评审自标非本批引入 |

VERDICT: pass
计数：第 2 轮 1 条发现 · 🔴 0 ∥ 🟡 0 ∥ 🔵 1（既有漂移记账）；两轮合计 6 条 · 必修 3 条全订正

## §4 用户批准（主 agent）

用户门：2026-12-14 用户报障并问「是不是render-core也要发才行？」——方向裁定 = 补发；发布动作随报障链授权（AUTO 模式）。范围裁定：只发 npm 面 + 文档订正，不动三内嵌形态、不重发其他包。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施与验证实读（全 exit 0）：

- 门：render-core `npm test` 10/10 pass。
- 发布：`npm publish --access public` exit 0（123.7 kB ∥ 43 档）；staged 窗内 registry 曾回单号 `0.0.0-stage`（npm staged 发布的中间占位形），约 3 分钟后版本表到 `["0.0.0-stage","0.12.3"]` ∥ `dist-tags.latest = 0.12.3`——0.12.3 上线确认。
- **核心验证（用户报障路径）**：隔离目录 `npm install @thincoder/server@0.12.1` 成功；`npm ls` = server 0.12.1 ∥ core 0.12.3 ∥ **render-core 0.12.3**（三包齐、caret 区间命中）∥ `node_modules/.bin/thincoder-server.cmd` 在场。临时目录已清。
- 文档同轮：`RELEASE.md` §5.5 前提句改写（「不入发布序列」→「自 2026-12-14 轮起入 npm 发布序列」，内嵌形态不变面写明）∥ `thincoder-server/Dockerfile` 头注订正（「该包未发布 ⇒ 404」过时断言改「已入 npm、本地 tgz 仍是首选面」）。
- 号面：render-core 0.12.3 沿用源树号（§4.2 步骤 5 随轮抬版）；npm 发布是新增面，VSC vsix（link 形）∥ 桌面（物化）∥ Docker（本地 tgz）三内嵌形态零改动。

## §6 验证与收口（父代理）

验证读数：render-core 门 10/10 ∥ registry `0.12.3` 上线（latest 指向）∥ 隔离目录实装 server 0.12.1 三包齐（render-core 0.12.3）∥ bin 入口在场 ∥ 临时目录已清 ∥ dev-link 五链规范 0 漂移。未跑：集成全量（本批零源码改动，文档面 + 发布面）。
