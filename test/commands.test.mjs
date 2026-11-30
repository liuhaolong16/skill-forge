import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const ROOT = path.resolve(import.meta.dirname, '..')
/* Windows 落 D 盘（不占 C）；Linux/CI 用系统临时目录，且必须在仓库之外，否则 cpSync(ROOT→ROOT) 会递归炸 */
const TMP_BASE = process.env.SKILL_FORGE_TMP || (process.platform === 'win32' ? 'D:/DeepSeek/_tmp' : os.tmpdir())
const TMP = path.join(TMP_BASE, 'skill-forge-cmd-test')
if (path.resolve(TMP).startsWith(ROOT + path.sep)) throw new Error(`临时目录不能位于仓库内：${TMP}`)
const run = (args, cwd = ROOT) => {
  try {
    return { code: 0, out: execFileSync(process.execPath, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }
  } catch (e) {
    return { code: e.status ?? 1, out: (e.stdout ?? '') + (e.stderr ?? '') }
  }
}
const fresh = (name) => { const d = path.join(TMP, name); fs.rmSync(d, { recursive: true, force: true }); return d }

test('init 生成的骨架能直接过 lint', () => {
  const dir = path.join(fresh('init'), 'demo-skill')
  const r = run(['scripts/init.mjs', dir, '--name', 'demo-skill', '--display', '演示 · 示例任务', '--author', 'tester'])
  assert.equal(r.code, 0, r.out)
  const l = run(['scripts/skill-lint.mjs', dir])
  assert.equal(l.code, 0, l.out)
})

test('lint --json-out 产出可被契约校验', () => {
  const dir = path.join(TMP, 'init', 'demo-skill')
  const out = path.join(TMP, 'lint.json')
  assert.equal(run(['scripts/skill-lint.mjs', dir, '--json-out', out]).code, 0)
  const v = run(['scripts/validate.mjs', out, '--schema', 'contracts/lint-report.schema.json'])
  assert.equal(v.code, 0, v.out)
})

test('--rules-dir 能加载外部规则并判红', () => {
  const dir = path.join(TMP, 'init', 'demo-skill')
  const rd = fresh('rules')
  fs.mkdirSync(rd, { recursive: true })
  fs.writeFileSync(path.join(rd, 'x.mjs'), "export const rule = { id: 'X9-extra', level: 'fail', run: () => [{ file: 'SKILL.md', line: 1, evidence: '外部规则命中', fix: '修' }] }\n", 'utf8')
  const r = run(['scripts/skill-lint.mjs', dir, '--rules-dir', rd])
  assert.equal(r.code, 1)
  assert.match(r.out, /X9-extra/)
})

test('version --bump 在副本上升级且三处一致', () => {
  const copy = fresh('bump')
  fs.cpSync(ROOT, copy, { recursive: true, filter: (s) => !/[\\/](\.git|dist|node_modules)$/.test(s) })
  assert.equal(run(['scripts/version.mjs', '--check'], copy).code, 0)
  assert.equal(run(['scripts/version.mjs', '--bump', 'patch'], copy).code, 0)
  const v = JSON.parse(fs.readFileSync(path.join(copy, 'package.json'), 'utf8')).version
  assert.match(v, /^\d+\.\d+\.\d+$/)
  assert.equal(run(['scripts/version.mjs', '--check'], copy).code, 0)
})

test('pack --out --no-zip 落到指定目录且不含 test/', () => {
  const out = fresh('pack')
  const r = run(['scripts/pack.mjs', '--write', '--no-zip', '--out', out])
  assert.equal(r.code, 0, r.out)
  assert.ok(fs.existsSync(path.join(out, 'SKILL.md')))
  assert.ok(fs.existsSync(path.join(out, 'MANIFEST.sha256')))
  assert.ok(!fs.existsSync(path.join(out, 'test')), '不应包含 test/')
  assert.ok(!fs.existsSync(path.join(out, 'docs')), '不应包含 docs/')
})

test('zip 写读往返保留中文名与内容', async () => {
  const { makeZip, listZipNames } = await import('../scripts/zip.mjs')
  const entries = [
    { name: 'skill-forge/中文.md', data: Buffer.from('# 中文内容\n', 'utf8') },
    { name: 'skill-forge/README.md', data: Buffer.from('hello world\n', 'utf8') },
  ]
  const buf = makeZip(entries)
  const names = listZipNames(buf)
  assert.deepEqual(names.sort(), entries.map((e) => e.name).sort())
})

test('打包产物自身可自检（拍平后规则仍能加载）', () => {
  const out = path.join(fresh('pkg'), 'skill-forge')
  assert.equal(run(['scripts/pack.mjs', '--write', '--out', out]).code, 0)
  const r = run([path.join(out, 'scripts', 'self-test.mjs')])
  assert.equal(r.code, 0, r.out)
  const l = run([path.join(out, 'scripts', 'skill-lint.mjs'), out])
  assert.equal(l.code, 0, l.out)
})

test('商店 zip 是 flat：第一层直接 SKILL.md，且只含平台允许目录', async () => {
  const out = path.join(fresh('flat'), 'skill-forge')
  assert.equal(run(['scripts/pack.mjs', '--write', '--out', out]).code, 0)
  const { listZipNames } = await import('../scripts/zip.mjs')
  const names = listZipNames(fs.readFileSync(`${out}-store.zip`))
  assert.equal(names[0], 'SKILL.md', `首个条目应为 SKILL.md，实际 ${names[0]}`)
  const tops = [...new Set(names.filter((n) => n.includes('/')).map((n) => n.split('/')[0]))]
  assert.deepEqual(tops.sort(), ['references', 'scripts', 'templates'])
  assert.ok(!names.some((n) => n.startsWith('skill-forge/')), 'flat 布局不得有顶层目录前缀')
  assert.ok(!names.includes('package.json'), '开发材料不应进商店包')
  assert.ok(!names.includes('MANIFEST.sha256'), '自带清单不应进 zip')
})

test('single-top 布局仍可用（给别的平台）', async () => {
  const out = path.join(fresh('st'), 'skill-forge')
  assert.equal(run(['scripts/pack.mjs', '--write', '--layout', 'single-top', '--out', out]).code, 0)
  const { listZipNames } = await import('../scripts/zip.mjs')
  const names = listZipNames(fs.readFileSync(`${out}-store.zip`))
  assert.equal(names[0], 'skill-forge/SKILL.md')
})

test('doctor 在仓库内 exit 0（warn 不阻塞）', () => {
  const r = run(['scripts/doctor.mjs'])
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /doctor PASS/)
})

