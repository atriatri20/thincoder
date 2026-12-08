# 2026-12-08 · server-config-default-path
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-08 · 来源 = 用户 2026-12-08 21:5x 裁定：「你还是要用缺省 config 启动才行」——反转 #199 裁定第 1 条「完全不找文件」。
> 台账 = #200「server-config-default-path」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-08
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = 24597e070fd80667fed308a843e34449ae963351
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

<§2 模板占位：目的与代价链（解决谁的什么问题 / 不做会怎样 / 为什么不选更便宜的做法）>

<§2 模板占位：本批条目（覆盖） / 设计档落点 / 机制设计 / 受影响文件与测试覆盖 / 验收对照 / 关键决策 / 上抛项>

<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」+ 围栏内两列表（表头 | 档 | 分拆方案 |、分隔行 |---|---|、一行一档，只列代码档（源 ∥ 单测））；示例行 = | thincoder-core/agent-tools/batch-tier-gate.mjs | — |>

<§2 模板占位：第二列两件事——越设计时线的档写处置（分拆方案，或写明不拆的理由）；越过收口线的档写正向形方案（点名带目录段的档 + 本批落步 `实施轮` ∥ `§5`）；两条线都不越写 —。>

## 目标

无 `--config` 时，**先看 `<当前工作目录>/config.json` 是否存在**：在场 ⇒ 读它并生效；不在场 ⇒ 用内置缺省。这替换 #199 裁定第 1 条「完全不找文件」。

## 用户裁定（逐字）

用户 2026-12-08 21:59 会话：「你还是要用缺省 config 启动才行。」

承接 #199 的三条中另两条不变：`host` 缺省 `0.0.0.0`（打警告）、控制台保存写 `<cwd>/config.json`。

## 生效顺序

| 情形 | 行为 | `configSource` |
|---|---|---|
| 给了 `--config <档>` | 读该档；读不到 ∥ 非合法 JSON ⇒ 拒启 | `file` |
| 未给，且 `<cwd>/config.json` 在场 | 读它 | `file` |
| 未给，且 `<cwd>/config.json` 不在场 | 内置缺省 | `defaults` |

**在场但不可读/非合法 JSON ⇒ 仍拒启**，不静默回落内置缺省——静默忽略一个在场配置档，等于让用户以为配置生效了而实际没有。

## 为什么这解决了一个真问题

#199 交付后，「控制台保存生成的 `config.json` 只有以 `--config <该档>` 重启才生效」——不带 `--config` 重启会回到内置缺省，保存形同白存。改为「在场即读」后，保存 → 重启即生效，与既有界面提示「重启服务后生效」一致，无需改界面文案。

## 受影响文件（机读清单）

| 档 | 分拆方案 |
|---|---|
| `thincoder-server/src/ops/config.mjs` | `loadConfig` 的 absent 分支先 `existsSync(<cwd>/config.json)`：在场走读档径、不在场走内置缺省；抽出共用的读档+解析，两径同口径报错 |
| `thincoder-server/bin/thincoder-server.mjs` | `config_defaults` 日志只在真用内置缺省时打；走默认路径档时打一条 `config_default_path` 点名来源 |
| `docs/server/design/ops/OPS.md` | §1 改「不搜索任何文件」为「只认 `<cwd>/config.json`」并改生效说明 |
| `thincoder-server/README.md` | §2 同步 |
| `docs/batches/2026-12-08-server-config-default-path.test.mjs` | 新建单元测试 |

## 验收判据

1. 未给 `--config`、`<cwd>/config.json` 在场 ⇒ 读它生效（`configSource = "file"`，`configPath` 指向它）
2. 未给 `--config`、`<cwd>/config.json` 不在场 ⇒ 内置缺省（`configSource = "defaults"`）
3. 未给 `--config`、`<cwd>/config.json` 在场但非合法 JSON ⇒ **拒启**，报错点名该路径
4. 给 `--config <别档>` 时不受 `<cwd>/config.json` 影响（显式优先）
5. 控制台保存后再以同目录无参数启动 ⇒ 保存的键生效（端到端）
6. 既有测试全绿（server 21 档 + #199 的 17 条）

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | New | `thincoder-server/README.md` §2「保存后如何生效」：「因此生成的文件**只有以 `--config <该档>` 重启才生效**——不带 `--config` 重启会回到内置缺省。」——与同节三态表「**默认路径态** … 读它并生效」及 `docs/server/design/ops/OPS.md` §1「保存 → 重启即生效」相反 |
| 2 | 🟡 | New | `docs/server/design/ops/OPS.md` §1：「若以 `--config <别档>` 启动，控制台写的仍是默认路径那份」——实为 `loadConfig` 出参 `configPath: configPathAbs`（显式档绝对路径）→ 入口 `configPath: d.configPath` → `writeConfigAtomic(configPath, merged.config, …)` |
| 3 | 🟡 | New | `thincoder-server/bin/thincoder-server.mjs` `USAGE`：「省略 --config ⇒ 用内置缺省启动（host = 0.0.0.0、port = 8787、db = <当前目录>/data/gateway.db）」；`parseArgs` 两条报错：「省略该参数即用内置缺省」 |
| 4 | 🟡 | New | `thincoder-server/src/ops/config.mjs` 头注：「`（显式给了 `--config`）`」——同档 `loadConfig` docstring 已写「在场就读它、不在场用内置缺省」；该字段驱动 `allowDefaults: d.configSource === "defaults"` |
| 5 | 🔵 | New | `docs/batches/2026-12-08-server-config-optional.test.mjs`「loadConfig(缺省)：内置缺省值 + 当前工作目录为基」：`assert.equal(out.configSource, "defaults", "来源标注为 defaults")` 以 `process.cwd()` 为基 |

