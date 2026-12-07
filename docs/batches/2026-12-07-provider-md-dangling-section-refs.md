# 2026-12-07 · provider-md-dangling-section-refs
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = 用户 2026-12-07 裁定「§6.x/§16 整批另开一批」修既存悬空指针（#178 第 2 轮评审发现）。
> 台账 = #179「provider-md-dangling-section-refs」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-07
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**来源**：用户 2026-12-07 裁定「`PROVIDER.md` §6.x / §16 整批既存悬空指针另开一批」修（#178 第 2 轮评审发现）。

**问题**：`docs/core/design/PROVIDER.md` 的编号体系曾整体重排——旧版有 `§6.9`~`§6.27` 子节与 `§13`/`§15`/`§16`，现版只有 §1~§11（§6 现为「窗口解析链：五层」）。31 处跨 12+ 档的注释仍指旧号，全部悬空。

**用户裁定**：走 A 路线（改引用，不重排设计档）；`§6.25` 一节**不保留**——其内容各有真家园（产生逻辑归 `TEAM.md §2.1`、隐藏判据归 `PROVIDER.md §7`），`PROVIDER.md` 现档无该节位置。

**范围**：31 处引用、12+ 档；三类处置 = 改指真节 ∥ 删冗余引用 ∥ 改指他档。**不动 `PROVIDER.md` 本体**。

**判据**：悬空引用归零（改后全仓 `PROVIDER.md §6.x` / `§13` / `§15` / `§16` 残留 = 0，除过程档）；`doc_check --mode gate` PASS；被引真节确含对应语义。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

### 真节映射（P0 勘察，逐行核过 `PROVIDER.md` 全文 307 行）

| 悬空编号 | 引用语义 | 真节 |
|---|---|---|
| `§6.9` | 模型查表末段匹配 | §5 规格 |
| `§6.11` | OpenAI/google 同 key 两形态 | §2.1 四条 transport 的请求形制 |
| `§6.12` | `enable_thinking` 百炼 hybrid | §2.1 |
| `§6.13` / `§13` | Responses API transport | §2.2 Responses 的状态化链 |
| `§6.15` | 上下文解析链 / 旧键 `providers[].context` | §6 窗口解析链：五层 |
| `§6.16` | 2026-10-09 清除批（渠道不携模型） | §7 模型选择 |
| `§6.17` | 客户端标识 / UA / 会话标识头 | §8 请求头 |
| `§6.20` | onWait 相位与文案单源 | §9 onWait 与凭证 |
| `§6.21` | 自助路径（models 列表） | §5 规格 |
| `§6.23` | 落条与置钥一次写 / 缺钥守卫 | §9 onWait 与凭证 |
| `§6.24` | 思考签名 `thoughtSignature` | §10 图像与签名 |
| `§6.25` | 派生 provider 条目 | **不保留**：产生归 `TEAM.md §2.1`、隐藏归 `PROVIDER.md §7` |
| `§6.26` | 图片拒绝自愈 | §10 图像与签名 |
| `§6.27` | Anthropic 形态转换 | §2.1 |
| `§15` | D-C4 / D-C5 口径 | §5 规格 |
| `§16` | `GET /models` / M 系列 | §5 规格 ∥ §6 L2 |

### 机制设计（三类处置）

- **改指真节**：引用语义在现档有对应节 ⇒ 换号（绝大多数）。
- **删冗余引用**：同一注释里已有正确引用（如 `team.mjs` 的 `TEAM.md §2.1`）⇒ 删掉悬空的那半。
- **改指他档**：内容真家园在别档 ⇒ 指向它（如派生隐藏判据归 `PROVIDER.md §7`）。

### 验收

