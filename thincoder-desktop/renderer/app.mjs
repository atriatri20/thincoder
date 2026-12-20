/**
 * app.mjs — 渲染面引导（启动面 · 批档 §2.4）：`DOMContentLoaded` → `config:read` 往返 → 形合契约 ⇒ 词表置位（`initDict`）
 * + 状态树随动（`store.set`）+ 会话控制条 / 中区外壳首绘 + `dataset.boot = "ok"`，否则 `"error"`（窄桥缺位 / 形不符 / 拒绝皆判
 * error —— **不静默回退**，冒烟即红）；路径族详规 = 批档 §2.2 / §2.12 / §2.13，本档只落接线。
 * 会话族（出档 `renderer/mount-sessions.mjs` —— 会话模型轮 R13：VSC 形会话控制面（下拉开合 ∕ 条目构树 ∕ 三出口）
 * 与接线同档）：三路开会话**同一路**（`session:switch` / `session:create` / `session:resume`）—— 本档五 handlers
 * 转接（切会话 / 新建 / 改名确认 / 删除确认 / 开项目）；面内开合 ∕ 换形态住面内记账（原 store 两切片随裁撤退场）。
 * 本档只留接线串与目录出口链。
 * 帧出口（唯一）= 帧合并件（核 `createFrameMerge` —— 触发源 = store 变更 ⇒ `mark`；单飞 rAF + `FRAME_MIN_MS`(50) · `flush` = 同步尾帧）
 * ⇒ 五面分派（`renderer/frame-dispatch.mjs`）；对话流面 `paintChat`：**两径** —— 构造径（首帧 ∥ 作业含整置 ∥ 词面变 ⇒
 * `mountChat` + 同帧态刷）∥ 结算径（`settleFrame` 六步：账 + 作业单整数结算）；窗限 `chatLimit` **只增**（`nextWindow` 收束沿 + 本页**实并入块数**）。
 * 出档面：池面一族 = `renderer/mount-pool.mjs` · 会话族 = `renderer/mount-sessions.mjs` · 输入区 = `renderer/mount-composer.mjs`
 * （面板主体 = 核件工厂 —— 输入面板上提批；发送面三件随 `renderer/composer-send.mjs` 退役入核件 ∕ 本档 deps 边）
 * · 状态行 = `renderer/mount-status.mjs`（D17 / D22 承载 18 段单点重建 + 面内差分门 + 切片键面 `STATUS_KEYS`）
 * · 卡族两族 = `renderer/mount-cards.mjs`（提问 / 计划 —— 挂载 + 作答 / 取消出口）
 * · 事件归约 + 页应用 = `renderer/events.mjs` · 订阅接线 = `renderer/events-subscribe.mjs`；本档接线两处 = `attachScroll`
 * （回填 / 跟滚 / 停跟三出口 + 只读口 `guards()`；药丸回底 / 工具卡 toggle 两出口）· `attachEvents({ on })`
 * （多通道订阅 —— 回合尾窄口存续（标题刷新面）；输入区 flush 携行随「回合中插入」批退场）；退订句柄本档无消费点 —— 页面生命周期 = 进程生命周期。
 * 读面失败一律 `console.error` + 零切片写（不静默）；零直连 IPC（只经窄桥 `window.thincoder.invoke`）；
 * 核件取词注册 = 本档模块级一次 `setStringsSink(setStrings)`（注册单点；合并式仍居 `renderer/i18n.mjs` `initDict`）——注册面后到 ⇒ `boot` 内 `initDict` 之后补一次 `composer.refresh()`（词面重派生）。
 * **D36（菜单体系批）接线**：`ev:menu` 窄口 ⇒ `renderer/menu-actions.mjs` 六动作分派（本档注入六出口 —— #817 增 `openSettings` 双口转接）；`theme:state` 勾选态回读 = 装配初值报告（写作点二 = 设置面出口）。
 * 静态闭包零 `node:` / 零裸包（守卫 = `test/guard-closure.test.mjs`）。
 * **「对齐第三批」三接线（本档）**：错误横幅重试（项 9 —— `onRetry` ⇒ 输入区直发径单副本）· 文件链接 `file:open` 委托注册（相抵②）· 1s 拍单点（P7 + `unload` 清点——停滞轻显形批 2s ⇒ 1s）。
 */
