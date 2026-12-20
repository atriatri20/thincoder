# 本地开发备忘（codex-ui 分支）

本分支 = ThinCoder 桌面端 Codex 风格 UI 改造（工作区布局 ∕ 对话折叠 ∕ 会话管理等，详见 commit 信息）。
以下为本地环境要点——`npm install` 或换机器后需要重做：

## core 源码联接（关键）

桌面端 `node_modules/@thincoder/core` 默认是 **npm 发布版拷贝**——改 `thincoder-core/` 源码不会生效。
必须建目录联接（上游 CI 用 npm link 同理）：

```bat
cd thincoder-desktop
rmdir /s /q node_modules\@thincoder\core
mklink /J node_modules\@thincoder\core ..\thincoder-core
```

验证：`grep -c assistantRealFrame node_modules/@thincoder/core/context-push.mjs` 应 ≥ 1。
（renderer/ 下的改动不受影响——直接从仓库伺服。）

**CLI ∕ VSC 同理（2026-10-10 补）**：`thincoder-cli` ∕ `thincoder-vscode` 的 `@thincoder/*` 链同样必须指向本地源码
（`npm install` 会按 registry 版覆盖）。一次建齐五链：

```bat
node scripts/dev-link.mjs
```

（`--check` 只读判漂移；`--force` 可把 desktop 的**物化副本**换回联接——打包前仍应 `materialize-deps`。）
CLI ∕ VSC 端源码现已直接消费核新导出（如 `effortDefaultFor`）⇒ **链缺位 = 端侧启动即报「无该导出」**，非静默降级。

## Electron 二进制（中国网络）

```bat
set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
node node_modules/electron/install.js
```

## 独立打包（fork 更新源已裁 · 2026-10-05）

上游源 `https://thincoder.com/downloads/` 活发版（latest.yml 现 0.10.3 > fork 版本 ⇒ 装即被静默覆盖）。
已三层独立化：① `electron-builder.yml` win 目标 `publish: null` ⇒ 零 `app-update.yml` 随装；
② `main.mjs` 武装门加 feed 在位校验（无 feed ⇒ 更新面不武装，手动检查静默忽略——与 dev 同语义）；
③ 版本号携 fork 标记（`0.10.3-x.1（fork 构建号不带 codex 字样——用户 2026-10-05 起改 `0.10.3-x.N`）`）。`check-dist.mjs` 改双契约感知（feed 在场 = 上游断言；
不在场 = 反向断言产物零 app-update.yml）。**升级 = 手动装新包**；若日后恢复自动更新，把 win `publish: null`
摘掉并指自有源即可。注意 AppImage（linux）仍带上游 publish——fork 若发 Linux 需同样处理。

## 打包

```bat
set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
set ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/
npm run package
```

**打包会改写源 `package.json`（2026-10-10 实测）**：electron-builder 在「searching for node modules
pm=npm」步把**产物用精简版**（去 `scripts` ∕ `devDependencies` ∕ 尾换行）写回了**源档** —— 不还原的后果 =
下次 `npm run package` 直接跑不起来（`scripts` 没了）。打包后**必须**：

```bat
git checkout -- thincoder-desktop/package.json
```

**dist 残留闸**：`postpackage`（`scripts/check-dist.mjs`）扫 `dist/` 根下 `ThinCoder-Setup-<版本>.exe`
（含 AppImage ∕ deb）——**含非源版本的旧产物即判红**。旧包别删，挪进子目录即可（子目录不匹配该模式）：

```bat
mkdir dist\_prev-<旧版本>
move dist\ThinCoder-Setup-<旧版本>.exe dist\_prev-<旧版本>\
```

**未签名**为常态（证书库无指纹 ⇒ `[win-sign] ⚠` 跳过，构建零失败）；「已签」只在证书 token 在场时达成。

## GitHub Releases（fork 构建发布）

```bat
gh release create v0.10.3-x.N dist/ThinCoder-Setup-0.10.3-x.N.exe -R atriatri20/thincoder --target codex-ui --title ... --notes ...
```

