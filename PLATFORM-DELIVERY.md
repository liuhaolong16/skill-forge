# 同源不同交付（PLATFORM-DELIVERY）

同一个源，四种交付面。改任何一处都要问：其他三处要不要同步？

| 交付面 | 入口 | 内容 | 验收 |
|---|---|---|---|
| **GitHub 仓库** | `github.com/liuhaolong16/skill-forge` | 全量源（含 test/、CI、CHANGELOG、tag） | `git tag vX.Y.Z` + CI 绿；README 的用法可照做 |
| **npm 包** | `npm i -g skill-forge` / `npx skill-forge` | `package.json#files` 白名单：SKILL.md、references、templates、rules、contracts、scripts、bin、docs、README/CHANGELOG/LICENSE/PROVENANCE | `npm pack --dry-run` 清单与白名单一致；`npx skill-forge --help` 可跑 |
| **商店包**（技能上架） | `dist/skill-forge-store.zip` | **flat**：zip 第一层直接是 `SKILL.md`（平台硬规则），只含 `SKILL.md` + `references/` + `scripts/` + `templates/`，深度 ≤2 | `pack --write` → 首条 `SKILL.md` / 深度 ≤2 / ≤5 MB；`pack_preflight` PASS；十一门 `--require-flat` 全 PASS |
| **对外文档** | README + `references/` + 本文件 | 给人看的安装/用法/边界；给 Agent 读的判据 | 引用闭包可达（lint L4）；不含密钥与内网地址 |

## 发布顺序（改了内容才发版）

1. `node scripts/self-test.mjs`（判据仍会红）
2. `node scripts/skill-lint.mjs .`（自身合规）
3. `node scripts/version.mjs --bump patch|minor|major`（三处同步）
4. `node scripts/pack.mjs --write`（商店形态）
5. `git commit && git tag vX.Y.Z && git push --tags`
6. `gh release create vX.Y.Z dist/skill-forge-store.zip`
7. `npm publish --access public`（需登录；版本不可撤回，只能 deprecate）
8. 发布后**下载回来比 sha256**（`gh release download` / `npm pack <version>`）

## 版本与契约

- 包版本：`package.json` 唯一真源。
- 契约版本：`contracts/*.schema.json` 的 `schemaVersion`，变更即破坏性 → 包版本升 major。
- 商店包不携带 `scripts/` 之外的可执行依赖；`scripts/` 进包是为了让买家能自己复验（零依赖）。

## 不做什么

- 不在商店包里放 `test/`、`.github/`、`dist/`、密钥、内网地址。
- 不用「同一份文本」硬扛四个交付面：文案给买家看、README 给同事看、SKILL.md 给模型读，三者目标不同。