import { setBoot } from "./dom.mjs"
import { attachEvents } from "./events-subscribe.mjs"
import { dispatchFrame } from "./frame-dispatch.mjs"
import { createHeartbeat, refreshLiveBlocks } from "./heartbeat.mjs"
import { initDict, setStringsSink, t } from "./i18n.mjs"
import { showToast } from "/rc/toast.mjs" // 会话导出 toast（fork 2026-10-07 —— session-wire 同源）
import { createFrameMerge } from "/rc/flow/frame.mjs"
import { setStrings } from "/rc/i18n.mjs"
import { attachCards } from "./mount-cards.mjs"
import { attachComposer } from "./mount-composer.mjs"
import { POOL_SLOT, attachPool } from "./mount-pool.mjs"
import { attachStatus } from "./mount-status.mjs"
import {
  SESSION_SLOT, activateSession, archiveSession, confirmRename, createSession, deleteSession, mountSessionBar, openInWindow, openSessionLocal,
  refreshArchived, refreshRail, resumeOpened, unarchiveSession,
} from "./mount-sessions.mjs"
import { attachSettings } from "./mount-settings.mjs"
import { attachSettingsSearch } from "./settings-search.mjs" // 设置搜索（导航卡搜索框：行过滤 ∕ 命中高亮 ∕ 导航命中数 —— fork 2026-12-20）
import { createMenuActions } from "./menu-actions.mjs" // 菜单动作分派（D36 · #811 —— `ev:menu` 窄口消费；零第二实现）
import { createPanelReadout } from "./panel-readout.mjs" // 实况回读上报（子代理面板批 —— `panel:state` 渲染→主单向；帧出口挂点见 `applyFrame`）
import { initPoolWidth, refreshResizerLabel, initPoolCollapse, refreshPoolCollapseLabel } from "./pool-width.mjs" // 右栏宽度拖动 ∕ 整列折叠（D30 · #742 —— chrome 级直写面）
import { attachSearch } from "./search.mjs"
import { attachChromeWords } from "./chrome-words.mjs"
import { attachMinimap } from "./minimap.mjs"
import { attachReasoningTimes } from "./reasoning-times.mjs"
import { attachChatImages } from "./chat-images.mjs"
import { wireImagePreview } from "./image-preview.mjs"
import { wireMsgActions } from "./msg-actions.mjs"
import { attachChatWork } from "./chat-work.mjs"
import { attachDensity } from "./chat-density.mjs" // 对话流稠密态标记（content-visibility 仅大窗启用 —— fork 2026-12-20）
import { attachContextRing } from "./context-ring.mjs" // 上下文用量圆环（输入区控件行右端 —— fork 2026-12-20 第二档项 5）
import { initSidebarWidth, refreshSidebarResizerLabel } from "./sidebar-width.mjs" // 侧栏拖宽（fork 2026-12-20 第二档项 7）
import { initUiFont } from "./ui-font.mjs" // 界面字号（chrome 级 `--fs` 直写 + 切片播种 —— fork 2026-12-20 第二档项 6）
import { attachScrollIntent, createScrollIntent } from "./chat-follow.mjs" // 跟随意图登记（停跟只认真实滚动输入 —— fork 2026-12-20）
import { runPinBatch } from "./chat-pin.mjs" // 推理钉底批（fork 2026-12-20 —— 帧内入队、帧出口一次冲刷）
import { attachUserCollapse } from "./user-collapse.mjs" // 用户长文折叠（ZCode ConversationUserInputBody 移植）
import { attachSidebar, unhideProject } from "./mount-sidebar.mjs" // unhideProject：重开目录解隐（移除=隐藏 · fork 2026-10-06）
import { reasoningBulkExpanded, setReasoningBulkExpanded } from "./reasoning-pref.mjs"
import { attachSecretPrompt } from "./secret-prompt.mjs" // 凭据弹窗族（SSH 会话批 —— `ev:secret` 待答项 ⇒ 弹窗；值只在返回路）
import { configuredFlag, patchSettings, returnToBottom, setFollowing, store } from "./store.mjs"
import { attachHeader } from "./mount-header.mjs" // 统一 Header（fork 2026-10-06——全局菜单五钮 ∕ 词面随动）
import { initTitleTips } from "./title-tips.mjs" // title 浮窗接管（fork 2026-10-05——原生 tooltip 旧样式 → 美化面卡）
import { initAccent, initTheme } from "./theme.mjs" // 主题三态 + 主题色（D33 · #743 · fork 主题色批 —— chrome 级状态直写面；装配期一次 + 切片播种）
import { MAX_RENDER_BLOCKS, SMOOTH_MS, attachScroll, compensateTop, nextWindow } from "./views/chat-scroll.mjs" // #910：compensateTop = 回填全重建视口补偿
import { chatModel, retrySourceOf } from "./views/chat-model.mjs"
import { mountChat, settleFrame } from "./views/chat.mjs"
import { focusAutofocus, syncChrome } from "./views/chat-chrome.mjs"
import { bindFileLinks, toggleExpanded } from "./views/chat-tool.mjs"

// 核件取词注册（「对齐第二批」修复轮 · 注册单点）：模块求值先于 `DOMContentLoaded` ⇒ 先注册、后 `initDict`
// （合并式）经此端出；核件供体 `/rc/i18n.mjs` 居本浏览器专属档（平 node 装载面 = `renderer/i18n.mjs`）。
setStringsSink(setStrings)

