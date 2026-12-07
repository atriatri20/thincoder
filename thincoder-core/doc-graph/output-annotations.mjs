/**
 * repo_graph 输出归属注解：文档根/域、分域汇总、同域判断与唯一迁移候选 —— 转发到 `doc-types.mjs`。
 *
 * 本档保留原导出符号（`docLocation` / `sameDocDomain` / `buildDocDistribution` / `uniqueMigrationCandidate`，
 * 供 `context-pack.mjs`、`doc-graph.mjs` 等既有调用面零改动引用），实现体迁到 `doc-graph/doc-types.mjs`：
 * 那里按 `layerTable`（`docRoot` 声明投影）判层，缺省回落本档原有的目录名启发式。
 * 两档同为纯路径/集合计算，不读盘、不碰 sqlite。
 */

export {
  docLocation,
  sameDocDomain,
  buildDocDistribution,
  formatDocDistribution,
  uniqueMigrationCandidate,
} from "./doc-types.mjs"
