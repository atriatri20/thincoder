/**
 * 2026-12-14-vsc-bash-filter.test.mjs — 台账 #244：端侧 `bash` 的 `filter` 不吞终止状态面。
 *
 * 业务入口：用户在 VS Code 会话里让助手跑一条命令、只回传关心的行。命令失败（非零退出 ∥ 超时 ∥
 * 被中止）时，用户与模型都该**当场**看见它失败了。改前 `filter` 把整份含状态位的文本一起交给
 * 行过滤器，于是「命令 `exit 3`、`filter` 只命中 stdout 一行」这条最常见组合把 `(exit code 3)`
 * 连同 stderr 一起吞掉——一次失败的命令被工具卡渲染成成功（失败判据族的输入 = 状态位，
 * `render-core/lib.mjs` 的 `toolFailureStatus` 逐行扫它）。零命中更坏：整份回执塌成一行占位。
 *
 * 判据 = **行为**，不是表达式：给定命令与 filter，断回传文本里该有什么 ∥ 不该有什么 ∥ 状态位
 * 在哪一面。驱动面 = 真 `bashTool.execute`（真起子进程 ∥ 真走 `exec` 回调），不读源码猜行为。
 *
 * visible 出口用 `vscode` 桩（`registerHooks` 把该 specifier 解析到桩模块）驱动——与仓根
 * `test/integration/grep-process-doc-mark.test.mjs` 同技术；本档只测 filter 面，不重复那边的打标判据。
 *
 * 形判据（#244 台账约束 1「位置即形」）：visible 的 timeout/abort 面状态位在**首行**——工具卡
 * 摘要取首个非空行，位置动了就是用户可见面变了，该红。
 *
 * 复跑：`npm test`（本包清单已登记）∥ `node --test test/2026-12-14-vsc-bash-filter.test.mjs`
 */
import assert from "node:assert/strict"
import { test, after } from "node:test"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { registerHooks } from "node:module"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
// 收尾尽力面单源（`docs/core/design/TESTING.md` §4.6）：清理失败不判红整档，但要可见。
import { removeTempDirBestEffort } from "../../test/teardown.mjs"

const scratch = mkdtempSync(join(tmpdir(), "vsc-bash-filter-"))
const proj = join(scratch, "proj")
mkdirSync(proj, { recursive: true })

// 夹具脚本：stdout 两行 ∥ stderr 一行 ∥ 非零退出码——三条判据（命中行 ∥ 滤掉行 ∥ 状态位）共用它。
writeFileSync(join(proj, "emit.mjs"), 'console.log("KEEP me")\nconsole.log("DROP me")\nconsole.error("boom")\nprocess.exit(3)\n')

// `vscode` 桩：`shell.mjs` 顶层 import 它；子进程出口不经它，visible 出口经 `window` 取终端。
const stubPath = join(scratch, "vscode-stub.mjs")
writeFileSync(stubPath, `export const state = { terminal: null }
export const window = {
  get activeTerminal() { return state.terminal },
  get terminals() { return state.terminal ? [state.terminal] : [] },
  createTerminal() { return state.terminal },
  onDidChangeTerminalShellIntegration() { return { dispose() {} } },
}
`)
const stubUrl = pathToFileURL(stubPath).href
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "vscode") return { url: stubUrl, shortCircuit: true }
    return nextResolve(specifier, context)
  },
})
const VSCODE = await import(stubUrl)
const { bashTool } = await import("../src/tools/shell.mjs")

/** 工具 ctx（depth-0 会话面：`cwd` 是命令执行处，`agent.cwd` 是同一锚）。 */
const ctxOf = (cwd, extra = {}) => ({ cwd, agent: { cwd, config: {} }, ...extra })

after(() => removeTempDirBestEffort(scratch))

/** visible 出口的终端桩：`executeCommand` 返回一个**永不产出**的流——timeout 面只能由定时器到点触发。 */
function hangingTerminal() {
  return {
    exitStatus: undefined,
    show() {},
    sendText() {},
    shellIntegration: {
      executeCommand: () => ({
        read() {
          return { [Symbol.asyncIterator]() { return { next: () => new Promise(() => {}) } } }
        },
      }),
    },
  }
}

