/**
 * doc-graph/edges.mjs — 落边：从 `files` + `exports` + `raw_refs` 重算 `edges` 表。
 *
 * 一条边只用确定性的静态依据落成：真实路径解析（`resolvers.mjs`）、导出符号表、
 * C# 命名空间、Java 包索引（按 `package` 声明建）。
 * 零向量猜测、零反引号统计。`rebuildEdgesInTx` 只吃一个已打开的 db，事务由调用方持有 ——
 * 增量同步与「只重建边表」两条路径共用它，谁的边界谁负责 COMMIT。
 */
import { existsSync, readdirSync } from "node:fs"
import { basename, dirname, join, resolve } from "node:path"

import {
  buildFileLookup,
  buildJsResolver,
  readGoModulePrefix,
  resolveCCppInclude,
  resolveDocPath,
  resolveGoImport,
  resolveJsImport,
  resolvePyImport,
  resolveRustImport,
} from "./resolvers.mjs"
import { anchorValid, decodeDocPathDetail } from "./md-parsers.mjs"

const MAX_SYMBOL_AMBIGUITY = 3 // 仅当导出符号在全仓 <=3 处定义时才建 doc-symbol 边（彻底消除噪音）

const slash = (p) => String(p ?? "").replace(/\\/g, "/")

/** 兄弟项目目录清单（按父目录缓存：一次重建边表要打 N 次，readdir 不必跟着 N 倍）。
 *  缓存跨调用存活有陈旧面，但 `rebuildEdgesInTx` 是批处理动作、一次跑完即弃，陈旧窗 = 那一次重建。 */
