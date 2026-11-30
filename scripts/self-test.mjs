#!/usr/bin/env node
/**
 * self-test — 判据必须能红
 * ============================================================
 * 7 条负控：每条造一个坏样本，断言 skill-lint 判红且命中的是预期规则。
 * 1 条正控：好样本必须 PASS。
 *
 * 放在 D:/DeepSeek/_tmp（不落 C 盘），可用 SKILL_FORGE_TMP 覆盖。
 *
 * 用法：node scripts/self-test.mjs [--keep]
 * 退出：0 全过；1 有断言失败。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { lint } from './skill-lint.mjs'

/* Windows 落 D 盘（不占 C）；Linux/CI 用系统临时目录，避免在仓库里造 D:/... 目录 */
const TMP_ROOT = process.env.SKILL_FORGE_TMP || (process.platform === 'win32' ? 'D:/DeepSeek/_tmp' : os.tmpdir())
const WORK = path.join(TMP_ROOT, 'skill-forge-selftest')

const FM = `---
name: demo
display_name: 演示 · 短剧分镜
display_name_en: "Demo · Storyboard"
description: 当用户要写分镜时使用；不适用于长篇小说正文创作。
description_zh: 中文简介
description_en: English brief
version: 1.0.0
author: someone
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

## 用法
见 \`references/guide.md\`。
`

const EVALS = JSON.stringify({ tasks: [{ id: 't1' }, { id: 't2' }, { id: 't3' }] }, null, 2)

const GOOD = {
  'SKILL.md': FM,
  'references/guide.md': '# guide\n',
  'evals.json': EVALS,
}

const cases = [
  {
    id: 'N1-lines', expect: 'L1-lines',
    files: { ...GOOD, 'SKILL.md': FM + '\n' + Array.from({ length: 500 }, (_, i) => `第 ${i} 行 filler`).join('\n') + '\n' },
  },
  {
    id: 'N2-fields', expect: 'L2-metadata',
    files: { ...GOOD, 'SKILL.md': FM.replace(/^display_name:.*$/m, '') },
  },
  {
    id: 'N3-trigger', expect: 'L2-metadata',
    files: { ...GOOD, 'SKILL.md': FM.replace('；不适用于长篇小说正文创作。', '。') },
  },
  {
    id: 'N4-refs', expect: 'L4-refs',
    files: { ...GOOD, 'references/guide.md': '见 `references/missing.md`\n' },
  },
  {
    id: 'N5-secret', expect: 'L5-secrets',
    files: { ...GOOD, 'references/guide.md': '# guide\nAKIDzABCDEFGHIJKLMNOP\n' },
  },
  {
    id: 'N6-role', expect: 'L3-antipattern',
    files: { ...GOOD, 'SKILL.md': FM + '\n你是顶级文案大师，写什么都要先想痛点。\n' },
  },
  {
    id: 'N7-residue', expect: 'L6-residue',
    files: { ...GOOD, 'references/guide.md': '# guide\nTODO: 补完这一节\n' },
  },
]

function writeCase(name, files) {
  // 目录名必须等于 frontmatter 的 name（L2 会校验），否则每个样本都多一条无关红
  const dir = path.join(WORK, name, 'demo')
  fs.rmSync(path.join(WORK, name), { recursive: true, force: true })
  for (const [rel, text] of Object.entries(files)) {
    const abs = path.join(dir, rel)
    fs.mkdirSync(path.dirname(abs), { recursive: true })
    fs.writeFileSync(abs, text, 'utf8')
  }
  return dir
}

async function main() {
  fs.rmSync(WORK, { recursive: true, force: true })
  const keep = process.argv.includes('--keep')
  let failed = 0
  const goodDir = writeCase('good', GOOD)
  const good = await lint({ skillDir: goodDir })
  if (!good.ok) {
    failed++
    console.log('✗ 正控失败：好样本被误判')
    for (const f of good.findings) console.log(`   ${f.level} ${f.id} ${f.file}:${f.line} ${f.evidence}`)
  } else console.log('✓ 正控：好样本 PASS')

  for (const c of cases) {
    const dir = writeCase(c.id, c.files)
    const r = await lint({ skillDir: dir })
    const hit = r.findings.some((f) => f.id === c.expect && f.level === 'fail')
    if (r.ok || !hit) {
      failed++
      console.log(`✗ 负控失败 ${c.id}：期望 ${c.expect} 判红，实际 ok=${r.ok} ids=${[...new Set(r.findings.map((f) => f.id))].join(',') || 'none'}`)
    } else console.log(`✓ 负控 ${c.id}：${c.expect} 判红`)
  }
  if (!keep) fs.rmSync(WORK, { recursive: true, force: true })
  console.log('─'.repeat(48))
  console.log(failed === 0 ? `自检通过：7 负控 + 1 正控` : `自检失败：${failed} 条`)
  process.exit(failed === 0 ? 0 : 1)
}

main().catch((e) => { console.error(`自检崩溃：${e.message}`); process.exit(1) })
