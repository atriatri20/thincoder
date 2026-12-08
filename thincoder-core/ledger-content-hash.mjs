/**
 * ledger-content-hash.mjs — 台账行**内容指纹**的函数单源（本机账 ↔ 团队账同步的「相等即跳过」判据）。
 *
 * 背景（2026-12-08 用户裁定）：同步每 60 秒跑一轮，若每轮都逐字段比对全部行，客户端一多、行数一大，
 * 服务端就白背一次全量复核。两侧各存一列指纹，**相等即判定「无事可做」**，只比一个字符串。
 *
 * 指纹输入 = 同步会写的**全部内容列**，以 `\u0000` 分隔（分隔符选 NUL：标题/正文里不可能出现，
 * `a|b` + `c` 与 `a` + `b|c` 不会撞成同一个串）：
 *
 *   status ⧺ title ⧺ detail ⧺ closedAt
 *
 * 本机账侧 `detail` 的对应列是 `evidence`、`closedAt` 的对应列是 `closed_at`——两账列的**语义**同名，
 * 列名不同（`docs/core/design/TEAM-LEDGER.md` §1 字段映射）。**服务端有一份字面相同的实现**
 * （`thincoder-server/src/ledger/content-hash.mjs`）：两边算值必须逐字相等，这是跨仓协议，不是共享代码。
 *
 * 为什么是 md5：这是**变更检测指纹**，不是安全哈希。它的失败模式 = 「偶发跳过一次本该做的同步」，
 * 下一轮（或任一侧内容再变）即被捞出；不以抗碰撞为目标。用户点名 md5，按此口径实现，
 * 换算法要同时改两侧（协议变更）。
 *
 * 本档零依赖（`node:crypto` 除外），静态 import 安全——不达 `node:sqlite`。
 */
import { createHash } from "node:crypto"

/** 指纹输入分隔符（NUL——内容里不可能出现，杜绝拼接歧义）。 */
const SEP = "\u0000"

/** 缺值归一：`null` / `undefined` ⇒ 空串（两侧同口径——否则 `null` 与 `""` 会算出两个指纹）。 */
const text = (v) => (v === null || v === undefined ? "" : String(v))

/**
 * 算一行的内容指纹。
 * @param {{status?:string|null, title?:string|null, detail?:string|null, closedAt?:string|null}} row
 *   `detail` = 正文（本机账侧传 `evidence`）；`closedAt` = 收口时刻（本机账侧传 `closed_at`）
 * @returns {string} 32 位小写 md5 十六进制
 */
export function contentHashOf(row) {
  const input = [text(row?.status), text(row?.title), text(row?.detail), text(row?.closedAt)].join(SEP)
  return createHash("md5").update(input, "utf8").digest("hex")
}

/** 本机账 `items` 行 → 指纹（列名映射单源：`evidence` → `detail`、`closed_at` → `closedAt`）。 */
export function contentHashOfItemRow(row) {
  return contentHashOf({
    status: row?.status,
    title: row?.title,
    detail: row?.evidence,
    closedAt: row?.closed_at,
  })
}