- **必须显式 `-R atriatri20/thincoder`**——本仓双 remote，gh 默认解析到 upstream（xinbo-tech）⇒ 404。
- 仓库私有 ⇒ Release 及资产私有（个人下载库 ∕ 版本史）；首例 = v0.10.3-x.5。

## 冒烟

```
npm run quickcheck   （用系统 Edge；9 段全绿 = 可交付）
```

## 已知待办

- 会话归档：后端无 `session:archive` 通道，需 core 层（manifest 归档标志 + listSlots 过滤 + 新通道）——未做。
- 上游同步：本分支与 `main`（xinbo-tech 镜像）会漂移，pull 后重点核对 `renderer/index.html` 链序、
  `views/settings.mjs`、`mount-sessions.mjs wireFace` 透传、core 四文件（reasoning 持久化）。
- **对话流跟随态的十处 fork 落点**（2026-12-20 批，合并上游后逐处核对；批测试 `docs/batches/2026-12-20-chat-follow-intent.test.mjs` 的
  ⑩–⑭ ∕ ⑲–㉓ 是它们的契约）：`views/chat.mjs` 的 `runAfterConstruct` 三处调用（整树构造 ∕ 结算径读数 `t0` 前 ∕ `t1` 前）；
  `app.mjs` 的 `paintChat` 三处（同尾跳过须「窗内块数 = 已挂块数」且账面窗起点取 `model.hidden`；跟滚后续帧收窗回 150；
  帧体改名 `paintChatFrame`、`paintChat` = 外包 `runPinBatch`）+ `revealBlock`（轮导航跳转出口）；滚动接线两处（`onFollow` 在位；
  `onUnfollow` 只认 `chat-follow` 的近期滚动输入）；`views/chat-text.mjs` `pinReasoning` 一处（写入经 `chat-pin.mjs` `pinFace`）。
- **第二档的 fork 落点**（2026-12-20 · 观感四项，批测试 `docs/batches/2026-12-20-tier-two-look.test.mjs`）：`index.html` 侧栏槽内的
  静态拖柄；`mount-sidebar.mjs` `paintSidebar`（只换 `.sidebar-body`，不再清槽）；`views/statusline.mjs`（段表与模型去掉 `context` 段、
  导入面去掉 `contextSegment`）；`views/settings.mjs` `themeBody`（外观段第三行 + `uiFontNode`）与 `settingsModel` 的 `uiFont` 键；
  `mount-settings-exits.mjs` 的 `onSetUiFont`；`mount-settings.mjs` `SETTINGS_KEYS` 含 `uiFont`；`app.mjs` 三处装配
  （`attachContextRing` 在 `attachComposer` 之后、`initSidebarWidth` 在 `initPoolCollapse` 之后、`initUiFont` 并入主题播种行）
  + `refreshSidebarResizerLabel` 两处；`beauty.css` 里核件输入区字号覆写（运行时注入的核件样式晚于本表，靠多一类压过）。
- **对话流真正的按轮虚拟化**（屏外轮卸载）未做：原先实测翻旧历史每涨 300 块卡 0.1–0.65 秒，CPU 剖面 32% 在上游
  `views/chat-text.mjs` `pinReasoning`（逐块强制排版——已改按帧批量，见下「推理钉底批」）。改后复测（5057 块会话上滚到顶，
  41 记滚轮 8.9 秒）：>100ms 帧 0、最大 83ms、p95 50ms；上滚途中仍会有几十毫秒的顿挫，按轮卸载要做须连同上游帧账本
  一起重写，单独立项。

## 远端（2026-10-05 起）

- `origin` = `atriatri20/thincoder`（**私有仓库**——工作备份，codex-ui 为主分支）
- `upstream` = Gitee `shanghai-xinbo/thincoder`（`https://gitee.com/shanghai-xinbo/thincoder.git`，2026-12-19 起——
  官方 GitHub 镜像 `xinbo-tech/thincoder` 已于 2026-12-12 转私 404；匿名 fetch 可用，同步上游用 `git fetch upstream`）
