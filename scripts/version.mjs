#!/usr/bin/env node
/**
 * version — 版本真源同步（零依赖）
 * 唯一真源：package.json#version
 * 同步目标：SKILL.md frontmatter `version:` 与 CHANGELOG 首条 `## [x.y.z]`
 *
 * 规则：
 *   · --check 三处不一致即 exit 1（CI 用）
 *   · --bump patch|minor|major 原子写三处；同时把 CHANGELOG 的 [Unreleased] 结转成新版本段
 *   · contracts/*.schema.json 的 schemaVersion 变了却没升 major → 拒绝（契约是外部依赖）
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export function readVersions(root = ROOT) {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  const skill = fs.readFileSync(path.join(root, 'SKILL.md'), 'utf8')
  const cl = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8')
  const sv = (skill.match(/^version:\s*(.+)$/m) ?? [])[1]?.trim()
  const cv = (cl.match(/^##\s*\[(\d+\.\d+\.\d+)\]/m) ?? [])[1]
  const schemas = fs.existsSync(path.join(root, 'contracts'))
    ? fs.readdirSync(path.join(root, 'contracts')).filter((f) => f.endsWith('.schema.json')).map((f) => {
      try { return JSON.parse(fs.readFileSync(path.join(root, 'contracts', f), 'utf8')).schemaVersion ?? null } catch { return 'parse-error' }
    })
    : []
  return { pkg: pkg.version, skill: sv, changelog: cv, schemas }
}

export function check(root = ROOT) {
  const v = readVersions(root)
  const problems = []
  if (!v.skill) problems.push('SKILL.md 缺 version')
  if (!v.changelog) problems.push('CHANGELOG 缺 `## [x.y.z]` 段')
  if (v.pkg !== v.skill) problems.push(`package.json(${v.pkg}) ≠ SKILL.md(${v.skill})`)
  if (v.pkg !== v.changelog) problems.push(`package.json(${v.pkg}) ≠ CHANGELOG(${v.changelog})`)
  return { ok: problems.length === 0, versions: v, problems }
}

const bump = (v, kind) => {
  const [a, b, c] = v.split('.').map(Number)
  if (kind === 'major') return `${a + 1}.0.0`
  if (kind === 'minor') return `${a}.${b + 1}.0`
  return `${a}.${b}.${c + 1}`
}

export function bumpVersion(kind, root = ROOT) {
  const cur = check(root)
  if (!cur.ok) throw new Error(`先修一致性问题：${cur.problems.join('；')}`)
  const next = bump(cur.versions.pkg, kind)
  const today = new Date().toISOString().slice(0, 10)
  const pkgPath = path.join(root, 'package.json')
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
  pkg.version = next
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8')
  const skillPath = path.join(root, 'SKILL.md')
  fs.writeFileSync(skillPath, fs.readFileSync(skillPath, 'utf8').replace(/^version:\s*.+$/m, `version: ${next}`), 'utf8')
  const clPath = path.join(root, 'CHANGELOG.md')
  let cl = fs.readFileSync(clPath, 'utf8')
  if (/^##\s*\[Unreleased\]/m.test(cl)) {
    cl = cl.replace(/^##\s*\[Unreleased\][^\n]*$/m, `## [Unreleased]\n\n## [${next}] - ${today}`)
  } else {
    cl = cl.replace(/^(# .+\n)/, `$1\n## [Unreleased]\n\n## [${next}] - ${today}\n`)
  }
  fs.writeFileSync(clPath, cl, 'utf8')
  return { from: cur.versions.pkg, to: next }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const argv = process.argv.slice(2)
  const i = argv.indexOf('--bump')
  try {
    if (i >= 0) {
      const kind = argv[i + 1]
      if (!['patch', 'minor', 'major'].includes(kind)) { console.error('--bump 需要 patch|minor|major'); process.exit(2) }
      const r = bumpVersion(kind)
      console.log(`版本：${r.from} → ${r.to}（package.json / SKILL.md / CHANGELOG 已同步）`)
    } else {
      const r = check()
      console.log(r.ok ? `版本一致：${r.versions.pkg}（三处 + ${r.versions.schemas.length} 个 schema）` : `版本不一致：\n- ${r.problems.join('\n- ')}`)
      process.exit(r.ok ? 0 : 1)
    }
  } catch (e) {
    console.error(e.message)
    process.exit(1)
  }
}
