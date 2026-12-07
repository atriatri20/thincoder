/**
 * 2026-12-04-doc-token-multiword.test.mjs — 本批定向单测（随批档走，用完即删）。
 *
 * 锁的行为：`resolveTargetInDb` 第 5 级（文档候选面 `raw_refs.kind='doc-sym'`）在多词
 * query 下逐 token 检索 —— 修前只认整串 `q`，两个分别能命中的 token 拼起来全丢。
 *
 * 复跑（cwd = 仓根）：`node --test docs/batches/2026-12-04-doc-token-multiword.test.mjs`
 */
import { after, test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { removeTempDirBestEffort } from "../../test/teardown.mjs"

const graphDir = mkdtempSync(join(tmpdir(), "mw-graph-"))
const { _setGraphDirForTest, _resetGraphDirForTest, syncGraph } = await import("../../thincoder-core/doc-graph/store.mjs")
_setGraphDirForTest(graphDir)
const { resolveTargetInDb } = await import("../../thincoder-core/doc-graph/target-resolve.mjs")

const fxRoot = mkdtempSync(join(tmpdir(), "mw-fx-"))
after(() => {
  _resetGraphDirForTest()
  removeTempDirBestEffort(graphDir)
  removeTempDirBestEffort(fxRoot)
})

// 夹具：两份文档各在反引号里点名一个不同的 token（第 5 级的唯一检索面）。
mkdirSync(join(fxRoot, "docs/design"), { recursive: true })
writeFileSync(join(fxRoot, "docs/design/ALPHA.md"), "# ALPHA\n\n本档谈 `alpha_token` 的语义。\n")
writeFileSync(join(fxRoot, "docs/design/BETA.md"), "# BETA\n\n本档谈 `beta_token` 的语义。\n")

const { db } = syncGraph(fxRoot, {})
const isProc = () => false

test("多词 query：两个分别能命中的 token 拼起来必须命中（修前返回 missing）", () => {
  const single = resolveTargetInDb(db, "alpha_token", isProc)
  assert.equal(single.kind, "file", `单 token 须命中：${JSON.stringify(single)}`)
  assert.equal(single.matchTier, "doctoken")

  const multi = resolveTargetInDb(db, "alpha_token beta_token", isProc)
  assert.equal(multi.kind, "file", `多词须命中（这是本批修复的缺口）：${JSON.stringify(multi)}`)
  assert.equal(multi.matchTier, "doctoken", "多词命中的 tier 须仍是 doctoken")
})

test("多词 query：另一 token 的命中并入 otherCandidates", () => {
  const multi = resolveTargetInDb(db, "alpha_token beta_token", isProc)
  const paths = [multi.file.path, ...(multi.otherCandidates ?? []).map((c) => c.path)]
  assert.ok(paths.includes("docs/design/ALPHA.md"), `须含 ALPHA：${paths}`)
  assert.ok(paths.includes("docs/design/BETA.md"), `另一 token 的命中须并入候选：${paths}`)
})

test("多词 query：顺序无关", () => {
  const reversed = resolveTargetInDb(db, "beta_token alpha_token", isProc)
  assert.equal(reversed.kind, "file", `顺序颠倒也须命中：${JSON.stringify(reversed)}`)
})

test("单词 query 行为不变：matchTier / file / 候选沿用既有形状", () => {
  const r = resolveTargetInDb(db, "beta_token", isProc)
  assert.equal(r.kind, "file")
  assert.equal(r.matchTier, "doctoken")
  assert.equal(r.file.path, "docs/design/BETA.md")
  assert.equal(r.matchedDocToken?.token, "beta_token")
})

test("单字符 query 仍传原始 q（不经切词后丢空）", () => {
  // `splitQueryTokens` 丢弃长度 < 2 的 token；单字符查询不能被切词分支吃掉行为。
  const r = resolveTargetInDb(db, "x", isProc)
  // 夹具里没有 `x` 这个 token —— 断言的是「不抛、走到 missing 而非崩」，证明单字符路径不变。
  assert.ok(r.kind === "missing" || r.kind === "file", `单字符 query 须正常返回，实得 ${r.kind}`)
})
