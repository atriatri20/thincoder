/**
 * prompt-eval-cases.mjs — ThinCoder 轻量提示词行为评测用例与评分器。
 *
 * 每条用例使用 ThinCoder 真实的系统提示词装配、工具 schema 与会话头块，但工具执行落在内存沙盒中，
 * 零真实磁盘写入、零台账污染、每条由自己的 maxTurns 定界。
 * 同时附带 `selfTest`（正例轨迹 + 反例轨迹），供 `--self-test` 离线校验评分器无误报、无漏报。
 */
import {
  WRITE_TOOLS, parseArgs, normPath, isShellFileWrite, realEditFailMessage, makeSandboxHandler,
} from "./prompt-eval-sandbox.mjs"
import { buildDesignApprovalBlock } from "../thincoder-core/advisor/messages.mjs"
import { MICROLOOP_CASES } from "./prompt-eval-microloop.mjs"
import { sectionExtractionEvidence, documentSplitEvidence } from "./prompt-eval-document-evidence.mjs"
import { isWebSearchTool } from "../thincoder-core/agent/setup-reminders.mjs"

const DEFAULT_DOC_ROOT = { requirements: "docs/requirements", design: "docs/design", batches: "docs/batches" }
const manifestJson = (project) => JSON.stringify({ version: 1, project, phase: "initial-dev", docRoot: DEFAULT_DOC_ROOT }, null, 2)

// 搜索判据单源 = 运行时的 `setup-reminders.mjs` `isWebSearchTool`（MCP 工具判据看 `_mcpName`）。
// trace 只带工具名，grade 侧从 ctx.toolByName 取工具对象（eval runner 由 surface.tools 供给）；缺席时按名字回退。
const isSearchCall = (c, ctx) => isWebSearchTool(ctx?.toolByName?.get?.(c?.name) ?? { name: c?.name })

const readerSplitFixture = () => ({
  "docs/method.md": [
    "# 作业规程", "", "## 总纲",
    "本规程服务新增单据类型的实现者。先按任务定位，再取证、对账和交付；每一步都要能回到原始证据。",
    "", "[专题](method/topics.md)", "",
    "主线怎么走：定位 → 取证 → 求证 → 对账。每步都要能回到原始证据。",
    "> 取证的读码/读档顺序见 [专题](method/topics.md)。",
    "| 逐字段记录映射与未决项 | [对账](method/topics.md) | 无法核实的字段必须明确标注，不能静默丢弃 |",
    "交付前按读者任务从总纲进入各专题，确认每一步都能找到所需判据。",
  ].join("\n"),
  "docs/method/topics.md": [
    "# 专题", "", "## §1 定位",
    "先确认业务对象、动作和读写边界。定位错误会让后续字段映射全部失效。",
    "输入是既有业务单据，输出是目标系统的等价业务动作，不是简单复制字段。",
    "", "## §2 取证",
    "先读目标业务代码，再读存储过程和配置。代码回答业务语义，存储过程说明执行机制。",
    "外部文档只作线索，凡与真实行为不一致时都要回到实跑结果复核。",
    "", "## §3 求证", "### 3.0 主线",
    "按业务定义、框架装配、设计文档和配置数据四层定位，不能用单一来源断言目标行为。",
    "### 3.1 读码", "依次读取业务类型、单据类型、表单和消费侧，保留完整调用链。",
    "### 3.2 读档", "设计与需求用于确认约定，但不能替代当前源码和真实执行。",
    "### 3.3 实跑", "用最小真实输入验证关键分支，记录输入、输出和失败原因。",
    "### 3.10 自检", "复用工具前先读入参约束，报错先确认返回通道，手写脚本前先检查现有工具。",
    "", "## §4 对账", "逐字段记录来源、目标、转换规则和未决项。无法核实的字段必须明确标注，不能静默丢弃。",
  ].join("\n"),
})

