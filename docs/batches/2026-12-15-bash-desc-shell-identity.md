# 2026-12-15 · bash 描述执行器身份
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户裁定（2026-12-15 会话，方案 B）：bash 工具描述按当次实测执行器身份动态声明（Windows PowerShell 5.1 就写 PowerShell 语法），naked 档同样生效——治「工具名叫 bash、执行器是 PS」的模型误判，并补 #270 关会话头后 naked 档失去 Shell 身份行的洞。。
> 台账 = #273「bash 描述执行器身份」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 17eab80cc69bf758d570a568cc00859191790bdb
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

裁定原话（2026-12-15 用户）：「我们有没有必要把bash和powershell分开成两个工具，根据系统环境注入……避免模型误判？」——我方给出 A（拆两工具）∥ B（保留一工具、描述动态携带当次实测身份）∥ C（PS 语法 hint）三案比较，推荐 B；用户回复「B」。方案 B = 工具描述顶部携带 `Actual executor: <name> <version>` 行，锚行 `{{identity:shell-line}}` 由 prepareRun 每次装配替换，五档全传（naked 同样生效——身份是事实陈述、不是槽外注入，不违反 #270）。

## §2 批次任务与设计（主 agent）
**状态行**：（主 agent 写入时更新）

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

评审报告（第 1 轮全量 · 评审对象 = bash 描述执行器身份锚替换，台账 #273 方案 B）

核过的正面结论（证据）：
- 实现与用户裁定一致：`setup.mjs` 的 `toolSchemas` 装配处对 `tool.name === "bash"` 传 `{ shellIdentityLine: bashIdentityLine }`，五档全传（naked 白名单过滤在前、身份行替换在后，锚恒被替换）——用户裁定原话（批档 §1「Windows PowerShell 5.1 就写 PowerShell 语法，naked 档同样生效」）已落实。
- 替换时序正确：`toOpenAISchema` 内锚替换发生在 `expandToolDescription` 与 `applyPromptInjections` 之后、`descriptionPostProcess` 之前，与 `shared.mjs` 注记及设计 `BASH-EXECUTOR-FACE.md` §4「第三参」一致；不传 = 恒等（其余调用面零变）。
- 替换值用函数形 `() => identityLine`（测试 50-4 `withIdentity`），避开 `$` 替换模式——与既有拼合断言同一先例。
- 零变面核实：`advisorToolsFor` 工具集不含 bash（十件只读）；server `chat-env-tools.mjs`、bench `variants.mjs` 均 `toOpenAISchema(tool, "normal")` 不传 opts ⇒ 锚原样保留；vscode/desktop 源码无 `toOpenAISchema` 直接调用（走 core 主链）。
- 知识主题指路已同步：`tool-bash.md`「Shell 身份」行写「声明在本工具描述顶部（`Actual executor:` 那一行…）」。
- 测试期望值修正（首跑之后取身份行）理由成立：run 前版本缓存为空、真实装配含版本，两侧同源同值。

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | BASH-EXECUTOR-FACE.md §4「不传该参 = 锚行原样保留（advisor ∥ server ∥ bench 三面零变）」——名单漏第五个不传参的装配面 `scripts/prompt-behavior-eval.mjs`（`tools.map((t) => toOpenAISchema(t, toolMode))`，已核不传 opts）；同档 §1 又有「其余四端面」旧口径，两处名单不齐 |
| 2 | 🔵 | New | shell-identity.mjs 件头「工具描述不再带执行器声明」——本批已改判为描述携带 `{{identity:shell-line}}` 锚行（设计档 §1/§4 已改，注记未跟上） |
| 3 | 🔵 | New | docs/core/design/TOOLS.md §1 调用点表 prepareRun 行仍写 `tools.map((tool) => toOpenAISchema(tool, toolMode))`，实际已是带 bash 分支的 ternary |
| 4 | 🔵 | New | setup.mjs `probeShellVersion` 无条件 `await` 的注记只讲会话头一个消费方——naked 档下描述锚行是第二个（唯一）消费方，探测非白付但注记未点名 |

用户原话盘点：批档 §1 裁定原话与回复「B」已对照，交付一致；`PROMPT-SYSTEM.md` §7 锚语义 = 实现语义；`CONFIG.md` F13 补注同轮已落。无原话可见性缺口。

计数：🔴 0 · 🟡 1（可选，不挡实现——名单补全属文档卫生） · 🔵 3

VERDICT: pass

## §4 用户批准（主 agent）

验证（2026-12-15 实跑）：
- 直调装配探针：五档（naked/tiny/normal/engineering/tangping）bash 描述均含实测身份行、锚均已替换；不传第三参 = 锚行原样保留（零变路径证毕）。
- 真实链探针（prepareRun）：naked 档工具面 = 仅 bash（白名单仍生效），描述第二行 = `Actual executor: cmd.exe 10.0.22631.6199 — write commands in that shell's syntax …`；normal 档同形。
- 回归：tool-description-tiers + tiny-mode + session-head-block = 16/16 绿；work-mode-parity + session-head-block 复跑 10/10 绿。
- doc_check gate：PASS。
- 测试期望值修正一处：50-4 的期望侧改为「首跑之后取身份行」并在锚处套用与真实装配同一替换（run 之前版本缓存为空，两侧会差一个版本号——首跑即红、修后即绿，失败面被真实跑捕获过一次）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施记录（2026-12-15）：
- `thincoder-core/tool-docs/bash.md`：第 2 行新增 `Actual executor: {{identity:shell-line}} — write commands in that shell's syntax (a command that fails with a syntax error usually means wrong shell dialect).`
- `thincoder-core/tools/shared.mjs`：`toOpenAISchema(tool, mode, opts)` 新增第三参 `{ shellIdentityLine }`——展开与注入之后、`descriptionPostProcess` 之前替换锚行；不传 = 恒等（其余五面零变）。
- `thincoder-core/agent/setup.mjs`：`shellIdentity` 变量上提（探测与会话头共用同一身份对象）；`toolSchemas` 装配处对 `tool.name === "bash"` 传 `{ shellIdentityLine: shellVersionLine(shellIdentity) }`。
- `thincoder-core/prompts/knowledge/tool-bash.md`：「Shell 身份」条目指路从「会话头的 Shell: 项」改为「本工具描述顶部的 Actual executor 行」。
- `test/integration/tool-description-tiers.test.mjs`：50-4 期望值同步锚替换（取值挪到首跑之后，两侧同源同值）。
- 文档同轮：需求 `CONFIG.md` F13 补「常驻面另含执行器身份锚行」注 ∥ 设计 `BASH-EXECUTOR-FACE.md` §1 改判 + §4 整节重写 ∥ `tool-bash.md` 指路行。

## §6 验证与收口（父代理）

评审（advisor · code 轨 · 两轮收敛）：
- 第 1 轮全量：VERDICT pass · 4 条（🟡 1 ∥ 🔵 3）——BASH-EXECUTOR-FACE 两处名单漏第五面（`scripts/prompt-behavior-eval.mjs` 也是不传参装配面）∥ shell-identity.mjs 件头旧句「工具描述不再带执行器声明」∥ TOOLS.md §1 调用点表表达式陈旧 ∥ setup.mjs 探测注记未点名 naked 档第二消费方。四条全部成立，已逐一修（五面名单补齐 ∥ 旧句随改判删 ∥ 表格行重写 ∥ 注记点名两头）。
- 第 2 轮核验（只复核修复主张）：VERDICT pass · 4 条全 Fixed、无新发现；评审确认全仓 grep 零残留、五面名单与实调用面核对一致。