- gh CLI 走代理需显式：`HTTPS_PROXY=http://127.0.0.1:7897`（git 自身已配代理，不受影响）

## 对齐 ZCode 4 · 第一档（2026-12-20）

参照 ZCode 4.2 开源源码 + 本机 4.2.1 编译样式（取法见会话记忆 `zcode-ui-reference-source`）。三个取舍项未动：主题色联动 ∕ 胶囊按钮 ∕ 悬浮输入面板。

**项 1 · 对话流落形与跟随**（新档 `renderer/flow-hooks.mjs` ∕ `chat-density.mjs` ∕ `chat-follow.mjs`）
- 首屏「末轮全展开再收起」的真根因 = 历史预载每页整窗重挂 + 工作过程折叠靠 200ms 去抖补 ⇒ 每页都画一遍展开态。
  修 = 构造刻钩子：折叠在脱离树上先落形，挂上即终态（`chat-work` 登记，`views/chat.mjs` 三处调用）。
- 「离底 170px + 回到最新药丸 + 渲染窗涨到 1200 块」的根因有两层：① `beauty.css` 的 `.block { content-visibility: auto }`
  让新挂块首帧按 320px 估算高排版、下一帧才落真实高度（490 ↔ 320 单帧往返，加载后持续 2~3 秒），贴底写落在估算布局上；
  ② 这些布局变动派发的 scroll 事件被上游按几何判成「用户上滚」，而 `onFollow` 整行自 2026-10-06 起被并进上一行注释 ⇒ 停跟后永不复跟。
  修 = 虚拟化只在窗内块数 > 300 时启用（流根 `flow-dense` 类）；停跟只认近期真实滚动输入；`onFollow` 修回。
- 回到底之后窗收回 150 块（上滚翻旧历史增长的窗不再常驻；游离节点强制 GC 后回落，无泄漏）。
- 实测（5057 块会话）：首块 1.48s；落底 150 块 ∕ 6089 节点；120Hz 满帧；空白帧 0/156。

**项 2 · 面板框架**（`beauty.css` 工作区布局段）：窗底上三块独立面板（侧栏 ∣ 对话 ∣ 活动池），面板间 4px、距窗缘 6px，
各自 1px 边线 + 圆角、无投影；统一 Header ∥ 状态栏仍是满宽窗级件（改落窗底，不做白底横条）。原零缝覆盖撤销。

**项 3 · 设置**：字段行改两栏（`minmax(0,1fr)` 文字列 + 右对齐控件列，控件下限沿用 12rem ∕ 模型槽 24rem 两条口径），
组成卡 + 细线分行，段壳让位——agent 参数 33 行折行标签 21 → 0。列表行（渠道 ∕ 模型 ∕ MCP 卡）未改。
搜索 = 新档 `renderer/settings-search.mjs`：导航卡顶部搜索框，当前段行过滤 + 命中高亮 + 各段命中数徽标，回车跳下一段、
Esc 先清查询。设置树每次重绘整棵重建 ⇒ 搜索框在重建后回填（查询 ∕ 焦点自持）；**读数必须值变才写**（同值重写会触发自观察循环）。

**探针注意**：构造刻折叠生效后窗内首块从首帧起就是隐藏的，Playwright `waitForSelector` 只认首个匹配且要求可见 ⇒ 干等；
改轮询 `querySelectorAll(...).length`。

**项 1 补 · 轮导航数据驱动**（`renderer/minimap.mjs` 重写 + `app.mjs` `revealBlock`）
- 根因：刻度条扫的是已挂 DOM，渲染窗恒为尾侧 150 块 ⇒ 长会话只剩末几轮（用户实测「统一显示 5 条，不知道对话长短」）。
  ZCode `ConversationTurnNavigator` 的条目取自完整轮目录（`renderUnits`），内容按需挂载。
