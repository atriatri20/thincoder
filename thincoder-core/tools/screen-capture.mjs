/**
 * screen-capture.mjs — 屏捕工具（台账 #277 · 2026-12-15 用户裁定「我要的就是截屏器，
 * 比如本地调试 thincoder TUI，或 ssh 远端跑 TUI，希望截图调试」）。
 *
 * 与 `read_image` 的分工：read_image 读**已存在的图文件**，screen_capture **产生**图。
 * 两者都是 multimodal 工具（回执 = `{ text, images }` JSON，经 record-results 注入会话），
 * 但 screen_capture 多一步：先在本地拍一张，再编码成 data-url 返回。
 *
 * 平台实现：
 * - Windows：PowerShell + System.Drawing.CopyFromScreen（实测：1920×1080 全屏 179KB）
 * - Linux：`import -window root`（ImageMagick，区域用 `-crop WxH+X+Y`，需 X11）
 * - macOS：`screencapture -x`（区域 `-R x,y,w,h`；系统自带）
 *
 * 两种典型用法（用户裁定的原话）：
 * 1. **本地调试 TUI**：TUI 跑在本地终端，截本地屏幕 = 截 TUI 画面
 * 2. **ssh 远端 TUI**：远端 TUI 的画面**画在本地终端**（ssh 只传文本流），截本地屏幕 = 截远端 TUI
 *    ⇒ 两种情形都是本地屏捕，远端无需任何动作、无需 X11、无需图形栈。
 *
 * 参数：
 * - region（可选）：`"x,y,width,height"` 格式截指定区域（只截 TUI 窗口那一块）；不传 = 截全屏（虚拟桌面）
 *
 * 回执：与 read_image 同形 `{ text, images }`——text 点明落点与尺寸，images 携 data-url 图部。
 * 临时 PNG 落 `tmpdir()`（与 read_image 的暂存点同目录），不删（与 read_image 同口径：落点是用户的盘）。
 *
 * 视觉闸：与 read_image 同——非视觉模型显式拒（图部入史会在每次后续请求 400，宁拒不毒化）。
 */

import { execFileSync } from "node:child_process"
import { readFileSync, existsSync } from "node:fs"
import { randomBytes } from "node:crypto"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { specForModel } from "../model-specs.mjs"
import { resolvePowerShellHost, POWERSHELL_FALLBACK } from "../ps-host.mjs"
import { DESC } from "./shared.mjs"

const MAX_IMAGE_BYTES = 15_000_000 // 与 read_image 同值（15MB；20MB base64 ≈ 15MB raw）

/**
 * region 单点校验（评审 #2）：恰好四段 ∥ 整数值 ∥ 宽高为正——三支平台共用同一份解析。
 * 负坐标**合法**（左侧副屏的虚拟桌面坐标为负），不拒。
 * 旧形三处写法不同：win32 ∥ linux 用 `parseInt`（截断且允许多余字段），darwin 根本不过校验——同一机制三套拒绝面。
 * @returns {{x:number,y:number,w:number,h:number}|null}
 */
function parseRegion(region) {
  const parts = region.split(",")
  if (parts.length !== 4) return null
  const nums = parts.map((s) => {
    const t = s.trim()
    if (!/^-?\d+$/.test(t)) return NaN
    return Number(t)
  })
  if (!nums.every(Number.isSafeInteger)) return null
  const [x, y, w, h] = nums
  if (w <= 0 || h <= 0) return null
  return { x, y, w, h }
}

/**
 * 平台屏捕命令（Windows ∥ Linux ∥ macOS）。导出供测试在假造平台下断言命令形（台账 #277 评审 #4）。
 *
 * 评审轮 2 #1：返回形从「整串命令」改为 `{ file, args }`，执行走 `execFileSync`——
 * `execSync` 默认过 shell（win = `cmd.exe /d /s /c` ∥ POSIX = `/bin/sh -c`），两条 shell 都会吃引号：
 * 含空格的路径在参数面上被切成两段。argv 数组不过 shell ⇒ 路径与元字符都不被解释。
 * 注：评审原断言「win32 的 -EncodedCommand 仍被 cmd 切」在实测上不成立（base64 无空格无引号，cmd 原样透传），
 * 但修法按评审口径采纳——与 linux ∥ darwin 同口径，一处执行面。
 * @param {string} outputPath — 落盘路径（PNG）
 * @param {string|null} region — "x,y,width,height" 或 null（全屏）
 * @returns {{file:string,args:string[]}}
 */
