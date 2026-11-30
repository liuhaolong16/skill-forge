# 蒸馏样本索引

每个样本是一个**可复算的对照**：源材料 → 窗口 A 骨架（≤600 字）→ 窗口 B 产出 → 取舍清单 → 真实 lint 证据。
`npm test` 会遍历本目录下每个样本，把它物化成同名技能目录并跑 lint——**样本不 PASS，测试就红**。

| 样本 | 主题 | 源 | 产出规模 | 证据 |
|---|---|---|---|---|
| `01-domain-go-live/` | 域名上线检查（hold/NS/解析对照/反代约束） | 《经验手册 · 03 网站经验》（自产，MIT） | 骨架 594 字 → 技能 100 行 | `evidence/lint-report.json`（ok=true, 0 fail） |

## 怎么加第 02 个样本

1. 建 `references/samples/02-<slug>/`；
2. 放 `source.md`（原文节选 + 来源路径 + 许可）、`skeleton.md`（≤600 字）、`skill.md`（`name` 用 kebab）、`dropped.md`（砍了什么/留了什么）、`README.md`；
3. 物化跑 lint 生成 `evidence/lint-report.json`：
   `node scripts/skill-lint.mjs <临时目录> --json-out references/samples/02-<slug>/evidence/lint-report.json`
4. `npm test` 应自动纳入新样本（无需改测试代码）。

样本只收**真实材料**：不要编造一个「看起来很典型」的假案例——那会把技能库变成演示文稿。
