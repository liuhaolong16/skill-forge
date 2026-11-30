#!/usr/bin/env node
/**
 * skill-lint — 技能体检（零依赖）
 * ============================================================
 * 判据来自「技能越写越蠢」的三条机制与 WorkBuddy/官方元数据规范：
 *   L1 行数 / L2 元数据与触发词 / L3 反模式 / L4 引用闭包 /
 *   L5 秘密 / L6 占位残留 / L7 评估集（可选）
 *
 * 设计原则：
 *   · 规则是插件（rules/builtin/*.mjs，或 --rules-dir 追加），核心不含具体判据；
 *   · 每条 finding 必带 文件:行号；
 *   · 输出 JSON 带 schemaVersion，下游只依赖 contracts/lint-report.schema.json；
 *   · 退出码：0 过 / 1 有 FAIL / 2 用法错。
 *
 * 用法：
 *   node scripts/skill-lint.mjs [技能目录] [--json] [--strict] [--rules-dir <dir>] [--max-lines 500]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(HERE, '..')
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.github', '.audit-tmp'])

export const DEFAULT_CONFIG = {
  configVersion: 1,
  maxLines: 500,
  warnLines: 300,
  examplesMax: 3,
  requiredPhrases: ['当用户', '不适用于'],
  hardWordDensity: 8,
  ruleLevels: { 'L7-evals': 'warn' },
  rules: { disabled: [] },
}

export function loadConfig(dir = ROOT) {
  const p = path.join(dir, 'skill-forge.config.json')
  try {
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'))
    return { ...DEFAULT_CONFIG, ...raw, rules: { ...DEFAULT_CONFIG.rules, ...(raw.rules ?? {}) }, ruleLevels: { ...DEFAULT_CONFIG.ruleLevels, ...(raw.ruleLevels ?? {}) } }
  } catch {
    return { ...DEFAULT_CONFIG }
  }
}

export function collectFiles(skillDir) {
  const files = new Map()
  const walk = (cur) => {
    for (const e of fs.readdirSync(cur, { withFileTypes: true })) {
      if (SKIP_DIRS.has(e.name)) continue
      const abs = path.join(cur, e.name)
      if (e.isDirectory()) { walk(abs); continue }
      const rel = path.relative(skillDir, abs).split(path.sep).join('/')
      const text = fs.readFileSync(abs, 'utf8')
      files.set(rel, { text, lines: text.split(/\r?\n/) })
    }
  }
  walk(skillDir)
  return files
}

export function computeMetrics(files) {
  const main = files.get('SKILL.md')
  const longParagraphs = []
  for (const [rel, f] of files) {
    if (!rel.endsWith('.md')) continue
    /* 跳过 YAML frontmatter：它不是正文段落 */
    let i0 = 0
    if (f.lines[0]?.trim() === '---') {
      const end = f.lines.findIndex((l, i) => i > 0 && l.trim() === '---')
      if (end > 0) i0 = end + 1
    }
    let start = i0
    let buf = []
    /** 结构行（表格/列表/标题/引用/代码围栏）不是「长段落」，各自成单元，不并入正文段 */
    const STRUCT = /^\s*(\||[-*+]\s|\d+\.\s|#{1,6}\s|>|```)/
    const flush = (nextLine) => {
      const len = buf.join('').length
      if (len > 400) longParagraphs.push({ rel, line: start + 1, len })
      buf = []
      start = nextLine
    }
    let inFence = false
    for (let i = i0; i < f.lines.length; i++) {
      const line = f.lines[i]
      if (/^\s*```/.test(line)) { inFence = !inFence; flush(i + 1); continue }
      if (inFence) continue
      if (line.trim() === '' || STRUCT.test(line)) { flush(i + 1); continue }
      if (!buf.length) start = i
      buf.push(line.trim())
    }
    const len = buf.join('').length
    if (len > 400) longParagraphs.push({ rel, line: start + 1, len })
  }
  return {
    mainLines: main ? main.lines.length : 0,
    mainChars: main ? main.text.length : 0,
    longParagraphs,
  }
}

/** 工具版本：源仓读 package.json；商店包没有 package.json，回落到 SKILL.md 的 version */
function toolVersion() {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version } catch {}
  try {
    const m = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8').match(/^version:\s*(.+)$/m)
    if (m) return m[1].trim()
  } catch {}
  return '0.0.0'
}

async function loadRules(dirs) {
  const rules = []
  /* 递归收集：源仓是 rules/builtin/x.mjs，商店包被拍平成 rules/builtin__x.mjs —— 两种都要认 */
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const abs = path.join(dir, e.name)
      if (e.isDirectory()) { walk(abs); continue }
      if (e.name.endsWith('.mjs')) found.push(abs)
    }
  }
  const found = []
  for (const dir of dirs) walk(dir)
  /* 商店包里规则被拍平成 scripts/rules__builtin__x.mjs，也要认 */
  const flatRulesDir = path.join(ROOT, 'scripts')
  if (fs.existsSync(flatRulesDir)) {
    for (const name of fs.readdirSync(flatRulesDir)) {
      if (/^rules__.*\.mjs$/.test(name)) found.push(path.join(flatRulesDir, name))
    }
  }
  for (const file of found) {
    const mod = await import(pathToFileURL(file).href)
    const r = mod.rule ?? mod.default
    if (!r || !r.id || typeof r.run !== 'function') throw new Error(`规则模块缺 {id, run}：${path.basename(file)}`)
    rules.push(r)
  }
  return rules
}

export async function lint({ skillDir = ROOT, rulesDir = null, config = null, strict = false } = {}) {
  const cfg = config ?? loadConfig(skillDir)
  cfg.maxLines = cfg.maxLines ?? 500
  const files = collectFiles(skillDir)
  const metrics = computeMetrics(files)
  /* 源仓：rules/builtin/*.mjs；商店包：规则被重映射到 scripts/rules/ 并拍平 —— 都从这两个根递归收 */
  const builtinDirs = [path.join(ROOT, 'rules'), path.join(ROOT, 'scripts', 'rules')]
  const dirs = [...builtinDirs, ...(rulesDir ? [path.resolve(rulesDir)] : [])]
  const rules = (await loadRules(dirs)).filter((r) => !(cfg.rules?.disabled ?? []).includes(r.id))
  const findings = []
  for (const r of rules) {
    let raw = []
    try { raw = r.run({ skillDir, files, config: cfg, metrics }) ?? [] }
    catch (e) { raw = [{ file: 'SKILL.md', line: 1, evidence: `规则 ${r.id} 崩溃：${e.message}`, fix: '修规则或移除该规则' }] }
    const ruleLevel = cfg.ruleLevels?.[r.id] ?? r.level ?? 'fail'
    for (const x of raw) findings.push({ id: r.id, ...x, level: x.level ?? ruleLevel })
  }
  const fails = findings.filter((f) => f.level === 'fail')
  const warns = findings.filter((f) => f.level === 'warn')
  const ok = fails.length === 0 && (!strict || warns.length === 0)
  /* 质量分（借鉴竞品「0–100 评分」的做法，公式写死、可复算）：fail 每条 -10，warn 每条 -3，下限 0 */
  const score = Math.max(0, 100 - fails.length * 10 - warns.length * 3)
  return {
    schemaVersion: 1,
    tool: 'skill-lint',
    version: toolVersion(),
    skillDir: path.resolve(skillDir),
    ok,
    score,
    counts: { fail: fails.length, warn: warns.length, info: findings.length - fails.length - warns.length },
    metrics,
    findings,
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const argv = process.argv.slice(2)
  const flag = (k, d = null) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d }
  const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')))
  const skillDir = path.resolve(positional[0] ?? '.')
  if (!fs.existsSync(skillDir)) { console.error(`技能目录不存在：${skillDir}`); process.exit(2) }
  const config = loadConfig(skillDir)
  const maxLines = flag('--max-lines')
  if (maxLines) config.maxLines = Number(maxLines)
  const r = await lint({ skillDir, rulesDir: flag('--rules-dir'), config, strict: argv.includes('--strict') })
  const jsonOut = flag('--json-out')
  if (jsonOut) {
    /* 直接写 UTF-8 无 BOM：PowerShell 的 `>` 重定向会写成 UTF-16LE，JSON.parse 读不了 */
    fs.writeFileSync(path.resolve(jsonOut), JSON.stringify(r, null, 2) + '\n', 'utf8')
  }
  if (argv.includes('--json')) {
    console.log(JSON.stringify(r, null, 2))
  } else {
    console.log(`\nskill-lint · ${r.skillDir}`)
    console.log(`SKILL.md ${r.metrics.mainLines} 行 / ${r.metrics.mainChars} 字 · 质量分 ${r.score} · ${r.counts.fail} fail · ${r.counts.warn} warn`)
    console.log('─'.repeat(64))
    for (const f of r.findings) console.log(`[${f.level.toUpperCase()}] ${f.id} ${f.file}:${f.line}  ${f.evidence}\n        修法：${f.fix}`)
    console.log('─'.repeat(64))
    console.log(r.ok ? 'PASS' : `FAIL（${r.counts.fail} 条）`)
  }
  process.exit(r.ok ? 0 : 1)
}