- 修 = 条目读 `store.blocks`（历史预载链已把全部页读入状态）里的全部用户提问；已挂块恒为尾侧 N 块 ⇒ 块下标 =
  窗头下标（总块数 − N）+ 窗内序，活动轮只量已挂块。
- 轨距恒 10px、**不压缩**（ZCode `estimateSize: () => 10` + 轨 `overflow-y-auto` 藏滚动条同形；用户裁定：视觉一致优先——第一版
  「压到 4px 全列可见」已撤）：条目超出轨高 ⇒ 鼠标在轨上滚动即滚轨（对话流不动、不停跟）；活动刻度出轨 ⇒ 轨滚到其居中位；
  轨原已到底 ⇒ 条目增减后仍粘底（否则新刻度落在轨的可视缘外——真机 185 条时轨停在 747/757、末条被裁）。
  实测（5057 块 ∕ 185 问）：列高 1850、轨高 1101，滚轮↑ 轨 757 → 0，点击轨内首刻度同步 244ms，回到底轨滚回末端。
- 点击 = `onJump(块下标)` → `revealBlock`：先停跟（点击落在流外，没有滚动意图可判）→ 目标在头侧窗外 ⇒ 渲染窗按需增长到含该块
  → 同步重画 → instant 滚到位；回到底之后由 `returnToLatest` 的延时补帧收窗回 150（平滑回底窗内不出帧）。
- 窗恒尾锚 ⇒ 跳到很早的一轮会把「该轮到末尾」整段挂上（5057 块会话 537ms；1616 块 48ms）；按轮卸载见「已知待办」。

**项 1 补 · 推理钉底批**（新档 `renderer/chat-pin.mjs`；`views/chat-text.mjs` `pinReasoning` 一行 + `app.mjs` `paintChat` 外包）
- 长会话跳转实测卡 2.4–7 秒，92% 在上游 `pinReasoning`：每个新建推理块读一次 `scrollHeight`（内容区钉底），而读数落在挂载
  循环里——每次插入都把布局标脏 ⇒ 逐块读 = 逐块一次强制同步布局（229 次布局 3.3s + 243 次样式重算 2.9s）。渲染窗 ≤ 150 块时无感。
- 修 = 帧内钉底只入队（零读），`paintChat` 出口一次冲刷（首个读数强制一次布局，其后已净）；批外调用同步钉底 = 原行为。
  改后：跳最旧 7009 → 537ms，跳中段 2408 → 195ms。
- 诊断口径：CDP `Performance.getMetrics` 的布局 ∕ 样式次数 + `Profiler` 按函数自耗时聚合（强制布局的耗时记在发起读数的 JS 函数名下）。

**探针注意（侧栏）**：有同名项目组（两个 `stock_screener`）——定位会话行用「项目行 `data-project` + 其后会话行 `data-key`」，
别按标题取第一个；非当前项目的行点击 = 开项目并接续其活跃会话（要切到该行得再点一次）；切换后要等 `activeSession` 落定
再读数（否则读到的是上一个会话）。

## 对齐 ZCode 4 · 第二档（观感 · 2026-12-20）

四项，批测试 `docs/batches/2026-12-20-tier-two-look.test.mjs`（9 例）。

**项 4 · 工具行去卡片**（`beauty.css` `.block-tool` 族）
- 卡壳三件（描边 ∕ 底色 ∕ 投影）与圆角全撤。头行 = 弱化色单行（悬停只提亮文字、不出底），工具名稍深；展开结果 = 行下的
  淡填充圆角块（左缘与头行文字同线，最高 240px 自滚）。ZCode `ToolSummaryRow` 同形：一行文字、行距 12px。
- 实测对照（同一轮 149 条工具行）：改前是一叠浅灰描边卡，改后是夹在叙述文字之间的安静文字行。

**项 5 · 上下文用量圆环**（新档 `renderer/context-ring.mjs`）
- 本 fork 原先没有圆环——上下文读数是状态栏的一行文字。现在读数移到输入区控件行右端（附加钮左侧）：28px 幽灵钮 + 14px 圆环
  （ZCode `ai-elements/context.tsx` `ContextIcon` 同值：半径 10 ∕ 线宽 4 ∕ 底环 25% · 进度弧 70% · 起点在 12 点）。
