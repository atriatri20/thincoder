# 2026-12-10 · dead-index-modules-purge
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-10 · 来源 = 用户裁定「那把这些死代码都清除掉吧」。
> 台账 = #206「dead-index-modules-purge」（core · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-10
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = b98a448f799037be837e66ae3e7f2673df4a36a2
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

### 目的与代价链

两档死码留在核根，会让后来者（人与模型）把「索引文件发现」与「向量二进制编解码」读成现状。已发生一次实伤：#205 的代码评审把「未列扩展名怎么报数」的归因指给了 `index-discover.mjs` 的 `collectUnlisted` 旗标——若照该归因改文档，就把零调用方档里的机制写成了项目现状，而那批要消除的正是这类失配。

不做会怎样：核根继续摆着两个无调用方 ∥ 无测试 ∥ 无文档覆盖 ∥ 职责已被接管的档；`skip-dirs.mjs` 头注还把其中一档当活档点名。

### 本批条目

- 删 `thincoder-core/index-discover.mjs`（180 行）与 `thincoder-core/index-bin.mjs`（48 行）。
- `skip-dirs.mjs` 头注对已删档的点名补一句时点，不改其余语义。

死因链（四重，均已核实）：出生即孤儿（`942d40ea`「143 modules … both products untouched」一次性 +176 行）∥ 来源是 `thincoder-vscode/src/` 逐字随迁，而那份活档已被 `a8d9e865`（「wire memory/index face to core sqlite (W8) — drop 5 legacy modules」）删除 ∥ 职责由 `memory/file-list.mjs` 的 `indexExtensions` ∥ `listProjectFiles` 接管（2026-10-01 拆分批，是重写不是复用——两档零符号来自被删档）∥ 头注依据 `CORE-UNIFICATION §2.5 #137` 已悬空（整档读该设计档：八节无 §2.5，且 §8 明写「本档不保存模块迁移表」）。

**受影响文件（机读清单）**

```
| 档 | 分拆方案 |
|---|---|
| thincoder-core/skip-dirs.mjs | — |
```

### 验收对照与测试覆盖

零调用方判据 = 按**全部导出符号名**搜（`discoverFiles` ∥ `discoverFilesUnder` ∥ `listMemoryFiles` ∥ `shouldIndexFile` ∥ `isIndexableFile` ∥ `kindFor` ∥ `UNLISTED_SAMPLE_CAP` ∥ `encodeVectors` ∥ `decodeVectors`），全工作区（含 `thincoder.com`）命中仅两档自身 + 探针快照副本。删除回执点名的三个 CLI 文件经逐档核实零命中（图谱提示是关系图推断，非文本证据）。

核仓无集成测试集（`test/run.mjs` 自述 requirement N20，空集读作 exit 1 不是绿）。本批删除零测试引用的死码，无行为面可跑；改以语法闸 + 活档 import 冒烟作读数（见 §5）。

### 上抛项

