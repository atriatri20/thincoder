/**
 * doc-graph/pack-quotas.mjs — 未读包（`getMissingReadingPack`）的配额与目标宽度：单源、零依赖叶档。
 *
 * 为什么单独成档：这些数有**两个使用者**——消费端 `doc-graph.mjs` 用它决定查几个种子、每类留几格；
 * 生产端 `agent/planning-graph-guardrail.mjs` 用 `MAX_PACK_TARGETS` 给单源配额（`tree` 的
 * `MAX_TREE_SEED_FILES`）封顶。两个数分居两档就会漂：生产端一旦超过消费端宽度，多出来的种子
 * 连 `queryContextPack` 都不会被调用，只会白占 `MAX_GRAPH_SEED_FILES` 的预算。
 *
 * 两类数要分开读，不要混成一个：
 *  - **计数格**（`PACK_DOCS` / `PACK_TARGETS_OUT` / `PACK_CALLERS` / `PACK_SIBLINGS`）= 该类最多出几条；
 *  - **保底名额**（`PACK_DOCS_MIN` 里的「每目标 1 格 + 标准层 1 格」、`PACK_PINNED_DOCS`）= 必须给谁留位。
 * 旧实现把两者混用是 `pinned` 挤掉第 4 个目标设计档的直接原因。
 *
 * 判据来源（实测本仓，单目标与四目标各取一次）：
 *  - 单目标饱和值：`docs=4`（其中标准层 1）、`targets=1`、`callers` 1–4、`siblings=3`、合计 9–12 行。
 *    所以 `PACK_CALLERS=4` 取的是**饱和值**；`PACK_SIBLINGS` 取 `MAX_PACK_TARGETS`（理由见下条）。
 *    `callers` 恒 ≥1 使「文档格全被 pinned 占走时调用方仍给得出一行」成立。
 *  - `PACK_TARGETS_OUT` / `PACK_SIBLINGS` 都取 `MAX_PACK_TARGETS`：单目标每类只出 1 条（实测 targets=1、
 *    siblings 1–3），多目标时缺口全落在**最后一个**目标上 —— 与 pinned 那段同一个毛病，只是方向相反。
 *  - 总量上限 = `PACK_DOCS`(7) + `PACK_TARGETS_OUT`(4) + `PACK_CALLERS`(4) + `PACK_SIBLINGS`(4) = **19 行**。
 *    旧实现上限 10 行，多出来的 9 行就是「每个目标保底一格」要付的钱。
 *  - `MAX_PACK_TARGETS=4`：实测种子窗口 [0..3) 给 10 条去重路径、[3..6) 再补 8 条 —— 第 4–6 个种子
 *    仍有新内容但注入随之变长；4 是「多模块各出一份最相关文档」的最小宽度。
 *  - `PACK_DOCS` 不再按候选池给（实测池里有 10 份文档、22 个调用方、20 个兄弟）：全塞会把注入从
 *    约 12 行抬到 59 行、每轮重复压住上下文。
 *
 * 零 `node:` 依赖：护栏的静态闭包不许经本档带入任何拿 sqlite 的模块（W8 契约②）。
 */

/** 一次取包最多查几个种子（其余种子连 `queryContextPack` 都不会被调用）。 */
export const MAX_PACK_TARGETS = 4

/** 文档格的**保底**：每个目标各 1 格 + 标准层 1 格。这条等式是「每个目标保底一格」成立的前提。 */
export const PACK_DOCS_MIN = MAX_PACK_TARGETS + 1

/** `pinnedPack`（显式 `repo_graph(context)` 登记的必读清单）单列预留格数，不与目标抢。 */
export const PACK_PINNED_DOCS = 2

/** 文档格的**上限** = 保底 + pinned 预留。 */
export const PACK_DOCS = PACK_DOCS_MIN + PACK_PINNED_DOCS

/**
 * 目标源码（本次碰到的那些档本身）格数。
 *
 * 判据是「**pinned 优先、目标补足**」，不是「四个目标各留一条」：`pinnedGroup` 在轮转首位，
 * 它里面的 `target`/`caller`/`sibling` 条目也优先占位（`agent._graphReadingPack` 逐条 push 的就是
 * 整个 `readingPack`，含这几类角色）。所以取 `MAX_PACK_TARGETS` 是在「pinned 为空」时的满编值；
 * pinned 非空时它会挤占，与文档格不同 —— 文档格那面 pinned 是被单列的，才真能保底。
 */
export const PACK_TARGETS_OUT = MAX_PACK_TARGETS

/** 1 跳上游调用方格数 —— 单目标实测饱和值。 */
export const PACK_CALLERS = 4

/** 同级编排模块格数 —— 判据同 `PACK_TARGETS_OUT`（pinned 优先、目标补足）；单目标实测饱和 3。 */
export const PACK_SIBLINGS = MAX_PACK_TARGETS
