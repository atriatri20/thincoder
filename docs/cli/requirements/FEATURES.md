# CLI 功能全览 · 需求

> 机制由各 core/CLI 专题设计档负责；本清单只登记当前能力，不复制实现细节。

## 1. 工具面

- 文件：read/write/edit/insert_after/hashline_edit/apply_patch/delete/file_ops/read_image。
- 质量：lint/lsp/verify/execute。
- 视觉：screen_capture（拍本地屏幕直返图；与 read_image 同按多模态能力装配）。
  - 桌面控制：desktop_control（把光标移到物理像素坐标并点击/滚轮，或从一点拖到另一点，或打字/发键/组合键/提窗口，操作任意 GUI；可选 `verify:true` 动作后自动附一张全屏回读图；仅 Windows，与 screen_capture 同按多模态能力装配）。
- Shell 与搜索：bash/glob/grep/ls/tree/websearch/fetch。
- 代码理解：repo_graph/code_search/doc_search。
- 记忆与配置：memory/settings。
- Agent：task/plan/goal/subagent/timer/advisor/eng/question/skill/read_history/recent_changes/batch/consult_start/consult_stop/peer_instances。
- 版本控制：git 与 checkpoint。

- apply_patch 在 hunk 阶段全预检，写盘阶段失败按真实已提交文件报告，不承诺跨文件回滚。
- read_image 仅对当前多模态能力装配；可经 `sshId` + `remotePath` 一步取会话主机上的图（先拉到本地暂存点再按同一条读图路径返回）。
- screen_capture 同按多模态能力装配；拍本地屏幕（或 region）直返图（Windows 支在图上画光标）——ssh 远端 TUI 的画面画在本地终端，两种调试场景都是本地屏捕。
- desktop_control 同门装配——坐标读自 screen_capture 的图，看不到图就无从定位；仅 Windows（鼠标 user32 SetCursorPos + mouse_event；`drag` 走 SendInput 绝对坐标移动——SetCursorPos 生成的移动 Win11 画图不认；键盘 SendInput，打字走 KEYEVENTF_UNICODE 免键盘布局，换行按 Enter 键发 ∥ \r\n 折一个，每个换行带 10ms settle），点击与打字都不可撤销，审批闸按用户裁定本批不接（安全后研）。
- desktop_control 带可选 `verify:true`：动作成功后复用 screen_capture 拍一张全屏回读图附进同一回执（一个调用拿到动作回执与画面变化），不带时回执仍是纯文本行；回读失败不改判动作成败。
- focus 标题先精确匹配、失配时降级标题子串匹配（多处命中即 AMBIGUOUS 拒）；focus 解析出的窗口（HWND + class）由后续键盘动作在发键的那一次调用内重附（焦点链，不跨调用；鼠标点击族更新焦点目标），发键回执（type ∥ key ∥ hotkey）带 `foreground` 前后诊断（`⚠ focus drift` = 字可能打给了别的窗口）。

## 2. Slash 命令

当前命令由 `thincoder-cli/src/tui/slash-commands.mjs` 注册，包括：

 - Agent：plan/auto/eng/tiny/normal/tangping/naked/advisor/model/submodel/goal/timers/think。
- Session：new/session/rename/clear/copy/fold/undo。
- Project：init/skills/mcp/reindex/extract。
- System：shell/upgrade/config/team/restore/exit/help。

别名以同一注册表为准。模型选择、子模型、MCP、团队、配置和删除流程遵循各自专题设计。

## 3. 终端与会话

TUI 提供 ANSI 增量渲染、流式文本/思考、权限审批、busy 输入队列、中断注入、文本/图片粘贴、picker、工具区块和会话恢复。

会话按 cwd 隔离并持久化 history 与当前状态；checkpoint 可恢复；模型适配由 core provider/specs 负责。

## 4. 对外文档契约

README、USAGE、补全和用户可见提示所列命令、旗标、配置键、格式和环境变量必须指向实装可达面。

能力已存在时修文档；能力缺失时须走需求变更，不能用删实现或编造文档掩盖。发布历史不属于当前能力清单。

## 5. 护栏

- 路径按当前信任模型与审批门。
- bash 不靠文本黑名单，审批和快照是实际防线。
- verify 声明、外部内容隔离、视觉门、限速与输出上限遵循 core。
- 崩溃取证见 CRASH-REPORTS。
- 磁盘根下默认会话入口按当前硬门拒绝，信息与维护命令按 CLI-ENTRY 放行；无强开旗。
