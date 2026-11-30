# 01 · 域名上线检查（domain-go-live-check）

> 这是「资料 → 骨架 → 技能」的**完整可复现样本**：源材料、窗口 A 骨架、窗口 B 产出、砍掉的清单、真实 lint 结果都在本目录。
> 它同时是 `test/samples.test.mjs` 的被测对象：物化到临时目录后必须能过 lint。

## 三窗口对照

| 阶段 | 文件 | 说明 |
|---|---|---|
| 源 | `source.md` | 取自本仓作者的《经验手册 · 03 网站经验》（自产，MIT 同许可），节选与原文行号 |
| 窗口 A | `skeleton.md` | 只提炼、不写正文；**≤600 字**（测试会断言） |
| 窗口 B | `skill.md` | 干净上下文、仅凭骨架写成；物化后 `lint` 必须 PASS |
| 取舍 | `dropped.md` | 砍了什么、为什么；保留了什么硬约束 |
| 证据 | `evidence/lint-report.json` | 真实 `lint --json` 输出（含 score） |

## 这个样本想证明什么

1. **骨架足够小**（≤600 字）也能长出可用技能——前提是骨架里全是「模型不知道的」：hold 与 NS 的顺序、改 NS 会让旧记录失效、Worker 只放行必要路径。
2. **砍掉的比写进去的多**：云厂商界面细节、HTTP 状态码科普、DNS 记录类型大全全部砍掉（`dropped.md`）。
3. **判据可复算**：`node test/samples.test.mjs` 会把它物化成 `domain-go-live-check/SKILL.md` 再跑 lint；不 PASS 即测试红。
