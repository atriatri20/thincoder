/**
 * doc-graph/target-resolve.mjs — 「用户这句话指的是仓里哪个档」的六级解析。
 *
 * 级别从硬到软，命中即停，每级都带 `matchTier` 让调用面能分辨置信度（Turn 0 只采纳前三档）：
 *  1. 精确路径 → 2. 路径后缀 → 3. 精确导出符号 → 4. 路径/符号子串 → 5. 文档候选词（反引号标识符与点分属性路径） → 6. 文档章节标题与多词 token。
 *  4 与 5 之间有一道路径形未命中闸：含 `/` 且末段带已知扩展名的 query 在前四级落空后**不再**进模糊面，
 *  改回 `kind = 'path-miss'` 并附同名候选（见该段注释）。
 *
 * 改进点 1（2026-11-30，需求 F4 契约修订）：2–4 级命中多个候选时不再自动展开第 1 候选 ——
 * 返回 `kind = 'ambiguous'` 并携带排序后的候选清单，由调用面拒绝展开（自动挑错候选会产出
 * 看似完整、实际查错对象的影响面/必读包，比多一轮精确重查贵得多）。单候选仍直接命中；
 * 5/6 级是模糊检索面，保持自动展开最优先候选。
 *
 * 第 5 级服务配置键 / 字段路径这一类字面量：它们既不是导出符号也不是章节标题，前面四级必然落空。
 *
 * 除第 5 级外，同一级里多候选一律走 `sortCandidates`：过程档垫底、源码 > 设计 > 需求 > 标准 > 测试、
 * 同级取更短路径 —— 排序是确定性的，同一次查询两次跑必须给同一个答案。
 *
 * 第 5 级是例外，它答的是「哪份档在谈这个词」而不是「哪一层该先读」，所以主命中按证据密度选：
 * **文件名亲和**（查询词命中文件名者先，2026-12-14 补）→ 命中 token 种类数 → 该档在 `doc-sym`
 * 面的变体 token 行数 → 才落 `sortCandidates` 兜底（2026-12-12，设计 §4 专段）。第二级读的是**变体 token 行数**、不是同一 token 的出现次数 ——
 * `parseMarkdownDoc` 的 `seenSym` 让同档同一 token 只落一行，写「出现次数」会许下一个取不到的量。
 * 打分面 = `doc-sym` ∥ `headings` 两面（中文概念词只进得了后者），候选集仍只取 `doc-sym` 命中。
 */
import { basename } from "node:path"

import { CODE_EXTENSIONS, DOC_EXTENSIONS, isTestFilePath } from "./code-parsers.mjs"
import { docTypeRank } from "./doc-types.mjs"

