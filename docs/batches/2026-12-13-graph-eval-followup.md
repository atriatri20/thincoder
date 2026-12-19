# 2026-12-13 · 图谱评估整改五条
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-13 · 来源 = 用户裁定「可以，把这五条做了」：golden-set 接入可跑边 ∥ ambiguous 拒绝展开夹具 ∥ overview 输出预算 ∥ 缓存容量判据 ∥ 语言解析器最小夹具。
> 台账 = #242「图谱评估整改五条」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-14
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = cc509bbaed681c4addac2e7a1bb5ffea8d8f3407
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

## 目的与代价链

上一轮只读评估（同会话前半）给出五条改进，用户裁定「可以，把这五条做了」。评估读数的三条实测事实构成本批的目的：图谱查询面本身好用（四动作 147–328ms、一次给齐归属档 ∥ 标准层 ∥ 带符号上游），但周边三面撑不住它自己宣称的契约。

不做会怎样：① `golden-set.mjs` 那 10 条判据零调用方 ⇒ 需求档验收 1/4/5/14 长期无守卫，改 `edges` 或扩展名表不会有任何东西变红；② `overview` 在无 `docRoot` 声明的仓实测吐 53250 字符、分布段占 92%，与工具面「一屏看全仓」的宣称相反，且每次调用都把这么多字节塑进模型上下文；③ 缓存库实测 2822 个 ∥ 543MB ∥ 最大单库 128.5MB，而年龄分布 30–90 天 ∥ >90 天两档都是 0 ⇒ 全链路无容量上界时这 543MB 一条都删不掉。

为什么不选更便宜的修法：三件测试类整改本可以住批次单测（成本最低、本批就要），但按 `docs/core/requirements/TESTING.md` §1.2 单测用毕即删，而「十种语言」∥「多候选拒绝展开」都是需求档 F2 ∥ 验收 1 ∥ 验收 5 的长期宣称 —— 守卫必须与宣称同寿。故选常驻产品面（`golden-set.mjs` + 新 CLI 命令面），代价是多写一个命令壳档，换来这三条守卫不会随本批收口蒸发。

## 本批条目与落点

| 条 | 改什么 | 落点 | 设计档落点 |
|---|---|---|---|
| 一 | `golden-set` 接入可跑边 | 新建 `doc-graph/golden-cmd.mjs` ∥ `command-table.mjs` 挂 `graph golden` | §6 实现归属两条 |
| 二 | `ambiguous` 拒绝自动展开常驻判据 | `golden-set.mjs` 新 kind `context-ambiguous` | §6 `golden-set.mjs` 行 |
| 三 | `overview` 根明细输出预算 | `doc-types.mjs` 的 `formatDocDistribution` | §4.1 输出可读性段 ∥ 需求 F7 |
| 四 | 缓存容量判据（单库 ∥ 总量上界） | `gc.mjs` 两条判据 ∥ `gc-cmd.mjs` 两个新旗 ∥ 读数 | §3 第 4 点 |
| 五 | Python ∥ C# ∥ SQL 解析器口径守卫 | `golden-set.mjs` 新 kind `parser`（三支） | §6 `golden-set.mjs` 行 ∥ 验收 1 |

## 受影响文件与测试覆盖

本批未新增任何批次单测（按 TESTING §1.2 它们会与宣称同寿相冲），守卫全部落在常驻判据面。改动的测试效果由两条现成读数证实：`node --test test/integration/doc-anchor-graph.test.mjs` 6/6 过、`tool-role-fitting.test.mjs` 3/3 过（回归）；`graph golden` 14/14 过（新增）。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/doc-graph/golden-cmd.mjs | — |
| thincoder-core/doc-graph/golden-set.mjs | — |
| thincoder-core/doc-graph/doc-types.mjs | — |
| thincoder-core/doc-graph/gc.mjs | — |
| thincoder-core/doc-graph/gc-cmd.mjs | — |
| thincoder-cli/src/command-table.mjs | — |

