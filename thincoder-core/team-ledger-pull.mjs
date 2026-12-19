/**
 * team-ledger-pull.mjs — 团队账 → 本机账的落行面（自动双向同步的「拉」半 · `docs/core/design/TEAM-LEDGER.md` §4）。
 *
 * 定位：`team-sync-auto.mjs` 的对账循环判定「团队侧较新」后，把那些行交给本档落进本机账。
 *
 * **这是机器写入，不是用户写入**：本机账的用户写门（迁移表 / 退回须携 evidence 理由 / task_book 指针写门）
 * 是「人改账」的规则，同步不重跑它们——团队行是较新事实，覆盖本地旧值是同步的本义。但 **DDL 的
 * `task_book` 咬合 CHECK 无法绕过**（`items.status ∈ {在途, 待核销}` ⇒ `task_book` 非空）：
 * 团队账没有 `task_book` 列，故团队行是 `在途` / `待核销` 而本机该行又没有指针时，落 `待讨论`
 * 并在回执点名原因 —— **不伪造指针**（伪造的指针会 resolve 不到，变成一条永远悬空的死指针）。
 *
 * `kind`（本机 NOT NULL ∧ 二枚举）团队账没有该列：既有行保留现值，新行取 `tech_todo`（回执点名）。
 *
 * W8 契约②：本档静态 import `ledger-db.mjs`（达 `node:sqlite`）⇒ 消费侧一律**动态 import** 本档。
 */
import { contentHashOf } from "./ledger-content-hash.mjs"
import { openLedger, resolveLedgerRoot } from "./ledger-db.mjs"

/** 需要 `task_book` 的两个本地态（DDL 咬合 —— `ledger-db.mjs` 的 `CHECK (status NOT IN ('在途','待核销') OR ...)`）。 */
const NEEDS_TASK_BOOK = ["在途", "待核销"]

/** 新行缺省 kind（团队账无 kind 列——取 `tech_todo` 而不是猜 `requirement`）。 */
const DEFAULT_KIND = "tech_todo"

/** 团队行时间戳字段 → 本机列值（服务端 `itemView` 用驼峰；两种写法都认，缺 ⇒ `null`）。 */
const stampOf = (row, camel, snake) => {
  const v = row?.[camel] ?? row?.[snake] ?? null
  return typeof v === "string" && v.trim() !== "" ? v : null
}

/**
 * 把一批团队行落到本机账（单事务，半途抛 ⇒ 整批回滚）。
 *
 * @param {{cwd:string, boundary:string, rows:object[]}} o `cwd` = 会话项目根；`boundary` = 上溯上界（同一次判据）
 * @returns {{applied:{uid:string, action:"created"|"updated", note?:string}[], failed:{uid:string|null, why:string}[]}}
 *   `note` 只在降级 / 缺 kind 时出现（点名原因，不静默改写）
 */
export function applyPulledRows({ cwd, boundary, rows }) {
  const list = Array.isArray(rows) ? rows : []
  if (list.length === 0) return { applied: [], failed: [] }
  const derived = resolveLedgerRoot(cwd, boundary)
  if (!derived) {
    return { applied: [], failed: list.map((r) => ({ uid: r?.uid ?? null, why: "本机无项目根——拉取无处落账" })) }
  }
  const db = openLedger(derived.root, { create: true, boundary })
  try {
    db.exec("BEGIN IMMEDIATE")
    try {
      const applied = []
      const failed = []
      for (const row of list) {
        const uid = typeof row?.uid === "string" ? row.uid.trim() : ""
        if (uid === "") { failed.push({ uid: null, why: "团队行缺 uid" }); continue }
        const title = String(row?.title ?? "").trim()
        if (title === "") { failed.push({ uid, why: "团队行标题为空" }); continue }
        const existing = db.prepare("SELECT * FROM items WHERE uid = ?").get(uid) ?? null
        const teamStatus = String(row?.status ?? "")
        const taskBook = existing?.task_book ?? null
        const missingPointer = NEEDS_TASK_BOOK.includes(teamStatus) && (taskBook == null || String(taskBook).trim() === "")
        const status = missingPointer ? "待讨论" : teamStatus
        const updatedAt = stampOf(row, "updatedAt", "updated_at")
        const createdAt = stampOf(row, "createdAt", "created_at")
        const closedAt = stampOf(row, "closedAt", "closed_at")
        const detail = row?.detail == null ? null : String(row.detail)
        const notes = []
        if (missingPointer) notes.push(`团队态 ${teamStatus} 需 task_book，本机无指针 —— 落 待讨论`)
        if (existing === null) {
          notes.push(`新行 kind 取 ${DEFAULT_KIND}（团队账无 kind 列）`)
          db.prepare(`INSERT INTO items (uid, kind, status, title, evidence, created_at, updated_at, closed_at, content_hash)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(uid, DEFAULT_KIND, status, title, detail, createdAt ?? updatedAt, updatedAt, closedAt,
              contentHashOf({ status, title, detail, closedAt }))
          applied.push({ uid, action: "created", ...(notes.length ? { note: notes.join("；") } : {}) })
        } else {
          // 退回 `待讨论` 同笔解绑三件（需求档 §②.5「在途或待核销退回待讨论……并解绑
          // task_book、trigger、executor」）：留着的指针会让 `resolveBatchRows`（按 task_book 选行、
          // 不看状态）把这条已退回的行继续算作原批成员，下一轮收口重锚会去改挂它、追加证据。
          // `content_hash` 同笔写：落完这次若不算新指纹，本机行仍留着旧指纹 ⇒ 下一轮同步会再拉一次。
          const unbind = status === "待讨论"
          const nextHash = contentHashOf({ status, title, detail, closedAt: closedAt ?? null })
          if (unbind) {
            db.prepare("UPDATE items SET status = ?, title = ?, evidence = ?, updated_at = ?, closed_at = ?, content_hash = ?, task_book = NULL, trigger = NULL, executor = NULL WHERE uid = ?")
              .run(status, title, detail, updatedAt, closedAt, nextHash, uid)
            if (taskBook != null) notes.push("退回 待讨论 ⇒ 同笔解绑 task_book / trigger / executor（需求档 §②.5）")
          } else {
            db.prepare("UPDATE items SET status = ?, title = ?, evidence = ?, updated_at = ?, closed_at = ?, content_hash = ? WHERE uid = ?")
              .run(status, title, detail, updatedAt, closedAt, nextHash, uid)
          }
          applied.push({ uid, action: "updated", ...(notes.length ? { note: notes.join("；") } : {}) })
        }
      }
      db.exec("COMMIT")
      return { applied, failed }
    } catch (e) {
      try { db.exec("ROLLBACK") } catch { /* 事务未开 / 已结 */ }
      throw e
    }
  } finally { db.close() }
}
