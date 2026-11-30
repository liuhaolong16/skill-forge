---
name: skill-forge
display_name: 技能开发 · 技能蒸馏制作及商业化包装
display_name_en: "Skill Forge · Distill, Build & Commercialize Agent Skills"
description: 当用户要把一份资料、一套做法或一个能力做成技能，要判断某个技能该不该做、为什么越写越蠢、要把它删繁就简，或要把技能做到产品级/工业级、能上架能售卖能开源分发、要给技能排版本与迭代时使用。不适用于纯问答、单纯写文档、没有真实经验可蒸馏却硬要造技能的场景。
description_zh: "把资料或能力蒸馏成技能：先做价值筛选与两窗口蒸馏，再按三步脱水写成瘦技能，最后按商品规范包装、过十一门、打包发版。零依赖，附可失败判据与迭代接口。"
description_en: "Turn a document, a workflow, or a capability into a product-grade agent skill: value screening, two-window distillation, three-step dehydration, commercial packaging, release gates and a version line. Zero dependencies."
version: 1.3.1
author: "liuhaolong16"
examples_zh:
  - "把这份 3 万字的运营手册做成一个技能，别写成大而全"
  - "我这个技能越写越蠢，帮我查为什么、再砍到 300 行以内"
  - "把这个技能做到能上架售卖：元数据、文案、打包、门禁一条龙"
examples_en:
  - "Distill this 30k-word operations manual into one lean skill"
  - "My skill got dumber over time — diagnose it and cut it to under 300 lines"
  - "Take this skill to sellable: metadata, listing copy, packaging, gates"
allowed-tools: Bash,Read,Write,Glob,Grep
---

# 技能开发 · 技能蒸馏制作及商业化包装

> 一句话：**技能只值「模型不知道的那部分」**；其余每多写一个字，都是在给模型的归纳头递抄写样本。
> 许可：MIT（详见仓库 LICENSE；平台 frontmatter 只允许 8 必填 + 3 可选键，许可声明放正文）。

## 0. 什么时候用 / 不用

**用**：把资料/流程/踩坑记录做成技能；诊断「技能越写越蠢」；把技能删繁就简；把技能做到能上架、能卖、能开源分发；给技能排版本与迁移。
**不用**：一次性问答；单纯写文档/报告；没有真实经验（私规、新语法、踩坑、天花板案例）却要凭空造技能——这种情况直接劝退，别做。

## 1. 三条机制（为什么不能照抄原文）

1. **留上下文里就一定参与计算**：把原文整段留在窗口里让它「写成技能」，产出必然是换皮——结构、句长、每句意思一一对应，只换近义词。
2. **归纳头找「上次出现在哪、后面接什么」**：模型天生倾向照抄；你越给样本，它抄得越稳。
3. **多轮会累积污染**：第一轮急着下判断，之后被自己早期回答带着走；拆成多轮比一次说清平均更差（材料实测口径，L3 级证据）。

推论：**蒸馏必须物理隔离**，见 §2。

## 2. 两窗口蒸馏协议（本技能的第一硬规则）

- **窗口 A（只提炼，不写正文）**：读原始材料，产出 ≤600 字「能力骨架」：
  - 能力边界（做什么 / 不做什么）
  - 判断规则（if→then，含阈值与例外）
  - 真实踩坑（现象 → 根因 → 修法）
  - 交付物清单（用户最终拿到什么）
  - 一句话触发场景（用户会怎么说）
- **窗口 B（干净上下文）**：只贴骨架，从零写 SKILL.md；**不得把原文再贴回来**。
- 需要细节时才建 `references/`：原文只进 references，主文件只放索引与决策。

## 3. 价值筛选四问（四问全否 → 不做）

1. 这条知识**模型本来就知道**吗？（是 → 砍）
2. 是**私有规范 / 新语法 / 只有实测才知道的坑**吗？
3. 能不能**脚本化**成确定性检查（比写十句"必须"更可靠）？
4. 有没有**天花板案例**（模型没见过的新东西）值得留全文？

只有 2、3、4 至少一项为「是」，才值得做成技能；否则写一份笔记就够。

## 4. 三步脱水 + 四写法

**三步脱水**
1. **列清单并标矛盾**：把所有规则编号；同一条前后冲突的当场标出（例：第 3 条要口语化、第 27 条要书面）。
2. **分三类处理**：
   - 原样保留：硬约束（字数、违禁词、字段名）
   - 加弹性：流程与风格类，补「仅作方向参考，有更贴合语境的表达可自由发挥」
   - 一刀砍光：角色设定（"你是十年经验的大师"）、泛化形容词（"要有感染力"）、整本教科书、案例全文
3. **压到目标行数**：主文件 ≤300 行、硬上限 500 行；压不动就拆 references，不要靠删关键例外来凑数。

**四写法**
- 只写模型不知道的；
- 死命令换成「结构 + 为什么」，只有「别删生产库」这类致命红线写死；
- 确定性脏活放进 `scripts/`，源码不进上下文，模型只读最后几行结果；
- 案例只留结构（地点→天气→物件→收尾），正文删光。

**反模式**：粉红大象（写"严禁出现 X"等于把 X 写进上下文）；用力过猛（CRITICAL/MUST 堆满，模型对什么都硬套规则）；创意坍缩（死规矩切碎空间，只剩"首先其次最后"）。

