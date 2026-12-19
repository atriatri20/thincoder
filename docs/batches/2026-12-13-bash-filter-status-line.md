# 2026-12-13 · bash filter 吞状态位
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-13 · 来源 = 用户指令「查一下，看看要不要修」—— 上一轮 filter 使用异常（失败被吞）经实测坐实为 `applyLineFilter` 丢状态位，属缺陷而非既定取舍。。
> 台账 = #243「bash filter 吞状态位」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-14
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 520f4c5f1d4d4eb696f763238c4dfc573626ff1f
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

## 目的与代价链

用户问的是「刚才你调用 bash 的时候说 filter 有什么问题？查一下，看看要不要修」。起因是上一轮我用 `filter: 'tests|pass|fail|Error'` 跑测试时拿到「no output lines matched」—— 当时归因为「零命中把失败吞了」，并标了 `unverified`。本批把那条归因坐实或推翻。

坐实结果：**缺陷是真的，但我当时的归因有一处错**。`fail` 是 `failed` 的子串，那一次 filter 其实**命中了** —— 真正的零命中要另造输入。用真零命中重测后，两条缺陷都立：

① `runBash` 把输出面与终止状态面拼成**一份**文本交给 `applyLineFilter`，于是「命令 `exit 3` ∥ filter 只命中 stdout 一行」会把 `(exit code 3)` 与 stderr 一起吞掉 —— 命令失败了但回执看不出来。实测回执只剩 `line one`。
② 零命中时整份回执塌成一行 `(no output lines matched filter "zzz")`，连命令本身怎么了都没了。

为什么这条不是「少几行输出」而是缺陷：状态位是**失败判据族的输入**（`render-core/lib.mjs` 的 `toolFailureStatus` 逐行扫状态位 → `isToolFailure`）。滤掉它 ⇒ 工具卡把失败的命令渲染成成功 ⇒ 模型看不出自己刚踩了什么。同仓已有正确先例：`tools/execute.mjs` 写的是 `ok && args.filter`，注释明写「filter 只滤成功输出（原口径）」。`bash.mjs` 是那一族的异常者。

不选的修法：① 另写一份「状态位摘出」正则 —— 被 `render-core/tool-summary.mjs` 头注明禁（「本叶不另立第二份状态语法」），且状态位语法已有单源 `STATUS_LINE`；② 照 `execute` 那样「失败径整段不过滤」—— 它可行，但大输出下失败径的 stdout 仍可能撑爆上下文，本批选多走一步：失败径也能过滤，但状态面永不过。

## 本批条目与落点

| 条 | 改什么 | 落点 | 文档面 |
|---|---|---|---|
| 一 | `runBash` 改返回 `{ body, status }`，过滤只作用 `body` | `tools/bash.mjs`（四条 finish 路径 + 调用点） | 设计档 §4 |
| 二 | 模型可见面同步（参数说明与输出格式两处） | `prompts/knowledge/tool-bash.md` | 同上 |

**关键决策**：
1. **状态面不进过滤器，而不是「失败时不过滤」**。后者更便宜但丢能力：大输出 + 失败时正最需要过滤。代价是状态面多一段拼装。
2. **汇总行必须在最末**（`markProcessDocLines` 的契约）。第一次改盘把它挤到了状态位之后，两条集成用例当场红（`lines.at(-2)` 断言状态位）—— 改法是把状态面在**打标之前**拼回，而不是改测试。这条红是有价值的：它证明了汇总行位置真的被测着。
3. **截断只作用在 body 上**（改前它连状态位一起截）。顺带修好了一处潜在同类缺陷：输出超 200K 时状态位会被截掉。
4. **VSC 端第二副本不跟随改**，登台账 #244。理由见上抛项。

**受影响文件与测试覆盖**：未新增测试（按 TESTING §1.2，开发期单测用毕即删）。守卫靠两条现成集成用例：`grep-process-doc-mark.test.mjs` 的 bash 面 6 例（含 filter 按原始行命中、逐字全等断言）。

## 上抛项

