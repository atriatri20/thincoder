# 2026-12-14 · vsc-bash-filter-status-alignment
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-14 · 来源 = 台账 #244 · 批 #243 修核端 filter 时扫出的同族副本 · 用户 2026-12-14 裁定「开」。
> 台账 = #244「VSC 端 bash 的 filter 同族吞状态位（端侧状态位分散 10 处，修需两面返回）」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-14
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 8f46d55c53077f30a4a73ca10863b2972f90326c
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 本批目标与约束（台账 #244 · 用户裁定「开」· 2026-12-14）

**目标**：修 VSC 端 `bash` 的 `filter` 吞状态位 —— 与核端批 #243 的 `{ body, status }` 两面契约对齐。缺陷同核端：两条出口（`runInVisibleTerminal` ∥ 子进程 `exec` 回调）把**整份含状态位的文本**交给 `applyLineFilter` ⇒ filter 只命中部分行时 `(exit code 3)` ∥ `(killed: …)` 被滤掉，`isToolFailure` 判不出失败，失败的命令被工具卡渲染成成功。

**约束（#244 台账证据原文承接）**：
1. 逐路保持状态位**现有位置** —— visible 出口 timeout/abort 面状态位在**首行**、子进程面在**末行**；位置即形（工具卡摘要取首个非空行），不动。
2. 不另立第二份「状态位摘出」正则（`render-core/tool-summary.mjs` 头注：本叶不另立第二份状态语法）。
3. 形保真：无 filter 路径的文本**逐字不变**。

**方案**：生产方（10 处 finish 调用点 = visible ×4 ∥ 子进程 ×6）返回 `{ body, status, statusAt }` 两面；`rejoin(result, filter)` 重组 —— 过滤只作用输出面、状态面永不进过滤器；状态-only 路径（body 空）跳过过滤。`Error: terminal execution failed` 尾段归状态面（filter 下保留）。

**受影响文件（机读清单）**：

| 档 | 分拆方案 |
|---|---|
| `thincoder-vscode/src/tools/shell.mjs` | 两面返回改造：10 处生产方拆两面 ∥ `rejoin` 重组 ∥ `applyLineFilter` 头注对齐核端 |
| `docs/core/design/TOOLS.md` | §4「已知未修的第二份副本」段改「端侧第二份副本已对齐（批 #244）」 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `thincoder-vscode/src/tools/shell.mjs` `child.once("exit")` 支：`collected.status += "\n[background] the shell exited but a child process still holds the output pipe — output may be incomplete; the process may still be running` —— 核端同字面写作 `` `(${status})\n\n[background] …` ``（`thincoder-core/tools/bash.mjs` `runBash` 的 exit 支）。`docs/core/design/TOOLS.md` §4 写「② 端侧 `collectedResult` 的截断注随状态面同行（**与核端同一口径**）」——该句只就截断注成立；并列读两处，后台警告前导换行一边一个、一边两个（R1 例外：同一机制两处写得不同）。建议主代理裁定：补一个换行对齐核端，或把该句限定为「截断注同行」。 |
| 2 | 🔵 | New | `thincoder-vscode/src/tools/shell.mjs` `rejoin` 头注：「字符串入参 = 旧单面形（守卫通知等），原样透传。」——同一函数体内 `const { body, status, statusFirst } = result` 对字符串入参会抛 `TypeError`（§5 已记「`rejoin` 的字符串死分支已删（12 处生产方全部返回两面）」）。注释描述的是已不存在的分支，误导下一个读者。建议删掉该句或改成「只收两面对象」。 |
| 3 | 🔵 | New | 后台警告字面在仓内有第三个副本：核 `bash.mjs` `runBash`、端 `shell.mjs` `child.once("exit")`，`docs/core/design/TOOLS.md` §4 只声明与核端同口径而未点名该副本。非阻塞：本轮只裁定端侧形保真，提取常量属另一件活。 |

VERDICT: pass

计数：🔴 0 · 🟡 1（可选，未标必修）· 🔵 2

