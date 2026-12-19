import assert from "node:assert/strict"
import { after, test } from "node:test"
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { repoMarkdownFace } from "../scripts/dist-resource-face.mjs"

const work = mkdtempSync(join(tmpdir(), "desktop-dist-resources-"))
after(() => rmSync(work, { recursive: true, force: true }))

test("资源面递归包含根档与子目录、以相对路径为键、非 Markdown 不入集合", () => {
  mkdirSync(join(work, "prompts", "knowledge", "nested"), { recursive: true })
  mkdirSync(join(work, "knowledge", "guides"), { recursive: true })
  writeFileSync(join(work, "prompts", "root.md"), "root")
  writeFileSync(join(work, "prompts", "knowledge", "nested", "item.md"), "nested")
  writeFileSync(join(work, "prompts", "knowledge", "ignored.txt"), "not markdown")
  writeFileSync(join(work, "knowledge", "guides", "item.md"), "knowledge")

  const prompts = repoMarkdownFace(work, "prompts")
  assert.deepEqual([...prompts.keys()].sort(), ["knowledge/nested/item.md", "root.md"])
  assert.deepEqual([...repoMarkdownFace(work, "knowledge").keys()], ["guides/item.md"])
})

test("摘要随内容变（sha256 锁的是字节，不是路径）", () => {
  mkdirSync(join(work, "hashes"), { recursive: true })
  writeFileSync(join(work, "hashes", "a.md"), "one")
  const first = repoMarkdownFace(work, "hashes").get("a.md")
  writeFileSync(join(work, "hashes", "a.md"), "two")
  const second = repoMarkdownFace(work, "hashes").get("a.md")
  assert.notEqual(first, second)
})

test("当前 core 的三个资源目录都取到递归集合（档数取实读、不作字面）", () => {
  const core = fileURLToPath(new URL("../../thincoder-core", import.meta.url))
  const prompts = repoMarkdownFace(core, "prompts")
  assert.equal(prompts.size > 0, true)
  assert.equal([...prompts.keys()].some((name) => name.startsWith("knowledge/")), true)
  assert.equal(repoMarkdownFace(core, "tool-docs").size > 0, true)
  assert.equal(repoMarkdownFace(core, "knowledge").size > 0, true)
})
