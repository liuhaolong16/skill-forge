/**
 * L3 · 反模式
 * - 角色设定「你是…大师/专家」→ FAIL（模型不需要人设，只需要判断规则）
 * - 严禁/必须/绝对/禁止 密度 > 8/千字 → WARN（用力过猛会过度触发）
 * - 单段 > 400 字 → WARN（应拆成清单或进 references）
 */
const ROLE = /你是[^\n。；]{0,20}(大师|专家|资深|顶级|首席)/
const HARD_WORDS = /严禁|必须|绝对|禁止|一律不许/g
/** 讲反例/自检清单里会引用到这些词，属元叙述，不该被判红 */
const META_LINE = /反例|反模式|该砍|删掉|删除|不要写|禁止写|自检|检查项/

export const rule = {
  id: 'L3-antipattern',
  title: '反模式（人设/密度/长段）',
  run(ctx) {
    const out = []
    for (const [rel, f] of ctx.files) {
      if (!rel.endsWith('.md')) continue
      let inFence = false
      f.lines.forEach((line, i) => {
        /* 代码块里出现人设词是「示例/清单」，不是真写人设 */
        if (/^\s*```/.test(line)) { inFence = !inFence; return }
        if (inFence) return
        if (META_LINE.test(line)) return
        if (!ROLE.test(line)) return
        /* 被引号包住的「你是…大师」是在讲反例，不是真的写人设 */
        const quoted = /[「“"'`][^」”"'`]*你是[^」”"'`]*[」”"'`]/.test(line)
        if (quoted) return
        out.push({ file: rel, line: i + 1, evidence: '出现角色设定（你是…大师/专家）', fix: '删掉人设，改成判断规则或验收判据' })
      })
    }
    const main = ctx.files.get('SKILL.md')
    if (main) {
      const chars = ctx.metrics.mainChars || 1
      const hits = (main.text.match(HARD_WORDS) || []).length
      const density = (hits / chars) * 1000
      const cap = ctx.config.hardWordDensity ?? 8
      if (density > cap) out.push({ file: 'SKILL.md', line: 1, evidence: `严禁/必须类词密度 ${density.toFixed(1)}/千字 > ${cap}`, fix: '改成「结构 + 为什么」；只保留致命红线为死命令' })
      ctx.metrics.longParagraphs?.forEach((p) => out.push({ file: p.rel, line: p.line, evidence: `单段 ${p.len} 字 > 400`, fix: '拆清单或移入 references' }))
    }
    return out
  },
}