const host = globalThis.thincoder // 窄桥（装配面 = `src/preload/preload.cjs`）
const FLOW_SLOT = '[data-slot="flow"]' // 对话流容器锚（= 滚动容器自身 —— 挂载根不清宿主）
/** 实况回读上报器（子代理面板批 · 2026-10-04 —— 签名去重上报；推动点 = 帧出口尾，见 `applyFrame`）。 */
const panelReadout = createPanelReadout({ invoke: (channel, payload) => host?.invoke(channel, payload) })
// 重挂触发切片（`SESSION_KEYS` / `CHAT_KEYS` …… 各面自持处为单源）随分派体出档 `renderer/frame-dispatch.mjs`（更新纪律收核批 —— 键面 = 分派语义；装配面只留帧接线与面回调表）。
const { paintPool, handlers: poolHandlers } = attachPool(host) // 池面一族（右栏重挂 + 两出口 —— 出档 `renderer/mount-pool.mjs`）
const { paintCards } = attachCards(host) // 卡面一族（提问 / 计划 —— 挂载 + 作答 / 取消出口；出档 `renderer/mount-cards.mjs`）
// 凭据弹窗一族（SSH 会话批 —— 自持订阅：活动会话有待答凭据项 ⇒ 开 ∥ 无 ⇒ 退场；出档 `renderer/secret-prompt.mjs`；
// 值只在返回路 —— 不入 store ∥ 不入日志）。装配一次；退订句柄本档无消费点（页面生命周期 = 进程生命周期）。
attachSecretPrompt(host)
// 设置面 / 向导一族（自持订阅 —— 出档 `renderer/mount-settings.mjs`；目录出口复用项目面链）；
// `onProvidersChanged`（全渠扇出批 · #3）= 设置面 provider 写成功 ⇒ 输入区候选面强制刷新（迟绑定：`composer` 于下行装配）；
// 返回面 `team.refresh`（登录面补全批）= 团队面启动读口（于下行触发）。
const settingsFace = attachSettings(host, { onProjectOpened: openDir, onProvidersChanged: () => composer.refreshCandidates() })
attachSettingsSearch({ store }) // 设置搜索（fork 2026-12-20 —— 出档 `renderer/settings-search.mjs`；设置槽观察，树重建后回填）
// **fork 差异（2026-10-13 上游合并批）**：上游团队面启动读（`settingsFace.team?.refresh()`）退场——
// 团队面（设置段 ∥ 状态栏段）本 fork 隐藏，不再触发 `team:status` ∕ `team:verify` 读（零无谓 IPC）。
// 输入区一族（挂载 + deps 构造 → 核件工厂；出档 `renderer/mount-composer.mjs`）：`openSettings(group?)` = 控件行第 7 钮 ∥
// footer 三出口（KD-77 ③：双口提升 —— 缺组 ⇒ 既有页 ∥ 携组名 ⇒ 组弹窗，同 `menuActions` 形）；`submit` = 直发径单副本（错误横幅重试消费）。
const composer = attachComposer(host, { openSettings: (group) => (typeof group === "string" && group !== "" ? settingsFace.openSettingsModal(group) : settingsFace.openSettings()) })
const { paintStatus } = attachStatus() // 状态行一族（D17 / D22 承载 18 段单点重建 —— 出档 `renderer/mount-status.mjs`）
// 左侧工作区边栏（美化形大改批 · 2026-10-04 —— 出档 `renderer/mount-sidebar.mjs`；自持订阅 ∕ 折叠态内聚；
// 出口复用既有单一实现：切会话 ∕ 新建 ∕ 开项目〔openDir = 函数声明提升，迟绑定安全〕∕ 设置面开口）。
attachSidebar({
  onSwitch: activateSession,
  onNew: createSession,
  onOpenProject: (path) => openDir(path),
  onOpenSettings: () => settingsFace.openSettings(),
  onRename: (key, text, cwd) => confirmRename(key, text, cwd), // 会话管理（右键菜单 · 2026-10-05）—— session-wire 单一实现转口；跨项目携行 cwd
  onDelete: deleteSession,
  // 会话归档（fork · 2026-10-06）：⋯ 菜单「归档」+ 归档视图（入口钮 ∕ 恢复 ∕ 删除 ∕ 开归档会话）。
  onArchive: (key, cwd) => archiveSession(key, cwd), // 右键全项目化（2026-10-13）：携行 cwd
  onOpenWindow: (key, title, cwd) => void openInWindow(key, title, cwd), // 在独立窗口打开（当前项目行 · 2026-10-13）；cwd 携行钉主侧窗上
  onUnarchive: unarchiveSession,
  // 归档会话点击 = 当前项目直接切会话；非当前项目先切项目上下文（openDir 接续该项目活跃会话）。
  onOpenArchived: (key, cwd) => {
    const current = store.get().project?.cwd
    if (typeof cwd === "string" && cwd !== "" && cwd !== current) void openDir(cwd)
    else void activateSession(key)
  },
  // 归档视图开关：置 showArchived 切片 ⇒ 侧栏滚动区切归档树；开时拉归档列（懒）。
  onToggleArchived: () => {
    const next = store.get().showArchived !== true
    store.set({ showArchived: next })
    if (next) void refreshArchived()
  },
})
attachHeader() // 统一 Header（菜单钮 ∕ 词面；toggle 接线在 mount-sidebar——折叠逻辑单源）
attachChromeWords() // 核件控件行静态字面语言补丁（中文模式收正批 —— 出档 `renderer/chrome-words.mjs`；序须在 `attachComposer` 后）
attachMinimap({ store, onJump: revealBlock }) // 对话轮导航（美化形大改批 —— 出档 `renderer/minimap.mjs`；自持观察，零帧路径涉入；fork 2026-12-20 改数据驱动——条目取完整历史、点击经 `revealBlock`）
attachReasoningTimes() // 思考耗时摘要增量回写（同批 —— 出档 `renderer/reasoning-times.mjs`；补增量挂载径的摘要缝）
attachChatImages() // 用户消息图文缩略图回填（模型参数批 · 2026-10-10 —— 出档 `renderer/chat-images.mjs`）
wireImagePreview() // 缩略图点击预览 lightbox（ZCode ImagePreviewDialog 对位 · 2026-10-12 —— 出档 `renderer/image-preview.mjs`）
wireMsgActions() // 消息操作行复制委托（ZCode MessageActions 对位 · 2026-10-12 —— 出档 `renderer/msg-actions.mjs`）
attachChatWork() // 工作过程折叠（ZCode ConversationTurnGroup 语义移植 —— 出档 `renderer/chat-work.mjs`；DOM 后处理，块机制零涉）
attachUserCollapse() // 用户长文折叠（气泡 >120px 折叠 ∕ 渐隐 ∕ 居中箭头钮——ZCode 同值）
attachDensity() // 对话流稠密态标记（fork 2026-12-20 —— 出档 `renderer/chat-density.mjs`；构造刻钩子，先于首次布局）
attachContextRing({ store }) // 上下文用量圆环（fork 2026-12-20 —— 出档 `renderer/context-ring.mjs`；挂在输入区之后，自持订阅）
/** 菜单动作分派（D36 · #811 ∥ 设置菜单升级批 · #817 —— `ev:menu` 窄口消费）：六动作 ⇒ 既有单一实现（零第二份）；`searchFace` 迟绑定（装配序在下行）。 */
const menuActions = createMenuActions({
  createSession, openDir, openSearch: () => searchFace?.openSearch(),
  setTheme: settingsFace.setTheme, printHelp: composer.printHelp,
  // 设置面临时双口（D38 ∥ D39 · #817 转接）：缺组 ⇒ 现有设置页（零动）；携组名 ⇒ 组弹窗（KD-68）。
  openSettings: (group) => (typeof group === "string" && group !== "" ? settingsFace.openSettingsModal(group) : settingsFace.openSettings()),
})

/** 载荷形判据（`config:read` 往返：`{ config, locale, dict }`——三字段齐备才算往返成立）。 */
function isValidPayload(payload) {
  return (
    typeof payload?.config === "object" && payload.config !== null &&
    typeof payload.locale === "string" &&
    typeof payload.dict === "object" && payload.dict !== null
  )
}

/** 会话控制条重挂（挂载面**纯读**现态 —— 不改切片；容器缺位 ⇒ `mountSessionBar` 空转）。接线 = **五 handlers**
 *  （切会话 / 新建 / 改名确认 / 删除确认 / 开项目 —— 面内开合 ∕ 换形两态住面内记账，不经本档；接线形通则 `docs/desktop/design/RENDERER.md` §1.1）。 */
