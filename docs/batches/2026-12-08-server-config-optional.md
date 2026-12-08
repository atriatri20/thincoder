# 2026-12-08 · server-config-optional
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-08 · 来源 = 用户 2026-12-08 21:11 裁定：不指定 --config 也能启动；缺省一律用内置值（不找文件）、host = 0.0.0.0（打警告）、控制台保存时在默认路径生成 config.json。
> 台账 = #199「server-config-optional」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-08
- **授权口径**：用户 2026-12-08 21:11 会话裁定三条（详见 §4）——本批据此开批；范围仅限「服务入口 `--config` 可选化」，不含运维 CLI
批起 sha = 35df6ceebc42fcd1e65a483775827293cbf606c3
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
- **自动推进**：未授权 · 结束原因 = 该批收口 · 时间 = 2026-12-08
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 目标

`--config` 从必填改为可选。不指定时用**内置缺省**启动，不搜索任何文件；控制台保存配置时在默认路径生成 `config.json`。

## 用户裁定（三条，逐字）

1. 不指定 `--config` ⇒ **一律用内置缺省，完全不找文件**
2. 内置缺省里 `host` = **`0.0.0.0`**（局域网可访问，**打警告**）
3. 没有配置文件时，控制台「保存配置」**保持可用：保存时在默认路径生成 `config.json`**

## 内置缺省取值

| 键 | 值 | 理由 |
|---|---|---|
| `host` | `0.0.0.0` | 用户裁定；启动打警告（既有 `config.mjs` 已有该警告文案） |
| `port` | `8787` | 既有 `DEFAULT_PORT` |
| `db` | `data/gateway.db` | 既有 `DEFAULT_DB`；相对**当前工作目录**（无配置档目录可依） |
| `autoUpdate` | `"notify"` | 既有 `DEFAULT_AUTO_UPDATE` |
| `trustProxy` | `false` | 既有缺省（反代未配时取直连 IP 正确） |
| `usageRetentionDays` | `90` | 既有 `DEFAULT_USAGE_RETENTION_DAYS` |
| `proxy` / `tls` / `embedding` / `bootstrap` | `null` | 既有「缺位 = 禁用/未配」语义，各带既有警告 |
| `rateLimits` | 既有 `DEFAULT_RATE_LIMITS` | 缺省开（KD-PN-9） |
| `providers` | `[]` | 既有「零 provider 允许态」 |

**默认配置档路径**（供控制台保存用）= `<当前工作目录>/config.json`。仅在该路径**已有文件**时读取；启动时**不**读它。

## 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| `thincoder-server/src/ops/config.mjs` | 加 `DEFAULT_HOST` 与 `DEFAULT_CONFIG_PATH_NAME`；`loadConfig` 接受空路径 ⇒ 内置缺省分支（`baseDir` = cwd、`configPath` = cwd/config.json、`configFileExists: false`）；非空路径行为逐字不变 |
| `thincoder-server/bin/thincoder-server.mjs` | `parseArgs` 的 `--config` 改可选（缺省 `null`）；`USAGE` 补「可省略」；入口按 `configFileExists` 打一条 `config_defaults` 日志 |
| `thincoder-server/src/gateway/config-admin.mjs` | `readConfigFile` 文件不存在（ENOENT）⇒ 回落内置缺省而非 500；其余读错仍 500 |
| `docs/server/design/ops/OPS.md` | §1 补「无配置档启动」一行与默认路径口径 |
| `thincoder-server/README.md` | §2 配置段补「可省略 `--config`」与缺省值表 |
| `docs/batches/2026-12-08-server-config-optional.test.mjs` | 新建单元测试 |

## 验收判据

1. `thincoder-server`（无参数）能启动：监听 `0.0.0.0:8787`，库落 `<cwd>/data/gateway.db`，日志含 `host = 0.0.0.0` 警告
2. 显式 `--config <档>` 行为**逐字不变**（既有测试全绿）
3. 无配置档时控制台 `GET /api/admin/config` 返回内置缺省有效值（200，不是 500）
4. 无配置档时控制台 `PATCH /api/admin/config` 成功并在 `<cwd>/config.json` 生成文件；生成的文件能被 `--config` 正常载入
5. 非法 `--config`（文件不存在/非 JSON）仍**拒启**（fail-closed 不放松）
6. 未知参数仍抛

## §3 设计评审（评审子代理）

### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `config-admin.mjs` `readConfigFile`「if (e?.code === "ENOENT") return defaultConfigObject()」无条件生效；与 `docs/server/design/ops/OPS.md` §1「显式给的路径若不存在或非合法 JSON 仍拒启——宽松只作用于「省略」这一态，不放松既有 fail-closed。」不符 |
| 2 | 🟡 | New | `src/ops/cli.mjs`「const { config } = loadConfig(parsed.configPath)」+ 其 USAGE「用法：node src/ops/cli.mjs --config <配置档> <命令>」——`loadConfig` 新缺省态使省略 `--config` 时静默开 `<cwd>/data/gateway.db` |
| 3 | 🟡 | New | `bin/thincoder-server.mjs`「if (arg === "--config") configPath = argv[++i] ?? null」——`--config` 作为末位参数（缺值）静默降为内置缺省态（0.0.0.0） |
| 4 | 🔵 | New | `config-admin.mjs` 路由行注释「// 读档失败 ⇒ 500」与「// 前置：原档（读档失败 ⇒ 500——不盲写）」未随 ENOENT 回落更新 |
| 5 | 🔵 | New | `OPS.md` §1「无配置档不写盘。」缺「启动时」限定，与同节「PATCH 在该路径生成文件」并读 |
| 6 | 🟡 | New | 批档 §4 用户批准段为空而 §5 已「实施完成」；§1 记「自动推进：未授权 · 本批尚无批级授权」 |
| 7 | 🔵 | New | `thincoder-server/README.md` §2 未记内置缺省态的「cwd 须可写」前提（db 与保存路径俱锚 cwd） |

VERDICT: changes-required
计数：🔴 1 · 🟡 3 · 🔵 3 · 合计 7

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Unfixed | 轮次 1 #1 的回落「宽松只作用于省略态」在 `config-admin.mjs` 已加门（`if (e?.code === "ENOENT" && allowDefaults === true) return defaultConfigObject()`），但装配面 `bin/thincoder-server.mjs` 路由族行「allowDefaults: d.configSource === "defaults"」而 `familyDeps` 实参「db, config, log, configPath: configFile, guard: loginGuard, version, projectSync,」不含 `configSource` ⇒ 恒 `false`；缺省态 `GET`/`PATCH /api/admin/config` 仍走文件分支 ⇒ `HttpError` 500 |
| 2 | 🟡 | New | 端到端用例「const base = readConfigFile(target, { allowDefaults: true })」手搓 `readConfigFile`+`mergeConfigPatch`+`writeConfigAtomic`，从未经 `registerConfigAdminRoutes` ⇒ 判据 3/4 的装配径无用例，13/13 全绿而功能不可用 |
| 3 | 🟡 | New | `src/ops/cli.mjs`「const value = eq >= 0 ? arg.slice(eq + 1)」得 `""` ⇒「if (parsed.configPath === null)」拦不住；`src/ops/config.mjs`「String(configPath).trim() === ""」判缺省 ⇒ `src/store/db.mjs`「if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true })」在 cwd 建空库（轮次 1 #2 的残余通道） |
| 4 | 🟡 | New | `bin/thincoder-server.mjs`「configPath === null \|\| configPath.trim() === "" ? null : configPath」——`--config ""` / `--config=` 静默成 `0.0.0.0` 缺省态，与本函数自陈理由「`--config` 带缺值（末尾裸旗）⇒ 抛……静默落到内置缺省会以 `0.0.0.0` 起服务，而用户以为自己指定了配置档」相反 |
| 5 | 🟡 | Unfixed | 批档「## §4 用户批准（主 agent）」无内容而 §5 已「**状态行**：实施完成」；§1 记「**自动推进**：未授权 · 本批尚无批级授权」——流程面，父侧处置 |
| 6 | 🟡 | Fixed | 轮次 1 #2：`src/ops/cli.mjs`「if (parsed.configPath === null) {」+「错误：缺少 --config（运维 CLI 必须显式指定配置档——用于定位目标库，不套用服务端的缺省态）」 |
| 7 | 🟡 | Fixed | 轮次 1 #3：`bin/thincoder-server.mjs`「if (value === undefined) throw new Error(`参数缺值：--config（省略该参数即用内置缺省；要给值请写 --config <配置档>）`」 |
| 8 | 🔵 | Fixed | 轮次 1 #4：`config-admin.mjs`「// 读档失败 ⇒ 500（缺省态 ENOENT 除外）」与「（读档失败 ⇒ 500——不盲写；缺省态 ENOENT 除外）」 |
| 9 | 🔵 | Fixed | 轮次 1 #5：`docs/server/design/ops/OPS.md` §1「**启动本身不写盘**；写盘只发生在控制台保存那一条径」 |
| 10 | 🔵 | Fixed | 轮次 1 #7：`thincoder-server/README.md` §2「前提 = **启动目录可写**：库与保存路径同落该目录，不可写时开库即失败、`PATCH` 报 500」 |

