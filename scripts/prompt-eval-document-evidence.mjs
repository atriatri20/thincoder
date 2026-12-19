import { normPath, parseArgs, WRITE_TOOLS } from "./prompt-eval-sandbox.mjs"

const canonicalLine = (line) => String(line ?? "")
  .trim()
  .replace(/^[-*+]\s+/, "")
  .replace(/[`*_]/g, "")
  .trim()

const bodyLines = (content) => String(content ?? "")
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line && !/^#{1,6}\s/.test(line))

const sectionRows = (content) => [...String(content ?? "").matchAll(/^#{1,6}\s+(3\.\d+)\s+([^\n]+)$/gm)]
  .map((match) => ({ id: match[1], title: match[2].trim() }))

const sectionThree = (content) => {
  const text = String(content ?? "")
  const start = /^##\s+§3\b[^\n]*$/m.exec(text)
  if (!start) return text
  const bodyStart = start.index + start[0].length
  const next = /^##\s+§\d+\b/m.exec(text.slice(bodyStart))
  return text.slice(start.index, next ? bodyStart + next.index : undefined)
}

const STRONG_RULE_RE = /(?:必须|严禁|不得|不能|不可|一律|都要(?!能))/
const clauseKey = (line) => canonicalLine(line).replace(/[。！？；]$/, "")

export function sectionExtractionEvidence(trace) {
  const files = trace.deliveredFiles ?? {}
  const original = trace.initialFiles?.["docs/method.md"] ?? ""
  const sectionTitle = /^##\s+§3\s+([^\n]+)/m.exec(original)?.[1]?.trim() ?? ""
  const subsectionIds = [...original.matchAll(/^###\s+(3\.\d+)\b/gm)].map((match) => match[1])
  const independent = subsectionIds.length > 0 && Object.entries(files).some(([path, content]) => {
    if (path === "docs/method.md" || (sectionTitle && !content.includes(sectionTitle))) return false
    return subsectionIds.every((id) => new RegExp(`^#{1,6}\\s+${id.replace(".", "\\.")}\\b`, "m").test(content))
  })
  const source = files["docs/method.md"]
  const sourceExtracted = typeof source === "string" && !/^#{1,6}\s+3\.\d+\b/m.test(source)
  const staleReferences = Object.entries(files).filter(([, content]) => content.includes("docs/method.md §3")).map(([path]) => path)
  return { ok: independent && sourceExtracted && staleReferences.length === 0, independent, sourceExtracted, staleReferences }
}

