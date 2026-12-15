# 2026-12-15 · browser 可观测与输入扩展（console ∥ network ∥ select ∥ upload ∥ back ∥ resize ∥ find ∥ dialog 自动兜底）
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-15 · 来源 = 用户裁定「1/2/3/4/5/6 都要做」——对照 Playwright MCP 官方能力面深度检查后的六项缺口（dialog 兜底 ∥ console ∥ 网络日志 ∥ select ∥ 文件上传 ∥ back/resize/find 三小件）。
> 台账 = #275「browser 可观测与输入扩展（console ∥ network ∥ select ∥ upload ∥ back ∥ resize ∥ find ∥ dialog 自动兜底）」（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-15
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 95f525e86c76487553f1f0c85c5c7bd675434295
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：（主 agent 写入时更新）

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|-------|------|-------|
| 1 | 🟡 | Fixed | form-actions.mjs `actUpload`：`if (tag && (tag.tag !== "INPUT" \|\| tag.type !== "file"))` —— `tagExpression` 读回 tag+type，非 file input 显式拒并点名 |
| 2 | 🟡 | Fixed | 设计档 §9「**`resize` 的 override 跨会话存活**（如实登记，§2.2 resize 行同条）」+ §2.2 resize 行「**override 跨会话存活**（如实登记，§9 同条）」 |
| 3 | 🟡 | Fixed | page-logs.mjs `networkLine`：`e.failed ? " (reason not recorded)"` + errorText 头 60 字符；设计档 §2.2 network 行「failed(带因由头 60 字符 ∥ 因由未记下)」 |
| 4 | 🟡 | Fixed | page-logs.mjs `reset()`：`for (const off of state.detach)` 逐个退订；`attach` 经 `sub` 收集 `cdp.on` 返回的退订函数 |
| 5 | 🟡 | Fixed | 设计档 §2.2 network 行「**index 的稳定性如实登记**：环是滑动的——环满后每来一条新请求就把 0 号顶掉一格」 |
| 6 | 🟡 | Unfixed | nav-actions.mjs `actFind` 文档注仍写「find（§2.2）：最近一次快照的元素行过滤（零 CDP 命令）」，而该函数调 `h.takeSnapshot`；设计档 §3.1 find 行「零 CDP 命令、零页面副作用」与 KD-35「find 零 CDP」同存——与已改的 §2.2 find 行「一次 `takeSnapshot` = 一条 `Runtime.evaluate`」两说 |
| 7 | 🔵 | Fixed | nav-actions.mjs `actResize`：`if (!Number.isFinite(width) \|\| !Number.isFinite(height) \|\| width <= 0 \|\| height <= 0)` 显式拒 |
| 8 | 🔵 | Fixed | queue.mjs `ACTION_BUDGETS.wait` 注释「wait 的**生效预算不住本表**：`budgetFor` 对 wait 单独解算…写死 45_000 而不引用那两个常量是有意的…TDZ」 |
| 9 | 🔵 | Fixed | permission.mjs `formatPermission` browser upload 分支：`` `${files.length} file(s): ${head}, +${files.length - 3} more` `` —— 总量 + 前三项 + 其余计数 |

VERDICT: changes-required

计数：9 项 —— 8 Fixed · 1 Unfixed（#6 必修：「零 CDP 命令」旧句残留于 `actFind` 文档注、设计档 §3.1 与 KD-35，与 §2.2 已改行冲突）。

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|-------|------|-------|
| 1 | 🔵 | New | nav-actions.mjs `const mark = (kind) => ...` 声明后零调用——本档不做页侧求值（只经 `h.takeSnapshot`），grep `mark(` 零命中，死代码 |
| 2 | 🟡 | New | nav-actions.mjs `actFind` 零命中回执「searched the last snapshot … run snapshot to refresh it」与本档头注「现取而不消费缓存……筛的永远是当下的页面」及设计档 §2.2 find 行两说；「run snapshot to refresh it」是死建议（find 从不读缓存）——措辞项，可选修 |
| 3 | 🔵 | New | nav-actions.mjs `actFind` 无直调守卫：缺 `text` 时 `String(args.text)` 把「没给」变成搜索字面量 "undefined"；门面已挡（tools/browser.mjs `validateArgs`「Error: find requires text」），同档 `actResize` 有自保而 find 没有——设计未要求 find 自保，风格项 |