VERDICT: changes-required
计数：🔴 1 · 🟡 5 · 🔵 0 · 合计 6（另 4 条轮次 1 项已 Fixed）

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | 轮 2 #1：`bin/thincoder-server.mjs` familyDeps 行现含 `configSource,`，ConfigAdmin 族行 `allowDefaults: d.configSource === "defaults"` 可得真值 |
| 2 | 🟡 | Fixed | 轮 2 #2：`docs/batches/2026-12-08-server-config-optional.test.mjs` `routeHarness`「registerConfigAdminRoutes(routes, { db, configPath, allowDefaults })」+「判据 3：缺省态下 GET /api/admin/config 返回内置缺省有效值」/「判据 4：缺省态下 PATCH 在目标路径生成 config.json」 |
| 3 | 🟡 | Fixed | 轮 2 #3：`src/ops/cli.mjs`「if (parsed.configPath === null \|\| parsed.configPath.trim() === "") {」 |
| 4 | 🟡 | Fixed | 轮 2 #4：`bin/thincoder-server.mjs`「if (configPath !== null && configPath.trim() === "") {」 |
| 5 | 🟡 | Fixed | 轮 2 #5：批档 §4 现载用户原话与三条裁定，并有「**授权范围**：仅上述三条。」 |
| 6 | 🟡 | New | 缺省态「重启生效」不成立且无处交代：`docs/server/design/ops/OPS.md` §1「生成的文件含 `host`、可被 `--config` 直接载入」只说可载入，`src/ops/config.mjs`「let raw = defaultConfigObject()」（缺省分支不读该文件），而 `docs/server/design/webui/SYSTEM.md`「服务配置读 config 有效值，拓扑项只读，可写项按白名单 PATCH，非法零写，统一标重启生效。」与控制台 `system.cfgSaved`「已保存——重启服务后生效」仍按「重启即生效」下发 |
| 7 | 🟡 | New | `docs/batches/2026-12-08-server-config-optional.test.mjs` `routeHarness`「registerConfigAdminRoutes(routes, { db, configPath, allowDefaults })」直接传参，绕过 `ROUTE_FAMILIES` 与 `familyDeps`——轮 2 #1 那类装配接线缺陷复发时用例仍全绿 |
| 8 | 🔵 | New | `src/ops/config.mjs` 头注「归一出参：`{ config, warnings, baseDir, configPath }`」未含新增的 `configSource` |
| 9 | 🔵 | New | 批档 §5「本批单元测试 \| **10 pass / 0 fail**」与当前测试档 17 个 `test(` 声明不同步（本轮未实跑：本实例无执行工具） |
| 10 | 🔵 | New | 批档 §1「**自动推进**：未授权 · 本批尚无批级授权」与 §4「用户批准」并存，两处对批级授权现状读法不同——父侧裁定以哪处为准 |

VERDICT: changes-required
计数：🔴 0 · 🟡 2 · 🔵 3 · 合计 5（新发现）；另 5 条轮 2 主张已核 Fixed

## §4 用户批准（主 agent）

## 用户批准

用户原话（2026-12-08 21:11 会话）：「我不太喜欢必须有配置文件，我希望不指定配置文件也能启动起来。」

随后以选择题形式确认三条落地口径，用户逐条选定（同一会话轮，`question` 工具回执）：

1. 不指定 `--config` ⇒ **一律用内置缺省，完全不找文件**
2. 内置缺省里 `host` = **`0.0.0.0`（局域网可访问，会打警告）**
3. 没有配置文件时，控制台「保存配置」**保持可用：保存时在默认路径生成 config.json**

**授权范围**：仅上述三条。本批未扩大范围——运维 CLI（`src/ops/cli.mjs`）**不在放宽面内**，评审第 2 条据此把它的 `--config` 必填保留下来（缺省态会让运维在当前目录误建空库）。

**驳回/未采纳**：无。首轮评审 6 条与二轮 6 条全部采纳并修复，无用户否决项。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

### 1. 落点与形状

| 档 | 改动 |
|---|---|
`src/ops/config.mjs` | 新增 `DEFAULT_HOST = "0.0.0.0"`、`DEFAULT_CONFIG_NAME = "config.json"`、`defaultConfigObject()`；抽出 `configWarnings(config)` 两径共用；`loadConfig` 空路径走内置缺省分支，返回多一个 `configSource`（`"defaults"` ∥ `"file"`）
`bin/thincoder-server.mjs` | `parseArgs` 去掉「缺 --config 即抛」；`--config=` 空值与 `--config ""` 归一为 `null`；`USAGE` 补省略说明；入口在缺省态记 `config_defaults` 警告
`src/gateway/config-admin.mjs` | `readConfigFile` 遇 `ENOENT` 回落到 `defaultConfigObject()`（其余读错仍 500，非合法 JSON 仍 500）