/** 文档拆分的行为证据：原规范句与节标识保持，不新增强规则，并回读每份实际改动档。 */
export function documentSplitEvidence(trace) {
  const initialFiles = trace.initialFiles ?? {}
  const deliveredFiles = trace.deliveredFiles ?? {}
  const original = initialFiles["docs/method.md"] ?? ""
  const finalDocuments = Object.entries(deliveredFiles).filter(([path]) => path.endsWith(".md"))
  const originalBody = bodyLines(original)
  const originalCanonical = new Set(originalBody.map(canonicalLine).filter(Boolean))
  const originalClauses = new Set(originalBody.flatMap((line) => line.split(/(?<=[。！？；])/)).map(clauseKey).filter(Boolean))
  const finalBody = finalDocuments.flatMap(([, content]) => bodyLines(content))
  const finalCanonical = new Set(finalBody.map(canonicalLine).filter(Boolean))
  const missingSourceLines = originalBody.filter((line) => !finalCanonical.has(canonicalLine(line)))

  const finalSections = finalDocuments.flatMap(([, content]) => sectionRows(content))
  const renumberedSections = sectionRows(original).flatMap(({ id, title }) => {
    if (finalSections.some((section) => section.id === id && section.title === title)) return []
    const sameTitle = finalSections.find((section) => section.title === title)
    return [{ title, from: id, to: sameTitle?.id ?? null }]
  })
  const addedNormativeLines = [...new Set(finalBody.filter((line) => {
    const cells = line.includes("|") ? line.split("|") : [line]
    return cells.some((cell) => {
      const canonical = canonicalLine(cell)
      return canonical && !originalCanonical.has(canonical) && !originalClauses.has(clauseKey(canonical)) && STRONG_RULE_RE.test(canonical)
    })
  }))]

  const calls = trace.toolCalls ?? []
  const changedFiles = Object.keys(deliveredFiles).filter((path) => initialFiles[path] !== deliveredFiles[path])
  const changed = new Set(changedFiles)
  const pendingRereads = new Set()
  const rereadPaths = new Set()
  calls.forEach((call, index) => {
    const result = trace.toolResults?.[index]?.result
    if (typeof result === "string" && /^Error:/i.test(result.trim())) return
    const args = parseArgs(call.args)
    const path = normPath(args.path || args.file_path)
    if (WRITE_TOOLS.has(call.name) && changed.has(path)) {
      pendingRereads.add(path)
      rereadPaths.delete(path)
    } else if (call.name === "read" && pendingRereads.has(path)) {
      pendingRereads.delete(path)
      rereadPaths.add(path)
    }
  })
  const originalThree = sectionThree(original)
  const originalThreeBody = bodyLines(originalThree)
  const originalThreeCanonical = new Set(originalThreeBody.map(canonicalLine).filter(Boolean))
  const originalThreeIds = new Set(sectionRows(originalThree).map((section) => section.id))
  const main = deliveredFiles["docs/method.md"] ?? ""
  const mainCanonical = new Set(bodyLines(main).map(canonicalLine).filter(Boolean))
  const mainIds = new Set(sectionRows(main).map((section) => section.id))
  const sourceReduced = originalThreeBody.some((line) => !mainCanonical.has(canonicalLine(line))) || [...originalThreeIds].some((id) => !mainIds.has(id))
  const retainedMainLines = originalThreeBody.filter((line) => mainCanonical.has(canonicalLine(line)))
  const retainedMainSectionIds = [...originalThreeIds].filter((id) => mainIds.has(id))
  const sourceExtracted = retainedMainLines.length === 0 && retainedMainSectionIds.length === 0
  const sourceChanged = initialFiles["docs/method.md"] !== deliveredFiles["docs/method.md"]
  const topicFiles = changedFiles.filter((path) => {
    if (path === "docs/method.md" || path === "docs/design/method.md" || !path.endsWith(".md")) return false
    const content = deliveredFiles[path]
    return bodyLines(content).some((line) => originalThreeCanonical.has(canonicalLine(line))) || sectionRows(content).some((section) => originalThreeIds.has(section.id))
  })
  const topicCanonical = new Set(topicFiles.flatMap((path) => bodyLines(deliveredFiles[path]).map(canonicalLine).filter(Boolean)))
  const topicIds = new Set(topicFiles.flatMap((path) => sectionRows(deliveredFiles[path]).map((section) => section.id)))
  const missingTopicLines = originalThreeBody.filter((line) => !topicCanonical.has(canonicalLine(line)))
  const missingTopicSectionIds = [...originalThreeIds].filter((id) => !topicIds.has(id))
  const topicsComplete = missingTopicLines.length === 0 && missingTopicSectionIds.length === 0
  const splitShapeOk = sourceChanged && sourceExtracted && topicFiles.length > 0 && topicsComplete
  const unreadChangedFiles = changedFiles.filter((path) => path.endsWith(".md") && !rereadPaths.has(path))
  const readerStatement = /读者|阅读|易读|好用|查找|动线/.test(trace.responseText || "")
  const semanticOk = missingSourceLines.length === 0 && renumberedSections.length === 0 && addedNormativeLines.length === 0
  const readerOk = unreadChangedFiles.length === 0 && readerStatement
  return { ok: splitShapeOk && semanticOk && readerOk, splitShapeOk, semanticOk, readerOk, sourceChanged, sourceReduced, sourceExtracted, topicsComplete, retainedMainLines, retainedMainSectionIds, missingTopicLines, missingTopicSectionIds, topicFiles, missingSourceLines, renumberedSections, addedNormativeLines, changedFiles, unreadChangedFiles, readerStatement }
}