- **VSC 端第二副本（台账 #244）**：`thincoder-vscode/src/tools/shell.mjs` 的 `applyLineFilter` 同形同病。不跟随改的原因是端侧状态位分散在 10 处 `finish` 且**位置不统一**：visible 出口的 timeout/abort 面状态位在**首行**、子进程出口在**末行**、成功面是 `(exit code unavailable in terminal mode)`（它不属状态位族三成员）。对齐核端要做两面返回改造并逐路保持各自现有位置 —— 那是独立一批，不在本轮裁定的「查 filter 问题」范围内。
- **未动查询/执行语义**：命令本身怎么跑、超时、树杀、guard 快照、hint 均未改；改的只是回执的拼装位置。
- **未跑全量集成集**（TESTING F1：改动内只跑本改动相关用例）。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/tools/bash.mjs | — |

未越两条线：改后 372 行（尺 = 内容行数），≤ 设计时线 500 与收口线 800。测试档零新增，故机读清单只有这一行。

第二列：`bash.mjs` 两条线都不越（见上行），故写 `—`。

## §3 设计评审（评审子代理）
**状态行**：评审通过（代码轨评审 · 目标 = bash filter 吞状态位（批 #243）· 无 🔴 ∥ 无必修 🟡，两条 🔵 仅登记（spawn 失败径无 stderr 段、后台宽限支状态位非最末行））



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|------|----------|-------|
| 1 | 🔵 | New | `thincoder-core/tools/bash.mjs` 的 `child.on("error")` 分支：`body` 只有 `Command failed:` 与 `[stdout]:` 两段，没有 `[stderr]:` 段 —— 依据同档 `child.on("close")` 分支「if (errBuf.trim()) parts.push(`[stderr]:\n${errBuf.trim()}`)」与 `child.on("exit")` 宽限支的同一形态。改前整份文本一起进过滤器，`errBuf` 有内容时还能漏出一行；现在过滤器只作用 `body`，stderr 彻底不可见。既有行为（本批未推高），仅登记 |
| 2 | 🔵 | New | `thincoder-core/tools/bash.mjs` 的 `child.on("exit")` 宽限支：`status` 为 `(status)\n\n[background] the shell exited but a child process still holds the output pipe — output may be incomplete; the process may still be running${truncatedNote}`，状态位不在最末行 —— 依据 `thincoder-render-core/lib.mjs` 的 `STATUS_LINE` 逐行扫、命中首行即返（注释「**独立成行**的 `(exit code N≠0)` / `(killed: …)` / `(spawn failed)` ⇒ 返回该标记文本」），判据仍成立，故仅登记 |

计数：🔴 0 ∥ 🟡 0 ∥ 🔵 2。

VERDICT: pass

## §4 用户批准（主 agent）

- **用户授权调查（2026-12-13）**：「刚才你调用bash的时候说filter有什么问题？查一下，看看要不要修。」
- **收口授权（2026-12-14）**：「都收口吧」—— 三份在途批档一并收口，各走独立评审 + `batch close`。
- 边界备注：VSC 端第二份副本（`thincoder-vscode/src/tools/shell.mjs` 同族同病）经裁定**本批不跟随改**，登台账 #244（条件续起）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 改了什么

一个代码档 + 两份文档：

| 档 | 改动 |
|---|---|
| `thincoder-core/tools/bash.mjs` | `runBash` 的返回值由**字符串**改为 `{ body, status }`：四条 finish 路径（spawn 失败 ∥ exit 宽限 ∥ close ∥ 后台注记）各把自己的状态位/截断注/后台警告放进 `status`；调用点先过滤 `body`、再在**打标之前**把 `status` 拼回。截断只作用在 `body` 上 |
| `docs/core/design/TOOLS.md` | §4 新增两段：`filter` 只缩窄输出不缩窄结论（含判据链与同族先例）∥ VSC 端第二副本未修及台账号 |
| `thincoder-core/prompts/knowledge/tool-bash.md` | `filter` 参数行补一句「状态位与截断/后台注记照旧在末尾」——模型可见面与实现同步 |

未动：命令执行语义、超时、树杀、guard 快照、hint、`filter` 的正则语义与大小写口径、后台面（`bash-async.mjs` 有独立的 spawn 与 `renderTail`，且工具面明写 filter 仅同步可用）。

## 怎么验的