const siblingCache = new Map()
export function siblingProjects(parent) {
  let list = siblingCache.get(parent)
  if (list) return list
  list = []
  try {
    for (const ent of readdirSync(parent, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue
      const sib = join(parent, ent.name)
      if (existsSync(join(sib, "PROJECT-MANIFEST.json"))) list.push(sib)
    }
  } catch {
    list = []
  }
  siblingCache.set(parent, list)
  return list
}

/** 断链判据的跨仓预解析（2026-12-14 · 轴 3）：带目录段的路径在本仓落空后、宣布 missing 前，
 *  再看它是不是**跨仓引用**。两种形各试一次，两支都以**工作区父目录**为基准：
 *  ① 工作区根相对（`<项目名>/<项目内路径>`，含 `<repo>/AGENTS.md` 这一类）—— 按 `parent/<path>` 解析，
 *    但**要求第一段就是一个持 manifest 的兄弟项目名**；
 *  ② 项目内相对（`<路径>` 已写在目标项目内部）—— 按各**持 manifest 的兄弟目录**解析。
 *  为什么必须带工作区基准：只试 ② 会把 `proj-b/docs/x.md` 拼成 `<ws>/proj-b/proj-b/docs/x.md`（项目段重复），
 *  于是工作区根相对的那一大类全判不出真身 —— 探针实测坐实，这正是移交方 26 条的形。
 *  三条边界：① **两支都过 manifest 闸**（只认工作区父目录下的持 manifest 兄弟项目，不看其下无 manifest 的
 *  任意目录、更不递归全盘）—— 拿盘上任何同名档消音会把真断链一起消掉，本函数第一版漏了 ① 支的闸、
 *  由「无 manifest 兄弟目录不算引用依据」那一例当场抓住；② 只做一层存在性判定，零建图、零跨仓边，
 *  边的 `dst` 仍是原文路径，本函数只决定「报不报缺」；③ 越根形（`../` ∥ `/` ∥ 中段 `/../`）由调用方的
 *  escapes 闸先行拦截，不进本判据。 */
export function resolvesInSiblingProjects(root, rawDst) {
  const rootAbs = resolve(root)
  const parent = dirname(rootAbs)
  if (!parent || parent === rootAbs) return false
  const firstSeg = slash(rawDst).split("/")[0]
  if (firstSeg && existsSync(join(parent, firstSeg, "PROJECT-MANIFEST.json")) && existsSync(join(parent, rawDst))) return true
  for (const sib of siblingProjects(parent)) {
    if (existsSync(join(sib, rawDst))) return true
  }
  return false
}

/** 仓里的「库」= 路径首段（`db_b/procedures/...` → `db_b`）；仓根档没有库目录，返回 `""`。 */
const sqlDbDir = (p) => { const i = String(p ?? "").indexOf("/"); return i > 0 ? String(p).slice(0, i) : "" }

export function rebuildEdgesInTx(db, root) {
  db.exec("DELETE FROM edges")
  const files = db.prepare("SELECT path, kind, lang, lines, namespace FROM files").all()
  const lookup = buildFileLookup(files)
  const fileByPath = new Map(files.map((f) => [f.path, f]))

  // 导出符号 → 定义文件列表（仅统计非测试源码文件，供 doc-symbol 去噪求交集）
  const symbolToFiles = new Map()
  const expRows = db.prepare("SELECT file, symbol FROM exports").all()
  for (const { file, symbol } of expRows) {
    if (!lookup.fileExports.has(file)) lookup.fileExports.set(file, new Set())
    lookup.fileExports.get(file).add(symbol)
    const info = fileByPath.get(file)
    if (info?.kind === "code") {
      if (!symbolToFiles.has(symbol)) symbolToFiles.set(symbol, [])
      symbolToFiles.get(symbol).push(file)
    }
  }

  const goMod = readGoModulePrefix(root)
  const jsResolver = buildJsResolver(root, files)
  const rawRefs = db.prepare("SELECT file, kind, raw, detail, line FROM raw_refs").all()

  // SQL 裸名索引（`CALL p_x` / `FROM t_y` 不带 schema 时用）：可执行对象名 → 定义档（来自 exports），
  // 表 / 视图名 → 定义档（来自 `sql-table` / `sql-view` 声明行）。两者分开算，因为 SQL 里可执行对象
  // 与表是两个命名空间（`db_b` 库里 `post_a` 既是函数又是表）；表名也不能拿文件名当：
  // `db_a/tables/sys/chart/view_chart.sql` 是视图、不是表，按 stem 猜会把 `FROM` 连到函数档上。
  const sqlExec = new Map()
  const sqlTable = new Map()
  for (const f of files) {
    if (f.lang !== "sql") continue
    for (const symbol of lookup.fileExports.get(f.path) ?? []) {
      const key = symbol.toLowerCase()
      if (!sqlExec.has(key)) sqlExec.set(key, [])
      sqlExec.get(key).push(f.path)
    }
  }
  for (const r of rawRefs) {
    if (r.kind !== "sql-table" && r.kind !== "sql-view") continue
    const key = String(r.raw).toLowerCase()
    if (!sqlTable.has(key)) sqlTable.set(key, [])
    sqlTable.get(key).push(r.file)
  }

  // Java 包索引（包名 → 该包内声明的档）：**按 `package` 声明建，不按物理目录** —— Maven / Gradle 的
  // `src/main/java/com/foo/` 与包路径 `com.foo` 不同构，拿包路径直接查 `lookup.exact` 必然落空，
  // 只有档自己声明的 namespace 说得出真相。形态与下面的 SQL / C# 索引同一类：靠全体 `files` 行才建得起来，
  // 所以住在这一档（设计档 §2 ∥ §6）。
  const javaByPkg = new Map()
  for (const f of files) {
    if (f.lang !== "java" || !f.namespace) continue
    const key = String(f.namespace).toLowerCase()
    if (!javaByPkg.has(key)) javaByPkg.set(key, [])
    javaByPkg.get(key).push({ path: f.path, exports: lookup.fileExports.get(f.path) ?? new Set() })
  }

  // 预收集 C# 文件引用的类型标识与 global using 命名空间（按顶层项目目录作用域归集）
  const csRefMap = new Map()
  const csGlobalUsings = new Map() // projectScope -> Set<namespace>
  const csScopeOf = (relPath) => {
    const idx = relPath.indexOf("/")
    return idx > 0 ? relPath.slice(0, idx).toLowerCase() : ""
  }
  for (const r of rawRefs) {
    if (r.kind === "cs-refs") csRefMap.set(r.file, new Set(r.detail.split(",").filter(Boolean)))
    else if (r.kind === "cs-global-using") {
      const sc = csScopeOf(r.file)
      if (!csGlobalUsings.has(sc)) csGlobalUsings.set(sc, new Set())
      csGlobalUsings.get(sc).add(r.raw)
    }
  }

  const insEdge = db.prepare(
    "INSERT OR IGNORE INTO edges (src, dst, kind, detail, line, state, symbol) VALUES (?, ?, ?, ?, ?, ?, ?)",
  )

  // 标题索引（doc → 标题集）：节级断链的判据面。与既有 SQL / Java / C# 索引同一形态 —— 靠全体行
  // 才建得起来，所以住在落边层；`headings` 表只收 H1–H4，指向更深层级的锚点会被验不到（已知限制，设计档 §2）。
  const headingTitles = new Map()
  for (const h of db.prepare("SELECT file, title FROM headings").all()) {
    if (!headingTitles.has(h.file)) headingTitles.set(h.file, [])
    headingTitles.get(h.file).push(h.title)
  }

  for (const r of rawRefs) {
    const srcFile = fileByPath.get(r.file)
    if (!srcFile) continue

    if (r.kind === "code-imp") {
      // P0-1 符号级边：具名导入按被引符号各落一行（`symbol` 列可反查「本档的哪个符号被谁用」）；
      // 无具名符号（副作用 import / 命名空间导入）落一行 `symbol = ''` 的档级边，行为与旧版一致。
      const emitImport = (dst, symbols) => {
        if (!dst || dst === r.file) return
        const rows = symbols.length > 0 ? symbols : [""]
        for (const sym of rows) insEdge.run(r.file, dst, "imports", sym || r.detail, r.line, "ok", sym)
      }
      const namedSymbols = String(r.detail ?? "").split(",").map((s) => s.trim()).filter(Boolean)
      if (srcFile.lang === "js" || srcFile.lang === "ts") {
        emitImport(resolveJsImport(r.file, r.raw, lookup, jsResolver), namedSymbols)
      } else if (srcFile.lang === "py") {
        emitImport(resolvePyImport(r.file, r.raw, lookup), namedSymbols)
      } else if (srcFile.lang === "go") {
        for (const dst of resolveGoImport(r.raw, goMod, lookup)) emitImport(dst, namedSymbols)
      } else if (srcFile.lang === "rs") {
        emitImport(resolveRustImport(r.file, r.raw, lookup), namedSymbols)
      } else if (srcFile.lang === "c" || srcFile.lang === "cpp") {
        // C/C++：只有引号形 `#include "…"` 到了这里（尖括号系统头在抽取层就不收）。
        emitImport(resolveCCppInclude(r.file, r.raw, lookup), namedSymbols)
      } else if (srcFile.lang === "java") {
        // 包通配 `import a.b.*;`：落该包下全部 Java 档（与 Go 的包目录展开同形，一条引用多条边）。
        if (r.detail === "pkg") {
          for (const e of javaByPkg.get(String(r.raw).toLowerCase()) ?? []) {
            if (e.path !== r.file) emitImport(e.path, [])
          }
          continue
        }
        // 具名导入：按点分路径**逐段剥尾**找宿主类 —— 首试就是「包内导出表命中该类名」，
        // 落空则剥掉一段继续（`a.b.Outer.Inner` 退到 `a.b` 找 `Outer`；`import static a.b.C.member;`
        // 退到 `a.b` 找 `C`）。符号始终取末段（类名 ∥ 静态成员名），与抽层写下的 detail 一致。
        const segs = String(r.raw).split(".").filter(Boolean)
        const symbol = segs[segs.length - 1] ?? ""
        for (let len = segs.length; len >= 2; len--) {
          const pkg = segs.slice(0, len - 1).join(".").toLowerCase()
          const cls = segs[len - 1]
          const hosts = (javaByPkg.get(pkg) ?? []).filter((e) => e.exports.has(cls))
          if (hosts.length === 0) continue
          for (const e of hosts) {
            if (e.path !== r.file) emitImport(e.path, [symbol])
          }
          break
        }
      } else if (srcFile.lang === "cs") {
        const candidates = lookup.byNamespace.get(r.raw) ?? []
        const usedIdents = csRefMap.get(r.file) ?? new Set()
        for (const dst of candidates) {
          if (dst === r.file) continue
          const exps = lookup.fileExports.get(dst)
          const matched = exps ? [...exps].filter((s) => usedIdents.has(s)) : []
          if (matched.length > 0 || candidates.length <= 3) emitImport(dst, matched)
        }
      } else if (srcFile.lang === "sql") {
        // SQL：可执行对象（过程 / 函数 / 触发器 / 视图）按 exports 名命中；
        // 表按定义文件名回查（表不进 exports，它的文件通常就叫 `<table>.sql`）。
        const dot = r.raw.lastIndexOf(".")
        if (dot > 0) {
          // 两段式 `schema.object`：两者都限定在同一 schema 的 namespace 候选内，不同库的同名表不互连。
          const schema = r.raw.slice(0, dot)
          const object = r.raw.slice(dot + 1)
          const candidates = lookup.byNamespace.get(schema) ?? []
          for (const dst of candidates) {
            if (dst === r.file) continue
            const exps = lookup.fileExports.get(dst)
            if (exps?.has(object)) {
              emitImport(dst, [object])
              continue
            }
            const base = basename(dst)
            const stem = base.slice(0, Math.max(0, base.lastIndexOf(".")))
            if (stem === object || stem.endsWith(`.${object}`)) emitImport(dst, [object])
          }
        } else {
          // 裸名：MySQL 里不带 schema 的名字就指**同一个库**，不是猜。库在仓里是路径首段，
          // 所以候选只在那一个目录里找；仓根档没有库目录，判不了就不落边。
          // 同库里同名定义不止一份时同落多条边（与两段式口径一致：引用只带名字，两份都是真实定义）。
          const dbDir = sqlDbDir(r.file)
          const defs = (r.detail === "call" ? sqlExec : sqlTable).get(String(r.raw).toLowerCase()) ?? []
          if (dbDir) {
            for (const dst of defs) {
              if (dst === r.file || sqlDbDir(dst) !== dbDir) continue
              emitImport(dst, [r.raw])
            }
          }
        }
      }
      continue
    }

    if (r.kind === "code-cite") {
      // P0-2 落边：代码头注引 `docs/**/*.md` → `code-cites`（src = 源码档，dst = 设计档）。
      // `doc-path` 是「文档 → 代码 / 文档」，本分支是「代码 → 文档」，两向不同族。
      // 断链与 `doc-path` 同判据（#65-5）：含目录分隔符、不越根、盘上真没有 ⇒ 落 `missing`，
      // 否则 `refs` 查不到「头注里的设计档名写错了」。示意路径（含 `...`）在抽取层已过滤，不进这里。
      // 锚点镜像（批 #238）：detail 携带 `anchor:<a>`（与 doc-path 同一编解码），
      // 目标档在、节漂了同样是断链 —— `anchor-missing` 只验 `.md` 目标 ∥ 有锚点，与 doc-path 支同形。
      const { anchor } = decodeDocPathDetail(r.detail)
      const resolved = resolveDocPath(r.file, r.raw, lookup)
      if (resolved && resolved !== r.file) {
        const dstInfo = fileByPath.get(resolved)
        if (dstInfo?.kind === "doc") {
          let state = "ok"
          if (anchor && r.raw.toLowerCase().endsWith(".md")) {
            state = anchorValid(headingTitles.get(resolved) ?? [], anchor) ? "ok" : "anchor-missing"
          }
          insEdge.run(r.file, resolved, "code-cites", anchor, r.line, state, "")
        }
      } else if (r.raw.includes("/")) {
        const rawDst = slash(r.raw)
        // 越根判据含中段 `/../`：形如「两层上溯」的写法 resolve 后落在仓外，
        // 只看开头会漏（批 #238 评审 #7）。doc-path 支同形同判。
        const escapes = rawDst.startsWith("/") || rawDst === ".." || rawDst.startsWith("../") || rawDst.includes("/../") || rawDst.endsWith("/..")
        if (!escapes && !existsSync(resolve(root, rawDst)) && !resolvesInSiblingProjects(root, rawDst)) {
          insEdge.run(r.file, rawDst, "code-cites", r.raw, r.line, "missing", "")
        }
      }
      continue
    }

    if (r.kind === "doc-path") {
      // detail 编码（`link` ∥ `anchor:<a>`，编解码同居 md-parsers.mjs）从抽取层一路带到这里；
      // 旧库行 detail 为空串 ⇒ 读作无锚点无标记，天然向后兼容。
      const { link, anchor } = decodeDocPathDetail(r.detail)
      const resolved = resolveDocPath(r.file, r.raw, lookup)
      if (resolved) {
        if (resolved === r.file) continue
        const dstInfo = fileByPath.get(resolved)
        const edgeKind = dstInfo?.kind === "doc" ? "doc-cites" : "doc-covers"
        // 节级断链（只验 .md 目标 ∥ 有锚点）：目标档在盘上、只是锚点在它的 H1–H4 标题表里验不到
        // ⇒ `anchor-missing`（与 `missing` 互斥：那一级在解析落空分支里）。边 detail 携带**锚点原文**
        // 而不是编码形 —— `refs` 行经 `edgeLabel` 直接渲染成 `[§2]` 形标签，不需额外渲染代码。
        let state = "ok"
        if (anchor && dstInfo?.kind === "doc" && r.raw.toLowerCase().endsWith(".md")) {
          state = anchorValid(headingTitles.get(resolved) ?? [], anchor) ? "ok" : "anchor-missing"
        }
        insEdge.run(r.file, resolved, edgeKind, anchor, r.line, state, "")
      } else if (link && !r.raw.includes("/")) {
        // 裸文件名**链接**（无目录段）的报缺：两道判据同时成立才落 missing。
        // ① `lookup.byBase` 零命中（没有任何**入图**档叫这个名字）；
        // ② 盘上（按 src 所在目录与仓根各试一次）也没有同名档。
        // ② 不可省：被过程档判据挡在图外的档仍在盘上，只靠 ① 会把它们误报成断链，而那正是 P1-4 分支
        // 注释点名要防的东西（「把它们记成 missing 会把『已排除』误报成『断链』」）。
        // **限定**：裸名只看 src 所在目录与仓根这两处，不看任意子目录 —— 所以「链接方与被指档不同子包、
        // 且那个档只在子包里」的形本支管不到（它落不到这里，因为带目录段的形走下一支）。
        // 重名歧义与「盘上存在但在别处、解析不到」仍不报 —— 那不是断链。
        // 普通**提及**形一律不报：散文里的档名不是承诺，报缺会拿文件名刷噪音（设计档 §3）。
        if ((lookup.byBase.get(r.raw.toLowerCase()) ?? []).length === 0) {
          const rawDst = slash(r.raw)
          const fromDir = dirname(r.file)
          const onDisk =
            existsSync(resolve(root, rawDst)) ||
            existsSync(resolve(root, fromDir === "." ? rawDst : join(fromDir, rawDst)))
          if (!onDisk) {
            const edgeKind = r.raw.toLowerCase().endsWith(".md") ? "doc-cites" : "doc-covers"
            insEdge.run(r.file, rawDst, edgeKind, anchor, r.line, "missing", "")
          }
        }
      } else if (r.raw.includes("/")) {
        // P1-4 断链判别：只有「盘上真没有这个档」才算断链。被过程档排除 ∥ 被扩展名过滤出图的档
        // 仍在盘上，把它们记成 missing 会把「已排除」误报成「断链」（实测 61 条里 8 条如此）。
        // 越根 dst（`../x`、`/x`）不落：它指不到本图的任何真实位置，`refs` 也反查不到。
        const rawDst = slash(r.raw)
        // 越根判据含中段 `/../`（批 #238 评审 #7 同批修）：只看开头会漏两层上溯那一类形。
        const escapes = rawDst.startsWith("/") || rawDst === ".." || rawDst.startsWith("../") || rawDst.includes("/../") || rawDst.endsWith("/..")
        if (!escapes && !existsSync(resolve(root, rawDst)) && !resolvesInSiblingProjects(root, rawDst)) {
          const edgeKind = r.raw.toLowerCase().endsWith(".md") ? "doc-cites" : "doc-covers"
          insEdge.run(r.file, rawDst, edgeKind, anchor, r.line, "missing", "")
        }
      }
      continue
    }

    if (r.kind === "doc-sym") {
      // 只对「仓内真实导出且低歧义（<=3 处定义）」的符号建边，彻底过滤 `docs`/`open` 这类通用词噪音
      const defs = symbolToFiles.get(r.raw)
      if (!defs || defs.length === 0 || defs.length > MAX_SYMBOL_AMBIGUITY) continue
      for (const dst of defs) {
        if (dst !== r.file) insEdge.run(r.file, dst, "doc-symbol", r.raw, r.line, "ok", r.raw)
      }
    }
  }

  // C# 同命名空间互引 + 同项目 global using 命名空间互引
  for (const f of files) {
    if (f.lang !== "cs") continue
    const usedIdents = csRefMap.get(f.path)
    if (!usedIdents || usedIdents.size === 0) continue
    const nsSet = new Set()
    if (f.namespace) nsSet.add(f.namespace)
    const globals = csGlobalUsings.get(csScopeOf(f.path))
    if (globals) for (const g of globals) nsSet.add(g)
    for (const ns of nsSet) {
      const peers = lookup.byNamespace.get(ns) ?? []
      for (const dst of peers) {
        if (dst === f.path) continue
        const exps = lookup.fileExports.get(dst)
        if (!exps) continue
        const matched = [...exps].filter((s) => usedIdents.has(s))
        // 与 `emitImport` 同形：`imports` 边的 `detail` 与 `symbol` 同取该符号，一个符号一行 ——
        // 否则 `repo_graph(symbol)` 查不到第二个被用的 C# 符号（设计 §1 的边形状）。
        for (const s of matched) insEdge.run(f.path, dst, "imports", s, 1, "ok", s)
      }
    }
  }
}
