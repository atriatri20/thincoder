# ThinCoder 能力定位评估

> 日期：2026-12-13。本文是诊断报告，不是当前产品或机制规范。
> 范围：以仓内实读证据（manifest、`repo_graph` 全景、需求档、自带 bench 报告）对照主流 code agent（Claude Code、Codex CLI、Cursor、OpenCode/Aider 系）的公开资料做形态与机制层面的定位，不是能力跑分的对比。

## 1. 总体结论

以「工程治理 + 上下文纪律」立身的开源 harness 里的第一梯队；治理维度是主流产品没有同构物的领先项；模型性能上限、生态、内核级沙箱、公开评测四项落后于 Claude Code / Codex。综合定位：**治理领先的中型挑战者**，不是能力全面对标者。

三条支撑：

- 它最强的两处（流程治理、上下文工程）恰好是主流产品最弱的两处——Claude Code 的 plan mode 是一次性的，没有批次账、评审收敛链、文档机检闸；缓存命中率也没有被当作回归指标管。
- 它最弱的四处（性能上限、生态、沙箱、评测）都指向同一个根因：单人/小团队项目、`phase: initial-dev`、无社区无生态无公开评测。这是投入规模差，不是架构缺陷。
- 设计假设与主流不同：主流在赌「模型越来越强，harness 越来越薄」；thincoder 明确为轻量/国产模型做厚 harness 兜底。这条路线若成立，治理厚度就是护城河；若模型持续变强，这套纪律的边际收益会缩——这是它最大的战略不确定性。

## 2. 总量刻度

1098 源码档 ∥ 154 测试档 ∥ 422 份权威文档，五端一 runtime（core ∥ cli ∥ vscode ∥ desktop ∥ server）+ 自带 bench 套件。尺 = `repo_graph(action="overview")` 实读，2026-12-13，证据面见 §4。开源 harness 里属重型体量——比 OpenCode/Aider 重一个量级，功能面与 Claude Code 同量级。

## 3. 分维度对照

| 维度 | 定位 | 说明 |
|---|---|---|
| 工具面广度 | 持平第一梯队 | 检索（read/grep/lsp/code_search/repo_graph）、编辑族、bash 异步+进程树、git 全子命令、browser、ssh 长命会话、多后端搜索、goal mode——逐项清单见 `core/requirements/TOOLS.md`，与 Claude Code 基本同构；ssh 与 browser 是 Claude Code 要靠 MCP 补的面 |
| 上下文工程 | 领先项 | 五段装配 + 「旧轮字节一条不动」的前缀纪律，有实测回归对账（#IKY0NZ 命中率回归与修复）；规划步整套围绕 KV 前缀构造。主流产品对缓存命中率不公开、不回归对账 |
| 流程治理 | 独一档，市面无同构物 | 批档六段 + 台账六状态 + advisor 评审收敛 + 工程模式设计令牌链 + doc-check 机检闸 + goal mode 独立裁判自动续跑。Claude Code 只有 plan mode + subagents |
| 知识图谱 | 领先一档 | `repo_graph` 跨代码+文档建图、调用方/影响面/必读包一次取齐；「文档层与代码层同图」在主流产品里没有对位物 |
| 多端形态 | 持平偏宽 | CLI ∥ VS Code ∥ 桌面 ∥ 团队 server + ACP；IDE 内联编辑/补全体验远不及 Cursor |
| 模型开放性 | 优势项 | provider 无关（DeepSeek 系实测过），Claude Code 锁 Anthropic、Codex 锁 OpenAI；规划步纪律就是为轻量模型 + 强 harness 兜底设计的 |
| 沙箱安全 | 落后项 | Codex 是 OS 内核级沙箱（sandbox mode × approval policy 两轴）；thincoder 是应用层审批闸 + 写门，无内核级隔离 |
| 评测背书 | 落后项 | 主流有公开 SWE-bench / Terminal-Bench 类成绩可比；thincoder 只有自带 bench（toolcall 探针在轻量模型上首调命中 64.3%–78.6%，n=3，不构成统计显著性），是好的内部测量面，拿不出可对标的公开跑分 |
| 生态 | 明显落后项 | Claude Code 有 skills/hooks/plugins 生态与社区市场；thincoder 有 MCP 接入但无扩展生态、无社区体量 |
| 云侧执行 | 落后项 | Codex 有云端任务 + GitHub review 集成；thincoder 有后台任务/异步子代理，无云执行面 |

## 4. 仓内证据面

- 文档规模与板块分布：`repo_graph(action="overview")` 实读（2026-12-13）。
- 工具面能力清单：`core/requirements/TOOLS.md`（含 goal mode 段）。
- 前缀纪律与命中率回归对账：`context-push.mjs` 档内注记（Gitee #IKY0NZ 修复段）。
- 规划步机制：`core/design/AGENT-LOOP.md` §7.3–§7.4。
- bench 读数：`bench/results/2026-09-25-toolcall-baseline.md`（报告自带「绝对值不可外推」声明）。
- 项目阶段与文档层声明：`PROJECT-MANIFEST.json`（`phase: initial-dev`）。

## 5. 仓外口径与未核实项

- 仓外对照全部来自 2025–2026 年对比类文章与厂商公开页，属二手资料；其中数字级断言（跑分、免费额度、命中率）未核到一手来源，标 `unverified（二手对比文）`。
- thincoder 与主流产品没有做过同题实跑对照（无双方跑同一 benchmark 的记录）；本文是形态与机制层面的对比。

## 6. 把评估做实的下一步

挑一个双方都跑的公开 benchmark（如 SWE-bench verified，或一个小型同题集），做一次 thincoder vs Claude Code / Codex 的同题实跑，替换第 3 节中依赖二手资料的格子。