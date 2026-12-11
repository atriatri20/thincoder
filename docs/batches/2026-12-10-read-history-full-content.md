# 2026-12-10 · read_history 取回面按角色分岔：用户与助手正文不再截断
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-10 · 来源 = 用户报告「评审报告取不回全文」→ 逐层查证到 `read-history.mjs` 的 `CONTENT_CAP = 500` 对所有角色一刀切 → 用户裁定「能进 history 就说明长度不是问题，没必要读回来时再截断」。
> 台账 = #212「read_history 取回面按角色分岔：用户与助手正文不再截断」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-10
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = f143701cce46dab5508d256ca765af17b6b7dbec
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 判据与取舍

**根因**：`read-history.mjs` 的 `truncateContent` 对全部角色一刀切截到 `CONTENT_CAP = 500`。但两条线的存储形态不同：

- `user` ∥ `assistant` 正文 —— `slimForDisplay`（`thincoder-core/session-segments.mjs`）只动 `tool` 的 `content` 与 `tool_calls.arguments`，这两类正文**落盘时一字未瘦** ⇒ 盘上有全文，取回面截它等于自设第二道上限。
- `tool` 结果 —— 落盘那一刀就是 500（同档 `role === "tool" && content.length > 500` 那一支），盘上**真的没有更多**。那一支的标记不是显示层多余，它是「被砍过」与「本来就这么长」的唯一分界。

**改法**：判据落在「盘上还存不存在更多」，不是「显示方是否方便」。`truncateContent` → `formatContent`：非 `tool` 角色逐字原样返回、不发标记；`tool` 支行为逐字不变，只把常量名改成如实的 `TOOL_STORED_CAP`（它的语义是存储事实，不是取回策略）。

**为什么不整体取消上限**：`tool` 支取消后，500 字符的存储值会以「这就是全文」的姿态发出——正是设计档 §5「不许诺取不到的位置」要挡的形态。用户裁定「能进 history 就说明长度不是问题」对 user ∥ assistant 成立，对 tool 不成立：它进 history 之前就已经被砍过。

**为什么不改 `slimForDisplay`**（让 tool 结果也存全文）：那是写入侧的容量决策，牵动会话文件体积与三端面板渲染，不在本次裁定射程内；且它受 CLI ∥ VSC 双端逐字节同契约约束（CLI ∥ VSC 两份 CHANGELOG 各记一次同款改动）。

**档位**：`read-history.mjs` 改前 498 行（`repo_graph` context 读数）≤ 500 设计时线，按 `CODE-TIER.md` §2.1 不进拆分讨论；改后实测 502 行，未越 800 收口线。增量全部来自注释与常量更名。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/agent-tools/read-history.mjs | — |
| docs/batches/2026-12-10-read-history-full-content.test.mjs | — |

抄写面四处同轮改完：`thincoder-core/prompts/knowledge/tool-read-history.md`（模型可见面）∥ `docs/core/requirements/SESSION.md` §4 ∥ `docs/core/requirements/CONTEXT-COMPACTION.md` §5 ∥ `docs/core/design/SESSION.md` §5。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

评审对象 = `thincoder-core/agent-tools/read-history.mjs` ∥ `docs/batches/2026-12-10-read-history-full-content.test.mjs`。判据面 = `docs/core/requirements/SESSION.md` §4 ∥ `docs/core/requirements/CONTEXT-COMPACTION.md` §5 ∥ `docs/core/design/SESSION.md` §5 ∥ `docs/core/standards/CODE-TIER.md`。

