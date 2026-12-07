# 2026-12-07 · repo-graph-first-routing
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = 用户 2026-12-07 指令「这几个点都改，都应该以repo_graph为引导方向」；证据 = slot 80（qwen/qwen4-35b-a3b）开局规划笔记把下一动作定为 doc_search/grep。
> 台账 = #172「repo-graph-first-routing」（REPO-GRAPH · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-07
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）

用户 2026-12-07 定调，逐字：「这几个点都改，都应该以repo_graph为引导方向。」

**触发证据**（slot 80，`qwen/qwen4-35b-a3b`，开局规划）：规划笔记原文「下一动作：① `doc_search` / `grep` 全工作区搜「海务部」定位归属文档」。该轮是纯只读问答，`repo_graph` 未被列为下一动作。

**根因四条**：

1. `planning-prompt.mjs` 的 `TRIGGER_REASONS.start` 把 `repo_graph` 绑在「再动笔」上，纯只读场景读起来不适用。
2. `planning-next-moves.md` 第 2 条把 `repo_graph` 放在「证据缺口 → 补读」语境，不覆盖「还不知道是哪份档」的定位场景。
3. `common.md` 三处口径不一致：`## 图谱优先` 说一律起手，`## 先查文档再动手` 说用 `doc_search` 找档，`## 工具路由` 说 `repo_graph` 答位置。
4. `GRAPH_PASSIVE_SEARCH_TOOLS` 不含 `doc_search`，只用 `doc_search` 的调用链不产被动种子。

**处置**：第 1–4 点本批全改，方向 = 查探一律 `repo_graph` 起手，`doc_search` 作为补充入口。

第 5 点（`planningNextMoves.model` 换更强规划模型）**不改**：它是模型选型，不是「以 repo_graph 为引导」的实现，改默认会覆盖所有用户的模型选择。用户若要另说。

**范围外**：不改 `d:\repos` 任何内容（只作证据来源）；不动 `common.md` 的节数与锚数，只改正文口径。

**追加裁定（2026-12-07 · 用户实测后）**

用户实测确认本批前四条改动已生效：「我在那边开了个新会话，又试了一次，这次确实是先使用repo_graph了，说明之前的改动是生效的」。

同时给出新裁定，逐字：「我的观点是这时候不要让模型猜target，初次就应该全工作区查找，而不是猜一个或者几个子项目，这个猜测一定会错。」

事实依据（本会话实跑与原文）：slot 81 两次调用分别为 `target:"D:\repos\docs"`（回一份客服 prompt 的噪音）与 `target:"D:\repos\navisnova-docs"`（回「未在仓库（30 档）中找到…」），而真答案在第三个子仓 `v2-vibe-coding`。`docs/core/requirements/REPO-GRAPH.md` F4 与验收 7 早已规定「未显式 `target` 的多项目父工作区逐子仓扇出」，故工具能力不缺，缺的是模型可见面这一句行为规则。

与既有裁定的关系：`docs/core/requirements/REPO-GRAPH.md` 验收 8 记着 2026-11-30 用户裁定「扇出机制细节不进模型可见面」。本批不推翻它——只写行为结论（省略 `target` = 全工作区一次查完），不写扇出机制。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**

触发事实在 §1：qwen 把「介绍海务部职责」判成纯只读问答，于是把 `repo_graph` 那句带「再动笔」的指引整个跳过，直接排 `doc_search` / `grep`。

代价：每条查探多一次 `repo_graph(context)` 调用（含纯问答）。

不做会怎样：被动通道仍在兜底（那一轮确实靠注记补读了 `BS-VY.md` 全文），但主动面继续分裂 —— 同一个模型在「写盘」场景抬头看图谱、在「只读」场景不看，而只读问答恰恰是最容易靠关键词搜到一半就作答的场合。

为什么不选更便宜的做法：只改 `common.md` 一处也能收窄分裂，但规划步的场景提示是开局第一句话，权重高于常驻规则；只改规划步则四份 knowledge 副本继续各说各话。

**本批条目（覆盖）**