六档两条线都不越：实测 71 ∥ 288 ∥ 285 ∥ 164 ∥ 126 ∥ 247 行，均 ≤ 设计时线 500 与收口线 800，故第二列一律 `—`。

## 关键决策

1. **三件测试类整改住常驻判据面、不住批次单测**（理由见上方「为什么不选更便宜的修法」）。副作用：`golden-set.mjs` 从 10 条变 14 条，且第一次有了可跑出口。
2. **条二用仓内真实同名档作夹具、不造新仓**：`REPO-GRAPH.md` 在 `docs/core/design/` ∥ `docs/core/requirements/` 各有一份，裸名查询天然落多候选。夹具因此不靠造同名文件就能锁住拒绝展开，同时兼作「本仓确实存在多候选」的守卫。
3. **条五只盖 Python ∥ C# ∥ SQL 三支**，并在需求验收 1 里明写「三支之外（JS/TS ∥ Go ∥ Rust ∥ C/C++ ∥ Java）仍是零夹具面」—— 不得把这三条读成「十种语言都已验证」。本工作区实测也只有 JS ∥ TS ∥ C# ∥ Python ∥ C ∥ C++ 有真实语料，SQL/Go/Rust/Java 无真实语料可验。
4. **条四默认上界对当前存量不咬**（2GB 预算 vs 实测 543.6MB）—— 这是有意的：默认不删任何东西，但给了「再大也说得出该删谁」的上界与可见读数（`graph gc` 现报总存量与两条上界，存量在预算内时直接提示「要现在收就传更低的 `--max-total-mb`」）。

## 上抛项

- 本批**未**动图谱的查询质量与耗时面（评估读数：四动作 147–328ms，未发现问题），也未动语言扩展名表。
- 评估里「128.5MB 单库的真实膨胀源 = 索引占 53.8% ∥ `raw_refs` 连它的索引占 42.0%」是**存储面**观察，本批只给它加了容量上界（条四），未缩减索引也未改 `raw_refs` 存储 —— 那是独立一笔账，需先裁定「中间表该不该长期落盘」。
- 未跑全量集成集（按 TESTING F1/F2：改动内只跑本改动相关用例）。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

### 本轮结论（代码评审 · 批 #242 图谱评估整改五条）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔵 | New | `golden-set.mjs` 头注「常驻可跑出口 = `thincoder graph golden`」+ `golden-cmd.mjs` 失败退出码路径：判根 ∥ 排版 ∥ 退出码壳与 `rebuild-cmd.mjs` ∥ `gc-cmd.mjs` 先例同构，判据断言只锁行为不锁规模；五条整改与需求档 F7（根明细预算）、验收 1 ∥ 验收 5（三支解析器 ∥ ambiguous 拒绝展开常驻判据）、设计档 §3 第 4 点（闲置 ∥ 超预算两判据）逐一对上，`formatDocDistribution` 截断尾行同报「尚有 N ∥ 共 M」，`graphGc` 两新参有默认、`store.mjs` 自动 prune 调用零改动兼容 |
| 2 | 🔵 | New | `gc-cmd.mjs` 容量上界读数行：`report.budgetExceeded` 的总量分量含 keep 库字节（`gc.mjs` `report.totalBytes` 累计全库），单库分量却排除 keep（`all.some((x) => !x.keep && x.bytes > maxDbBytes)`）——当总量仅因 keep 库超预算时会打出「已超预算」，但删除集必空、提示支（`report.stale.length === 0` 分支）又因 `!report.budgetExceeded` 不成立而不给「传更低的 --max-total-mb」出路——读数与行动面轻微不同步，非缺陷 |
| 3 | 🔵 | New | `command-table.mjs` `graph` 族兜底 USAGE 行：gc 形只列 `[--dry-run | --confirm] [--vacuum] [--stale-days <N>] [--keep <key>] [--dir <path>]`，缺本批新增的 `[--max-db-mb <N>] [--max-total-mb <N>]`——`bin/thincoder.mjs` 的 USAGE 与 `gc-cmd.mjs` 自身 USAGE 均已含两旗，仅此一处漏同步 |

