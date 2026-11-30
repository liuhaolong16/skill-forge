# 变更日志

本文件遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)；版本号遵循语义化版本。

## [Unreleased]

## [1.0.0] - 2026-11-30

### Added
- `SKILL.md`：两窗口蒸馏协议、价值筛选四问、三步脱水 + 四写法、商业化包装、十一门速查、迭代扩展点。
- `scripts/skill-lint.mjs` + `rules/builtin/`：7 条可失败判据（行数 / 元数据 / 反模式 / 引用闭包 / 秘密 / 占位残留 / 评估集），规则插件化，可 `--rules-dir` 追加。
- `scripts/pack.mjs` + `scripts/zip.mjs`：零依赖打包，深层路径拍平（深度 ≤2）、文档同表改写、`MANIFEST.sha256`、回读校验。
- `scripts/version.mjs`：`package.json` 单一真源，同步 `SKILL.md` 与 `CHANGELOG`；`--check` 供 CI。
- `scripts/self-test.mjs`：7 条负控 + 1 正控（判据必须能红）。
- `templates/`：SKILL.md / listing / evals 三份模板。
- `contracts/`：lint 报告、打包清单、评估集三份 JSON Schema（`schemaVersion: 1`）。
- `references/07-路线图.md`：R1–R8 扩展位。
- `PLATFORM-DELIVERY.md`、`PROVENANCE.md`、`审核答复备料-1.0.0.md`。

### Notes
- 零运行时依赖；Node ≥18。
- 官方 `anthropics/skills` 只作结构参考（references 分层、盲评三角色、evals 思路），未复制原文。

## [0.0.0] - 2026-11-30

### Added
- 仓库初始化。
