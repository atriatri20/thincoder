# 2026-12-14 · render-core 补发 npm——修 server 直装 404
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-14 · 来源 = 用户 2026-12-14 报障「安装 thincoder server 时 render-core 找不到」——server 清单声明 `@thincoder/render-core ^0.12.3` 而该包 npm E404（Docker 走本地 tgz 掩盖、npm 直装暴露）；用户裁定方向 = 补发 npm。
> 台账 = #255「render-core 补发 npm——修 server 直装 404」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：进行中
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
