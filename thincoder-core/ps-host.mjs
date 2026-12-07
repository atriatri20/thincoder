/**
 * ps-host.mjs — PowerShell 宿主选择**单源**（Gitee #IKX4TX）。
 *
 * 为什么存在：Windows 上有多处「借 PowerShell 干一件事」的辅助路径（剪贴板、进程枚举、浏览器
 * 进程列表）。它们原先各自硬编码 `powershell.exe` —— Windows PowerShell 5.1，系统自带。用户装了
 * PowerShell 7（`pwsh`）时，主链（bash 工具，经 `config.shell`）确实跑 7，但这些辅助路径仍悄悄跑
 * 5.1：会话头块写着 `Shell: PowerShell (pwsh) 7.4.6`，而有些命令的行为与编码来自 5.1。这是代码
 * 侧唯一指向「版本不一致」的地方，与 Gitee #IKX4TX 报告的现象**相符**——但报告者只给了截图，未见
 * 具体界面与操作，故记为相符而非铁证（与设计档 `TOOLS.md` §4 同口径）。
 *
 * 判据 = **优先 `pwsh`，回退 `powershell.exe`**。
 * - 不读 `config.shell`：那个键说的是「bash 工具用哪个执行器」，辅助路径问的是另一个问题——这台
 *   机器上有没有更新的 PowerShell 宿主。把两者绑在一起，会把「shell 设为 bash」的用户突然拖去用
 *   pwsh 跑剪贴板，那不是他的意思。
 * - 不加配置键、不加环境变量：没有新键就没有新的消费点与设置 UI 义务（需求 `TOOLS.md` §1）；环境
 *   变量只作显式值引用、不为同一行为添隐式回退（设计 `CONFIG.md` §4）。**运行期没有开关**：生产
 *   消费点按各自已有的平台判据调用（`listProfileProcs` 透传它的 `platform`，另两处在 win32 分支内），
 *   形参注入缝只服务于单测与判据验证。
 * - 探测不起子进程：扫 `PATH` 找 `pwsh.exe`，再退常见安装路径（形同 `shell-candidates.mjs` 的
 *   `GIT_BASH_PATHS` 先例）。同步、零 exec 成本、可注入 `pathExists` 独立验证。
 *
 * 不含 `agent-tools/ssh-vault.mjs`：那一档用 DPAPI 加密保存 SSH 凭据，换 PowerShell 版本后旧密文
 * 能否解开未经实测（本机无 `pwsh`），猜错的代价是用户已存凭据全部失效。它保持 5.1，理由记在
 * `docs/core/design/TOOLS.md` §4 与本批批档。
 */
import { existsSync } from "node:fs"
import { join } from "node:path"

/** PowerShell 7 的常见安装位置（PATH 未命中时的第二判据；与 `GIT_BASH_PATHS` 同形）。 */
const PWSH_INSTALL_PATHS = Object.freeze([
  "C:\\Program Files\\PowerShell\\7\\pwsh.exe",
  "C:\\Program Files\\PowerShell\\7-preview\\pwsh.exe",
])

/** 回退宿主：Windows 自带的 Windows PowerShell 5.1（改前行为，逐字不变）。 */
export const POWERSHELL_FALLBACK = "powershell.exe"

/** memo（进程生命周期 + 按 PATH 键控——同 `shell-identity.mjs` 的 memo 先例）。 */
let _memo = { key: null, value: null }

/** 测试缝：清 memo（注入夹具后必须清，否则旧 PATH 的读数串味）。 */
export function _resetPowerShellHostForTest() {
  _memo = { key: null, value: null }
}

/**
 * 选一个 PowerShell 宿主命令。
 *
 * @param {{ platform?: string, env?: Record<string,string|undefined>, pathExists?: (p: string) => boolean }} [io]
 *   注入缝——缺省 = 真实平台 ∥ `process.env` ∥ `existsSync`（生产调用点零改）。
 * @returns {string|null} `"pwsh"` ∥ 绝对路径 ∥ `"powershell.exe"`；非 win32 ⇒ `null`（那里没有
 *   PowerShell，调用方都在 win32 分支内，取到 `null` 说明调用点写错了）。
 */
export function resolvePowerShellHost({ platform = process.platform, env = process.env, pathExists = existsSync } = {}) {
  if (platform !== "win32") return null
  // `Path` 与 `PATH` 在 Windows 上都可能出现（内核不区分大小写，但对象键区分）。
  const pathVar = String(env?.PATH ?? env?.Path ?? env?.path ?? "")
  const key = pathVar
  if (_memo.key === key) return _memo.value
  const value = detect(pathVar, pathExists)
  _memo = { key, value }
  return value
}

/** 判定序：PATH 里的 `pwsh.exe` → 常见安装路径 → 回退 5.1。 */
function detect(pathVar, pathExists) {
  for (const dir of pathVar.split(";")) {
    const trimmed = dir.trim().replace(/^"|"$/g, "")
    if (!trimmed) continue
    if (pathExists(join(trimmed, "pwsh.exe"))) return "pwsh"
  }
  for (const candidate of PWSH_INSTALL_PATHS) {
    if (pathExists(candidate)) return candidate
  }
  return POWERSHELL_FALLBACK
}