计数：🔴 1 · 🟡 3 · 🔵 1。must fix before approval：#1 #2 #3 #4。

通过面（本轮读数）：`loadConfig` 的 absent 分支 `useDefaults = absent && !existsSync(configPathAbs)` 与 §2 生效顺序三条一致；在场坏档经 `readConfigFileAt` 抛（判据 3）；显式路径不受默认路径影响（判据 4）；`defaultConfigObject` 与 `config-admin.readConfigFile` 的 `allowDefaults` 回落同源（判据 5 机制）；本批测试 6 例覆盖判据 1–5。用户原话「你还是要用缺省 config 启动才行」在批档 §2 有逐字引文，交付形态（省略 `--config` 可启动、且默认路径在场即读）与之相符——需求契合无缺口。

VERDICT: changes-required

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|----------|--------|----------|
| 1 | 🔴 | Fixed | `thincoder-server/README.md` §2「因此**保存 → 重启即生效**（与界面「重启服务后生效」的提示一致）」 |
| 2 | 🟡 | Fixed | `docs/server/design/ops/OPS.md` §1「显式给了 `--config` 时是该档本身」 |
| 3 | 🟡 | Fixed | `thincoder-server/bin/thincoder-server.mjs` `USAGE`「省略 --config ⇒ 先读 <当前目录>/config.json（在场即用它）」；`parseArgs`「省略该参数 ⇒ 先读 <当前目录>/config.json，不在场才用内置缺省」 |
| 4 | 🟡 | Fixed | `thincoder-server/src/ops/config.mjs` 头注「`configSource` = `"file"`（显式档 ∥ 省略且默认路径在场）∥ `"defaults"`（省略且默认路径不在场）」 |
| 5 | 🔵 | Fixed | `docs/batches/2026-12-08-server-config-optional.test.mjs`「loadConfig(缺省)：内置缺省值 + 当前工作目录为基」：`const emptyDir = mkdtempSync(join(tmpRoot, "defaults-only-"))` |
| 6 | 🟡 | New | `config.mjs` `loadConfig`「const useDefaults = absent && !existsSync(configPathAbs)」对 `OPS.md` §1「该默认路径的档**在场但不可读 / 非合法 JSON ⇒ 拒启**（报错点名该路径）」——「在场」谓词（stat 是否成功）不等于「可读」谓词（读档是否成功） |
| 7 | 🟡 | New | `bin/thincoder-server.mjs` `familyDeps` 行「configSource」→ ConfigAdmin 族「allowDefaults: d.configSource === "defaults"」这一跳零机检（`grep onAssembled\|ROUTE_FAMILIES\|familyDeps` 在 `thincoder-server/test/` 零命中，全仓仅 bin 自身命中；两份本批用例均直接传 `allowDefaults`） |
| 8 | 🔵 | New | `thincoder-server/README.md` §4「启动：`thincoder-server --config <配置档>`（npm 路）」未随 §2「启动时 `--config` **可省略**。三种态：」同步 |

计数：🔴 0 · 🟡 2 · 🔵 1。must fix before approval：无（#6 #7 #8 为可选）。

VERDICT: pass

## §4 用户批准（主 agent）
## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



## 实施记录

### 1. 落点

