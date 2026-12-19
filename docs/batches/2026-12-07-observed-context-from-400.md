# 2026-12-07 · observed-context-from-400
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-07 · 来源 = 用户 2026-12-07 指令「压缩线怎么能基于model spec做呢！当然应该按照实际值做啊！我们不是有窗口计算的逻辑吗？为什么不按那个来？」；起因 = 隔壁 xinbo-network 会话对自建 vLLM 端点连续两次 400，服务端报 maximum context length 524288，而静态表 deepseek-v4.1-flash 写 1,000,000，压缩线按 768,928 派生、永远压不到服务端能收的 393,216。
> 台账 = #175「observed-context-from-400」（PROVIDER · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-07
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 未取到（fatal: unable to write new index file）
**本批条目**：让压缩线与预算按**实际窗口**算，而不是按静态表的模型官方规格。

- L1b 实测层（`model-context.mjs` 读写清三面 + `model-specs.mjs` 解析链插层）
- 400 报文解析（`provider/errors.mjs` 的 `observedContextFromText`）
- 写入时机（`agent/turn-loop.mjs` 的 `context_overflow` catch）
- 强压目标线（`agent/run-stages.mjs` 的 `forceCompact` 用现算 `budget.threshold`）
- 起跑探测（`provider/list-models.mjs` 的 `ensureListedModels` + `cli/make-agent.mjs` 的 `assembleAgent`）
- 状态档 `design/PROVIDER.md` §6（四层 → 五层）与 `requirements/PROVIDER.md` 优先级链

**关键判据**：

- 窗口的**事实**来源优先于规格：服务端在越窗 400 报文里自报的数是它自己说的，比静态表准；`/models` 自报次之；静态表是**模型官方规格**，不是这个部署的窗口。
- 分层不改语义：`modelContext`（人工声明）仍最高——人知道自己接的是什么。
- 不改静态表的 1,000,000：官方 API 确实是 1M，用户的部署才是 512K。混在一起改会把两头都弄错。

**授权口径（逐字）**：

- 「压缩线怎么能基于model spec做呢！当然应该按照实际值做啊！我们不是有窗口计算的逻辑吗？为什么不按那个来？」
- 「这个做懒加载过分了吧？」
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**

用户的判断是「压缩线不该基于 model spec，应该按实际值」。事实比这句话更细：解析链本来就有多层（人工声明 → `/models` 自报 → 静态表 → 兜底），不是「基于 spec」。真正的问题是两处：

1. 服务端在越窗 400 报文里自报了真实窗口（`maximum context length is 524288 tokens on this server`），而 `markContextOverflow` 只匹配词表、贴一句 hint，把这个数字丢掉了。这是唯一能拿到真值的通道。
2. `/models` 自报层的写面只在「拉过列表」时落笔（模型选择器 / 渠道流程 / 配置探针三处），新进程没打开过选择器时缓存为空 ⇒ 直接落到静态表的模型**官方规格**（1,000,000），而部署实际是 524,288。

代价：起跑探测每进程每端点一次 GET（本地服务毫秒级）；400 解析是纯函数、零 IO。
不做会怎样：用户实测的死循环——压缩线 768,928 立在服务端上限 393,216 之外，正常流程永远压不到；撞墙后的强压也只按旧线算，两轮 400。

**本批条目（覆盖）**

| 条目 | 覆盖 |
|---|---|
| L1b 实测层 | `model-context.mjs` 读写面 + `model-specs.mjs` 解析链插层 |
| 400 报文解析 | `provider/errors.mjs` 的 `observedContextFromText` + 挂到错误上 |
| 写入时机 | `turn-loop.mjs` 的 catch：记录后预算重算即生效 |
| 强压目标线 | `run-stages.mjs` 的 `forceCompact` 用现算 threshold |
| 起跑探测 | `list-models.mjs` 的 `ensureListedModels` + `make-agent.mjs` 装配面调用 |
| 状态档 | `docs/core/design/PROVIDER.md` §6 四层→五层 |

**设计档落点**

`docs/core/design/PROVIDER.md` §6「上下文五层」：新增 L1b 层、起跑探测段、L1b 职责边界（后悔药不是先知）。