计数：🔴 0 · 🟡 0 · 🔵 3

VERDICT: pass

## §4 用户批准（主 agent）

- **用户批准（2026-12-13）**：「可以，把这五条做了」—— 批准 §2 全部五条（golden-set 可跑边 ∥ ambiguous 拒绝展开 ∥ overview 输出预算 ∥ 缓存容量判据 ∥ 三支语言守卫）与其落点方案。
- **收口授权（2026-12-14）**：「都收口吧」—— 三份在途批档一并收口，各走独立评审 + `batch close`。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 改了什么

六档落盘，五条逐一对应：

| 条 | 档 | 实际改动 |
|---|---|---|
| 一 | `doc-graph/golden-cmd.mjs`（新建 71 行）∥ `command-table.mjs` | 新增 `graph golden [--root <dir>]` 命令面：判根→跑 `runGoldenSet`→逐条排版→**失败退出码 1**。CLI 分发挂在 `graph` 族的 `gc` ∥ `rebuild` 之后，USAGE 同改 |
| 一∥二∥五 | `doc-graph/golden-set.mjs` | 10 条→**14 条**：修 `context-pairs-requirements-with-design` 的查询（裸名→精确路径）；新增 kind `context-ambiguous`（四件一起判：候选清单 ∥ `ambiguous` 置位 ∥「未替你自动展开」声明 ∥ 可复制的 `重查示例`）；新增 kind `parser` 三条（Python ∥ C# ∥ SQL，纯函数夹具自带 `source`，不需仓根也不碰 sqlite）。typedef 同步补三个字段 |
| 三 | `doc-graph/doc-types.mjs` | `formatDocDistribution` 加 `DISTRIBUTION_ROOT_CAP`（full 24 ∥ compact 6）；根明细超预算时报「尚有 N 个未列出、共 M 个」，**根总数与文档总数照给** |
| 四 | `doc-graph/gc.mjs` ∥ `gc-cmd.mjs` | 清理判据由一条扩为两条（闲置 ∥ 超预算：单库 `MAX_GRAPH_BYTES` 256MB ∥ 总量 `MAX_TOTAL_BYTES` 2GB，`0` = 关掉）；总量超预算时按 mtime 从旧到新补删非 keep 库；回执新增 `totalBytes`（含 keep 库）∥ `budgetExceeded`；CLI 加 `--max-db-mb` ∥ `--max-total-mb` 两个旗与容量上界读数行 |

未动：查询质量与耗时面、语言扩展名表、`test/integration/` 任何夹具。

## 怎么验的