function paintSessionBar(state = store.get()) {
  mountSessionBar(document.querySelector(SESSION_SLOT), state, {
    onSwitch: activateSession, // 点条目 ⇒ 切换会话（三路开会话同一路）
    onNew: createSession, // 新建钮出口
    onRename: confirmRename, // 改名确认（词面读数 = 挂载面 —— `onRename(key, text)` 回转）
    onDelete: deleteSession, // 确认 popover「删除」键出口
    onOpenProject: () => openDir(), // 项目钮 = 引导面同出口（`project:open` 单一实现）
    onExportSession: () => { // 会话导出（fork 2026-10-07 —— session:export；无活动会话 ⇒ 零动作）
      const key = store.get().activeSession
      if (typeof key !== "string" || key === "") return
      void Promise.resolve(host?.invoke("session:export", { key })).then((receipt) => {
        if (receipt?.ok === true) {
          const name = String(receipt.path ?? "").split(/[\/]/).pop() ?? ""
          showToast(t("session.exportDone", { name }))
        } else if (receipt?.reason !== "canceled") {
          showToast(t("session.exportFailed", { reason: String(receipt?.reason ?? "unknown") }))
        }
      })
    },
    onOpenProjectFolder: () => { // 打开项目文件夹（fork 2026-10-05——shell:openPath；无项目 ⇒ 零动作）
      const cwd = store.get().project?.cwd
      if (typeof cwd !== "string" || cwd === "") return
      void Promise.resolve(host?.invoke("shell:openPath", { path: cwd })).then((receipt) => {
        if (receipt?.ok !== true) console.error(`[shell] openPath failed: ${receipt?.reason ?? "unknown"}`)
      })
    },
    onToggleReasoning: () => { // 思考链总折叠（批量动作 · ZCode 语义对齐：新块恒收起，本钮只翻当前树）
      const expanded = setReasoningBulkExpanded(!reasoningBulkExpanded())
      document.querySelectorAll(".reasoning-block").forEach((details) => {
        if (details.open !== expanded) {
          details.dataset.autoT = "1" // 程序态翻转标记 —— `reasoning-times.mjs` toggle 判据豁免 userOpen
          details.open = expanded
        }
      })
      paintSessionBar() // 钮态随批量态（syncBar 不刷本钮 —— 全量重挂最简）
    },
  })
}

/** `project:open`（打开目录 / 点最近项）：`path` 给定时直用、缺省走主进程原生目录选择；成功后同链刷新 +
 *  「成功」判据命中 ⇒ **自动一次** `session:resume`（点开即续）。 */
async function openDir(path) {
  try {
    const before = store.get().project?.cwd ?? null
    const receipt = await host.invoke("project:open", path ? { fsPath: path } : undefined)
    await refreshRail()
    if (opened(receipt, before, path)) {
      unhideProject(store.get().project?.cwd) // 打开 = 出席 ⇒ 解隐（ZCode 移除=隐藏 · fork 2026-10-06）
      await resumeOpened()
    }
  } catch (error) {
    console.error("[renderer] project:open failed:", error)
  }
}

/** 「成功」判据（该通道 fail-soft、**无成功旗标** —— `docs/desktop/design/IPC.md` §2 项目面注项 3）：回执 `cwd`
 *  变更 ∨ `cwd` = 请求 `path`；取消 / 无效路径（`cwd` 仍 `null` 或未变）⇒ 假；同目录经选择框重选（无 `path`、
 *  `cwd` 未变）⇒ 假 ⇒ **不重复接续**。 */
function opened(receipt, before, path) {
  const cwd = receipt?.cwd ?? null
  if (cwd === null) return false
  return cwd !== before || (typeof path === "string" && cwd === path)
}

// ─── 对话流接线（批 6 · 批档 §2.12 / §2.13）────────────────────────────────────

/** 帧窗限（模块级累计 —— **禁由 `blocks.length` 派生**：`none` / 短会话会把限归零 ⇒ 下一帧窗塌到 1）；
 *  收束沿只增（`nextWindow` —— 增量 = 本帧**实并入块数**）⇒ 块数有界（头部超出即由结算步按数摘除）。 */
let chatLimit = MAX_RENDER_BLOCKS
let chatScroll = null // `attachScroll` handle（装配一次；容器缺位 ⇒ `null` ⇒ 帧尾零写）
let chatFrame = null // 上一帧账 `{ state, mounted, hidden }`：`state` = 上帧态（两径判据的 `prev`）· `mounted` ∕ `hidden` = 结算账（DOM 块节点序 + 隐藏数）
/** 卡面帧门（M12 · KD-48②「每面每帧至多一次」）：帧作用域单值 —— `applyFrame` 起帧复位；帧外直呼径（`onCardRefresh`）调用前显式复位。 */
let cardsDrawn = false
/** 卡面帧径（一次性门包装）：真 ⇒ 早退（本帧已绘）；假 ⇒ 置真 + `paintCards(state)`（两内联点 ∕ `faces.cards` 同引）。 */
function paintCardsOnce(state) {
  if (cardsDrawn) return
  cardsDrawn = true
  paintCards(state)
}

/** 工具卡折叠（接线第 2 处）：键域 = `data-block-id` 同域；未命中 / 无变化 ⇒ `toggleExpanded` 原引用 ⇒ 零通知。 */
function toggleTool(id) {
  store.set({ blocks: toggleExpanded(store.get().blocks, id) })
}

/** 错误横幅重试出口（「对齐第三批」项 9 · KD-37）：重发可重发源文本 —— 经输入区直发径单副本（`composer.submit`；源判据与钮在场判据同谓词 `views/chat.mjs` `retrySourceOf`，无源 / 出口缺 ⇒ 零动作 + 记错）。 */
function retryLastUser() {
  const text = retrySourceOf(store.get().blocks)
  if (text === null) return
  if (composer.submit(text) !== true) console.error("[renderer] retry skipped: composer send face unavailable")
}

/** 错误横幅换模型出口（2026-11-30 用户要求）：开 `/model` 同一菜单（锚 = 本钮 —— 缺 ⇒ 回退模型钮），
 *  选定后重发末 `user` 块（错误恢复的目的就是把这一回合跑完）。换模型只写会话槽，**不写回默认模型**。 */
function switchModel(anchorEl) {
  // 等槽写回执再重发（2026-11-30）：`session:prefs` 是 IPC 往返，不等它落定就重发会用旧模型。
  // 写失败也照重发（回滚只改钮面）——失败本身已由提示带明示。
  const retryAfter = (pending) => { Promise.resolve(pending).then(retryLastUser, retryLastUser) }
  if (composer.openModelMenu(anchorEl, (_m, pending) => retryAfter(pending)) !== true) {
    console.error("[renderer] switch model skipped: composer model menu unavailable")
  }
}

