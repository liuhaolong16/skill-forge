import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { lint } from '../scripts/skill-lint.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const SAMPLES = path.join(ROOT, 'references', 'samples')
const TMP_BASE = process.env.SKILL_FORGE_TMP || (process.platform === 'win32' ? 'D:/DeepSeek/_tmp' : os.tmpdir())
const TMP = path.join(TMP_BASE, 'skill-forge-samples')

const sampleDirs = fs.existsSync(SAMPLES)
  ? fs.readdirSync(SAMPLES, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
  : []

test('至少有一个蒸馏样本', () => {
  assert.ok(sampleDirs.length >= 1, 'references/samples/ 下应至少有 1 个样本')
})

for (const dir of sampleDirs) {
  const base = path.join(SAMPLES, dir)

  test(`${dir}：骨架 ≤600 字`, () => {
    const p = path.join(base, 'skeleton.md')
    assert.ok(fs.existsSync(p), '缺 skeleton.md')
    const chars = fs.readFileSync(p, 'utf8').replace(/\s/g, '').length
    assert.ok(chars <= 600, `骨架 ${chars} 字 > 600`)
  })

  test(`${dir}：产出的技能能过 lint（物化到同名目录）`, async () => {
    const skillSrc = path.join(base, 'skill.md')
    assert.ok(fs.existsSync(skillSrc), '缺 skill.md')
    const text = fs.readFileSync(skillSrc, 'utf8')
    const name = (text.match(/^name:\s*(.+)$/m) ?? [])[1]?.trim()
    assert.ok(name, 'skill.md 缺 name')
    fs.rmSync(TMP, { recursive: true, force: true })
    const dirPath = path.join(TMP, name)
    fs.mkdirSync(dirPath, { recursive: true })
    fs.writeFileSync(path.join(dirPath, 'SKILL.md'), text, 'utf8')
    const r = await lint({ skillDir: dirPath })
    assert.equal(r.ok, true, JSON.stringify(r.findings))
    assert.ok(r.metrics.mainLines <= 300, `主文件 ${r.metrics.mainLines} 行 > 300`)
  })

  test(`${dir}：留存的证据是真 lint 结果`, () => {
    const p = path.join(base, 'evidence', 'lint-report.json')
    assert.ok(fs.existsSync(p), '缺 evidence/lint-report.json（用 lint --json-out 生成）')
    const j = JSON.parse(fs.readFileSync(p, 'utf8'))
    assert.equal(j.schemaVersion, 1)
    assert.equal(j.tool, 'skill-lint')
    assert.equal(j.ok, true)
    assert.equal(j.counts.fail, 0)
  })
}
