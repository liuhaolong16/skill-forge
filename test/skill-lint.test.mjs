import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { lint } from '../scripts/skill-lint.mjs'

/* Windows 落 D 盘（不占 C）；Linux/CI 用系统临时目录 */
const TMP_BASE = process.env.SKILL_FORGE_TMP || (process.platform === 'win32' ? 'D:/DeepSeek/_tmp' : os.tmpdir())
const TMP = path.join(TMP_BASE, 'skill-forge-node-test')

const FM = `---
name: demo
display_name: 演示 · 示例
display_name_en: "Demo"
description: 当用户要演示时使用；不适用于生产环境。
description_zh: 中文
description_en: English
version: 0.1.0
author: tester
examples_zh:
  - "a"
  - "b"
  - "c"
examples_en:
  - "a"
  - "b"
  - "c"
---
# Demo
`

function fixture(name, files) {
  const dir = path.join(TMP, name, 'demo')
  fs.rmSync(path.join(TMP, name), { recursive: true, force: true })
  for (const [rel, text] of Object.entries(files)) {
    const abs = path.join(dir, rel)
    fs.mkdirSync(path.dirname(abs), { recursive: true })
    fs.writeFileSync(abs, text, 'utf8')
  }
  return dir
}

test('好样本 PASS', async () => {
  const dir = fixture('ok', { 'SKILL.md': FM, 'evals.json': JSON.stringify({ tasks: [1, 2, 3] }) })
  const r = await lint({ skillDir: dir })
  assert.equal(r.ok, true, JSON.stringify(r.findings))
})

test('缺 display_name 必红（L2）', async () => {
  const dir = fixture('bad', { 'SKILL.md': FM.replace(/^display_name:.*$/m, '') })
  const r = await lint({ skillDir: dir })
  assert.equal(r.ok, false)
  assert.ok(r.findings.some((f) => f.id === 'L2-metadata' && f.level === 'fail'))
})

test('引用悬空必红（L4），且带行号', async () => {
  const dir = fixture('refs', { 'SKILL.md': FM + '\n见 `references/nope.md`。\n' })
  const r = await lint({ skillDir: dir })
  assert.equal(r.ok, false)
  const hit = r.findings.find((f) => f.id === 'L4-refs')
  assert.ok(hit && hit.line > 0)
})
