/**
 * L2 · 元数据（WorkBuddy 8 必填 + 触发词 + examples）
 * 依据：官方《技能》frontmatter 表（L1）；绘卷 check_store.py 实测触发词硬门（L2）。
 */
export const REQUIRED = [
  'name', 'display_name', 'display_name_en', 'description',
  'description_zh', 'description_en', 'version', 'author',
]
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  const values = {}
  const lists = {}
  if (!m) return { values, lists }
  let cur = null
  for (const raw of m[1].split(/\r?\n/)) {
    const item = raw.match(/^\s*-\s*(.*)$/)
    if (item && cur) { const v = item[1].trim().replace(/^["']|["']$/g, ''); if (v) lists[cur].push(v); continue }
    const kv = raw.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/)
    if (!kv) continue
    const [, k, v] = kv
    const val = v.trim()
    if (val === '' || val === '[]') { cur = k; lists[k] = [] }
    else if (val.startsWith('[')) { cur = null; lists[k] = [...val.matchAll(/["']([^"']*)["']/g)].map((x) => x[1]) }
    else { cur = null; values[k] = val.replace(/^["']|["']$/g, '') }
  }
  return { values, lists }
}

export const rule = {
  id: 'L2-metadata',
  title: '元数据与触发词',
  run(ctx) {
    const out = []
    const f = ctx.files.get('SKILL.md')
    if (!f) return []
    const { values, lists } = parseFrontmatter(f.text)
    for (const k of REQUIRED) if (!values[k]) out.push({ file: 'SKILL.md', line: 2, evidence: `缺必填字段 ${k}`, fix: `补 ${k}: …` })
    if (values.version && !/^\d+\.\d+\.\d+$/.test(values.version)) out.push({ file: 'SKILL.md', line: 2, evidence: `version 不是三段式：${values.version}`, fix: '改成 x.y.z' })
    if (values.name && !KEBAB.test(values.name)) out.push({ file: 'SKILL.md', line: 2, evidence: `name 不是 kebab：${values.name}`, fix: '小写字母数字与连字符' })
    /* Agent Skills 规范（L1，官方 quick_validate.py）：name 1–64 字符、不以连字符开头/结尾 */
    if (values.name && values.name.length > 64) out.push({ file: 'SKILL.md', line: 2, evidence: `name ${values.name.length} 字符 > 64`, fix: '缩短到 64 以内' })
    if (values.name && /^-|-$/.test(values.name)) out.push({ file: 'SKILL.md', line: 2, evidence: `name 以连字符开头或结尾：${values.name}`, fix: '去掉首尾连字符' })
    /* 非白名单键：agent 平台会忽略或报错，给 warn（不阻塞，跨平台兼容优先） */
    const allow = new Set(ctx.config.frontmatterAllow ?? [
      'name', 'display_name', 'display_name_en', 'description', 'description_zh', 'description_en',
      'version', 'author', 'license', 'allowed-tools', 'metadata', 'compatibility',
      'examples_zh', 'examples_en', 'whenToUse', 'when_to_use', 'tags',
    ])
    for (const k of Object.keys(values)) {
      if (!allow.has(k)) out.push({ level: 'warn', file: 'SKILL.md', line: 2, evidence: `非白名单 frontmatter 键：${k}`, fix: '改名到白名单键，或加进 config.frontmatterAllow' })
    }
    const dirName = ctx.skillDir.split(/[\\/]/).filter(Boolean).pop()
    if (values.name && dirName && values.name !== dirName) out.push({ file: 'SKILL.md', line: 2, evidence: `name(${values.name}) ≠ 目录名(${dirName})`, fix: '使二者一致' })
    const maxEx = ctx.config.examplesMax ?? 3
    const zh = lists.examples_zh ?? []
    const en = lists.examples_en ?? []
    if (zh.length > maxEx) out.push({ file: 'SKILL.md', line: 2, evidence: `examples_zh ${zh.length} > ${maxEx}`, fix: '删到 3 条' })
    if (en.length > maxEx) out.push({ file: 'SKILL.md', line: 2, evidence: `examples_en ${en.length} > ${maxEx}`, fix: '删到 3 条' })
    if (zh.length !== en.length) out.push({ file: 'SKILL.md', line: 2, evidence: `examples 中英不等（${zh.length}/${en.length}）`, fix: '补到等量' })
    const desc = values.description || ''
    for (const phrase of ctx.config.requiredPhrases ?? ['当用户', '不适用于']) {
      if (desc && !desc.includes(phrase)) out.push({ file: 'SKILL.md', line: 2, evidence: `description 缺触发词「${phrase}」`, fix: `补「${phrase}…」` })
    }
    return out
  },
}
