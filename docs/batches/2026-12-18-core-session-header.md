# 2026-12-18 · core-session-header
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-18 · 来源 = 用户 2026-12-18「我需要所有的调用的header里都加上。」。
> 台账 = #320「core-session-header」（PROVIDER · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-18
- **自动推进**：未授权 · 本批尚无批级授权
批起 sha = a3d42576e6ad28cffdda733804ebceba093c8840
- **本批条目**：用户 2026-12-18「我需要所有的调用的header里都加上。」→ 给 core→provider 的**每个**请求的 header 加上 `x-session-id`（值 = 本进程会话实例 id，`getSessionId()`）。承接上一问：当前 core 只在 opencode-go / opencode-go-anthropic 两个预设里声明了 `x-opencode-session: thincoder-${sessionId}`，其余渠道不带任何会话头。
- **关键判据（已读）**：`thincoder-core/client-identity.mjs` 的 `withUserAgent(headers)` 是全部装配点的唯一入口——解析 `providers[].headers` 值里的 `${sessionId}` 模板（每次请求现取 `getSessionId()`）、删任何大小写 `user-agent` 键、写 `User-Agent: ThinCoder/<surface>/<version>`；各 transport（`provider/core.mjs`、`provider/anthropic.mjs`、`provider/google.mjs`、`provider/responses.mjs`、`provider/list-models.mjs`、`generate-title.mjs`、`embedding.mjs`）都 `{ ...withUserAgent(provider.headers), ...内置协议头 }`。全仓 grep `x-session-id` 零命中。
- **授权口径**：用户已直接下「都加上」这一动作；范围 = 全部 core 的 provider 请求通路（chat ∥ Responses ∥ Anthropic ∥ Google ∥ 标题 ∥ 模型清单 ∥ embedding）。
- **库外 = 已查**：B 类：无外部面（`x-session-id` 是用户指定的头名，无外部规范要核）。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

**目的与代价链**：core 调 provider 的请求现在只有 `User-Agent` 产品标识，带不出「这是哪一次进程会话」。opencode-go 预设靠渠道声明的 `x-opencode-session` 模板才有会话头，其它渠道没有。改在 `withUserAgent` 里统一写 `x-session-id`：一处改动覆盖所有通路，不用每个 transport 各加一遍，也不依赖渠道有没有声明模板。代价 = 每个请求多一个头（值每次请求现取，不冻结）。

**本批条目**：
1. `thincoder-core/client-identity.mjs`：新增常量 `SESSION_HEADER = "x-session-id"`；`withUserAgent` 在写完 `User-Agent` 后，先删任何大小写变体的同名键，再写 `x-session-id: getSessionId()`（渠道配置盖不掉，与 `user-agent` 同法）；文件头注同步。
2. 文档：`docs/core/requirements/PROVIDER.md` §5 请求头、`docs/core/design/PROVIDER.md` §8 请求头各补一条。
3. 批内单测（临时，用完删）：`withUserAgent({})` → `x-session-id === getSessionId()`；渠道写 `X-Session-ID` 变体被删并写本值；`${sessionId}` 模板解析照旧。
4. 回归：`test/integration/opencode-session-header.test.mjs` 照跑（它只看 `x-opencode-session`，不受影响）。

**机制设计**：唯一入口 `withUserAgent`——`out` 已是拷贝；先按现有方式删 `user-agent` 变体并写 `User-Agent`，接着按同样顺序删 `x-session-id` 大小写变体、写 `getSessionId()`。内置协议头（`Authorization` ∥ `x-api-key` ∥ `anthropic-version` ∥ `Content-Type`）在展开后叠上、不含该头，不会覆盖。

**受影响文件（机读清单）**

| 档 | 分拆方案 |
|---|---|
| thincoder-core/client-identity.mjs | — |

**验收对照**：单测三态（空头 → 带 `x-session-id` 且等于 `getSessionId()`；渠道写变体 → 只剩本值；模板 `${sessionId}` 照旧）；`node --test test/integration/opencode-session-header.test.mjs` 通过；`doc_check` gate PASS。

**关键决策**：放 `withUserAgent` 而不是各 transport——单源，全部装配点已统一走它（与 `user-agent` 同一位置、同一防护写法）。

**上抛项**：无。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔵 | New | docs/core/requirements/PROVIDER.md §5「请求头」·「未声明该模板不新增头」 |
| 2 | 🔵 | New | docs/core/design/PROVIDER.md §8「请求头」·「该装配覆盖当前 chat、Responses、Anthropic、Google、标题和模型清单等通路。」 |

VERDICT: pass
计数：🔴 0 · 🟡 0 · 🔵 2

## §4 用户批准（主 agent）

- 用户 2026-12-18「我需要所有的调用的header里都加上。」——直接下动作，范围明确（所有 core→provider 调用）。收尾时又问「x-session-id 对每个会话来说是固定的吧？」（已答：进程会话内固定、跨进程新值，不按对话槽分）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



- `thincoder-core/client-identity.mjs`：新增常量 `SESSION_HEADER = "x-session-id"`；`withUserAgent` 在写完 `User-Agent` 后先删任何大小写变体的 `x-session-id` 键、再写 `getSessionId()`（渠道配置盖不掉）；文件头注与 JSDoc 同步。
- `docs/core/requirements/PROVIDER.md` §5 请求头：加一条 x-session-id（所有模型请求都带、每次请求现取、渠道不可覆盖）；给 `${sessionId}` 那句加范围限定（只管渠道定制头）。
- `docs/core/design/PROVIDER.md` §8 请求头：加 `withUserAgent` 写 `x-session-id` 一段；通路列举补上 embedding。
- 批内单测（临时，已删）：`test/session-header.unit.test.mjs` 三条——空头 → `x-session-id == getSessionId()`；写了 `X-Session-ID` 变体后只剩一条且为本值；`${sessionId}` 模板照旧。
- 评审 1 轮 pass（2 条可选 🔵 已采纳，只改文档）；改动只落在 `client-identity.mjs` 一处（所有 transport 都经它）。

## §6 验证与收口（父代理）

- `node --test test/session-header.unit.test.mjs test/integration/opencode-session-header.test.mjs` → 5 pass / 0 fail（2 集成 + 3 单测）。
- `doc_check` gate PASS；代码评审 pass。
- 未跑全量集成。