/** 文件链接出口（相抵② —— 委托单点 = 本档；通道 `file:open` `{ path, line? }`）：`ok` 假 ∥ 抛 ⇒ `console.error`（渲染面零静默）；行定位不在本批（`line` 携行备用 —— 端差登记）。 */
function openFile(path, line) {
  const payload = line === undefined ? { path } : { path, line }
  void Promise.resolve(host?.invoke("file:open", payload))
    .then((receipt) => {
      if (receipt?.ok !== true) console.error(`[renderer] file:open failed: ${receipt?.reason ?? "unknown"}`)
    })
    .catch((error) => console.error("[renderer] file:open rejected:", error))
}

/** 回底复跟（接线第 1 处 · 药丸点击）：状态树复跟 + 清未读 ⇒ **帧同步尾帧**（`flush` —— 顺序保真）⇒ handle 平滑回底（程序化滚动记窗 ⇒ 不派发回波）。 */
function returnToLatest() {
  store.set(returnToBottom(store.get()))
  frame.flush()
  chatScroll?.returnToBottom()
  // 回底收窗补帧（fork 2026-12-20）：收窗落在「复跟后的下一帧」，而平滑回底的 `SMOOTH_MS` 窗内滚动监听被屏蔽 ⇒ 不再有帧
  // （空闲会话窗一直不收）⇒ 动画窗过后主动补一帧。
  setTimeout(() => frame.mark(["following"]), SMOOTH_MS + 80)
}

/** 对话流帧入口（fork 2026-12-20）：帧体外包钉底批 `runPinBatch`（`renderer/chat-pin.mjs`）——帧内新建推理块的钉底读数
 *  入队、出口一次冲刷（原逐块读 = 每个新建推理块一次强制布局：长会话跳转实测 229 次 ∕ 6.6 秒）。 */
function paintChat(state = store.get()) { return runPinBatch(() => paintChatFrame(state)) }

/** 对话流帧出口（**唯一帧面**，订阅分流调用）：窗限 ⇒ 模型 ⇒ **两径** ——
 *  构造径（无账 ∥ 作业含 `build` ∥ 词面变）⇒ `mountChat`（整树构造）+ 同帧态刷；结算径 ⇒ 卡族先补挂（卡高不入
 *  头侧增量），账 + 作业单交 `settleFrame` 整数结算（单源 = `docs/desktop/design/RENDERER.md` §1.1「流面结算步」条）。
 *  **清账 = 两径同清**（root 缺位不清 —— 未消费不退账）。记账末行 = 本帧 `{ state, mounted, hidden }`（下帧账）。 */
function paintChatFrame(state = store.get()) {
  const root = document.querySelector(FLOW_SLOT)
  const inFlight = state.history?.inFlight === true
  const prev = chatFrame?.state ?? null
  const added = (state.blocks?.length ?? 0) - (prev?.blocks?.length ?? 0) // 并入量 = 本帧净增块数（整置 ⇒ 非正 ⇒ 零增）
  // 会话切换复位窗（2026-10-24 · 卡顿批）：切回快照 ∕ 页读都从初始窗挂（原 chatLimit 跨会话残留 =
  // 大会话切回即全量挂 4700+ 块——快照径也被拖慢）。
  if (prev !== null && state.activeSession !== prev.activeSession) chatLimit = MAX_RENDER_BLOCKS
  const following = state.following === true
  // 回底收窗（fork 2026-12-20 · ZCode 时间线「屏外行卸载」的有界版）：跟滚态的后续帧把窗收回初始窗——上滚翻旧历史增长的窗
  // （近顶 +300 ∕ 非跟滚逐页）在用户回到最新后不再滞留（真机：3150 块 ∕ 11.4 万节点常驻 ⇒ 每帧对账 ∕ 折叠扫描 O(窗)）。
  // 不在翻回跟滚的那一帧收（药丸平滑回底 420ms 窗内不拆视口上方内容）；收回走上游帧计划的「头段越位摘」既有径（零重挂）。
  if (following && prev?.following === true && chatLimit > MAX_RENDER_BLOCKS) chatLimit = MAX_RENDER_BLOCKS
  // 增长门（卡顿批）：跟滚（贴底）时预载链并入的头侧块**不进渲染窗**（DOM 恒 ≤ 窗限）——
  // 非跟滚（用户上滚读旧）才随并入增。流式尾追加不经此门（inFlight 不翻 → 原样零增，尾侧天然在窗内）。
  chatLimit = nextWindow({ limit: chatLimit, inFlight: prev?.history?.inFlight === true }, inFlight, following ? 0 : added)
  const model = chatModel(state, chatLimit)
  const ops = Array.isArray(state.flowOps) ? state.flowOps : []
  // 同尾跳过（卡顿批 · ZCode「suppress adjustment during restore」同义）：跟滚 ∧ 预载 ∕ 回填整置 ∧
  // 尾指纹不变 ⇒ 窗内容逐字相同 ⇒ 零 DOM 作业整帧退（原 = 每页一次 O(窗) 的整帧重绘——O(n²) 卡顿源）。
  const tailFp = (b) => (Array.isArray(b) && b.length > 0 ? `${b.at(-1)?.kind ?? ""}:${String(b.at(-1)?.text ?? "").length}:${String(b.at(-1)?.text ?? "").slice(-24)}` : "")
  const backfillBuild = ops.some((op) => op?.kind === "build" && op.source === "backfill")
  // 账面一致门（fork 2026-12-20 修复）：① 窗内块数 = 已挂块数——否则新页的块落进窗内（首帧 100 块 < 窗限 150），窗内容已变，
  // 跳过 = 窗头缺块；② 跳过时账面窗起点随前插同步到当前值——原留旧值 ⇒ 预载几十页后账面与真实起点差几十块，下一个实帧
  // （停跟 ∕ 流式）按错位的账对出「尾段整重挂 + 头段整摘」，中间态高度让补偿算式算出负滚动位（真机：上滚 300px 视口飞走 2400px
  // 并误触近顶增窗）。
  if (following && backfillBuild && !ops.some((op) => op?.kind === "build" && op.source !== "backfill") && chatFrame !== null && tailFp(prev?.blocks) === tailFp(state.blocks) && state.blocks.length >= (prev?.blocks?.length ?? 0) && chatFrame.mounted.length === model.blocks.length) {
    chatFrame = { state, mounted: chatFrame.mounted, hidden: model.hidden, tailKey: tailFp(state.blocks) }
    if (root !== null) store.set({ flowOps: [] }) // 清账（跳过径同清——stale build 不滞留）
    return
  }
  const handlers = {
    onReturn: returnToLatest, onToggleTool: toggleTool, onApprove: poolHandlers.onApprove,
    onOpenDir: () => openDir(), // 引导面（批 B 追加轮）：与会话控制条项目钮同出口（`project:open` 单一实现）
    onNewSession: createSession, // 引导面：与会话控制条新建钮同出口（`session:create` 单一实现 —— 零第二路）
    onRetry: retryLastUser, // 错误横幅重试（「对齐第三批」项 9：重发末 `user` 块 —— 经输入区既有直发径）
    onSwitchModel: (event) => switchModel(event?.currentTarget ?? null), // 错误横幅换模型（2026-11-30：开 `/model` 同菜单，选定后重试）
    onOpenFile: openFile, // R1：核卡「大 diff」钮单径在场径（端壳适配 f —— 与文件链接委托同出口 `file:open`）
    onCardRefresh: () => { cardsDrawn = false; paintChat() }, // R1：审批卡回执失败径的**一次卡面重挂**（端壳适配 d —— 卡复现在场可重试；帧外直呼 ⇒ 门前置复位）
  }
  const construct = chatFrame === null || ops.some((op) => op?.kind === "build") || (prev !== null && state.locale !== prev.locale)
  let mounted
  if (construct) {
    // 构造帧出口补偿（回填收束帧 —— 回填落位批 · 2026-10-04）：读门 = 上帧在飞 ∧ 本帧坍落 ∧ 非跟滚（收束沿先例 = `nextWindow`）；写门 = 高度净增 ΔH ≠ 0；根 ∥ handle 缺位 ⇒ 零读零写；算式单源 = `views/chat-scroll.mjs` `compensateTop`。
    const limitGrew = chatLimit > (chatFrame?.limit ?? chatLimit)
    const sealFrame = root !== null && chatScroll !== null && prev !== null && state.following !== true && ((prev?.history?.inFlight === true && state.history?.inFlight !== true) || limitGrew)
    const t0 = sealFrame ? chatScroll.readMetrics() : null
    mounted = mountChat(root, state, handlers, chatLimit).mounted
    syncChrome(root, model, handlers)
    paintCardsOnce(state)
    if (t0 !== null) {
      const t1 = chatScroll.readMetrics()
      if (t1.scrollHeight !== t0.scrollHeight) root.scrollTop = compensateTop({ prevTop: t0.scrollTop, prevHeight: t0.scrollHeight, nextHeight: t1.scrollHeight })
    }
  } else {
    paintCardsOnce(state) // 先于结算：卡高不入头侧增量
    mounted = settleFrame(root, model, chatScroll, handlers, { mounted: chatFrame.mounted, hidden: chatFrame.hidden, ops })
  }
  // 帧尾真置焦（F-置焦 —— 两径同点，卡族由 `paintCards` 后到 ⇒ 补一拍；幂等记账不夺已移焦）
  focusAutofocus(root)
  if (root !== null && ops.length > 0) store.set({ flowOps: [] }) // 清账（两径同清；root 缺位不清）
  chatFrame = { state, mounted, hidden: model.hidden, limit: chatLimit }
}