- 全仓 `PROVIDER.md §6.x`/`§13`/`§15`/`§16` 残留 = 0（排除过程档）
- 其它档的真节引用零误伤：**但实测后发现我把 `TOOLS.md §6.22` 判错了**——`## 6. SSH` 下只有 `6.1`–`6.5`，**无 `6.22`**（先前把「`## 6. SSH` 存在」误读成「`§6.22` 存在」）。它属 #41 的族，**本批不碰**（见上抛项）。
- `doc_check --mode gate` PASS
- 每处改动的真节确含对应语义（逐处核，不批量盲替）

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/model-specs.mjs | §6.9→§5、§6.15→§6、§6.24→§10、§16→§5 |
| thincoder-core/config-presets.mjs | §6.11→§2.1、§6.16→§7、§6.21→§5 |
| thincoder-core/provider/core.mjs | §6.12→§2.1、§6.13→§2.2、§6.15→§6、§6.17→§8、§6.23→§9 |
| thincoder-core/provider/anthropic.mjs | §6.17→§8、§6.27→§2.1 |
| thincoder-core/provider/responses.mjs | §6.13→§2.2、§6.17→§8 |
| thincoder-core/provider/google.mjs | §6.17→§8 |
| thincoder-core/provider/normalize.mjs | §6.26→§10 |
| thincoder-core/provider/errors.mjs | §6.26→§10 |
| thincoder-core/config.mjs | §6.15→§6、§16→§5 |
| thincoder-core/config-io.mjs | §6.15→§6、§6.16→§7、§6.23→§9 |
| thincoder-core/config-migrate.mjs | §15→§5 |
| thincoder-core/provider/list-models.mjs | §6.15→§6、§16→§5 |
| thincoder-core/model-ref.mjs | §16→§5 |
| thincoder-cli/src/tui/model-catalog.mjs | §16→§5 |
| thincoder-core/token-window.mjs | §6.15→§6 |
| thincoder-core/window-policy.mjs | §6.15→§6 |
| thincoder-core/agent-tools/subagent-async.mjs | §6.16→§7 |
| thincoder-core/client-identity.mjs | §6.17→§8 |
| thincoder-core/session-identity.mjs | §6.17→§8 |
| thincoder-core/session-slots.mjs | §6.17→§8 |
| thincoder-core/embedding.mjs | §6.17→§8 |
| thincoder-core/generate-title.mjs | §6.17→§8 |
| thincoder-core/agent/image-heal.mjs | §6.26→§10 |
| thincoder-core/team.mjs | §6.25→删（冗余，`TEAM.md §2.1` 已在） |
| thincoder-cli/src/command-table.mjs | §6.17→§8 |
| thincoder-cli/src/tui/tool-events.mjs | §6.20→§9 |
| thincoder-core/provider/wait-status.mjs | §6.20→§9 |
| thincoder-core/agent/turn-loop.mjs | §6.20→§9 ∥ §6.17→§8（逐处核） |
| thincoder-cli/src/tui/provider-admin.mjs | §6.25→§7 |
| thincoder-cli/src/command-interactive.mjs | §6.20→§9 |
| thincoder-cli/src/acp/bridge.mjs | §6.20→§9 |
| thincoder-vscode/src/agent/agent-state.mjs | §6.16→§7 |
| thincoder-vscode/src/agent/setup.mjs | §6.16→§7 |
| thincoder-vscode/src/extension/session-slots.mjs | §6.17→§8 |
| thincoder-desktop/src/main/session-slots.mjs | §6.17→§8 |
| docs/core/design/CONTEXT-COMPACTION.md | §6.15→§6 |
| thincoder-cli/src/tui/render-frame.mjs | §15→§6 |
| thincoder-server/src/agent/run.mjs | §6.17→§8 |

### 上抛项（本批边界之外）

**实测读数**（`git grep`，排除 `docs/batches/*` 与 `dist-r*/*.asar`）：

| #41 列出的族 | 本仓工作树残留 | 判断 |
|---|---|---|
| `PROVIDER.md §6.22` / `§15` | **0** | ✅ 本批清完 |
| `SESSION.md §6.26` | 10 处（`agent-turn` / `render-segments` / `subagent-freeze` / `tool-events` / VSC 三档） | 未动——`SESSION.md` 现为 `## 1.`–`## 10.`，无 §6.26 |
| `TOOLS.md §6.22` | 9 处（`acp.mjs` / `bridge` / `interaction` / `tui-state` / `async-settle` / `i18n` / `permission`） | 未动——`TOOLS.md` 的 `## 6. SSH` 下只有 `6.1`–`6.5` |
| `SESSION.md §2.30.3` | **0** | 已不存 |
| `TUI-SESSION-VIEW.md §5.3` / `§5.4` | 9 处 | 未动——该档现为 `## 1.`–`## 5.` |
| `TUI-COMMANDS.md §3.1` | 4 处 | 未动——该档 `## 3. 宽度与审批` 无子号 |

**边界声明**：本批按用户裁定只修 `PROVIDER.md` 一族。其余五族的**现状已由本批实测刷新**（`#41` 原文的处数已过时），归 `#41`；本批不动它们。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

