aliases: 截屏, 截图, screen capture, screenshot, 拍屏

把本地屏幕（或指定区域）拍成 PNG 送进会话——**产生**一张新图，不是读已有文件（读已有图用 `read_image`）。两种典型用法都是本地屏捕：

- **本地调试 TUI**（比如 thincoder 自己）：TUI 跑在本地终端，截本地屏幕就截到 TUI 画面。
- **ssh 远端 TUI**：远端 TUI 的画面画在**你的本地终端**里（ssh 只传文本流），所以截本地屏幕 = 截远端 TUI——远端无需任何动作、无需 X11、无需图形栈。

参数：
- region（可选）：`"x,y,width,height"` 截指定区域（例如只截 TUI 窗口那一块 `"100,100,800,600"`）；不传 = 截全屏（整屏；win32 取虚拟桌面，linux/darwin 取根窗口/整屏）。

回执：`{ text, images }` JSON——text 点明临时落点与尺寸，images 携 data-url 图部；与 `read_image` 同形，注入链同一条。

注意：
- 平台实现：Windows = PowerShell + `System.Drawing.CopyFromScreen` ∥ Linux = `import -window root`（ImageMagick，区域用 `-crop`，需 X11）∥ macOS = `screencapture -x`。
- 临时 PNG 落 `tmpdir()`，**不删**（与 `read_image` 同口径：落点是用户的盘，要复用 ∥ 要清都在那里）。
- 需要接受图像输入的模型；非视觉模型显式拒（图部入史会在每次后续请求 400，宁拒不毒化——与 `read_image` 同闸）。
- 10 秒超时；PNG 超 15MB 被拒（提示改用更小的 region）。