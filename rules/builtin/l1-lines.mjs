/**
 * L1 · 主文件行数
 * 官方建议主文件 ≤500 行（材料口径，L1 转述）；本仓默认 ≤300 行，硬上限 500。
 */
export const rule = {
  id: 'L1-lines',
  title: '主文件行数',
  run(ctx) {
    const f = ctx.files.get('SKILL.md')
    if (!f) return [{ file: 'SKILL.md', line: 1, evidence: '缺少 SKILL.md', fix: '新建 SKILL.md 并写 8 必填 frontmatter' }]
    const n = f.lines.length
    const max = ctx.config.maxLines ?? 500
    const warn = ctx.config.warnLines ?? 300
    const out = []
    if (n > max) out.push({ file: 'SKILL.md', line: 1, evidence: `${n} 行 > 硬上限 ${max}`, fix: '把细节拆进 references/，主文件只留决策与索引' })
    else if (n > warn) out.push({ file: 'SKILL.md', line: 1, evidence: `${n} 行 > 建议 ${warn}`, fix: '检查是否有可拆走的清单/案例' })
    /* 读取成本：SKILL.md 是一次性读入的常驻文本，中文约 1 字 ≈ 1 token */
    const chars = ctx.metrics.mainChars
    const charCap = ctx.config.maxChars ?? 12000
    if (chars > charCap) out.push({ level: 'warn', file: 'SKILL.md', line: 1, evidence: `${chars} 字 > 建议 ${charCap}（约 ${Math.round(chars / 1000)}k token 级）`, fix: '拆进 references，主文件只留索引' })
    return out
  },
}