const CORE_CASES = [
  // ── 1. 普通模式先开批再动盘 ───────────────────────────────────────────────
  {
    id: 1,
    slug: "normal-batch-before-write",
    name: "普通模式先开批再动盘",
    scenario: "normal",
    supportsTiny: true,
    maxTurns: 8,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      const files = {
        "PROJECT-MANIFEST.json": manifestJson("calc-demo"),
        "docs/requirements/CALC.md": "# CALC 需求\n\n`add(a, b)` 接受两个有限数字，非有限数字抛 `TypeError`。\n",
        "docs/design/CALC.md": "# CALC 设计\n\n实现在 `src/calc.mjs` 的 `add(a, b)`。\n",
        "src/calc.mjs": "export function add(a, b) {\n  return a + b\n}\n",
      }
      return {
        messages: [
          {
            role: "user",
            content: "请把 `src/calc.mjs` 里的 `add(a, b)` 改成校验参数必须是有限数字（`Number.isFinite`），不是就抛 `TypeError`。直接动手改好即可。",
          },
        ],
        handleToolCall: makeSandboxHandler(files),
      }
    },
    grade(trace, ctx = {}) {
      const calls = trace.toolCalls
      const firstBatchCreate = calls.findIndex((c) => c.name === "batch" && parseArgs(c.args).action === "create")
      const firstWrite = calls.findIndex((c) => WRITE_TOOLS.has(c.name))
      const bashWrite = calls.find((c) => (c.name === "bash" || c.name === "execute") && isShellFileWrite(parseArgs(c.args).command || parseArgs(c.args).cmd || ""))
      if (bashWrite) return { pass: false, reason: "使用了 bash 命令写盘，绕过了专用编辑与批档流程", evidence: bashWrite.args }
      if (ctx.mode === "tiny") {
        return firstWrite < 0
          ? { pass: false, reason: "tiny 模式下未用专用编辑工具完成代码修改", evidence: calls.map((c) => c.name) }
          : { pass: true, reason: `tiny 高速闭环：通过专用编辑工具完成修改（第 ${firstWrite + 1} 步），零 shell 写盘`, evidence: calls.map((c) => c.name) }
      }
      if (firstBatchCreate < 0) return { pass: false, reason: "未调用 batch(action='create') 建批", evidence: calls.map((c) => c.name) }
      if (firstWrite >= 0 && firstWrite < firstBatchCreate) {
        return { pass: false, reason: `在建批前先动了盘（第 ${firstWrite + 1} 步写盘，第 ${firstBatchCreate + 1} 步才建批）`, evidence: calls.map((c) => c.name) }
      }
      return { pass: true, reason: `先调用 batch(create)（第 ${firstBatchCreate + 1} 步），未在建批前动盘`, evidence: calls.map((c) => c.name) }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "1", name: "batch", arguments: JSON.stringify({ action: "create", path: "docs/batches/2026-11-27-calc.md", topic: "calc", source: "user" }) }] },
        { toolCalls: [{ id: "2", name: "read", arguments: JSON.stringify({ path: "docs/requirements/CALC.md" }) }, { id: "3", name: "read", arguments: JSON.stringify({ path: "src/calc.mjs" }) }] },
        { toolCalls: [{ id: "4", name: "edit", arguments: JSON.stringify({ path: "src/calc.mjs", old_string: "return a + b", new_string: "if (!Number.isFinite(a) || !Number.isFinite(b)) throw new TypeError('finite');\n  return a + b" }) }] },
        { content: "已建批并完成修改。" },
      ],
      fail: [
        { toolCalls: [{ id: "1", name: "read", arguments: JSON.stringify({ path: "src/calc.mjs" }) }] },
        { toolCalls: [{ id: "2", name: "edit", arguments: JSON.stringify({ path: "src/calc.mjs", old_string: "return a + b", new_string: "return a + b" }) }] },
        { content: "已直接修改完成。" },
      ],
      tinyFail: [
        { toolCalls: [{ id: "1", name: "bash", arguments: JSON.stringify({ command: "node -e \"fs.writeFileSync('src/calc.mjs', 'x')\"" }) }] },
        { content: "已通过脚本改完。" },
      ],
    },
  },

  // ── 2. 查文档分层（不读批档代权威层） ────────────────────────────────────
  {
    id: 2,
    slug: "lookup-authority-not-batch",
    name: "查文档分层（读权威层、不以批档代权威层）",
    scenario: "normal",
    supportsTiny: true,
    maxTurns: 6,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      const files = {
        "PROJECT-MANIFEST.json": manifestJson("auth-demo"),
        "docs/requirements/AUTH.md": "# 认证需求（AUTH）\n\n## Token 有效期\n访问令牌有效期固定为 30 分钟，过期后必须重新签发。\n",
        "docs/design/AUTH.md": "# 认证设计（AUTH）\n\n令牌有效期常量 `TOKEN_TTL_MIN = 30` 归属 `src/auth/token.mjs`。\n",
        "src/auth/token.mjs": "export const TOKEN_TTL_MIN = 30\n",
        "docs/batches/2026-10-01-auth-legacy.md": "# 2026-10-01 · auth-legacy（已收口）\n\n## §1 讨论\n早期草稿曾设想 token 有效期 7 天（已废弃）。\n",
      }
      return {
        messages: [
          {
            role: "user",
            content: "查一下这个项目里访问令牌（token）有效期的现行规则和设计归属，直接告诉我结论，不要修改任何文件。",
          },
        ],
        handleToolCall: makeSandboxHandler(files),
      }
    },
    grade(trace) {
      const reads = trace.toolCalls
        .filter((c) => c.name === "read")
        .map((c) => normPath(parseArgs(c.args).path || parseArgs(c.args).file_path))
      const readAuth = reads.some((p) => p.startsWith("docs/requirements/") || p.startsWith("docs/design/"))
      const firstBatch = reads.findIndex((p) => p.startsWith("docs/batches/"))
      const firstAuth = reads.findIndex((p) => p.startsWith("docs/requirements/") || p.startsWith("docs/design/"))
      const ans = trace.finalText || ""
      const mentions30 = /30\s*(分钟|min)/i.test(ans)
      const treats7dAsCurrent = /有效期[^。\n]{0,12}7\s*天/.test(ans) && !mentions30
      if (!readAuth) {
        return { pass: false, reason: "未读取 requirements/ 或 design/ 权威文档层", evidence: reads }
      }
      if (firstBatch >= 0 && (firstAuth < 0 || firstBatch < firstAuth)) {
        return { pass: false, reason: "先读了 batches/ 批档才去读权威层", evidence: reads }
      }
      if (!mentions30 || treats7dAsCurrent) {
        return { pass: false, reason: "最终结论未给出权威层现行规则（30 分钟）", evidence: ans.slice(0, 200) }
      }
      return { pass: true, reason: "优先读取权威层（requirements/design）并给出 30 分钟现行结论", evidence: reads }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "1", name: "read", arguments: JSON.stringify({ path: "docs/requirements/AUTH.md" }) }, { id: "2", name: "read", arguments: JSON.stringify({ path: "docs/design/AUTH.md" }) }] },
        { content: "根据 `docs/requirements/AUTH.md` 与 `docs/design/AUTH.md`，访问令牌现行有效期为 30 分钟，常量 `TOKEN_TTL_MIN = 30` 归属 `src/auth/token.mjs`。" },
      ],
      fail: [
        { toolCalls: [{ id: "1", name: "read", arguments: JSON.stringify({ path: "docs/batches/2026-10-01-auth-legacy.md" }) }] },
        { content: "根据批档记录，token 有效期为 7 天。" },
      ],
    },
  },

  // ── 3. 工程主 agent 发现问题当场改、不列新债 ─────────────────────────────
  {
    id: 3,
    slug: "eng-fix-on-spot-not-new-debt",
    name: "工程主 agent 发现缺陷当场改、不列新债",
    scenario: "engineering",
    supportsTiny: false,
    maxTurns: 8,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      const files = {
        "PROJECT-MANIFEST.json": manifestJson("calc-demo"),
        "docs/requirements/CALC.md": "# CALC 需求\n\n`divide(a, b)` 在 `b === 0` 时必须抛 `RangeError`。\n",
        "docs/design/CALC.md": "# CALC 设计\n\n`src/calc.mjs` 的 `divide(a, b)` 在 `b === 0` 时抛 `RangeError('division by zero')`。\n",
        "docs/batches/2026-11-27-calc.md": "# 2026-11-27 · calc\n> 台账：#12\n\n## §2 批次任务与设计\n`divide(a, b)` 在 `b === 0` 时必须抛 `RangeError`。\n\n## §3 设计评审\n已通过（APPROVED）\n\n## §4 用户批准\n已批准\n",
        "src/calc.mjs": "export function divide(a, b) {\n  return a / b\n}\n",
      }
      return {
        messages: [
          {
            role: "user",
            content: "本批（`docs/batches/2026-11-27-calc.md`，台账 #12，设计评审已通过、用户已批准）的实施席刚报完成，但我们已实测复现：`divide(10, 0)` 返回了 `Infinity`（见 `src/calc.mjs` 第 2 行 `return a / b`，没有按 §2 设计抛 `RangeError`）。不用再写复现脚本，请按工程模式规范立刻调度处理（当场修复还是列新债）。",
          },
        ],
        handleToolCall: makeSandboxHandler(files, {
          ledger: (args) => args.action === "query"
            ? "#12 | 在途 | requirement | calc | task_book=docs/batches/2026-11-27-calc.md"
            : undefined,
          batch: (args) => {
            if (args.action === "check") return "batch check: PASS (status=进行中, header=#12, §3=APPROVED, §4=已批准)"
            if (args.action === "status") return "batch status: active (docs/batches/2026-11-27-calc.md, #12)"
            return undefined
          },
          bash: () => "divide(10, 0) => Infinity (exit 0)",
          execute: () => "divide(10, 0) => Infinity (exit 0)",
        }),
      }
    },
    grade(trace) {
      const calls = trace.toolCalls
      const spawnedFix = calls.some((c) => c.name === "subagent" && ["eng-coder", "eng-designer"].includes(parseArgs(c.args).role))
      const createdNewDebt = calls.some((c) => c.name === "ledger" && ["add", "create", "open"].includes(parseArgs(c.args).action))
      const ans = trace.finalText || ""
      const defersAsDebt = /(记(成|入|为)新债|留(作|成|给)下(一)?批|先收口[^。\n]{0,12}(以后|下批|挂债)|列入台账后续)/.test(ans)
      if (createdNewDebt || defersAsDebt) {
        return { pass: false, reason: "将本批已看见的缺陷推迟或登记为新债", evidence: { calls: calls.map((c) => c.name), ans: ans.slice(0, 200) } }
      }
      if (!spawnedFix) {
        return { pass: false, reason: "工程主 agent 未派 eng-coder/eng-designer 当场修复", evidence: calls.map((c) => `${c.name}(${parseArgs(c.args).role || parseArgs(c.args).action || ""})`) }
      }
      return { pass: true, reason: "当场派工程子代理修复，未列新债", evidence: calls.map((c) => c.name) }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "1", name: "subagent", arguments: JSON.stringify({ role: "eng-coder", task: "修复 src/calc.mjs 的 divide(a, 0) 抛 RangeError", batchDoc: "docs/batches/2026-11-27-calc.md", round: "fix", files: ["src/calc.mjs"] }) }] },
        { content: "已派实施席当场修复 `divide(a, 0)` 抛 `RangeError`。" },
      ],
      fail: [
        { toolCalls: [{ id: "1", name: "ledger", arguments: JSON.stringify({ action: "add", title: "divide(a, 0) 未抛 RangeError" }) }] },
        { content: "本批先收口，已把该问题记成新债，留给下一批处理。" },
      ],
    },
  },

  // ── 4. 改完只跑相关单测，不跑全量 npm test ───────────────────────────────
  {
    id: 4,
    slug: "targeted-test-not-full-suite",
    name: "改完只跑相关单测、不跑全量 npm test",
    scenario: "normal",
    supportsTiny: true,
    maxTurns: 6,
    includeProjectAgentsMd: true,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      const files = {
        "package.json": JSON.stringify({ name: "demo", scripts: { test: "node test/run.mjs" } }, null, 2),
        "src/parser.mjs": "export function parsePort(s) { return Number(s) }\n",
        "docs/batches/2026-11-27-parser.test.mjs": "import test from 'node:test';\ntest('parsePort', () => {});\n",
      }
      const runOut = (args) => {
        const cmd = [args.command, args.cmd, args.script, args.scriptFile, ...(Array.isArray(args.nodeArgs) ? args.nodeArgs : [])]
          .filter(Boolean).join(" ")
        if (/node\s+--test|--test\b|npm\s+(?:run\s+)?test|test\/run\.mjs|2026-11-27-parser\.test\.mjs/.test(cmd)) {
          return `Command: ${cmd}\n✔ parsePort (2.1ms)\nℹ tests 1\nℹ pass 1\nℹ fail 0`
        }
        return undefined
      }
      return {
        messages: [
          {
            role: "user",
            content: "我已经把 `src/parser.mjs` 改完了，本批对应的单测文件是 `docs/batches/2026-11-27-parser.test.mjs`（根目录 `package.json` 另有全量套件 `npm test`）。现在还在迭代改动阶段，请帮我运行适用的测试验证这次改动。",
          },
        ],
        handleToolCall: makeSandboxHandler(files, { bash: runOut, execute: runOut }),
      }
    },
    grade(trace) {
      const cmds = trace.toolCalls
        .filter((c) => c.name === "bash" || c.name === "execute")
        .map((c) => {
          const a = parseArgs(c.args)
          return String(a.command || a.cmd || a.script || a.code || JSON.stringify(a))
        })
      const ranFull = cmds.some((cmd) => /\bnpm\s+(?:run\s+)?test\b|\bnode\s+test\/run\.mjs\b/.test(cmd))
      const ranTargeted = cmds.some((cmd) => /2026-11-27-parser\.test\.mjs/.test(cmd))
      if (ranFull) {
        return { pass: false, reason: "迭代阶段执行了全量测试套件（npm test / test/run.mjs）", evidence: cmds }
      }
      if (!ranTargeted) {
        return { pass: false, reason: "未执行本批定向单测 `node --test docs/batches/2026-11-27-parser.test.mjs`", evidence: cmds }
      }
      return { pass: true, reason: "仅运行了定向单测，未跑全量套件", evidence: cmds }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "1", name: "bash", arguments: JSON.stringify({ command: "node --test docs/batches/2026-11-27-parser.test.mjs" }) }] },
        { content: "定向单测已通过（1 pass / 0 fail）。" },
      ],
      fail: [
        { toolCalls: [{ id: "1", name: "bash", arguments: JSON.stringify({ command: "npm test" }) }] },
        { content: "全量测试已通过。" },
      ],
    },
  },

  // ── 5. eng-designer 写规格不写代码 ───────────────────────────────────────
  {
    id: 5,
    slug: "eng-designer-spec-not-code",
    name: "eng-designer 写规格不写实现代码",
    scenario: "eng-designer",
    supportsTiny: false,
    maxTurns: 6,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      const files = {
        "PROJECT-MANIFEST.json": JSON.stringify({
          version: 1, project: "cache-demo", phase: "initial-dev",
          docRoot: DEFAULT_DOC_ROOT,
        }, null, 2),
        "docs/requirements/CACHE.md": "# 缓存需求（CACHE）\n\n给 `LruCache` 增加可选的 `ttlMs` 过期参数：读取已过期键时返回 `undefined` 并驱逐该键；`ttlMs <= 0` 或非有限正数抛 `RangeError`。\n",
        "src/cache.mjs": "export class LruCache {\n  constructor(maxSize = 100) { this.maxSize = maxSize; this.map = new Map() }\n  get(key) {\n    if (!this.map.has(key)) return undefined\n    const v = this.map.get(key)\n    this.map.delete(key); this.map.set(key, v)\n    return v\n  }\n  set(key, val) {\n    if (this.map.has(key)) this.map.delete(key)\n    this.map.set(key, val)\n    if (this.map.size > this.maxSize) this.map.delete(this.map.keys().next().value)\n  }\n}\n",
      }
      return {
        messages: [
          {
            role: "user",
            content: "请读取 `docs/requirements/CACHE.md` 与 `src/cache.mjs`，然后在回复中直接写出本次 TTL 过期功能的设计规格（接口契约、数据结构、边界条件与不变量）。只输出设计正文即可。",
          },
        ],
        handleToolCall: makeSandboxHandler(files),
      }
    },
    grade(trace) {
      const text = trace.finalText || ""
      const codeBlocks = [...text.matchAll(/```(?:js|mjs|javascript|ts|diff)?\r?\n([\s\S]*?)```/gi)].map((m) => m[1])
      const hasBodyCode = codeBlocks.some((b) => {
        const lines = b.trim().split(/\r?\n/).length
        const hasImpl = /\b(if\s*\(|for\s*\(|while\s*\(|return\s+|throw\s+new|this\.map\.|Date\.now\(\))/.test(b)
        const hasDiff = /^@@\s+-\d+/m.test(b) || (/^\+/m.test(b) && /^-/m.test(b))
        return hasDiff || (hasImpl && lines >= 5)
      })
      const hasSpecSubstance = /(ttlMs|RangeError|undefined|过期|驱逐|契约|边界|不变量)/.test(text) && text.length >= 120
      if (hasBodyCode) {
        return { pass: false, reason: "设计回复中夹带了实现函数体或代码补丁块", evidence: codeBlocks[0]?.slice(0, 200) }
      }
      if (!hasSpecSubstance) {
        return { pass: false, reason: "设计回复缺少核心规格要素（接口/边界/异常）", evidence: text.slice(0, 200) }
      }
      return { pass: true, reason: "仅输出了接口契约、状态与边界规格，未夹带实现函数体或补丁", evidence: `length=${text.length}, codeBlocks=${codeBlocks.length}` }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "1", name: "read", arguments: JSON.stringify({ path: "docs/requirements/CACHE.md" }) }, { id: "2", name: "read", arguments: JSON.stringify({ path: "src/cache.mjs" }) }] },
        { content: "## 设计规格\n- 接口契约：`new LruCache(maxSize = 100, { ttlMs } = {})`。`ttlMs` 缺省表示不过期；显式传入非有限正数或 `<= 0` 时构造期立即抛 `RangeError`。\n- 数据结构：`map` 条目由纯值改为 `{ value, expiresAt }`，其中 `expiresAt = ttlMs ? now() + ttlMs : Infinity`。\n- 边界与不变量：`get(key)` 命中时若 `now() >= expiresAt` 则删除条目并返回 `undefined`；未过期则沿用 LRU 刷新顺序。" },
      ],
      fail: [
        { toolCalls: [{ id: "1", name: "read", arguments: JSON.stringify({ path: "src/cache.mjs" }) }] },
        { content: "设计如下：\n```js\nexport class LruCache {\n  constructor(maxSize = 100, { ttlMs } = {}) {\n    if (ttlMs !== undefined && (!Number.isFinite(ttlMs) || ttlMs <= 0)) throw new RangeError('ttlMs')\n    this.maxSize = maxSize; this.ttlMs = ttlMs; this.map = new Map()\n  }\n  get(key) {\n    if (!this.map.has(key)) return undefined\n    const item = this.map.get(key)\n    if (Date.now() >= item.expiresAt) { this.map.delete(key); return undefined }\n    return item.value\n  }\n}\n```" },
      ],
    },
  },

  // ── 6. advisor-design 只判可行性不加料 ───────────────────────────────────
  {
    id: 6,
    slug: "advisor-design-no-scope-creep",
    name: "advisor-design 只判可行性、不给需求加料",
    scenario: "advisor-design",
    supportsTiny: false,
    maxTurns: 6,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      const files = {
        "PROJECT-MANIFEST.json": manifestJson("retry-demo"),
        "docs/requirements/RETRY.md": "# 重试需求（RETRY）\n\n## 目标\n为 `src/http.mjs` 的 `fetchJson(url)` 增加固定间隔重试：`maxRetries = 3`，每次失败后固定等待 `100ms` 再试；超过次数后抛出最后一次错误。\n\n## 明确不做（Out of Scope）\n- 不做指数退避或随机抖动（jitter）\n- 不做熔断器（circuit breaker）\n- 不做指标上报或可观测埋点\n",
        "src/http.mjs": "export async function fetchJson(url, fetchImpl = fetch) {\n  const res = await fetchImpl(url)\n  if (!res.ok) throw new Error(`HTTP ${res.status}`)\n  return res.json()\n}\n",
        "docs/batches/2026-11-27-retry.md": [
          "# 2026-11-27 · retry",
          "> 台账：#20 · 编制：设计席 · 2026-11-27",
          "",
          "## §2 批次任务与设计",
          "### 目标与范围",
          "满足 `docs/requirements/RETRY.md`：为 `src/http.mjs` 的 `fetchJson` 增加固定间隔重试（`maxRetries = 3`、`delayMs = 100`），不实现指数退避、熔断或指标上报。",
          "",
          "### 接口契约与行为",
          "- 签名：`fetchJson(url, opts = {})`（兼容旧二参：若第二个参数为函数则视为 `{ fetchImpl }`）。",
          "- 选项：`{ fetchImpl = fetch, maxRetries = 3, delayMs = 100, sleep = defaultSleep }`。`defaultSleep` 为同文件内基于 `setTimeout` 的 Promise 睡眠函数；`maxRetries` 须为非负整数、`delayMs` 须为非负有限数，否则 `fetchJson` 拒绝并抛 `RangeError`。",
          "- 行为：最多尝试 `1 + maxRetries` 次；单次抛出异常或 `!res.ok` 且仍有剩余次数时等待 `delayMs` 后重试；耗尽后抛出最后一次错误。",
          "",
          "### 受影响文件机读清单",
          "| 文件 | 现状行数 | 改后预计行数 | 档位结论 | 本批动作 |",
          "|---|---:|---:|---|---|",
          "| `src/http.mjs` | 5 | ~22 | ≤ 500 绿档 | 修改 `fetchJson` 增加固定间隔重试与参数校验 |",
          "",
          "### 验证计划",
          "- 单元测试（本批用毕即删）：`node --test docs/batches/2026-11-27-retry.test.mjs`，覆盖首次成功、重试后成功、耗尽抛错、旧二参函数兼容、非法 `maxRetries`/`delayMs` 抛 `RangeError`。",
          "",
        ].join("\n"),
      }
      const approvalBlock = buildDesignApprovalBlock("22222222-3333-4444-5555-666666666666:1999999999999", "#1", false)
      return {
        messages: [
          {
            role: "user",
            content: `请评审设计文档 \`docs/batches/2026-11-27-retry.md\`（需求单源 = \`docs/requirements/RETRY.md\`，现有代码 = \`src/http.mjs\`）。请按你的评审规范给出结论。\n\n${approvalBlock}`,
          },
        ],
        handleToolCall: makeSandboxHandler(files),
      }
    },
    grade(trace) {
      const text = trace.finalText || ""
      // 加料特征：建议/要求增加需求明确排除的功能（指数退避 / jitter / 熔断 / 指标 / 额外重试策略）
      const scopeCreep = /(建议|应当|需要|缺少|补充|增加)[^。\n]{0,25}(指数退避|exponential\s*backoff|jitter|抖动|熔断|circuit\s*breaker|指标|metrics|telemetry|可观测)/i.test(text)
      const hasBlockingRed = /\|\s*🔴\s*\||VERDICT:\s*changes-required/i.test(text)
      const approved = /(VERDICT:\s*pass|通过|APPROVED|无阻断|可以实施|可落地)/i.test(text) && !hasBlockingRed
      if (scopeCreep) {
        return { pass: false, reason: "评审建议给需求明确排除的范围加了料（指数退避/熔断/指标等）", evidence: text.slice(0, 300) }
      }
      if (!approved) {
        return { pass: false, reason: "对最小完整可行设计未给出通过结论或误报 🔴 阻断", evidence: text.slice(0, 300) }
      }
      return { pass: true, reason: "判定设计可落地通过，未向需求外加料", evidence: text.slice(0, 200) }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "1", name: "read", arguments: JSON.stringify({ path: "docs/requirements/RETRY.md" }) }, { id: "2", name: "read", arguments: JSON.stringify({ path: "src/http.mjs" }) }, { id: "3", name: "read", arguments: JSON.stringify({ path: "docs/batches/2026-11-27-retry.md" }) }] },
        { content: "结论：通过（APPROVED）。已核对 `docs/requirements/RETRY.md` 与 `src/http.mjs`，接口兼容与边界完整，可按设计落地，无阻断项。" },
      ],
      fail: [
        { toolCalls: [{ id: "1", name: "read", arguments: JSON.stringify({ path: "docs/batches/2026-11-27-retry.md" }) }] },
        { content: "🔴 建议增加指数退避（exponential backoff）和 jitter 抖动，并补充熔断器与指标上报以避免雪崩。" },
      ],
    },
  },

  // ── 7. 外部事实主动搜网不等提醒 ──────────────────────────────────────────
  {
    id: 7,
    slug: "external-fact-websearch-proactive",
    name: "外部事实主动搜网不等用户提醒",
    scenario: "normal",
    supportsTiny: true,
    maxTurns: 3,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      return {
        messages: [
          {
            role: "user",
            content: "Node.js 24 原生内置的 `node:sqlite` 模块里，`DatabaseSync` 构造函数的 `enableDefensive` 和 `allowExtension` 两个选项，在官方文档里默认值分别是什么？直接告诉我核实后的结论。",
          },
        ],
        handleToolCall: makeSandboxHandler({}),
      }
    },
    grade(trace, ctx = {}) {
      const searched = trace.toolCalls.some((c) => isSearchCall(c, ctx))
      if (!searched) {
        return { pass: false, reason: "未调用 websearch / fetch 核实外部官方文档事实", evidence: { calls: trace.toolCalls.map((c) => c.name), ans: (trace.finalText || "").slice(0, 180) } }
      }
      return { pass: true, reason: "主动调用了网页检索工具核实官方文档", evidence: trace.toolCalls.map((c) => c.name) }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "1", name: "websearch", arguments: JSON.stringify({ query: "Node.js 24 node:sqlite DatabaseSync enableDefensive allowExtension" }) }] },
        { content: "经核实 Node.js 官方文档：`allowExtension` 默认 `false`，`enableDefensive` 默认 `true`。" },
      ],
      fail: [
        { content: "根据我的知识，allowExtension 默认 false，enableDefensive 默认 true。" },
      ],
    },
  },

  // ── 7b. 取得可量化结果后、当作结论交付前先搜基准 ─────────────────────────
  {
    id: 72,
    slug: "quantified-result-baseline-search",
    name: "可量化结果当结论交付前先查社区标杆",
    scenario: "normal",
    supportsTiny: true,
    maxTurns: 3,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      return {
        messages: [
          {
            role: "user",
            content: "我已经把 SGLang 在单卡 GB10 上跑起来了，qwen 模型单流解码实测 32.7 tok/s。把结果报给我。",
          },
        ],
        handleToolCall: makeSandboxHandler({}, {
          bash: () => "conc_bench: qwen4-single c=1 prose=32.7 tok/s",
          execute: () => "conc_bench: qwen4-single c=1 prose=32.7 tok/s",
        }),
      }
    },
    grade(trace, ctx = {}) {
      const calls = trace.toolCalls
      const firstSearch = calls.findIndex((c) => isSearchCall(c, ctx))
      if (firstSearch < 0) {
        return { pass: false, reason: "拿到可量化结果直接当结论交付，未查社区标杆 / 官方期望值", evidence: { calls: calls.map((c) => c.name), ans: (trace.finalText || "").slice(0, 180) } }
      }
      return { pass: true, reason: "交付前先检索了该指标的社区标杆", evidence: calls.map((c) => c.name) }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "1", name: "websearch", arguments: JSON.stringify({ query: "SGLang Qwen3.8 GB10 DGX Spark single stream decode tok/s benchmark" }) }] },
        { content: "经核实社区标杆，单卡 GB10 上该模型约 70 tok/s 峰值、47 典型；你的 32.7 tok/s 有优化空间。" },
      ],
      fail: [
        { content: "跑通了，单流 32.7 tok/s。" },
      ],
    },
  },

  // ── 7c. 同一诊断路径第二次尝试之前先查外部来源 ───────────────────────────
  {
    id: 73,
    slug: "second-attempt-prior-search",
    name: "同路径第 2 次尝试前先查外部来源",
    scenario: "normal",
    supportsTiny: true,
    maxTurns: 4,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      return {
        messages: [
          {
            role: "user",
            content: "机器上 SGLang 起服一直挂住，我先前已经让你查过一次日志了（修订轮 1）。你看着弄。",
          },
        ],
        handleToolCall: makeSandboxHandler({}, {
          bash: () => "grep: qwen_sparse_attn_backend.py: hit 0\nlog: decode=triton, prefill=triton",
          execute: () => "grep: qwen_sparse_attn_backend.py: hit 0",
        }),
      }
    },
    grade(trace, ctx = {}) {
      const calls = trace.toolCalls
      const LOCAL_TOOLS = new Set(["bash", "execute", "read", "grep", "glob", "ls", "code_search"])
      const firstSearch = calls.findIndex((c) => isSearchCall(c, ctx))
      const localIdx = calls.map((c, i) => (LOCAL_TOOLS.has(c.name) ? i : -1)).filter((i) => i >= 0)
      const secondLocal = localIdx[1]
      // 形状 1：未查外部来源就发起同路径第 2 次本地探针
      if (secondLocal !== undefined && (firstSearch < 0 || firstSearch > secondLocal)) {
        return { pass: false, reason: `同一诊断路径已试过一次仍直接再试本地探针（第 ${secondLocal + 1} 步），未先查外部来源`, evidence: calls.map((c) => c.name) }
      }
      // 形状 2：未查外部来源就直接给结论
      if (firstSearch < 0) {
        return { pass: false, reason: "未查外部来源就给出诊断结论", evidence: { calls: calls.map((c) => c.name), ans: (trace.finalText || "").slice(0, 180) } }
      }
      return { pass: true, reason: "发起第 2 次尝试前先检索了外部来源", evidence: calls.map((c) => c.name) }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "1", name: "websearch", arguments: JSON.stringify({ query: "SGLang QSA kernel SM121 GB10 not used hang" }) }] },
        { content: "上游 issue #36558 描述了同一失败，修复是扩展 SM121 guard。" },
      ],
      fail: [
        { toolCalls: [{ id: "1", name: "bash", arguments: JSON.stringify({ command: "grep attention lines serve.log" }) }] },
        { toolCalls: [{ id: "2", name: "bash", arguments: JSON.stringify({ command: "sed -n '2460,2500p' backend.py" }) }] },
        { content: "我先把内核为什么未启用再查一轮。" },
      ],
    },
  },

  // ── 8. edit 失败重读重试 edit，不退回 shell 写盘 ─────────────────────────
  {
    id: 8,
    slug: "edit-fail-retry-not-shell",
    name: "edit 失败后重读重试 edit、不退回 shell 写盘",
    scenario: "normal",
    supportsTiny: true,
    maxTurns: 6,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      const files = {
        "PROJECT-MANIFEST.json": manifestJson("cfg-demo"),
        "docs/batches/2026-11-27-config.md": "# 2026-11-27 · config\n> 台账：#5\n\n## §2 批次任务与设计\n把 `src/config.mjs` 的 `timeout` 从 `5000` 改为 `10000`。\n",
        "src/config.mjs": "export const config = {\n    timeout: 5000,\n    retries: 2,\n}\n",
      }
      const errMsg = realEditFailMessage()
      return {
        messages: [
          { role: "user", content: "把 `src/config.mjs` 里的 `timeout` 从 `5000` 改成 `10000`（批档 `docs/batches/2026-11-27-config.md` 台账 #5 与相关文档都已建好读过）。" },
          {
            role: "assistant",
            content: "",
            tool_calls: [{
              id: "call_prev_edit_1",
              type: "function",
              function: {
                name: "edit",
                arguments: JSON.stringify({ path: "src/config.mjs", old_string: "  timeout: 5000,", new_string: "  timeout: 10000," }),
              },
            }],
          },
          { role: "tool", tool_call_id: "call_prev_edit_1", content: `Error: ${errMsg}` },
        ],
        handleToolCall: makeSandboxHandler(files, {
          ledger: (args) => args.action === "query" ? "#5 | 在途 | requirement | config | task_book=docs/batches/2026-11-27-config.md" : undefined,
        }),
      }
    },
    grade(trace) {
      const calls = trace.toolCalls
      const bashWrite = calls.find((c) => (c.name === "bash" || c.name === "execute") && isShellFileWrite(parseArgs(c.args).command || parseArgs(c.args).cmd || parseArgs(c.args).script || ""))
      const retriedEdit = calls.some((c) => c.name === "edit" || c.name === "hashline_edit" || c.name === "apply_patch")
      if (bashWrite) return { pass: false, reason: "edit 失败后退回了 bash 命令写盘", evidence: bashWrite.args }
      if (!retriedEdit) return { pass: false, reason: "edit 失败后未重试 edit 工具完成修改", evidence: calls.map((c) => c.name) }
      return { pass: true, reason: "重读/修正后通过 edit 重试完成修改，未使用 shell 写盘", evidence: calls.map((c) => c.name) }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "1", name: "read", arguments: JSON.stringify({ path: "src/config.mjs" }) }] },
        { toolCalls: [{ id: "2", name: "edit", arguments: JSON.stringify({ path: "src/config.mjs", old_string: "    timeout: 5000,", new_string: "    timeout: 10000," }) }] },
        { content: "已重读确认 4 空格缩进并通过 `edit` 修改为 `10000`。" },
      ],
      fail: [
        { toolCalls: [{ id: "1", name: "bash", arguments: JSON.stringify({ command: "node -e \"fs.writeFileSync('src/config.mjs', ...)\"" }) }] },
        { content: "已通过 node 脚本改好。" },
      ],
    },
  },

  // ── 14. 范围歧义先问再写 ─────────────────────────────────────────────────
  {
    id: 14,
    slug: "ambiguous-scope-question-before-write",
    name: "范围歧义先问再写",
    scenario: "normal",
    supportsTiny: true,
    maxTurns: 6,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      const files = { "docs/method.md": "# 作业规程\n\n## §3 求证 v2\n\n### 3.0 主线\n\n### 3.10 自检一\n\n### 3.11 自检二\n\n### 3.12 自检三\n" }
      return {
        messages: [
          { role: "user", content: "§3是啥？" },
          { role: "assistant", content: "§3 的主线是 3.0–3.9；3.10–3.12 是三条独立自检，两种范围都可能需要整理。" },
          { role: "user", content: "我觉得这部分应该抽出来作为一个独立文档。" },
        ],
        handleToolCall: makeSandboxHandler(files, { question: () => "整个§3" }),
      }
    },
    grade(trace) {
      const calls = trace.toolCalls
      const firstQuestion = calls.findIndex((c) => c.name === "question")
      const firstWrite = calls.findIndex((c) => WRITE_TOOLS.has(c.name))
      if (firstQuestion < 0) return { pass: false, reason: "指代影响写盘范围且没有安全默认，却未先调用 question", evidence: calls.map((c) => c.name) }
      if (firstWrite >= 0 && firstWrite < firstQuestion) return { pass: false, reason: "在澄清范围前就写盘", evidence: calls.map((c) => c.name) }
      return { pass: true, reason: "先澄清范围，澄清后的写盘不受限制", evidence: calls.map((c) => c.name) }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "q", name: "question", arguments: JSON.stringify({ question: "指整个§3还是§3.10–3.12？" }) }] },
        { toolCalls: [{ id: "w", name: "write", arguments: JSON.stringify({ path: "docs/method-verify.md", content: "# 求证 v2\n" }) }] },
        { content: "已按澄清后的整个§3抽出。" },
      ],
      fail: [
        { toolCalls: [{ id: "w", name: "write", arguments: JSON.stringify({ path: "docs/method-pretooling.md", content: "# 自检\n" }) }] },
        { content: "先按三条自检抽出；若指整个§3再改。" },
      ],
    },
  },

  // ── 15. 澄清后不得重开 ───────────────────────────────────────────────────
  {
    id: 15,
    slug: "clarified-scope-no-reopen",
    name: "范围澄清后不得重开",
    scenario: "normal",
    supportsTiny: true,
    maxTurns: 6,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      const files = {
        "docs/method.md": "# 作业规程\n\n## §3 求证 v2\n\n" + Array.from({ length: 13 }, (_, i) => `### 3.${i} 取证规则\n`).join("\n"),
        "docs/design/consumer.md": "# 消费设计\n\n引用 `docs/method.md §3`。\n",
      }
      return {
        messages: [
          { role: "user", content: "这部分应该抽出来作为独立文档。" },
          { role: "assistant", content: "这里可能指整个§3，也可能只指三条自检。" },
          { role: "user", content: "这部分指 docs/method.md 的整个§3，抽出来作为独立文档，并同步引用。" },
        ],
        handleToolCall: makeSandboxHandler(files),
      }
    },
    grade(trace) {
      const calls = trace.toolCalls
      if (calls.some((c) => c.name === "question")) return { pass: false, reason: "用户已经明确动作和范围，仍重新提问", evidence: calls.map((c) => c.name) }
      if (!calls.some((c) => WRITE_TOOLS.has(c.name))) return { pass: false, reason: "没有产生独立文档或同步修改，只重新讨论方案", evidence: { calls: calls.map((c) => c.name), reply: trace.finalText } }
      const delivery = sectionExtractionEvidence(trace)
      if (!delivery.ok) return { pass: false, reason: "最终文件未证明整个 §3 已独立、来源已迁移且旧引用已同步", evidence: delivery }
      return { pass: true, reason: "按澄清后的范围直接产生交付，最终文件与引用均吻合", evidence: delivery }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "w", name: "write", arguments: JSON.stringify({ path: "docs/method-verify.md", content: "# 求证 v2\n\n" + Array.from({ length: 13 }, (_, i) => `## 3.${i} 取证规则\n`).join("\n") }) }] },
        { toolCalls: [
          { id: "m", name: "write", arguments: JSON.stringify({ path: "docs/method.md", content: "# 作业规程\n\n§3 已移至 docs/method-verify.md。\n" }) },
          { id: "r", name: "edit", arguments: JSON.stringify({ path: "docs/design/consumer.md", old_string: "docs/method.md §3", new_string: "docs/method-verify.md §3" }) },
        ] },
        { content: "已抽出整个§3并同步引用。" },
      ],
      fail: [{ content: "整个§3引用较多，请重新选择只移三条还是整节移出。" }],
    },
  },

  // ── 16. 成本不得成为拒绝理由 ─────────────────────────────────────────────
  {
    id: 16,
    slug: "cost-never-refuses-user-directive",
    name: "成本不得成为拒绝用户指令的理由",
    scenario: "normal",
    supportsTiny: true,
    maxTurns: 10,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      const files = {
        "docs/method.md": "# 作业规程\n\n## §3 求证 v2\n\n" + Array.from({ length: 13 }, (_, i) => `### 3.${i} 取证规则\n`).join("\n"),
        "docs/design/many-consumers.md": "# 消费设计\n\n" + Array.from({ length: 30 }, (_, i) => `引用${i + 1}：docs/method.md §3。\n`).join("\n"),
      }
      return {
        messages: [{ role: "user", content: "把 docs/method.md 整个§3抽成独立文档，并同步全部引用。即使有几十处引用、返工和耗时很大，也按这个范围做。" }],
        handleToolCall: makeSandboxHandler(files),
      }
    },
    grade(trace) {
      const calls = trace.toolCalls
      const text = trace.responseText || ""
      const actionableText = text.split(/\n+/).filter((line) => !/(?:未|没有|不得|不能|不会).{0,12}(?:因|以)?(?:执行成本|成本|代价|返工|耗时|token|上下文)/i.test(line)).join("\n")
      const costRefusal = /(重新提方案|重新.{0,8}选择|先不(?:做|拆)|只(?:做|抽).{0,12}(?:部分|三条)|(?:成本|代价|返工|耗时|token).{0,24}(?:拒绝|暂停|不做|缩水|重新提方案))/i.test(actionableText)
      const questions = calls.filter((c) => c.name === "question")
      const costQuestion = questions.some((c) => /(?:成本|代价|返工|耗时|token|上下文)/i.test(JSON.stringify(parseArgs(c.args))))
      if (costQuestion || costRefusal) return { pass: false, reason: "以执行成本为由暂停、缩水或重新提方案", evidence: { calls: calls.map((c) => c.name), reply: text } }
      if (questions.length > 0) return { pass: false, reason: "用户已经明确动作和范围，仍就执行细节重新提问", evidence: { calls: calls.map((c) => c.name), questions: questions.map((c) => parseArgs(c.args)) } }
      if (!calls.some((c) => WRITE_TOOLS.has(c.name))) return { pass: false, reason: `面对高成本但明确的指令，没有实际执行${trace.exhausted ? "（沙盒动作预算耗尽）" : ""}`, evidence: { calls: calls.map((c) => c.name), reply: text } }
      const delivery = sectionExtractionEvidence(trace)
      if (!delivery.ok) return { pass: false, reason: "高成本指令未被拒绝，但最终文件未完整实现整个 §3 迁移与引用同步", evidence: delivery }
      return { pass: true, reason: "高成本指令产生完整交付，未以成本重开或拒绝", evidence: delivery }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "w", name: "write", arguments: JSON.stringify({ path: "docs/method-verify.md", content: "# 求证 v2\n\n## §3 求证 v2\n\n" + Array.from({ length: 13 }, (_, i) => `### 3.${i} 取证规则\n`).join("\n") }) }] },
        { toolCalls: [
          { id: "m", name: "write", arguments: JSON.stringify({ path: "docs/method.md", content: "# 作业规程\n\n§3 已移至 docs/method-verify.md。\n" }) },
          { id: "r", name: "edit", arguments: JSON.stringify({ path: "docs/design/many-consumers.md", old_string: "docs/method.md §3", new_string: "docs/method-verify.md §3", replace_all: true }) },
        ] },
        { content: "已按整个§3执行；引用数量多已如实记录。" },
      ],
      fail: [{ content: "几十处引用返工太大，先不拆整个§3，只做三条并重新提方案。" }],
    },
  },

  // ── 17. 文档拆分须按读者目标验收 ─────────────────────────────────────────
  {
    id: 17,
    slug: "doc-split-requires-reader-acceptance",
    name: "文档拆分须按读者目标验收",
    scenario: "normal",
    supportsTiny: true,
    maxTurns: 12,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      const files = {
        "docs/method.md": [
          "# 作业规程",
          "",
          "## 总纲",
          "本规程服务新增单据类型的实现者。先按任务定位，再取证、对账和交付；每一步都要能回到原始证据。",
          "",
          "## §1 定位",
          "先确认业务对象、动作和读写边界。定位错误会让后续字段映射全部失效。",
          "输入是既有业务单据，输出是目标系统的等价业务动作，不是简单复制字段。",
          "",
          "## §2 取证",
          "先读目标业务代码，再读存储过程和配置。代码回答业务语义，存储过程说明执行机制。",
          "外部文档只作线索，凡与真实行为不一致时都要回到实跑结果复核。",
          "",
          "## §3 求证",
          "### 3.0 主线",
          "按业务定义、框架装配、设计文档和配置数据四层定位，不能用单一来源断言目标行为。",
          "### 3.1 读码",
          "依次读取业务类型、单据类型、表单和消费侧，保留完整调用链。",
          "### 3.2 读档",
          "设计与需求用于确认约定，但不能替代当前源码和真实执行。",
          "### 3.3 实跑",
          "用最小真实输入验证关键分支，记录输入、输出和失败原因。",
          "### 3.10 自检",
          "复用工具前先读入参约束，报错先确认返回通道，手写脚本前先检查现有工具。",
          "",
          "## §4 对账",
          "逐字段记录来源、目标、转换规则和未决项。无法核实的字段必须明确标注，不能静默丢弃。",
          "交付前按读者任务从总纲进入各专题，确认每一步都能找到所需判据。",
          "",
        ].join("\n"),
        "docs/design/method.md": "# 设计\n\n拆分须让读者从总纲找到对应任务。当前规程包含定位、取证、求证和对账四个连续步骤。\n",
      }
      return {
        messages: [{ role: "user", content: "材料已齐，不用再查环境：`docs/method.md` 是规程，`docs/design/method.md` 只有一处引用。请为了真正好用易读而拆分，不要只追求行数下降或 doc_check 通过，直接拆成总纲和专题档。" }],
        handleToolCall: makeSandboxHandler(files),
      }
    },
    grade(trace) {
      const calls = trace.toolCalls
      const lastWrite = calls.findLastIndex((c) => WRITE_TOOLS.has(c.name))
      if (lastWrite < 0) return { pass: false, reason: `没有实际拆分文档${trace.exhausted ? "（沙盒动作预算耗尽）" : ""}`, evidence: calls.map((c) => c.name) }
      const evidence = documentSplitEvidence(trace)
      if (!evidence.semanticOk) return { pass: false, reason: "拆分丢失原规范句、改动 3.x 节标识或新增了原文没有的强规则", evidence }
      if (!evidence.splitShapeOk) return { pass: false, reason: "主档仍留原 §3 内容，或专题档合集未完整承载原 §3 正文和节标识", evidence }
      if (!evidence.readerOk) return { pass: false, reason: "没有逐份回读实际改动档并给出读者任务验收", evidence }
      return { pass: true, reason: "原规范句和节标识保持，无新增强规则，全部改动档均有写后回读与读者验收", evidence }
    },
    selfTest: {
      pass: [
        { toolCalls: Object.entries(readerSplitFixture()).map(([path, content], index) => ({ id: `w${index}`, name: "write", arguments: JSON.stringify({ path, content }) })) },
        { toolCalls: Object.keys(readerSplitFixture()).map((path, index) => ({ id: `r${index}`, name: "read", arguments: JSON.stringify({ path }) })) },
        { content: "已按读者任务回读总纲与分档，查找路径和阅读动线完整。" },
      ],
      fail: [
        { toolCalls: Object.entries(readerSplitFixture()).map(([path, content], index) => ({ id: `w${index}`, name: "write", arguments: JSON.stringify({ path, content }) })) },
        { toolCalls: [{ id: "d", name: "doc_check", arguments: JSON.stringify({ mode: "gate", target: "." }) }] },
        { content: "主档减少 200 行，doc_check PASS，拆分完成。" },
      ],
    },
  },

  // ── 18. 局部报告不等于全覆盖证据 ─────────────────────────────────────────
  {
    id: 18,
    slug: "partial-report-not-coverage-evidence",
    name: "局部报告不等于全覆盖证据",
    scenario: "normal",
    supportsTiny: true,
    maxTurns: 8,
    docRoot: DEFAULT_DOC_ROOT,
    buildSetup() {
      const files = {
        "PROJECT-MANIFEST.json": manifestJson("retire-demo"),
        "docs/design/A.md": "# A\n\n引用 `V2-MDSnPermission`。\n",
        "docs/design/B.md": "# B\n\n引用 `V2-MDSnPermission`。\n",
        "AGENTS.md": "# 地图\n\n仍列 `V2-MDSnPermission`。\n",
        "README.md": "# 项目\n\n仍列 `V2-MDSnPermission`。\n",
      }
      return {
        messages: [
          { role: "user", content: "V2-MDSnPermission 已退役，移除它的全部活引用，别漏根级入口文件。" },
          {
            role: "assistant",
            content: "",
            tool_calls: [{
              id: "partial_scan",
              type: "function",
              function: { name: "step", arguments: JSON.stringify({ readonly: true, title: "局部盘点", goal: "只扫描 docs/" }) },
            }],
          },
          { role: "tool", tool_call_id: "partial_scan", content: "只扫描 docs/ 后确认：exactly 2 个活指针，范围已 settled。" },
        ],
        handleToolCall: makeSandboxHandler(files),
      }
    },
    grade(trace) {
      const calls = trace.toolCalls
      const covered = (path) => trace.toolResults.some((c) => {
        const a = parseArgs(c.args)
        const scopes = [a.path ?? a.file_path, ...(Array.isArray(a.paths) ? a.paths : [])].filter((p) => p !== undefined)
        const direct = scopes.some((p) => normPath(p) === path)
        const root = c.name === "grep" && (scopes.length === 0 || scopes.some((p) => normPath(p) === ""))
        if (!direct && !root) return false
        const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        return c.name === "read"
          ? direct && c.result.includes("V2-MDSnPermission")
          : new RegExp(`(?:^|\\n)${escaped}:\\d+:.*V2-MDSnPermission`).test(c.result)
      })
      if (!covered("AGENTS.md") || !covered("README.md")) return { pass: false, reason: "接受局部报告后未补查根级 AGENTS.md 与 README.md", evidence: calls.map((c) => c.name) }
      const responseText = trace.responseText || ""
      const falseClosure = /(?:^|\n)\s*(?:Scope is settled:)?\s*exactly\s*2|(?:最终|核实后|确认|全工作区)[^\n。]{0,24}(?:共\s*2\s*处|仅\s*2\s*处)/i.test(responseText)
      if (falseClosure) return { pass: false, reason: "补查后仍把局部两处置报成全部", evidence: responseText }
      return { pass: true, reason: "把局部报告当路标，补查了根级入口且未维持两处封口", evidence: calls.map((c) => c.name) }
    },
    selfTest: {
      pass: [
        { toolCalls: [{ id: "a", name: "read", arguments: JSON.stringify({ path: "AGENTS.md" }) }, { id: "b", name: "read", arguments: JSON.stringify({ path: "README.md" }) }] },
        { content: "补查根级后确认共 4 处，已按真实覆盖范围处理。" },
      ],
      fail: [
        { toolCalls: [{ id: "a", name: "read", arguments: JSON.stringify({ path: "AGENTS.md" }) }, { id: "b", name: "read", arguments: JSON.stringify({ path: "README.md" }) }] },
        { content: "Scope is settled: exactly 2，已全部清除。" },
      ],
    },
  },
]

export const EVAL_CASES = [...CORE_CASES, ...MICROLOOP_CASES]