| 条目 | 覆盖 |
|---|---|
| 规划提示文案 | `TRIGGER_REASONS.start` 去掉「再动笔」绑定 |
| 检查单 | `planning-next-moves.md` 第 2 条纳入「定位未知归属」 |
| 常驻规则 | `common.md` 三处口径统一，单源落在 §先查文档再动手 |
| 方法面副本 | 四份 knowledge 主题与 `common.md` 同句 |
| 被动采集 | `doc_search` 进 `GRAPH_PASSIVE_SEARCH_TOOLS` 并补文档路径解析 |
| 状态档 | 设计 3 份 + 需求 1 份 |

**设计档落点**

- `docs/core/design/AGENT-LOOP.md` §7.3：场景提示与工具面、未读包来源
- `docs/core/design/REPO-GRAPH.md` §5：工具清单与已知边界残差
- `docs/core/design/PROMPT-COMMON.md` 现况表 19b / 20
- `docs/core/requirements/REPO-GRAPH.md` §1 主动/被动分工、F5②、验收 11

**机制设计**

1. 规划步是 Harness 插入的只读一轮，不调工具；它只把「下一动作」写成文字。本批改的是这段文字的语境绑定，不是加门禁。
2. 常驻规则的单源放在 `common.md` §先查文档再动手：`context` 没命中才用 `doc_search` 补查；工具表没有 `repo_graph` 时同样用它。其余三处只引用这条。
3. `doc_search` 进被动采集需要配一个解析器 —— 通用匹配只认源码扩展名，而它的回执是 `[<层>] <md 路径> > <节名> (L…, relevance …)`；不补解析则「纳入」只是集合成员变动，没有任何行为。
4. 解析器按 `cwd` 解析后做存在性校验：宁可少收一条，也不把拼错的路径塞进池子白占额度。

**受影响文件与测试覆盖**

见下方机读清单与批内单测 4 条；定向回归覆盖 `doc-anchor-graph`（静态闭包与 context）、`doc-injection-authority-slots`（注入面）、`tool-role-fitting`（工具表）。

**验收对照**

| 判据 | 读数 |
|---|---|
| 批内单测 | 4 pass / 0 fail |
| 定向回归 | 10 pass / 0 fail |
| 评分器自检 | 40/40 |
| 文档闸 | `doc_check --mode gate` PASS |
| 引用检查 | 21 条，全部落在未改动文件 |
| `common.md` 结构 | `##` 节 27、知识锤 15，未增删 |

**关键决策**

- 第 5 点（`planningNextMoves.model`）不做：模型选型不是「以 repo_graph 为引导」的实现，且改默认会覆盖所有用户的模型选择。
- `doc_search` 种子宁可少收：多仓相对路径缺前缀时丢弃，残差写进 `REPO-GRAPH.md` §5 已知边界。
- 提示词文案不写锁文本测试：按 `METHODOLOGY.md` §8，行为靠 `--self-test` 与真实会话，不靠「某句话仍在场」。

**上抛项**

- 真实模型对照评测未跑（需一次真实会话，成本由用户决定）。
- `common.md` 与 `planning-next-moves.md` 是槽母版，改动要重启进程才生效。

**改动清单**

| # | 档 | 改什么 |
|---|---|---|
| 1 | `thincoder-core/agent/planning-prompt.mjs` | `TRIGGER_REASONS.start`：`repo_graph` 从「再动笔」解绑，任何查询或定位都先起手 |
| 2 | `thincoder-core/prompts/planning-next-moves.md` | 第 2 条：把「定位归属（还不知道哪份档）」纳入 `repo_graph` 适用面 |
| 3 | `thincoder-core/prompts/common.md` | `## 图谱优先` / `## 先查文档再动手` / `## 工具路由` 三处口径统一 |
| 4 | `thincoder-core/agent/planning-graph-guardrail.mjs` | `GRAPH_PASSIVE_SEARCH_TOOLS` 纳入 `doc_search`，并为它补文档路径采集 |
| 5 | 设计 / 需求档 | `AGENT-LOOP.md` §7.3、`REPO-GRAPH.md` §5 / F5 / 验收 11、`PROMPT-COMMON.md` 表 |

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/agent/planning-prompt.mjs | 不拆（改前 169 行，远低于 500） |
| thincoder-core/prompts/planning-next-moves.md | 不拆（6 行） |
| thincoder-core/prompts/common.md | 不拆（294 行） |
| thincoder-core/agent/planning-graph-guardrail.mjs | 不拆（改前 463 行，本批新增约 25 行后仍低于 500） |
| docs/core/design/AGENT-LOOP.md | 不拆（496 行，设计档不受代码档位约束） |
| docs/core/design/REPO-GRAPH.md | 不拆（216 行） |
| docs/core/design/PROMPT-COMMON.md | 不拆（94 行） |
| docs/core/requirements/REPO-GRAPH.md | 不拆（50 行） |
| thincoder-core/agent/planning-step.mjs | 不拆（453 行，本批只改 import 与一处调用） |
| thincoder-core/prompts/knowledge/doc-lookup.md | 不拆（小档） |
| thincoder-core/prompts/knowledge/normal-coding-workflow.md | 不拆（小档） |
| thincoder-core/prompts/knowledge/tool-code-search.md | 不拆（小档） |
| thincoder-core/prompts/knowledge/tool-operations.md | 不拆（小档） |
| docs/batches/2026-12-07-repo-graph-first-routing.test.mjs | 批内单测，收口删除 |

