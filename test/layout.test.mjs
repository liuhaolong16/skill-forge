import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { assertFlatLayout } from '../scripts/pack.mjs'
import { lint } from '../scripts/skill-lint.mjs'

const TMP = path.join(process.env.SKILL_FORGE_TMP || (process.platform === 'win32' ? 'D:/DeepSeek/_tmp' : '/tmp'), 'skill-forge-layout')

/** 造一个最小技能目录；extra 用于塞多余 frontmatter 键 */
function makeSkill(name, frontmatterExtra = '') {
  const dir = path.join(TMP, name)
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(dir, { recursive: true })
  const md = `---
name: ${name}
display_name: 布局测试
display_name_en: Layout Test
description: 当用户要测试布局判据时使用；不适用于真实交付。
description_zh: 布局测试
description_en: layout test
version: 0.0.1
author: test
${frontmatterExtra}---

# 布局测试

## 1. 正文

这是测试用正文，长度足够触发段落度量但不需要真实内容。
`
  fs.writeFileSync(path.join(dir, 'SKILL.md'), md, 'utf8')
  return dir
}

test('flat 守卫：合法的 flat 条目通过', () => {
  assert.equal(assertFlatLayout(['SKILL.md', 'references/a.md', 'scripts/b.mjs']), true)
})

test('flat 守卫：多套一层目录必须红（平台 §2.4）', () => {
  assert.throws(
    () => assertFlatLayout(['skill-forge/SKILL.md', 'skill-forge/references/a.md']),
    /首个条目必须是 SKILL.md/,
  )
})

test('flat 守卫：出现未允许的顶层目录必须红', () => {
  assert.throws(
    () => assertFlatLayout(['SKILL.md', 'docs/a.md']),
    /出现顶层目录/,
  )
})

test('workbuddy 档位：多余 frontmatter 键判 FAIL（不是 warn）', async () => {
  const dir = makeSkill('wb-extra-license', 'license: MIT\n')
  const r = await lint({ skillDir: dir, config: { platform: 'workbuddy', ruleLevels: { 'L7-evals': 'warn' } } })
  const hit = r.findings.find((f) => f.id === 'L2-metadata' && /非白名单/.test(f.evidence || ''))
  assert.ok(hit, '应报出非白名单键')
  assert.equal(hit.level, 'fail')
  assert.equal(r.ok, false)
})

test('generic 档位：同一份 frontmatter 不拦（license 在通用白名单里）', async () => {
  const dir = makeSkill('generic-license', 'license: MIT\n')
  const r = await lint({ skillDir: dir, config: { platform: 'generic', ruleLevels: { 'L7-evals': 'warn' } } })
  const hit = r.findings.find((f) => f.id === 'L2-metadata' && /非白名单/.test(f.evidence || ''))
  assert.equal(hit, undefined, 'generic 下 license 属白名单，不应报警')
  assert.equal(r.ok, true)
})