test('负控：validate 对不合法 evals 必须判红', () => {
  const dir = fresh('bad-evals')
  fs.mkdirSync(dir, { recursive: true })
  const bad = path.join(dir, 'evals.json')
  fs.writeFileSync(bad, JSON.stringify({ schemaVersion: 1, tasks: [{ id: 'only-one', kind: 'new', input: 'x', expect: ['y'] }] }), 'utf8')
  const r = run(['scripts/validate.mjs', bad, '--schema', 'contracts/evals.schema.json'])
  assert.equal(r.code, 1, r.out)
})

test('负控：init 拒绝写入非空目录，--force 才写', () => {
  const dir = path.join(fresh('nonempty'), 'demo-skill')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'keep.txt'), 'x', 'utf8')
  const deny = run(['scripts/init.mjs', dir, '--name', 'demo-skill'])
  assert.equal(deny.code, 1)
  const force = run(['scripts/init.mjs', dir, '--name', 'demo-skill', '--force'])
  assert.equal(force.code, 0, force.out)
  assert.ok(fs.existsSync(path.join(dir, 'keep.txt')), '不应删除已有文件')
})

test('负控：version 不一致时 --check 必须 exit 1', () => {
  const copy = path.join(TMP, 'broken')
  fs.rmSync(copy, { recursive: true, force: true })
  fs.cpSync(ROOT, copy, { recursive: true, filter: (s) => !/[\\/](\.git|dist|node_modules)$/.test(s) })
  const p = path.join(copy, 'package.json')
  const j = JSON.parse(fs.readFileSync(p, 'utf8'))
  j.version = '9.9.9'
  fs.writeFileSync(p, JSON.stringify(j, null, 2), 'utf8')
  const r = run(['scripts/version.mjs', '--check'], copy)
  assert.equal(r.code, 1, r.out)
  assert.match(r.out, /不一致/)
})

test('负控：--strict 让 warn 也失败（非白名单键）', () => {
  const dir = path.join(TMP, 'init', 'demo-skill')
  const withWarn = path.join(fresh('warn'), 'demo-skill')
  fs.cpSync(dir, withWarn, { recursive: true })
  const p = path.join(withWarn, 'SKILL.md')
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/^author:.*$/m, 'author: tester\nunknown_key: x'), 'utf8')
  assert.equal(run(['scripts/skill-lint.mjs', withWarn]).code, 0, '默认 warn 不阻塞')
  assert.equal(run(['scripts/skill-lint.mjs', withWarn, '--strict']).code, 1, 'strict 下 warn 应失败')
})