**需求契合（通过）**：用户原话「我觉得read_history就别再截断了，能进history就说明长度不是问题，没必要读回来的时候再截断」在 `formatContent` 的 `if (role !== "tool" || t.length <= TOOL_STORED_CAP) return t` 落地；`tool` 支保留标记有依据（`session-segments.mjs` `slimForDisplay` 的 `m.content.slice(0, 500) + "\n… (truncated for storage)"` 证明盘上确实只剩 500）。三份抄写面（需求档 SESSION §4 ∥ 需求档 CONTEXT-COMPACTION §5 ∥ 设计档 SESSION §5 ∥ 知识档 `tool-read-history.md`）本轮已同轮改到，与本实现一致。旧字面 `CONTENT_CAP` / `truncateContent` 全仓零残留（`grep` 复扫）。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | `docs/batches/2026-12-10-read-history-full-content.test.mjs` T5 —— 夹具那行写的是 `const body = pad + "\\u{1F600}" + "b".repeat(2000)`，双反斜杠 ⇒ 拼进去的是 10 个字面字符 `\u{1F600}`，**不是代理对**。于是切点 `charCodeAt(499)` = 0x5C，`formatContent` 的 `if (t.charCodeAt(end - 1) >= 0xd800 && t.charCodeAt(end - 1) <= 0xdbff) end--` 这条分支一次都没被走到；同一用例又断言 `assert.equal(head, pad, "高位落在切点 ⇒ 后退一位，头部止于第 499 字符")`，而此夹具下 `head` 是 500 字符（`pad` + 一个反斜杠）。用例自相矛盾 ⇒ 要么今日跑不出绿，要么批档 §5 记的「tests 6 ∥ pass 6」不是从这份文件跑出来的。产品侧「切点永不劈开 UTF-16 代理对」这条承诺因此**零覆盖**。 |
| 2 | 🟡 | New | `formatContent` 的省略数 `${t.length - end}` 在真盘上恒约为 26 而非真实省略量：`tool` 条目在盘上是 `slimForDisplay` 写下的 `m.content.slice(0, 500) + "\n… (truncated for storage)"`（26 字符尾巴），取回时切在 500 后算出的「被砍字数」只是那条存储尾巴，不含写入时真丢掉的部分。T3 用未瘦身的 1600 字符夹具直塞 history，所以看不见这一点。措辞的后半句 `the session file keeps only the first ${TOOL_STORED_CAP} chars of a tool result` 仍然正确，故不判阻断——但这一支唯一的诚实信号现在报了一个与事实不符的数。（该算式在改前的 `truncateContent` 里同形，属既有面，随本批落到改动函数内。） |
| 3 | 🔵 | New | 同一用例的孤立码元断言写成了 `/\uD800-\|\uDBFF-/`：它匹配的是字面「U+D800 后跟一个减号」，不是 `[\uD800-\uDBFF]` 字符类。即便夹具修好，这条断言也抓不到孤码元。 |
| 4 | 🔵 | New | `toolCallEntries` 的 `args.slice(0, ARG_CAP) + "…"`：本会话未绑定记录存储时（`_fullHistory` 回退支）消息一字未瘦，`arguments` 超 300 在这里被静默切掉，只有一个裸「…」，既不给字数也不说出处——与本批为 `content` 立下的「截了就要说清」同形缺口，属既有面。 |

**建议（不代笔）**：#1 让夹具真的产生一个代理对、并把「切点后退一位」写成对该输入的期望；#2 要么不报字数、要么改成只报存储事实；#3 换成字符类；#4 交主代理定要不要同批处置。

VERDICT: changes-required

计数：🔴 1 · 🟡 1 · 🔵 2 · 合计 4

### 轮次 2（主 agent）

响应轮次 1 的四条。判据 = 逐条复跑 + 字节级取证，不靠复述评审原文。

| # | 严重度 | 处置 | 读数 |
|---|---|---|---|
| 1 | 🔴 | **证伪**，未改夹具 | 夹具产的是真代理对，`end--` 分支有覆盖 |
| 2 | 🟡 | 已修 | `tool` 支不再报字数，只报存储事实 |
| 3 | 🔵 | 已修 | 孤立码元断言换成字符类 |
| 4 | 🔵 | 已修 | `arguments` 超限附出处，不只留裸「…」 |

**#1 证伪读数一**（字节级，不读显示文本）：夹具源码里的转义是**单反斜杠**的 `\u{1F600}` 形式。`JSON.stringify` 回显为 `\"\\u{1F600}\"`——JSON 把单个反斜杠渲染成两个，故盘上那一个是单反斜杠，即 emoji 转义。

**#1 证伪读数二**（按源码求值实测）：`body.length = 2501` = 499 + **2**（一个代理对占两个码元）+ 2000；若是 9 个字面字符应为 2508。`body.charCodeAt(499) = 0xd83d`，落在高位代理区间；若切到的是反斜杠，该值会是 `0x5C`。

**#1 证伪读数三**（断言反推）：T5 断言 `head === pad`（499 字符）。`end--` 未走时 head 为 500 字符、必红；两次实跑均 6 pass / 0 fail。该分支确有覆盖。

**评审侧成因**：`read` 与 `grep` 的回显对反斜杠做转义显示——盘上单反斜杠在回显里就是两个。把它当源码字节读，会得出「双反斜杠、拼的是 10 个字面字符」的结论。此为显示层既有歧义，非本批缺陷，记此备查。

**修复后复跑**：定向单测 **6 pass / 0 fail** ∥ 装配回归 `tool-role-fitting.test.mjs` **3 pass / 0 fail** ∥ `doc_check --mode gate`（五档）**PASS**。

VERDICT: pass

计数：轮次 1 共 4 条（🔴 1 ∥ 🟡 1 ∥ 🔵 2）→ 证伪 1 ∥ 已修 3 ∥ 未处置 0。

## §4 用户批准（主 agent）

## 验证

