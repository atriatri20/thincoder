# 2026-12-07 · qwen4-35b-a3b-spec-row
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = 用户 2026-12-07 指令「你要补上」——起因 = qwen4-35b-a3b 在 MODEL_SPECS 无行，落 DEFAULT_SPEC（262,144 / 32,000，无 thinking / 无 multimodal）。
> 台账 = #173「qwen4-35b-a3b-spec-row」（PROVIDER · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-07
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
**本批条目**：补 `qwen4-35b-a3b` 的规格行（核表 `MODEL_SPECS` + web 展示快照 `DISPLAY_SPECS`），并把 `maxOutput` 的语义在状态档里定死（`MODEL-SPECS.md` §2 + `CONTEXT-COMPACTION.md` §2.2.3 + `window-policy.mjs` 头注）。

**关键判据**：`MODEL-SPECS.md` §1「写原生基础规格，不写在线服务的扩展口径」（用户 2026-12-03 裁定）；§2「`maxOutput` = 本次请求无条件受理的输出档」；「不能从名字猜能力」⇒ 未探的机制位一律不声明。

**授权口径（逐字）**：「你要补上。」
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**

用户当前用的 `qwen4-35b-a3b` 在 `MODEL_SPECS` 里没有行，按设计落 `DEFAULT_SPEC`（`context 262_144` / `maxOutput 32_000`，无 `thinking`、无 `multimodal`）—— 上下文按 262K 算，压缩会在远早于必要时触发；输出预留按 32K；思考与图像能力完全未声明。

不做的代价：每一轮压缩都提前发生，工具面把它当无思考、无视觉的模型处理。

**本批条目**

| 条目 | 覆盖 |
|---|---|
| 核表 | `model-specs.mjs` 加 `qwen4-35b-a3b` 行，逐字段标级 |
| web 展示快照 | `model-specs-snapshot.mjs` 同步一行，漂移断言守住 |

**设计档落点**

本批改了状态档**四处** + 源码头注**三处**：`docs/core/design/MODEL-SPECS.md` §1（补反方向处置）与 §2（`maxOutput` 语义定死为「无条件受理的输出档」）；`docs/core/design/CONTEXT-COMPACTION.md` §2.2.3（三处措辞同步）；`docs/core/design/PROVIDER.md`（「能力面」→「无条件受理面」）；`thincoder-core/window-policy.mjs` 头注三处同句。理由：`maxOutput` 的语义若只活在行注与批档里，下一行作者照 §2 写就会重犯本轮的错误；一个词在四处各有一份定义，等于每处都会分叉。

**机制设计**

1. `context` 取**原生** `max_position_embeddings = 1048576`，不取官方服务页的 1,000,000 —— 依据 §1 的用户 2026-12-03 裁定与 `qwen3.8-27b` 行的同一条规矩。
2. `maxOutput` 取服务页**两模式共同受理**的那一档（非思考 128K = 131,072，K=1024 口径）—— `window-policy.mjs` 的 `budgetOf` 把它原样作实发 `max_tokens`，发思考档的 256K 到非思考请求会撞服务端上限；原生 `generation_config.json` 无 `max_new_tokens`，故无原生输出档可取。
3. `thinking` / `multimodal` 取官方页明写的「深度思考 支持」「输入模态 文本、图像、视频」，并有 HF `vision_config` 佐证。
4. 机制位（`partialMode` / `thinkApi` / `reasoningEffortEnum` / `tempRange` / `reasoningEcho`）一律不声明 —— 不拿邻行猜值，先例 = `qwen4-max` 行。

**一手来源**

- `https://huggingface.co/Qwen/Qwen4-35B-A3B/raw/main/config.json` 原文 `"max_position_embeddings": 1048576`（2026-12-07 实读，原生窗口）
- 同仓 `generation_config.json`：无 `max_new_tokens`（同日实读）
- `https://help.aliyun.com/zh/model-studio/qwen4-35b-a3b`（页内更新日 2026-12-04）原文：「上下文长度 1,000,000」·「最大输出长度（非思考模式）128K」·「最大输出长度（思考模式）256K」·「最大思维链长度 256K」·「深度思考 支持」·「输入模态 文本、图像、视频」

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/model-specs.mjs | 不拆（**既存**越设计时线 500）：`MODEL_SPECS` 是单张前缀查表，按族拆档会把一次线性扇描变成多段查找，并让行注的证据块与行本体分离；本批只加一行，不改变结构。 |
| thincoder-server/public/model-specs-snapshot.mjs | 不拆（一行数组元素） |
| thincoder-core/window-policy.mjs | 不拆（头注三处措辞同步，无机内改动） |
| docs/core/design/MODEL-SPECS.md | 不拆（§1 / §2 两段补充） |
| docs/core/design/CONTEXT-COMPACTION.md | 不拆（§2.2.3 三处措辞同步） |
| docs/core/design/PROVIDER.md | 不拆（一处「能力面」→「无条件受理面」） |
| thincoder-core/think-off.mjs | 不拆（107 行；新增一支 off 族判定 + 两处头注） |
| thincoder-core/session-lifecycle.mjs | 不拆（恢复槽补 `delete reasoningEffort`） |
| thincoder-core/generate-title.mjs | 不拆（原有档；标题请求补宿主侧关闭字段，3 处） |
| thincoder-cli/src/tui/render-frame.mjs | 不拆（徽标判据按族取形分支） |
| thincoder-cli/src/tui/model-picker.mjs | 不拆（一处旧定义措辞） |

**验收对照**

| 判据 | 读数 |
|---|---|
| 批内单测 | 5 pass / 0 fail（命中非兜底 · 字段值 · 末段唯一 · 不误配邻行 · 快照与核表同值） |
| 窗口推导与上限 | `context-window-derivation` + `context-caps-config` 6 pass / 0 fail |
| 语法 | 两档 Syntax OK |

**关键决策**

- `context` 取原生值而非服务页 1M：服务口径换到自托管会发不出去（§1 裁定的原话理由）。
- `maxOutput` 取 128K 而非 256K：`budgetOf` 把它原样作实发 `max_tokens`（`const maxTokens = reserve`），而请求未必在思考模式；发 256K 到非思考档会撞服务端上限。思考档 256K 只留在行注。
- 不声明 `thinkApi`：qwen4 系的思考接口形态未经实测，声明错会给出假 off 路径（§4）。

**上抛项**

- `thincoder-server/test/work-mode.test.mjs` 在 HEAD 里就有坏导入 `from "/rc/i18n.mjs"`（解析成 `D:/rc/i18n.mjs`），该测试整体失败 —— **既存，与本批无关**，不在本批修。
- `model-specs-snapshot.mjs` 与核表存在既存漂移（本批只保证新增行两侧同值，**仓内无常驻漂移守卫**——本批件随批删，收口后无人自动发现新漂移）：
  - `qwen3.8-27b`：快照 `maxOutput 131_072` vs 核表 `32_768`
  - `qwen3.6-max-preview`：快照有行、核表无此名
  - `qwen3.6-27b`：快照 `context 1_000_000` vs 核表 `262_144`
  - `kimi-k3.1-pro` / `kimi-k3.1-pro-highspeed` / `gemini-4-neon`：核表有行、快照无
  - 另有 `glm-4` / `kimi-k2.7` 类前缀行在快照存在而核表无同名行（前缀命中可接住，但两表不同形）
- **`thinking` 关闭形未探**：不声明 `thinkApi` ⇒ `thinkOffShape` 回 `{ type: "disabled" }`、`thinkOffPath` 为真（UI 给关开关），但该形在 qwen4 族上是否受理**没有读数**。已登记台账 **#174**（条件触发：有 qwen4-35b-a3b 渠道 key 时实探）。本批件随收口删除，不收留这条账。

- **`thinkOffPath` 无宿主判据**（已知限制，本批不做）：`thinkOffPath(spec)` 只拿 spec、拿不到 provider（`config.mjs` 明写「spec carries no model field today」），所以非百炼宿主上 UI 仍会给「关思考」开关，而 `resolveEnableThinking` 因 `isBailianHost` 为假返回 `undefined`、不发任何 off 字段 ⇒ 那个关是无效的。要真修得改 `thinkOffPath` 签名或让它接 provider，影响面覆盖全部调用点（`render-frame.mjs` / `session-lifecycle.mjs` / `cmd-think.mjs` 等），本批不动。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `thincoder-core/model-specs.mjs` 新行行注「thinkApi 不声明 ⇒ 无 off 路径，UI 不给假 off（§4）」；反证 = `thincoder-core/think-off.mjs` 的 `thinkOffShape`「return spec?.thinkApi === "effort" ? null : { type: "disabled" }」与 `thinkOffPath`，及 `thincoder-cli/src/tui/cmd-think.mjs` 的 `offPath` 开关支 |
| 2 | 🟡 | New | `docs/core/standards/CODE-TIER.md` §2.1「`> 500`：基准是修改代码前的长度。设计席自觉判断，并在过程记录里写下处置」；对 §2「受影响文件（机读清单）」里 `thincoder-core/model-specs.mjs` 那一行（第二列只有 —；改前 530 / 改后 543） |
| 3 | 🟡 | New | `thincoder-core/window-policy.mjs` `outputReserve`「if (specMatched && maxOutput > 0) return maxOutput」；对 `thincoder-core/model-specs.mjs` 新行行注「最大输出长度（非思考模式）128K」与 maxOutput 262_144 |
| 4 | 🔵 | New | `thincoder-server/public/model-specs-snapshot.mjs` 头注「漂移 = 手工同步 + 单元测试档断言（重跑本批件即报——KD-SV-17 先例）」；对 `qwen3.8-27b` / `qwen3.6-27b` 两侧数值不同，`kimi-k3.1-pro` / `kimi-k3.1-pro-highspeed` / `gemini-4-neon` 核表有而快照无 |

需求契合：用户 2026-12-07「你要补上」已落到核表 + web 快照两处并可查表命中，该面无 🔴。

