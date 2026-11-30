/**
 * L4 · 引用闭包
 * 反引号里的 `dir/x.md` 必须真实存在：先按文档所在目录解析，再按技能根解析。
 * 另外：包内路径不应带 `skills/<名>/` 前缀（包里没有这一层）。
 */
const REF_RE = /`([A-Za-z0-9_./\u4e00-\u9fa5-]+\.(?:md|mjs|cjs|js|json|ya?ml|txt|html))`/g
const KNOWN_DIRS = new Set([
  'references', 'scripts', 'templates', 'rules', 'contracts', 'docs', 'bin',
  'skills', 'modules', 'knowledge', 'core', 'data', 'examples', 'assets',
])
const PREFIX = /^skills\/[^/]+\//

export const rule = {
  id: 'L4-refs',
  title: '引用闭包',
  run(ctx) {
    const out = []
    const exists = (rel) => ctx.files.has(rel)
    const dirOf = (rel) => rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : ''
    for (const [rel, f] of ctx.files) {
      if (!rel.endsWith('.md')) continue
      f.lines.forEach((line, i) => {
        for (const m of line.matchAll(REF_RE)) {
          const raw = m[1]
          if (PREFIX.test(raw)) {
            out.push({ file: rel, line: i + 1, evidence: `包内路径带 skills/ 前缀：${raw}`, fix: '改成相对包根的路径' })
            continue
          }
          if (!KNOWN_DIRS.has(raw.split('/')[0])) continue
          const fromDoc = dirOf(rel) ? `${dirOf(rel)}/${raw}` : raw
          if (exists(raw) || exists(fromDoc)) continue
          out.push({ file: rel, line: i + 1, evidence: `引用不可达：${raw}`, fix: '补实体文件，或标「（不在本包）」' })
        }
      })
    }
    return out
  },
}