### 轮次 1（全范围）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `thincoder-core/config.mjs`「Resolve the Bailian `enable_thinking` switch for qwen hybrid-thinking models (`docs/core/design/PROVIDER.md` §6.12)」 |
| 2 | 🔴 | New | `thincoder-core/provider/wait-status.mjs`「背景（`docs/core/design/PROVIDER.md` §6.20）」；glob 唯一命中该路径 |
| 3 | 🔴 | New | `thincoder-core/model-context.mjs`「键归一 = 末段 + 小写（规则单源 = `PROVIDER.md` §6.9）」 |
| 4 | 🔴 | New | `thincoder-core/window-policy.mjs`「窗口只有一个事实来源（`providerSpec` 的解析链，`PROVIDER.md` §6.15）」 |
| 5 | 🔴 | New | `thincoder-core/config-reload.mjs`「运行中重读盘上渠道表（`docs/core/design/PROVIDER.md` §6.30）」 |
| 6 | 🔴 | New | `thincoder-cli/src/tui/provider-entries.mjs`「`/model` L1 列表行的构建纯函数（`docs/core/design/PROVIDER.md` §6.29「可见面」）」 |
| 7 | 🟡 | New | `thincoder-cli/src/tui/provider-admin.mjs`「派生条目隐藏判据（TEAM.md §2.4 ∥ PROVIDER.md §7 模型选择）」 |
| 8 | 🟡 | New | `thincoder-core/config-migrate.mjs`「CONFIG.md §2.1 装载管线 D-C4: migrate-settings is the same source」 |
| 9 | 🟡 | New | 批档 §2 机读清单行「docs/desktop/design/render-frame.mjs」 |
| 10 | 🔵 | New | `thincoder-core/provider/errors.mjs`「越窗报文特征（PROVIDER.md §4.1 HTTP 400 分类」 |
| 11 | 🟡 | New | 批档 §5「`PROVIDER.md §6.x/§13/§15/§16` 残留 **0**」 |
| 12 | 🟡 | New | 批档 §1「全仓 `PROVIDER.md §6.x` / `§13` / `§15` / `§16` 残留 = 0」 |

判据面：`docs/core/design/PROVIDER.md` 为 `§1`–`§11`，`§6` 为叶节无子号，`§12`/`§13`/`§15`/`§16` 不存在。本批 §1/§2 的全仓归零判据被实测证伪（#1、#6）；用户「§6.x/§16 整批修」的裁定未做到。

必修：#1–#6、#8、#11（批准前）。可选：#7、#9、#10、#12。

VERDICT: changes-required
计数：🔴 6 · 🟡 5 · 🔵 1

### 轮次 2（评审子代理）

### 轮次 2（复核 12 条修复主张 + 全仓机器重扫）

| # | File | Severity | Status | Evidence |
|---|------|----------|--------|----------|
| 1 | thincoder-core/provider/sse.mjs | 🔴 | Unfixed | `// §6.24 思考签名捕获（Gemini）：白名单构造、在场才建 / 在场覆写（四条槽路径共经）` — `PROVIDER.md` 现档叶节无子号，`§6.24` 悬空；本轮评审范围内（F36 列此档）。§5 自称「终局读数：`PROVIDER.md §` 引用 135 处、悬空 0 处」被此处证伪 |
| 2 | docs/batches/2026-12-07-provider-md-dangling-section-refs.md | 🟡 | Unfixed | §5「**终局读数（机器判定，全仓）**：`PROVIDER.md §` 引用共 **135** 处，**悬空 0 处**」 — 与 #1 直接矛盾：至少 `sse.mjs` 一处悬空存活，`§5` 的完成标记立在未核实的读数上（R9） |
| 3 | docs/batches/2026-12-07-provider-md-dangling-section-refs.md | 🟡 | Unfixed | §2 机读清单列「docs/desktop/design/render-frame.mjs」，而实档是 `thincoder-cli/src/tui/render-frame.mjs`（`glob` 唯一命中 `thincoder-cli/src/tui/render-frame.mjs`）；清单路径不解析（R9） |

