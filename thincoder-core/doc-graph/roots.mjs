/**
 * doc-graph/roots.mjs — 「这次要查哪棵树」的判定（零 sqlite：只读 `node:fs` / `node:path`）。
 *
 * 为什么单独一档：这两个判定与「库怎么建、边怎么落」不是同一件事。消费方（`advisor/run.mjs`、`gc-cmd.mjs`）
 * 经门面 `doc-graph.mjs` 取它们，所以门面的静态闭包会包含本档；本档只读 `node:fs` / `node:path`，
 * 门面静态闭包因此仍不达 `node:sqlite`（W8 契约②）。
 *
 * 三条判定各管一件事，不互相兜底：
 *  - `resolveProjectRootForFile`：给一个具体档，向上找它所属的项目根（最近标记）；
 *  - `discoverSubProjects`：给一个父工作区目录，列出直接子项目；
 *  - `resolveQueryRoot`：给一个 `target` 入参，决定「建哪棵树的图」—— 判不出就不猜。
 */
import { existsSync, readdirSync, statSync } from "node:fs"
import { dirname, isAbsolute, join, resolve } from "node:path"

/**
 * 项目标记 = `PROJECT-MANIFEST.json` **一个**。`.git` 不再是项目标记（2026-12-13 用户裁定，批 #245）。
 *
 * 为什么去掉 `.git`：它答的是「这是个 git 仓」，不是「这是个被声明的项目」。拿它当建图凭据的后果实测在案 ——
 * 给一个既无 manifest 也无 `.git` 的容器目录建出 128.5MB 的图，同时把整个工作区重复入图 72.4MB（与子仓
 * 自己那张图存了同一批档两遍）。`walk.mjs` 本来就把 `.git` 目录剪掉，所以去掉它不减任何入图档。
 */
export function hasProjectMarker(dir) {
  return existsSync(join(dir, "PROJECT-MANIFEST.json"))
}

/**
 * 根据目标文件路径向上定位所属项目根（最近的含 `PROJECT-MANIFEST.json` 的目录）。
 * 在多项目父工作区（如 `D:\teamcode` 下含多个子仓）中自动落到真实子仓根，避免整父目录超阈值或跨仓失焦。
 *
 * 祖先链上一个都没有 ⇒ 回 `fallbackRoot`（**不是**「判出它是个项目」）。调用方据此落根后仍要过
 * `store.mjs` 的 `syncGraph` 总闸，在那里被明确拒掉并出可见降级说明 —— 不在这里静默返回一个假根。
 */
export function resolveProjectRootForFile(filePath, fallbackRoot) {
  const fb = resolve(String(fallbackRoot ?? "."))
  const raw = String(filePath ?? "").trim()
  if (!raw) return fb
  const abs = isAbsolute(raw) ? resolve(raw) : resolve(fb, raw)
  let cur = existsSync(abs) && statSync(abs).isDirectory() ? abs : dirname(abs)
  while (true) {
    if (hasProjectMarker(cur)) return cur
    const parent = dirname(cur)
    if (parent === cur) break
    cur = parent
  }
  return fb
}

/**
 * 若 `dir` 本身无项目标记，则发现其直接子目录中的项目根 —— **只认 `PROJECT-MANIFEST.json`**。
 *
 * 回执的 `hasManifest` 因此恒为 `true`：字段留着是为了消费面的解构与排序不改名（那份排序现在恒等），
 * 不是「将来还可能有两档」。要判「这个仓有没有出边」请用 `declared-repos.mjs` 的同名字段，两处不是同一件事。
 */
