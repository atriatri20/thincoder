/**
 * ledger-state-machine.test.mjs — 团队账状态机对齐本机账（2026-12-08 用户裁定）的定向单测。
 * 跟本批批档走，用完即删。
 *
 * 验两件事：① 团队账 `ALLOWED_MIGRATIONS` 出边集合 === 本机账同表（行为判据）；
 * ② 补出的四条边在 `updateItem` 上实际可通过，非法边仍 400。
 */
import { test } from "node:test"
import assert from "node:assert/strict"

import { ALLOWED_MIGRATIONS as TEAM, createItem, updateItem } from "../src/ledger/items.mjs"
import { ALLOWED_MIGRATIONS as LOCAL } from "../../thincoder-core/ledger-db.mjs"
import { openDatabase } from "../src/store/db.mjs"

/** 造一个 admin 成员 + 已登记仓，返回 { db, member, repo }。 */
function fixture() {
  const db = openDatabase(":memory:")
  const memberId = Number(
    db.prepare("INSERT INTO members (username, name, password_hash, role, created_at) VALUES ('boss', 'Boss', 'unused', 'admin', 'now')").run().lastInsertRowid,
  )
  const member = { id: memberId, username: "boss", name: "Boss", role: "admin" }
  db.prepare("INSERT INTO projects (address, display_name, created_at) VALUES ('github.com/acme/app', 'app', 'now')").run()
  return { db, member, repo: "github.com/acme/app" }
}

/** 建一行并返回行（`createItem` 返回 `{ row, created }`——取 row）。 */
function mkRow(db, member, repo, title) {
  return createItem(db, { member, input: { repo, title } }).row
}

test("team ledger migration table has the same out-edge set as the local ledger", () => {
  const localEdges = new Set()
  for (const [from, tos] of Object.entries(LOCAL)) for (const to of tos) localEdges.add(`${from}→${to}`)
  const teamEdges = new Set()
  for (const [from, tos] of Object.entries(TEAM)) for (const to of tos) teamEdges.add(`${from}→${to}`)
  assert.deepEqual([...teamEdges].sort(), [...localEdges].sort())
})

test("console view mirror of ALLOWED_MIGRATIONS equals the server table (same status values)", async () => {
  const { ZH } = await import("../public/i18n-zh.mjs")
  const { ALLOWED_MIGRATIONS: VIEW, STATUS_VALUES } = await import("../public/views-ledger.mjs")
  // 线上值为中文词（域语汇），前端镜像表按 zh 表词取值——逐边与服务器表比对。
  const byValue = Object.fromEntries(
    Object.entries({ discuss: "待讨论", design: "待设计", inflight: "在途", closeout: "待核销", closed: "已核销", withdrawn: "已废弃" })
      .map(([k, v]) => [ZH[`me.ledger.status.${k}`], v]),
  )
  for (const [from, tos] of Object.entries(TEAM)) {
    const mirror = VIEW[from] ?? []
    assert.deepEqual(
      [...mirror].map((v) => byValue[v]).sort(),
      [...tos].sort(),
      `frontend mirror of ${from} must equal the server table`,
    )
  }
  assert.deepEqual([...STATUS_VALUES].map((v) => byValue[v]), ["待讨论", "待设计", "在途", "待核销", "已核销", "已废弃"])
})

test("the four newly aligned edges actually pass through updateItem", () => {
  const { db, member, repo } = fixture()
  try {
    // 待讨论 → 在途（建档点火边）
    const a = mkRow(db, member, repo, "a")
    const a2 = updateItem(db, { member, uid: a.uid, input: { status: "在途" } })
    assert.equal(a2.status, "在途")

    // 在途 → 待讨论（退回边）
    const a3 = updateItem(db, { member, uid: a.uid, input: { status: "待讨论" } })
    assert.equal(a3.status, "待讨论")

    // 待核销 → 在途（重开回退边）
    const b = mkRow(db, member, repo, "b")
    updateItem(db, { member, uid: b.uid, input: { status: "在途" } })
    updateItem(db, { member, uid: b.uid, input: { status: "待核销" } })
    const b3 = updateItem(db, { member, uid: b.uid, input: { status: "在途" } })
    assert.equal(b3.status, "在途")

    // 待核销 → 待讨论（退回边）
    updateItem(db, { member, uid: b.uid, input: { status: "待核销" } })
    const b4 = updateItem(db, { member, uid: b.uid, input: { status: "待讨论" } })
    assert.equal(b4.status, "待讨论")
  } finally {
    db.close()
  }
})

test("edges outside the aligned table are still refused with 400", () => {
  const { db, member, repo } = fixture()
  try {
    const row = mkRow(db, member, repo, "x")
    // 待讨论 → 待核销（跨态，不在表内）
    assert.throws(() => updateItem(db, { member, uid: row.uid, input: { status: "待核销" } }), /不在允许迁移表/)
    // 待讨论 → 已核销（跨态）
    assert.throws(() => updateItem(db, { member, uid: row.uid, input: { status: "已核销" } }), /不在允许迁移表/)
  } finally {
    db.close()
  }
})

