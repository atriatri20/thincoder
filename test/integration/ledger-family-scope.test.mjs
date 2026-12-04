/**
 * ledger-family-scope.test.mjs — 集成用例 74-1（RTM CLI 端故事 74「台账工具面族范围查询：一条命令看全工作目录下各项目台账」；
 * 判据原文 = `test/rtm/batch-ledger.md` `## CLI 74. 台账工具面族范围查询：一条命令看全工作目录下各项目台账`；机制单源 = `docs/core/design/LEDGER.md` §2.1 ∥ §7.1 ∥ §7.2 ∥ §7.3；
 * 需求 = `docs/core/requirements/ENGINEERING-MODE-V2-SPEC-LEDGER.md`）。
 *
 * 业务入口 = 模型调 `ledger({action:"query"|"count", scope:"family"})`，会话锚 = 多根工作区（自身无档、下辖带档项目）。
 * 断言面 = 工具面 `execute` 的 JSON 回执——**不读库**（读面自证）。
 *
 * 为什么只断「不抛」不够：缺族范围时现场形态是**抛无根文案**（工具面 `assertLedgerStart`）——
 * workspace 根一次拿不到全部项目台账。故本档同时锁四件：
 *   ① workspace 根一次拿到各项目行/计数（非空集、含两项）；
 *   ② 锚是项目根时，锚界外的兄弟项目落 `skipped`（`why = 界外`），**不给空 `rows`**（§7.3「不把未知显示成零」）；
 *   ③ `scope` 缺席时行为逐字不变（workspace 根仍抛无根文案）；
 *   ④ `scope:"family"` 与 `cursor` 互斥（跨项目无单一分页序 ⇒ 拒）。
 *
 * 夹具纪律（照 `test/integration/ledger-read-cross-project.test.mjs` 三条，缺一项即污染同进程后续用例）：
 * ① 造行**先于任何被测调用**，走核 `ledgerAdd({ cwd, row, boundary })`——不经工具面；
 * ② 台账库目录注入 `_setLedgerDirForTest(<临时域>)` 由 `after()` 里的 `_resetLedgerDirForTest()` 复原；
 * ③ 临时目录全部登记在 `tempRoots`，收尾尽力清（`removeTempDirBestEffort`）。
 * `ledger.mjs` 一律动态 import（静态链入 `node:sqlite`——W8 契约②）。
 *
 * 复跑（cwd = 仓根）：`node --test test/integration/ledger-family-scope.test.mjs`
 */
import { after, test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join, resolve } from "node:path"
import { removeTempDirBestEffort } from "../teardown.mjs"

const { _setLedgerDirForTest, _resetLedgerDirForTest, ledgerAdd, ledgerTool } = await import("../../thincoder-core/ledger.mjs")

const MANIFEST_REL = "PROJECT-MANIFEST.json"

/** 工具面每页行数（与 `thincoder-core/ledger-db.mjs` 的 `QUERY_PAGE_SIZE` 同值——测试不 import 库档）。 */
const QUERY_PAGE = 10

/** 台账库目录 = 系统临时域（`_setLedgerDirForTest` 覆盖 ⇒ 夹具根外零写；`after` 恒复原）。 */
const ledgerDir = mkdtempSync(join(tmpdir(), "lfs-ledgerdir-"))
_setLedgerDirForTest(ledgerDir)
const tempRoots = [ledgerDir]

/** 带档项目（真写 `PROJECT-MANIFEST.json`——「项目」的唯一判据 = 档在盘，库在盘不算项目）。 */
function makeProject(dir, tag) {
  const root = join(dir, tag)
  mkdirSync(root, { recursive: true })
  writeFileSync(join(root, MANIFEST_REL), JSON.stringify({ version: 1, phase: "initial-dev" }, null, 2))
  return root
}

/** 多根工作区：根自身无档，下辖两个带档项目。 */
const WS = mkdtempSync(join(tmpdir(), "lfs-ws-"))
tempRoots.push(WS)
const A = makeProject(WS, "projA")
const B = makeProject(WS, "projB")

// 造行先于任何被测调用（夹具纪律①）
ledgerAdd({ cwd: A, row: { kind: "tech_todo", title: "A-1" }, boundary: A })
ledgerAdd({ cwd: A, row: { kind: "requirement", title: "A-2" }, boundary: A })
ledgerAdd({ cwd: B, row: { kind: "tech_todo", title: "B-1" }, boundary: B })

after(() => {
  _resetLedgerDirForTest()
  for (const p of tempRoots) removeTempDirBestEffort(p)
})