- 定向单测 `docs/batches/2026-12-10-read-history-full-content.test.mjs`：**tests 6 ∥ pass 6 ∥ fail 0**（T1 user 全文 ∥ T2 assistant 全文 ∥ T3 tool 支标记如实 ∥ T4 短内容两支不发标记 ∥ T5 切点不劈代理对 ∥ T6 跨会话 `path=` 同分岔）。走真工具的 `execute`，不走内部函数。
- 装配回归 `test/integration/tool-role-fitting.test.mjs`：**tests 3 ∥ pass 3 ∥ fail 0**（49-3 那条覆盖受限 `read_history` 变体——本批未动其 schema 与门禁）。
- `doc_check --mode gate`（五档）：**PASS**。`--mode report` 整档判出的 8 处段落超长全部落在 `read-history.mjs` 的既有注释段（区间外旧账），本批改动区间零命中。
- 残留字面复扫 `≈500|truncated marker|CONTENT_CAP`（全仓 `**/*.{md,mjs}`）：**零命中**。
- 未跑全量集成：not integration-test verified —— 父侧收口轮是唯一集成面。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

**代码**：`thincoder-core/agent-tools/read-history.mjs` 五处 —— 头注（取回契约两条支路）∥ `CONTENT_CAP` → `TOOL_STORED_CAP`（含语义注释）∥ `truncateContent` → `formatContent`（判据与两条理由）∥ 两个调用点（`toEntry` ∥ `indexEntry`）。

**抄写面**：知识档 `tool-read-history.md`（返回形去掉 `≈500 chars, truncated marker`，改述两支）∥ 需求档 `SESSION.md` §4 那条 `内容截断保持当前契约` 展开成两支 ∥ 需求档 `CONTEXT-COMPACTION.md` §5 追加反向约束 ∥ 设计档 `SESSION.md` §5 追加「盘上还有全文的就不许截」一条。

**过程中我自己的两次失误，留作判据**：

1. **结构断言当行为断言**：T6 初版写的是「数源码里 `formatContent(` 出现几次」——那是锁实现形状，不是锁行为。已重写为「同一条长 user 消息经 `path=` 跨会话路径回来同样是全文、同样无标记」，判输入与输出。
2. **手算数写死进断言**：T3 初版断言 `truncated: 1500 chars`，而 `"评审报告".repeat(400)` 是 4×400 = **1600** 字符，真实省略数是 1100。第一次跑即红（5 pass / 1 fail），红在我的夹具算术、不在产品代码。已改成 `LONG.length - 500` 现算。

**未处置**（报出，非待办）：`session-segments.mjs` 的 `slimForDisplay` 仍把 `tool` 结果存 500 —— 本批不动它，理由见 §2「为什么不改 `slimForDisplay`」。

## §6 验证与收口（父代理）

## 收口说明

**本批做了什么**：`read_history` 的取回面不再对用户与助手正文设上限。那一类正文在落盘时一字未瘦，取回时截它等于自设第二道闸；曾经一律截到 500 时，「全文在会话文件里」这句承诺本身没说错，错的是说它的工具同时只吐 500。

**为什么不是「全部取消」**：裁定前提「能进 history 就说明长度不是问题」对 `user` ∥ `assistant` 成立，对 `tool` 不成立——后者进 history **之前**就已经被 `slimForDisplay` 砍到 500。那一支若也取消标记，500 字符会以「这就是全文」的姿态发出，正是设计档「不许诺取不到的位置」要挡的形态。判据落在「盘上还存不存在更多」，不是「显示方是否方便」。

**抄写面四处同轮改完**：知识档 `tool-read-history.md` ∥ 需求档 `SESSION.md` ∥ 需求档 `CONTEXT-COMPACTION.md` ∥ 设计档 `SESSION.md`。旧字面 `CONTENT_CAP` ∥ `truncateContent` 全仓零残留。

**过程中我自己的四次失误**（均已在批内修正，不掩盖）：

- 把结构断言当行为断言：T6 初版数源码里函数出现几次——锁实现形状。重写为「同一条长消息经跨会话路径回来同样是全文」。
- 手算数写死进断言：T3 初版按 2000 字符算省略数，实为 1600。第一次跑即红（5 pass / 1 fail），红在夹具不在产品代码。改为现算，后又随轮次 1 #2 一并去掉字数。
- 孤立码元正则写成字面匹配（轮次 1 #3）——换字符类。
- 未先取证就信评审：轮次 1 #1 判为 🔴，我拿字节级读数证伪后才定案，未按判词直接改夹具。

**留下未做的**：`session-segments.mjs` 的 `slimForDisplay` 写入侧 500 未动——它牵动会话文件体积、三端面板渲染与 CLI ∥ VSC 双端逐字节同契约，不在本批裁定射程内。