test("archived states stay terminal", () => {
  const { db, member, repo } = fixture()
  try {
    const row = mkRow(db, member, repo, "y")
    updateItem(db, { member, uid: row.uid, input: { status: "已废弃" } })
    assert.throws(() => updateItem(db, { member, uid: row.uid, input: { status: "待讨论" } }), /已归档/)
  } finally {
    db.close()
  }
})

test("createItem accepts a client uid: same uid upserts, cross-repo is refused", () => {
  const { db, member, repo } = fixture()
  try {
    const uid = "01930000-0000-7000-8000-000000000001"
    // 首推：新建（created=true），uid = 本机 uid（两账关联键）
    const first = createItem(db, { member, input: { uid, repo, title: "同步行", status: "在途" } })
    assert.equal(first.created, true)
    assert.equal(first.row.uid, uid, "the client uid is the row identity")
    assert.equal(first.row.status, "在途")

    // 再推同 uid：upsert（created=false），字段按本机账行更新
    const second = createItem(db, { member, input: { uid, repo, title: "同步行改", status: "待核销" } })
    assert.equal(second.created, false)
    assert.equal(second.row.uid, uid)
    assert.equal(second.row.status, "待核销")
    assert.equal(second.row.title, "同步行改")
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM team_ledger_items").get().n, 1, "same uid must not create a second row")

    // uid 形非法 ⇒ 拒
    assert.throws(() => createItem(db, { member, input: { uid: "not-a-uuid", repo, title: "x" } }), /uid 形非法/)

    // uid 已属别仓 ⇒ 拒（行身份跨仓唯一）
    db.prepare("INSERT INTO projects (address, display_name, created_at) VALUES ('github.com/acme/other', 'other', 'now')").run()
    assert.throws(() => createItem(db, { member, input: { uid, repo: "github.com/acme/other", title: "x" } }), /另一仓/)
  } finally {
    db.close()
  }
})

test("createItem with a client uid routes through the state machine (no raw status write)", () => {
  const { db, member, repo } = fixture()
  try {
    const uid = "01930000-0000-7000-8000-000000000002"
    // 首次上送：建行（created=true）
    const first = createItem(db, { member, input: { uid, repo, title: "同步行", status: "在途" } })
    assert.equal(first.created, true)
    // 同 uid 再推：改同一行（created=false），走迁移表——在途→待核销合法
    const second = createItem(db, { member, input: { uid, repo, title: "同步行", status: "待核销" } })
    assert.equal(second.created, false)
    assert.equal(second.row.status, "待核销")
    // 同 uid 再推非法边（待核销→待设计，不在表内）⇒ 400，不静默落态
    assert.throws(() => createItem(db, { member, input: { uid, repo, title: "同步行", status: "待设计" } }), /不在允许迁移表/)
    // 归档行（已核销）再推 ⇒ 终态门 400，不复活
    createItem(db, { member, input: { uid, repo, title: "同步行", status: "已核销" } })
    assert.throws(() => createItem(db, { member, input: { uid, repo, title: "同步行", status: "待讨论" } }), /已归档/)
  } finally {
    db.close()
  }
})

test("createItem rejects an in-band invalid status instead of silently defaulting", () => {
  const { db, member, repo } = fixture()
  try {
    assert.throws(() => createItem(db, { member, input: { repo, title: "x", status: "bogus" } }), /状态非法/)
    // 缺席才取缺省 待讨论
    const out = createItem(db, { member, input: { repo, title: "x" } })
    assert.equal(out.row.status, "待讨论")
  } finally {
    db.close()
  }
})

test("re-sync keeps an existing row's owner instead of rewriting it to the sync caller", () => {
  const { db, member, repo } = fixture()
  try {
    const uid = "01930000-0000-7000-8000-000000000003"
    // 首建：owner 省略 ⇒ 取调用者（新建语义）
    const first = createItem(db, { member, input: { uid, repo, title: "同步行", status: "在途" } })
    assert.equal(first.row.owner, "boss")
    // 另一名成员把 owner 改成别人
    db.prepare("UPDATE team_ledger_items SET owner = 'alice' WHERE uid = ?").run(uid)
    // 同 uid 重同步（owner 仍省略）⇒ 保留 alice，不改写回同步者
    const again = createItem(db, { member, input: { uid, repo, title: "同步行改", status: "待核销" } })
    assert.equal(again.row.owner, "alice", "an omitted owner on an existing row must keep the current value")
    assert.equal(again.row.title, "同步行改")
  } finally {
    db.close()
  }
})
test("createItem without uid keeps minting a server-side uuid", () => {
  const { db, member, repo } = fixture()
  try {
    const out = createItem(db, { member, input: { repo, title: "控制台建行" } })
    assert.equal(out.created, true)
    assert.match(out.row.uid, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
  } finally {
    db.close()
  }
})