/** 工具面 ctx（会话锚 = 给定目录）。 */
const ctxAt = (cwd) => ({ agent: { cwd } })

test('CLI 74-1 正常 · workspace 根调 ledger query/count scope:family ⇒ 一次拿到各项目行与计数', async () => {
  // ① query 族范围：两项（A 两行 · B 一行），零 skipped
  const q = JSON.parse(await ledgerTool.execute({ action: "query", scope: "family" }, ctxAt(WS)))
  assert.deepEqual(q.projects.map((p) => p.name).sort(), [basename(A), basename(B)], `应两项，实际 ${JSON.stringify(q.projects.map((p) => p.name))}`)
  const byName = Object.fromEntries(q.projects.map((p) => [p.name, p]))
  assert.equal(byName[basename(A)].rows.length, 2, "A 应两行")
  assert.equal(byName[basename(B)].rows.length, 1, "B 应一行")
  assert.deepEqual(q.skipped, [], "workspace 锚下零 skipped")

  // ② count 族范围：逐项计数 + 合计
  const c = JSON.parse(await ledgerTool.execute({ action: "count", scope: "family" }, ctxAt(WS)))
  const cByName = Object.fromEntries(c.projects.map((p) => [p.name, p]))
  assert.equal(cByName[basename(A)].count, 2, "A 计数 = 2")
  assert.equal(cByName[basename(B)].count, 1, "B 计数 = 1")
  assert.deepEqual(c.total, { count: 3, overdue: 0, evidenceTooLong: 0 }, "合计 = 各项之和")
})

test('CLI 74-1 边界 · 锚是项目根时，锚界外的兄弟项目落 skipped（why=界外），不给空 rows', async () => {
  const q = JSON.parse(await ledgerTool.execute({ action: "query", scope: "family" }, ctxAt(A)))
  assert.deepEqual(q.projects.map((p) => p.name), [basename(A)], "锚 = A ⇒ 只 A 可读")
  assert.deepEqual(q.skipped.map((s) => `${s.name}:${s.why}`), [`${basename(B)}:界外`], "B 是锚界外的兄弟 ⇒ skipped，不是空 rows")
  // 反证：B 不得以 rows:[] 混进 projects（§7.3 不把未知显示成零）
  assert.equal(q.projects.some((p) => p.name === basename(B)), false, "界外项不得进 projects")
})

test('CLI 74-1 边界 · 族模式某项目超页（>10 行）⇒ 尾行只报读数、绝不产出 cursor 命令', async () => {
  // 造一个独立项目 D，12 行（> QUERY_PAGE_SIZE = 10）
  const ws2 = mkdtempSync(join(tmpdir(), "lfs-ws2-"))
  tempRoots.push(ws2)
  const D = makeProject(ws2, "projD")
  for (let i = 0; i < 12; i++) ledgerAdd({ cwd: D, row: { kind: "tech_todo", title: `D-${i}` }, boundary: D })

  const q = JSON.parse(await ledgerTool.execute({ action: "query", scope: "family" }, ctxAt(ws2)))
  const d = q.projects.find((p) => p.name === basename(D))
  assert.equal(d.rows.length, QUERY_PAGE, "首页只回 10 行")
  assert.equal(/cursor/.test(d.tail), false, `族模式尾行不得产出 cursor 命令（照抄那条会丢 scope 或被拒）：${d.tail}`)
  assert.match(d.tail, /共 12 行/, "尾行仍报总数")
})

test('CLI 74-1 错误 · scope 缺席时行为逐字不变（workspace 根仍抛无根）；非法 scope 被守卫拒；family+cursor 互斥', async () => {
  // ③ 无 scope（默认 project）在 workspace 根 ⇒ 仍抛无根文案（既有行为零变）
  await assert.rejects(
    () => ledgerTool.execute({ action: "query" }, ctxAt(WS)),
    (e) => /未找到项目根/.test(e.message),
    "无 scope 时 workspace 根应仍抛无根",
  )
  // ④ 非法 scope ⇒ 参数守卫拒（零库动作）
  await assert.rejects(
    () => ledgerTool.execute({ action: "query", scope: "workspace" }, ctxAt(WS)),
    (e) => /取值 ∈ \{project, family\}/.test(e.message),
    "非法 scope 应被守卫拒",
  )
  // ⑤ family + cursor ⇒ 拒（跨项目无单一分页序）
  await assert.rejects(
    () => ledgerTool.execute({ action: "query", scope: "family", cursor: "2020-01-01T00:00:00.000Z|1" }, ctxAt(WS)),
    (e) => /scope:"family" 不支持 cursor/.test(e.message),
    "family 模式给 cursor 应被拒",
  )
})
