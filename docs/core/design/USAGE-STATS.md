# 本地用量统计（USAGE-STATS）· 设计

> 需求 = `docs/core/requirements/USAGE-STATS.md`。
> 相邻设计档：`SESSION.md` 的槽与清单、`TRACES.md` 的隐私默认、`CONTEXT-COMPACTION.md` 的预算口径。
> 对齐 = 聚合值只在本地、只由保存面写；分工 = 本档管用量这一个字段与它的读面。

## 1. 模块

三处，各管一段：`usage-totals.mjs` 是累加本体（叶档、纯函数、零 import）；`turn-loop.mjs` 是唯一累加点；`stats-command.mjs` 是唯一的读面。

会话保存面（`session.mjs`）与清单摘要面（`session-slots-manifest.mjs`）只做搬运，不算数。

## 2. 数据形状

聚合对象五个计数器加两个分桶：`prompt` ∥ `completion` ∥ `cacheHit` ∥ `cacheMiss` ∥ `reasoning` ∥ `calls`，加 `byModel`（模型名做键的普通对象）与按渠道的派生面。

`byModel` 用普通对象而不是 Map：它要原样进 JSON 清单，Map 序列化会丢。分桶内的字段集不含 `reasoning` —— 需求只要「哪个模型花了多少输入输出」，思考 token 已在总量里。

## 3. 写入链路

`turn-loop.mjs` 的 `response.usage` 分支是每响应唯一的收敛点（四条 transport 都从这里出），在那里把 `usage` 并进 `agent._usageTotals`。

为什么必须在这一处：另立累加点会漏掉续写、重试、子代理自审里的调用，而漏掉的量没有任何断言看得见。`addUsageTotals` 返回新对象，调用方可以持旧值比较。

保存时 `saveSession` 把 `usageTotals` 放进槽 JSON 的 `fields`，**有值才带**：空对象会让「从没拿到过 usage」看起来像「用了 0」。槽摘要（`slotDigest` 与记录存储路径的 `digestFromStore`）再把它搬到清单的 `tokens` 键，两处同形——清单是两个保存路径共用的摘要面，任一处漏搬都会让同一个会话的读数取决于它走了哪条保存路径。

## 4. 读面

`thincoder stats` 读清单，不读槽文件、不读派生索引。理由：槽是整档 JSON，长会话可达数百 MB，汇总命令不该为几个数字读它；派生索引没有用量列。

判定次序：只统计**有 `tokens` 键**的槽。老清单与从未拿到 usage 的会话跳过并计数，**不计 0** —— 把未知算成 0 会让总量偏小且无从察觉，而偏小的数字在成本核算里就是错的。

命中率 = `cacheHit ÷ (cacheHit + cacheMiss)`，分母为 0 不出这个词（不印 0%：0% 是「全未命中」，与「没有读数」不是一件事）。

`--json` 给外部工具（如榜单）直接消费，字段与内部形状同构，不另立命名。

## 5. 归属

| 面 | 模块/符号 |
|---|---|
| 累加本体 | `usage-totals.mjs` / `emptyUsageTotals` · `addUsageTotals` · `mergeUsageTotals` |
| 累加点 | `agent/turn-loop.mjs` 的 `response.usage` 分支 |
| 槽写入 | `session.mjs` / `saveSession`（`fields.usageTotals`） |
| 清单摘要 | `session-slots-manifest.mjs` / `slotDigest` · `session.mjs` / `digestFromStore` |
| 读面 | `stats-command.mjs` / `collectUsage` · `aggregateUsage` · `runUsageStats` |
| 命令分发 | `thincoder-cli/src/command-table.mjs` 的 `case "stats"` |

## 6. 为什么不做的事

不采集子代理用量进父清单：子代理有自己的 agent、不保存会话，把它的量并进父会话会让「会话花了多少」这句话失去定义。要含子代理的统计是另一个口径，需要单独定。

不开 traces：清单里只有数字，没有内容，所以隐私裁定不动 —— 若靠 traces 统计，得先把默认打开并把完整对话落盘，那是反向的。

## 7. 验证

批内单测覆盖：累加正确、老清单缺键不回填、分模型聚合、跨清单聚合。读面另做一次端到端：老清单在场时命令正常退出并报未知份数。
