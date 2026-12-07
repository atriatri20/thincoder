/**
 * stats-command.mjs — `thincoder stats`：本地 token 用量汇总（Gitee GH#35 · 批 2026-12-07-open-issues-fix）。
 *
 * 数据来源 = **会话清单**（sessions 根下 `*.json.manifest` 的 `slots[*].tokens`）。为什么读清单而不是
 * 槽文件或 session-index：
 *  - 槽文件是整档 JSON，长会话可达数百 MB——汇总命令不该为了几个数字读它们；
 *  - session-index 是零权威派生库，且没有用量列；
 *  - 清单的 `tokens` 就是保存面写下的聚合数字（`session.mjs` 的 `saveSession` → `slotDigest`），
 *    读它零额外 I/O、无内容泄露。
 *
 * 口径（需求逐字，与写入面同源）：
 *  - 只统计**有 `tokens` 键**的槽：老槽 / 从未拿到 usage 的会话按「未知」跳过，**不计 0**
 *    （把未知算成 0 会让总量看起来偏小且无从察觉）。
 *  - 按模型分桶用清单里的 `byModel`；没有 `byModel` 的老形态仍进总量（总量不丢）。
 *  - 命中率 = cacheHit ÷ (cacheHit + cacheMiss)；分母为 0 ⇒ 不出这个词（不印 0%，0% 是「全未命中」）。
 *
 * 只读：本命令不写任何文件、不改配置、不发网络请求。
 */
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { sessionsRoot } from "./session-slots.mjs"
import { mergeUsageTotals, emptyUsageTotals } from "./usage-totals.mjs"

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0)