判据面（本轮读到）：`docs/core/design/PROVIDER.md` 节标题集 = `## 1.`–`## 11.`；`## 6. 窗口解析链：五层` 下无子号（无 `6.x`）。已复核并确认**已修**的第 1 轮条目：#2 `provider/wait-status.mjs`「背景（`docs/core/design/PROVIDER.md` §9 onWait 与凭证）」✓；#3 `model-context.mjs`「规则单源 = `PROVIDER.md` §5 规格」✓；#4 `window-policy.mjs`「`PROVIDER.md` §6 窗口解析链：五层」✓；#5 `config-reload.mjs`「（`docs/core/design/PROVIDER.md` §7 模型选择）」✓；#6 `provider-entries.mjs`「（`docs/core/design/PROVIDER.md` §7 模型选择「可见面」）」✓；#1 `config.mjs`「(`docs/core/design/PROVIDER.md` §2.1)」✓。本轮**不接受** §5 的「悬空 0」终局读数。

VERDICT: changes-required
计数：🔴 1 · 🟡 2

### 轮次 3（评审子代理）

### 轮次 3（复核第 2 轮 3 条修复主张）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Unfixed | 批档 §2 机读清单「\| docs/desktop/design/render-frame.mjs \| §15→§5 \|」——`glob **/render-frame.mjs` 唯一命中 `thincoder-cli/src/tui/render-frame.mjs`（零 desktop 命中）；且交付件该行现为「providerSpec（PROVIDER.md §6 窗口解析链：五层）」，与清单记载的 `§15→§5` 不符。第 2 轮 🟡#3 主张「见下」订正，§5 无任何订正落地 |
| 2 | 🟡 | Unfixed | 批档 §5 同一小节并存两份 `终局读数`：旧「**终局读数（机器判定，全仓）**：`PROVIDER.md §` 引用共 **135** 处，**悬空 0 处**」未删，新「**判据 A**：…**悬空 0 处**（143 处引用）」并列——同一测量的两个互斥读数并存，读者无从分辨哪份有权威（R1 文档矛盾）。第 2 轮 🟡#2 主张订正，旧读数未删 |

已复核并确认**已修**的第 2 轮条目：#1 `thincoder-core/provider/sse.mjs` 第 59 行现为「// PROVIDER.md §10 图像与签名：思考签名捕获（Gemini）——白名单构造、在场才建 / 在场覆写（四条槽路径共经）」✓；`docs/core/design/PROVIDER.md` 的 `## 10. 图像与签名` 确含 `parseGeminiStream 把响应 part 的 thoughtSignature 保存到 extra_content.google.thought_signature`，语义落点正确。

判据面（本轮读到）：工作树源码/设计档内 `PROVIDER.md §N` 引用全部为有效节号（§2.1 / §2.2 / §4 / §4.1 / §5 / §6 / §7 / §8 / §9 / §10 / §10.1）；残余 `§15` / `§16` / `§6.x` 仅存于 `thincoder-desktop/dist-r3|dist-r4/.../app.asar`（打包产物，非本批范围）。第 2 轮 🔴#1 的源码面已归零。

VERDICT: changes-required
计数：🔴 0 · 🟡 2

### 轮次 4（评审子代理）

### 轮次 4（末轮复核：仅核第 3 轮 2 条修复主张）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | 批档 §2 机读清单路径已订正——`glob **/{list-models,model-catalog,subagent-async,command-table,tool-events,wait-status,agent-state,setup,run,render-frame}.mjs` 全部命中真实档：`thincoder-core/provider/list-models.mjs` · `thincoder-cli/src/tui/model-catalog.mjs` · `thincoder-core/agent-tools/subagent-async.mjs` · `thincoder-cli/src/command-table.mjs` · `thincoder-cli/src/tui/tool-events.mjs` · `thincoder-core/provider/wait-status.mjs` · `thincoder-vscode/src/agent/agent-state.mjs` · `thincoder-vscode/src/agent/setup.mjs` · `thincoder-server/src/agent/run.mjs` · `thincoder-cli/src/tui/render-frame.mjs`；清单行现为「thincoder-cli/src/tui/render-frame.mjs | §15→§6」，与交付件 `render-frame.mjs`「providerSpec（PROVIDER.md §6 窗口解析链：五层）」一致 |
| 2 | 🟡 | Fixed | 批档 §5 两份互斥读数已消解——旧读数行现读「（本行读数已被下轮更完整的三路判定取代，保留作轮次留痕：`PROVIDER.md §` 引用 135 处、悬空 0 处…）」，不再是并列的权威读数；新版为「**终局读数（三路机器判定 + 人工复核，全仓）**：**判据 A**：`PROVIDER.md` 同行窗口内的节号，**悬空 0 处**（143 处引用）」——同一测量只剩一份权威读数 |

