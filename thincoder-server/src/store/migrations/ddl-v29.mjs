/**
 * ddl-v29.mjs — v29 段（团队台账行**内容指纹**列 + 存量回填；语义单源 = `ledger/LEDGER.md` §3）。
 *
 * 为什么加这一列：两账同步每 60 秒跑一轮。若每轮都逐字段比对全部行，客户端一多、行数一大，服务端就白背
 * 一次全量复核。两侧各存一列指纹，**相等即判定「无事可做」**，只比一个字符串。
 *
 * 为什么只加列不重建：SQLite 的 `ALTER TABLE ... ADD COLUMN` 对可空列零重建、老库零搬动。
 *
 * **为什么必须回填**：列留 NULL 看似无害（`itemView` 会当场算），但那样每次列表请求都要对每一行算一遍
 * md5——要省的正是这一步，不回填等于没做。回填放在迁移段内（同 v18 的「结构变 + 回填同段」先例），
 * 整段在 `migrations.mjs` 的单事务里，中途抛错整段回滚。
 */
import { contentHashOfTeamRow } from "../../ledger/content-hash.mjs"

/** 增列 DDL（可空——SQLite 对已有表加可空列零重建）。 */
export const DDL_V29 = `
ALTER TABLE team_ledger_items ADD COLUMN content_hash TEXT;
`

/**
 * v29 段本体：增列 → 逐行按同口径补算指纹。
 * 逐行 UPDATE（不用批量算式）：SQLite 没有 md5()，指纹只能由 JS 算；行数上限 = 台账规模（单团队，
 * 量级为百/千行），迁移期一次性成本可接受。
 * @param {import("node:sqlite").DatabaseSync} db
 * @returns {number} 回填行数
 */
export function migrateTeamLedgerAddContentHash(db) {
  db.exec(DDL_V29)
  const rows = db.prepare("SELECT uid, status, title, detail, closed_at FROM team_ledger_items").all()
  const upd = db.prepare("UPDATE team_ledger_items SET content_hash = ? WHERE uid = ?")
  for (const row of rows) upd.run(contentHashOfTeamRow(row), row.uid)
  return rows.length
}
