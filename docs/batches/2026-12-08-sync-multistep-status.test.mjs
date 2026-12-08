/**
 * 2026-12-08-sync-multistep-status.test.mjs — 同步投影直写（批 #201）单元测试。
 *
 * 覆盖 §2 验收判据 1–5：投影直写跨步成功、投影可回退、人工面仍走状态机、别仓仍拒、建行不变。
 *
 * 跑法：node --test docs/batches/2026-12-08-sync-multistep-status.test.mjs
 */
import assert from "node:assert/strict"
import test from "node:test"

const SERVER = new URL("../../thincoder-server/", import.meta.url)
const { openDatabase } = await import(new URL("src/store/db.mjs", SERVER).href)
const { createMember } = await import(new URL("src/accounts/members.mjs", SERVER).href)
const { createProjects } = await import(new URL("src/project/projects.mjs", SERVER).href)
const { createItem, updateItem, closeItem, itemView } = await import(new URL("src/ledger/items.mjs", SERVER).href)

const REPO = "gitee.com/shanghai-xinbo/probe"
const UID = "01a25578-0000-7000-8000-000000000001"

/** 造一套最小环境：内存库 + admin + 已登记仓（两个建面函数都是 async）。 */
async function fixture() {
  const db = openDatabase(":memory:")
  const { member } = await createMember(db, { username: "probe", name: "probe", role: "admin", password: "passw0rd!" })
  await createProjects(db, { member, input: { address: REPO, displayName: "probe" } })
  return { db, member }
}

/** 建一条指定状态的行（投影径，绕开建面恒 待讨论）。 */
function seedRow(db, member, status) {
  const { row } = createItem(db, {
    member,
    input: { uid: UID, repo: REPO, title: "探针行", detail: "正文", status, closedAt: null },
    projection: true,
  })
  return row
}

test("判据 1：团队 在途、本机 已核销 ⇒ 投影一步直写（不再 400）", async () => {
  const { db, member } = await fixture()
  seedRow(db, member, "在途")
  // 这正是报错现场：本机批次收口一次跨两步，团队侧还停在 在途
  const { row, created } = createItem(db, {
    member,
    input: { uid: UID, repo: REPO, title: "探针行", detail: "正文", status: "已核销", closedAt: "2026-12-08T14:00:00.000Z" },
    projection: true,
  })
  assert.equal(created, false, "改的是同一行")
  assert.equal(row.status, "已核销", "直写到位")
  assert.equal(row.closed_at, "2026-12-08T14:00:00.000Z", "closed_at 按投影原值落库")
  db.close()
})

test("判据 2：团队 已核销、本机 在途 ⇒ 投影可回退（跟随源）", async () => {
  const { db, member } = await fixture()
  seedRow(db, member, "已核销")
  const { row } = createItem(db, {
    member,
    input: { uid: UID, repo: REPO, title: "探针行", detail: "正文", status: "在途", closedAt: null },
    projection: true,
  })
  assert.equal(row.status, "在途", "投影跟随源，往回写也照做")
  assert.equal(row.closed_at, null, "非归档态 ⇒ closed_at 清空")
  db.close()
})

test("判据 3：人工面（非投影）做同样跨步迁移 ⇒ 仍 400（门没拆）", async () => {
  const { db, member } = await fixture()
  seedRow(db, member, "在途")
  assert.throws(
    () => createItem(db, { member, input: { uid: UID, repo: REPO, title: "探针行", status: "已核销" } }),
    /非法状态迁移：在途 → 已核销/,
    "控制台 / 端侧人工写仍受迁移表约束",
  )
  db.close()
})

test("判据 3 附带：人工 PATCH 同跨步 ⇒ 仍 400", async () => {
  const { db, member } = await fixture()
  seedRow(db, member, "在途")
  assert.throws(() => updateItem(db, { member, uid: UID, input: { status: "已核销" } }), /非法状态迁移/)
  db.close()
})

test("判据 4：归档行在人工面再动 ⇒ 仍 400；投影则允许", async () => {
  const { db, member } = await fixture()
  seedRow(db, member, "已核销")
  assert.throws(() => updateItem(db, { member, uid: UID, input: { status: "在途" } }), /已归档/)
  assert.throws(() => closeItem(db, { member, uid: UID, input: { status: "已废弃" } }), /已归档/)
  // 投影径照写
  const { row } = createItem(db, {
    member,
    input: { uid: UID, repo: REPO, title: "探针行", detail: "正文", status: "在途" },
    projection: true,
  })
  assert.equal(row.status, "在途", "投影不受终态门拦")
  db.close()
})

test("判据 5：团队无此行 ⇒ 仍单步建行（现行行为不变）", async () => {
  const { db, member } = await fixture()
  const { row, created } = createItem(db, { member, input: { repo: REPO, title: "新行" } })
  assert.equal(created, true)
  assert.equal(row.status, "待讨论", "建面恒 待讨论")
  assert.match(row.uid, /^[0-9a-f-]{36}$/, "uid 自铸")
  db.close()
})

test("投影不伪造仓：uid 属别仓仍拒", async () => {
  const { db, member } = await fixture()
  createProjects(db, { member, input: { address: "gitee.com/other/repo", displayName: "other" } })
  seedRow(db, member, "在途")
  assert.throws(
    () => createItem(db, { member, input: { uid: UID, repo: "gitee.com/other/repo", title: "x", status: "在途" }, projection: true }),
    /已属于另一仓/,
    "行身份跨仓唯一——投影也不改仓",
  )
  db.close()
})

test("投影两侧指纹一轮即相等（closedAt 原值参与）", async () => {
  const { db, member } = await fixture()
  const closedAt = "2026-12-08T14:00:00.000Z"
  const { row } = createItem(db, {
    member,
    input: { uid: UID, repo: REPO, title: "探针行", detail: "正文", status: "已核销", closedAt },
    projection: true,
  })
  const { contentHashOf } = await import(new URL("src/ledger/content-hash.mjs", SERVER).href)
  const expected = contentHashOf({ status: "已核销", title: "探针行", detail: "正文", closedAt })
  assert.equal(itemView(row, { canWrite: true }).contentHash, expected, "落库指纹 = 按投影内容算出的指纹")
  db.close()
})
