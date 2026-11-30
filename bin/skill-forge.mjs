#!/usr/bin/env node
/** skill-forge CLI：lint | pack | version | selftest（零依赖，转发到 scripts/） */
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const MAP = { lint: 'skill-lint.mjs', pack: 'pack.mjs', version: 'version.mjs', selftest: 'self-test.mjs' }

const [cmd, ...rest] = process.argv.slice(2)
if (!cmd || cmd === '--help' || cmd === '-h') {
  console.log(`skill-forge <命令> [参数]

  lint <技能目录>   体检：行数 / 元数据 / 反模式 / 引用 / 秘密 / 残留 / 评估集
  pack [--write]    打包商店形态：拍平 + MANIFEST + zip（默认 dist/skill-forge-store）
  version --check   三处版本一致；--bump patch|minor|major
  selftest          7 条负控 + 1 正控

零依赖。文档：README.md、references/06-上架门禁速查.md`)
  process.exit(0)
}
const script = MAP[cmd]
if (!script) { console.error(`未知命令：${cmd}（可用：${Object.keys(MAP).join(' | ')}）`); process.exit(2) }
const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', script), ...rest], { stdio: 'inherit' })
process.exit(r.status ?? 1)
