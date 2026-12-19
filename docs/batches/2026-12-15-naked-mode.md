# 2026-12-15 · naked-mode
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户指令 2026-12-15：再增加一个 /naked 模式，不光提示词只有一句，连工具也只注入一个 bash，其他都不提供。。
> 台账 = #264「naked-mode」 · #265「清理 naked 档子代理判据辩护文」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口（用户裁定「别较劲了」∥「别重开了」——辩护文已删、临时行 #265 已废弃；#264 已核销为终态故 completed 留空，档按裁定重新冻结。）
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 088409464ad8d0a43ef4cc1da18ebc3e6689bcf1
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
**重开记录**：2026-12-15 · 原收口 2026-12-15 · 理由 = 用户裁定：裸奔档无子代理入口是既成事实，清掉上一轮为 `depth === 0` 写的成文论证（守卫注释三行 ∥ 需求 F13 末句），只留事实句。批档 §3 历史块不动。 · 操作者 = 主 agent

**收口续记（2026-12-15）**：用户裁定「裸奔档不会调用子 agent，连入口都没有，别较劲了」∥「别重开了」。据此删掉轮次 2 为 `depth === 0` 写的成文论证——守卫注释三行删除 ∥ 需求 F13 naked 末句改为事实句「无子代理入口」。代码判据零变化（`depth === 0` 保留）。重开与临时挂行（#265）按裁定作废，#265 已废弃。清理提交 `a62d7470` ∥ doc_check gate PASS。§3 的历史论证块保留不改——它是当轮的真实记录。

**补关记录**：2026-12-15 · 行集全归档（1 行）· §3/§4/§6 未补写 · 操作者 = 主 agent
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 目的与代价链

用户要第五工作模式 `/naked`（裸奔档）：提示词只留一句 ∥ **工具只注一个 `bash`** ∥ 其余全交模型自己。它比 #263 的躺平档更极端——躺平档仍保留全套工具，本档连工具面也收掉。

不做会怎样：想要「只给模型一个 shell、其余什么都不管」的用户没有档位可切，只能手改提示词或退到 `normal` 再手工约束。

为什么不选更便宜的做法：① 不做「配置键」而做档位——档位是既有值域机制，三端 UI ∥ 槽落盘 ∥ i18n 全部现成，加键还要新开通道；② 工具过滤不放各注册表而放**合成处**——`agent.tools` ∥ 家族段 ∥ `extraTools` 三面一网收尽，端侧自持清单同被闸住，端差不成为「多给一个工具」的口子。

## 机制设计

**值域三源同批加档**（parity 锁死）：核 `config-migrate.mjs`（权威）∥ browser 镜像 `thincoder-render-core/work-mode.mjs` ∥ 盒内壳 `core-run-util.mjs`（离线自足例外，#263 已登记「保副本 ≠ 免同步」）。

**装配链五闸**（`agent/setup.mjs`）：`naked` 常量 ∥ 三注入开关强制关 ∥ 依赖大纲不构建 ∥ **工具合成行按 `t.name === "bash"` 过滤**（depth-0）∥ 场景走 `naked`。场景表登记 `naked: ["persona-naked.md"]`（单槽，同 tangping 形）。

**三处下游同判**：`planning-step.mjs` 规划步不跑 ∥ `turn-loop.mjs` 被动未读包不注入 ∥ `dispatch-run.mjs` 改码软提示不出——三处判据与 tangping 同族。

**一处有意裁定**：`toolMode` 对 naked 取 `"normal"`（完整档工具描述）而非极简档——naked 只挂一件工具，该件工具的描述给全比给简更可操作；`expandToolDescription` 的极简支只为 tiny 的提示词预算而设，naked 不缺预算。

**CODE-TIER 判定**：`setup.mjs` 373 行（≤500 设计线，不拆）∥ `config.mjs` 446 ∥ `planning-step.mjs` 434 ∥ `turn-loop.mjs` 424——四档皆在线内，无不拆理由需记。

## 上抛项