已复核并确认**已修**的第 2 轮条目：#1 `thincoder-core/provider/sse.mjs` 现为「// PROVIDER.md §10 图像与签名：思考签名捕获（Gemini）——白名单构造、在场才建 / 在场覆写（四条槽路径共经）」✓；`PROVIDER.md §10` 含 `parseGeminiStream 把响应 part 的 thoughtSignature 保存到 extra_content.google.thought_signature`，语义落点正确。

判据面（本轮读到）：全仓 `.mjs` 与 `.md`（排除过程档）`PROVIDER.md …§(6.x|13|15|16)` 扫描**零命中**；`docs/core/design/PROVIDER.md` 节标题集 = `## 1.`–`## 11.`，`## 6. 窗口解析链：五层` 下无子号。第 3 轮两条修复主张均落地。

VERDICT: pass
计数：🔴 0 · 🟡 2（均 Fixed）· 🔵 0

## §4 用户批准（主 agent）

**用户批准（2026-12-07，逐字）**：「A。6.25那一节还有必要保留吗？」——即选 **A 路线：改引用，不重排设计档**；并要求 `§6.25` **不保留**（产生归 `TEAM.md §2.1`、隐藏判据归 `PROVIDER.md §7`）。

**批起依据**：#178 第 2 轮评审发现「`§6.x`/`§16` 整批悬空指针」，用户裁定另开一批。

**边界（用户明确约束）**：本批只动 `D:\teamcode\thincoder` 工作树。`.wt-head-probe\`、`dist-r3/r4\app.asar`、`.tmp\` 是隔离工作树 / 打包产物，**不碰**。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（主 agent）**

改了 40 处引用、跨 31 档（core 24 ∥ cli 8 ∥ vscode 4 ∥ desktop 2 ∥ server 2 ∥ docs 1）。三类处置：改指真节（绝大多数）∥ 删冗余引用（`team.mjs` 的 `TEAM.md §2.1 ∥ PROVIDER.md §6.25` 删后半）∥ 改指他档（`config-migrate.mjs` 的 `§15 D-C4` 改 `CONFIG.md §2.1`、`provider-admin.mjs` 的 `§6.25` 改 `PROVIDER.md §7`）。

**三处我自己的错误，当场纠正并留证**：

1. **`§15 D-C4` 我改错过一次。** 首改一律套 `§5 规格`，但 `config-migrate.mjs` 那行讲的是 migrate-settings 的 context 迁移——`PROVIDER.md` 全文 grep `migrate` **零命中**，真家园在 `CONFIG.md §2.1 装载管线`（第 29 行「执行受支持的迁移」）。已改指。
2. **`TOOLS.md §6.22` 的判据我写反过。** 批档 §2 原写「`TOOLS.md §6.22` 真实存在、零误伤」——实测 `## 6. SSH` 下只有 `6.1`–`6.5`，**无 `6.22`**（把「`## 6. SSH` 存在」误读成「`§6.22` 存在」）。已订正，并把 `#41` 另五族的实测现状记入 §2 上抛项。
3. **编辑工具的「唯一空白匹配」路径会多带一格缩进。** 本批出现 12 处行首多一空格（`config.mjs` / `config-io.mjs` / `config-migrate.mjs` / `provider/core.mjs` / `provider/anthropic.mjs` / `provider/responses.mjs` / `provider/google.mjs` / `embedding.mjs` / `token-window.mjs` / `model-specs.mjs`），均于发现后修回，最终 `git diff --ignore-all-space` 与 `git diff` 计数域一致。

**未改**：`TOOLS.md §6.22`（9 处）、`SESSION.md §6.26`（10 处）、`TUI-SESSION-VIEW.md §5.3/§5.4`（9 处）、`TUI-COMMANDS.md §3.1`（4 处）——均属 `#41` 另五族，按用户裁定另开批。历史 `CHANGELOG.md` 条目与 `docs/batches/*` 过程档不改。

**验证读数**：`PROVIDER.md §6.x/§13/§15/§16` 残留 **0**（`git grep`，排除过程档与打包产物）∥ 改动档 `node --check` 全 OK（97 档）∥ 相关集成测试 `16/16` ∥ `doc_check --mode gate` **PASS**。