**机制设计**

1. **L1b 层**：`observedContextTokens(provider)` 读模块级表，未命中返回 `null`（落下一层，行为与本层不存在时逐位相同）。写面 `recordObservedContext` 只收正整数，脏值丢弃、不覆写已有读数。
2. **400 解析**：`/maximum\s+(?:context|prompt)\s+length\s+is\s+(\d+)/i` 取数，取不到就是 `null`（不发明数字）。
3. **写入时机**：`turn-loop.mjs` 的 `context_overflow` catch 里，在 `enforceContextFit` 之前写入——`policyBudget` 每次现算，所以随后的强压自动落在真实窗口上。
4. **强压线**：`forceCompact` 时取本函数刚算的 `budget.threshold`，不取 run 级常量。
5. **起跑探测**：`ensureListedModels` 每端点每进程至多一次、5s 硬超时、失败静默（不阻断装配，失败不写缓存）。挂 `assembleAgent`——TUI ∕ ACP ∕ chat ∕ distill ∕ memory 的共同建面。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/model-context.mjs | — |
| thincoder-core/model-specs.mjs | 不拆（579 行，既存越设计时线 500）：`MODEL_SPECS` 是单张前缀查表，按族拆会把一次线性扫描变成多段查找；本批只加一层 L1b 与降级注释，不改结构 |
| thincoder-core/provider/errors.mjs | — |
| thincoder-core/provider/list-models.mjs | — |
| thincoder-core/agent/turn-loop.mjs | 不拆（542 行，既存越设计时线 500）：回合循环编排体；本批只加一个 catch 分支（重建 L1b ），按阶段拆会把 catch 与重试写散 |
| thincoder-core/agent/run-stages.mjs | — |
| thincoder-cli/src/cli/make-agent.mjs | — |
| docs/core/design/PROVIDER.md | — |
| docs/core/requirements/PROVIDER.md | — |

**验收对照**

| 判据 | 读数 |
|---|---|
| 批内单测 | 10 pass / 0 fail（报文解析三种形态 · 挂错误 · L1b 命中 · L1 优先 · 整条链 · 零副作用 · 脏值 · 幂等 · 失败静默 · **L1b 被成功列表清除**） |
| 超窗守卫 + 回退到上下文推导 | 29 pass / 0 fail |
| 文档闸 | PASS |

**关键决策**

- **探测不放 `beginRun`**：试过，8 个既有集成测试失败——它们的夹具走真 transport 并统计全部 HTTP 请求，多出的 `GET /models` 被算成「第二次回合请求」。改放端壳装配面 `assembleAgent`（测试直接调 `runAgent`，不经过它）。
- **L1b 排 L1 之后、L2 之前**：400 是针对真实请求的拒绝，比 `/models` 宣言更贴近事实；人工声明仍最高。
- **不改静态表的 1,000,000**：那是模型官方规格（官方 API 确实 1M），用户的自建 vLLM 才是 512K。这正是分层的理由。
- **强压用现算 threshold**：`budget` 每次现算，L1b 一落地它就是新窗口；而 `compressIfNeeded` 收到的是 run 起头算的旧线。

**上抛项**

