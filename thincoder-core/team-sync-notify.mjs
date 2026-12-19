/**
 * team-sync-notify.mjs — 本机账写成功后的同步通知（薄转发，唯一职责：把「刚写过账」这件事交给
 * `team-sync-auto.mjs` 的去抖面）。
 *
 * 为什么单独一档：三个写入口分住在三档（`ledger-cmd.mjs` 五个写函数、`ledger-write-ops.mjs` 的
 * 建档/回收、`ledger-close.mjs` 的收口重锚），而依赖方向规定 `ledger-write-ops` 不得 import
 * `ledger-cmd`（防环）。本档零静态依赖，三档都能 import 它，环自然不存在。
 *
 * 语义：**fire-and-forget**——不返回 Promise、不抛、不延后调用方的写操作。同步编排不可用只是
 * 「这一轮不通知」，绝不能反过来让一笔已提交的账写报错。
 */
export function notifySync(cwd, boundary) {
  void import("./team-sync-auto.mjs")
    .then((m) => m.notifyLedgerWrite(cwd, boundary))
    .catch(() => { /* 编排不可用 ⇒ 本机账照常；下一轮或显式 sync 接手 */ })
}