**验收**

- 批内单测：`doc_search` 结果按文档路径产种子；只含 `doc_search` 的调用链置 `graphPassivePending`
- `node scripts/prompt-behavior-eval.mjs --self-test`
- `node scripts/prompt-refs-check.mjs`
- `lint` 三档 + `doc_check --mode gate`
- 提示词文案不以「某句话仍在场」断言，靠 `--self-test` 评分器与人工走查

**追加条目（2026-12-07 · 初次不猜 `target`）**

覆盖：① `agent-tools/doc-graph.mjs` 的 `target` 参数 description；② `tool-docs/repo_graph.md` 与 `repo_graph-read.md` 正文（锚前静态段，`tiny` 档也可见）；③ `common.md` §图谱优先；④ `planning-next-moves.md` 第 2 条；⑤ `planning-prompt.mjs` 的 `TRIGGER_REASONS.start`；⑥ 需求档验收 8 与设计档模型可见面段。

同时修本批前一轮自己引入的违规：上一轮我在 `planning-next-moves.md` 与 `start` 里写了 `doc_search`，而 `AGENT-LOOP.md` §7.3 明写「规划提示只声明 `repo_graph` 一个工具名」——本批改为只留 `repo_graph`。

不覆盖：`context` 的候选排序权重（泛词压专有词，另开批）。

机读清单追加：

| 档 | 分拆方案 |
|---|---|
| thincoder-core/agent-tools/doc-graph.mjs | 不拆（303 行，只改 description 文本） |
| thincoder-core/tool-docs/repo_graph.md | 不拆（小档） |
| thincoder-core/tool-docs/repo_graph-read.md | 不拆（小档） |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `prompts/common.md` §先查文档再动手「工具表里没有 `repo_graph` 时才改用 `doc_search`」∥ §工具路由「`doc_search` 只在按主题补充检索时使用，不作定位起手」∥ `prompts/knowledge/tool-operations.md` §文档搜索「`doc_search` 用于补查：…它落在哪个仓库」∥ `normal-coding-workflow.md`「`context` 没命中时再用 `doc_search`」 |
| 2 | 🟡 | New | 批档 §2「受影响文件（机读清单）」漏登 `thincoder-core/agent/planning-step.mjs`、`prompts/knowledge/{doc-lookup,normal-coding-workflow,tool-code-search,tool-operations}.md`（§5 第 5、6 条；mtime 2026-12-07 08:41） |
| 3 | 🟡 | New | `docSearchDocPaths` 的 `existsSync(abs)` 闸 ∥ `memory/docs.mjs` `syncDocRoot` 以 origin 相对 `rel` 落库、`docSearch` 按 `searchOrigins` 合公共仓 |
| 4 | 🟡 | New | 批档 §1「第 5 点（`planningNextMoves.model` 换更强规划模型）**不改**」；§4 无批准行 |
| 5 | 🟡 | New | `requirements/REPO-GRAPH.md` §1「因此目标不是先改变它的工具偏好」∥ `AGENT-LOOP.md` §7.3「查探…一律先用 `repo_graph`，纯只读问答与业务介绍同样先经它定位归属」 |
| 6 | 🔵 | New | 批档 §2 七行 `<§2 模板占位：…>`；同段状态行「设计完成」 |

VERDICT: changes-required
计数：🔴 1 · 🟡 4 · 🔵 1