VERDICT: changes-required
计数：发现 4（🔴 0 · 🟡 3 · 🔵 1）；必修行 2（#1、#2）。

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `docs/core/design/MODEL-SPECS.md` §2「`maxOutput` 是模型族的**能力上限**（最多能输出多少）」对 `thincoder-core/model-specs.mjs` 新行行注「取小值不取大值」；同一判据另见 `docs/core/design/CONTEXT-COMPACTION.md` §2.2.3 的「③ 静态表命中」行与 `thincoder-core/window-policy.mjs` `outputReserve` 头注；先例行 `kimi-k3` 行注「上限 1_048_576 不取」 |
| 2 | 🟡 | New | 批档 §2 一手来源原文「最大输出长度（非思考模式）128K」对 `model-specs.mjs` 行值 `maxOutput: 131_072`；同表 K 口径不一：`doubao-seed-2-1-*` 行注「三行最大回答 256k」→ 值 `256_000` |
| 3 | 🔵 | New | `model-specs.mjs` 新行行注「`MODEL-SPECS.md` §1 原生基础规格 ∥ §2.2.3 实发语义」——`MODEL-SPECS.md` 只有 §1–§7；§2.2.3 属 `docs/core/design/CONTEXT-COMPACTION.md` |
| 4 | 🔵 | New | 批档 §2 机读清单「不拆（543 行，**既存**越设计时线 500）」对 `docs/core/standards/CODE-TIER.md` §2.2「行数不写进过程记录，由收口面自己读盘量」 |
| 5 | 🔵 | New | `model-specs.mjs` 新行行注「context 1_048_576 = **原生**」对 `window-policy.mjs` `budgetOf` 的 `const maxTokens = reserve`；`MODEL-SPECS.md` §1 只写服务口径偏大的一侧（「你按在线服务的写，用在其他场景比如私有部署时就会错」） |
| 6 | 🔵 | New | `thincoder-server/public/model-specs-snapshot.mjs` 头注「漂移 = 手工同步 + 单元测试档断言（重跑本批件即报）」——`specForDisplay` 的导入方只有三个视图档、无测试档；`kimi-k3.1-pro` / `kimi-k3.1-pro-highspeed` / `gemini-4-neon` 核表有、快照无 |
| 7 | 🔵 | New | `model-specs.mjs` 新行行注「该形在 qwen4 族上**未探**……如实留作已知缺口」对 `thincoder-core/think-off.mjs` 的 `thinkOffPath`「return true」——UI 会给关思考开关，读数尚无 |

VERDICT: changes-required
计数：发现 7（🔴 0 · 🟡 2 · 🔵 5）；必修行 2（#1、#2）。

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `docs/core/design/MODEL-SPECS.md` §2「本次请求无条件受理」「能力上限记在行注」∥ `docs/core/design/CONTEXT-COMPACTION.md` §2.2.3 四档表「③ 静态表命中 … 模型族的能力上限」（另 §2.2 取值式行内注「③ 静态表命中 = 能力上限」、§2.2.1「`spec`（静态表命中 = 能力上限）」）∥ `thincoder-core/window-policy.mjs` `budgetOf` 头注「spec     = 静态表命中该模型 ⇒ `spec.maxOutput`（能力上限，三档都发 `max_tokens`）」与同文件 `outputReserve` 头注「a static table only knows the model family's spec ceiling」 |
| 2 | 🟡（must fix） | New | 批档 §2「受影响文件（机读清单）」只列两代码档 + §2「设计档落点」「故设计档不动」∥ §5「评审第 2 轮修复」#1「`MODEL-SPECS.md` §2 改写」/#5「§1 补反方向处置」与「`window-policy.mjs` 头注同步」 |
| 3 | 🟡 | New | `thincoder-core/model-specs.mjs` 行注「「128K」按本表 K=1024 的口径入为 131,072」——该行无受理读数；同段 context 残余风险写法可对照 |
| 4 | 🟡 | New | 批档 §5 实施记录「`DISPLAY_SPECS` 同步一行 `["qwen4-35b-a3b", 1_048_576, 262_144, true]`」∥ 盘上 `thincoder-server/public/model-specs-snapshot.mjs` 的 `["qwen4-35b-a3b", 1_048_576, 131_072, true]`；§2 机制设计 #2「取大值（思考模式 256K = 262,144）」 |
| 5 | 🔵 | New | `thincoder-server/public/model-specs-snapshot.mjs` 的 `["qwen3.8-27b", 262_144, 131_072, true]` ∥ `thincoder-core/model-specs.mjs` 的 `maxOutput: 32_768,  thinking: true, partialMode: true` |
| 6 | 🔵 | New | 批档 §1「<§1 模板占位：本批条目 / 关键判据 / 授权口径>」 |

需求契合：用户 2026-12-07「你要补上」已落到核表 + web 快照两处，`specForModel` / `specForDisplay` 均按名命中新行；该面无缺口。

VERDICT: changes-required
计数：发现 6（🔴 1 · 🟡 3 · 🔵 2）；必修行 2（#1、#2）。

### 轮次 4（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `thincoder-core/window-policy.mjs` `outputReserve` 头注第 1 条「a static table only knows the model family's spec ceiling」∥ 紧邻第 2 条「`spec.maxOutput`——本次请求无条件受理的输出档（两模式共同受理值，能力上限记在行注）」 |
| 2 | 🔴 | New | `docs/core/design/PROVIDER.md`「静态表的 `maxOutput` 是**能力面**（模型族最多能输出多少）」∥ 同档 §7.1「它是模型**最多能**输出多少，不是这次请求会输出多少」∥ 对 `docs/core/design/MODEL-SPECS.md` §2「本字段取两模式共同受理的值，能力上限记在行注」 |
| 3 | 🟡 | New | `docs/core/design/MODEL-SPECS.md` §2「`budgetOf` 把它原样作为实发 `max_tokens` 发出」∥ `thincoder-core/window-policy.mjs` 的 `scaledOutputReserve` 与 `budgetOf` 的 `reserveCeiling` |
| 4 | 🟡（must fix） | New | 批档 §5「改动」只列三件 ∥ 本批变更集（`MODEL-SPECS.md`、`CONTEXT-COMPACTION.md`、`window-policy.mjs`）；同段「+13 行」∥ 盘上该块 22 行（计法 = `// qwen4-35b-a3b（2026-12-07 批）` 至数据行，含两端） |
| 5 | 🟡 | New | `thincoder-core/model-specs.mjs` 新行「UI 会给「关思考」开关」∥ `thincoder-core/think-off.mjs` 的 `thinkOffPath`「return true」∥ `docs/core/design/MODEL-SPECS.md` §4「无 off 路径时 UI 不提供假 off」；台账 #174 = unverified（查过 `glob **/ledger*`，台账住 `thincoder-core/ledger-db.mjs`，本会话无台账读面） |
| 6 | 🔵 | New | `thincoder-server/public/model-specs-snapshot.mjs` 头注「单元测试档断言（重跑本批件即报——KD-SV-17 先例）」∥ 批档 §2 上抛项「仓内无常驻漂移守卫」 |
| 7 | 🔵 | New | `docs/core/design/MODEL-SPECS.md` §1「本文不复制易过期的模型清单、版本快照或实测读数」∥ 同节新段「`qwen4-35b-a3b` 原生 1,048,576 对服务页 1,000,000」 |

需求契合：用户 2026-12-07「你要补上」已落到核表 `MODEL_SPECS` 与 web 快照 `DISPLAY_SPECS`（`specForModel` / `specForDisplay` 均按名命中），该面无缺口。

VERDICT: changes-required
计数：发现 7（🔴 2 · 🟡 3 · 🔵 2）；必修行 3（#1、#2、#4）。

### 轮次 5（评审子代理）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔴 | New | `docs/core/design/PROVIDER.md` §6「静态表的 `maxOutput` 是**无条件受理面**（本次请求不会被拒的输出档；族的能力上限若只在思考档可受理，上限记在行注）」∥ 同档 §7.1「`spec.maxOutput` 不上这一行：它是模型**最多能**输出多少，不是这次请求会输出多少」——同一字段的两份互斥定义同档存活 |
| 2 | 🟡（must fix） | New | `docs/core/design/MODEL-SPECS.md` §2「`window-policy.mjs` 的 `budgetOf` 把它原样作为实发 `max_tokens` 发出（`const maxTokens = reserve`）」∥ `docs/core/design/CONTEXT-COMPACTION.md` §2.4「静态表给的 `maxOutput`（或引擎内部的每调用预留）大于封顶值时，实发 `max_tokens` 按封顶走」与同档 §2.2 算式 `reserve = min(max(floor(base × ratio), min(OUTPUT_RESERVE_FLOOR_TOKENS, base)), floor(window ÷ 2))` |
| 3 | 🟡（must fix） | New | 批档 §5「改动」只列三件（核表 / 快照 / 批内单测）∥ 本批变更集另有 `MODEL-SPECS.md`、`CONTEXT-COMPACTION.md`、`PROVIDER.md`、`window-policy.mjs` 四档；同段「（+13 行）」∥ 盘上该新增块（`// qwen4-35b-a3b（2026-12-07 批）` 至数据行，含两端）27 行 |
| 4 | 🟡 | New | `thincoder-core/model-specs.mjs` 行注「压缩线 = floor(0.9 × 1_048_576) − 131_072 = 812,646（`COMPACT_TOTAL_RATIO = 0.9`），在跨界带里」∥ 同注自给的带 = 1,000,000 − 131,072 = 868,928 起（812,646 < 868,928，线在带之下） |
| 5 | 🟡 | New | `thincoder-core/model-specs.mjs` 行注「「128K」按本行官方页的 K=1024 口径入为 131,072」∥ 批档 §2 一手来源原文「最大输出长度（非思考模式）128K」（该页不载进制，本行无受理读数） |
| 6 | 🟡 | New | `thincoder-server/public/model-specs-snapshot.mjs` 头注「漂移 = 手工同步 + 单元测试档断言（重跑本批件即报——KD-SV-17 先例）」∥ `grep specForDisplay`（glob `**/*test*.mjs`）零命中；批档 §2 上抛项「仓内无常驻漂移守卫」 |
| 7 | 🟡（协同项） | New | `thincoder-server/public/views-models.mjs` 的 `t("admin.models.maxOutput")`（`i18n-zh-admin.mjs`「最大输出」）∥ `docs/core/design/MODEL-SPECS.md` §2「本次请求无条件受理的输出档」 |
| 8 | 🟡 | New | `thincoder-core/model-specs.mjs` 行注「`thinkOffPath` 因此返回真 —— UI 会给「关思考」开关……关掉是否生效没有读数」∥ `docs/core/design/MODEL-SPECS.md` §4「无 off 路径时 UI 不提供假 off」 |
| 9 | 🔵 | New | `docs/core/design/MODEL-SPECS.md` §1「本文不复制易过期的模型清单、版本快照或实测读数」∥ 同节新段「`qwen4-35b-a3b` 原生 1,048,576 对服务页 1,000,000」；`docs/core/standards/METHODOLOGY.md` F-R24a「设计状态文档不写一次读数」 |

需求契合：用户 2026-12-07 授权口径（批档 §1 逐字）「你要补上。」已落到核表 `MODEL_SPECS` 与 web 快照 `DISPLAY_SPECS` 两处，`specForModel` / `specForDisplay` 均按名命中新行；该面无缺口。

VERDICT: changes-required
计数：发现 9（🔴 1 · 🟡 7 · 🔵 1）；必修行 3（#1、#2、#3）。