export function discoverSubProjects(dir) {
  const abs = resolve(String(dir ?? "."))
  if (!existsSync(abs) || hasProjectMarker(abs)) return []
  let entries
  try { entries = readdirSync(abs, { withFileTypes: true }) } catch { return [] }
  const found = []
  for (const e of entries) {
    if (!e.isDirectory()) continue
    if (e.name.startsWith(".") || e.name.startsWith("_") || e.name === "node_modules") continue
    const child = join(abs, e.name)
    if (hasProjectMarker(child)) found.push({ name: e.name, root: child, hasManifest: true })
  }
  return found.sort((a, b) => (Number(b.hasManifest) - Number(a.hasManifest)) || a.name.localeCompare(b.name))
}

/**
 * 查询根的判定单源（P0-3 `target` 上溯）：目标绝对路径 ⇒ 由图谱真正要建的那棵树的根。
 *  - 目标不存在 ⇒ `{ ok: false, reason: "missing" }`（调用面据此报错，不静默换成会话锚）；
 *  - 目标是档 ⇒ 从其目录起算；
 *  - 目录带项目标记（`PROJECT-MANIFEST.json`）⇒ 就是它；
 *  - 自己无标记但祖先链上有 ⇒ **最近**那个（子目录入参自动上溯到项目根，不按子目录建图）；
 *  - 祖先链也无标记但直接子目录含项目根 ⇒ `{ ok: false, reason: "workspace", candidates }`
 *    （多项目父工作区：由调用面决定拒绍还是按既有行为列子仓清单，绝不当一棵树建图）；
 *  - 以上都不成立 ⇒ `{ ok: false, reason: "no-manifest" }` —— **不在任何项目里就不建图**（需求 F3）。
 *
 * 末一条是本函数在 2026-12-13 改的全部：旧形在这里回「就是它自己（独立目录，不强绑 manifest）」。
 * 那条路存在一天就长出了 2822 个库 ∥ 543MB，其中两张是容器目录的图（128.5MB + 72.4MB）。现在判不出就拒。
 * @param {string} absTarget 目标绝对路径（目录或档）
 * @returns {{ok: true, root: string} | {ok: false, reason: "missing"|"workspace"|"no-manifest", abs: string, candidates?: Array<{name: string, root: string, hasManifest: boolean}>}}
 */
/**
 * 判根失败时给人看的那句原因（三个命令面 `graph gc` ∥ `graph golden` ∥ `graph rebuild` 共用一份措辞）。
 *
 * 为什么要单源：这三处原先各写一份三元式 `r.reason === "missing" ? "cwd 不存在" : "多项目父工作区"`，
 * 而 `resolveQueryRoot` 在 2026-12-13 多了第三种失败形 `no-manifest`（批 #245 项目闸）—— 那两处的
 * 「否则」分支会把它说成「多项目父工作区」，等于给出一条不存在的出路（传 --root 指到子仓可以，
 * 但读者会先去找「哪来的多个仓」）。原因文本跟着 reason 走，新增 reason 只改这里一处。
 *
 * @param {{reason?: string, abs?: string}} r `resolveQueryRoot` 的失败回执
 */
export function rootReasonText(r) {
  switch (r?.reason) {
    case "missing": return "目标路径不存在"
    case "workspace": return "多项目父工作区，这棵树不是单一项目根"
    case "no-manifest": return "祖先链与直接子目录都没有 PROJECT-MANIFEST.json —— 该目录未被声明为项目"
    default: return r?.reason ? `未知判根失败（${r.reason}）` : "判根失败"
  }
}

export function resolveQueryRoot(absTarget) {
  const abs = resolve(String(absTarget ?? "."))
  let st
  try { st = statSync(abs) } catch { return { ok: false, reason: "missing", abs } }
  const dir = st.isDirectory() ? abs : dirname(abs)
  let cur = dir
  while (true) {
    if (hasProjectMarker(cur)) return { ok: true, root: cur }
    const parent = dirname(cur)
    if (parent === cur) break
    cur = parent
  }
  const candidates = discoverSubProjects(dir)
  if (candidates.length > 0) return { ok: false, reason: "workspace", abs: dir, candidates }
  return { ok: false, reason: "no-manifest", abs: dir }
}