export function captureCommand(outputPath, region) {
  // 落点不得含单引号（评审 #3：三支共用、在拼任何命令之前拒——旧形只装 win32 且顺序装反，`''` 转义成了死代码）。
  if (outputPath.includes("'")) {
    throw new Error("invalid output path — it must not contain a single quote")
  }
  const parsed = region ? parseRegion(region) : null
  if (region && !parsed) {
    throw new Error(`invalid region "${region}" — expected "x,y,width,height" (four integers, positive dimensions; negative coordinates are allowed for secondary screens)`)
  }
  const platform = process.platform
  if (platform === "win32") {
    // PowerShell + System.Drawing。脚本经 **base64 + `-EncodedCommand`** 交给 PowerShell（评审轮 1 #1：
    // 不再拼外层双引号）；宿主经仓内单源 `ps-host.mjs`（评审轮 2 #4：pwsh 优先 ∥ 回退 5.1）。
    // 程序集按需装（评审轮 2 #8）：`System.Windows.Forms` 只在全屏支被消费。
    let ps = "Add-Type -AssemblyName 'System.Drawing';\n"
    // DPI 声明（台账 #278 评审 #2）：声明本进程 DPI-aware ⇒ VirtualScreen / CopyFromScreen 出物理像素，
    // 与 desktop_control 的 user32 物理坐标同一坐标系——缩放≠100% 时两侧不差缩放因子。
    // 本机 100% 缩放下行为不变（声明前后都是物理像素）；高缩放机上是真修复。
    ps += `Add-Type -Namespace N -Name Dpi -MemberDefinition '[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool SetProcessDPIAware();'\n[void][N.Dpi]::SetProcessDPIAware()\n`
    // #308 B：截图里画光标（GDI CopyFromScreen 不含光标）——C# 定义塞进同一段 PS 脚本。
    ps += [
      "Add-Type -TypeDefinition @'",
      "using System;",
      "using System.Runtime.InteropServices;",
      "public static class CursorMark {",
      "  [StructLayout(LayoutKind.Sequential)] public struct PT { public int X; public int Y; }",
      "  [StructLayout(LayoutKind.Sequential)] public struct CI { public int cbSize; public int flags; public IntPtr hCursor; public PT pt; }",
      "  [DllImport(\"user32.dll\")] static extern bool GetCursorInfo(ref CI pci);",
      "  [DllImport(\"user32.dll\")] static extern bool DrawIconEx(IntPtr hdc, int x, int y, IntPtr hIcon, int cx, int cy, int istep, IntPtr hbr, int flags);",
      "  public static void Draw(IntPtr hdc, int ox, int oy) {",
      "    CI ci = new CI(); ci.cbSize = Marshal.SizeOf(typeof(CI));",
      "    if (!GetCursorInfo(ref ci)) return;",
      "    if ((ci.flags & 1) == 0 || ci.hCursor == IntPtr.Zero) return;",
      "    // 按光标位图左上角落点（箭头光标 hotspot=(0,0) 精确；I-beam 等会略偏右下）",
      "    DrawIconEx(hdc, ci.pt.X - ox, ci.pt.Y - oy, ci.hCursor, 0, 0, 0, IntPtr.Zero, 3);",
      "  }",
      "}",
      "'@",
    ].join("\n") + "\n"
    if (parsed) {
      ps += `$bmp = New-Object System.Drawing.Bitmap ${parsed.w},${parsed.h};
$g = [System.Drawing.Graphics]::FromImage($bmp);
$g.CopyFromScreen(${parsed.x},${parsed.y},0,0,$bmp.Size);
$ox=${parsed.x};
$oy=${parsed.y};`
    } else {
      ps += `Add-Type -AssemblyName 'System.Windows.Forms';
$vs = [System.Windows.Forms.SystemInformation]::VirtualScreen;
$bmp = New-Object System.Drawing.Bitmap $vs.Width,$vs.Height;
$g = [System.Drawing.Graphics]::FromImage($bmp);
      $g.CopyFromScreen($vs.X,$vs.Y,0,0,$bmp.Size);
$ox=$vs.X;
$oy=$vs.Y;`
    }
    ps += `
$hdc = $g.GetHdc();
[CursorMark]::Draw($hdc, $ox, $oy);
$g.ReleaseHdc($hdc);
$g.Dispose();
$bmp.Save('${outputPath}', [System.Drawing.Imaging.ImageFormat]::Png);
$bmp.Dispose()`
    const host = resolvePowerShellHost({ platform }) ?? POWERSHELL_FALLBACK
    const encoded = Buffer.from(ps, "utf16le").toString("base64")
    return { file: host, args: ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded] }
  }
  if (platform === "linux") {
    // ImageMagick 的 `import`：全屏 = `-window root` ∥ 区域 = `-crop WxH±X±Y`（两者都直持，无 scrot 依赖）。
    // 需要 X11 或 XWayland；headless 会话上会失败，错句由 execute 的 catch 原样上抛。
    // 评审轮 2 #2：`-crop` 几何的符号由坐标决定（`+-100` 这种序列 ImageMagick 不认）。
    if (parsed) {
      const sx = parsed.x < 0 ? `-${-parsed.x}` : `+${parsed.x}`
      const sy = parsed.y < 0 ? `-${-parsed.y}` : `+${parsed.y}`
      return { file: "import", args: ["-window", "root", "-crop", `${parsed.w}x${parsed.h}${sx}${sy}`, outputPath] }
    }
    return { file: "import", args: ["-window", "root", outputPath] }
  }
  if (platform === "darwin") {
    // macOS：screencapture -x（无声音、无阴影）。区域用 -R x,y,w,h（评审轮 2 #2：解析后的数值重拼）。
    if (parsed) return { file: "screencapture", args: ["-x", "-R", `${parsed.x},${parsed.y},${parsed.w},${parsed.h}`, outputPath] }
    return { file: "screencapture", args: ["-x", outputPath] }
  }
  throw new Error(`unsupported platform "${platform}" — only Windows ∥ Linux ∥ macOS are implemented`)
}