| 档 | 改动 |
|---|---|
| `src/ops/config.mjs` | 抽出 `readConfigFileAt(configPathAbs)`（读档 + JSON 解析，两径共用同口径报错）；`loadConfig` 的 absent 分支改为 `useDefaults = absent && !existsSync(<cwd>/config.json)`，`configPathAbs`/`baseDir` 统一由 `configPathAbs` 派生（缺省态下即 `<cwd>/config.json` 与其目录）；新增 `existsSync` 导入 |
| `bin/thincoder-server.mjs` | 日志按来源分流：真用内置缺省 ⇒ `config_defaults`（warn）；无 `--config` 但默认路径在场 ⇒ `config_default_path`（info，点名读的是哪一份） |
| `docs/server/design/ops/OPS.md` | §1 改「不搜索任何文件」为「只认 `<cwd>/config.json`」；补在场坏档拒启；重写「保存后如何生效」为「保存 → 重启即生效」 |
| `thincoder-server/README.md` | §2 两态表改三态表（显式档 / 默认路径 / 内置缺省）；同步拒启与日志口径 |

### 2. 关键判据：在场坏档不静默回落

默认路径的档在场但不可读/非合法 JSON ⇒ **拒启**。理由：静默忽略一个在场的配置档，用户会以为配置生效了而实际没有——这是「把失败打扮成成功」。绕开靠显式 `--config <别档>` 或删除该文件。

### 3. 验证读数

| 判据 | 读数 |
|---|---|
| 本批单元测试 | **6 pass / 0 fail** |
| #199 批 17 条回归 | **17 pass / 0 fail**（行为改变未破坏已收口断言） |
| server 既有测试 | **21 pass / 0 fail** |
| 真实启动 A（默认路径在场） | `config_default_path` 出现、`config_defaults` 不出现；`ready` 行 `host=127.0.0.1 port=9911`；`healthz` **200** ⇒ **用文件值，非内置缺省** |
| 真实启动 B（默认路径不在场） | `config_defaults` 出现；`ready` 行 `host=0.0.0.0 port=8787`；`healthz` **200** |
| 文档门 | `DOC-CHECK GATE: PASS` |

两次真实启动的端口/地址差异即为「读的是哪一份」的硬证据。

## §6 验证与收口（父代理）

## 收口

### 交付内容

无 `--config` 时**只认 `<cwd>/config.json`**：在场读它并生效，不在场才用内置缺省（`host = 0.0.0.0` 打警告、`port = 8787`、`db = <cwd>/data/gateway.db`）。显式 `--config` 优先级不变。默认路径的档**在场但不可读/非合法 JSON/无法 stat ⇒ 拒启**，不静默回落。

这把 #199 的「控制台保存只有带 `--config` 重启才生效」变成「保存 → 重启即生效」，与界面既有提示一致。

### 两轮评审

| 轮 | 结论 | 关键发现 |
|---|---|---|
| 1 | changes-required | 🔴 README 仍写「保存只有带 `--config` 才生效」，与同节三态表相反；OPS.md 那句「显式启动时控制台写默认路径」事实错误；USAGE 与两条报错文案是旧口径；`config.mjs` 头注 `configSource` 语义过期；#199 两条缺省态用例依赖运行目录 |
| 2 | **pass** | 🟡 `existsSync` 只答 stat 成败：悬空链接等「条目在场但 stat 失败」被当成不在场，静默用缺省起服务（已实测 `existsSync=false` / `lstatSync` 成功）；🟡 装配面 `familyDeps` 那一跳无机检；🔵 README §4 启动行滞后 |

### 验证读数

| 判据 | 读数 |
|---|---|
本批单元测试 | **7 pass / 0 fail** |
#199 批回归 | **17 pass / 0 fail**（两条缺省态用例已隔离到临时目录） |
server 既有测试 | **21 pass / 0 fail** |
真实启动 A（默认路径在场） | `config_default_path` 出现、`config_defaults` 不出现；`ready` 行 `host=127.0.0.1 port=9911`；`healthz` 200 |
真实启动 B（默认路径不在场） | `config_defaults` 出现；`ready` 行 `host=0.0.0.0 port=8787`；`healthz` 200 |
变更探测 | 把在场判定回退成 `existsSync` ⇒ 悬空链接用例变红（6 pass / 1 fail），恢复后全绿 |
文档门 | `DOC-CHECK GATE: PASS` |

### 已知残余

装配面「`familyDeps` 是否把 `configSource` 传下去」这一跳仍**没有机检**（测试覆盖的是注册函数→端点，由用例自己传 `allowDefaults`）。目前靠真实启动 + HTTP 读数守住；`#199` 二轮评审漏掉的正是这一跳。要补机检需一条经 `run(argv, log, { onAssembled })` 的装配用例。

### 未做

无（`#199` 遗留的「保存后不生效」已由本批行为变更消除，界面文案无需改）。