/** 千分位 + K/M 缩写（人读表格用）：`1234567` ⇒ `1.23M`。 */
function shortTokens(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

/** 读 sessions 根下全部清单，抽出 `{ slot, tokens, provider, model }` 条目。读失败的单档跳过（尽力面：
 *  一个坏清单不该让整条命令失败——但跳过的档数要如实回报，不能静默）。 */
export function collectUsage(root = sessionsRoot()) {
  let names
  try {
    names = readdirSync(root)
  } catch {
    return { entries: [], files: 0, skippedFiles: 0, unknownSlots: 0 }
  }
  const manifests = names.filter((n) => n.endsWith(".json.manifest"))
  const entries = []
  let skippedFiles = 0
  let unknownSlots = 0
  for (const name of manifests) {
    let m
    try {
      m = JSON.parse(readFileSync(join(root, name), "utf8"))
    } catch {
      skippedFiles += 1
      continue
    }
    for (const [slot, meta] of Object.entries(m?.slots ?? {})) {
      const tokens = meta?.tokens
      if (!tokens || typeof tokens !== "object") { unknownSlots += 1; continue } // 「未知」不是 0——跳过并计数
      entries.push({
        file: name,
        slot: Number(slot),
        provider: meta?.activeProvider ?? "",
        model: meta?.activeModel ?? "",
        updatedAt: meta?.updatedAt ?? meta?.ts ?? null,
        tokens,
      })
    }
  }
  return { entries, files: manifests.length, skippedFiles, unknownSlots }
}

/** 把条目聚合成总量 + 按模型 + 按渠道。
 *  分模型优先用清单里已记好的 `tokens.byModel`（评审 #4：它才是真实分模型读数）；只有老形态没有
 *  `byModel` 时才退回「整槽量归到该槽当前模型」——那个归类会把一个槽里换过模型的量全算给最后一个。 */
export function aggregateUsage(entries) {
  let total = emptyUsageTotals()
  const byModel = {}
  const byProvider = {}
  for (const e of entries) {
    total = mergeUsageTotals(total, e.tokens)
    const perModel = e.tokens.byModel && typeof e.tokens.byModel === "object" ? e.tokens.byModel : null
    if (perModel && Object.keys(perModel).length > 0) {
      for (const [model, v] of Object.entries(perModel)) {
        // 分桶没有 reasoning 字段（`addUsageTotals` 不往里写）——不把 0 伪造成「没思考」。
        byModel[model] = mergeUsageTotals(byModel[model], { ...v, reasoning: undefined, byModel: {} })
      }
    } else {
      const modelKey = e.model || e.provider || "(unknown)"
      byModel[modelKey] = mergeUsageTotals(byModel[modelKey], { ...e.tokens, byModel: {} })
    }
    const providerKey = e.provider || "(unknown)"
    byProvider[providerKey] = mergeUsageTotals(byProvider[providerKey], { ...e.tokens, byModel: {} })
  }
  return { total, byModel, byProvider }
}

/** 命中率文案（分母 0 ⇒ 空串——不印 0%）。 */
function hitRate(t) {
  const denom = num(t.cacheHit) + num(t.cacheMiss)
  if (denom <= 0) return ""
  return `${Math.round((num(t.cacheHit) / denom) * 100)}%`
}

function tableRow(cols) {
  return cols.join("  ")
}

/** 人读表格。 */
function renderText({ entries, files, skippedFiles, unknownSlots }, { total, byModel, byProvider }) {
  const lines = []
  const unknownTail = unknownSlots ? `, ${unknownSlots} slot(s) without usage (unknown — not counted as 0)` : ""
  if (entries.length === 0) {
    lines.push(`[stats] no usage recorded yet (sessions with a \`tokens\` field: 0 of ${files} manifest file(s)${unknownTail}).`)
    lines.push("Usage is aggregated as sessions are saved — start a session, send a message, then run this again.")
    return lines.join("\n")
  }
  lines.push(`[stats] ${entries.length} session slot(s) with recorded usage across ${files} manifest file(s)${skippedFiles ? ` (${skippedFiles} unreadable file(s) skipped)` : ""}${unknownTail}`)
  lines.push("")
  lines.push(tableRow(["MODEL", "PROMPT", "COMPLETION", "CACHE HIT", "CACHE MISS", "REASONING", "CALLS", "HIT%"]))
  const models = Object.entries(byModel).sort((a, b) => num(b[1].prompt) - num(a[1].prompt))
  for (const [model, t] of models) {
    lines.push(tableRow([
      model, shortTokens(num(t.prompt)), shortTokens(num(t.completion)),
      shortTokens(num(t.cacheHit)), shortTokens(num(t.cacheMiss)),
      t.reasoning === undefined ? "—" : shortTokens(num(t.reasoning)),
      String(num(t.calls)), hitRate(t) || "—",
    ]))
  }
  lines.push(tableRow([
    "(total)", shortTokens(num(total.prompt)), shortTokens(num(total.completion)),
    shortTokens(num(total.cacheHit)), shortTokens(num(total.cacheMiss)), shortTokens(num(total.reasoning)),
    String(num(total.calls)), hitRate(total) || "—",
  ]))
  const providers = Object.keys(byProvider)
  if (providers.length > 1) {
    lines.push("")
    lines.push(`channels: ${providers.map((p) => `${p} (${String(num(byProvider[p].calls))} calls)`).join(", ")}`)
  }
  return lines.join("\n")
}

/**
 * `thincoder stats [--json]`。
 * @param {string[]} args 命令参数
 * @returns {number} 退出码（0 成）
 */
export function runUsageStats(args = []) {
  const json = args.includes("--json")
  const collected = collectUsage()
  const agg = aggregateUsage(collected.entries)
  if (json) {
    process.stdout.write(`${JSON.stringify({
      slots: collected.entries.length,
      manifestFiles: collected.files,
      skippedFiles: collected.skippedFiles,
      unknownSlots: collected.unknownSlots,
      total: agg.total,
      byModel: agg.byModel,
      byProvider: agg.byProvider,
    }, null, 2)}\n`)
    return 0
  }
  process.stdout.write(`${renderText(collected, agg)}\n`)
  return 0
}
