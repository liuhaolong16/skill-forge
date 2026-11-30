/**
 * L6 · 占位符与未完成标记
 * TODO/FIXME/XXX/lorem/{{占位}} 出现在交付物里 = 没做完。
 */
const RESIDUE = /\bTODO\b|\bFIXME\b|\bXXX\b|lorem ipsum|\{\{[^}]+\}\}|待补|TBD/i
/** 只在面向读者的文本里查；源码里可能出现这些词作为模式定义 */
const SCAN = /\.(md|tpl|txt|ya?ml|json)$/i
/** 讲反例/自检清单的元叙述行豁免 */
const META_LINE = /残留|自检|反例|检查项/

export const rule = {
  id: 'L6-residue',
  title: '占位符残留',
  run(ctx) {
    const out = []
    for (const [rel, f] of ctx.files) {
      if (!SCAN.test(rel)) continue
      if (rel === 'CHANGELOG.md') continue // Unreleased 段允许
      if (rel.startsWith('templates/')) continue // 模板本来就含占位符
      f.lines.forEach((line, i) => {
        if (META_LINE.test(line)) return
        const m = line.match(RESIDUE)
        if (m) out.push({ file: rel, line: i + 1, evidence: `残留占位：${m[0]}`, fix: '补完或移除，再交付' })
      })
    }
    return out
  },
}
