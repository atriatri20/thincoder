# Desktop 界面与视觉 · 设计

> 需求 = `docs/desktop/requirements/UI.md`。
> 相邻设计档：`docs/render-core/design/RENDER-CORE.md` 的视觉/构件与 CLI 状态行。对齐 = 同核件、桌面布局。
> 勘察证据：已读布局、状态段、卡片、主题与空态。相关 = 当前桌面 UI。

## 1. 布局与状态

主区为会话控制和对话流，右侧活动池可折叠并记忆宽度，底部状态行跨列。

状态行由当前段集构成，数据来自 flags、tasks、usage、turns、timers、ledger、queue、team 和位标。状态词使用当前闭集；无有效读数不渲染。

输入区上方提示带的行序为待发送块、降级、失败、provider 态。provider 态为 `fallback`（有渠道、有 key、无 `defaultModel`）且非 invalid 类时出提示行；该行**附动作钮「选择默认模型」**，与 VSC `provider-banner` 的 `banner.chooseDefaultModel` 同钮同语义——点击只开**会话级模型菜单**（与 `/model` 斜径同一个 `openModelMenu` 出口），选定写会话槽，不写回 `defaultModel`（2026-11-30 裁定）。`ok` 与 invalid 类零行。

推理下拉的档位集由 `renderer/model-rows.mjs` 的 `modelRowOf` 从主侧投影（`{ thinkOff, effortEnum }`）派生：可关 ⇒ 出「关闭」；可关 ∧ 除关闭外无档 ⇒ 最前面补中性档 `""`（显示「推理」——未设 effort ＝ 服务端默认，不是关闭）；有枚举 ⇒ 枚举照列。没有中性档那一支时，`qwen4-35b-a3b` 这类无档位枚举的模型只剩「关闭」一项，用户能关不能开（台账 #184）。

## 2. 对话与卡片

flow 使用 data-state/data-blocks/data-hidden/data-following 描述状态。块包括 user/assistant/reasoning/tool/error/subagent，正文由 render-core Markdown/构件呈现。

审批、提问、task、goal、digest 等使用各自锚和 promptId/记录，卡退场由真实回执或终局事件决定。

空态按 no-project/no-session/no-message 给实际入口，输入禁用仍由活动会话决定。

## 3. 视觉与主题

颜色和构件值优先 render-core；桌面 CSS 负责布局、状态栏、活动池和宿主差。

theme.mjs 是 data-theme 单写者，支持 system/light/dark 并持久化。排版使用当前统一变量，Markdown 修饰保留语义。

## 4. 验证

验证段数据、块序、卡片键盘操作、空态、主题恢复、宽度和真机视觉。

## 5. 当前视觉面

`theme.css` 统一提供系统 UI 字体、14px 字号、1.5 行高、10px 基础圆角、表面层级、阴影与 focus ring；代码和工具输出继续使用 `--mono`。亮暗仍由 `light-dark()` 与 `data-theme` 决定，主题存储键不变。

`chrome.css` 保留两列栅格、右栏拖宽和状态行数据面，只调整表面、间距与层次。窄窗下右栏仍保留，但其用户拖宽值受视口比例上限约束；输入控件允许换行，避免模型与发送钮被裁出面板。`chat.css` 的 `contain`、`chat-composer.css` 的端侧覆盖、`session-list.css` 与 `settings.css` 均只改视觉；审批、错误、提问和流式状态继续由既有类与数据属性表达。

本批减少动画偏好直接停用装饰性动画与过渡，不只缩短无限动画周期，不改变状态机。Send 文字随主题取高对比色：亮色底用白字，暗色浅紫底用深色字。真机验收仍需覆盖亮/暗/系统三态、窄窗、长消息、工具卡、设置与首启；样式机检不代替视觉走查。