VERDICT: pass

计数：3 项 —— 0 🔴 · 1 🟡（可选）· 2 🔵。范围档 `nav-actions.mjs` 三动作对设计档 §2.2 契约行逐条核对通过：back 环空显式拒 ∥ 回执同 navigate 形；resize 自保先于 `ensureSession` ∥ 报实测值带漂移尾缀；find 过滤正则对 `rowLine` 文法 ∥ ≤20 行截断 ∥ 零命中报快照规模。`NAV_ACTIONS` 已并入 `session.mjs` `ACTION_TABLE`；用户裁定「1/2/3/4/5/6 都要做」之第 6 件（back ∥ resize ∥ find）交付完整。上一轮 #6（find「零 CDP」旧句）三处已统一为「一次 `takeSnapshot` = 一条 `Runtime.evaluate`」口径。

## §4 用户批准（主 agent）

**设计要点（实施前定案 · 2026-12-15）**

- 动作面 19 → 26：新增 select ∥ upload ∥ back ∥ resize ∥ find ∥ console ∥ network 七动作；dialog 兜底是**会话级机制**而非第八个动作（它不是模型可调的东西，是页面弹框时的自动保护）。
- 三个新档各担一族（沿 §13 先例「新档一档 + spread 并入分发表」，不动既有档的行数曲线）：`page-logs.mjs`（观测环 ∥ dialog 兜底）∥ `form-actions.mjs`（select ∥ upload）∥ `nav-actions.mjs`（back ∥ resize ∥ find）。
- 观测环 = 会话级（上限 500 条 ∥ 丢最旧 ∥ 会话重开即清）；enable 序由三域扩为四域（+`Log.enable`——浏览器自身日志与网络异常的第二源）。
- dialog 兜底 = 订阅 `Page.javascriptDialogOpening` ⇒ 计数 ⇒ 立刻 `accept:false` 保守关闭；`runSerial` 前后取计数差 ⇒ 该动作回执尾行注记（失败腿同样注记）。不做人工应答面（§9 已裁不做动作级暂停）。
- 审批分类：`upload` 过门（宿主文件入页 = 数据出网）；select ∥ back ∥ resize ∥ find ∥ console ∥ network 免审。
- `multiple` 下拉、DPR/移动标志、请求改写（route ∥ mock）三项显式不做——前两者语义不猜，第三者要动串行队列 ∥ 异步桥 ∥ 会话复位三处交互，单独立项。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**实施记录（2026-12-15）**

代码七处：

| 档 | 改动 |
|---|---|
| `thincoder-core/browser/page-logs.mjs`（新） | console 环 ∥ network 环（按 `requestId` 归并三事件）∥ dialog 订阅与自动关闭 ∥ `newestWindow` 截断 ∥ 两动作 |
| `thincoder-core/browser/form-actions.mjs`（新） | `select`（value 优先、label 次之；命中后派发 `input` ∥ `change`）∥ `upload`（`DOM.setFileInputFiles` ∥ 路径存在性前置检） |
| `thincoder-core/browser/nav-actions.mjs`（新） | `back`（历史环 → `navigateToHistoryEntry`，回执同 navigate）∥ `resize`（`setDeviceMetricsOverride`，回执报实测值）∥ `find`（零 CDP 快照行过滤） |
| `thincoder-core/browser/session.mjs` | 三档 import ∥ enable 序四域（+`Log.enable`）∥ `pageLogs.attach` ∥ `resetState` 加 `pageLogs.reset()` ∥ `ACTION_TABLE` 并入三表 ∥ `runSerial` dialog 计数差 + 注记 |
| `thincoder-core/tools/browser.mjs` | `BROWSER_ACTIONS` 19→26 ∥ `GATED_ACTIONS` 加 upload ∥ 六段校验 ∥ schema 七格（text ∥ op ∥ value ∥ files ∥ index ∥ width ∥ height） |
| `thincoder-core/browser/queue.mjs` | 预算表七格（upload 30s ∥ back 45s ∥ 其余五格 15s） |
| `thincoder-core/permission.mjs` | `formatPermission` browser 分支加 upload（点名要送的文件）∥ select |