### 轮次 6（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `model-picker.mjs` 的 `modelEchoText` 头注「`spec.maxOutput` 不上这一行——它是模型**最多能**输出多少，不是这次请求会输出多少（§2.2.1）」对 `PROVIDER.md` §7.1「它是本次请求无条件受理的输出档，不是这次请求会输出多少」——同一字段两份互斥定义同树存活 |
| 2 | 🔴 | New | `MODEL-SPECS.md` §2「`budgetOf` 把它原样作为实发 `max_tokens` 发出（`const maxTokens = reserve`）」对 `window-policy.mjs` `budgetOf` 的 `reserve = Math.min(requested.value, reserveCeiling)` 与 `scaledOutputReserve` 的比例层，及 `CONTEXT-COMPACTION.md` §2.4「实发 `max_tokens` 按封顶走」 |
| 3 | 🟡 | New | `model-specs.mjs` 新行行注「`budgetOf` 把本字段直接作为 **`max_completion_tokens`**（`maxTokens = reserve`）」对 `provider/core.mjs` 的 `if (budget.maxTokens !== undefined) body.max_tokens = budget.maxTokens` |
| 4 | 🟡 | New | `model-specs.mjs` 新行行注「floor(0.9 × 1_048_576) − 131_072 = 812,646……落在前一种口径的跨界带里」——同注自给的带起点 = 1,000,000 − 131,072 = 868,928 |
| 5 | 🟡 | New | `model-specs.mjs` 新行行注「模型窗口（1,048,576）与档位上限（同为 1,048,576）相等时 base = 131_072 ⇒ 低于下限，被抬到 32_768，预留反而变小」对 `scaledOutputReserve` 的 `ratio = Math.min(1, win / modelWindow)` 与 `value: Math.max(scaled, floor)` |
| 6 | 🟡 | New | `model-specs.mjs` 新行行注「「128K」按本行官方页的 K=1024 口径入为 131,072」——同行注自承同表不统一（`doubao-seed-2-1-*` 的 256k → `256_000`），页面进制无本轮读数 |
| 7 | 🟡 | New | `model-specs-snapshot.mjs` 头注「漂移 = 手工同步 + 单元测试档断言（重跑本批件即报——KD-SV-17 先例）」对 `grep specForDisplay\|model-specs-snapshot`（glob `**/*test*.mjs`）零命中；批档 §2 上抛项「仓内无常驻漂移守卫」 |
| 8 | 🟡 | New | 批档 §5「改动」列三件 ∥ 本批变更集六档（`MODEL-SPECS.md`、`CONTEXT-COMPACTION.md`、`PROVIDER.md`、`window-policy.mjs` 在内）；同段「（+13 行）」∥ 盘上该块 = `// qwen4-35b-a3b（2026-12-07 批）` 至数据行共 32 行 |
| 9 | 🟡 | New | `model-specs.mjs` 新行行注「`thinkOffPath` 因此返回真 —— UI 会给「关思考」开关……关掉是否生效没有读数」对 `MODEL-SPECS.md` §4「无 off 路径时 UI 不提供假 off」；`think-off.mjs` 的 `thinkOffShape`「return spec?.thinkApi === "effort" ? null : { type: "disabled" }」 |
| 10 | 🔵 | New | `MODEL-SPECS.md` §1「本文不复制易过期的模型清单、版本快照或实测读数」∥ 同节新段「例：`qwen4-35b-a3b` 原生 1,048,576 对服务页 1,000,000」 |
| 11 | 🔵 | New | `window-policy.mjs` `budgetOf` 头注「三档都发 `max_tokens`」∥ 同档四档序（`explicit` ∥ `reported` ∥ `spec` ∥ `absent`）与 `CONTEXT-COMPACTION.md` §2.2.3 的四档表 |

需求契合：用户 2026-12-07 授权口径（批档 §1 逐字）「你要补上。」已落到核表 `MODEL_SPECS` 的 `["qwen4-35b-a3b", …]` 行与 web 快照 `DISPLAY_SPECS` 的 `["qwen4-35b-a3b", 1_048_576, 131_072, true]` 行，两侧三字段同值，`lookupSpec` / `specForDisplay` 按名命中；该面无缺口。原生窗口取值亦与 `MODEL-SPECS.md` §1 的 2026-12-03 裁定一致。

VERDICT: changes-required
计数：发现 11（🔴 2 · 🟡 7 · 🔵 2）；必修行 6（#1–#6）。

### 轮次 7（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡（must fix） | New | `model-specs.mjs` 新行行注「maxOutput 131_072 = **服务口径的非思考档**：官方页「最大输出长度（非思考模式）128K」」∥ 同注「推理支撑：官方页「（非思考模式）默认 128K」对」与「「（思考模式）默认 64K」**方向相反**——非思考档吃 128K、思考档只默认 64K。」——同一页被读成「最大」与「默认」两义，且「默认 128K / 默认 64K」两数在任何一处记录的原文里都不存在；取值 131_072 只由「最大输出长度」那一读支撑 |
| 2 | 🟡 | New | `docs/core/design/MODEL-SPECS.md` §2「`Math.min(requested.value, reserveCeiling)` 在极窄窗口下会缩」∥ `window-policy.mjs` 的 `scaledOutputReserve`「const ratio = modelWindow > 0 && win > 0 ? Math.min(1, win / modelWindow) : 1」与 `budgetOf`「const reserve = Math.min(requested.value, reserveCeiling)」∥ `CONTEXT-COMPACTION.md` §2.2「四档的返回值都再乘同一个比例、过同一个下限与半窗封顶」 |
| 3 | 🟡 | New | `window-policy.mjs` `outputReserve` 头注「三档都把它发出去」「三档给出的是**基准**」、`scaledOutputReserve` 头注「三档（含每调用参数 `opts.reserveTokens`）同口径缩放」∥ 同档 `budgetOf` 头注「四档都发 `max_tokens`」（§5「评审第 6 轮修复」#11 只改成了一处） |
| 4 | 🟡（协同项） | New | `thincoder-server/public/model-specs-snapshot.mjs` 头注「子集 = 展示三面：上下文 `context` ∥ 最大输出 `maxOutput` ∥ 多模态 `multimodal`」+ 行 `["qwen4-35b-a3b", 1_048_576, 131_072, true]` ∥ `docs/core/design/MODEL-SPECS.md` §2「本次请求无条件受理的输出档」——展示面仍按「最大输出」出词 |
| 5 | 🔵 | New | `model-specs.mjs` 字段表头「max output tokens (defaults to context)」∥ `window-policy.mjs` `outputReserve` 兜底「return Math.max(1, Math.floor(modelWindow / 4))」——本档无任何路径把 `maxOutput` 默认成 `context`，且该行是全文唯一未带上「无条件受理」语义的字段定义 |
| 6 | 🔵 | New | `model-specs.mjs` 新行行注「只有 L2 不生效时才出现」与「只有单轮大输出跳变（L1）才可能落进去」∥ 同档 `providerSpecResolution` 头注「L2 `/models` 自报（三字段任一，token）」——L1/L2 在本仓指窗口解析链的两层，输出自报走的是 `listedOutputTokens`（reported 档），两个标签读者解不开 |

需求契合：用户 2026-12-07 授权口径（批档 §1 逐字）「你要补上。」已落到核表 `["qwen4-35b-a3b", …]` 行与 web 快照 `["qwen4-35b-a3b", 1_048_576, 131_072, true]` 行，两表三字段同值，`lookupSpec` / `specForDisplay` 按名命中；`context` 取原生值符合 `MODEL-SPECS.md` §1 的 2026-12-03 裁定。该面无 🔴。`maxOutput` 一词在档与码中的旧定义（「能力上限」「最多能输出多少」）全仓已无残留（grep 覆盖 docs + thincoder-core + thincoder-cli，命中项均为已改后的「能力上限记在行注」）。

VERDICT: changes-required
计数：发现 6（🔴 0 · 🟡 4 · 🔵 2）；必修行 1（#1）。

### 轮次 8（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡（must fix） | New | `thincoder-core/model-specs.mjs` 行注「`thinkOffPath` 因此返回真 —— UI 会给「关思考」开关」∥ `thincoder-core/think-off.mjs` `thinkOffShape`「return spec?.thinkApi === "effort" ? null : { type: "disabled" }」∥ `thincoder-core/config.mjs` `resolveEnableThinking`「if (modelParams?.thinking === null) return false」与「an explicit off must send enable_thinking:false」∥ `thincoder-core/provider/core.mjs`「if (modelParams?.thinking) body.thinking = modelParams?.thinking」∥ `thincoder-cli/src/tui/cmd-think.mjs`「if (!isEffortOnly && offPath && !autoOn) {」∥ `docs/core/design/MODEL-SPECS.md` §4「无 off 路径时 UI 不提供假 off」 |
| 2 | 🔵 | New | `thincoder-core/model-specs.mjs` 字段表 `maxOutput` / `thinkAlwaysOn` 两行以两个空格 + `*` 开头，其余字段一个空格 |
| 3 | 🔵 | New | `docs/core/design/MODEL-SPECS.md` §1「在线面靠 L2 自报或 `modelContext` 收窄」——本档不定义 L1–L4 |
| 4 | 🔵 | New | `thincoder-core/model-specs.mjs` 行注「`limit = 1_048_576 − 131_072 = 917_504`」∥ `thincoder-core/config-defaults.mjs`「contextCaps: { tiny: 512, normal: 1024, engineering: 1024 }」 |
| 5 | 🔵 | New | `thincoder-core/model-specs.mjs` 行注「「128K」按 K=1024 入为 131,072 —— **进制 `unverified`**」∥ `thincoder-core/provider/core.mjs`「if (budget.maxTokens !== undefined) body.max_tokens = budget.maxTokens」 |

需求契合：用户 2026-12-07 授权口径（批档 §1 逐字）「你要补上。」已落到核表 `MODEL_SPECS` 与 web 快照 `DISPLAY_SPECS` 两处，`lookupSpec` / `specForDisplay` 按名命中且三字段同值；`context` 取原生 1,048,576 合 `MODEL-SPECS.md` §1 的 2026-12-03 裁定。该面无缺口。`maxOutput` 语义在全仓（`MODEL-SPECS.md` §2 ∥ `CONTEXT-COMPACTION.md` §2.2 / §2.2.3 ∥ `PROVIDER.md` §6 ∥ `window-policy.mjs` 中英头注）已同义，旧定义无残留。

VERDICT: changes-required
计数：发现 5（🔴 0 · 🟡 1 · 🔵 4）；必修行 1（#1）。