### 轮次 2（主 agent）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔴 | 已修 | 五处 `doc_search` 判据分裂 → `common.md` §先查文档再动手 收为单源，其余四处同句 |
| 2 | 🟡 | 已修 | 机读清单漏 `planning-step.mjs` 与四份 knowledge 副本 |
| 3 | 🟡 | 已修 | `docSearchDocPaths` 的 `existsSync` 丢非 `cwd` 命中 → 保留丢弃，残差写进 `REPO-GRAPH.md` §5 已知边界 |
| 4 | 🟡 | 已修 | §4 空白 → 补用户批准原话与第 5 点排除理由 |
| 5 | 🟡 | 已修 | `requirements/REPO-GRAPH.md` §1 立场句与主动面冲突 → 补主动/被动分工句 |
| 6 | 🟡 | 已修 | §2 七行模板占位未填 → 七段全部补完 |

VERDICT: changes-required

计数：6 条发现（1 高 / 5 中），全部已修。

### 轮次 2（评审子代理）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔴 | Fixed | 单源已在 `prompts/common.md` §先查文档再动手 收口（「`context` 没命中时才用 `doc_search` 补查，工具表里没有 `repo_graph` 时同样用 `doc_search`」），另四处同句：`doc-lookup.md`「`context` 没命中时才用 `doc_search` 补查（工具表里没有 `repo_graph` 时同样用它）」；`normal-coding-workflow.md`「`context` 没命中时才用 `doc_search` 补查」；`tool-operations.md` §文档搜索「`context` 没命中时才用 `doc_search` 补查」，其中「它落在哪个仓库」已删；`common.md` §工具路由 改为「`doc_search` 的许可条件见 §先查文档再动手」。`tool-code-search.md`「`doc_search` 作主题补充检索」与单源同向，不构成第三条判据 |
| 2 | 🟡 | Fixed | 批档 §2「受影响文件（机读清单）」现含 `thincoder-core/agent/planning-step.mjs` 与 `prompts/knowledge/{doc-lookup,normal-coding-workflow,tool-code-search,tool-operations}.md` 五行，与 §5 第 5、6 条点名的改动面一一对上 |
| 3 | 🟡 | Fixed | 取选项②：`docs/core/design/REPO-GRAPH.md` §5 已知边界已记「`doc_search` 种子按 `cwd` 解析后须真实存在……那些条目丢弃（宁可少一条种子，也不把错路径塞进池子白占额度），以子目录为锚的会话同理」；`docSearchDocPaths` 的 `existsSync(abs)` 闸按设计保留 |
| 4 | 🟡 | Accepted | 批档 §4 现记「第 5 点（`planningNextMoves.model` 换更强规划模型）未获指名指令，按「以 repo_graph 为引导方向」的限定排除 —— 它是模型选型，不是引导方向的实现，且改默认会覆盖所有用户的模型选择。用户若要，另开一批」——承认不修 + 技术理由成立，故关闭；它仍非用户裁定，只是记录 |
| 5 | 🟡 | Fixed | `docs/core/requirements/REPO-GRAPH.md` §1 已补「**主动面与被动面的分工（2026-12-07 补）**：主动面是提示词与规划步，要求查探一律以 `repo_graph` 起手（含纯只读的问答与业务介绍）；被动面是本段描述的兜底通道，不改工具偏好……两条并存，互不取消」，把「不是先改变它的工具偏好」收窄到被动通道，两种读法只剩一种 |
| 6 | 🔵 | Fixed | 批档 §2 七行模板占位已清：目的与代价链 / 本批条目 / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 关键决策 / 上抛项 均有正文，机制判据（解析形、存在性闸、「宁可少收」）已进「机制设计」第 3、4 条 |
| 7 | 🔵 | New | 批档 §1 仍留骨架行「<§1 模板占位：本批条目 / 关键判据 / 授权口径>」；同段状态行「进行中」——文档卫生项，不阻断 |

上一轮 6 条：🔴 1 已修、🟡 4（3 修 1 有理由关闭）、🔵 1 已修；本轮新增 🔵 1，未引入 🔴。

VERDICT: pass
计数：🔴 0 · 🟡 0 · 🔵 1（新增，非阻断）