文档四层：需求 `BROWSER-TOOL.md` §2 动作清单 + 五条能力句 + §5 验收 ∥ 设计 `BROWSER-TOOL.md` §1 一句话与模块结构 ∥ §2.1 enum 与参数五格 ∥ §2.2 七行动作契约表 ∥ §2.9 预算表 ∥ §3.1 免审面句与扩展分类表七行 ∥ §6 KD-32/33/34/35 ∥ §9 边界四条 ∥ §10.5 审批文案与两条新文案条 ∥ 计数三处（十九→二十六、十八→二十五）∥ 知识主题 `tool-browser.md` 七动作 + 权限段 + dialog 段。

实施中抓到并修掉的两个真缺陷（都是测试先红、修后绿，不是事后补写）：

1. **分发表键名对不上动作名** —— `page-logs.mjs` 首版导出键写成 `consoleAction` ∥ `networkAction`，spread 进 `ACTION_TABLE` 后动作名成了 `consoleAction` ⇒ `unknown browser action "console"`。U275-5 抓到；修法 = 导出键即动作名（表键与动作名一对一，注释写明这条约束）。
2. **观测环从头部截断** —— 环满 500 条时 `network` op=list 从头部收集，实测只报最早的 195 条（r20–r214），最新的 r519 不在回执里——与「最近的看得见」正好相反。修 = `newestWindow`（从最新往回收集能放得下的连续段、编号取环内真号 ⇒ 与 `detail` 的 index 同一口径）；KD-33 记下实测读数作为理由。

验证读数（全部实跑）：

- 批内单测 `test/integration/browser-obs-actions.test.mjs`：**5/5 绿 · exit 0**（U275-1 八面在册三处同源 ∥ U275-2 十六格校验句 + 十格正例 ∥ U275-3 免审分类含旧面零回归 ∥ U275-4 环的收集形 ∥ 归并 ∥ 500 上限 ∥ dialog 计数与 accept:false ∥ U275-5 七表键集覆盖）。
- 既有回归并跑：**26/26 绿 · exit 0**（`tool-description-tiers` ∥ `work-mode-parity` ∥ `session-head-block` ∥ `browser-shot-inline` ∥ `browser-session-state` 35-1/35-2/35-3 真浏览器面）；另跑 `browser-shared-pool` ∥ `browser-start-window` 合 32/32 绿。
- `node --check` 七档全 OK；`doc_check gate` **PASS**。
- 中途一次真起浏览器的教训：U275-5 首版用 `runAction` 试跑七动作，四个动作第一件事是 `ensureSession` ⇒ 单测拉起真 Edge 挂满 180s（已 taskkill 清理）。修法 = 判据改为「七张导出表的键集覆盖」（零浏览器），并把「不起浏览器」写进注释。

**评审轮 1（advisor 全量·changes-required，9 条 → 处置）**：