/** 轮导航跳转出口（fork 2026-12-20 · `renderer/minimap.mjs` `onJump`）：先停跟（点击落在流外，没有滚动意图可判——
 *  不停跟则下一帧贴底把视口拉回）；目标块在渲染窗外（头侧未挂）⇒ 渲染窗按需增长到含该块（窗恒尾锚 ⇒ 窗限 = 总块数 −
 *  目标下标；走结算径「头段前插」既有径）。同步重画后返回目标节点（调用方 instant 滚到位）；下标表外 ⇒ `null`。 */
function revealBlock(index) {
  const state = store.get()
  const blocks = Array.isArray(state.blocks) ? state.blocks : []
  if (!Number.isInteger(index) || index < 0 || index >= blocks.length) return null
  if (state.following === true) store.set(setFollowing(state, false))
  if (chatLimit < blocks.length - index) chatLimit = blocks.length - index
  paintChat(store.get())
  const mounted = document.querySelector(FLOW_SLOT)?.querySelectorAll("[data-block-id]")
  const head = blocks.length - (mounted?.length ?? 0)
  return mounted !== undefined && index >= head ? (mounted[index - head] ?? null) : null
}

/** 首屏引导层随动（R1 —— 静态件住 `renderer/index.html`）：`ok` ⇒ 撤层（零残留）；`error` ⇒ 错误面
 *  （`.boot-reason` 显原因——引导面拿不到词表 ⇒ 文案 = 诊断串）；其余（`none` 骨架态）⇒ 层在场（静态默认可见）。
 *  引导位（`dataset.boot`）经 `setBoot` 恒置——主进程冒烟读面零改。 */
function settleBoot(value, reason) {
  const layer = document.getElementById("boot-gate")
  if (layer) {
    if (value === "ok") layer.remove()
    else if (value === "error") {
      layer.dataset.state = "error"
      const body = document.getElementById("boot-reason")
      if (body) {
        body.textContent = String(reason ?? "")
        body.hidden = false
      }
    }
  }
  return setBoot(value)
}

/** 引导：窄桥 ⇒ `config:read` 往返 ⇒ 词表置位 + 数据面刷新 ⇒ **重载补启**（D9 —— 项目在场 ⇒ 恰一次
 *  `session:resume`）⇒ `boot = "ok"`（任一不合 ⇒ `"error"`）+ 首屏引导层随动（R1 —— 见 `settleBoot`）。 */