无。用户两条裁定（加档 ∥ 各端 UI 都要有）全部落地，无待裁项。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/config-migrate.mjs | — |
| thincoder-core/config-defaults.mjs | — |
| thincoder-core/prompt-overlays.mjs | — |
| thincoder-core/prompts/persona-naked.md | — |
| thincoder-core/window-policy.mjs | — |
| thincoder-core/agent/setup.mjs | — |
| thincoder-core/agent/planning-step.mjs | — |
| thincoder-core/agent/turn-loop.mjs | — |
| thincoder-core/agent/dispatch-run.mjs | — |
| thincoder-render-core/work-mode.mjs | — |
| thincoder-cli/src/tui/cmd-config.mjs | — |
| thincoder-cli/src/tui/cmd-eng.mjs | — |
| thincoder-cli/src/tui/slash-commands.mjs | — |
| thincoder-server/deploy/sandbox/member-shell/core-run-util.mjs | — |
| thincoder-server/public/views-me-chat-composer.mjs | — |
| thincoder-server/public/i18n-en-core.mjs | — |
| thincoder-server/public/i18n-zh-core.mjs | — |
| thincoder-vscode/webview/settings-agent.js | — |
| thincoder-vscode/webview/index.html | — |
| thincoder-vscode/locales/en.json | — |
| thincoder-vscode/locales/zh.json | — |
| thincoder-desktop/renderer/views/settings-agent.mjs | — |
| thincoder-desktop/renderer/i18n-composer.mjs | — |
| thincoder-desktop/renderer/i18n-settings.mjs | — |
| thincoder-desktop/renderer/i18n-views.mjs | — |
| test/integration/work-mode-parity.test.mjs | — |
| test/integration/acp-work-mode.test.mjs | — |
| test/integration/vsc-work-mode.test.mjs | — |
| test/integration/server-work-mode.test.mjs | — |
| test/integration/context-window-derivation.test.mjs | — |
| thincoder-server/test/work-mode.test.mjs | — |
| thincoder-desktop/test/work-mode-renderer.test.mjs | — |
| thincoder-vscode/test/2026-11-13-vsc-work-mode.test.mjs | — |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（主 agent）

### 轮次 1（主 agent 代记）· 面 = 本批 17 档改动 · 台账 #264

| # | 档 | 严重度 | 发现 | 处置 |
|---|---|---|---|---|
| 1 | config-defaults.mjs | 🔴 | `mode:` 行注值域句漏 `naked`，同档 `contextCaps` 注已写五键——同档两行自相矛盾 | Fixed：值域句补 `naked`（称谓面句，设计 CONFIG §5.4 明列） |
| 2 | desktop views/settings-agent.mjs | 🟡 | `modeOptions` 上方注释写「固定四档」而 `WORK_MODES.map` 实渲染五档 | Fixed：改为「值域 = 单源 `WORK_MODES`，加档自动入表」——不写死档数，下次加档不再漂 |
| 3 | vsc settings-panel-write.mjs | 🟡 | 拒绝文案硬编码 `{ tiny, normal, engineering }`，而同函数下一行按 `WORK_MODES` 现算——同一机制两种写法 | Fixed：文案改 `WORK_MODES.join(" / ")` 现算（既有债，但它正是本批要求写径的报错出口） |
| 4 | setup.mjs | 🟡 | 工具合成表达式逐字抄两遍（只差过滤谓词），改来源时静默漏改另一支 | Fixed：合成一次 `allTools`，单点喂 `sortToolsByName` |
| 5 | setup.mjs | 🔵 | naked 工具闸带 `depth === 0`，子代理仍拿全套工具，但该例外未成文 | Fixed：按「显式裁定」处置——需求 F13 naked 分句补 depth 边界（主会话裸奔、派单照旧，与 tangping 同族），代码不改 |
| 6 | slash-commands.mjs | 🔵 | `/naked` 两行带多余前导空格 | Fixed：对齐；**连带**同表 `/tangping` 两行（#263 遗留同款）一并去空格 |

