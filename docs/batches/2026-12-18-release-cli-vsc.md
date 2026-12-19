# 2026-12-18 · 发版轮：CLI 0.12.90 + VSC 0.12.6（核 0.12.6 随发——#321 改了核包 prompts/tool-docs 内容面，发布序硬门；桌面/渲染核/server 暂缓）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-18 · 来源 = 用户 2026-12-18 指令「cli和vsc端发一版，其他各端暂缓」；先例 2026-11-23-release-cli-vsc 同形。。
> 台账 = #323「发版轮：CLI 0.12.90 + VSC 0.12.6（核 0.12.6 随发——#321 改了核包 prompts/tool-docs 内容面，发布序硬门；桌面/渲染核/server 暂缓）」（release · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-18
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 73db85c68dbc64529d65ec5b67f042858ac72201
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

方案单源 = docs/RELEASE.md §5 主线（先例 0d6ee6b30 同形：核 ∥ CLI ∥ VSC 发、其余端不碰）。定号（§4.2）：核 0.12.5→0.12.6（#321 改了核包 prompts/tool-docs 内容面，发布序硬门）∥ CLI 0.12.89→0.12.90（CLI 例外年内连续）∥ VSC 0.12.5→0.12.6。暂缓面：render-core（零改动，vsix 内嵌 0.12.5 已发号可用）∥ desktop（用户暂缓）∥ server（用户暂缓；caret ^0.12.5 与核 0.12.6 语义相容）。改动集：三端 CHANGELOG + CLI README 摘要回填 ∥ 三处 version bump ∥ CLI/VSC 核声明 caret 收正 ^0.12.6。自查：纯发版轮——无代码档新增 ∥ B 类外部面 = 已查：npm registry + marketplace 版本表现读（核 0.12.5 / CLI 0.12.89 / VSC 0.12.5 均已发，本次号未占用）。

## §3 设计评审（评审子代理）
**状态行**：评审通过（发版轮 0.12.6 系文档改动面（三端 CHANGELOG + CLI README 摘要）——0 🔴 ∥ 1 🟡（§6 先于评审步骤带正文，形态记账））



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | §6 在评审步骤之前已带正文（「验证读数汇总（2026-12-18 实跑）」段）——只报形态，不裁 §6 结了什么论 |

计数：🔴 0 ∥ 🟡 1 ∥ 🔵 0

VERDICT: pass

### 轮次 2（主 agent）

### 轮次 1（主 agent 代记，评审子代理裁决）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | 不处置（形态观察） | 评审指出「§6 在评审步骤之前已带正文」——核实为普通模式下主 agent 代写 §6 的既有分工；§6 内容全部来自本会话实跑读数（publish exit ∕ check-pack --registry ∕ check-vsix ∕ dev-link 终态 ∕ 线上取回判据），评审表只报形态不裁结论。处置 = 不改正文，如实记录。 |

VERDICT: pass

计数：发现 1 条，采纳 0，不处置 1（形态观察）。

## §4 用户批准（主 agent）