test("子进程出口：`filter` 只缩窄输出面——命中行留下、其余滤掉、终止状态面永不进过滤器", async () => {
  const ctx = ctxOf(proj)

  // ① 基线（形保真）：无 filter 时三段内容与状态位全在，未被任何裁剪吃掉
  const whole = await bashTool.execute({ command: "node emit.mjs" }, ctx)
  assert.ok(whole.includes("KEEP me"), `无 filter 时 stdout 行在场：${whole}`)
  assert.ok(whole.includes("DROP me"), `无 filter 时第二行也在场：${whole}`)
  assert.ok(whole.includes("boom"), `无 filter 时 stderr 在场：${whole}`)
  assert.ok(whole.includes("(exit code 3)"), `无 filter 时状态位在场：${whole}`)

  // ② 核心判据：filter 只命中一行 ⇒ 那行留下、另两行滤掉，而 `(exit code 3)` 仍在。
  //    改前必红：整份文本进过滤器 ⇒ 状态位与 stderr 一起被吞。
  const kept = await bashTool.execute({ command: "node emit.mjs", filter: "KEEP" }, ctx)
  assert.ok(kept.includes("KEEP me"), `命中行保留：${kept}`)
  assert.ok(!kept.includes("DROP me"), `未命中行走原口径滤掉：${kept}`)
  assert.ok(!kept.includes("boom"), `stderr 未命中同样滤掉：${kept}`)
  assert.ok(kept.includes("(exit code 3)"), `**过滤不得吞掉失败判据**（台账 #244）：${kept}`)

  // ③ 零命中：占位行只是输出面，状态面照旧跟在后面（改前整份塌成一行占位）
  const none = await bashTool.execute({ command: "node emit.mjs", filter: "NO-SUCH-TOKEN" }, ctx)
  assert.match(none, /\(no output lines matched filter/, `零命中给占位行：${none}`)
  assert.ok(none.includes("(exit code 3)"), `零命中也不得吞状态位：${none}`)

  // ④ 空输出 + 失败：**非零退出且零输出** ⇒ 过滤后 body 为空，状态面是唯一留下的那一半。
  //    锁两件事：状态位在场，且**不该冒出零命中占位行**（body 本无内容可滤，报「零命中」
  //    就是在描述一件没发生的事）。守卫点 = `rejoin` 的 `if (!body) return status`：删掉它，
  //    空 body 会走 `applyLineFilter("")` 产出占位行，第二条断言即红。
  writeFileSync(join(proj, "fail-silent.mjs"), 'process.exit(7)\n')
  const silent = await bashTool.execute({ command: "node fail-silent.mjs", filter: "KEEP" }, ctx)
  assert.ok(silent.includes("(exit code 7)"), `空输出 + 失败：状态位不得随空 body 一起丢（#244 评审轮次 1）：${silent}`)
  assert.ok(!silent.includes("no output lines matched"), `空 body 不该报零命中占位行：${silent}`)

  // ⑤ 过滤把输出面滤空、但状态面仍须在场（与 ④ 互补：这条 body 有内容、只是全被滤掉）
  writeFileSync(join(proj, "fail-stderr-only.mjs"), 'console.error("boom")\nprocess.exit(7)\n')
  const filtered = await bashTool.execute({ command: "node fail-stderr-only.mjs", filter: "KEEP" }, ctx)
  assert.ok(filtered.includes("(exit code 7)"), `输出面全滤掉后状态位仍在：${filtered}`)
  assert.ok(!filtered.includes("boom"), `stderr 未命中照样滤掉：${filtered}`)
})

test("子进程出口：成功径的 `(exit code 0)` 在 filter 下同样保留", async () => {
  const ctx = ctxOf(proj)
  writeFileSync(join(proj, "ok.mjs"), 'console.log("KEEP me")\n')
  const out = await bashTool.execute({ command: "node ok.mjs", filter: "KEEP" }, ctx)
  assert.ok(out.includes("KEEP me"), out)
  assert.ok(out.includes("(exit code 0)"), `成功径状态位同样不过滤（口径统一）：${out}`)
})

test("visible 出口：timeout 面的状态位落在首行，且带 filter 时必现", async () => {
  const ctx = ctxOf(proj)
  VSCODE.state.terminal = hangingTerminal()
  const out = await bashTool.execute({ command: "node emit.mjs", terminal: "visible", timeout: 150 }, ctx)
  // 位置即形：超时状态位是首个非空行（工具卡摘要取它）——动位置就是用户可见面变了
  assert.equal(out.split("\n")[0], "(killed: timeout 150ms)", `超时状态位在首行：${out}`)
  assert.ok(out.includes("(killed: timeout 150ms)"), `filter 下超时状态位必现：${out}`)
})

test("visible 出口：abort 面的状态位落在首行，且带 filter 时必现", async () => {
  const ac = new AbortController()
  ac.abort() // 预先中止 ⇒ 中止面在 `ensureIntegratedTerminal` 之后立即 settle
  const ctx = ctxOf(proj, { signal: ac.signal })
  VSCODE.state.terminal = hangingTerminal()
  const out = await bashTool.execute({ command: "node emit.mjs", terminal: "visible", filter: "KEEP" }, ctx)
  assert.equal(out.split("\n")[0], "(killed: user interrupted)", `中止状态位在首行：${out}`)
  assert.ok(out.includes("(killed: user interrupted)"), `filter 下中止状态位必现：${out}`)
})

test("visible 出口：成功径的状态行（terminal 模式无退出码）仍在 filter 之外", async () => {
  const ctx = ctxOf(proj)
  VSCODE.state.terminal = {
    exitStatus: undefined,
    show() {},
    sendText() {},
    shellIntegration: {
      executeCommand: () => ({
        async *read() { yield "KEEP me\n" },
      }),
    },
  }
  const out = await bashTool.execute({ command: "node ok.mjs", terminal: "visible" }, ctx)
  assert.ok(out.includes("KEEP me"), out)
  assert.ok(out.includes("(exit code unavailable in terminal mode)"), `terminal 模式状态行仍在：${out}`)
})