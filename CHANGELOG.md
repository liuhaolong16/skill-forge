# 变更日志

本文件遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)；版本号遵循语义化版本。

## [Unreleased]

## [1.3.1] - 2026-12-01

### Added
- **把「判据根错」事故写进技能本体**：`SKILL.md` §6 增加「先确认平台事实，再写判据」硬规则；`references/06` 新增「零、判据根错」一节，记录本技能自己打错包的完整三层根因（判据来源 / 门实现 / 第二把尺）与四条结论性规则。
- `pack.mjs` 导出 `assertFlatLayout(names)` 并可被测试调用；新增 `test/layout.test.mjs`（5 条）：
  - flat 合法条目通过；`skill-forge/SKILL.md` 必须抛错；出现未允许顶层目录必须抛错；
  - `platform: workbuddy` 下多余 frontmatter 键判 **FAIL**；`generic` 下不拦（白名单差异被测试固定）。
- 测试 21 → **26**。

### Changed
- 商店包内的 `references/06` 同步带上该事故记录，买家拿到包也看得到「门全绿但平台拒」是怎么发生的。

## [1.3.0] - 2026-11-30

### Changed
- **商店包改为平台要求的 flat 布局**：zip 第一层直接是 `SKILL.md`，不再有 `skill-forge/` 顶层目录。依据《WorkBuddy 技能规范》§2.4 原文「zip 第一层必须直接是 SKILL.md，不得多套一层目录；错误示例 `commission-calc-toolkit/SKILL.md`」。
- 商店包只收平台目录树允许的内容：`SKILL.md` + `references/` + `scripts/` + `templates/`；README / CHANGELOG / LICENSE / PROVENANCE / package.json / evals.json / config / contracts / bin / test 一律不进包。规则源码重映射到 `scripts/rules/`（拍平为 `scripts/rules__*.mjs`），保证包内 `lint` 与 `self-test` 仍能加载全部判据。
- `skill-lint` 增加 `scripts/rules__*.mjs` 兜底加载；工具版本在无 `package.json` 时回落到 `SKILL.md` 的 `version`（商店包可独立运行）。
- `L2` 白名单按平台收紧：`platform: workbuddy` 时只允许 8 必填 + `allowed-tools`/`examples_zh`/`examples_en`（+2 个社区字段），多余键判 **FAIL**；其他平台仍为 warn。
- `SKILL.md` 移除 frontmatter 的 `license` 键（平台只认上述字段），许可声明移入正文。

### Fixed
- **根因**：此前默认沿用「单顶层目录」布局（绘卷线的经验），未核对 WorkBuddy 现行规范 → 打出来的包会被平台解析拒。属「判据根错」：拿别线经验当平台事实。
- `MANIFEST.sha256` 不再被写进 zip；`SKILL.md` 显式排在 zip 第一条，不依赖字母序。

### Added
- 测试 19 → **21**：新增「商店 zip 是 flat：第一层 SKILL.md 且只含允许目录」与「single-top 布局仍可用」两条契约测试。

## [1.2.0] - 2026-11-30

### Added
- **R1 蒸馏样本库**：`references/samples/01-domain-go-live/`——源材料（节选 + 来源与许可）→ 594 字骨架 → 100 行技能 → 取舍清单 → 真实 lint 证据（ok=true / 0 fail），并附 `references/samples/INDEX.md`（含新增样本的 4 步法）。
- `test/samples.test.mjs`：遍历样本，断言骨架 ≤600 字、物化后 lint PASS、主文件 ≤300 行、证据 JSON 为真结果。测试 15 → **19**。
- 路线图 R1 标记为「已建（1.2.0）」；README/SKILL.md 增加样本入口。

## [1.1.4] - 2026-11-30

### Added
- `references/02-价值筛选.md` 增「外部佐证」段：引用 arXiv:2608.08453（13.8 万份 SKILL.md 的实证观察：约 52.3% 简介没说清何时用、约 1/3 正文塞满示例），说明 L1/L2/L3 判据不是拍脑袋；标注为 L2 证据、不作硬阈值。

## [1.1.3] - 2026-11-30

### Changed
- `references/07-路线图.md`：R8 现状改为「部分」（模板雏形 + 审核答复备料）；新增 R9（SARIF 输出）与 R10（危险命令扫描）两项**延后项**，各自写明触发条件；补「延后≠砍掉」说明。

## [1.1.2] - 2026-11-30

### Added
- 4 条**负控**（判据先证能红）：`validate` 对不合法 evals 必判红、`init` 拒绝写非空目录（`--force` 才写且不删已有文件）、`version --check` 版本不一致必 exit 1、`--strict` 让 warn 也失败。测试从 11 → **15**。

## [1.1.1] - 2026-11-30

### Fixed
- 测试在 Linux/CI 上不可移植：临时目录默认写 `D:/DeepSeek/_tmp`（Linux 下变成仓库内相对路径），`version --bump` 用例的 `cpSync(ROOT → ROOT)` 递归爆炸 `ENAMETOOLONG`。改为 **Windows 落 D 盘、其他平台用 `os.tmpdir()`**，并断言临时目录不得位于仓库内；`self-test` 同步修正。

## [1.1.0] - 2026-11-30

### Added
- `init`：从模板起一个**能直接过 lint** 的技能骨架（SKILL.md / references/INDEX / evals.json / .gitignore）。
- `doctor`：环境与仓库自检（node 版本、关键文件、契约可解析、版本一致、git/gh/npm 登录态），critical 才红。
- `validate`：零依赖 JSON Schema 子集校验器，`--all` 校验 evals 与三份契约。
- `lint --json-out <file>`：直接写 UTF-8 无 BOM 报告（PowerShell `>` 会写成 UTF-16LE，JSON.parse 读不了）。
- 规则 L1 增加**读取成本预算**（`maxChars`，默认 12000 字，超出 warn）。
- 报告新增 `score`（100 − 10×fail − 3×warn，下限 0），JSON 契约同步为可选字段。
- 规则 L2 对齐 Agent Skills 规范：`name` ≤64 字符、首尾不得为连字符；非白名单 frontmatter 键给 warn（`frontmatterAllow` 可配）。
- 测试：`test/commands.test.mjs` 7 条（init→lint、json-out→契约、rules-dir 判红、version bump、pack 选项、zip 中文往返、doctor）。
- CI 增加契约校验、doctor、`npm test`、init 冒烟。

### Fixed
- 商店包内规则加载失败：拍平后规则文件被改名成 `builtin__` 前缀（原先是 `rules/builtin/` 下的一层子目录），而加载器只找那个子目录 —— 结果是**包内 selftest 零规则也能「全绿」**。改为从 `rules/` 递归加载，并新增「打包产物自检」测试（在产物里跑 self-test + lint）。
- 商店包输出目录改为 `dist/skill-forge`（与 `name` 对齐，包内 lint 才能过目录名一致性）。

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