const slash = (p) => String(p ?? "").replace(/\\/g, "/")
export const normKey = (p) => slash(p).replace(/^\.\//, "").toLowerCase()

function stripNodePrefix(raw) {
  const s = String(raw ?? "").trim()
  const m = /^(?:doc|file|symbol|code):(.+)$/i.exec(s)
  return (m ? m[1] : s).split("#")[0].trim()
}

/** 层级优先级：有 `layerTable`（`docRoot` 声明投影）时按声明层判，缺省回落目录名启发式。
 *  实现单源 = `doc-types.mjs` 的 `docTypeRank`（两路口径同源，不在此另写一份正则）。 */
export function docPriorityRank(relPath, layerTable = null) {
  return docTypeRank(relPath, layerTable)
}

/** 多候选确定性排序：源码 > 设计档 > 需求档 > 标准/其他文档 > 测试 > 过程档；同级取更短路径。 */
function candidateRank(f, isProc, layerTable = null) {
  if (!f) return 99
  if (isProc(f.path)) return 20
  if (f.kind === "code") return 0
  if (f.kind === "doc") return 1 + docPriorityRank(f.path, layerTable)
  if (f.kind === "test") return 8
  return 10
}

function sortCandidates(list, isProc, layerTable = null) {
  return [...list].sort((a, b) => {
    const r = candidateRank(a, isProc, layerTable) - candidateRank(b, isProc, layerTable)
    if (r !== 0) return r
    const segA = a.path.split("/").length
    const segB = b.path.split("/").length
    if (segA !== segB) return segA - segB
    if (a.path.length !== b.path.length) return a.path.length - b.path.length
    return a.path.localeCompare(b.path)
  })
}

export function isNonAuthDocPath(p, isProc) {
  return isProc(p) || isTestFilePath(p)
}

export function resolveTargetInDb(db, rawQuery, isProc, opts = {}) {
  const layerTable = opts?.layerTable ?? null
  const q = stripNodePrefix(rawQuery)
  if (!q) return { kind: "empty", candidates: [] }
  const qNorm = normKey(q)

  const files = db.prepare("SELECT path, kind, lang, lines, namespace FROM files").all()
  const byPath = new Map(files.map((f) => [f.path, f]))

  // 1. 精确路径命中
  for (const f of files) {
    if (normKey(f.path) === qNorm) return { kind: "file", file: f, matchTier: "exact", otherCandidates: [], byPath, files }
  }
  // 2. 路径后缀命中（如 `agent/planning-step.mjs`、`ENGINEERING-MODE-V2.md`）
  const suffixHits = files.filter((f) => {
    const low = normKey(f.path)
    return low.endsWith(`/${qNorm}`) || basename(low) === qNorm
  })
  if (suffixHits.length > 0) {
    const nonProc = suffixHits.filter((f) => !isProc(f.path))
    const ranked = sortCandidates(nonProc.length > 0 ? nonProc : suffixHits, isProc, layerTable)
    if (ranked.length > 1) {
      return { kind: "ambiguous", matchTier: "suffix", query: q, candidates: ranked.map((f) => ({ path: f.path, lines: f.lines, kind: f.kind })) }
    }
    return {
      kind: "file",
      file: ranked[0],
      matchTier: "suffix",
      otherCandidates: [],
      byPath,
      files,
    }
  }

  // 3. 精确导出符号命中（优先非测试源码）
  const exactSyms = db.prepare("SELECT file, symbol FROM exports WHERE symbol = ? OR LOWER(symbol) = ?").all(q, q.toLowerCase())
  if (exactSyms.length > 0) {
    const codeDefs = exactSyms.map((r) => byPath.get(r.file)).filter((f) => f && f.kind === "code")
    const picked = codeDefs.length > 0 ? codeDefs : exactSyms.map((r) => byPath.get(r.file)).filter(Boolean)
    const uniq = sortCandidates([...new Map(picked.map((f) => [f.path, f])).values()], isProc, layerTable)
    if (uniq.length > 1) {
      return { kind: "ambiguous", matchTier: "symbol", query: q, candidates: uniq.map((f) => ({ path: f.path, lines: f.lines, kind: f.kind })) }
    }
    if (uniq.length > 0) {
      return {
        kind: "file",
        file: uniq[0],
        matchedSymbol: q,
        matchTier: "symbol",
        otherCandidates: [],
        byPath,
        files,
      }
    }
  }

  // 4. 路径或符号子串匹配（改进点 1：多候选拒绝自动展开 —— 子串命中天然多候选，是
  // 「看似命中、实际查错对象」的高发区，如 `existence.mjs` 同时命中 doc-check 与 chat-compact）
  const subFiles = sortCandidates(files.filter((f) => !isProc(f.path) && normKey(f.path).includes(qNorm)), isProc, layerTable)
  if (subFiles.length > 0) {
    if (subFiles.length > 1) {
      return { kind: "ambiguous", matchTier: "substring", query: q, candidates: subFiles.map((f) => ({ path: f.path, lines: f.lines, kind: f.kind })) }
    }
    return {
      kind: "file",
      file: subFiles[0],
      matchTier: "substring",
      otherCandidates: [],
      byPath,
      files,
    }
  }
  const subSyms = db.prepare("SELECT DISTINCT file, symbol FROM exports WHERE LOWER(symbol) LIKE ? LIMIT 12").all(`%${q.toLowerCase()}%`)
  const validSubSyms = subSyms.filter((r) => byPath.has(r.file))
  if (validSubSyms.length > 0) {
    const rankedFiles = sortCandidates([...new Map(validSubSyms.map((r) => [r.file, { ...byPath.get(r.file), _sym: r.symbol }])).values()], isProc, layerTable)
    // 评审修正（2026-11-30）：与 3 级对齐 —— 同一符号的多个定义档同样是多候选，
    // 只要 rankedFiles 多于一个就拒绝展开，不再额外要求符号名也多于一个。
    if (rankedFiles.length > 1) {
      return { kind: "ambiguous", matchTier: "substring", query: q, candidates: rankedFiles.map((f) => ({ path: f.path, symbol: f._sym, lines: f.lines })) }
    }
    return {
      kind: "file",
      file: rankedFiles[0],
      matchedSymbol: rankedFiles[0]._sym,
      matchTier: "substring",
      otherCandidates: [],
      byPath,
      files,
    }
  }

  // 4.5 路径形未命中闸（2026-12-15 · 台账 #260）：这条 query 在指一个位置，不是在谈一个词。
  //    形 = 含 `/` 且末段带已知扩展名（`bms_v2/procedures/voyage/case_main.sql`）。前四级全落空说明图里
  //    没有这个路径；此时若继续落第 5/6 级，`QUERY_SPLIT_RE` 会把路径按 `/` 切成词去撞文档候选面，
  //    于是「路径写错了」被当成概念查询、回一份无关档的必读包 —— 那是把拼写错误伪装成命中。
  //    两个限定都不是装饰：
  //    ① **要求含 `/`** —— 裸文件名（`case_main.sql`）落到 5/6 级是对的行为：反引号里提到过它的文档
  //       确实算命中，而裸名在第 2 级已按 basename 判过一次，走到这里说明图里真没有这个名。
  //    ② **要求已知扩展名** —— 判据只 import `code-parsers.mjs` 的两张表、不改表：那张表是语言支持面的
  //       唯一真源，改它要同改需求档 ∥ 设计档 ∥ 模型可见面四处。表外的扩展名（`.mds` 这类拼错的）落回
  //       模糊面，是既有行为，本闸不扩它的语义。
  //    本函数是纯 DB 函数，只知道「图里没有」，不知道「盘上有没有」—— 所以这里只回结构化判定与同名候选，
  //    分流（图过期 vs 路径不存在）交给调用方，那里才有 fs。
  const lastSeg = qNorm.split("/").pop() ?? ""
  if (qNorm.includes("/") && lastSeg.includes(".")) {
    const ext = lastSeg.slice(lastSeg.lastIndexOf("."))
    if (CODE_EXTENSIONS.has(ext) || DOC_EXTENSIONS.has(ext)) {
      // 候选面过滤用 `isNonAuthDocPath`、不是 `isProc`（2026-12-15 · 台账 #260 评审）：同档 5/6 级
      // 的候选集走的正是它（`process-docs` 的批内测试档入图但**不当候选交付**）。本闸若只用 `isProc`，
      // 同一张表两处口径不同——批内测试会在这里冒成同名候选，而在 5/6 级又永远不出现。
      const sameName = files.filter((f) => !isNonAuthDocPath(f.path, isProc) && basename(f.path).toLowerCase() === lastSeg)
      const ranked = sortCandidates(sameName, isProc, layerTable)
      return {
        kind: "path-miss",
        query: q,
        candidates: ranked.slice(0, 8).map((f) => ({ path: f.path, lines: f.lines, kind: f.kind })),
        candidatesTruncated: ranked.length > 8 ? ranked.length - 8 : 0,
      }
    }
  }

  // 5. 文档候选面命中（`raw_refs.kind = 'doc-sym'`）：反引号里的标识符与点分属性路径
  // （`planningNextMoves` / `agent.planningNextMoves.enabled` …）。配置键、字段路径、常量名
  // 既不是导出符号也不是章节标题，前四级一律落空 —— 这条是它们唯一的检索面（设计 §4）。
  // 多词查询逐 token 各查一次：本支按整串匹配，而 `raw_refs.raw` 存单个 token，整串
  // 「词A 词B」永不命中 —— 不切词会让分别能命中的两个词拼起来全丢。单 token（或切词后
  // 不足 2 个）仍传原始 `q`：`splitQueryTokens` 丢弃长度 < 2 的 token，一律走切词产物
  // 会丢掉单字符 query 的既有命中行为。
  const docTokens = splitQueryTokens(q)
  const docTokenQueries = docTokens.length >= 2 ? docTokens : [q]
  const docRanked = resolveByDocTokens(db, docTokenQueries, byPath, isProc, layerTable)
  if (docRanked.length > 0) {
    const best = docRanked[0]
    return {
      kind: "file",
      file: best.file,
      matchTier: "doctoken",
      matchedDocToken: { token: best.raw, line: best.line },
      otherCandidates: docRanked.slice(1, 6).map((x) => ({ path: x.file.path, lines: x.file.lines, symbol: x.raw })),
      // 超出列示上限的条数照实带出（与 `refs` ∥ `context` 同口径）：静默截断会让「这里还有几档」变成一个
      // 看不见的数，而调用方正是靠这个数决定要不要收窄查询。
      otherCandidatesTruncated: docRanked.length > 6 ? docRanked.length - 6 : 0,
      byPath,
      files: [...byPath.values()],
    }
  }

  // 6. 文档章节标题（headings）与多词 token 综合检索（支持中文功能概念与空格分隔多关键词）
  const headingHit = resolveByHeadingsAndTokens(db, q, files, byPath, isProc, layerTable)
  if (headingHit) return headingHit

  return { kind: "missing", query: q, candidates: [] }
}

const QUERY_SPLIT_RE = /[\s,，、;；:：/|()（）\[\]【】《》「」"'`]+/
const CJK_4PLUS_RE = /^[\u4e00-\u9fff]{4,}$/

/**
 * 文档候选面（`raw_refs.kind = 'doc-sym'`）按词形命中：反引号里的标识符与点分属性路径。
 *
 * 它服务的正是「配置键 / 字段路径查不到」这个缺口 —— `planningNextMoves` 既不是导出符号（`exports`）
 * 也不是章节标题（`headings`），前几级必然落空。候选行在构建时已由 `parseMarkdownDoc` 从反引号抽取
 * 并落库（`store.mjs`），本支只负责把它变成「哪个档在谈这个词」。
 *
 * 只认 `.` 分段边界：`raw = q` ∥ `q.…` ∥ `….q` ∥ `….q.…`。**不做无限子串** —— 「含这个子串」会把
 * `planningNextMovesXyz` 也算命中，那等于把拼写错误当成答案交付。
 *
 * 命中多个文档时**按证据密度选主命中**（2026-12-12）：命中 token 种类数 → 候选词面的变体 token 行数 →
 * `sortCandidates`。前两级是这个问题自己的判据，第三级只负责把并列的部分排成确定性顺序 —— 层级回答的是
 * 「哪一层该先读」，本面回答的是「哪份档在谈这个词」，拿前者的答案交后者的卷就是选错（实测：`evidence` 在
 * `TOOLS.md` 落 1 行、在 `TEAM-LEDGER.md` 落 4 行，层级排序把前者排到了第一位）。收全部 token 按档聚合，
 * 于是一句「台账 evidence」里真正多词命中的那份档会自己浮上来，不再依赖调用方只传一个词。
 *
 * 第二级读的是**变体 token 行数**、不是同一 token 的出现次数：`parseMarkdownDoc` 的 `seenSym` 让同档
 * 同一 token 只落一行，差额的真实来源是同一 token 的变体（点分路径 ∥ 带前缀路径）与不同 token 的种类。
 * 两面打分对单 token 查询同样生效（2026-12-12 契约修订）：中文概念词从来不在反引号里，把它们限在多词
 * 分支上等于让 `台账` 单独查时永远落空。
 */
function resolveByDocTokens(db, queries, byPath, isProc, layerTable = null) {
  const qs = queries.map((t) => String(t ?? "").toLowerCase()).filter(Boolean)
  if (qs.length === 0) return []

  // 两张表各扫**一次**、在内存里逐 token 匹配：按 token 数线性查库会让多词查询在仓大时多打几次全表扫描，
  // 而同一个函数下方的 `headings` 面本来就是「一次扫完再内存聚合」。两张表都扫全量，不按 token 下推 WHERE。
  const agg = new Map()
  let refRows = []
  try {
    refRows = db.prepare("SELECT file, line, raw FROM raw_refs WHERE kind = 'doc-sym'").all()
  } catch {
    refRows = []
  }
  for (const r of refRows) {
    const f = byPath.get(r.file)
    if (!f || isNonAuthDocPath(f.path, isProc)) continue
    const raw = String(r.raw ?? "").toLowerCase()
    if (!raw) continue
    // 命中判据与本面单条查询逐字同形：只认 `.` 分段边界，不做无限子串（见函数头注）。
    const hit = qs.find((t) => raw === t || raw.startsWith(`${t}.`) || raw.endsWith(`.${t}`) || raw.includes(`.${t}.`))
    if (!hit) continue
    const cur = agg.get(f.path)
    if (!cur) {
      // 同档多行取最早那行：提示里的行号要对得上人翻档第一眼看到的位置。
      agg.set(f.path, { file: f, line: r.line, raw: r.raw, tokens: new Set([hit]), rows: 1 })
      continue
    }
    cur.tokens.add(hit)
    cur.rows += 1
    if (r.line < cur.line) {
      cur.line = r.line
      cur.raw = r.raw
    }
  }
  if (agg.size === 0) return []

  // 候选集仍只取 doc-sym 命中（回执「命中文档候选词」对这句话说实话），但**打分**要把标题面并进来：
  // 中文概念词（台账 ∥ 记账 ∥ 签收）从来不在反引号里，`doc-sym` 面对它们永远零行；不并进来就是
  // 「台账 evidence」里真正双词命中的 TEAM-LEDGER.md 永远比不过只在 doc-sym 面出现三次的邻近档。
  // 谓词与上面那张表用同一个（`isNonAuthDocPath` ∥ `isProc`）—— 同一张表两处过滤口径不同，一旦入库口径
  // 变化，过程档标题会静默参与主命中打分。
  const headHits = new Map()
  let headingRows = []
  try {
    headingRows = db.prepare("SELECT file, title FROM headings").all()
  } catch {
    headingRows = []
  }
  for (const r of headingRows) {
    const f = byPath.get(r.file)
    if (!f || isNonAuthDocPath(f.path, isProc)) continue
    const low = String(r.title ?? "").toLowerCase()
    if (!low) continue
    let set = headHits.get(r.file)
    if (!set) {
      set = new Set()
      headHits.set(r.file, set)
    }
    for (const t of qs) if (low.includes(t)) set.add(t)
  }
  for (const x of agg.values()) {
    const head = headHits.get(x.file.path)
    x.allTokens = new Set(x.tokens)
    for (const t of head ?? []) x.allTokens.add(t)
  }

  const list = [...agg.values()]
  // 并列时的兜底序复用既有单源，不另写一份比较式：先按它排一遍，再按证据密度稳定排。
  const order = new Map(sortCandidates(list.map((x) => x.file), isProc, layerTable).map((f, i) => [f.path, i]))
  return list.sort((a, b) => {
    // ① 文件名亲和（2026-12-14 · 台账 #257）：查询词命中**文件名**的候选排在正文命中之前。
    //    「这份档在谈这个词」与「这份档就叫这个名字」不是同一个强度 —— 后者是前者最强的形态。
    //    与证据密度裁定不冲突（2026-12-12 的 `evidence` 案例里两个候选文件名都不含该词，本轴零作用）：
    //    它只在证据密度打平时插队，不推翻证据密度。实测动因 = 隔壁会话的 `logbook 台账` 查询选中
    //    正文提到 logbook 的 `doc.md`，而正主 `logbook.md` 只落在其他候选里。
    const nameA = fileNameHits(a, qs)
    const nameB = fileNameHits(b, qs)
    if (nameA !== nameB) return nameB - nameA
    if (b.allTokens.size !== a.allTokens.size) return b.allTokens.size - a.allTokens.size
    if (b.rows !== a.rows) return b.rows - a.rows
    return order.get(a.file.path) - order.get(b.file.path)
  })
}

/** 该候选的文件名（不含目录段）命中几个查询 token。小写、子串判据 —— 与 `doc-sym` 面的
 *  分段边界判据不同尺：文件名是**人起的名字**，`logbook-codes.md` 含 `logbook` 是真实亲和，
 *  不是把拼写变体当命中（那种情形由 `doc-sym` 面的分段边界守着，两面各管各的）。 */
function fileNameHits(entry, qs) {
  const base = basename(entry.file.path).toLowerCase()
  if (!base) return 0
  let n = 0
  for (const t of qs) if (t && base.includes(t)) n++
  return n
}

function splitQueryTokens(raw) {
  const seen = new Set()
  const out = []
  for (const part of String(raw ?? "").toLowerCase().split(QUERY_SPLIT_RE)) {
    const t = part.trim()
    if (t.length < 2 || seen.has(t)) continue
    seen.add(t)
    out.push(t)
  }
  return out
}

function resolveByHeadingsAndTokens(db, q, files, byPath, isProc, layerTable = null) {
  const qLow = q.toLowerCase()
  const tokens = splitQueryTokens(q)
  if (tokens.length === 0) return null

  // filePath -> { file, score, matchedTokens: Set<string>, bestHeading: { title, line, score } | null, matchedSym: string | null }
  const scored = new Map()
  const ensure = (file) => {
    let entry = scored.get(file.path)
    if (!entry) {
      entry = { file, score: 0, matchedTokens: new Set(), bestHeading: null, matchedSym: null }
      scored.set(file.path, entry)
    }
    return entry
  }

  // 6a. 扫描文档标题表 headings（排除过程档与测试文档）
  let headingRows = []
  try {
    headingRows = db.prepare("SELECT file, title, level, line FROM headings").all()
  } catch {
    headingRows = []
  }
  for (const row of headingRows) {
    const f = byPath.get(row.file)
    if (!f || isNonAuthDocPath(f.path, isProc)) continue
    const titleLow = String(row.title ?? "").toLowerCase()
    let rowScore = 0
    const rowTokens = []
    if (qLow.length >= 2 && titleLow.includes(qLow)) {
      rowScore += 10 + (row.level === 1 ? 3 : row.level === 2 ? 2 : 0)
      rowTokens.push(qLow)
    } else {
      for (const tok of tokens) {
        if (titleLow.includes(tok)) {
          rowScore += 4 + (row.level === 1 ? 2 : row.level === 2 ? 1 : 0)
          rowTokens.push(tok)
        } else if (CJK_4PLUS_RE.test(tok)) {
          const head2 = tok.slice(0, 2)
          const tail2 = tok.slice(-2)
          if (titleLow.includes(head2) || titleLow.includes(tail2)) {
            rowScore += 1
          }
        }
      }
    }
    if (rowScore > 0) {
      const entry = ensure(f)
      entry.score += rowScore
      for (const t of rowTokens) entry.matchedTokens.add(t)
      if (!entry.bestHeading || rowScore > entry.bestHeading.score) {
        entry.bestHeading = { title: row.title, line: row.line, score: rowScore }
      }
    }
  }

  // 6b. 多词查询时补查路径与导出符号（单个词已由第 4 级覆盖）
  if (tokens.length >= 2) {
    for (const f of files) {
      if (isProc(f.path)) continue
      const pLow = normKey(f.path)
      let hits = 0
      for (const tok of tokens) {
        if (pLow.includes(tok)) {
          const entry = ensure(f)
          entry.score += 3
          entry.matchedTokens.add(tok)
          hits++
        }
      }
      if (hits >= 2) ensure(f).score += hits * 2
    }
    const symRows = db.prepare("SELECT file, symbol FROM exports").all()
    for (const r of symRows) {
      const f = byPath.get(r.file)
      if (!f || isProc(f.path)) continue
      const sLow = String(r.symbol ?? "").toLowerCase()
      for (const tok of tokens) {
        if (tok.length >= 3 && sLow.includes(tok)) {
          const entry = ensure(f)
          entry.score += 2
          entry.matchedTokens.add(tok)
          if (!entry.matchedSym) entry.matchedSym = r.symbol
        }
      }
    }
  }

  const ranked = [...scored.values()]
    .filter((e) => e.score >= 3 || e.matchedTokens.size >= 1)
    .sort((a, b) => {
      if (b.matchedTokens.size !== a.matchedTokens.size) return b.matchedTokens.size - a.matchedTokens.size
      if (b.score !== a.score) return b.score - a.score
      const cr = candidateRank(a.file, isProc, layerTable) - candidateRank(b.file, isProc, layerTable)
      if (cr !== 0) return cr
      return a.file.path.length - b.file.path.length || a.file.path.localeCompare(b.file.path)
    })
  if (ranked.length === 0) return null

  const top = ranked[0]
  return {
    kind: "file",
    file: top.file,
    matchedSymbol: top.matchedSym ?? undefined,
    matchedHeading: top.bestHeading ? { title: top.bestHeading.title, line: top.bestHeading.line } : undefined,
    matchTier: top.bestHeading ? "heading" : "tokens",
    otherCandidates: ranked.slice(1, 6).map((e) => ({
      path: e.file.path,
      symbol: e.bestHeading ? `§${e.bestHeading.title}` : e.matchedSym,
      lines: e.file.lines,
    })),
    byPath,
    files,
  }
}
