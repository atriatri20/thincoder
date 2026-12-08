/**
 * ddl-v29.mjs — v29 段（团队台账行**内容指纹**列；语义单源 = `ledger/LEDGER.md` §3）。
 *
 * 为什么加这一列：两账同步每 60 秒跑一轮。若每轮都逐字段比对全部行，客户端一多、行数一大，服务端就白背
 * 一次全量复核。两侧各存一列指纹，**相等即判定「无事可做」**，只比一个字符串。
 *
 * 为什么只加列不重建：SQLite 的 `ALTER TABLE ... ADD COLUMN` 对可空列零重建、老库零搬动。存量行时值为
 * NULL（首次写 / 首次同步时由 `items.mjs` 补算），因此本段**零回填**——旧行为 NULL 是合法中间态，
 * 判据侧对 NULL 一律回落逐字段比对（`items.mjs` 的 `contentHashOf` 用法）。
 */
export const DDL_V29 = `
ALTER TABLE team_ledger_items ADD COLUMN content_hash TEXT;
`
