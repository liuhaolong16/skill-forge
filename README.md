# skill-forge · 技能开发 · 技能蒸馏制作及商业化包装

把一个资料、一套流程、一段踩坑记录，**蒸馏成技能**；再把技能**做成能上架、能卖、能开源分发**的工业形态。

零依赖，Node ≥18。SKILL.md 是给 Agent 读的；这份 README 是给人读的。

## 它解决什么问题

- 资料很厚，直接让 AI「写成技能」→ 产出是原文的换皮（结构/句长/意思一一对应，只换近义词）。
- 技能越写越厚 → 主文件几千行，装上反而更差；死规矩堆满，模型过度触发。
- 技能写完了，却过不了平台上架门（元数据、触发词、目录深度、引用闭包），卖不了。

## 安装 / 使用

```bash
# 方式一：克隆
git clone https://github.com/liuhaolong16/skill-forge.git
cd skill-forge && node bin/skill-forge.mjs --help

# 方式二：npm（作为 CLI 工具）
npx skill-forge lint <你的技能目录>
```

### 七条命令

```bash
skill-forge lint <dir>        # 体检：行数 / 8 必填 / 触发词 / 人设与密度 / 引用闭包 / 秘密 / 占位残留
skill-forge lint <dir> --json-out report.json   # 机器可读（UTF-8 无 BOM），可被 contracts 校验
skill-forge init <dir>        # 从模板起一个能直接过 lint 的骨架（不生成内容）
skill-forge pack --write      # 打包商店形态：拍平到深度 ≤2 + MANIFEST + zip
skill-forge version --check   # package.json / SKILL.md / CHANGELOG 三处版本一致
skill-forge validate --all    # 用 contracts/*.schema.json 校验 evals 与契约本身
skill-forge doctor            # 环境自检：node / 文件 / 契约 / 版本 / git / gh / npm
skill-forge selftest          # 7 条负控 + 1 正控（证明判据会红）
```

`lint --json`/`--json-out` 输出带 `schemaVersion` 与 `score`（100 − 10×fail − 3×warn），结构见 `contracts/lint-report.schema.json`。

## 怎么用它蒸馏（最短路径）

1. **窗口 A**：读原始材料，只产出 ≤600 字「能力骨架」（边界 / 判断规则 / 踩坑 / 交付物 / 触发场景）。
2. **价值筛选四问**：模型本来知道吗？是私有规范/踩坑吗？能脚本化吗？有天花板案例吗？四问全否 → 不做技能。
3. **窗口 B**：干净上下文，只贴骨架，从零写 `SKILL.md`（用 `templates/SKILL.md.tpl`）。
4. **三步脱水**：列清单标矛盾 → 原样/加弹性/砍光 → 压到 ≤300 行。
5. `skill-forge lint` 修到绿 → `pack --write` → 上架门（见 `references/06-上架门禁速查.md`）。

**完整对照样本**：`references/samples/01-domain-go-live/`（源材料 → 594 字骨架 → 100 行技能 → 取舍清单 → 真实 lint 证据），`npm test` 会自动物化并验证它。

详细方法论：`references/01-蒸馏原理.md` 到 `06-上架门禁速查.md`。

## 目录

| 路径 | 作用 |
|---|---|
| `SKILL.md` | Agent 入口：协议、判据、自检清单 |
| `references/` | 深度方法论（原理 / 价值筛选 / 脱水 / 评估 / 商业化 / 门禁） |
| `references/samples/` | 蒸馏样本库：源 → 骨架 → 技能 → 取舍 → lint 证据（被 `npm test` 验证） |
| `rules/builtin/` | 7 条内置判据；新增规则放这里或 `--rules-dir` |
| `scripts/` | lint / pack / version / zip / self-test（全零依赖） |
| `contracts/` | 对外 JSON Schema（schemaVersion 与包版本解耦） |
| `templates/` | SKILL.md / listing / evals 模板 |
| `references/07-路线图.md` | 预留扩展位 R1–R8 |

## 边界

- 蒸馏是**创作行为**，脚本只做机检与打包；「值不值得做成技能」由价值筛选四问裁决。
- 判据阈值可调（`skill-forge.config.json`），但调阈值不等于放宽标准——改判据要在 CHANGELOG 说明是「改标准」还是「改实现」。
- 不做 GUI、不接支付、不代替平台审核。

## 许可

MIT。第三方来源与只吸收的机制见 `PROVENANCE.md`。