**评审的形态判定**（原文）：「实现侧 `setup.mjs` 的 `naked` 五闸 ∥ 四端入口 ∥ 需求 F13/F14 的 naked 分句均已核到原文，未发现『要 A 给 B』的形态缺口。」

VERDICT: pass

计数：🔴1（修）∥ 🟡3（修）∥ 🔵2（修）——六条全处置，无遗留、无「留作下批」项。

**处置后定向验证**：lint 4 档 Syntax OK ∥ parity fail 0 ∥ 桌面 renderer fail 0 ∥ VSC 53/53。

### 轮次 1（主 agent）

### 响应轮 · 六条处置 + `depth === 0` 一判据的核死（主 agent）

评审轮次 1（advisor #5）核验：六条全 **Fixed** ∥ 新增一条 🔵（unverified）——「工具闸 `naked && depth === 0` 未排 consult，评审未沿 spawn 链核死」。本侧把它核死了，结论是**该支不可达**，三处原文：

- `setup.mjs` `prepareRun`：过滤只产出局部量 `allTools` ∥ `tools`，`agent.tools` **从不回写**；
- `run-start.mjs` `beginRun`：取回 `{ maxTurns, threshold, toolSchemas, toolByName, systemPrompt }` 即返回——无回写面；
- `agent-tools/consult.mjs` `runConsultChild`：子代理工具 = `excludeSubagentTools(deriveReadonlyTools(agent.tools ?? [], …))` —— 读的是**父会话未过滤**的清单。

⇒ 若派生可达，会诊席确会拿到整套只读面（评审的机制陈述成立）。但 `consult_start` ∥ `subagent` ∥ `advisor` ∥ `escalate` **全是工具**，裸奔档只留 `bash` ⇒ 模型无从派生子代理，`depth > 0` 一支在本档内不可达。

**处置 = 不改判据、写成文**：去掉 `depth === 0` 在本档内零行为差异，却会在「派生可达」那日把 consult 子代理剥成只剩 `bash`（废掉会诊）。守卫注释补上不可达性与留判据的理由 ∥ 需求 F13 naked 分句改为「派单/会诊/advisor 工具同被本闸剔除，故裸奔会话里不产生子代理——`depth === 0` 是派单族的保护面，不是开口」。

**响应轮验证**：lint Syntax OK ∥ parity 4/4 fail 0 ∥ doc_check gate PASS。

VERDICT: pass

## §4 用户批准（主 agent）

- **用户裁定 ①（2026-12-15）**：「再增加一个/naked模式，不光提示词只有一句，连工具也只注入一个 bash，其他都不提供。」
- **用户裁定 ②（承 #263）**：值域不得各端硬编码，一律 import 单源（本批据此把 naked 同批加进核 ∥ 镜像 ∥ 盒内壳三源，并由 parity 锁住）。
- **用户裁定 ③**：各端配置界面都要有该档（CLI `/config` ∥ VSC 面板 ∥ 桌面设置页 ∥ server 网页斜径）。
- **用户当场纠正（判据）**：我曾以「browser 面不能 import 核」为由主张分层，用户驳回——「desktop 本来就 import 了！零依赖是指零外部依赖」。事实核对后确认：约束是零**裸包**，render-core 镜像即 browser 面到核值的既有通路（`queue.mjs` 先例）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

**核侧**：值域五档入三源（核 ∥ 镜像 ∥ 盒内壳）∥ `DEFAULTS.agent.contextCaps` 加 `naked: 1024`（缺档即 NaN——该表头注自己写着这条陷阱）∥ `setup.mjs` 五闸（naked 常量 ∥ 三开关强制关 ∥ 大纲不构 ∥ 工具面按 `bash` 过滤 ∥ 场景分叉）∥ `prompt-overlays.mjs` 登记 `naked: ["persona-naked.md"]` + 新建单句人格件 ∥ `planning-step` ∥ `turn-loop` ∥ `dispatch-run` 三处下游同判。