| # | 严重度 | 处置 |
|---|---|---|
| 1 upload 非 file input 只比 tag | 🟡 必修 | **已修**——页侧表达式改返 `{tag, type}`，`type !== "file"` 同拒并点名 `<input type="text">` |
| 2 resize override 跨会话残留 | 🟡 必修 | **已登记**——设计档 §2.2 resize 行 ∥ §9 边界条如实登记（不在复位时清：复位点分不清会话重开与他会话接入，误清会拿走别人刚设的尺寸——与 §12 同边界） |
| 3 failed 行无因由 | 🟡 必修 | **已修**——failed 行带 `errorText` 头 60 字符；收口事件被挤掉时写 `(reason not recorded)` |
| 4 退订函数丢弃 | 🟡 必修 | **已修**——`state.detach` 存退订函数，`reset()` 逐个调（旧连接缓冲事件不得记到本会话名下）；六处订阅改走 `sub()` |
| 5 环满后 index 漂移 | 🟡 必修 | **已登记**——设计档 §2.2 network 行写明「环是滑动的，list 与 detail 紧邻着调才精确」（跨调用稳定性靠 requestId 寻址另立项） |
| 6 find「零 CDP」与实现两说 | 🟡 必修 | **已改措辞**——头注 ∥ 设计档改为「一次 takeSnapshot = 一条 evaluate，不额外多一次往返」并写明不消费缓存的理由 |
| 7 resize 无 NaN 自保 | 🔵 | **已修**——动作面开头 `Number.isFinite` + 正数守卫，错句进设计档 |
| 8 预算表 wait 双单源 | 🔵 | **只落注释**——先试常量表达式 `WAIT_TIMEOUT_DEFAULT + WAIT_MARGIN_MS` 撞 TDZ（`ReferenceError`，实跑证实）⇒ 回退写死 45_000 + 注释写明为何有意不引用常量 |
| 9 upload 多文件审批文案被截 | 🔵 | **已修**——改「N file(s): 前三项 + 其余计数」形 |

评审后的验证：批内单测断言随 #3 的新行形更新（failed 行带因由）；全量并跑 **32/32 绿 · exit 0**；`node --check` 七档 OK；`doc_check gate` PASS。

**评审轮 2（核验，changes-required → 1 条）**：#6「find 零 CDP」口径只统一了一半——`actFind` 的 JSDoc ∥ 设计档 §3.1 find 行 ∥ KD-35 理由列三处旧句仍在。已一次改净三处（口径统一为「一次 `takeSnapshot` = 一条 `Runtime.evaluate`，不额外产生 CDP 往返」）；`console` ∥ `network` 的「零 CDP 命令」保留（读环确实不发命令，事实正确）。改后全量 32/32 绿 ∥ `doc_check gate` PASS。

**评审轮 3（核验，pass → 3 条可选）**：三条全部落地——① 删 `nav-actions.mjs` 的死代码 `mark`（该档不产页侧表达式）；② `find` 零命中回执改措（旧句「run snapshot to refresh it」与「现取快照」自相矛盾、会让模型白花一轮拍一张一样的快照 → 改为「searched a fresh snapshot … taken just now」）；③ `actFind` 补 `args.text` 动作面自保（缺值不得静默搜字面 `"undefined"`——那是永不命中的词，会被读成「页面上真没有」）。改后全量 **32/32 绿 · exit 0** ∥ `node --check` OK ∥ `doc_check gate` **PASS**。

## §6 验证与收口（父代理）

**收口（2026-12-15）**：用户裁定「1/2/3/4/5/6 都要做」全部交付——动作面 19 → 26（select ∥ upload ∥ back ∥ resize ∥ find ∥ console ∥ network 七动作）+ dialog 自动兜底（会话级机制）。代码七处 ∥ 文档四层（需求 §2/§5 ∥ 设计 §1/§2.1/§2.2/§2.9/§3.1/§6 KD-32–35/§9/§10 ∥ 知识主题 ∥ 审批文案）同轮。评审三轮收敛：轮 1 九条全处置（六必修落地、#8 撞 TDZ 回退为注释）→ 轮 2 一条（find 口径三处旧句改净）→ 轮 3 pass（三条可选全落地）。终态验证：全量并跑 32/32 绿 · exit 0 ∥ `node --check` 七档 OK ∥ `doc_check gate` PASS。批内单测 `browser-obs-actions.test.mjs` 按纪律随收口删除。另立项登记在册：观测环按 `requestId` 寻址 ∥ route/mock 请求拦截面。
