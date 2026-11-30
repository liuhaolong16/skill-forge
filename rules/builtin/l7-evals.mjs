/**
 * L7 · 评估集（可选）
 * 有 evals.json 且任务数 ≥3 才算「有评估」；没有只 WARN——小技能可以不做评估，
 * 但做产品级技能时应该有，否则无法证明它真的更好。
 */
export const rule = {
  id: 'L7-evals',
  title: '评估集',
  run(ctx) {
    const f = ctx.files.get('evals.json')
    if (!f) return [{ file: 'evals.json', line: 1, evidence: '没有评估集（evals.json）', fix: '用 templates/evals.json.tpl 建 3 任务 × 2 变体，做 A/B 盲评' }]
    try {
      const j = JSON.parse(f.text)
      const tasks = Array.isArray(j.tasks) ? j.tasks : []
      if (tasks.length < 3) return [{ file: 'evals.json', line: 1, evidence: `评估任务 ${tasks.length} 条 < 3`, fix: '补到 3 条以上，覆盖新建/修问题/边界' }]
      return []
    } catch (e) {
      return [{ file: 'evals.json', line: 1, evidence: `evals.json 解析失败：${e.message}`, fix: '修成合法 JSON' }]
    }
  },
}