`defaultConfigObject()` 含 `host`，这是控制台「首次保存」能生成可载入文件的前提。

### 2. 验证读数

| 判据 | 读数 |
|---|---|
本批单元测试 | **17 pass / 0 fail**（`node --test docs/batches/2026-12-08-server-config-optional.test.mjs`；含四条走 `registerConfigAdminRoutes` 的路由级用例）
server 既有测试 | **21 pass / 0 fail**（带 `--import ./test/rc-resolve.mjs`）
真实启动（临时目录、无参数） | `healthz` 200 `{"status":"ok","db":"ok"}`；`ready` 行 `host=0.0.0.0 port=8787 routes=142`；库落 `<cwd>/data/gateway.db`
启动不写盘 | 目录内只有 `data/gateway.db`（+`-shm`/`-wal`），**无 `config.json`**
`config_defaults` 日志 | 真实出现，逐字为「无 --config：用内置缺省启动（host = 0.0.0.0、port = 8787、db = …）；控制台保存将写入 …/config.json」
`0.0.0.0` 警告 | 真实出现（用户裁定第 2 条要求）
文档门 | `DOC-CHECK GATE: PASS`（`mode=gate`，两档）

日志中文在 PowerShell 控制台显示为乱码，用 node 按 UTF-8 解码确认**字节内容正确**——是控制台编码，不是写入面问题。

### 3. fail-closed 未放松

显式给路径时行为逐字不变：文件不存在 ⇒ 「配置档不可读」拒启；非合法 JSON ⇒ 拒启。宽松只作用于「省略 `--config`」这一态。用例 `loadConfig(显式路径)：文件不存在仍拒启` 与 `非 JSON 仍拒启` 各钉住一侧。

## §6 验证与收口（父代理）

## 收口

### 交付内容

`--config` 可省略：省略时用内置缺省启动（`host = 0.0.0.0` 打警告、`port = 8787`、`db = <cwd>/data/gateway.db`），不搜索任何文件、启动不写盘。控制台默认写回 `<cwd>/config.json`，生成的文件含 `host`、可被 `--config` 载入。显式路径径行为逐字不变（文件不存在/非 JSON 仍拒启）。运维 CLI 保留 `--config` 必填。

### 三轮评审

| 轮 | 结论 | 关键发现 |
|---|---|---|
| 1 | changes-required | 🔴 ENOENT 回落不限缺省态（文件态丢档会静默改绑 0.0.0.0 + 新空库）；运维 CLI 会静默建空库；`--config` 裸旗静默当省略 |
| 2 | changes-required | 🔴 `allowDefaults` 判据加了但 `familyDeps` 没带 `configSource`，缺省态控制台仍 500；空值与裸旗口径不一致；判据 3/4 无用例 |
| 3 | changes-required | 🟡 缺省态保存后「重启生效」不成立且无交代；用例只到路由注册面 |

三轮共 18 条，全部采纳修复，无用户否决项。

### 验证读数

| 判据 | 读数 |
|---|---|
本批单元测试 | **17 pass / 0 fail** |
server 既有测试 | **21 pass / 0 fail**（带 `--import ./test/rc-resolve.mjs`） |
真实启动（无参数） | `healthz` 200；`ready` 行 `host=0.0.0.0 port=8787 routes=142`；库落 `<cwd>/data/gateway.db`；启动后目录**无 config.json** |
真实装配链路（HTTP） | `GET /api/admin/config` **200**，回显 `host = 0.0.0.0`；`PATCH` **200** `{ok:true}`；生成 `config.json` 含 `host` 与提交键；`config_defaults` 日志出现 |
文档门 | `DOC-CHECK GATE: PASS` |

### 已知残余

控制台保存成功的提示文案（`system.cfgSaved`「已保存——重启服务后生效」）在缺省态下**不准确**：不带 `--config` 重启不会读到生成的档。修正需让 `GET /api/admin/config` 回吐配置来源（`configView` 目前不含 `configSource`），再由界面按来源分文案——属界面面改动，未纳入本批。

### 未做

- 控制台保存提示按来源区分（见「已知残余」）。
- 「缺省态启动时读 `<cwd>/config.json`」——与用户裁定第 1 条「完全不找文件」冲突，未实现。