**三端 UI**：CLI `/naked` 命令（`cmd-eng.mjs` toggle 形 + `slash-commands.mjs` 登记与映射 + 切档提示行）∥ CLI `/config` 四处（caps 显示行 ∥ view 行 ∥ mode picker ∥ caps picker）∥ VSC（`settings-agent.js` caps 控件 + 采集 + `EDIT_FIELDS` 三处 ∥ `index.html` 静态 option）∥ 桌面（`NAMED_FIELDS` 第 32 键 + 四处计数 31→32）∥ server 网页（斜径表 `/naked` 行）。

**i18n 八处**：`toolbar.modeNaked`（桌面双语 ∥ server 双语 ∥ VSC 双语）∥ `settings.agent.modeNaked`（桌面 ∥ VSC 双语）∥ `settings.agent.contextCaps.naked`（桌面双语）∥ `settings.contextCaps.naked`（VSC 双语 + 缺省值句补 naked 1024）∥ `slash.desc.naked`（server 双语）。

**测试**：parity 两断言改锁五档（tangping ∥ naked 双在场 ∥ 盒内壳含第四与第五档）∥ 六份测试档的四档断言改五档（acp ∥ vsc ∥ server ×2 ∥ context-window-derivation ∥ desktop renderer 含 i18n 键集）。

**权威档同轮**：需求 CONFIG F13 ∥ F14 ∥ §6 四句 ∥ 验收句 ∥ 设计 CONFIG §5.4 值域句 ∥ 称谓面句 ∥ §5.6 五键句 ∥ CONTEXT-COMPACTION §2.1 五键句 ∥ CLI FEATURES Agent 命令行。注释面同轮：`config-defaults` 五键句 ∥ `window-policy` 头注 ∥ `settings-agent`（桌面 ∥ VSC）三处「四键」。

## 过程账（如实）

1. **工具过滤的端侧口子已堵**：过滤点取在 `setup.mjs` 合成处而非各注册表——端侧自持清单（VSC ∥ 桌面）同被闸住。
2. **计数卫生当场跟手**：加了一枚具名控件 ⇒ `settings-agent.mjs` 四处「三十一键」同轮改三十二；`edit` 两次因行首空格差异未命中，改用不含行首的子串锚重发成功。
3. **既有红点不越界**：桌面 `work-mode-renderer` 包内套件曾报一条「播种 agent.mode 期望 tiny 实得 normal」的红——`git stash` 到干净树同红坐实为既有债（期望值与 `SESSION.md` §6 相反），本批不修。

## §6 验证与收口（父代理）

## 验证读数（2026-12-15）

- **parity 锁**：`test/integration/work-mode-parity.test.mjs` 4/4（镜像 = 核逐字 ∥ tangping ∥ naked 双在场 ∥ 六处消费方 import 镜像 + 反向锁 ∥ 盒内壳含第五档）。
- **三端值域**：VSC 包内 53/53 ∥ 桌面 renderer 5/5（带 `rc-resolve` 钩子）∥ server 包内 21/21。
- **仓根集成**：`vsc-work-mode` ∥ `server-work-mode` ∥ `context-window-derivation` ∥ parity 合跑 11/11 ∥ `acp-work-mode` 4/4（五档全扫）。
- **lint**：16 份改动源码档 `node --check` 全过。
- **doc_check gate**：待收口时跑。
- **未跑**：仓根全量集成（改动面窄，消费链已定向覆盖）∥ 三端真机 UI 实开走查（静态走读 + 词键同构对位）∥ 真实模型回合（`prompt-behavior-eval` 消耗模型预算，未授权）。

## 判据复核

值域加档的**唯一硬风险**是 caps 表缺键 ⇒ `undefined × 1024` = NaN（`config-defaults` 头注自己标了这条陷阱）——本批同批加 `naked: 1024`，`context-window-derivation` 的装载期断言（`resolveContextCaps` 按 WORK_MODES 补齐缺档）实跑通过，坐实五键无 NaN。工具过滤的**唯一硬风险**是端侧漏闸——过滤取在合成处（三面一网收尽），已核 `setup.mjs` L235-241 的 naked 支形态。