async function boot() {
  // 会话窗模式（在独立窗口打开 · 2026-10-13）：`?swin=<slot>` ⇒ body 类早落（CSS 隐藏侧栏 ∕ 会话选择 ∕
  // 新建 ∕ Header 菜单钮——零闪）；boot 尾本地激活目标会话（openSessionLocal——**不走 switch ∕ resume**，
  // 不动持久指针 ⇒ 主窗会话零扰；v1 限当前项目 ⇒ `history:page` cwd 同源）。
  const swinSlot = new URLSearchParams(globalThis.location?.search ?? "").get("swin")
  if (swinSlot !== null && swinSlot !== "") document.body.classList.add("session-window")
  if (!host || typeof host.invoke !== "function") {
    const reason = "preload bridge missing: window.thincoder.invoke unavailable"
    console.error(`[renderer] ${reason}`)
    return settleBoot("error", reason)
  }
  try {
    const payload = await host.invoke("config:read")
    if (!isValidPayload(payload)) {
      const reason = "config:read payload shape unexpected"
      console.error(`[renderer] ${reason}:`, payload)
      return settleBoot("error", reason)
    }
    // 词表置位（返回归一后的语言 ⇒ `locale` 切片同源）+ 首启闸随新档态（`configuredFlag` 三态归一：档缺 ⇒ false；畸形 / 缺 ⇒ null ⇒ 向导不进）+ 订阅面随即首绘会话控制条。
    store.set({ ...patchSettings(store.get(), { configured: configuredFlag(payload.configured) }), locale: initDict(payload) })
    composer.refresh() // 词面到位 ⇒ 输入面板重派生（面板挂载先于词表下发 —— 注册面后到，缺 ⇒ 占位符停留为键名）
    refreshResizerLabel() // 同因（词面到位 ⇒ 拖柄可及名注入 —— en 首启等值零通知窗不达 locale 支，父侧 2026-09-30 裁决 B）
    refreshSidebarResizerLabel() // 同因（侧栏拖柄 —— fork 2026-12-20）
    refreshPoolCollapseLabel()
    await refreshRail()
    // 重载补启（D9 · 批档 §2.14a）：主进程仍持项目（`cwd` 非空串）⇒ 活跃会话自动接续 —— 复用「点开即续」同路
    // （`session:resume` ⇒ 端记录判据 ⇒ `openPage` + `refreshRail`）；冷启（`cwd` 空 ∥ 读面失败）零触发；失败沿既有
    // R9 toast 面 —— `resumeOpened` 自持 catch（不抛 ∥ 不抬高 boot 判据）。
    if (swinSlot !== null && swinSlot !== "") {
      // 会话窗：本地激活目标会话（不 resume ∕ 不切持久指针）。
      openSessionLocal(String(swinSlot))
      return settleBoot("ok")
    }
    if (typeof store.get().project?.cwd === "string" && store.get().project.cwd !== "") await resumeOpened()
    return settleBoot("ok")
  } catch (error) {
    console.error("[renderer] config:read failed:", error)
    return settleBoot("error", error?.message ?? String(error))
  }
}

document.addEventListener("DOMContentLoaded", boot)

/** 滚动接线（装配一次 · 批 6 + 批 8 回填档）：容器 = 对话流宿主自身（骨架 `data-slot="flow"`）；三出口 + 只读口
 *  只经 store 纯动作读写切片（`onBackfill` 判据单源 = `beginBackfill`）；容器缺位 ⇒ `null`（帧尾零写）。
 *  **回填收束帧（#914）**：`onBackfill` 包装 = 受理动作 + 显式 `frame.flush()` —— 取页受理帧（`inFlight: true`）先落 ⇒
 *  回执帧成**收束帧**（上帧在飞 ∧ 本帧坍落 ∧ 非跟滚 ⇒ 视口补偿门可达）；不 flush ⇒ 两态并入同帧 ⇒ 门不可判（漏补偿）。
 *  **`onScrollTick`**（E4-JS 支）：平滑窗门后每 scroll 事件 ⇒ `frame.mark(["segView"])`（**哨兵键 —— 非切片**；
 *  巨块段窗滚动作 —— 帧合并节流 ≥50ms ⇒ ≤20 拍 ∕ 秒）。 */
/** 跟随意图（fork 2026-12-20 · 出档 `renderer/chat-follow.mjs`）：停跟只认近期真实滚动输入——布局 ∕ 程序化滚动引起的
 *  scroll 事件不改跟随态（预载期布局未稳的瞬时事件不再把长会话判成「用户上滚」）。复跟仍走上游几何判据，不设门。 */
const followIntent = createScrollIntent()
attachScrollIntent(document.querySelector(FLOW_SLOT), followIntent)
chatScroll = attachScroll(document.querySelector(FLOW_SLOT), {
  // onBackfill 退役（统一批 · fork 2026-10-06——加载唯一 = 开会话预载链；滚动只管跟滚两态）。
  // onFollow（fork 2026-12-20 修复）：原行被并进上一行注释 ⇒ 自 2026-10-06 起停跟后手动滚回底部永不复跟（只剩药丸一条路）。
  onFollow: () => store.set(setFollowing(store.get(), true)),
  onUnfollow: () => { if (followIntent.recent()) store.set(setFollowing(store.get(), false)) }, // 设门：无近期滚动输入 ⇒ 零写
  guards: () => ({ hasOlder: store.get().history?.hasOlder === true, inFlight: store.get().history?.inFlight === true }),
  onScrollTick: () => frame.mark(["segView"]),
  // 上滚增长（2026-10-24 · 卡顿批）：近真顶 ∧ state 有窗外块 ⇒ 渲染窗 +300 重挂（挂载自 state——
  // 预载链数据面已就绪，零 IPC；非跟滚态，帧补偿 = sealFrame limitGrew 支）。帽 = blocks.length。
  onNearTop: () => {
    const s = store.get()
    if (s.history?.inFlight === true) return
    if ((s.blocks?.length ?? 0) <= chatLimit) return
    chatLimit = Math.min(chatLimit + 300, s.blocks.length)
    paintChat(s)
  },
})

/** 事件面接线（装配一次 · 批 8 · 批档 §2.11）：多通道订阅 ⇒ 值面写者单源 = `renderer/events.mjs`（归约）+ `renderer/events-subscribe.mjs`
 *  （订阅）；回合尾窄口存续（标题刷新面）—— 输入区 flush 携行随「回合中插入」批退场（队列消费改宿主驱动）；退订句柄本档无消费点；`on` 缺位 ⇒ 该档记错 + 空操作。
 *  **R8 增 `ev:config` 窄口**（config 写盘感知 —— 纯信号 ⇒ 设置面复读：`refreshSettings` 自判在场，关态零动作）；
 *  **全渠扇出批同窄口增候选面随动**（#2：外部写盘 ⇒ 输入区候选面强制刷新 —— `model:catalog` 重取）。
 *  **D36 增 `ev:menu` 窄口**（菜单动作 —— 纯信号（**六动作闭集** —— #817 收正：五 ⇒ 六，+`openSettings`）⇒ `renderer/menu-actions.mjs` 分派；六出口注入面见上）。 */
