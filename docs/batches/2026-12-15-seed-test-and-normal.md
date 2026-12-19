# 2026-12-15 · 桌面播种测试债归位与 /normal 直达核实
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户指令：「桌面那条测试债处理掉」+「模式太多切换麻烦，一条 /normal 直接回普通模式」。
> 台账 = #266「桌面播种测试债归位与 /normal 直达核实」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = c9aa1a954dbc897e39d177a2dd36b2f0c4a9eb6e
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 方案（设计）

**① 桌面播种测试债 —— 先定性再动手（结论与预期相反）**

原以为是「代码没实现回退」，探针实证后定性为**代码对、测试错**：

- 探针读数（`_probe-seed.test.mjs`，已删）：config 写 `tiny` ✓ ∥ `newSession` 落盘 `"mode":"tiny"` ✓ ∥ `loadSlotFile` 读到 `tiny` ✓ ∥ **空槽 `pageHistory` 回 `normal`**；
- 权威源 `docs/core/requirements/SESSION.md` §6：「老槽缺 effort 时回退配置，缺 mode 时按槽内旧 engineering 布尔值迁移，**二者都缺时使用 normal**」——核 `resolveSessionWorkMode`（`config-migrate.mjs` L48-60）与这句逐字对齐，其头注另明写「Config `agent.mode` is not a restore authority」；
- ⇒ 断言写的是**反面裁定**。修法 = 改断言（`tiny` → `normal`）+ 注明权威源，**不改代码**；补两条正对照（槽有 mode ⇒ 槽值优先 ∥ 槽只带旧布尔 ⇒ 按布尔迁移），锁住「槽权威」而非「恒 normal」——只改数字不补对照，等于把「恰好回 normal」锁成「永远回 normal」。

**② `session-slots.mjs` 两处注释订正**（在场即修）：L59-60 原文「配置档只在槽未记档时兜底」与核函数「not a restore authority」相反；L228 同族。改为「槽权威 ∥ 配置档不参与恢复、只播种新会话」。

**③ `controls.mjs` 头注去档数枚举**：原文写「四档」并枚举 `tiny/normal/engineering/tangping`（**漏 naked**）——改为指向单源 `WORK_MODES`、不枚举档数，防加档再漂。这是 #264 的注释债，本批在场顺手清。

**④ `/normal` 直达 —— 核实为「已存在」，零改动**：CLI `cmd-eng.mjs` L88-90（`handleNormalCommand` 无条件 `selectWorkMode(ctx, "normal", "/normal")`）∥ server composer L171（`setMode("normal")`）∥ desktop `slash-commands.mjs` L61-65（`run: (ctx) => ctx.actions.setMode("normal")`）。成文同调三处：`cli/requirements/FEATURES.md` Agent 组 ∥ `cli/design/TUI-COMMANDS.md` L13「`/normal` 无条件进入 normal」∥ `desktop/requirements/COMPOSER.md` D34「`/normal` 恒 normal」。三端**都不是 toggle**，用户想要的那条命令本来就在。

## §3 设计评审（评审子代理）
## §4 用户批准（主 agent）

用户裁：「桌面那条测试债处理掉，另外现在模式太多了，切换麻烦，不一条 /normal 命令直接会普通模式。」——两句均为明确指令，本批据此定范围：① 处理测试债（定性后修断言）∥ ② 核实 `/normal` 是否直达（结论：已在，零改动）。不扩到「桌面斜径表补 `/tangping` ∥ `/naked`」——其头注 L17 明写是有意的精选子集（「边界（不做）：其余 22 条 CLI 命令」），加命令是另一件事。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

**改动四档**：

- `thincoder-desktop/test/work-mode-main.test.mjs`：断言 `tiny` → `normal` + 权威源注明（SESSION.md §6）+ 补两条正对照（槽有 mode ∥ 槽带旧布尔）；
- `thincoder-desktop/src/main/session-slots.mjs`：L59-62 ∥ L228 两处注释订正（配置档不参与恢复）；
- `thincoder-render-core/composer/controls.mjs`：头注去「四档」枚举、改指单源 `WORK_MODES`；
- 探针 `_probe-seed.test.mjs` 已删（诊断用完即走）。

**零代码行为改动**：本批只动断言与注释——生产代码一行未改，这正是定性（代码对、测试错）的结果。

**过程账**：

- 一度把「空槽回 normal」判为代码缺陷，是**判据取错**（先入为主认为应回退配置）；探针 + SESSION.md §6 + 核函数头注三处坐实后反转。若不探针就改代码，会把正确行为改坏。
- `grep "/normal"` 首跑未限定范围，被 `.vsix` / `.asar` 二进制污染输出（14 万字符截断）——第二次按目录收窄。

## §6 验证与收口（父代理）

## 验证

- **桌面套件 12/12 全绿**（`work-mode-main` 7/7 ∥ `work-mode-renderer` 5/5，带 `--import ./test/rc-resolve.mjs` 钩子）——原红那条已清，两条新正对照同过；
- lint 三档 Syntax OK（`session-slots.mjs` ∥ `controls.mjs` ∥ 测试档）；
- `/normal` 三端直达的代码与成文双向坐实（四条出处见 §2 ④）；
- 未跑：仓根全量集成 ∥ 桌面真机 UI（本批只动断言与注释，无行为面变更）。

VERDICT: pass