`D:\teamcode\.wt-head-probe\` 下存在两档的副本（`git worktree list` 未列出，非注册工作树）。属探针快照，不在本批授权范围，未碰。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | 验证面弱于它的读感：批档 §5「语法闸 ∥ 活档 import 冒烟」两行撑不起「无悬空 import」这条结论——依据 `thincoder-core/scripts/check-syntax.mjs`「runs `node --check` on every file」（逐档语法，不解析 import），而冒烟只 import 三档（批档 §5「动态 import `memory/file-list.mjs` ∥ `doc-graph/walk.mjs` ∥ `skip-dirs.mjs`」）。仓内本有一条为此而生的闭包断言未跑：依据 `docs/RELEASE.md`「`node scripts/check-pack.mjs thincoder-core` … exit 0，根 `.mjs` 集等于源树且闭包缺口为 0」。本评审已独立核实零调用方（全仓 `*.mjs/*.cjs/*.js/*.ts/*.json/*.md` 搜 `index-discover∥index-bin∥discoverFiles∥discoverFilesUnder∥isIndexableFile∥listMemoryFiles∥encodeVectors∥decodeVectors∥UNLISTED_SAMPLE_CAP` 零命中；`**/index*.mjs` 在 `thincoder-core/` 只剩 `doc-check/ ∥ provider/ ∥ tools/` 三份 `index.mjs`），故交付正确、不阻断；建议下轮或收口补跑该式一次，让结论有机器面而非只靠文本搜。可选。 |
| 2 | 🟡 | New | 协同项（范围外·既存码，非本批引入）：`thincoder-core/memory/file-list.mjs` 的 `listProjectFiles` git 支把 `git ls-files` 失败吞成空清单——原文 `catch { /* ls-files failed */ }`，随后 `return finish()` 交出零条目，无 `logEvent`、无标志位。同档头注自述的纪律是「capped trees are logged, never silently indexed-partial」，`memory/file-walk.mjs` 的 `walkProjectFiles` 亦写「Hitting maxFiles is reported as `truncated`, never silently dropped」；`ls-files` 超时（15000ms）或超 `maxBuffer` 正落在这个静默洞里，读者会把空索引读成「该项目没有可索引文件」。修法方向（由主代理定）：失败时记一行事件并让 `truncated`（或新标志）为真，使「列不出来」与「列出来是空」可区分。本批未碰该档，列为父侧协同，不阻断本轮。 |
| 3 | 🔵 | New | `thincoder-core/test/run.mjs` 的 `walk("test")` 无条件执行，`readdirSync` 在目录缺失时抛 ENOENT，读者看到的是 Node 堆栈而不是本档自备的 `fail(...)` 文案（`✖ test manifest check failed: `）。当前 `thincoder-core/test/` 在盘，属假想面；若要收，方向是给该次 `readdirSync` 一个「目录不存在」分支走同一 `fail` 出口。风格级，不阻断。 |

核对过的正面读数（不构成发现，供父侧对账）：两档确已不在盘（`**/index-{discover,bin}.mjs` 零命中；`D:/teamcode` 下唯一命中是 `.wt-head-probe/` 探针副本，声明排除）；`thincoder-core/package.json` 的 `files` 含 `*.mjs`，删除面自动退出打包集；`skip-dirs.mjs` 头注那句 `index-discover.mjs`（8 项，该档已于 2026-12-10 随死码清除）· 时点明确、语义未改，与批档 §2「补一句时点，不改其余语义」一致；状态档零悬空指针（`docs/**/*.md` 搜 `index-discover∥index-bin` 只命中批档自身，`docs/core/design/MEMORY.md` ∥ `CORE-UNIFICATION.md` ∥ `PORTABILITY.md` 均不点名这两档）；核仓测试口径与 `docs/core/design/TESTING.md`「core `test/run.mjs` ∥ 无集成目标集合；检查错位文件，并非零退出且说明 N20」一致。

VERDICT: pass

计数：🔴 0 · 🟡 2（均标可选/协同，未标必修）· 🔵 1

## §4 用户批准（主 agent）

用户 2026-12-10 裁定：「那把这些死代码都清除掉吧。」——承接上一轮查证结论（`index-discover.mjs` 判定为死档），并扩展到同批同标签的 `index-bin.mjs`。

授权范围 = 清除死代码。据此本批只删两档 + 修一处把死档当活档的注释；`.wt-head-probe` 副本未授权，不碰。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 改动

1. 删 `thincoder-core/index-discover.mjs`（180 行）∥ `thincoder-core/index-bin.mjs`（48 行）——两档均 git 追踪，带 `force`。
2. `thincoder-core/skip-dirs.mjs` 头注：`index-discover.mjs`（8 项）后补「该档已于 2026-12-10 随死码清除」，其余逐字未动。

### 验证（实跑读数）

| 面 | 命令 | 读数 |
|---|---|---|
| 语法闸 | `node scripts/check-syntax.mjs` | `373 file(s) OK` |
| 活档 import 冒烟 | 动态 import `memory/file-list.mjs` ∥ `doc-graph/walk.mjs` ∥ `skip-dirs.mjs` | 三档全成功；`file-list` 出 `indexExtensions,listProjectFiles` ∥ `SKIP_DIRS.size = 42` |
| 删除回执点名的三个 CLI 档 | 逐档 grep 全部相关符号 | 零命中 |

### 本批未做的事

- **核仓无集成测试集可跑**：`test/run.mjs` 自述 requirement N20「核仓不设集成测试集」，空集读作 exit 1 不是绿（SC-5）。本批未新增测试——删除零测试引用的死码，没有可跑的行为面。
- `.wt-head-probe/` 副本未碰（未授权）。
- 未改任何设计/需求档：两档零文档覆盖，无档需要随之改。

### 评审 #1 补跑（收口前补齐机器面）

评审指出本段原两行（逐档 `node --check` ∥ 三档 import 冒烟）撑不起「无悬空 import」这条结论——前者不解析 import，后者只盖三档。补跑仓内为此而生的闭包断言：

`node scripts/check-pack.mjs thincoder-core` → `@thincoder/core@0.12.2 ∥ pack 件 552 ∥ 扫档 370 ∥ import 1803（相对 1423）∥ 缺口 0 ∥ 越界 0 ∥ 告警 1 ∥ 根集 127/127`，exit 0。

唯一告警 = `tools/execute.mjs` 的非字面动态 import ×1（该档自述不入闸）。「无悬空 import」从此有机器面支撑，不再只靠文本搜。

## §6 验证与收口（父代理）

### 评审结论（轮次 1）

`VERDICT: pass` · 计数 🔴 0 ∥ 🟡 2 ∥ 🔵 1，零阻断。完整表在 §3。

**评审 #1（🟡）已补**：它说验证面弱于读感——`check-syntax.mjs` 逐档跑 `node --check`、不解析 import，三档冒烟只盖三档。属实。收口前补跑 `scripts/check-pack.mjs thincoder-core`，读数是 缺口 0 ∥ 越界 0 ∥ 根集 127/127 ∥ import 1803（相对 1423），exit 0，见 §5 末段。

**评审 #2（🟡）移交未修**：`memory/file-list.mjs` 的 `listProjectFiles` git 支把 `git ls-files` 失败吞成空清单（`catch { /* ls-files failed */ }` 后 `return finish()`，无 `logEvent`、无标志位），与同档自述纪律「capped trees are logged, never silently indexed-partial」及 `file-walk.mjs`「reported as `truncated`, never silently dropped」相左；`ls-files` 超时（15000ms）或超 `maxBuffer` 正落在这个静默洞里，读者会把「列不出来」读成「该项目没有可索引文件」。属既存码、非本批引入，本批未碰该档。报用户裁定。

**评审 #3（🔵）移交未修**：`test/run.mjs` 的 `walk("test")` 无条件执行，`readdirSync` 在目录缺失时抛 ENOENT，读者看到 Node 堆栈而不是该档自备的 `fail(...)` 文案。当前 `thincoder-core/test/` 在盘，属假想面。风格级，报用户裁定。

### 评审报的正面读数（已对账）

两档确已不在盘（`**/index-{discover,bin}.mjs` 零命中，`D:/teamcode` 下唯一命中是 `.wt-head-probe/` 探针副本、已声明排除）∥ `package.json` 的 `files` 含 `*.mjs`，删除面自动退出打包集 ∥ `skip-dirs.mjs` 头注时点明确、语义未改 ∥ 状态档零悬空指针（`docs/**/*.md` 搜两档名只命中批档自身）∥ 核仓测试口径与 `TESTING.md` 一致。

主代理另独立核实一条：`docs/` 下全部 `.md`（含设计档）搜 `index-discover ∥ index-bin` **零命中**（过程档除外）——评审 #3 标该项「未穷尽」，现已穷尽，无状态档需要随之改。

### 验证总账

| 面 | 读数 |
|---|---|
| 语法闸 | `373 file(s) OK` |
| 闭包断言（评审 #1 补） | 缺口 0 ∥ 越界 0 ∥ 根集 127/127 ∥ import 1803 |
| 活档 import 冒烟 | 三档全成功 ∥ `SKIP_DIRS.size = 42` |
| 残留 import 扫描 | `from "...index-(discover∥bin)"` 全仓零命中 |
| CLI 入口 | 两个入口 `node --check` 均 exit 0 |
| 跨仓 | `thincoder.com` 零命中 |

### 本批未做 / 待裁

- **`.wt-head-probe/` 下两档副本未碰**：`git worktree list` 未列出它，不是注册工作树，属探针快照。未授权，不自行处置。
- **评审 #2 ∥ #3 未修**：一属既存码协同项（`ls-files` 静默失败吞成空清单），一属风格级假想面。两条都在本批改动面之外，报用户裁定而非自行扩范围。