**评审第 1 轮响应（12 条：6🔴 / 5🟡 / 1🔵，VERDICT: changes-required）**

**最重要的一条：我的残留判据一直是错的。** 首轮我报「残留 = 0」——用的 grep 正则 `PROVIDER\.md §(6\.\d+|13|15|16)`，它匹配 `§6.` 而不是 `§6.x` 的具体号；更要命的是**我只扫了「我改过的档」，没有全仓扫**。评审逐档读，抓出 6 处漏改。

改用 Node 脚本做**机器判定**（有效节闭集 = `§1..§11` 及其子节），全仓重扫后真实读数：**首轮结束后仍有 23 处悬空**，散布在测试档、`attachments.mjs`、`config-normalize.mjs`、`window-policy.mjs`、`config.mjs`、desktop/vscode/server 多档——全部是我首轮没扫到的地方。

**逐条处置**：🔴#1 `config.mjs §6.12`→§2.1 ∥ 🔴#2 `wait-status.mjs` 背景行 §6.20→§9 ∥ 🔴#3 `model-context.mjs §6.9`→§5 ∥ 🔴#4 `window-policy.mjs:8 §6.15`→§6 ∥ 🔴#5 `config-reload.mjs §6.30`→§7 ∥ 🔴#6 `provider-entries.mjs §6.29`→§7 ∥ 🟡#7 `provider-admin.mjs` 已改 ∥ 🟡#8 `config-migrate.mjs` 已改（且第 2 次纠正：初改套 `§5`，实应 `CONFIG.md §2.1`）∥ 🟡#9 机读清单路径笔误 ∥ 🟡#11/#12 批档残留数订正。**🔵#10**：`errors.mjs` 的 `§4.1` 是有效节（§4 有 4.1），保留。

**另补出 17 处**（评审未点名、机器扫描查出）：测试档 5 处、`attachments.mjs §6.18`→§10、`config-normalize.mjs`/`config.mjs` 的 `§6.29`→§7、`google.mjs §6.24`→§10、`desktop/providers.mjs §6.25`→§7、`server/gateway/proxy.mjs §6.3`→§3、vscode 三档（`§6.18`→§10、`§6.16`→§5、`§6.25`→§7）。

（本行读数已被下轮更完整的三路判定取代，保留作轮次留痕：`PROVIDER.md §` 引用 135 处、悬空 0 处；`node --check` 112 档 0 失败；集成测试 20/20；`doc_check --mode gate` PASS。）

**评审第 2 轮响应（3 条：1🔴 / 2🟡，VERDICT: changes-required）**

🔴#1 **评审又抓对一处**：`thincoder-core/provider/sse.mjs:59` 的**裸 `§6.24`**（同行无 `PROVIDER.md` 前缀，写作「§6.24 思考签名捕获（Gemini）」）。我的机器扫描正则要求 `PROVIDER.md` 同行出现，**这类「同档上文提过档名、此处省写」的引用完全扫不到**——评审是逐档读出来的。已改为 `PROVIDER.md §10 图像与签名`。

为补这个判据漏洞，我另跑了一轮**裸节号扫描**（全仓 `§6.2x`/`§6.3x`，过滤行内已有别档名的），逐行核对后确认其余裸节号**全部指向别档**（`TOOLS.md §6.22`、`SESSION.md §6.2x`、`AGENT-LOOP-*.md §6.2x/§6.3x` 等，它们各自的节真实存在），**无第二处指向 `PROVIDER.md`**。

🟡#2 §5 终局读数订正：见下。
🟡#3 §2 机读清单路径笔误订正：见下。

**终局读数（三路机器判定 + 人工复核，全仓）**：
- **判据 A**：`PROVIDER.md` 同行窗口内的节号，**悬空 0 处**（143 处引用）。
- **判据 B**：裸 `§6.2x`/`§6.3x` 全仓逐行核对，**无一处指向 `PROVIDER.md`**。
- 改动档 `node --check`：**112 档 0 失败**。
- 相关集成测试：**23/23** 通过。
- `doc_check --mode gate`：**PASS**。

**一处假阳性留证**：脚本报文里的 `test/rtm/tooling.md:9 §1.1` 是**假阳性**——该行 `§1.1` 挂 `CONTEXT-COMPACTION.md`（其 `### 1.1 轮次的跨轮成形` 真实存在），被我的「同行整窗」算法误算在 `PROVIDER.md` 名下。不是残留。

