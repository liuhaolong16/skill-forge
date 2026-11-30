# 来源与许可（PROVENANCE）

本仓 MIT。这里记录**借鉴了什么、没抄什么**，避免后续版本把别人的原文当自己的。

## 一、直接来源（用户提供的材料）

| 材料 | 性质 | 用法 |
|---|---|---|
| 《Skill 为什么越写越蠢（逐帧核对版）》笔记 | L3 级二手整理（视频逐帧 + OCR 转述） | 两窗口蒸馏、价值筛选、三步脱水、反模式；数字（500 行 / 2.5 万 token / 1% 配额 / SkillsBench）按材料口径引用，标注为待复核 |
| 《WorkBuddy 技能规范与商城条款对照资料》 | L1/L2 混合（作者已分级） | 8 必填、触发词、examples ≤3、12 层检索面、合规分档 |
| 《腾讯云 WorkBuddy 开放平台开发者服务协议》原文 | L1 | 20 个工作日停服通知、标识义务、注入条款 |
| 本项目《经验手册》 | 自产（基于实测） | 结构门≠内容门、拍平与文档同表改写、判据根对准包、常见假红 |

## 二、只吸收结构、未复制原文的开源参考

| 仓库 | 借鉴的机制 | 明确没有 |
|---|---|---|
| [anthropics/skills](https://github.com/anthropics/skills)（`skills/skill-creator`） | 分层：瘦主文件 + 深 `references/` + `agents/`（grading / blind compare / post-hoc analyze）+ `scripts/` + `evals` 概念 | 未复制其 SKILL.md、agents 提示词、schemas 文本；本仓的 lint/pack/version 均为自写 |
| [tw93/Waza](https://github.com/tw93/Waza) | 「把工程习惯做成可执行技能」的定位 | 未复制条目 |
| [OthmanAdi/planning-with-files](https://github.com/OthmanAdi/planning-with-files) | 「技能 = 状态机 + 文件账本」的思路 | 未复制实现 |
| awesome-claude-skills / awesome-agent-skills 等清单 | 用于判断「哪些主题已饱和、哪些是空白」 | 未复制内容 |

## 三、本仓自写部分

- `scripts/zip.mjs`：按 PKWARE APPNOTE 的公开格式自写的最小 zip writer（store/deflate、UTF-8 flag、中央目录 + EOCD），非拷贝。
- `scripts/skill-lint.mjs`、`pack.mjs`、`version.mjs`、`self-test.mjs`、`rules/builtin/*`：自写。
- `SKILL.md` 与 `references/`：自写；其中的判据阈值来自本仓实测与材料转述，分级标注。

## 四、素材与商标

- 文中的产品名（如 Claude、WorkBuddy、Seedance 等）仅用于说明兼容或对比，不表示关联或背书。
- 若后续引入第三方样例文本，必须在此登记来源与许可，并在 `references/` 标注「示例，不可直接复用」。
