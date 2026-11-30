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
    if (n > max) return [{ file: 'SKILL.md', line: 1, evidence: `${n} 行 > 硬上限 ${max}`, fix: '把细节拆进 references/，主文件只留决策与索引' }]
    if (n > warn) return [{ file: 'SKILL.md', line: 1, evidence: `${n} 行 > 建议 ${warn}`, fix: '检查是否有可拆走的清单/案例' }]
    return []
  },
}
