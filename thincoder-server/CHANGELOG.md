# Changelog（@thincoder/server）

All notable changes to the Thincoder Server are documented here.
Format: Keep a Changelog · 中文 · 号在发布时定（CalVer——见 `docs/RELEASE.md` §4；server 独立号段，月内计数）。

## [0.12.2] — 2026-12-15

### Changed

- **`/naked` 描述文案随核白名单收正**：三件工具（`bash` ∥ `read_image` ∥ `websearch`，中英双语）。
- **依赖声明收正**：`@thincoder/core ^0.12.5` ∥ `@thincoder/render-core ^0.12.5`（随本轮核与渲染核发行）。

## [0.12.1] — 2026-12-14

首个 npm 公开发布（`@thincoder/server`）。

- **内部 token 网关**：OpenAI 兼容面 ∥ 计量 ∥ 配额 ∥ 管理控制台。
- **配置档可选化**：无 `--config` 时读 `<cwd>/config.json`；缺省态保存路径点名（ops/OPS.md §1）。