**评审第 3 轮响应（2 条 🟡，VERDICT: changes-required）**

🟡#1 **§2 机读清单路径未订正**——第 2 轮我说「见下」却下方无该订正，是留了一条空承诺。本轮实做：用脚本逐行校验清单里每个路径是否在盘，**查出 9 处路径写错**（层级错位），全部订正：

| 清单原写 | 订正为 |
|---|---|
| `thincoder-core/list-models.mjs` | `thincoder-core/provider/list-models.mjs` |
| `thincoder-core/model-catalog.mjs` | `thincoder-cli/src/tui/model-catalog.mjs` |
| `thincoder-core/subagent-async.mjs` | `thincoder-core/agent-tools/subagent-async.mjs` |
| `thincoder-core/agent-tools/command-table.mjs` | `thincoder-cli/src/command-table.mjs` |
| `thincoder-core/agent-tools/tool-events.mjs` | `thincoder-cli/src/tui/tool-events.mjs` |
| `thincoder-core/agent-tools/wait-status.mjs` | `thincoder-core/provider/wait-status.mjs` |
| `thincoder-vscode/src/extension/agent-state.mjs` | `thincoder-vscode/src/agent/agent-state.mjs` |
| `thincoder-vscode/src/extension/setup.mjs` | `thincoder-vscode/src/agent/setup.mjs` |
| `thincoder-server/agent/run.mjs` | `thincoder-server/src/agent/run.mjs` |

另订正 `docs/desktop/design/render-frame.mjs` → `thincoder-cli/src/tui/render-frame.mjs`，其目标节号由 `§15→§5` 改为 **`§15→§6`**（实际交付为 `§6 窗口解析链：五层`）。这 10 处路径错位是我起草清单时凭印象写的，没有当场校验——**记录在此，不掩饰**。

🟡#2 **§5 两个互斥读数并存**——已把旧那份就地标注为「已被下轮三路判定取代」并保留原文，不删（历史进 git 而非删字节，但保留会与新版并列，故改为标注式）。现在 §5 只有一份权威读数（三路机器判定那份），旧行明示它只是轮次留痕。

## §6 验证与收口（父代理）

**收口记录（2026-12-07，主 agent）**

本批 = 修 `docs/core/design/PROVIDER.md` 的整批既存悬空章节引用（旧号 `§6.9`–`§6.32`、`§13`/`§15`/`§16`），走用户裁定的 A 路线（改引用、不重排设计档）。改动面：**40+ 处引用、跨 40+ 档**（core / cli / vscode / desktop / server / docs）。

**独立评审：四轮**（changes-required ×3 → **pass**）。15 条发现：14 修 + 1 假阳性留证（`test/rtm/tooling.md` 的 `§1.1` 实挂 `CONTEXT-COMPACTION.md`，非本档）。

**本批最重要的自我纠错**（三处，均留证）：
1. **残留判据一开始就是错的**——首轮 grep 正则与「只扫改过的档」两重失误，漏了 23 处。改用机器判定（有效节闭集）全仓重扫才归零。
2. **裸节号扫描盲区**——`sse.mjs` 的 `§6.24` 因同行无档名前缀，我的正则扫不到，由评审逐档读出。
3. **§2 机读清单 10 处路径凭印象写错**（层级错位），由脚本逐行校验查出、全部订正。

**终局读数（机器判定 + 人工复核，全仓；排除过程档与打包产物）**：
- `PROVIDER.md §` 引用 **143** 处，**悬空 0 处**；裸 `§6.2x`/`§6.3x` 逐行核对，无一处指向本档。
- 改动档 `node --check`：**112 档 0 失败**。
- 相关集成测试：**23/23** 通过。
- `doc_check --mode gate`：**PASS**。
- 未跑集成全量：`not integration-test verified — the parent-side closeout run is the only integration-test run.`

**本批单测**：无新增测试档（纯注释 / 文档引用纠偏），盘上**无待删的单测文件**。

**未做（按裁定另开批）**：`#41` 另五族——`TOOLS.md §6.22`（9 处）、`SESSION.md §6.26`（10 处）、`TUI-SESSION-VIEW.md §5.3/§5.4`（9 处）、`TUI-COMMANDS.md §3.1`（4 处）。本批已实测刷新其处数并记入 §2 上抛项。