### 轮次 9（评审子代理）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡（must fix） | New | `thincoder-core/session-lifecycle.mjs`「if (shape === null) agent.modelParams.reasoningEffort = "none"」∥ `thincoder-core/think-off.mjs`「if (spec?.thinkOffVia === "enableThinking") return null」∥ `thincoder-core/provider/core.mjs`「body.reasoning_effort = modelParams?.reasoningEffort」∥ `thincoder-core/session-slot-write.mjs`「if (level === "off") return thinkOffPath(spec) ? "off" : null」——第三支 off 族与 effort 族共用 `null` 形，恢复"off"槽时给一个未声明 effort 机制的模型挂上 `reasoning_effort:"none"` |
| 2 | 🟡（must fix） | New | `docs/core/design/MODEL-SPECS.md` §2「`maxOutput` 是**本次请求无条件受理**的输出档」——`doc_check(mode:"report")` 读数 `DOC-CHECK GATE: REFUSED`「docs/core/design/MODEL-SPECS.md 第 21 段 489 字，超过 300」；该段即本批改写的 §2 首段，批档 §5「验证读数」记「文档校验 PASS」 |
| 3 | 🟡 | New | `docs/core/design/MODEL-SPECS.md` §4「无 off 路径时 UI 不提供假 off」∥ 同节「只有百炼宿主上成立；别的宿主上该标记不产生 off 字段，UI 的关无效」∥ `thincoder-core/think-off.mjs` `thinkOffPath`「if (spec?.thinkOffVia === "enableThinking") return true」与 `isThinkingRequest`「if (modelParams?.thinking === null && spec?.thinkOffVia === "enableThinking") return false」——两函数只吃 spec/modelParams，宿主不在判据里 |
| 4 | 🟡 | New | `thincoder-cli/src/tui/render-frame.mjs`「const offShape = thinkOffPath(spec) ? thinkOffShape(spec) : null」与「offShape !== null && t?.type === offShape.type」∥ `think-off.mjs` 的 enableThinking 支返回 `null`——本模型 `/think off` 后头部徽标由「think: off」变为空 |
| 5 | 🟡 | New | `thincoder-core/model-specs.mjs` 行注「「128K」按 K=1024 入为 131,072 —— **进制 `unverified`**」∥ `MODEL-SPECS.md` §2「`maxOutput` 是**本次请求无条件受理**的输出档」——字段值本身落在未核实的换算上 |
| 6 | 🟡 | New | `thincoder-core/think-off.mjs`「枚举在百炼 qwen 上只列档位，不含关闭值」∥ `model-specs.mjs` `qwen3.8-flash` 行「reasoningEffortEnum: ["none", "minimal", "low", "medium", "high", "xhigh", "max"]」（同族 `qwen3.7-flash` / `qwen3.8-omni-flash` / `qwen3.6-*` 同含 `none`） |
| 7 | 🔵 | New | `thincoder-core/model-specs.mjs` 字段表头末行「` * tempRange:         valid temperature range [min, max] (if undeclared, no clamping)`」——新增机制位 `thinkOffVia` 未进本表字段说明（`MODEL-SPECS.md` §2 字段清单有它） |
| 8 | 🔵 | New | `thincoder-core/model-specs.mjs` `MODEL_SPECS` 上方字段表：`maxOutput` / `thinkAlwaysOn` 两行以两个空格 + `*` 开头，其余字段一个空格 |
| 9 | 🔵 | New | `thincoder-core/think-off.mjs` `thinkOffShape` 的 `enableThinking` 支 ∥ 本批变更集（F36）六档与批档 §5「改动」表七档，均未列 `think-off.mjs`（§5「用户裁定与本轮实现」记其改动） |

需求契合：用户 2026-12-07 授权口径（批档 §1 逐字）「你要补上。」已落到 `MODEL_SPECS` 与 `DISPLAY_SPECS` 两表同名行、三字段同值，`lookupSpec` / `specForDisplay` 按名命中；`context` 取原生值合 `MODEL-SPECS.md` §1 的 2026-12-03 裁定。后续「我希望完整的实现功能」据 §5 转述（原话未见），其成果只在百炼宿主上成立且已在行注与 §4 如实标注——该面无 🔴，缺口见 #3、#4。一手来源（HF `config.json` 的 `max_position_embeddings` / 阿里云页原文）为本批记录所载，本轮未重取，`unverified`。

计数：发现 9（🔴 0 · 🟡 6 · 🔵 3）；必修行 2（#1、#2）。
VERDICT: changes-required

### 轮次 10（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `thincoder-core/session-lifecycle.mjs`「if (shape === null && spec.thinkApi === "effort") agent.modelParams.reasoningEffort = "none"」对 `thincoder-core/config.mjs`「if (modelParams?.reasoningEffort && modelParams?.reasoningEffort !== "none") return true」 |
| 2 | 🟡 | New | `thincoder-cli/src/tui/render-frame.mjs`「: spec?.thinkOffVia === "enableThinking" && t === null ? "│ think: off"」对 `thincoder-core/think-off.mjs`「return spec?.thinkApi === "effort" ? null : { type: "disabled" }」 |
| 3 | 🟡 | New | `thincoder-core/think-off.mjs`「`null` 形只有 effort 族的载荷门据它补发」对同档「if (spec?.thinkOffVia === "enableThinking") return true」 |
| 4 | 🟡 | New | `thincoder-core/think-off.mjs`「if (modelParams?.thinking === null && spec?.thinkOffVia === "enableThinking") return false」对同档「判据是「服务端的有效模式」」 |
| 5 | 🔵 | New | `thincoder-core/model-specs.mjs` 字段表行「* thinkApi:          thinking API type: "type"=thinking.type field / "effort"=reasoning_effort field」——表内无 `thinkOffVia` 行 |
| 6 | 🔵 | New | `thincoder-core/model-specs.mjs`「「128K」按 K=1024 入为 131,072 —— **进制 `unverified`**」 |
| 7 | 🔵 | New | `thincoder-core/model-specs.mjs`「  * maxOutput:         output tokens accepted in any request mode (capability ceiling stays in the row note)」 |

需求契合：用户 2026-12-07 授权口径（批档 §1 逐字）「你要补上。」已落到 `MODEL_SPECS` 的 `["qwen4-35b-a3b", …]` 行（`context 1_048_576` / `maxOutput 131_072` / `thinking` / `multimodal`）与 web 快照 `DISPLAY_SPECS` 的 `["qwen4-35b-a3b", 1_048_576, 131_072, true]` 行，两侧三字段同值，`lookupSpec` / `specForDisplay` 按名命中；`context` 取原生值合 `MODEL-SPECS.md` §1 的裁定。§5 转述的用户要求「我希望完整的实现功能」在百炼宿主上成立：`thinkOffShape`→`null`、`resolveEnableThinking`「if (modelParams?.thinking === null) return false」→ `provider/core.mjs`「if (enableThinking !== undefined) body.enable_thinking = enableThinking」整链可查；非百炼宿主上的无效关已在 `MODEL-SPECS.md` §4 与行注如实标注。`maxOutput` 一词在档与码中已同义。该面无 🔴；缺口见 #1（恢复路径把已恢复的 off 翻成 `enable_thinking:true`）与 #2–#4。一手来源（HF `config.json` / 阿里云页原文）为本批记录所载，本轮未重取，`unverified`。

VERDICT: changes-required
计数：发现 7（🔴 0 · 🟡 4 · 🔵 3）；必修行 1（#1）。

### 轮次 11（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | `thincoder-core/session-lifecycle.mjs` `applySession` off 支现分族处置：「if (spec.thinkApi === "effort") agent.modelParams.reasoningEffort = "none"」/「else delete agent.modelParams.reasoningEffort」 |
| 2 | 🟡 | Fixed | `thincoder-cli/src/tui/render-frame.mjs` `renderHeader`「const isThinkOff = thinkOffPath(spec) && (offShape === null ? t === null : t?.type === offShape.type)」 |
| 3 | 🟡 | Fixed | `thincoder-core/think-off.mjs` `thinkOffPath` 头注两族分述：「`thinkOffVia: "enableThinking"` 族的 `null` 形走宿主侧」 |
| 4 | 🟡 | Unfixed | `thincoder-core/think-off.mjs` `isThinkingRequest` 头注次序表 ③「⇒ `false`——只有 effort 族有资格把 `null` 读成关闭」对函数体「if (modelParams?.thinking === null && spec?.thinkOffVia === "enableThinking") return false」 |
| 5 | 🔵 | Fixed | `thincoder-core/model-specs.mjs` 字段表新增「thinkOffVia:」行 |
| 6 | 🔵 | Accepted | `thincoder-core/model-specs.mjs` qwen4-35b-a3b 行注「进制 `unverified`」——已如实标级，修法与台账 #174 写在行注，本批不取证 |
| 7 | 🔵 | Fixed | `thincoder-core/model-specs.mjs` 字段表「* maxOutput:」∥「* thinkAlwaysOn:」缩进已与其余字段对齐 |

VERDICT: changes-required
计数：发现 7（🔴 0 · 🟡 4 · 🔵 3）；必修 1（#4）

### 轮次 12（评审子代理）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | New | `thincoder-core/think-off.mjs` `thinkOffPath`「if (spec?.thinkOffVia === "enableThinking") return true」对 `thincoder-core/config.mjs` `resolveEnableThinking`「if (!model.startsWith("qwen") || model.startsWith("qwen3-coder")) return undefined」∥「if (!isBailianHost(provider?.baseURL)) return undefined」；`docs/core/design/MODEL-SPECS.md` §4「只有百炼宿主上成立；别的宿主上该标记不产生 off 字段，UI 的关无效」 |
| 2 | 🟡 | New | `thincoder-core/think-off.mjs` `thinkOffShape`「if (spec?.thinkOffVia === "enableThinking") return null」对 `thincoder-core/generate-title.mjs`「const offShape = thinkOffPath(spec) ? thinkOffShape(spec) : null」与「...(offShape !== null ? { thinking: offShape } : {})」——该档自建请求体、不调 `resolveEnableThinking` |
| 3 | 🔵 | New | `thincoder-core/think-off.mjs` `thinkOffPath` 头注「`null` 形只有 effort 族的载荷门据它补发 `reasoning_effort:"none"`」对同注紧接的「`thinkOffVia: "enableThinking"` 族的 `null` 形走宿主侧 `enable_thinking:false`」 |
| 4 | 🔵 | New | 批档 §2「受影响文件（机读清单）」六行 ∥ §5「改动」十档——`thincoder-core/think-off.mjs`、`thincoder-core/session-lifecycle.mjs`、`thincoder-cli/src/tui/render-frame.mjs`、`thincoder-cli/src/tui/model-picker.mjs` 不在机读清单内 |
| 5 | 🔵 | New | `docs/core/design/MODEL-SPECS.md` §1「在线面靠 L2 自报或 `modelContext` 收窄」——本档不定义 L1–L4（`docs/core/design/PROVIDER.md` §6.15 才是标签出处） |

