# 2026-12-17 · timer-unknown-args
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-17 · 来源 = 用户 2026-12-17「改吧」（承上一轮诊断：141 号槽位 Qwen4-35B-A3B 连续 21 次传 at0/message0 未知键给 timer，报错未点名未知键、未列有效键）。
> 台账 = #300「timer-unknown-args」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-17
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = bb9233f8bedaf332f45acdc4140863c305efeac3
- **用户裁定**：用户 2026-12-17「改吧」（承上一轮诊断：141 号槽位 Qwen4-35B-A3B 连续 21 次向 timer 传 `at0`/`message0` 未知键，报错只说「seconds is required」没点出错在键名）。
- **根因实读**：`timer.mjs` 只看已知键（`hasAt = args.at !== undefined`），未知键静默忽略 → 落 else 分支报 `timer: seconds is required for a one-shot timer (or pass at / every / daily) — got none`；模型回执里看不到 `at0` 被拒。
- **本批判据**：timer 的 `execute` 入口对未知键显式拒，回执点名未知键并列可用键；合法调用零变化。
- **库外 = 已查**：本批无新库外面。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：模型把 `at`/`message` 拼成 `at0`/`message0` 时被静默忽略，只报「缺 seconds」，模型 21 轮连错同一键名。明确拒并列出有效键，让下一轮就能改对。

**本批条目（覆盖）**
- 代码：`thincoder-core/agent-tools/timer.mjs`（`execute` 入口未知键守卫，键集取自 `timerTool.parameters.properties`）。
- 需求档 `docs/core/requirements/TOOLS.md` §1 加一条（未知键显式拒并点名/列可用参数）。
- 设计档 `docs/core/design/TOOLS.md` §7.4（新）：timer 的未知参数键拒绝。
- 单测（批内）：`docs/batches/2026-12-17-timer-unknown-args.test.mjs`（3 例）。

**关键决策**
- 键集动态取自 `timerTool.parameters.properties`（与 schema 同源，不会漂）。
- 判序在形式解算之前（先点名未知键再谈缺参）。
- 错误文案英文、与 timer 既有错误文风一致。

**验收对照**
- 未知键 `at0`/`message0`/`action` → 抛错含未知键名单与 valid keys；在途表零变动。
- 四种合法形式 + list + cancel 照常工作。
- 回归 `timer-reminder-glyph` 通过。

**受影响文件（机读清单）**

```text
| 档 | 分拆方案 |
|---|---|
| thincoder-core/agent-tools/timer.mjs | — |
| docs/batches/2026-12-17-timer-unknown-args.test.mjs | — （批内单测，收口前删除） |
```

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | New | requirements/TOOLS.md §1「通用契约」新条款「工具入参出现未知键时显式拒，回执点名未知键并列可用参数集」写成全工具通用契约，设计 TOOLS.md §7.4「timer 的未知参数键拒绝（台账 #300）」只落 timer；`thincoder-core` 内 `Object\.keys\(args\)` / `未知参数` / `unknown arg` 只命中 ledger-tools.mjs、team-ledger.mjs、timer.mjs |
| 2 | 🟡 | New | 设计 TOOLS.md §1.4「动作语义只在主题面」「新增、删除或反转一条规则时，另一处同轮改到与它相符」对 `thincoder-core/prompts/knowledge/tool-timer.md` 未同步（该主题面未提未知键拒绝这条失败形） |
| 3 | 🔵 | New | 设计 TOOLS.md §7.4 引文 `timer: unknown argument(s): at0, message0 — valid keys: …` 与 timer.mjs 实际串 `timer: unknown argument${unknownKeys.length > 1 ? "s" : ""}: …` 不同形（'(s)' 从不输出） |
| 4 | 🔵 | New | timer.mjs `Object.keys(args ?? {})`：args 为非普通对象（字符串/数组）时把下标报成未知键名 |
| 5 | 🔵 | New | 2026-12-17-timer-unknown-args.test.mjs（批内单测）断言整串 `valid keys: seconds \| at \| every \| daily \| cancel \| list \| message` —— 锁 schema 键集文本 |
| 6 | 🔵 | New | 设计 TOOLS.md 无 `## 7` 父标题，§7.4 与 §7.1–7.3 同为 `## 6 SSH` 下的 `###`（既有结构；需求 §1 指向的 §7.4 锚点按编号可解析） |

VERDICT: pass
计数：🔴 0 · 🟡 2（均可选，无 must-fix）· 🔵 4

## §4 用户批准（主 agent）

用户 2026-12-17「改吧」——授权按上一轮诊断修 timer 的未知参数键报错（点名未知键、列可用键）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**代码**：`thincoder-core/agent-tools/timer.mjs` 的 `execute` 入口加两道前置判：① 非对象 args（数组 ∥ 标量）显式拒 `timer: args must be an object, got: …`，`null ∥ undefined` 归一 `{}`；② 未知参数键显式拒，键集现取 `timerTool.parameters.properties`，文案单键 `timer: unknown argument: at0 — valid keys: …`、多键 `timer: unknown arguments: …`。判序在形式解算之前，拒时在途表零变动。
**文档**：`docs/core/requirements/TOOLS.md` §1 加一条（按实际覆盖面写，标明覆盖 ledger/team_ledger/timer、其余仍静默忽略）；`docs/core/design/TOOLS.md` 新增 §7.4（机制 + 覆盖缺口技术债）；`thincoder-core/prompts/knowledge/tool-timer.md` 加一句键集闭集（同轮改主题面）。
**测试**：批内单测 `docs/batches/2026-12-17-timer-unknown-args.test.mjs` 3 例（未知键点名+列可用键且在途表不变；单键形与 args 非对象；四种合法形 + list + cancel 照常）——收口前删除。
**评审**：advisor 1 轮 pass（🟡2 🔵4），已修 5 条（需求契约收窄、主题面同轮改、§7.4 引文改两形、args 类型前置拒、单测改行为面断言）；1 条（design 缺 ## 7 父标题）与本批无关，未动。

## §6 验证与收口（父代理）

**验证读数**：`node --test docs/batches/2026-12-17-timer-unknown-args.test.mjs` → tests 3 / pass 3 / fail 0；回归 `node --test test/integration/timer-reminder-glyph.test.mjs` → pass 1 / fail 0；`doc_check` gate（requirements/design TOOLS.md）PASS。
**评审**：advisor code 1 轮 VERDICT pass（🔴0 🟡2 🔵4，5 条已修）。
**未实测**：真机 Qwen4-35B-A3B 再跑一次看它拿到新报错后是否能改对（未跑）。
**收口**：台账 #300 结清。