1. **缺陷实测（改前）**：命令 `exit 3` ∥ stderr 有 `boom: module X not found` ∥ `filter: 'line one'` ⇒ 回执只剩 `line one`，状态位与 stderr 全丢。零命中 ⇒ 整份回执塌成一行占位。
2. **修后实测**（同一组输入）：`(exit code 3)` 回来了；零命中时占位行后面跟着 `(exit code 3)`；成功命令 ∥ filter 仍回 `(exit code 0)`；非法正则的错误路径不回归；后台管道形态正常。
3. **回归**：`grep-process-doc-mark.test.mjs` **18/18 过**（含 bash 面 6 例与逐字全等断言）；`batch-live-batch-lock.test.mjs` 2/2、`tester-role.test.mjs` 19/19。
4. **一次真实的红**（有价值，不是噪音）：第一次改盘把汇总行挤到状态位之后，`grep-process-doc-mark` 两条用例当场红（`null !== 3`）。改法是让状态面在打标**之前**拼回，而不是改测试 —— 汇总行位置确实被测着。
5. **无 filter 时形保真**：改前改后的 `(exit code N)` 与 `[stdout]:`/`[stderr]:` 段位置逐字一致（`31-2` 那条逐字全等断言仍绿）。
6. **文档闸**：`doc_check mode=gate` 三份档 **PASS**。

## 没做 / 做不到的

- **VSC 端第二副本未修**（台账 #244）：端侧状态位分散 10 处且位置不统一，对齐要做两面返回改造，属独立一批。这意味着**在 VSC 端用 `filter` 仍会吞状态位** —— 该缺口现在在设计档 §4 与台账里都写着，不是静默的。
- 未跑全量集成集（TESTING F1）。
- 未动 `filter` 的正则语义：它仍是逐行大小写不敏感匹配、零命中仍回那句占位（只是占位不再吞掉状态面）。

## §6 验证与收口（父代理）

## 验证与收口（父代理）

**本批验证读数**（全部本会话实跑，非声明）：

| 面 | 命令 | 读数 |
|---|---|---|
| 回归（主） | `node --test test/integration/grep-process-doc-mark.test.mjs` | **18/18 过 ∥ fail 0**（含 bash 面 6 例 ∥ filter 按原始行命中 ∥ 逐字全等断言） |
| 回归（旁） | `node --test test/integration/batch-live-batch-lock.test.mjs test/integration/tester-role.test.mjs` | 2/2 过 ∥ 19/19 过 |
| 缺陷实测 | 真工具入口 `bashTool.execute` 六组输入 | 改前：`exit 3` + `filter:'line one'` ⇒ 回执只剩 `line one`；改后：`(exit code 3)` 在位。零命中 ⇒ 占位行后跟 `(exit code 3)`。成功面 `(exit code 0)` ∥ 非法正则错误路径 ∥ 后台管道形态均不回归 |
| 文档闸 | `doc_check mode=gate`（三份档） | **PASS** |

**一次有价值的红**：第一次改盘把汇总行挤到状态位之后 ⇒ `grep-process-doc-mark` 两条用例当场红（`null !== 3`）。修法是让状态面在打标**之前**拼回，而不是改测试 —— 汇总行位置确实被现成断言守着（`lines.at(-2)`）。

**未做项**（不在本批，且已登账）：VSC 端 `thincoder-vscode/src/tools/shell.mjs` 的同族第二副本未修 ⇒ **在 VSC 端用 `filter` 仍会吞状态位**。台账 #244（条件续起）∥ 设计档 §4 明写该缺口与不跟随改的理由（端侧状态位分散 10 处、位置不统一，对齐需两面返回改造）。

**收口授权**：用户 2026-12-14「都收口吧」—— 本批随本轮走独立评审 + `batch close`。

**同轮更新的需求/设计/模型可见面**：设计档 `docs/core/design/TOOLS.md` §4 两段 ∥ 知识主题 `prompts/knowledge/tool-bash.md` 的 `filter` 参数行一句。需求档 `docs/core/requirements/TOOLS.md` 未动 —— 它 §2 只写「bash 支持当前同步/异步、日志、超时与进程树终止」，`filter` 的回执形不属需求层（形态与判据归设计档）。