评审依据：批档 §2「目标/约束/方案」三条约束逐条核过 —— ① 位置即形：visible 出口 timeout ∥ abort 两面生产方带 `statusFirst: true`，`rejoin` 按 `statusFirst ? \`${status}\n${filtered}\` : \`${filtered}\n${status}\`` 拼回，测试档「位置即形」断言锁住（`out.split("\n")[0]`）；② 未另立第二份状态位摘出正则 —— 全档零新增正则，状态位由生产方在构造时归入 `status`；③ 形保真：无 filter 时 `rejoin` 走 `statusFirst ? status+"\n"+body : body+"\n"+status`，与改前单面逐字同形。10 处生产方（visible 4 ∥ 子进程 6）逐点核到两面形；`body` 空的 status-only 路径（`(killed: timeout …)` ∥ `(killed: user interrupted)` ∥ `(spawn failed)` ∥ `Error: terminal execution failed:`）经 `if (!body) return status` 跳过过滤。测试档五例驱动真 `bashTool.execute`（真起子进程 ∥ `vscode` 桩驱动 visible 面），临时目录收尾走 `test/teardown.mjs` `removeTempDirBestEffort`；`test/files.mjs` 已登记新档，两道反查门形式上满足。

## §4 用户批准（主 agent）

**用户裁定链（逐条附原话与时间）**

1. 债的来路：批 #243 修核端 `filter` 时扫出 VSC 端同族副本 —— 因端侧状态位分散 10 处、位置不统一，不能照抄核端修法，登台账 `#244`（条件续起），当轮未动。
2. 用户 2026-12-13：「那就放着吧。」—— 空库与容器图一类的存量清理全部押后，不即时处理。
3. 用户 2026-12-14：「244是啥？」→ 答完病与修法后 → **「开」** —— 本批开工授权。范围 = 台账 #244 原文承接的端侧两面返回改造 ∥ 不另立第二份状态位摘出正则 ∥ 逐路保持状态位现有位置。
4. 用户 2026-12-14 00:42：**「收口」** —— 本批进入收口链（独立评审 → §3 落档 → `batch close`）。

**范围边界（用户未扩大）**：只做台账 #244 指名的事 —— 不含核端（批 #243 已收口）∥ 不含端侧其他工具面 ∥ 不含 `inject` 径（零捕获输出，本就无状态面可滤）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



两面返回改造落盘（`thincoder-vscode/src/tools/shell.mjs`）：10 处生产方（visible 出口 4 ∥ 子进程出口 6）由单面字符串改为 `{ body, status }`（+ visible 的 `statusFirst`），`rejoin` 重组——过滤只作用输出面，终止状态面按原位拼回。`rejoin` 的字符串死分支已删（12 处生产方全部返回两面）。

新增守卫契约 `thincoder-vscode/test/2026-12-14-vsc-bash-filter.test.mjs`（5 例，已登记 `test/files.mjs`——`run.mjs` 两道反查门要求建档与登记同一次落地）。

设计档 `docs/core/design/TOOLS.md` §4「已知未修的第二份副本」段改写为「端侧第二份副本已对齐（台账 `#244`）」——原文已成假话，同轮改。

**评审轮次 1 三条的处置（结论已回 §3 原文核过 —— 盘上是 🔴 0 ∥ 🟡 1 ∥ 🔵 2，无 🔴）**

- 🟡#1（后台警告前导换行：端侧一个 ∥ 核端两个）→ **不跟核端补第二个**。端侧改前就是 `collectedResult(...) + "\n[background] …"`（单换行），本批以形保真为先；`docs/core/design/TOOLS.md` §4 已补一句写明两端不同与该裁定，并把「该字面在仓内共三处副本、提取常量属另一件活」记下（即 🔵#3）。
- 🔵#2（`rejoin` 头注仍写「字符串入参 = 旧单面形……原样透传」，而函数体对字符串入参会抛 `TypeError`）→ **属实，已删该句**，头注改为「只收两面对象（10 处生产方全部返回它）」。
- 🔵#3（后台警告字面仓内第三处副本、设计档未点名）→ 与 🟡#1 同处一并记进设计档 §4。

**一条自查更正（必须记档）**：我一度把「`rejoin` 的 status 先判 vs 后判」写成评审发现 🔴#1 并写进代码注释 —— 核 §3 盘上原文并无 🔴，那是我从摘要带进来的错误归因，已从注释删除。

