/**
 * ddl-v30.mjs — v30 段（团队台账 `content_hash` 的**幂等补齐**；语义单源 = `ledger/LEDGER.md` §3）。
 *
 * 为什么需要单独一段：v29 原始形态只加列、不回填，回填是后来在同一个 v29 段里补上的。迁移链的纪律是
 * **append-only、不可改写历史语义**（`migrations.mjs` 档头 ∥ `store/STORE.md` §1）——已经把库升到 29 的
 * 部署不会再跑 v29，那一批行的指纹就永久是 NULL，只能靠人工补。本段把「补齐」做成一等公民：
 * 任何 ≤29 的库升到 30 时自动填好，不需要手工步骤。
 *
 * 幂等：只处理 `content_hash IS NULL` 的行；已是 30 的库不会再跑本段，跑也只会是空集。
 */
import { contentHashOfTeamRow } from "../../ledger/content-hash.mjs"

/**
 * v30 段本体：把 `content_hash IS NULL` 的行按同口径补齐。
 * 逐行 UPDATE（SQLite 无 md5()，指纹只能由 JS 算）；行数上限 = 台账规模，迁移期一次性成本。
 * @param {import("node:sqlite").DatabaseSync} db
 * @returns {number} 补齐行数
 */
export function migrateTeamLedgerBackfillContentHash(db) {
  const rows = db.prepare("SELECT uid, status, title, detail, closed_at FROM team_ledger_items WHERE content_hash IS NULL").all()
  if (rows.length === 0) return 0
  const upd = db.prepare("UPDATE team_ledger_items SET content_hash = ? WHERE uid = ?")
  for (const row of rows) upd.run(contentHashOfTeamRow(row), row.uid)
  return rows.length
}