attachEvents({ on: host?.on, onConfig: () => { settingsFace.refreshSettings(); composer.refreshCandidates() }, onMenu: menuActions })

/** 文件链接着装与委托（相抵②）：着装面（核 `linkifyPaths` + `data-path` 锚）归 `views/chat-tool.mjs` / `views/chat.mjs`；**委托注册单点 = 本档**（装配期一次 —— 挂载根 = 对话流宿主；幂等 `_fileLinksBound`）。 */
bindFileLinks(document.querySelector(FLOW_SLOT), openFile)

/** 会话内搜索（R6 —— 核件 `/rc/search.mjs`；端壳 = `renderer/search.mjs`）：Ctrl+F 键位随工厂一次注册，
 *  扫描 ∕ 高亮容器 = 对话流宿主；条插入锚 `#toolbar` ∕ 关闭置焦 `#input` 皆文档级 id（核件内直取）。
 *  **D36**：句柄捕获（= 菜单「查找…」出口消费面 —— `menu-actions.mjs` `openSearch`；幂等开径，与键径双触发零害）。 */
const searchFace = attachSearch()

/** 右栏宽度拖动（D30 · 台账 #742 —— 出档 `renderer/pool-width.mjs`）：装配期一次（读存储 ⇒ 内联 `--pool-w` ⇒ 拖柄接线；先于首绘可及面 —— 引导层在场期完成 ⇒ 零可见跳变）；词面注入两处 = boot 词表置位点 + 帧分派 `locale` 支。 */
initPoolWidth()
initPoolCollapse() // 活动池整列折叠（美化形大改批 —— chrome 级直写面，沿宽度拖动同律）
initSidebarWidth() // 侧栏拖宽（fork 2026-12-20 —— 出档 `renderer/sidebar-width.mjs`；同位：先于首绘可及面）

/** 主题三态（D33 · 台账 #743 —— 出档 `renderer/theme.mjs`）：装配期一次（读存储 ⇒ 归一 ⇒ 写 `data-theme` ⇒ 切片播种
 *  —— 先于首绘可及面，同 `initPoolWidth` 位）；`dataset.theme` 写仍同步不经帧（设置面重绘键 = `SETTINGS_KEYS` 含 `theme`）。 */
initTitleTips() // title 浮窗接管——先于首绘（否则首帧 title 原生弹旧样式）
store.set({ theme: initTheme(), accent: initAccent(), uiFont: initUiFont() }) // `uiFont` = 界面字号切片播种（fork 2026-12-20 —— 出档 `renderer/ui-font.mjs`）
// 勾选态回读（D36 · 两写作点①装配初值）：报告落地主题 ⇒ 主进程菜单主题▸带勾（拒绝 ∥ ok 假 ⇒ 记错，零静默；菜单侧 fail-open 全零勾）。
void host?.invoke("theme:state", { theme: store.get().theme })?.then(
  (receipt) => { if (receipt?.ok !== true) console.error(`[renderer] theme:state failed: ${receipt?.reason ?? "unknown"}`) },
  (error) => console.error("[renderer] theme:state failed:", error))

/** 1s 拍（P7 —— 渲染面**首个定时器** · 单点 `setInterval` + 卸载清点；停滞轻显形批 2s ⇒ 1s）：① 池面在飞块逐块核件 `refreshBlock`（走时词面）
 *  ② 本键位标含 `running` ⇒ 状态行重挂（耗时段 ∕ 静默段走时）；拍体 = `renderer/heartbeat.mjs`。 */
function heartbeatTick() {
  const state = store.get()
  refreshLiveBlocks(document.querySelector(POOL_SLOT))
  const codes = state?.tabBadges?.[state.activeSession ?? ""]
  if (Array.isArray(codes) && codes.includes("running")) paintStatus(state)
}
const heartbeat = createHeartbeat({ tick: heartbeatTick })
// pagehide 而非 unload：Chromium 152+ 默认禁用 unload（注册即报 Permissions policy violation，回调永不触发）。
globalThis.addEventListener?.("pagehide", () => heartbeat.stop())

/** 帧分派面表（五面回调注入 —— 每面每帧至多一次；面序 = 会话控制条 → 状态行 → 对话流 → 池区 → 卡面）。 */
const faces = {
  sessionBar: paintSessionBar, status: paintStatus, chat: paintChat, pool: paintPool, cards: paintCardsOnce,
}

/** 帧出口（apply · 每帧至多一次）：帧时刻**现读** `store.get()`（禁 mark 时刻取态快照）—— 起帧复位卡面帧门（`cardsDrawn`）+ `locale` 镜像 `dataset.locale` + 拖柄可及名随动（`refreshResizerLabel` —— 两处之二，另一处 = boot 词表置位点）+ 五面按键集分派 + 实况回读上报尾。 */
function applyFrame(dirtyKeys) {
  cardsDrawn = false // 起帧复位（帧内一次性门 —— 卡面本帧可再绘一次）
  const state = store.get()
  if (dirtyKeys.includes("locale")) {
    document.documentElement.dataset.locale = state.locale
    refreshResizerLabel()
    refreshSidebarResizerLabel() // 侧栏拖柄可及名随语（fork 2026-12-20）
    refreshPoolCollapseLabel()
    composer.refresh() // 词面重派生（沿拖柄两处先例：boot 词表置位点 + 帧分派 locale 支）
  }
  const painted = dispatchFrame({ dirtyKeys, state, faces })
  // 实况回读上报（子代理面板批 —— 帧出口尾：五面分派后 DOM 已落；签名去重 ⇒ 状态迁转 ∥ 出生 ∥ 归档 ∥
  // DOM 增减 ∥ 会话切换一报；流式 rows 不入签名——零逐 token 上报）。
  panelReadout.settle(state)
  return painted
}

/** 帧合并件（单源 = 核档 §2 KD-RC-9）：触发源 = store 变更 ⇒ `mark`；`flush` 消费点 = `returnToLatest` + 测试 ∕ 探针确定性。 */
const frame = createFrameMerge({ apply: applyFrame })

/** 订阅随动（**O(1) 脏键集** —— 订阅回调零渲染）：store 变更 ⇒ `frame.mark(changedKeys)`（帧触发后分派五面）。 */
store.subscribe((_state, changedKeys) => { frame.mark(changedKeys) })