1. **条一 ∥ 二 ∥ 五**：`thincoder graph golden --root .` 实跑 **14/14 过 ∥ exit 0**，且经真实 CLI 入口 `thincoder-cli/bin/thincoder.mjs` 跑通（不是直调模块）——CLI 分发那层接线确实通。
2. **条五的反例验证（最重要的一条）**：故意改坏 `code-parsers.mjs` 两处（Python 去掉下划线前缀过滤 ∥ SQL 把 `call` 位写成恒 `table`）⇒ `parser-python` 红「下划线前缀不该入导出表」、`parser-sql` 红「过程体里的 `CALL` 未抽成引用」、**exit 1**；恢复两处后回到 14/14 ∥ exit 0。红的位置与改坏处一一对应 —— 这条回归面真的会咬，不是永远空。`git diff` 复核确认恢复彻底（该档 diff 全是前序批次 #236 ∥ #238 的拆档改动，无本批残留）。
3. **条三**：同一个仓（`deepseek-harness`）改动前后对比 —— **53250 → 5443 字符（降 89.8%）∥ 981 → 84 行**；分布段 48979 → 1172 字符。两个总数读数完整保留（`共 922 个文档根` ∥ `权威文档 2370 档`），截断报「尚有 898 个文档根未列出」。compact 面同步收敛到 12 行。
4. **条四三态夹具**（临时目录造三个库：在用 1MB ∥ 陈旧 31 天 2MB ∥ 新但 5MB）：只开闲置判据 ⇒ 命中 1 个 `[stale]`；加单库上界 4MB ⇒ 命中 2 个（多出 `[oversize]`）、`budgetExceeded` 转真；加总量上界 6MB ⇒ 陈旧库标 `[stale+budget]`；三条全开 + apply ⇒ 删 2 个、freed 7MB、**keep 库完好**。
5. **条四 CLI 实跑**：`graph gc --dry-run` 报「扫描 2822 个库 · 共 543.6MB · 容量上界：单库 256.0MB · 总量 2048.0MB · 没有命中清理判据的库」，并给出下一步提示。
6. **回归**：`doc-anchor-graph.test.mjs` 6/6 过、`tool-role-fitting.test.mjs` 3/3 过。未跑全量集成集（TESTING F1：改动内只跑本改动相关用例）。
7. **文档闸**：`doc_check mode=gate` 两份 REPO-GRAPH 档 **PASS**。（`mode=report` 整份判出 22 条命中，全在存量区 —— 两者对同一份档的口径不同，那 22 条非本批引入。）

## 没做 / 做不到的

- 三条语言夹具之外（JS/TS ∥ Go ∥ Rust ∥ C/C++ ∥ Java）仍是零夹具面，已在需求验收 1 明写，不让它被读成「十种语言都已验证」。
- 条四的默认上界对当前 543.6MB 存量**不会自动删任何东西**（2GB 预算）。这是有意取舍（见 §2 关键决策 4）：先给上界与可见读数，真超了才有回收行为。要现在就收，用户传更低的 `--max-total-mb` 即可。
- 未缩减索引、未改 `raw_refs` 存储（见 §2 上抛项第 2 条 —— 需先裁定「中间表该不该长期落盘」）。

## §6 验证与收口（父代理）

- **验证读数**（全部本会话实跑，非声明）：
  - `thincoder graph golden --root .` 经真实 CLI 入口跑通：**14/14 过 ∥ exit 0**；反例验证（改坏解析器两处 ⇒ `parser-python` ∥ `parser-sql` 红 ∥ exit 1，恢复后回到 14/14）证明回归面真的会咬，不是永远空。
  - 条三同仓前后对比：**53250 → 5443 字符（降 89.8%）∥ 981 → 84 行**，两个总数读数完整保留，截断报「尚有 898 个未列出」。
  - 条四三态夹具（临时库目录，不碰真图库）：闲置 ∥ 单库 ∥ 总量三条判据逐一命中、keep 库完好；CLI `graph gc` 读数行在位。
  - 回归：`doc-anchor-graph.test.mjs` 6/6 ∥ `tool-role-fitting.test.mjs` 3/3；文档闸 `mode=gate` 两份 REPO-GRAPH 档 PASS。
- **收口授权**：用户 2026-12-14「都收口吧」—— 本批随本轮走独立评审 + `batch close`。

- **评审发现处置（收口前）**：轮次 1 🔵#3 —— `command-table.mjs` graph 族兜底 USAGE 行缺 `[--max-db-mb <N>]` ∥ `[--max-total-mb <N>]` 两旗，已补齐并实测（`thincoder graph` 裸跑 exit 1、输出含两旗，语法检查 OK）。🔵#1（五条整改与需求 F7 ∥ 验收 1 ∥ 验收 5 ∥ 设计 §3 第 4 点逐一对上）∥ 🔵#2（`budgetExceeded` 总量分量含 keep 库字节，属读数与行动面轻微不同步、非缺陷）均无代码改动，仅记录。