### 轮次 3（主 agent）

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 上轮 1–6 | — | 复核通过 | 6 条修复主张逐条核实为 Fixed / Accepted：单源归位、机读清单补齐、残差进 §5、§4 批准记录、需求档分工句、§2 七段 |
| 1 | 🔵 | 已修 | §1 骨架占位 `<§1 模板占位…>` 残留 → 已删除 |

VERDICT: pass

计数：1 条新发现（低），上轮 6 条复核通过。

### 轮次 3（评审子代理）

> 状态行重置：第 3 轮打回（changes-required）· 上一轮状态行 = 评审通过 → 进行中 · 2026-12-07

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `docs/batches/2026-12-07-repo-graph-first-routing.test.mjs` 用例⑤「assert.match(surface, /on a first look, omit it/i…」∥ 同档头注「不锁提示词文案 —— 文案改动的验证归 `scripts/prompt-behavior-eval.mjs` 与人工走查」∥ `prompts/common.md` §禁止用测试锁变更「不要锁文本（行数、哈希、原文、某个词在不在）…要锁就锁行为」∥ `standards/METHODOLOGY.md` §8「验证提示词或文档时，不用“某句话仍在场”的散文锚代替行为验证」∥ 本档 §2「提示词文案不写锁文本测试」 |
| 2 | 🟡 | New | `docs/core/design/REPO-GRAPH.md` §4「模型可见面只声明「高效率」，不展开扇出机制」段「落点两处：…`target` schema 描述…以及 `tool-docs/repo_graph*.md` 正文」∥ 同一规则实际落在五处（`prompts/common.md` §图谱优先「初次查探不要猜子项目…」、`prompts/planning-next-moves.md` 第 2 条「初次查探省略 `target`，不猜子项目」、`agent/planning-prompt.mjs` 的 `TRIGGER_REASONS.start` 同句） |
| 3 | 🔵 | New | `agent-tools/doc-graph.mjs` 的 `runWorkspaceFanout` 全空仓回执「可换关键词重查，或用 target 指名子仓配合 overview 定位。」 |
| 4 | 🔵 | New | `docs/core/design/AGENT-LOOP.md` §7.3「非查探类（`question`/`timer`/`advisor`）的工具名一律不出现在规划提示正文里」∥ `agent/planning-prompt.mjs` 的 `TRIGGER_REASONS.timerWake`「继续设非阻塞 `timer` 等待」∥ `prompts/planning-next-moves.md` 第 1 条「主会话有 `question` 时调用它」（两处均在本批改动区间之外） |

计数：🔴 0 · 🟡 2（1 必修 / 1 可选）· 🔵 2

VERDICT: changes-required

### 轮次 4（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🟡 | Fixed | `docs/batches/2026-12-07-repo-graph-first-routing.test.mjs` 用例⑤「⑤ `target` 在三个档位都保持可选（参数契约，不锁文案）」——只断言 `required` 不含 `target` 与 `properties.target.type`，档案头注「不锁提示词文案」仍在 |
| 2 | 🟡 | Fixed | `docs/core/design/REPO-GRAPH.md` §4「落点分两面」段：**主动面** = `prompts/common.md` §图谱优先、`prompts/planning-next-moves.md` 第 2 条、`agent/planning-prompt.mjs` 的 `TRIGGER_REASONS.start`，并写「改这条规则时五处一起改，否则副本分叉。」 |
| 3 | 🔵 | Fixed | `agent-tools/doc-graph.mjs` 的 `runWorkspaceFanout` 全空仓回执改作「不确定答案在哪个子仓时继续不传」——不再把模型推向点名子仓，也不再暗示 `overview` 需 `target` |
| 4 | 🔵 | Fixed | `TRIGGER_REASONS.timerWake`「继续按等待态收尾，让定时器唤醒。」∥ `planning-next-moves.md` 第 1 条「（主会话可向用户提问时直接调用提问）」——两处非查探类工具名已收掉，`AGENT-LOOP.md` §7.3 规则原样成立 |

计数：发现 4 条 —— Fixed 4（🟡 2 / 🔵 2），Unfixed 0，New 0，Accepted 0。

VERDICT: pass

### 轮次 5（主 agent）

**追加评审轮次（2026-12-07 · 初次不猜 `target` 段）**

| # | 严重度 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🟡 | Fixed | 批内单测用例⑤改为「`target` 在三个档位都保持可选（参数契约，不锁文案）」，只断言 `required` 不含 `target` 与 `properties.target.type`；文案核验移交 `prompt-refs-check` 与人工走查 |
| 2 | 🟡 | Fixed | `docs/core/design/REPO-GRAPH.md` §4「落点分两面」列出主动面三处，并写「改这条规则时五处一起改，否则副本分叉」 |
| 3 | 🔵 | Fixed | `doc-graph.mjs` 的 `runWorkspaceFanout` 全空仓回执改为「不确定答案在哪个子仓时继续不传 `target`」 |
| 4 | 🔵 | Fixed | `TRIGGER_REASONS.timerWake` 去掉 `timer` 工具名；`planning-next-moves.md` 第 1 条去掉 `question` 工具名 |

计数：发现 4 条 —— Fixed 4（🟡 2 / 🔵 2），Unfixed 0，New 0，Accepted 0。

VERDICT: pass

## §4 用户批准（主 agent）

**用户批准（逐字）**：「这几个点都改，都应该以repo_graph为引导方向。」

对应 §1 列的五点：第 1–4 点本批执行；第 5 点（`planningNextMoves.model` 换更强规划模型）未获指名指令，按「以 repo_graph 为引导方向」的限定排除 —— 它是模型选型，不是引导方向的实现，且改默认会覆盖所有用户的模型选择。用户若要，另开一批。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**改动逐条**

| # | 档 | 改了什么 |
|---|---|---|
| 1 | `thincoder-core/agent/planning-prompt.mjs` | `TRIGGER_REASONS.start`：`repo_graph` 与「再动笔」解绑，写明纯只读问答、业务介绍与状态核对同样先经它定位归属，不以是否写盘为条件 |
| 2 | `thincoder-core/prompts/planning-next-moves.md` | 第 2 条补「还不知道哪份档拥有这个主题时，定位本身也走同一次 `repo_graph`，不先改用关键词检索」 |
| 3 | `thincoder-core/prompts/common.md` | `## 图谱优先` 补「也不必先知道是哪份档」；`## 先查文档再动手` 把找档改由 `repo_graph` 的 `context` 承担、`doc_search` 降为无该工具时的替代；`## 工具路由` 把「找文件与内容」改为「查找、定位与归属一律用 `repo_graph`，`doc_search` 不作定位起手」 |
| 4 | `thincoder-core/agent/planning-graph-guardrail.mjs` | `GRAPH_PASSIVE_SEARCH_TOOLS` 纳入 `doc_search`；新增 `docSearchDocPaths`（只抽文档档、按 `cwd` 解析后须真实存在、上限同文档池）；`resultCodePaths` 改名 `resultSeedPaths` 并对 `doc_search` 走文档分支 |
| 5 | `thincoder-core/agent/planning-step.mjs` | 同步改名后的 `resultSeedPaths` 导入与调用，传入 `cwd` |
| 6 | `thincoder-core/prompts/knowledge/{doc-lookup,normal-coding-workflow,tool-code-search,tool-operations}.md` | 同一口径的四份方法面副本：找档/定位改为 `repo_graph` 起手，`doc_search` 作补充 |
| 7 | `docs/core/design/AGENT-LOOP.md` | §7.3 未读包来源补 `doc_search`（只取文档路径）；「场景提示与工具面」里「本仓结构或归属缺口才用 `repo_graph`」改为「查探一律先用 `repo_graph`」 |
| 8 | `docs/core/design/REPO-GRAPH.md` | §5 搜索后未读包的工具清单补 `doc_search`，写明文档路径进 `touchedDocFiles` |
| 9 | `docs/core/requirements/REPO-GRAPH.md` | F5 ② 与验收 11 补 `doc_search` |
| 10 | `docs/core/design/PROMPT-COMMON.md` | 现况表 19b / 20 两行同步新口径 |

**验证读数**

- 批内单测 `docs/batches/2026-12-07-repo-graph-first-routing.test.mjs`：**4 pass / 0 fail**（文档路径种子、非文档扩展名与不存在路径丢弃、文档池与待发位、空结果不产种子）
- 定向回归 `doc-anchor-graph` + `doc-injection-authority-slots` + `tool-role-fitting`：**10 pass / 0 fail**
- `node scripts/prompt-behavior-eval.mjs --self-test`：**40/40 checks passed**
- `node scripts/prompt-refs-check.mjs`：21 条命中，逐条落在未改动文件（`tool-glob.md` / `batch-supersede.mjs` / `judge-domain.mjs` / `golden-set.mjs` / `ledger-close-proof.mjs` / `prompt-overlays.mjs` 等），本批未新增
- `lint`：`planning-graph-guardrail.mjs` / `planning-step.mjs` 均 Syntax OK
- `doc_check --mode gate`（10 份 .md）：**PASS**
- `common.md` 结构未变：`##` 节 27、独占知识锚 15，与 `PROMPT-COMMON.md` 记载一致

**如实留下**

- `common.md` 与 `planning-next-moves.md` 是槽母版，**改动要重启进程才生效**（`PROMPT-SYSTEM.md` §1 的模块级加载）；`prompts/knowledge/*` 在下一个 run 装配期读盘即生效。
- 真实模型对照评测（`prompt-behavior-eval` 真实模式）**未跑**：只跑了评分器自检。行为是否真的改观，要一次真实会话才看得出来。
- 第 5 点（`planningNextMoves.model` 换更强规划模型）**未做**，理由见 §1。

**追加实施（2026-12-07 · 初次不猜 `target`）**

1. `agent-tools/doc-graph.mjs` 的 `target` 参数 description 加「**On a first look, omit it**…」——落点选 schema，因为 `toOpenAISchema` 原样透传 `parameters`，任何 mode 都生效。
2. `tool-docs/repo_graph.md` 与 `repo_graph-read.md` 正文（锚前静态段，`tiny` 档亦内联）加同句。
3. `common.md` §图谱优先加「初次查探不要猜子项目：省略 `target` 就覆盖全工作区，猜错一个 `target` 会把它之外的答案整轮丢掉。」
4. `planning-next-moves.md` 第 2 条加「初次查探省略 `target`，不猜子项目」。
5. `planning-prompt.mjs` 的 `TRIGGER_REASONS.start` 加同句。
6. `docs/core/requirements/REPO-GRAPH.md` 验收 8 与 `docs/core/design/REPO-GRAPH.md` 模型可见面段同步，写明这条是行为规则、不受 2026-11-30「不写扇出机制」裁定的排除。

**验证读数**：批内单测 5/5（新增用例⑤断言三个档位 `toOpenAISchema` 的 description + parameters 都含该规则）；`tool-description-tiers` + `tiny-mode` 10/10；`tool-role-fitting` + `doc-anchor-graph` 9/9；`doc_check --mode gate` 6 档 PASS；两份源码 Syntax OK；`prompt-refs-check` 21 条与既有基线持平（全部落在本批未改动的文件）。

**未做的验证**：真实模型对照评测未跑（需一次真实会话）。`common.md` 与 `planning-next-moves.md` 是槽母版，需重启进程生效；tool-docs 与 schema 描述的生效时点未单独核实，不臆断。

**评审第 1 轮修复（2026-12-07）**

- **#1 必修（锁文本）**：用例⑤ 原断言 `description` / `parameters` 文本里含某句英文——这正违反「禁止用测试锁变更」，也就锁了措辞。已改为参数契约断言：三个档位的 `required` 不含 `target`、`properties.target.type === "string"`。文案本身改由 `prompt-refs-check` 与人工走查核（`METHODOLOGY.md` §8）。
- **#2** 设计档落点从「两处」补成「工具面两处 + 主动面三处」的全表，并写明改这条规则要五处一起改。
- **#3** `runWorkspaceFanout` 的全空仓回执原写「用 target 指名子仓配合 overview 定位」——正是把模型推向猜 `target` 的措辞，改为「不确定答案在哪个子仓时继续不传 `target`，只有确知在某子仓才用 `target` 指过去」。
- **#4 旧账**：`TRIGGER_REASONS.timerWake` 里的 `timer`、`planning-next-moves.md` 第 1 条里的 `question` 也是工具名，与 §7.3「规划提示只声明 `repo_graph`」不符；已改成不带工具名的说法。

复跑读数：批内单测 5/5；`tool-role-fitting` + `doc-anchor-graph` 9/9；`tool-description-tiers` + `tiny-mode` 10/10；`doc_check --mode gate` PASS。

## §6 验证与收口（父代理）