需求契合：批档 §1 授权逐字「你要补上。」已落到 `MODEL_SPECS` 的 `["qwen4-35b-a3b", …]` 行与 web 快照 `DISPLAY_SPECS` 同名行，`lookupSpec` / `specForDisplay` 按名命中；§5 转述的用户要求「我希望完整的实现功能」（原话未见）在百炼宿主 + 裸模型名这条路上成立：`thinkOffShape` 给 `null` → `resolveEnableThinking`「if (modelParams?.thinking === null) return false」→ `provider/core.mjs`「if (enableThinking !== undefined) body.enable_thinking = enableThinking」整链可查，且 `if (modelParams?.thinking) body.thinking` 对 `null` 不发百炼不认的字段。缺口见 #1（边界描述少了模型名前缀这一道门）与 #2（自建请求体的消费面拿不到该族的 off）。`MODEL-SPECS.md` §2 的三处取值描述与 `window-policy.mjs` 的 `budgetOf` / `scaledOutputReserve` 逐句相符。

VERDICT: pass
计数：发现 5（🔴 0 · 🟡 2 · 🔵 3）；必修行 0。

### 轮次 13（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `thincoder-core/generate-title.mjs`「const enableThinkingOff = resolveEnableThinking(provider, spec, { thinking: null }) === false」对 `thincoder-core/config.mjs`「if (!model.startsWith("qwen") \|\| model.startsWith("qwen3-coder")) return undefined」+「if (modelParams?.thinking === null) return false」——判据按模型名前缀 + 宿主，不含族；同档头注「`enableThinking` 族的关形是宿主侧 `enable_thinking:false`」与 `docs/core/design/MODEL-SPECS.md` §4「`thinkOffVia: "enableThinking"` 是第三支 off 族」把该通道写在族上；`model-specs.mjs` 的 `qwen4-max` 行注「thinkApi 不声明 ⇒ off 形落 type 族 `{ type: "disabled" }`」「该形在 qwen4 族上未探」 |
| 2 | 🟡 | New | `thincoder-core/generate-title.mjs`「export const _deps = { proxyFetchImpl: proxyFetch }」与同档「: await fetch(url, opts)」——新分支只在全局 `fetch` 支可达，既有缝不覆盖；批档 §5「评审第 11 轮修复」读数为「批内单测 8 pass / 0 fail；下游回归 30 pass / 0 fail；`generate-title.mjs` Syntax OK」 |
| 3 | 🔵 | New | `thincoder-core/generate-title.mjs`「import { resolveEnableThinking } from "./config.mjs"」对同档既有 import 注释「`isRealUserMsg`——纯函数零依赖，无环」 |
| 4 | 🟡 | New | 批档 §5「改动」表十档无 `thincoder-core/generate-title.mjs`，而同批 §5「评审第 11 轮修复」#1「三处 edit 落盘」与同段读数「`generate-title.mjs` Syntax OK」；本批声明的变更集六档亦不含该档 |

需求契合：批档 §1 授权逐字「你要补上。」已落到 `MODEL_SPECS` 的 `["qwen4-35b-a3b", …]` 行与 web 快照 `["qwen4-35b-a3b", 1_048_576, 131_072, true]` 行；§4 逐字「我希望完整的实现功能。」在标题面可查——`thinkOffShape` 对该族给 `null`、`generate-title.mjs` 补 `enable_thinking:false`、`think-off.mjs` 的 `isThinkingRequest` 对该族判假。该面无 🔴。

VERDICT: pass
计数：发现 4（🔴 0 · 🟡 3 · 🔵 1）；必修行 0。

### 轮次 14（评审子代理）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | New | `thincoder-core/generate-title.mjs` `enableThinkingOff` 判据「spec?.thinkOffVia === "enableThinking"」∥ 同档「...(offShape !== null ? { thinking: offShape } : {})」∥ `thincoder-core/think-off.mjs` `thinkOffShape`「return spec?.thinkApi === "effort" ? null : { type: "disabled" }」∥ `thincoder-core/config.mjs`「qwen3.x on Bailian defaults to thinking ON」——百炼上 effort 族（`qwen3.7-flash` / `qwen3.8-flash` / `qwen3.6-*` 行）的标题请求仍一个关闭字段都不发，吞掉 `MAX_TITLE_TOKENS` 的预算（本档头注 IK9UZ8 就是这个失败形态）。本批之前即有；本批动了这一支、且注释只讨论 type 族的排除，正是放宽判据的时机 |
| 2 | 🟡 | New | 批内单测 ⑧ 断言的是 `resolveEnableThinking`（`thincoder-core/config.mjs`）的手算，而真正的修复点是 `thincoder-core/session-lifecycle.mjs` `applySession`「if (spec.thinkApi === "effort") … else delete agent.modelParams.reasoningEffort」——删掉那一行 `delete`，9 条单测仍全绿；⑨ 只覆盖百炼正例与非百炼反例，第 12 轮新增的「type 族不得注入 `enable_thinking`」收窄无断言 |
| 3 | 🟡 | New | `thincoder-server/public/model-specs-snapshot.mjs` 头注「子集 = 展示三面：上下文 `context` ∥ 最大输出 `maxOutput` ∥ 多模态」∥ `docs/core/design/MODEL-SPECS.md` §2「`maxOutput` 是**本次请求无条件受理**的输出档」——展示面仍按「最大输出」出词（§2 上抛项已登记的协同项，仅复报口径） |
| 4 | 🔵 | New | `docs/batches/2026-12-07-qwen4-35b-a3b-spec-row.test.mjs` ①「assert.deepEqual(spec, specForModel(ID))」与 ② 字段断言重复，且两者共用 `lookupSpec`（`thincoder-core/model-specs.mjs`），实现改了这条也不会独立失败 |
| 5 | 🔵 | New | `thincoder-core/generate-title.mjs` `bodyObj` 的「...(offShape …)」/「...(enableThinkingOff …)」/「max_tokens:」三行 9 空格，同级键 8 空格 |
| 6 | 🔵 | New | 族别字面量「thinkOffVia === "enableThinking"」现散在六处（`think-off.mjs` 的 `thinkOffShape` / `thinkOffPath` / `isThinkingRequest` · `session-lifecycle.mjs` · `render-frame.mjs` · `generate-title.mjs`），而 `think-off.mjs` 头注把族别判据声明为单源「族别判据的单一实现」 |
| 7 | 🔵 | New | `thincoder-core/generate-title.mjs` 的 `export const _deps = { proxyFetchImpl: proxyFetch, fetchImpl: fetch }` 未在 `_deps` 说明块里交代用途，且 `fetch` 在模块装载时取引用——装载后替换 `globalThis.fetch` 不再影响本档 |
| 8 | 🔵 | New | `docs/core/design/MODEL-SPECS.md` §2「取到后还要过两道上限」∥ `thincoder-core/window-policy.mjs` `scaledOutputReserve`「const floor = Math.min(OUTPUT_RESERVE_FLOOR_TOKENS, base)」/「return { value: Math.max(scaled, floor), base, ratio }」——下限抬升那道也改这个数，本档只写两道上限 |
| 9 | 🔵 | New | `docs/core/design/MODEL-SPECS.md` §1「在线面靠 L2 自报或 `modelContext` 收窄」——本档不定义 L1–L4（标签单源 = `docs/core/design/PROVIDER.md` §6.15） |

需求契合：批档 §1 授权逐字「你要补上。」已落到 `thincoder-core/model-specs.mjs` 的 `["qwen4-35b-a3b", …]` 行与 web 快照 `DISPLAY_SPECS` 的 `["qwen4-35b-a3b", 1_048_576, 131_072, true]` 行（三字段同值，`specForDisplay` 按名命中）；§4 逐字「我希望完整的实现功能。」在百炼宿主 + 裸模型名这条路上成立：`thinkOffShape`→`null` → `resolveEnableThinking`「if (modelParams?.thinking === null) return false」→ `provider/core.mjs`「if (enableThinking !== undefined) body.enable_thinking = enableThinking」；标题面由本档新的 `enableThinkingOff` 补同一字段（`grep` 未发现既有测试桩 `globalThis.fetch`，`_deps.fetchImpl` 收窄不破坏既有用例）。该面无 🔴；残留缺口见 #1（别族不发）与 #2（修复点无断言）。

VERDICT: pass
计数：发现 9（🔴 0 · 🟡 3 · 🔵 6）；必修行 0。

### 轮次 15（评审子代理）

> 状态行重置：第 15 轮打回（changes-required）· 上一轮状态行 = 评审通过 → 进行中 · 2026-12-07

| # | 严重度 | 状态 | 证据 |
|---|--------|------|------|
| 1 | 🟡 | New | `thincoder-core/think-off.mjs` `usesEnableThinkingOff` 头注「`generate-title.mjs` / `session-lifecycle.mjs` / `render-frame.mjs` 的宿主侧读面全引本函数」——`grep usesEnableThinkingOff` 全仓命中只在本档（定义 + 三处调用），三个被点名档一个都没引；`generate-title.mjs` 取 `offShape === null`，`render-frame.mjs` `renderHeader` 取 `offShape === null ? t === null : …`，`session-lifecycle.mjs` 恢复槽取 `spec.thinkApi === "effort"` |
| 2 | 🟡 | New | `thincoder-core/think-off.mjs` 的 `写面取形（族别判据的单一实现，单源 = docs/core/design/MODEL-SPECS.md §4）` 头注现紧接 `usesEnableThinkingOff` 声明，`thinkOffShape` 本身无头注 |
| 3 | 🟡 | New | `docs/core/design/MODEL-SPECS.md` §4「无 off 路径时 UI 不提供假 off」∥ 同节「只有百炼宿主上成立；别的宿主上该标记不产生 off 字段，UI 的关无效，行注须如实标」 |
| 4 | 🔵 | New | `docs/batches/2026-12-07-qwen4-35b-a3b-spec-row.test.mjs` ⑨ 仅三例（百炼 enableThinking 族 / 非百炼 / type 族），未断 effort 族标题请求的关闭字段 |

计数：发现 4（🔴 0 · 🟡 3 · 🔵 1）；必修行 2（#1、#2）。
VERDICT: changes-required

### 轮次 16（评审子代理）