- 悬停 ∕ 聚焦出卡：标题 + 「已用 / 上限 (百分比)」+ 进度条 + 缓存命中率（≥ 78% 才出，ZCode 同门）。≥ 80% 环与进度条转警示色。
- 数据零新 IPC：`usage[会话键]`（核 `ev:usage` 的百分比——**分母是预算上限，可低于模型窗口**）+ `usageTokens[会话键]`；上限由两读数
  反推（恒与显示的百分比自洽）。读数可越 100：环钳到满，数字照实显示（与核「不封顶」口径一致）。无读数 ⇒ 圆环不出。
- 不写 `title`（`title-tips.mjs` 会接管成浮窗卡 ⇒ 叠出两张卡）。
- 状态栏 `context` 段随之退场（`views/statusline.mjs`；`contextSegment` 保留在场以备还原）。

**项 6 · 界面字号**（新档 `renderer/ui-font.mjs` + 外观段数值输入）
- ZCode 规格同形：12–20px 数值输入、默认 14、回车或失焦提交；只驱动字号变量，图标和布局尺寸不动。
- 载体 = `documentElement` 的 inline `--fs`（上游样式全走 `font-size: var(--fs)` 单源）；缺省值摘 inline（零覆写）。
  `beauty.css` 里 59 处写死的文字像素值改成 `calc(var(--fs) ± Npx)`（一次性转换）。**坑**：转换脚本只认 `font-size:` 声明，
  `font: 字重 Npx/行高` 简写里的字号全数漏网（7 处文字——刻度悬停预览两条 ∕ 工作过程标题行 ∕ 设置动作钮 ∕ 侧栏菜单项 ∕
  重命名输入框 ∕ 侧栏搜索框），是发版前冒烟的**步进探针**（临时抬 inline `--fs` 量实算字号）查出来的，手工补转。
  21 处字形件（伪元素图形 ∕ 图标钮）保持固定像素——含 📂 打开项目钮（曾被误当文字转掉）、重命名行 ✓ ∕ ✕、池折叠把手 »；
  白名单按规则选择器判，`font` 简写一并纳入契约（批测试 ⑥）。
- 核件输入区样式（运行时注入 ⇒ 晚于本表）写死的 12 ∕ 11px 靠「多一类」压过（`.ctrl-btn.ctrl-btn` 形）。
- 坑：提交前须**先把归一后的值写回输入框再调出口**——出口写 store 会同步触发设置面重绘，重绘的草稿保真捕获的是此刻输入框里的值；
  顺序反了新节点带着越界原值「30」回来。另 `Number("")` 是 0，空串要先拦（否则被钳成下限 12）。

**项 7 · 侧栏可拖宽**（新档 `renderer/sidebar-width.mjs` + 骨架静态拖柄）
- 数值参照 ZCode `WorkspaceShellLayout`：默认 ∕ 最小 264px，最大 = 窗宽一半（样式 `max-width: 50vw` 钳制；松手后读回实宽落存储）。
  键盘：拖柄聚焦后 → +16px ∕ ← −16px。
- 拖柄是侧栏槽内的静态件 ⇒ `paintSidebar` 改为只换内容根 `.sidebar-body`（原 `clear(root)` 会把它清掉）；指针监听挂
  `document` ∕ `window`（拖动跨重绘不断），按下时指针捕获。
- 实测：真实鼠标拖 264 → 474（落存储），面板间距保持 4px；拖到超限落到 1280（= 窗宽一半）；拖回 264；折叠态拖柄隐藏。

**探针注意**：开发实例的窗口开在桌面上——探针合成拖动期间，**用户真实的鼠标划过窗口会混进同一次拖动**
（读到 474 → 1280 的怪值、悬停卡被带走），不是功能问题；要稳定的读数用聚焦触发或直接写内联值驱动。
