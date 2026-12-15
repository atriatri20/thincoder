# Changelog（@thincoder/render-core）

All notable changes to the render core package are documented here.
Format: Keep a Changelog · 中文 · 号在发布时定（CalVer——见 `docs/RELEASE.md` §4）。

## [0.12.4] — 2026-12-15

### Added

- **`work-mode.mjs` — 工作模式值域的 browser 面单源**：五档 `WORK_MODES`（tiny ∥ normal ∥ engineering ∥ tangping ∥ naked）+ 旧值读取别名归一；三端（桌面 ∥ VSC ∥ server）一律 import 本件，与核 `config-migrate.mjs` 由 parity 测试锁死不漂移（#263）。

### Changed

- **`composer/controls.mjs` 改走值域单源**：模式控件与校验改用 `WORK_MODES`，端侧不再各抄数组；加档自动入表。