## 5. 商业化包装（商品页 ≠ 说明书）

- **frontmatter 8 必填**：`name` `display_name` `display_name_en` `description` `description_zh` `description_en` `version` `author`；`version` 三段式；`name` 小写 kebab 且与目录同名。
- **触发词**：`description` 必含「当用户」与「不适用于」——平台真会拦的就是这两个词，仿写最容易漏。
- **examples ≤3 且中英等量**：3 条覆盖「新建 / 修问题 / 上架」三种意图。
- **检索面 12 层只堆真实能力**：同义词矩阵、场景词、交付词可以铺；平台词、模型名、生成动词、泛化形容词一律不堆——堆了就是描述与功能不符，人工抽检会驳。
- **定价与交付**：一次买断 / 订阅二选一（审核后锁定）；交付物写清是「提示词/判据/脚本/模板」还是「成品内容」；停服要留 20 个工作日通知与善后。

## 6. 上架与发版（十一门）

**先确认平台事实，再写判据。** 包形态、必填字段、目录树以**现行平台文档**为准；别线经验（哪怕它曾过审）只当假设，不当事实——拿旧经验当平台规则，就是「判据根错」，门会全绿而平台会拒。判据还要能证明**目标形态**：如果一条门根本没能力检查 flat，它显示的绿是「没验」，不是「通过」。

按包判，不按源仓判（源仓有、包里没有 = 悬空引用）：

| 门 | 判什么 |
|---|---|
| P | **zip 第一层直接是 `SKILL.md`**（不得多套目录）/ 深度 ≤2 / 只含 SKILL.md+references+scripts+templates |
| M | 8 必填 / 三段式 / kebab 同名 / examples≤3 等量 / 触发词 / 非白名单键按平台 FAIL |
| X | 无 AKID·sk-·私钥·明文密码·内网 IP·`.env` |
| F | 无加群/二维码/公众号/外跳/分享解锁（否定语境豁免） |
| G | 合规声明按资产类型分档（组件型技能不背独立服务型义务） |
| V | 版本真源一致（先声明谁是唯一真源） |
| R / K | 引用可达（宽口径）/ 入口链闭包（严口径，不按同名兜底） |
| S / C / D | 随包样例 / 空头承诺 / 包与源一致（拍平后按同一变换回算） |

**打包**：外层 zip **第一层直接是 `SKILL.md`**（平台硬规则，不得多套一层目录）；深层路径拍平（`references/a/b.md → references/a__b.md`），映射由进包集合派生，文档同表改写，包外引用标「（不在本包）」；开发材料（README/CHANGELOG/package.json/test/bin）一律不进包。
**发版**：改包才发版（描述在包内）；发布后把 Release 资产下载回来比 sha256。

## 7. 迭代与扩展点（本技能给自己留的接口）

- **改阈值**：仓库根的配置文件（`configVersion`、行数、字数预算、密度、frontmatter 白名单、启用/禁用规则）。商店包不带配置文件，用内置默认值；要改阈值请用仓库形态或 `--rules-dir` 追加规则。
- **加判据**：在 `rules/` 放一个模块，导出 `{ id, level, run(ctx) }`；`skill-lint --rules-dir` 自动加载，**不用改核心**。商店包里规则位于 `scripts/` 下（`rules__*.mjs`），加载器两种形态都认。
- **换模板**：`templates/*.tpl`（SKILL.md / listing / evals），可新增平台变体。
- **对外契约**：`contracts/*.schema.json`（lint 报告、打包清单、评估集），下游只依赖 schema；schema 变更单独升版本。
- **路线**：`references/07-路线图.md` 预留 R1–R10，编号只追加不重排。
- **样本**：`references/samples/` 下有「资料 → 骨架 → 技能 → 取舍 → lint 证据」的完整对照样本；`npm test` 会物化每个样本并跑 lint。

## 8. 常用命令

```bash
node bin/skill-forge.mjs lint <技能目录>        # 体检：行数/元数据/引用/秘密/残留
node bin/skill-forge.mjs init <技能目录>        # 从模板起骨架（生成物能直接过 lint）
node bin/skill-forge.mjs pack --write           # 拍平 + MANIFEST + zip（默认 dist/）
node bin/skill-forge.mjs version --check        # 三处版本一致
node bin/skill-forge.mjs validate --all         # 用 contracts 校验 evals 与契约
node bin/skill-forge.mjs doctor                 # 环境自检（node/文件/契约/git/gh/npm）
node bin/skill-forge.mjs selftest               # 7 条负控 + 正控
```

## 9. 交付前自检（10 条）

1. 主文件是否 ≤300 行？超了先拆 references。
2. 有没有「你是…大师」这类角色设定残留？
3. 每条"必须"后面有没有写出为什么？没有就改成结构 + 理由。
4. 有没有把教科书/整本案例塞进来？
5. 8 必填与触发词齐了吗？
6. examples 是 3 条且中英等量吗？
7. 所有反引号路径都真实存在吗？
8. 有没有密钥、内网地址、TODO 残留？
9. 拍平后深度是否 ≤2、文档引用是否同表改写？
10. 十一门跑过吗？`version --check` 三处一致吗？