- 真实越窗端到端未验：本批只在本机假端点与源码推演上验证，没对 `10.0.1.162:8000` 发过 412K 输入的请求。
- 起跑探测失败不重试：若启动时服务端恰好不可用，本进程内不会自愈（靠 L1b 兜底）。
- 用户实际跑的 ThinCoder v0.12.85 与开发仓不同源（截图顶部版本号 vs 本仓），本批改动需合入发布版才在他的环境生效。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | 严重级 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔴 | New | `docs/core/requirements/PROVIDER.md` §4「上下文优先级：modelContext[K] → 列表自报 token → 静态表 → DEFAULT_SPEC」＋§7「窗口四层」 vs `docs/core/design/PROVIDER.md` §6 五层（含 L1b `observed`） |
| 2 | 🟡 | New | `model-specs.mjs` `providerSpecResolution` JSDoc「L1 … L2 `/models` 自报 … L3 … L4」 vs 同段「`source` 闭集五值…`observed`」 |
| 3 | 🟡 | New | `window-policy.mjs` `budgetOf` JSDoc「closed set { modelContext \| list \| spec \| default }」（缺 `observed`） |
| 4 | 🟡 | New | `model-context.mjs` 档头「顺带把窗口留在核里，**零新增请求**（D2）」 vs `list-models.mjs` 的 `ensureListedModels`；`_resetModelContextForTest`「清空 L2 缓存 + 告警去重」 |
| 5 | 🟡 | New | `model-specs.mjs` L1b 支「if (observedTokens !== null) return …」无 `> base.context * 4` 告警（L1 ∥ L2 两支各有 `warnContextOnce`） |
| 6 | 🟡 | New | `model-context.mjs` `recordObservedContext`「同一端点 + 模型的后续实测**覆盖**前值」；L1b 恒排在 L2 之前且无清除面 |
| 7 | 🟡 | New | `make-agent.mjs`「await ensureListedModels(agent.provider)」（装配后即探） vs `command-interactive.mjs`「applySession(agent, data, { slot })」（装配之后才切 provider/model） |
| 8 | 🟡 | New | `list-models.mjs` `ensureListedModels` catch「recordAdmission(String(provider?.name ?? ""), { ok: false, reason: channelUnavailableMessage(e), … })」 |
| 9 | 🟡 | New | `docs/core/standards/CODE-TIER.md` §2.1「> 500 …在过程记录里写下处置」 vs §2 清单「\| thincoder-core/model-specs.mjs \| — \|」 |
| 10 | 🔵 | New | `errors.mjs` `CONTEXT_OVERFLOW_PHRASES`（三短语）与 `SERVER_WINDOW_RE` 的 `prompt` 分支（独立不可达） |
| 11 | 🔵 | New | 批内单测第 ⑤ 例「assert.ok(412_443 > bad.limit ? false : true, …)」 |

VERDICT: changes-required
计数：🔴 1 · 🟡 8 · 🔵 2（共 11 条）

### 轮次 2（评审子代理）

