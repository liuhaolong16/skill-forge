#!/usr/bin/env node
/**
 * doctor — 环境与仓库自检（零依赖）
 * 只报事实，不猜：node 版本、关键文件、契约可解析、版本一致、git/gh/npm 状态。
 * 退出：0 无 critical；1 有 critical（node 版本过低 / 关键文件缺失 / 契约解析失败）。
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { check as versionCheck } from './version.mjs'
import { loadConfig } from './skill-lint.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const tryRun = (cmd, args) => {
  try {
    return { ok: true, out: execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], timeout: 8000 }).toString().trim() }
  } catch (e) {
    return { ok: false, out: (e.stdout?.toString?.() ?? '') + (e.stderr?.toString?.() ?? '') || e.message }
  }
}

export function doctor({ root = ROOT } = {}) {
  const rows = []
  const push = (name, level, detail) => rows.push({ name, level, detail })

  const major = Number(process.versions.node.split('.')[0])
  push('node 版本', major >= 18 ? 'ok' : 'critical', `v${process.versions.node}（要求 ≥18）`)

  const required = ['SKILL.md', 'README.md', 'CHANGELOG.md', 'LICENSE', 'package.json', 'references/INDEX.md', 'scripts/skill-lint.mjs', 'scripts/pack.mjs', 'bin/skill-forge.mjs']
  const missing = required.filter((f) => !fs.existsSync(path.join(root, f)))
  push('关键文件', missing.length ? 'critical' : 'ok', missing.length ? `缺：${missing.join(', ')}` : `${required.length} 个齐全`)

  const schemas = fs.existsSync(path.join(root, 'contracts')) ? fs.readdirSync(path.join(root, 'contracts')).filter((f) => f.endsWith('.json')) : []
  const bad = schemas.filter((f) => { try { JSON.parse(fs.readFileSync(path.join(root, 'contracts', f), 'utf8')); return false } catch { return true } })
  push('契约 JSON', bad.length ? 'critical' : 'ok', bad.length ? `解析失败：${bad.join(', ')}` : `${schemas.length} 份可解析`)

  const v = versionCheck(root)
  push('版本三处一致', v.ok ? 'ok' : 'warn', v.ok ? v.versions.pkg : v.problems.join('；'))

  const cfg = loadConfig(root)
  push('配置', 'ok', `configVersion=${cfg.configVersion ?? '-'} maxLines=${cfg.maxLines} platform=${cfg.platform ?? '-'}`)

  const git = tryRun('git', ['-C', root, 'rev-parse', '--is-inside-work-tree'])
  push('git 仓库', git.ok && git.out === 'true' ? 'ok' : 'warn', git.ok ? git.out : '不是 git 仓库')

  const gh = tryRun('gh', ['auth', 'status'])
  push('gh 登录', gh.ok ? 'ok' : 'warn', gh.ok ? '已登录' : '未登录（发布 Release 需要）')

  const npm = tryRun('npm', ['whoami'])
  push('npm 登录', npm.ok && npm.out && !/E401|error/i.test(npm.out) ? 'ok' : 'warn', npm.ok ? npm.out : '未登录（npm publish 需要）')

  const critical = rows.filter((r) => r.level === 'critical')
  return { ok: critical.length === 0, rows, critical: critical.length }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const argv = process.argv.slice(2)
  const json = argv.includes('--json')
  const r = doctor()
  if (json) console.log(JSON.stringify(r, null, 2))
  else {
    for (const row of r.rows) console.log(`[${row.level.toUpperCase().padEnd(8)}] ${row.name}：${row.detail}`)
    console.log('─'.repeat(56))
    console.log(r.ok ? 'doctor PASS（无 critical；warn 见上）' : `doctor FAIL（${r.critical} 项 critical）`)
  }
  process.exit(r.ok ? 0 : 1)
}
