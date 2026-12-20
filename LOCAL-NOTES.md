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
