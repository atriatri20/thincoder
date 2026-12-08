/**
 * content-hash.mjs — 团队台账行**内容指纹**（两账同步「相等即跳过」判据的服务端实现）。
 *
 * **这是跨仓协议，不是共享代码**：本机账侧有一份字面同源的实现
 * （`thincoder-core/ledger-content-hash.mjs`）。两侧算值必须逐字相等——改口径要同时改两边，
 * 否则「指纹相同」永远不成立，同步会退化成每轮全量（回归到用户要解决的问题）。
 *
 * 指纹输入 = 同步会写的**全部内容列**，以 `\u0000` 分隔（内容里不可能出现，杜绝拼接歧义）：
 *
 *   status ⧺ title ⧺ detail ⧺ closedAt
 *
 * 本机账侧 `detail` 对应列 = `evidence`、`closedAt` 对应列 = `closed_at`。
 *
 * 为什么是 md5：这是**变更检测指纹**，不是安全哈希。失败模式 = 「偶发跳过一次本该做的同步」，
 * 下一轮或任一侧内容再变即被捞出；不以抗碰撞为目标（用户点名 md5）。
 */
import { createHash } from "node:crypto"

/** 指纹输入分隔符（NUL——与端侧同一字面）。 */
const SEP = "\u0000"

/** 缺值归一：`null` / `undefined` ⇒ 空串（两侧同口径）。 */
const text = (v) => (v === null || v === undefined ? "" : String(v))

/**
 * 算一行的内容指纹。
 * @param {{status?:string|null, title?:string|null, detail?:string|null, closedAt?:string|null}} row
 * @returns {string} 32 位小写 md5 十六进制
 */
export function contentHashOf(row) {
  const input = [text(row?.status), text(row?.title), text(row?.detail), text(row?.closedAt)].join(SEP)
  return createHash("md5").update(input, "utf8").digest("hex")
}

/** 团队账 `team_ledger_items` 行 → 指纹（列名映射：`closed_at` → `closedAt`，`detail` 同名字段）。 */
export function contentHashOfTeamRow(row) {
  return contentHashOf({
    status: row?.status,
    title: row?.title,
    detail: row?.detail,
    closedAt: row?.closed_at,
  })
}