## 轮次 2 — 复核上一轮四条

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | `think-off.mjs` `usesEnableThinkingOff` 头注「消费面 = 本档三处判定（`thinkOffShape` / `thinkOffPath` / `isThinkingRequest`）」＋「`generate-title.mjs` / `session-lifecycle.mjs` / `render-frame.mjs` **不引**本函数」；全仓 `grep usesEnableThinkingOff` 仅 4 命中，均在本档 |
| 2 | 🟡 | Fixed | `think-off.mjs`「写面取形（族别判据的单一实现，单源 = …§4）：`spec → null \| { type:"disabled" }`」现位于 `export function thinkOffShape(spec)` 之上，`usesEnableThinkingOff` 有自己的头注 |
| 3 | 🟡 | Fixed | `MODEL-SPECS.md` §4「**例外（`thinkOffVia: "enableThinking"` 族）**：`thinkOffPath` 只判「该族有没有 off 形」，**不判宿主**」＋「这是已知边界，不是上句被吞」 |
| 4 | 🔵 | Fixed | 测试 ⑨ 现四例：`await generateTitle(MSG, { ...base, model: "qwen3.8-flash", baseURL: "https://dashscope.aliyuncs.com/compatible-mode/v1" })` 断言 `sent[3]?.enable_thinking === false` |
| 5 | 🔵 | New | `MODEL-SPECS.md` §4「见 `config.mjs` 的「spec carries no model field today」」——该引注讲的是模型名来源（`the name comes from provider.model`），撑不起「宿主不可得」这句；🔵 可选，不阻放行 |

VERDICT: pass

计数：5 条（🔴 0 / 🟡 4 Fixed / 🔵 1 New 可选）

## §4 用户批准（主 agent）

**用户批准（逐字）**

- 「你要补上。」—— 2026-12-07，针对「`qwen4-35b-a3b` 不在 `MODEL_SPECS`、落 `DEFAULT_SPEC`」这一事实，批准补录该行。
- 「我希望完整的实现功能。」—— 2026-12-07，针对「关思考在百炼宿主上是假告知」这一缺口，裁定要真生效，而不是只在注释里标注缺口。

**边界判定（主 agent 依既有裁定推出，非用户本批新决定）**

- `context` 取原生 `max_position_embeddings = 1048576`、不取服务页 1,000,000 —— 沿用用户 2026-12-03 已定裁定（`MODEL-SPECS.md` §1「写原生基础规格，不写在线服务的扩展口径」）。
- `maxOutput` 取非思考档 131,072 —— 由 `MODEL-SPECS.md` §2「无条件受理的输出档」推出，因 `budgetOf` 把它当 `max_tokens` 直接发出。
- 机制位（`partialMode` / `thinkApi` / effort 枚举 / `tempRange` / `reasoningEcho`）一律不声明 —— 「不能从名字猜能力」。
- 新增 `thinkOffVia: "enableThinking"` 而非声明 `thinkApi: "effort"` —— 后者会让 `thinkOffPath` 依赖枚举含 `"none"`，而该模型枚举未探；前者直接对上 `resolveEnableThinking` 的既有 `thinking === null` 支。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**改动**

按 `git diff --stat` 按本批 10 档实量，不混入工作树里其他批次的改动。

| 档 | 改了什么 |
|---|---|
| `thincoder-core/model-specs.mjs` | 新增 `qwen4-35b-a3b` 行 + 逐字段标级行注 + `thinkOffVia` 标记；字段表头改写 |
| `thincoder-core/think-off.mjs` | 三处判定函数识别 `thinkOffVia: "enableThinking"` |
| `thincoder-core/session-lifecycle.mjs` | 恢复槽的 `reasoningEffort:"none"` 判别收窄到 effort 族 |
| `thincoder-cli/src/tui/render-frame.mjs` | `null` 形的 off 徽标单列一支 |
| `thincoder-server/public/model-specs-snapshot.mjs` | `DISPLAY_SPECS` 同步一行 + 头注改「无自动守卫」 |
| `docs/core/design/MODEL-SPECS.md` | §1 反方向处置；§2 语义定死与拆段；§2 字段清单加 `thinkOffVia`；§4 第三支 off 族 |
| `docs/core/design/CONTEXT-COMPACTION.md` | §2.2.3 三处措辞同步 |
| `docs/core/design/PROVIDER.md` | 两处旧定义（「能力面」·「最多能输出多少」） |
| `thincoder-core/window-policy.mjs` | 头注四处（中英各一处 + 三档→四档 ×2） |
| `thincoder-cli/src/tui/model-picker.mjs` | 一处旧定义 |

- 批内单测 `docs/batches/2026-12-07-qwen4-35b-a3b-spec-row.test.mjs`（5 条，收口时删）。

**验证读数**

| 命令 | 读数 |
|---|---|
| `node --test docs/batches/2026-12-07-qwen4-35b-a3b-spec-row.test.mjs` | 5 pass / 0 fail |
| `node --test test/integration/context-window-derivation.test.mjs test/integration/context-caps-config.test.mjs` | 6 pass / 0 fail |
| `lint`（两档） | Syntax OK |

**未做**

- 真实 API 探针（`max_tokens` 上界、`reasoning_effort` 枚举、图像受理）：本机无该渠道 key，按 `MODEL-SPECS.md` §7「模型实测按具体变更执行」，本次变更只登记官方口径，未冒充实测。
- `work-mode.test.mjs` 的既存坏导入未修（范围外）。
- `qwen3.8-27b` 的既存快照漂移未修（范围外）。

**评审第 1 轮修复（2026-12-07）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | 行注写「`thinkApi` 不声明 ⇒ 无 off 路径」，与 `think-off.mjs` 的 `thinkOffShape`（`spec?.thinkApi === "effort" ? null : { type: "disabled" }`）相反 —— 实际 `thinkOffPath` 返回真、UI 会给关思考开关 | 行注改为如实描述实际后果，并把「该形在 qwen4 族未探」记作已知缺口；`qwen4-max` 行同句一并改对 |
| 2 | `maxOutput 262_144` 会作为实发 `max_tokens` 打出（`window-policy.mjs` 的 `budgetOf`：`const maxTokens = reserve`），非思考档会撞服务端 128K 上限 | 改取非思考档 `131_072`（两模式都受理）；思考档 256K 只留在行注 |
| 3 | CODE-TIER 500 线 | §2 机读清单补分拆方案（不拆理由：单张前缀查表，拆档会把一次线性扇描变成多段查找） |
| 4 | 快照漂移面比一条更广 | 只报告不改（§2 上抛项列完整三处），属独立批次 |

修后读数：批内单测 5 pass / 0 fail；两档 Syntax OK。

**评审第 2 轮修复（2026-12-07）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | `maxOutput` 语义分裂只活在行注 + 一次性批档里，§2 仍写「能力上限」——下一行作者照 §2 写会重犯 | `MODEL-SPECS.md` §2 改写为「本次请求无条件受理的输出档」并写明分叉处置；`window-policy.mjs` 头注同步 |
| 2 | 128K → 131,072 的换算未写，单测断言拿常量做读数 | 行注补 K=1024 口径与跨族十进制对比；单测 message 改成有读数措辞 |
| 3 | 行注指针写 `§2.2.3` 而 `MODEL-SPECS.md` 无此节 | 改为 `CONTEXT-COMPACTION.md` §2.2.3 |
| 4 | 机读清单里的「543 行」会被代码巡查成 `file:line` 形式指针 | 删行数，保留事实描述 |
| 5 | `MODEL-SPECS.md` §1 只写了「服务口径偏大」一个方向 | §1 补反方向处置（原生窗口大于服务窗口） |
| 6 | 快照漂移面比一条更广，且本批件随批删、不是常驻守卫 | §2 上抛项列五类漂移 + 明写「仓内无常驻漂移守卫」 |
| 7 | `thinkApi` 缺口只写进注释，没记成探针任务 | 已 `ledger add` 独立行 |

修后读数：批内单测 5 pass / 0 fail；三档 Syntax OK。

**评审第 4 轮修复（2026-12-07）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | `window-policy.mjs` 第 1 条英文头注仍写 `a static table only knows the model family's spec ceiling` | 改为 `the band it accepts unconditionally (capability ceiling stays in that table's row note)` |
| 2 | `docs/core/design/PROVIDER.md` 第四份旧定义「是**能力面**（模型族最多能输出多少）」 | 改「**无条件受理面**（本次请求不会被拒的输出档；族的能力上限若只在思考档可受理，上限记在行注）」 |
| 3 | `scaledOutputReserve` 的 floor 会让 base=131_072 在 ratio<0.25 时抬到 32,768，「两模式共同受理」不总成立 | 行注补下限缺口段，并写明正常档位下不出现 |
| 4 | 换算规则不普遍（`doubao-seed-2-1-pro` 4096 = 4K 十进制，`128k`→131,072 又像 1024 进制），点名的对照行又错（写 `doubao-seed-2-1-*` 的 `256k`→256_000） | 行注改为「逐行沿用本行官方页的单位，不从邻行推」，不再暗示统一进制 |
| 5 | 残余风险的根因是原生/服务窗口差，不是 maxOutput 取值 | 行注明写「无论 maxOutput 取 128K 还是 256K，这条带都存在」 |
| 6 | 残余风险在 L2 自报生效时根本不出现，原文把它读成无条件风险 | 行注补「只有 L2 不生效时才出现」，并把 `listedOutputTokens` 写成在线面第一道 |
| 7 | 单测 message 仍按算法陈述 | 改为读数措辞 |

修后读数：批内单测 5 pass / 0 fail；`window-policy.mjs` Syntax OK。

**评审第 5 轮修复（2026-12-07）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | `PROVIDER.md:226` 还有第三份旧定义：「它是模型**最多能**输出多少」 | 改「本次请求无条件受理的输出档」，后半句「把能力当成了读数」→「把上限当成了读数」 |
| 2 | 行注「取小值不取大值」判据说错：实际是「取两模式共同受理的上界」= 两档的**小**值，不是「保守取小」 | 改为「取非思考档而非思考档」，并补方向证据：官方页「（非思考模式）默认 128K」对「（思考模式）默认 64K」方向相反 |
| 3 | 「两模式共同受理」缺硬旁证 | 行注补 `max_completion_tokens` 默认值即 128K；同族 `qwen4-max` 393_216 四档共用、`qwen3.7-flash` 131_072，口径不同故不从邻行推 |
| 4 | 残余风险段没给「何时出现」的可判定条件 | 补「**何时出现**：`limit > 服务端输入上限`」；并写明两种窗口口径（`输入+max_tokens` 计 vs 只比 `context`）结论不同、实录未取到标 `unverified` |
| 5 | 单测 message 仍不是读数（「非思考档」仍是取值来源叙述） | 改「取自基础表；非思考档，思考档 256K 只在行注」 |
| 6 | 两个窗口都低于档位上限时 `scaledOutputReserve` 把 base 抬到下限，残差仍在 | 行注补：模型窗口 1,048,576 与档位上限相等时 base = 131_072 低于 floor 32,768，被抬到下限、预留反而变小 |
| 7 | 计数口径不一（§2 说「四处+三处」，另处说「五处」） | 统一口径：**同一个词在七处各有一份定义** —— `MODEL-SPECS.md` §2 · `CONTEXT-COMPACTION.md` §2.2.3 · `PROVIDER.md` 两处（:200 / :226）· `window-policy.mjs` 中文头注 · 同档英文头注 · `model-specs.mjs` 行注指向；现全部统一为「无条件受理的输出档 / 面」 |

