#!/usr/bin/env node
/**
 * init — 从模板起一个新技能（零依赖）
 * ============================================================
 * 只生成「能过 lint 的最小骨架」，不生成内容：内容要你自己蒸馏（见 references/01–03）。
 *
 * 用法：
 *   node scripts/init.mjs <目标目录> [--name slug] [--display "中文名"] [--author 名字] [--force]
 *
 * 产出：SKILL.md / references/INDEX.md / evals.json / .gitignore
 * 拒绝：目标目录已有文件且未加 --force（防覆盖）。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const FALLBACKS = {
  '{{name}}': 'my-skill',
  '{{中文名 · 具体任务}}': '我的技能 · 具体任务',
  '{{English Name · Concrete Task}}': 'My Skill · Concrete Task',
  '{{触发场景：具体任务 + 对象}}': '完成某个具体任务',
  '{{两三个关键能力}}': '关键能力一、关键能力二',
  '{{明确不该用的场景}}': '纯问答、单纯写文档',
  '{{一两句中文简介，写清交付什么。}}': '把输入整理成可验收的交付物。',
  '{{One or two sentences: what it delivers.}}': 'Turns inputs into verifiable deliverables.',
  '{{作者}}': 'unknown',
  '{{意图一：新建}}': '帮我从零做一份…',
  '{{意图二：修问题}}': '这份…有问题，帮我查一下',
  '{{意图三：边界/不该用}}': '这个场景你适用吗？',
  '{{intent 1}}': 'Help me build one from scratch',
  '{{intent 2}}': 'Something is wrong, diagnose it',
  '{{intent 3}}': 'Does this scenario apply to you?',
  '{{它只值模型不知道的那部分——写出那部分是什么。}}': '先写清「模型不知道的那部分」是什么。',
  '{{三条具体触发场景}}': '①从零做一份 ②修已有产出 ③判断适用性',
  '{{两条不适用，写清去用别的什么}}': '①纯问答 ②与其无关的排版任务',
  '{{条件}}': '输入满足的条件',
  '{{阈值/规则}}': 'if → then 的判定',
  '{{动作}}': '执行的动作',
  '{{步骤一}}': '读懂输入',
  '{{步骤二}}': '产出骨架',
  '{{步骤三}}': '按判断规则落地',
  '{{}}': '产出物',
  '{{现象}}': '用户抱怨的现象',
  '{{根因}}': '真正的原因',
  '{{修法}}': '可执行的修法',
  '{{用户最终拿到什么：文件/字段/格式}}': '一个文件 / 结构化的字段 / 可直接使用的文本',
  '{{config 文件}}': 'skill-forge.config.json',
  '{{rules 目录}}': 'rules/',
}

export function renderTemplate(tpl, vars) {
  let out = tpl
  for (const [k, v] of Object.entries(vars)) out = out.split(k).join(v)
  for (const [k, v] of Object.entries(FALLBACKS)) out = out.split(k).join(v)
  out = out.replace(/\{\{[^}]*\}\}/g, '示例：按需替换')
  return out
}

export function initSkill({ dir, name, display, author, force = false }) {
  const abs = path.resolve(dir)
  if (fs.existsSync(abs) && fs.readdirSync(abs).length && !force) {
    throw new Error(`目录非空：${abs}（确要写入加 --force）`)
  }
  const slug = name ?? path.basename(abs)
  const skillTpl = fs.readFileSync(path.join(ROOT, 'templates', 'SKILL.md.tpl'), 'utf8')
  const evalsTpl = fs.readFileSync(path.join(ROOT, 'templates', 'evals.json.tpl'), 'utf8')
  const files = {
    'SKILL.md': renderTemplate(skillTpl, {
      '{{name}}': slug,
      '{{中文名 · 具体任务}}': display ?? `${slug} · 待定任务`,
      '{{作者}}': author ?? 'unknown',
    }),
    'references/INDEX.md': '# references 索引\n\n| 文件 | 什么时候读 |\n|---|---|\n| （暂无深层文档） | 需要时在此登记 |\n',
    'evals.json': evalsTpl.replace(/\{\{[^}]*\}\}/g, '示例：按需替换为真实任务'),
    '.gitignore': 'node_modules/\ndist/\n*.zip\n',
  }
  for (const [rel, text] of Object.entries(files)) {
    const p = path.join(abs, rel)
    fs.mkdirSync(path.dirname(p), { recursive: true })
    fs.writeFileSync(p, text, 'utf8')
  }
  return { dir: abs, files: Object.keys(files) }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const argv = process.argv.slice(2)
  const flag = (k, d = null) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d }
  const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')))
  const dir = positional[0]
  if (!dir) { console.error('用法：node scripts/init.mjs <目标目录> [--name slug] [--display "中文名"] [--author 名字] [--force]'); process.exit(2) }
  try {
    const r = initSkill({ dir, name: flag('--name'), display: flag('--display'), author: flag('--author'), force: argv.includes('--force') })
    console.log(`已生成技能骨架：${r.dir}`)
    for (const f of r.files) console.log(`  + ${f}`)
    console.log(`\n下一步：\n  1. 按 references 的方法蒸馏内容（两窗口 → 价值筛选 → 三步脱水）\n  2. node bin/skill-forge.mjs lint "${r.dir}"\n  3. node bin/skill-forge.mjs pack --write（在技能目录内）`)
  } catch (e) {
    console.error(`init 失败：${e.message}`)
    process.exit(1)
  }
}
