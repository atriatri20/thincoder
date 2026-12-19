# 2026-12-18 · 发版轮二：CLI 0.12.91 + VSC 0.12.7（核 0.12.7 随发——#324 ∥ #325 改了核内容面；渲染核/桌面/server 暂缓）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-18 · 来源 = 用户 2026-12-18 指令「cli/vsc发版，其他继续暂缓」；先例 2026-12-18-release-cli-vsc 同形。。
> 台账 = #326「发版轮二：CLI 0.12.91 + VSC 0.12.7（核 0.12.7 随发——#324 ∥ #325 改了核内容面；渲染核/桌面/server 暂缓）」（release · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-18
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 8b0351c6e294f4a9b8f791245ba5adc0125bdcab
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：（主 agent 写入时更新）

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

本轮全范围评审（发版轮二版本面 + CHANGELOG + caret）——无发现。

核验面：三端 package.json 版本三对齐（核 0.12.7 ∥ CLI 0.12.91 ∥ VSC 0.12.7）∥ CLI 与 VSC 核声明 caret `^0.12.7` 与本次核发行版对齐（RELEASE.md §4.3）∥ 三端 CHANGELOG 顶段与 CLI README 摘要节内容与核 0.12.7 条目（#324 ∥ #325）一致 ∥ CalVer 月内连续无跳空（核 0.12.1→0.12.7 ∥ CLI 0.12.89→0.12.91 ∥ VSC 0.12.5→0.12.7）∥ render-core ∕ 桌面 ∕ server 暂缓未动，与裁定一致。

| # | Severity | Status | Evidence |
|---|---|---|---|
| — | — | — | 无发现 |

计数：🔴 0 ∥ 🟡 0 ∥ 🔵 0

VERDICT: pass

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施记录（2026-12-18，主 agent，按 §5 主线 + 先例 release-cli-vsc 同形）：
1. 盘点：自上次发版 commit 仅 ffd7bd115 一个（#324 ∥ #325，全在 thincoder-core/）→ 核内容变 ⇒ 发布序硬门核随发。定号：核 0.12.7 ∥ CLI 0.12.91（年内连续）∥ VSC 0.12.7；渲染核（零改动）∥ 桌面 ∥ server 暂缓不碰。
2. 回填：三端 CHANGELOG + CLI README 摘要；三处 bump；CLI∕VSC 核声明 caret 收正 ^0.12.7。tag 核查：v0.12.7 已被历史同号占用（指老提交，origin 已在）→ 按 §5.5 同号唯一先例本轮不发新 tag、不动旧 tag。
3. 发核：dry-run 绿（check-syntax 383 OK ∥ 568 件）∥ check-pack 闭包缺口 0 → publish exit 0 → 两段式约 7 分钟上线（npm view = 0.12.7）→ check-pack --registry 内容面相等（568=568 ∥ integrity 逐字）。
4. 发 CLI：首跑 release-check 被 5 条集成失败拦下（advisor-guard-reminder-cap 32-1..32-4 ∥ tiny-mode 50-1）——根因 = #325 测试契约漏更，另开批 #327 承接（见下）；修后复跑全绿（lint ∥ 集成 340/340）→ publish exit 0 → 约 5 分钟上线（npm view = 0.12.91）。（首两次 publish 失败：一次是真红（测试），一次是发布窗内偶发，第三次绿。）
5. 发 VSC：npm install --install-links 物化 → publish:all：check-vsix 断言 B∕D∕E∕F 全过（vsix 内核 0.12.7 逐字）→ 双市场 published（marketplace + Open VSX）。
6. 收窗：vsc npm link 回链 → dev-link 终态 5 规范 ∕ 0 漂移；发版 commit 0b578cd64 推 origin（github 远端 404 沿既有记账未动）。
7. 官网同步（§5.8）：三处版本面（about ∥ download ∥ changelog 页头）+ changelog CLI ∕ VS Code 两分节顶部条目（桌面版 0.12.4 暂缓不动）→ DRY_RUN 预演 17 件 → 实传 17 uploaded 0 failed → 线上判据全 True（v0.12.91 ∥ v0.12.7 ∥ 页头 ∥ download）→ 站点仓 92a9028 推 origin。

## §6 验证与收口（父代理）

验证读数汇总（2026-12-18 实跑）：核 0.12.7：publish exit 0 → 上线（npm view 0.12.7）→ check-pack --registry 内容面相等 ∥ CLI 0.12.91：release-check 全绿（⓪ ∥ lint ∥ 集成 340/340）→ publish exit 0 → 上线（npm view 0.12.91）∥ VSC 0.12.7：check-vsix B∕D∕E∕F 全过 → 双市场 published ∥ dev 链终态 5 规范 0 漂移 ∥ 官网：17 uploaded 0 failed、线上四项判据全 True、站点仓 92a9028 已推。tag：v0.12.7 历史同号占用，本轮不发新 tag（§5.5 先例）。github 双远端 404 沿 12-14 以来记账未解。