/**
 * 截屏工具：拍本地屏幕（或指定区域），编码成 data-url 返回。
 */
export const screenCaptureTool = {
  name: "screen_capture",
  description: DESC("screen_capture"),
  parameters: {
    type: "object",
    properties: {
      region: {
        type: "string",
        description: 'Optional: "x,y,width,height" to capture a specific region (e.g., "100,100,800,600"). If omitted, captures the whole screen.',
      },
    },
    required: [],
  },
  readonly: true,
  multimodal: true, // returns JSON { text, images } — agent loop converts to multimodal user message

  async execute(args, ctx) {
    // 视觉闸（与 read_image 同）：非视觉模型显式拒——图部入史会在每次后续请求 400，宁拒不毒化。
    const model = ctx?.agent?.provider?.model
    if (model && !specForModel(model).multimodal) {
      throw new Error(
        `Model "${model}" does not support image input — screen_capture is unavailable with this provider. ` +
        `Verify visual output programmatically (file size, dimensions, pixel checks via code) or ask the user to switch to a vision-capable provider.\n` +
        // 评审 #6：屏捕的出路不是「spawn 视觉子代理读图」——它要的是**产生**图；对非视觉模型唯一的真出路是换 provider。
        `模型不支持图像——屏捕无法使用；请换用支持图像的 provider（本工具不产可读文本的替代面）`
      )
    }

    // 非字符串 region = 形错，显式拒（评审轮 3 #2）——静默转全屏会把「传错了」说成「拍了全屏」。
    const rawRegion = args?.region
    if (rawRegion !== undefined && rawRegion !== null && rawRegion !== "" && typeof rawRegion !== "string") {
      throw new Error(`screen_capture: invalid region — expected a "x,y,width,height" string (received ${typeof rawRegion})`)
    }
    const region = typeof rawRegion === "string" ? rawRegion.trim() : null
    // 暂存点名带 4 字节随机段（台账 #277 评审同形，#276 #4）：只读工具可并行——同进程同毫秒两笔不撞同名。
    const rand = randomBytes(4).toString("hex")
    const tempFile = join(tmpdir(), `screen-capture-${process.pid}-${Date.now()}-${rand}.png`)

    // 平台命令执行（argv 数组，不过 shell——含空格的路径不被切；评审轮 2 #1）。
    let argv
    try {
      argv = captureCommand(tempFile, region)
    } catch (e) {
      // 评审轮 2 #6：工具名只加一次（captureCommand 的错句不再自带前缀）。
      throw new Error(`screen_capture: ${e.message}`)
    }

    try {
      execFileSync(argv.file, argv.args, { stdio: "pipe", timeout: 10_000, maxBuffer: 10 * 1024 * 1024 })
    } catch (e) {
      const msg = e.stderr?.toString() || e.message || String(e)
      throw new Error(`screen_capture: capture command failed — ${msg}`)
    }

    // 检查文件是否落盘 ∥ 大小是否超限。
    if (!existsSync(tempFile)) {
      throw new Error(`screen_capture: capture command succeeded but no file was written (${tempFile}) — check platform-specific capture tool availability (Windows: System.Drawing ∥ Linux: ImageMagick ∥ macOS: screencapture)`)
    }
    const buf = readFileSync(tempFile)
    if (buf.length > MAX_IMAGE_BYTES) {
      throw new Error(`screen_capture: captured image is too large (${Math.round(buf.length / 1_000_000)}MB — max 15MB). Try capturing a smaller region.`)
    }

    // 编码成 data-url（与 read_image 同形）。
    const b64 = buf.toString("base64")
    const bytes = buf.length

    // 回执 text 点名落点与 region（尺寸不猜——不解析 PNG 头；region 本身就是尺寸声明）。
    const sizeHint = region ? `region ${region}` : "full screen"
    return JSON.stringify({
      text: `[screen_capture: ${tempFile} (${sizeHint}, ${bytes} bytes)]`,
      images: [{ type: "image_url", image_url: { url: `data:image/png;base64,${b64}` } }],
    })
  },
}