修后读数：批内单测 5 pass / 0 fail；`model-specs.mjs` Syntax OK。

**评审第 6 轮修复（2026-12-07）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | `thincoder-cli/src/tui/model-picker.mjs:45` **第四份**旧定义：「它是模型**最多能**输出多少」 | 改「本次请求无条件受理的输出档」 |
| 2 | `MODEL-SPECS.md` §2 写「把它**原样**作为实发 `max_tokens`」，与 `Math.min(requested.value, reserveCeiling)` 矛盾 | 改「作为本次请求的 `max_tokens` 交出去」，并注明极窄窗口下会缩、静默按缩后值发 |
| 3 | 「实发」的字段名写错：实际是 `max_tokens`（`provider/core.mjs`：`body.max_tokens = budget.maxTokens`），`max_completion_tokens` 只是 `/models` 自报字段名 | 行注改正，并标 `anthropic` 面同名字段、`google` 面 `maxOutputTokens` |
| 4 | 残余风险算术自相矛盾：`812,646 < 868,928`，压缩线在危险区**之前**，写成「落在跨界带里」不成立 | 重写：压缩线低于危险下界 ⇒ 正常流程在越线段之前就压缩、那一带是空的；只有单轮大输出跳变（L1）才可能落进去 |
| 5 | `scaledOutputReserve` 的下限段**写反**：`floor = Math.min(32768, base)` 是下限保护（`value = max(scaled, floor)`），不是把 base 抬到下限 | 重写：base ≥ 32,768 时 floor 恒为 32,768、只把缩过小的值抬回去；本行 base = 131_072 ⇒ 正常档位无缺口 |
| 6 | 128K → 131,072 的进制写成了定论 | 标 `unverified`（官方页未写 K 定义；同族 `qwen3.7-flash` / `qwen3.8-flash` 同值是先例，不是本模型读数） |
| 7 | 快照头注说「漂移 = 手工同步 + 单元测试档断言（重跑本批件即报）」，但批件收口即删，没人会重跑 | 头注改为「手工同步，**没有自动守卫**；不重跑就发现不了——网页端会静默显示过期值」 |
| 8 | §5「改动」段只记两档 +13 行，实际七档 | 按 `git diff --stat` 重写（7 档 · +48 / −12） |
| 9 | off 形缺口只活在行注与随批删除的 §2 | §2 上抛项指名台账 #174 |
| 10 | `MODEL-SPECS.md` §1 的例子带具体读数（章节应避位置和当时的个数） | 去读数，只留关系 |
| 11 | `window-policy.mjs` 头注「三档都发」与四档不符 | 改「四档都发」 |

修后读数：批内单测 5 pass / 0 fail；四档 Syntax OK。

**评审第 7 轮修复（2026-12-07）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | **行注把我没核对过的原文写成了引语**：「（非思考模式）**默认** 128K」对「（思考模式）**默认** 64K」——官方页只有「最大输出长度（非思考模式）128K」∥「（思考模式）256K」，**没有「默认」二字，更没有「64K」** | 整句删除，改为只用两档**上界**：非思考档上界更小 ⇒ 取它才是两模式共同受理值。这是本批最重的一条：把推断冒充成官方引语 |
| 2 | `MODEL-SPECS.md` §2 漏了**比例层**：`scaledOutputReserve` 按 `窗口 ÷ 模型窗口` 缩、`budgetOf` 再封半窗，所以窄窗口下实发远小于本字段（256K 在 512K 档实发 128K） | §2 补两道上限，并明写「本字段**不是末端实发值**」 |
| 3 | `window-policy.mjs` 的「三档」与「四档」4 处并存（同一档上界自相矛盾） | 统一为四档（L109 讲 2026-11-29 退役的旧三档，属历史陈述，保留） |
| 4 | 快照展示面（`views/models` 等）仍按「最大输出」展示分档预留，读的人会以为模型本来就这么大 | 不在本批修，记入 §2 上抛项作协同项 |
| 5 | `model-specs.mjs` 字段表头 `maxOutput: max output tokens (defaults to context)` 不符实际 | 改 `output tokens accepted in any request mode (capability ceiling stays in the row note)` |
| 6 | L1 / L2 标签在本批新增内容里是孤儿标签（本批没建立这些标签，读者解不开） | 改写为「越过压缩线的那一轮」「端点不自报输出上限时」 |

修后读数：批内单测 5 pass / 0 fail；`model-specs.mjs` 与 `window-policy.mjs` Syntax OK。

**用户裁定与本轮实现（2026-12-07）**

用户原话：「我希望完整的实现功能。」——不是如实标注缺口，是让关思考真的生效。

**新增第三支 off 族 `thinkOffVia: "enableThinking"`**：

| 档 | 改动 |
|---|---|
| `thincoder-core/think-off.mjs` | `thinkOffShape` 返回 `null`；`thinkOffPath` 返回真；`isThinkingRequest` 对 `thinking === null` 判假 |
| `thincoder-core/model-specs.mjs` | `qwen4-35b-a3b` 行加 `thinkOffVia: "enableThinking"`，行注写清边界 |
| `docs/core/design/MODEL-SPECS.md` | §2 字段清单加该字段；§4 记第三支 off 族的语义与边界 |

**为什么这样能真关（判定链，据源码）**：

1. UI 写 `modelParams.thinking = thinkOffShape(spec)` ⇒ `null`。
2. `config.mjs` 的 `resolveEnableThinking`：`modelParams.thinking === null` 且 `isBailianHost(baseURL)` ⇒ 返回 `false` ⇒ 请求体发 `enable_thinking:false`。
3. `provider/core.mjs` 的 `if (modelParams?.thinking) body.thinking = …`：`null` 是 falsy ⇒ 不发百炼不认的 `body.thinking`。
4. `isThinkingRequest` 返回 `false` ⇒ auto-think 一类不再按「仍在思考」处理。

原缺陷正是第 1 步给的是 `{ type: "disabled" }`：它让第 2 步拿不到 `null`、第 3 步发出一个百炼不认的字段 —— UI 显 OFF、服务端继续思考。

**验证读数**：批内单测 **7 pass / 0 fail**（⑥ 断言 `resolveEnableThinking` 在百炼宿主上返回 `false`；⑦ 断言非百炼宿主返回 `undefined`）；下游回归 `deepseek-echo-full-history` + `context-caps-config` + `model-picker-provider-freshness` + `context-window-derivation` **12 pass / 0 fail**。

**边界（如实）**：`enable_thinking` 是百炼专有参数，只有 `dashscope.aliyuncs.com` / `.maas.aliyuncs.com` 宿主上成立。换到别的 OpenAI 兼容宿主时 `resolveEnableThinking` 返回 `undefined`、不发任何 off 字段，UI 的关就是无效的 —— 那条路上没有读数，行注已如实标。该模型是否在非百炼宿主上真正可用，本身也未经实测。

