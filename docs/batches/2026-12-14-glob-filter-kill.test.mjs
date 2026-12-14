/**
 * 批内单测（台账 #256）：glob 方言语义三形——
 *   不含 `/` 的模式按文件名任意深度匹配 ∥ 前导 `/` 锚定搜索根 ∥ 含 `/` 的模式锚定全路径。
 * 跟批档走，收口时删除。
 *
 * 锁的是**行为**（隔壁会话报障「误杀命中」的修复面），不断言内部实现。
 * 背景：修订前一切模式都是锚定全路径匹配，裸 `*.mjs` 只命中搜索根顶层——
 * 而工具自身知识档曾以 `'*.mjs'` 为示例，训练了 ripgrep 直觉与实现相反的行为。
 */
import test from "node:test"
import assert from "node:assert/strict"
import { compileGlobMatchers, splitGlobPatterns } from "../../thincoder-core/tools/glob-dialect.mjs"

const mk = (expr, opts) => compileGlobMatchers(splitGlobPatterns(expr), opts ?? {}).test

test("无分隔符模式：按文件名在任意深度匹配（ripgrep/git 惯例）", () => {
  assert.equal(mk("*.mjs")("tools/agent.mjs"), true, "报障症状面：嵌套 .mjs 必须命中")
  assert.equal(mk("*.mjs")("a/b/c/d.mjs"), true, "任意深度")
  assert.equal(mk("*.mjs")("d.mjs"), true, "根级仍命中")
  assert.equal(mk("*.mjs")("tools/agent.ts"), false, "不误纳其他扩展名")
  assert.equal(mk("README.md")("docs/x/README.md"), true, "精确名同为文件名语义")
})

test("含分隔符模式：保持锚定全路径匹配（既有语义零变）", () => {
  assert.equal(mk("docs/*.md")("docs/a.md"), true)
  assert.equal(mk("docs/*.md")("x/docs/a.md"), false, "不得任意深度化")
  assert.equal(mk("**/*.md")("a/b/c.md"), true)
  assert.equal(mk("*.{js,ts}")("x/a.js"), true, "花括号扩展名形")
  assert.equal(mk("*.{js,ts}")("x/a.md"), false)
})

test("前导斜杠模式：锚定搜索根（修静默零命中）", () => {
  assert.equal(mk("/README.md")("README.md"), true, "根级命中")
  assert.equal(mk("/README.md")("docs/README.md"), false, "不下沉")
})

test("排除侧同方言：无分隔符排除按文件名任意深度；前导 `/` 排除锚定搜索根", () => {
  assert.equal(mk("!test/**")("test/a.mjs"), false, "目录段排除不变")
  assert.equal(mk("*.mjs !*.d.mjs")("a/x.d.mjs"), false, "无分隔符排除也任意深度")
  assert.equal(mk("*.mjs !*.d.mjs")("a/x.mjs"), true, "include 侧照常")
  assert.equal(mk("*.md !/dist/**")("dist/a.md"), false, "前导 `/` 排除锚根：根级 dist/ 被排")
  assert.equal(mk("*.md !/dist/**")("src/dist/a.md"), true, "非根级 dist/ 不被排（锚定语义）")
})

test("glob 工具裸词支（bareWord）不回归", () => {
  assert.equal(mk("job_step", { bareWord: true })("sql/batch_job_step_run.sql"), true, "裸词子串匹配")
  assert.equal(mk("**/*.sql !delete", { bareWord: true })("x_delete.sql"), false, "裸词排除")
  assert.equal(mk("**/*.sql !delete", { bareWord: true })("x.sql"), true)
})