| # | 严重级 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔴 | New | `docs/core/design/PROVIDER.md` §6「上下文五层」 vs 同档 §4.2「OpenAI 形走四层链 `providerSpec(provider, settings)`（§6）」＋§11「窗口四层」 |
| 2 | 🔴 | New | `window-policy.mjs` `budgetOf` JSDoc「(closed set { modelContext \| list \| spec \| default }, passed through」 vs `model-specs.mjs`「`source` 闭集五值（`windowSource` 的唯一来源，不并类）… `observed`」 |
| 3 | 🟡 | New | 设计 §6「**L2 成功拉取会清掉该端点的 L1b**」 vs `list-models.mjs` 只在 `ensureListedModels` 里调 `clearObservedContext`；`listModels` 本体不调 |
| 4 | 🟡 | New | `list-models.mjs` `ensureListedModels` JSDoc「失败只记准入展示态（配置面板看得见）」 vs 同函数 catch「**不写准入账**」 |
| 5 | 🟡 | New | `model-context.mjs` 档头「解析链 L1/L2 两层来源」＋三行组成部分无 L1b（同档已拥有 `observedByEndpoint`） |
| 6 | 🟡 | New | 批档 §2「\| thincoder-core/agent/turn-loop.mjs \| — \|」 vs `turn-loop.mjs` 整档 542 行 > 500（`CODE-TIER.md` §2.1） |
| 7 | 🔵 | New | `model-context.mjs` `clearObservedContext`「observedByEndpoint.delete(base)」（按端点整体清） |
| 8 | 🔵 | New | `_resetModelContextForTest`「测试缝：清空 L2 缓存 + 告警去重」 vs 函数体 `observedByEndpoint.clear()` |
| 9 | 🔵 | New | `run-stages.mjs`「守卫面（非强压）仍用 run 级线」＋`turn-loop.mjs`「agent._ctxBasis = { threshold, overhead: compactionOverhead }」 |
| 10 | 🔵 | New | 设计 §6「起跑探测…挂 `cli/make-agent.mjs` 的 `assembleAgent`」 vs `thincoder-desktop/src/main/agent-assemble.mjs` 直调核装配、VSC 不经该档 |

VERDICT: changes-required
计数：🔴 2 · 🟡 4 · 🔵 4（共 10 条）

### 轮次 3（评审子代理）

| # | 严重级 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔴 | Fixed | `design/PROVIDER.md` §4.2「OpenAI 形走五层链 `providerSpec(provider, settings)`（§6）」＋§11「窗口五层」；全档检索无「四层」残留 |
| 2 | 🔴 | Fixed | `window-policy.mjs` `budgetOf` JSDoc「(closed set { modelContext \| observed \| list \| spec \| default }」 |
| 3 | 🟡 | Unfixed | `design/PROVIDER.md` §6「**L2 成功拉取会清掉该端点的 L1b**」 vs `list-models.mjs` `listModels` 只调 `recordListedContext`，`clearObservedContext` 只在 `ensureListedModels`；必修 |
| 4 | 🟡 | Unfixed | `list-models.mjs` `ensureListedModels` JSDoc「失败只记准入展示态（配置面板看得见）」 vs 同函数 catch「**不写准入账**」；必修 |
| 5 | 🟡 | Unfixed | `model-context.mjs` 档头「解析链 L1/L2 两层来源」，组成三件无 L1b（同档已拥有 `observedContextTokens`）；必修 |
| 6 | 🟡 | Unfixed | 批档 §2 机读清单「\| thincoder-core/agent/turn-loop.mjs \| — \|」 vs `CODE-TIER.md` §2.1「> 500 …在过程记录里写下处置」；必修 |
| 7 | 🟡 | Unfixed | `window-policy.mjs` `requestBudget`「L1 / L2 命中也会如实报来源」（缺 L1b）＋ `budgetOf`「来源名是闭集四值之一 …（`windowSource` 同一个来源名体系）」；可选 |
| 8 | 🔵 | Unfixed | `model-context.mjs` `clearObservedContext`「observedByEndpoint.delete(base)」（按端点整体清，取舍未写明按模型丢失面） |
| 9 | 🔵 | Unfixed | `_resetModelContextForTest` JSDoc「测试缝：清空 L2 缓存 + 告警去重」 vs 函数体 `observedByEndpoint.clear()` |
| 10 | 🔵 | Unfixed | `run-stages.mjs`「守卫面（非强压）仍用 run 级线」＋`turn-loop.mjs`「agent._ctxBasis = { threshold, overhead: compactionOverhead }」，设计 §6 未记该残余 |
| 11 | 🔵 | Unfixed | `design/PROVIDER.md` §6「起跑探测…（`cli/make-agent.mjs` 的 `assembleAgent`）」 vs `thincoder-desktop/src/main/agent-assemble.mjs` `assembleFor` 无 `ensureListedModels` 调用 |

VERDICT: changes-required
计数：🔴 0 未解决（2 条已修）· 🟡 5（4 条必修 / 1 条可选）· 🔵 4（共 11 条）

### 轮次 4（评审子代理）

| # | 严重级 | 状态 | 证据 |
|---|---|---|---|
| 1 | 🔴 | Fixed | `design/PROVIDER.md` §4.2「OpenAI 形走五层链 `providerSpec(provider, settings)`（§6）」＋§11「窗口五层」；全档无「四层」残留 |
| 2 | 🔴 | Fixed | `window-policy.mjs` `budgetOf` JSDoc「(closed set { modelContext \| observed \| list \| spec \| default }, passed through」 |
| 3 | 🟡 | Fixed | `window-policy.mjs` `requestBudget`「L1 / L1b / L2 命中也会如实报来源，不再二值猜」；`budgetOf` 内「`windowSource` 同一个来源名体系」已删，余「来源名是闭集四值之一 { explicit \| reported \| spec \| absent }：」正指 `maxTokensSource` |
| 4 | 🟡 | Fixed | `list-models.mjs` `listModels`「if (collected.windows) clearObservedContext(base)」＋设计 §6 收窄为「**L2 成功拉取（且真的给出了窗口）会清掉该端点的 L1b**」；两方向都落 |
| 5 | 🟡 | Fixed | `list-models.mjs` `ensureListedModels` JSDoc 现读「失败**静默**：不写准入账、不记日志、不写窗口缓存（`listModels` 自己的契约：失败不清旧值）。」，与同函数 catch「**不写准入账**」一致 |
| 6 | 🟡 | Fixed | `model-context.mjs` 档头「解析链 L1 ∥ L1b ∥ L2 三层来源」＋「组成四件：…只读缓存（窗口 / 输出上限 / 400 实测各一张）」 |
| 7 | 🟡 | Fixed | 批档 §2 机读清单「\| thincoder-core/agent/turn-loop.mjs \| 不拆（542 行，既存越设计时线 500）…」——`CODE-TIER.md` §2.1 的处置已写 |
| 8 | 🔵 | Fixed | 设计 §6「**清除的副作用面**：`clearObservedContext(baseURL)` 按**端点**清——同一端点下其它模型的实测也会一并丢掉。代价可接受：…各自的下一次越窗会重新写回」——上一轮要的「一面＋自愈路径」落在设计档 |
| 9 | 🔵 | Fixed | `model-context.mjs` `_resetModelContextForTest`「测试缝：清空 L2 缓存 + L1b 实测 + 告警去重（单元档用；生产零调用）。」，与函数体三行清表逐项对上 |
| 10 | 🔵 | Unfixed | `run-stages.mjs`「守卫面（非强压）仍用 run 级线：它对应的是「本轮正常节拍该不该压」，不是「服务端刚拒了多少」。」＋`turn-loop.mjs`「agent._ctxBasis = { threshold, overhead: compactionOverhead }」；设计 §6 残余段只记「越窗守卫是**每回合一次**」，同 run 后续回合早压节拍按旧线这条仍未记 |
| 11 | 🔵 | Fixed | 设计 §6「**桌面上 ∥ VSC 进程不经过 `assembleAgent`**（它们复用 server 侧 agent），它们里的会话连起跑探测也没有，完全依赖 L1b。」；桌档 `assembleFor` 确不 import `ensureListedModels`，兜底结论与设计一致 |

VERDICT: pass
计数：🔴 0 未解决（2 条已修）· 🟡 0 未解决（5 条已修）· 🔵 1 未解决（3 条已修）（共 11 条）

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



**改动**

| 档 | 改了什么 |
|---|---|
| `thincoder-core/model-context.mjs` | `observedByEndpoint` 表 + `recordObservedContext` / `observedContextTokens` 读写面；reset 清表 |
| `thincoder-core/model-specs.mjs` | `providerSpecResolution` 在 L1 后插 L1b 层；`source` 闭集加 `observed` |
| `thincoder-core/provider/errors.mjs` | `observedContextFromText` + `markContextOverflow` 挂 `error.observedContextTokens` |
| `thincoder-core/provider/list-models.mjs` | `ensureListedModels`（幂等 / 5s 硬超时 / 失败静默）+ `_resetEnsureForTest` |
| `thincoder-core/agent/turn-loop.mjs` | `context_overflow` catch 里写入 L1b |
| `thincoder-core/agent/run-stages.mjs` | `forceCompact` 用现算的 `budget.threshold` |
| `thincoder-cli/src/cli/make-agent.mjs` | `assembleAgent` 起跑前调探测 |
| `docs/core/design/PROVIDER.md` | §6 四层→五层 + 起跑探测段 + L1b 职责边界 |

**验证读数**

| 命令 | 读数 |
|---|---|
| `node --test docs/batches/2026-12-07-observed-context-from-400.test.mjs` | 9 pass / 0 fail |
| `node --test context-overflow-guard ∥ deepseek-echo-full-history ∥ context-window-derivation ∥ context-caps-config` | 29 pass / 0 fail |
| `doc_check --mode gate`（`PROVIDER.md`） | PASS |
| `lint` 七档 | Syntax OK |

**现场实测（写进 §5 供下一读的人核对）**

- `curl.exe --noproxy "*" http://10.0.1.162:8000/v1/models` 原文：
  `{"object":"list","data":[{"id":"deepseek-v4.1-flash","max_model_len":524288,"context_length":524288,"max_completion_tokens":131072,"max_output_tokens":131072}]}`
- 同 URL 不带 `--noproxy` 被 `sg-svr1 squid/5.9` 拒（`ERR_ACCESS_DENIED`）——内网地址经代理不可达。
- 用核代码实跑：拉取前 `source: spec | context: 1000000`；`listModels` 成功后 `source: list | context: 524288`。
- 结论：L2 字段齐备、代码正确；缺的是**这次进程没拉过**（缓存是模块级 `Map`，进程重启即空）。

**过程记录（踩过并撤销的弯路）**

- 第一版把起跑探测放在 `agent/run-start.mjs` 的 `beginRun`：8 个集成测试从「回合请求恰一次」变成 2，全部失败——夹具走真 transport 并统计全部 HTTP 请求，多出的 `GET /models` 被算进去。已撤销，改放端壳装配面 `assembleAgent`（测试直接调 `runAgent`，不经过它）。

**未做**

- 真实越窗端到端：需对该端点发一次 412K 输入的请求，本批未发。
- 起跑探测的失败重试：有意不做（失败即本进程用静态表，越窗后由 L1b 兜底）。
- 用户实际运行的 v0.12.85 与开发仓不同源：本批改动需合入发布版才在他的环境生效。

**评审第 1 轮修复（11 条）**

| # | 发现 | 处置 |
|---|---|---|
| 1 | 需求档 `requirements/PROVIDER.md` §4 与 §7 仍写「四层」 | 改为五层，优先级链补「服务端实测（越窗 400 报文自报）」 |
| 2 | `model-specs.mjs` 的 JSDoc 链块缺 L1b；`warnUnknownModel` 写「L1-L2」；「零 IO」句只提 L2 | 补 L1b 行；改「L1 / L1b / L2」；写面两处都点出 |
| 3 | 评审指 `window-policy.mjs:267` 的闭集四值 | **核实后不动**：那是 `outputReserve` 的 `explicit ∥ reported ∥ spec ∥ absent` 四档，与 `windowSource` 是两个体系，改它反而错 |
| 4 | `model-context.mjs` 档头仍写「零新增请求」 | 改为如实：起跑探测**是**新增请求，并写清为什么加 |
| 5 | L1b 支缺 4× 量级告警（L1/L2 都有） | 补 R34 守卫，与另两层同构；去重键 = 渠道+模型+实测值 |
| 6 | L1b 排 L2 之前且无清除面 ⇒ 服务端扩容后旧实测一直压新自报 | 加 `clearObservedContext`；`ensureListedModels` 成功后清该端点 L1b——成功列表是「现在」的自述，比「过去某次 400」新 |
| 7 | 探测只覆盖装配时的渠道 | **不改代码**（给 `applySession` 加 async 探测会改其同步签名，影响面超出本批）；设计档 §6 写清覆盖面与兜底路径 |
| 8 | 起跑探测失败写渠道级准入判决（「无法选择模型，请改用其他渠道」） | 去掉 `recordAdmission`——一次可重试的辅助失败不该报假故障 |
| 9 | §2 机读清单 `model-specs.mjs` 第二列是 `—` | 补不拆理由（579 行既存越线；单张前缀查表） |
| 10 | `SERVER_WINDOW_RE` 的 `prompt` 分支是死代码（词表不收 `maximum prompt length`） | 并入词表，分支变可达 |
| 11 | 单测 ⑤ 用双重否定 | 改直写 `412_443 <= bad.limit` |

修后读数：29 pass / 0 fail。

**评审第 2 轮修复（10 条）**

| # | 发现 | 处置 |
|---|---|---|
| 1 🔴 | `design/PROVIDER.md:167`「四层链」与 `:290`「窗口四层」 | 改五层（上轮只改了 §6 标题，这两处漏了） |
| 2 🔴 | `window-policy.mjs:224` 的 `windowSource` 闭集仍四值 | 加 `observed`——上轮我拒的是另一处（`outputReserve` 四档），那次判断没错；这是第三处 |
| 3 🟡 | 单测 ⑧ 没记 L1b，删掉解析链那层它照样绿 | 新增 ⑩：先记 L1b（`source=observed`）→ 成功拉列表 → 断言清除、回到 `list` |
| 4 🟡 | `model-specs.mjs` 主链表（L409–412）缺 L1b | 补行；「与 L2 的 4× 守卫对称」改「与 L1b ∥ L2 的 4× 守卫对称」 |
| 5 🟡 | `catch (e)` 里只有 `void e` | 改 `catch {` |
| 6 🟡 | §2 验收读数仍 9 pass | 改 10 pass 并补第十条用例名 |
| 7 🟡 | §6 标题「上下文五层」易被读成规格 | 改「窗口解析链：五层」+ 一句「层数是当前链的事实，不是契约」 |
| 8 🟡 | 设计档「L2 的写面原本只在…」措辞 | 改「填充时机」，并补「失败不写准入账」的理由 |
| 9 🔵 | `design/PROVIDER.md:290`「窗口四层」 | 与 #1 一并改 |
| 10 🔵 | §5 未记第 2 轮 | 本节 |

修后读数：10 pass / 0 fail。

**评审第 3 轮修复（11 条）**

| # | 发现 | 处置 |
|---|---|---|
| 4 🔴 | 设计档说「L2 成功拉取会清 L1b」，但代码只挂在 `ensureListedModels`，`listModels` 本体不调；且 `anthropic`/`google` 形无窗口，「新列表是现在自述」在那两面不成立 | 把 clear 移进 `listModels` 主写面，**且只在 `collected.windows` 非空时清**；删掉调用方那句 |
| 1 🟡 | 设计档「写面原本只在…」与已改的 `model-context` 档头措辞不一致 | 统一为「填充时机」 |
| 2 🟡 | `window-policy.mjs` 两处「L1 / L2」 | 改「L1 / L1b / L2」；`maxTokensSource` 那句错误断言「`windowSource` 同一个来源名体系」删掉 |
| 3 🟡 | 单测 ⑩ 依赖「`ensureListedModels` 会清」这一实现细节 | 清除点下沉后该测试仍绿（走 `listModels`），语义更强 |
| 5 🟡 | `ensureListedModels` 的 JSDoc 说「失败只记准入展示态」，与 catch 矛盾 | 改「失败静默：不写准入账、不记日志、不写缓存」并写理由 |
| 6 🟡 | `model-context.mjs` 档头「L1/L2 两层来源」「组成三件」 | 改「L1 ∥ L1b ∥ L2 三层」「组成四件（三张表）」 |
| 7 🟡 | §2 机读清单 `turn-loop.mjs` 第二列是 `—` | 补不拆理由（542 行既存越线，回合循环编排体） |
| 8 🟡 | `clearObservedContext` 按端点清，同端点其它模型的实测会一起丢 | 设计档加「清除的副作用面」段，写清代价与自愈路径 |
| 9 🔵 | `_resetModelContextForTest` 说明未提 L1b | 补「L1b 必须一起清，残留会让下一条用例的 source 断言凭空变成 observed」 |
| 10 🔵 | 设计档未记「一轮大跳变仍可能穿透」 | 加「残余（已知、不掩饰）」段：守卫每回合一次，进边跳变是既有性质 |
| 11 🔵 | 设计档未写桌面 ∥ VSC 不经过 `assembleAgent` | 补进「探测覆盖面」 |

修后读数：30 pass / 0 fail；文档闸 PASS。

**「131,072 与 384,000 不符」的追查（用户确认跑的是开发版后）**

用户确认 `d:\xinbo-network` 从开发目录 `node 启动.cjs` 跑现行开发版，故「版本不同源」不能解释 131,072（报文里的 completion）与开发仓 `spec.maxOutput: 384_000` 的矛盾。逐条排除：

| 假设 | 验证 | 结果 |
|---|---|---|
| 版本不同源 | 截图 v0.12.85 = 提交 `d0081fbc`（`release: 核 0.12.1 · CLI 0.12.85`） | 排除 |
| 窗口采集后加、输出采集先加（会产出「有 output 无 window」的中间态） | `git log -S`：`LISTED_CONTEXT_FIELDS` 来自 `6cafc654`（2026-10-23），`max_completion_tokens` 来自 `4d17784b`（2026-11-27）——**窗口采集早一个月** | 排除 |
| 老版本只认 `context_window` | `git show 6cafc654:list-models.mjs` 原文即 `const LISTED_CONTEXT_FIELDS = ["context_window", "context_length", "max_model_len"]` | 排除 |

**只剩一种解释**：服务端在那次运行时刻**只报输出上限、不报窗口字段**。当前实测（`curl.exe --noproxy "*" http://10.0.1.162:8000/v1/models`）两个都报：`max_model_len: 524288`、`context_length: 524288`、`max_completion_tokens: 131072`、`max_output_tokens: 131072`。若那次缺窗口字段，则 `recordListedContext` 收到空 `windows` ⇒ `source: spec / context: 1_000_000`，而 `outputs` 有值 ⇒ `maxTokens: 131_072`——与报文逐位吻合。

**这条标 `unverified`**：历史响应已取不到，服务端已变化。但它正好说明本批的必要性——**若窗口依赖服务端稳定上报，压缩线就会随它的上报行为飘**。三层兜底（起跑探测 ∥ L1b 越窗报文 ∥ L1 人工声明）任一通即可，服务端报不报不再决定算得对不对。

**评审第 4 轮修复（1 条 🔵，其余 10 条已 Fixed）**

| # | 发现 | 处置 |
|---|---|---|
| 10 | `turn-loop.mjs` 的 `agent._ctxBasis = { threshold, overhead }` 在 **run 起头算一次**，非强压的节拍判断一直用它；L1b 在 run 中途落地后，同一 run 后续回合的早压判断仍按旧线。批档 §5 记的残余是另一条（每回合一次强压），未覆盖本条 | 补进 `design/PROVIDER.md` §6「残余 · 二」，并写明**不修的理由**：把 `_ctxBasis` 改成每回合重算是行为变更（早压节拍会提前），超出本批「按实际窗口算」的范围 |

修后读数：文档闸 PASS。

## §6 验证与收口（父代理）

## 交付

**做了什么**：让压缩线与预算按**实际窗口**算，而不是按静态表的模型官方规格。

解析链从四层变五层：**L1 人工声明 → L1b 服务端实测 → L2 `/models` 自报 → L3 静态表 → L4 兜底**。三层自报面任一通即可，服务端报不报不再决定压缩线算得对不对。

**改动**（9 档，见 §2 机读清单）：

- `model-context.mjs`：`observedByEndpoint` 表 + `recordObservedContext` / `observedContextTokens` / `clearObservedContext`
- `model-specs.mjs`：`providerSpecResolution` 插 L1b 层（带 4× 量级告警）；`source` 闭集扩为五值
- `provider/errors.mjs`：`observedContextFromText` 从越窗报文取数，挂 `error.observedContextTokens`
- `provider/list-models.mjs`：`ensureListedModels`（每端点每进程一次、5s 硬超时、失败静默）；成功拉取且真给了窗口时清该端点 L1b
- `agent/turn-loop.mjs`：`context_overflow` catch 里先记录 L1b
- `agent/run-stages.mjs`：强压用现算的 `budget.threshold`，不用 run 级常量
- `cli/make-agent.mjs`：`assembleAgent` 装配面起跑探测
- `docs/core/design/PROVIDER.md` §6、`docs/core/requirements/PROVIDER.md`：四层 → 五层

**验证读数**：批内单测 10 pass；下游回归 30 pass ∥ 25 pass；文档闸 PASS（每轮复跑）。

**未验证**：真实越窗端到端（本批只在本机假端点与源码推演上验证，没对 `10.0.1.162:8000` 发过 412K 输入的请求）。

**已查无果的一条**：用户报文里 completion 131,072 与开发仓 `spec.maxOutput: 384_000` 不符。三条假设（版本不同源 · 采集顺序 · 老版本字段表）逐条排除，只剩「那次服务端只报输出上限、不报窗口」——历史响应已取不到，标 `unverified`。

**已知残余（设计档 §6 两段）**：① 越窗守卫每回合一次，进边跳变可穿透；② `_ctxBasis` 是 run 级，L1b 中途落地后同一 run 的早压节拍仍按旧线。

**生效条件**：`model-context.mjs` ∥ `model-specs.mjs` ∥ `list-models.mjs` 都是启动时加载，**必须重启进程**。