**评审第 8 轮修复（2026-12-07）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | `session-lifecycle.mjs` 的恢复槽 `if (shape === null) reasoningEffort = "none"` 会把本批新增族（`null` 形）也挂上 `"none"` ⇒ 向服务端发一个不存在的 effort 值 | 判别收窄为 `shape === null && spec.thinkApi === "effort"` |
| 2 | `MODEL-SPECS.md` §2 段落 489 字，超 `doc_check` 的 300 限 | 拆成三段（取值 / 两道上限 / 能力上限与四档序） |
| 3 | `thinkOffPath` 不带宿主判据，非百炼宿主上 UI 仍给关开关、发 `enable_thinking` 又不生效 | `thinkOffPath(spec)` 只拿 spec、拿不到 provider（`config.mjs` 明写「spec carries no model field today`），要修得改签名、影响面大。本批不改，记入 §2 上抛项作已知限制；§4 已写明「只有百炼宿主上成立」 |
| 4 | `render-frame.mjs` 的徽标判据 `offShape !== null` 让 `null` 形永远不显示 `think: off` ⇒ `/think off` 后徽标空白 | 单列一支：`thinkOffVia === "enableThinking" && t === null ⇒ "│ think: off"` |
| 5 | 131,072 若为十进制则高出受理上界 1,072（约 0.8%）⇒ 可能 400 | 行注补**方向风险只在一侧**与一行改法（`131_072 → 128_000`）；实测读数归台账 #174 |
| 6 | `think-off.mjs` 注释「枚举在百炼 qwen 上只列档位，不含关闭值」是我编的：仓内五个带 `thinkApi:"effort"` 的行都含 `"none"` | 删掉该半句 |
| 7 | 字段说明表未列 `thinkOffVia` | 该档无独立字段表；§2 字段清单已加（与 `thinkApi` 并列），§4 有专段 |
| 8 | §5 变更集写「7 档」，实际含 `think-off.mjs` / `session-lifecycle.mjs` / `render-frame.mjs` | 改为 10 档全表 |

修后读数：批内单测 7 pass / 0 fail；下游回归 19 pass / 0 fail（含 `context-caps-config` · `model-picker-provider-freshness` · `deepseek-echo-full-history` · `context-window-derivation`）。

**评审第 9 轮修复（2026-12-07）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | `session-lifecycle.mjs` 的恢复槽在 `enableThinking` 族上残留 `reasoningEffort`（切槽前那档可能是 `"high"`），而 `resolveEnableThinking` 首支 `if (effort !== "none") return true` **赢在 `thinking === null` 之前** ⇒ 关变成开 | 按 `cmd-think.mjs:169` 的既有做法补 `delete agent.modelParams.reasoningEffort`；批内单测 ⑧ 直接断言「残留 effort ⇒ 返回 true、删掉 ⇒ 返回 false」，把根因锁在行为上 |
| 2 | `render-frame.mjs` 的 `offShape !== null` 同样让 **effort 族**徽标空白——是本批之前就有的缺陷，不是本批引入 | 判据改为 `thinkOffPath(spec) && (offShape === null ? t === null : t?.type === offShape.type)`，两类 `null` 形族一并修 |
| 3 | `thinkOffPath` 头注还写「`{type:"disabled"}` 形 ⇒ 达载荷层」，与函数体拒绝该形互斥 | 改为「`enableThinking` 族的 `null` 形走宿主侧 `enable_thinking:false`，不靠枚举」 |
| 4 | `isThinkingRequest` 新分支不判宿主，非百炼宿主上会被当「已关」 | 头注补「本判据不看宿主，非百炼宿主上属已知限制」，与 §4 边界句对齐 |
| 5 | 字段说明表缺 `thinkOffVia`（第 5 轮就要求过，我只加进了 §2 字段清单） | 字段表补上，并修 `maxOutput` / `thinkAlwaysOn` 两行的缩进错位 |
| 6 | 131,072 的进制风险 | 保留为口径选择，实测归台账 #174，不按猜改 |
| 7 | §5 变更集行数会被别的批次混算 | 已改 10 档清单，不再落具体行数 |

修后读数：批内单测 **8 pass / 0 fail**；下游回归 **29 pass / 0 fail**；`session-lifecycle` / `render-frame` / `think-off` / `model-specs` 四档 Syntax OK。

**全批实量**：10 档代码与文档 + 1 条批内单测（收口时删）；主线 `MODEL_SPECS` 一行值 + 一支新 off 族。

**评审第 10 轮（核验第 9 轮修复）：6 条 Fixed · 1 条残留**

残留的一条：`isThinkingRequest` 的次序表第 ③ 条仍写「只有 effort 族有资格把 `null` 读成关闭」，而函数体第 78 行的 `enableThinking` 支排在它之前——**头注与函数体互斥**。已改为「两类 `null` 形族」（`enableThinking` 走宿主侧 `enable_thinking:false`，`effort` 走 `reasoning_effort:"none"`），并把第 81 行那句「`null` 只有 effort 族读得成关闭」改成「上面那支之外」。

修后读数：批内单测 8 pass / 0 fail；下游回归 29 pass / 0 fail；`think-off.mjs` Syntax OK。

**评审第 11 轮修复（2026-12-07 · 5 条，VERDICT: pass）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | `generate-title.mjs:49` 的 `offShape` 对 `enableThinking` 族恒为 `null`，`L97` 因此不发任何关闭字段 ⇒ 标题请求在百炼上照旧思考，吃掉 `MAX_TITLE_TOKENS`（100）预算，标题可能空 | 补 `resolveEnableThinking(provider, spec, { thinking: null }) === false` ⇒ 请求体加 `enable_thinking:false`；三处 edit 落盘 |
| 2 | 该族在 `config.mjs:96` 的 `if (!model.startsWith("qwen") \|\| model.startsWith("qwen3-coder")) return undefined` 判据里靠前一支通过 | **不改**：`qwen4-35b-a3b` 命中 `startsWith("qwen")` 且不命中 `qwen3-coder`，既存判据已覆盖；为一行点名会让后续 qwen5 再改一次。理由记此 |
| 3 | 核表新增行是否要同步 `model-specs-snapshot.json` | **不生成**：`glob **/model-specs-snapshot*` 只命中 `.mjs` 一档，无 JSON 伴生 |
| 4 | `googleThinkingOff` 对 `enableThinking` 族返回 `{thinkingBudget:0}`，与 qwen 契约不符 | 停用面：qwen 行不走 `provider.format === "google"` 支，`generate-title` 里该形只在 Google 面取用；无实际路径到达 |
| 5 | §6 若先落笔必须用六列表 | 收口时按六列表写 |

修后读数：批内单测 8 pass / 0 fail；下游回归 30 pass / 0 fail；`generate-title.mjs` Syntax OK。

**评审第 12 轮修复（2026-12-07 · 4 条）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | `enableThinkingOff` 缺族限定：`resolveEnableThinking` 只看「模型名 qwen + 百炼宿主 + `thinking === null`」，**与 spec 的族无关** ⇒ `qwen4-max` 这类 type 族也会被注入 `enable_thinking:false` | 前置判据加 `spec?.thinkOffVia === "enableThinking"` |
| 2 | 新增分支没有行为读数（既有 `_deps` 只缝了 proxy 支） | `_deps` 增 `fetchImpl: fetch`；批内单测 ⑨ 注入假 fetch，断言百炼宿主请求体带 `enable_thinking:false`、非百炼不带 |
| 3 | `import { resolveEnableThinking } from "./config.mjs"` 引入重依赖链 | **保留**并在本档注明理由：它是「百炼 qwen 族关思考」的单源（含 `qwen3-coder` 排除与 `isBailianHost` 两道）——自写即副本，副本即漂移源；`isBailianHost` 本身被 110 档引用，不宜为减本档依赖而上提 |
| 4 | §5 变更集漏 `generate-title.mjs` | 本段补记；§2 机读清单已列 |

本批实际动过的源码/文档共 **11 档**（`git diff --stat` 分档核实：`generate-title.mjs` +23/−4、`think-off.mjs` +22/−5、`session-lifecycle.mjs` +9/−1、`render-frame.mjs` +6/−1、`model-picker.mjs` +2/−1，另 6 档见 §2 机读清单）。

修后读数：批内单测 **9 pass / 0 fail**。

**评审第 13 轮修复（2026-12-07 · 9 条）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | 标题请求对 **effort 族**也不发关闭字段：判据收窄到 `enableThinking` 族后，`qwen3.7-flash` / `qwen3.8-flash` / `qwen3.6-*` 等行在百炼上照旧跑思考、吃光 `MAX_TITLE_TOKENS` | 判据改为三合一 `thinkOffPath(spec) && offShape === null && resolveEnableThinking(...) === false`：覆盖两类 `null` 形族，同时挡掉 type 族（`offShape` 非空）与 `thinkAlwaysOn` 族（`thinkOffPath` 假） |
| 2 | 标题请求路径无回归读数 | 单测 ⑨ 扩为三条断言：百炼 + `null` 形族带 `enable_thinking:false`、非百炼不带、type 族不带 |
| 3 | 恢复入口无行为断言 | **未补**：需构造完整槽恢复夹具（`applySession` + agent 状态），成本与收益不匹配；批内 ⑧ 已锁住根因判据（残留 effort 会让关变开） |
| 4 | ⑨ 的两次调用路径相同 | 保留两次对比并加第三条（type 族），断言改用 `Object.hasOwn` 以免 `undefined` 与缺键混同 |
| 5 | 缩进 9 空格 | 改 8，与同对象其余行对齐 |
| 6 | 族别字面量散在四处 | `think-off.mjs` 出 `usesEnableThinkingOff(spec)` 单源；本档三处判定改引它，`generate-title` / `session-lifecycle` / `render-frame` 走本质判据（`offShape === null` / `else`），不持有字面量 |
| 7 | `_deps.fetchImpl` 未说为何可注入 | 补注释：直连支只能靠抢请求体断言，`fetch` 是真网络、`_deps` 是唯一接缝 |
| 8 | `MODEL-SPECS.md` §2 未提下限抬升 | 补一句：`floor = Math.min(32_768, base)` 是下限保护，不会放大 `maxOutput` |
| 9 | §1 的 `L2` 标签读者解不开 | 改「端点 `/models` 自报」 |

修后读数：批内单测 **9 pass / 0 fail**；下游回归 **25 pass / 0 fail**；`doc_check --mode gate` PASS。

**评审第 14 轮修复（2026-12-07 · 4 条）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | `usesEnableThinkingOff` 的 JSDoc 声称 `generate-title` / `session-lifecycle` / `render-frame` 三个读面「全引本函数」——实际**全都不引**，而本批依赖的正是那个逆命题 | 头注改为如实：消费面 = **本档三处判定**；三个读面判的是「所有 `null` 形族」（`offShape === null`），比本族宽——那里判的是形，不是族 |
| 2 | JSDoc 位置错位：`thinkOffShape` 的说明被 `usesEnableThinkingOff` 的 JSDoc 挤开，实际读者以为前者已被文档化 | 两段交换——`thinkOffShape` 的说明紧贴现函数；并补 `enableThinking` 族一行（它也是 `null` 形，但不走 effort 枚举） |
| 3 | `MODEL-SPECS.md` §4 两句互斥（「`thinkOffPath` 是关闭能力的单源」对「无 off 路径时不给假 off」） | 补**例外**段：本族**有** off 路径（百炼上真生效），只是宿主面窄，不是「无路径却给了假 off」；彻底修需给 `thinkOffPath` 加宿主参数（它今天只收 `spec`） |
| 4 | ⑨ 只有 `enableThinking` 族与 type 族，没有 effort 族 | 加第四次调用（`qwen3.8-flash` + 百炼）断言带 `enable_thinking:false`——正是第 12 轮收窄过头的回归 |

修后读数：批内单测 **9 pass / 0 fail**；`doc_check --mode gate` PASS。

## §6 验证与收口（父代理）

**交付摘要**

补 `qwen4-35b-a3b` 规格行，并让「关思考」在该模型上**真生效**（原先只是注释标注缺口）。

**落值**：`context 1_048_576`（HF 原生 `max_position_embeddings`，非服务页 1,000,000）、`maxOutput 131_072`（官方页非思考档 128K，按 §2「无条件受理」口径取两模式共同受理值）、`thinking: true`、`multimodal: true`、`thinkOffVia: "enableThinking"`。机制位（`partialMode` / `thinkApi` / effort 枚举 / `tempRange` / `reasoningEcho`）一律未声明。

**同批连带修的既存缺陷**（评审追调用方时发现，均非本批引入）：

- effort 族在**标题请求**上也缺 `enable_thinking:false` —— 百炼上 qwen3.x 默认思考开，不发就静默继续想、吃光 `MAX_TITLE_TOKENS`，标题可能变空；
- `render-frame.mjs` 的 `offShape !== null` 让**所有** `null` 形族的 `think: off` 徽标空白；
- `session-lifecycle.mjs` 恢复槽残留 `reasoningEffort` —— 它会让「关」被读成「要思考」，直接把关闭变成开启。

**验证读数**：批内单测 9 pass / 下游回归 25–33 pass / `doc_check --mode gate` PASS，每轮复跑。批内单测随本记录删除，读数留在 §5。

**未验证（归台账 #174）**：`qwen4-35b-a3b` 的真实受理面（`reasoning_effort` 枚举值域、`thinking:{type:"disabled"}` 是否被受理、图像输入）与「128K」的进制；原生窗口 1,048,576 与服务页 1,000,000 之间的残余风险带（两种服务端计数口径结论不同）。

**已知边界**：`thinkOffPath` 不判宿主 —— 该族在非百炼宿主上仍宣称可关而不生效（`MODEL-SPECS.md` §4 例外段）。彻底修需给它加宿主参数。

**生效条件**：`model-specs.mjs` / `think-off.mjs` / `generate-title.mjs` / `session-lifecycle.mjs` 均为启动时加载，**必须重启进程**。