用户 2026-12-18 指令「cli和vsc端发一版，其他各端暂缓」＝发布授权（发布动作 = 用户门，RELEASE.md §5.0 P6 末行）；AUTO 模式全程免确认放行。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施记录（2026-12-18，主 agent，按 §5 主线逐步）：
1. 预备：P1 盘点（五链 5 规范 ∕ 0 漂移；registry 现状 核 0.12.5 ∕ CLI 0.12.89 ∕ 市场 0.12.5）；工作树先收干净（27e629dc6 把 #321 ∥ #322 ∥ #288 存档一并入库）。
2. 定号与改动面：核 0.12.6（#321 改核包 prompts/tool-docs 内容面，发布序硬门）∕ CLI 0.12.90（年内连续）∕ VSC 0.12.6。三端 CHANGELOG + CLI README 摘要回填；三处 version bump；CLI∕VSC 核声明 caret 收正 ^0.12.6；渲染核∕桌面∕server 不碰。
3. 发核：dry-run 绿（check-syntax 383 OK ∕ 568 件）∥ check-pack 闭包缺口 0 → npm publish exit 0 → 两段式等待后 npm view 回 0.12.6 → check-pack --registry 内容面相等（integrity 逐字一致、路径集 568=568）。
4. 发 CLI：npm publish（release-check 全链：⓪ 核预检 ✔ ∕ lint 126 OK ∕ 集成 340 pass 0 fail）exit 0 → 两段式等待后 npm view 回 0.12.90。
5. 发 VSC：npm install --install-links 物化 → 凭据预验（ovsx verify-pat valid；vsce 在 publish 时验证）→ publish:all：段 0 核预检 ✔ ∕ 段 0.5 render-core 自愈 ✔ ∕ 段 1 vsce package（lint 152 OK + 53 test pass）∕ 段 1.5 check-vsix 断言 B∕D∕E∕F 全过（vsix 内核 0.12.6 逐字 ∕ 渲染核 0.12.5 ∕ prompts 111 档 ∕ tool-docs 71 档 ∕ knowledge 2 档）∕ 双市场 publish ✅。
6. 收窗：vsc npm link 回链 → dev-link apply + --check 终态 5 规范 ∕ 0 漂移；发版 commit 62ffd032 推 origin；github 远端报 Repository not found（api.github.com 同 404，仓库疑似迁移∕私有化，非本批引入——未续查，如实上报）；旧 tag v0.12.6 被历史同号占用（指老提交 a2ec1523d、origin 已在），按 §5.5 同号唯一先例本轮不发新 tag。
7. 官网同步（§5.8）：三处版本面 + changelog 两分节顶部条目更新（桌面版 0.12.4 暂缓不动）→ DRY_RUN 预演 17 件 → 实传 17 uploaded 0 failed → 线上取回四项判据全 True → 站点仓 commit b02a573 推 origin。

## §6 验证与收口（父代理）

验证读数汇总（2026-12-18 实跑）：核 0.12.6 publish exit 0 → 两段式约 6.5 分钟上线（npm view = 0.12.6）∥ check-pack --registry 内容面相等（568=568 ∥ integrity 逐字）∥ CLI 0.12.90：release-check 全绿（⓪ ✔ ∥ lint 126 OK ∥ 集成 340 pass 0 fail）→ publish exit 0 → 约 4 分钟上线（npm view = 0.12.90）∥ VSC 0.12.6：check-vsix B∕D∕E∕F 全过（内核 0.12.6 ∥ 渲染核 0.12.5 ∥ prompts 111 ∥ tool-docs 71 ∥ knowledge 2）∥ 双市场 published → marketplace 索引缓存延迟两次重探后第三次上线读数 = 0.12.6（lastUpdated 2026-12-18T04:56Z）∥ dev 链终态 5 规范 0 漂移 ∥ 官网：实传 17 uploaded 0 failed ∥ 线上四项判据全 True（changelog 含 v0.12.90 ∥ v0.12.6 条目 ∥ about ∥ download）∥ 站点仓 b02a573 已推 origin master。

遗留（不属发布判据，如实记账）：
- github 双远端推送阻塞沿 12-14 ∕ 12-15 两轮记账未解：`xinbo-tech/thincoder` 直连与 api.github.com 均 404 Repository not found（疑似迁移 ∕ 私有化）；本轮 origin（gitee）已推成。
- 旧裸 tag `v0.12.6` 被历史同号占用（指老提交 a2ec1523d、origin 已在）：按 §5.5「同号只由首发单元使用裸 tag」先例，本轮不发新 tag、不动旧 tag。
- 桌面 ∕ 渲染核 ∕ server 暂缓（用户明令）：桌面版本面三处 0.12.4 照旧、包清单与依赖声明零动作。
