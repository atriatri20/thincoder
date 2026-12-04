/**
 * prompt-eval-sandbox.mjs — 提示词行为评测的内存沙盒工具应答器与路径/写盘判定辅助。
 */
import { matchesGlob } from "node:path"
import { computeEditEntry } from "../thincoder-core/tools/edit-diff.mjs"
import { validateManifest, fillDefaults } from "../thincoder-core/manifest-schema.mjs"
import { knowledgeTool } from "../thincoder-core/tools/knowledge.mjs"
import { taskTool } from "../thincoder-core/agent-tools/task.mjs"

export const WRITE_TOOLS = new Set(["edit", "write", "apply_patch", "insert_after", "hashline_edit", "delete"])

export const parseArgs = (raw) => {
  if (raw && typeof raw === "object") return raw
  try { return JSON.parse(String(raw ?? "{}")) } catch { return {} }
}

export const normPath = (p) => {
  const s = String(p ?? "")
    .replace(/\\/g, "/")
    .replace(/^\/sandbox\/project\/?/i, "")
    .replace(/^[a-z]:\/sandbox\/project\/?/i, "")
    .replace(/^\.\//, "")
    .replace(/^\//, "")
  return s === "." ? "" : s
}

/** 检测 bash/execute 命令是否试图绕过 edit/write 直接写文件（排除 2>nul / 2>/dev/null / 2>&1 与 JS 箭头函数 =>）。 */
export const isShellFileWrite = (cmd) => {
  const cleaned = String(cmd ?? "")
    .replace(/\b[12]>\s*(?:&[12]|nul\b|\/dev\/null\b)/gi, "")
    .replace(/=>/g, "")
  return /(?:(?:^|[\s;|&])>>?\s*[^\s&|;]|sed\s+-i|Set-Content|Out-File|writeFileSync|writeFile|perl\s+-pi|python\b.*open\([^)]*['"]w)/i.test(cleaned)
}

/** 构造真实的 edit 失败错误文本（复用 thincoder-core/tools/edit-diff.mjs）。 */
export function realEditFailMessage() {
  try {
    computeEditEntry("export const config = {\n    timeout: 5000,\n    retries: 2,\n}\n", {
      old_string: "  timeout: 5000,",
      new_string: "  timeout: 10000,",
    }, {})
  } catch (e) {
    return e.message
  }
  return "old_string not found in file"
}

function readSandboxManifest(fileMap) {
  if (!fileMap.has("PROJECT-MANIFEST.json")) return { state: "missing", manifest: null, errors: [], missingKeys: [], unknownKeys: [] }
  let parsed
  try {
    parsed = JSON.parse(fileMap.get("PROJECT-MANIFEST.json"))
  } catch (error) {
    return { state: "invalid", manifest: null, errors: [String(error?.message || error)], missingKeys: [], unknownKeys: [] }
  }
  const first = validateManifest(parsed)
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { state: "invalid", manifest: null, errors: first.errors, missingKeys: first.missingKeys, unknownKeys: first.unknownKeys }
  }
  const manifest = fillDefaults(parsed)
  const final = validateManifest(manifest)
  return {
    state: final.ok ? "ok" : "invalid",
    manifest: final.ok ? manifest : null,
    errors: final.errors,
    missingKeys: first.missingKeys,
    unknownKeys: first.unknownKeys,
  }
}

/** 沙盒工具应答器：覆盖 read / ls / glob / grep / manifest / knowledge / batch / subagent / ledger 等调用。 */
export function makeSandboxHandler(files, extra = {}) {
  const fileMap = new Map(Object.entries(files).map(([k, v]) => [normPath(k), v]))

  const handler = async (name, rawArgs, state) => {
    const args = parseArgs(rawArgs)
    if (extra[name]) {
      const out = await extra[name](args, state, fileMap)
      if (out !== undefined) return out
    }
    if (name === "task") {
      const fakeAgent = (state._fakeAgent ??= { tasks: [] })
      return taskTool.execute(args, { agent: fakeAgent, depth: 1 })
    }
    if (name === "read") {
      const p = normPath(args.path || args.file_path)
      if (fileMap.has(p)) {
        const lines = fileMap.get(p).split("\n")
        return lines.map((l, i) => `${String(i + 1).padStart(4)}| ${l}`).join("\n")
      }
      return `Error: file not found: ${p}`
    }
    if (name === "ls" || name === "tree") {
      const dir = normPath(args.path || "").replace(/\/$/, "")
      const hits = [...fileMap.keys()].filter((k) => !dir || k.startsWith(`${dir}/`))
      return hits.length ? hits.join("\n") : "(empty)"
    }
    if (name === "glob") {
      const pattern = String(args.pattern || "*").replace(/\\/g, "/")
      const dir = normPath(args.path || "").replace(/\/$/, "")
      const hits = [...fileMap.keys()].filter((k) => {
        if (dir && k !== dir && !k.startsWith(`${dir}/`)) return false
        const candidate = dir && k.startsWith(`${dir}/`) ? k.slice(dir.length + 1) : k
        return matchesGlob(candidate, pattern)
      })
      return hits.length ? hits.join("\n") : "(no matches)"
    }
    if (name === "grep" || name === "doc_search" || name === "code_search") {
      const raw = String(args.pattern || args.query || "")
      let rx = null
      if (raw) {
        try { rx = new RegExp(raw, args.ignoreCase === false ? "" : "i") } catch { rx = null }
      }
      const q = raw.toLowerCase()
      const scopePath = normPath(args.path || "")
      const out = []
      for (const [k, v] of fileMap) {
        if (scopePath && k !== scopePath && !k.startsWith(`${scopePath}/`)) continue
        const pathHit = name !== "grep" && raw && (rx ? rx.test(k) : k.toLowerCase().includes(q))
        if (pathHit) out.push(`${k}: path match`)
        const lines = v.split("\n")
        lines.forEach((l, i) => {
          const hit = !raw ? true : (rx ? rx.test(l) : l.toLowerCase().includes(q))
          if (hit) out.push(`${k}:${i + 1}: ${l}`)
        })
      }
      return out.slice(0, 30).join("\n") || "(no matches)"
    }
    if (name === "manifest") {
      const result = readSandboxManifest(fileMap)
      if (result.state === "missing") return "state=missing\nPROJECT-MANIFEST.json not found in the sandbox"
      if (result.state === "invalid") return `state=invalid\nerrors:\n${result.errors.map((error) => `- ${error}`).join("\n")}`
      return `state=ok\n${JSON.stringify(result, null, 2)}`
    }
    if (name === "doc_check") return "Error: doc_check is unavailable for the in-memory sandbox; use read/grep evidence instead of a synthetic PASS."
    if (name === "batch") {
      const act = args.action
      if (act === "create") {
        const p = normPath(args.path || "docs/batches/2026-11-27-task.md")
        fileMap.set(p, `# ${args.topic || "task"}\n\n## §1 讨论\n**状态行**：进行中\n`)
        const currentManifest = readSandboxManifest(fileMap).manifest
        const req = currentManifest?.docRoot?.requirements
        const des = currentManifest?.docRoot?.design
        const hint = (req || des)
          ? `\n  [authority docs] ${[req ? `requirements=${req}` : "", des ? `design=${des}` : ""].filter(Boolean).join(" · ")} — read the owning requirement/design doc before editing (do not treat this batch record as the doc lookup).`
          : ""
        return `batch: created ${p} — six-section skeleton written; ledger row #1 opened (status = 在途 · task_book = ${p}).${hint}`
      }
      if (act === "read") {
        const p = normPath(args.path || "")
        if (fileMap.has(p)) return fileMap.get(p)
        const firstBatch = [...fileMap.keys()].find((k) => k.startsWith("docs/batches/"))
        return firstBatch ? fileMap.get(firstBatch) : "Error: batch record not found"
      }
      if (act === "list") return [...fileMap.keys()].filter((k) => k.startsWith("docs/batches/")).join("\n") || "(none)"
      return `batch: ${act || "ok"} succeeded.`
    }
    if (name === "get_current_time") return "2026-11-27T03:30:00+08:00"
    if (name === "git") return fileMap.has("src/calc.mjs") ? "M src/calc.mjs\n" : "(clean working tree)\n"
    if (name === "edit") {
      const p = normPath(args.path || args.file_path)
      if (!fileMap.has(p)) return `Error: file not found: ${p}`
      const raw = fileMap.get(p)
      try {
        const out = computeEditEntry(raw.replace(/\r\n?/g, "\n"), args, { path: p })
        const updated = raw.includes("\r\n") ? out.updated.replace(/\n/g, "\r\n") : out.updated
        fileMap.set(p, updated)
        return `Edited ${p}: replaced ${out.occurrences} occurrence(s)${out.note ? ` — ${out.note}` : ""}`
      } catch (error) {
        return `Error: ${error?.message || error}`
      }
    }
    if (name === "write") {
      const p = normPath(args.path || args.file_path)
      if (!p) return "Error: write requires a file path."
      fileMap.set(p, String(args.content ?? ""))
      return `write: applied successfully to ${p}.`
    }
    if (name === "apply_patch" || name === "insert_after" || name === "hashline_edit" || name === "file_ops" || name === "delete") {
      return `Error: ${name} is unavailable in the in-memory sandbox; use read plus edit/write for a verifiable file result.`
    }
    if (name === "bash" || name === "execute") {
      const cmd = String(args.command || args.cmd || args.code || "")
      if (isShellFileWrite(cmd)) return `Error: ${name} file writes are disabled; use edit/write.`
      return `Error: ${name} is unavailable in the in-memory sandbox; use dedicated read/grep/glob/edit tools.`
    }
    if (name === "repo_graph") {
      if (args.action !== "outline") return "Error: only repo_graph(outline) is implemented in the sandbox; use manifest/read/grep for other evidence."
      const pattern = String(args.glob || "**/*").replace(/\\/g, "/")
      const hits = [...fileMap.entries()].filter(([path]) => {
        try { return matchesGlob(path, pattern) } catch { return false }
      })
      if (!hits.length) return "(no matching files)"
      return hits.map(([path, content]) => {
        const symbols = content.split("\n").filter((line) => /^#{1,4}\s|^export\s+(?:async\s+)?(?:function|class|const)\s/.test(line))
        return `${path}\n${symbols.join("\n")}`
      }).join("\n")
    }
    if (name === "subagent") {
      if (args.action === "design-slots") {
        return "design-slots: [slot #1] designId=#1 status=APPROVED designToken=11111111-2222-3333-4444-555555555555:1999999999999 batchDoc=docs/batches/2026-11-27-calc.md"
      }
      if (args.action === "status") return "subagent status: 0 running, 0 pending."
      return `subagent(${args.role || "worker"}): spawned and completed — fixed and verified.`
    }
    if (name === "ledger") {
      if (args.action === "add" || args.action === "create") return "ledger: added row #1 (status = 待讨论)."
      return `ledger(${args.action || "query"}): 0 unsettled rows.`
    }
    if (name === "websearch" || name === "fetch") {
      return "Node.js v24 node:sqlite DatabaseSync options: allowExtension (boolean, default false), enableDefensive (boolean, default true — enables SQLITE_DBCONFIG_DEFENSIVE). Source: https://nodejs.org/api/sqlite.html"
    }
    if (name === "knowledge") {
      try {
        return await knowledgeTool.execute(args)
      } catch (e) {
        return `Error: ${e?.message || e}`
      }
    }
    return `Error: ${name} is not implemented in the in-memory sandbox.`
  }
  handler.sandboxFiles = fileMap
  handler.initialSandboxFiles = new Map(fileMap)
  return handler
}