**该处改动的真实定位（反例验证得出）**：把 `rejoin` 改回「status 后判 + `filter && body`」跑测试，**5 条全绿** —— 因为 `if (!body) return status` 换到第二位后，空 body 路径照样被兜住。即「谁先判」在当前 10 处生产方下**不可达**，不是可观测缺陷修复。真正咬得住的是 `if (!body) return status` 这一行本身：删掉它，反例红在 ④ 第二条断言（空 body 冒出 `(no output lines matched filter "KEEP")` 占位行），位置与注释所述一一对应。

## §6 验证与收口（父代理）

**验证读数（本会话实跑，非声明）**

- 新增守卫契约 `2026-12-14-vsc-bash-filter.test.mjs`：**5/5 过 ∥ fail 0 ∥ exit 0**。
- 反例验证（关键——「绿」本身不算验证）：把 `rejoin` 临时换回旧形（整份含状态位的文本进过滤器）后 **4 条红、位置与要治的行为一一对应**——子进程面 `(exit code 3)` 被吞（实际只剩 `KEEP me`）∥ 成功径 `(exit code 0)` 被吞 ∥ visible timeout 面状态位跑到第 3 行（「位置即形」断言）∥ visible abort 面整份塌成一行 `(no output lines matched filter "KEEP")`。第 5 例（visible 成功径、不带 filter）本就不过过滤器路径，绿是对的。恢复正确形后回到 5/5。
- 核端集成档 `test/integration/grep-process-doc-mark.test.mjs`（含 VSC 端 `bash` 两出口真跑面）：**18/18 过 ∥ fail 0**。
- 端侧全量 `npm test`（含新档）：**53/53 过 ∥ fail 0 ∥ exit 0** —— `test/files.mjs` 两道反查门（在盘未登记 ∥ 登记不在盘）均通过，建档与登记同一次落地。
- 文档闸 `doc_check`（`docs/core/design/TOOLS.md`）：本批新写段初判 529 字超阈值，已拆为四段；复核后该档余 7 段超阈值命中**全在非本批改动区**（L43 ∥ 153 ∥ 155 ∥ 305 ∥ 331 ∥ 335 ∥ 339），属存量。

**核过未改的一处**：`applyLineFilter` 的 `truncate(lines.join("\n"))` 与改前 `truncate(全文)` 是同一函数同一默认上限（核 `tools/shared.mjs:215` `truncate(text, max = MAX_OUTPUT_CHARS)`）——截断口径未漂移，不需要动。

**未做 / 边界**：未跑仓根全量集成集（`TESTING` F1：改动内只跑本改动相关用例）∥ visible 出口的 abort 面用预置 `AbortController` 驱动（真 `ctx.signal` 中止路径由核端集成档与本档两面覆盖，未另造真实 Ctrl+C）∥ 未动 `inject` 径（它零捕获输出，本就无状态面可滤）。

**评审后最终读数（字节恢复后重跑，本会话实跑）**

- 端侧全量 `npm test`：**53/53 过 ∥ fail 0 ∥ exit 0**（含新档 5 例）。
- 核端集成档 `test/integration/grep-process-doc-mark.test.mjs`（含 VSC 端 `bash` 两出口真跑面）：**18/18 过 ∥ fail 0 ∥ exit 0**。
- 新档反例验证两轮：① `rejoin` 换回评审前形（整份含状态位文本进过滤器）⇒ 4 条红、位置一一对应；② 改回「status 后判」形 ⇒ **5 条全绿**（证明该处不可达，见 §5）；③ 删掉 `if (!body) return status` 单行 ⇒ **1 条红**，断言正是「空 body 不该报零命中占位行」，实际输出 `(no output lines matched filter "KEEP")\n(exit code 7)`。恢复后回到 5/5 ∥ 53/53。
- 文档闸 `doc_check`（`docs/core/design/TOOLS.md`）：本批新写段落已拆段至阈值内；该档余 7 段命中（43 ∥ 153 ∥ 155 ∥ 307 ∥ 333 ∥ 337 ∥ 341）**全在非本批改动区**，属存量。

**未做 / 边界**：未跑仓根全量集成集（`TESTING` F1：只跑本改动相关用例）∥ visible 出口 abort 面以预置 `AbortController` 驱动，未另造真实 Ctrl+C ∥ 未动 `inject` 径（零捕获输出，本就无状态面可滤）∥ 后台警告字面的三处副本未提取常量（🔵#3，已在设计档 §4 记名，属另一件活）。
