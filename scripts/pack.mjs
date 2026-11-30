#!/usr/bin/env node
/**
 * pack — 把技能打包成「平台可上传」的商店形态（零依赖）
 * ============================================================
 * 平台硬规则（L1，《WorkBuddy 技能规范》§2.1/§2.4，原文第 174 行）：
 *   **zip 第一层必须直接是 `SKILL.md`，不得多套一层目录。**
 *   错误示例：`commission-calc-toolkit/SKILL.md`。
 * 所以默认布局是 `flat`：zip 内条目是 `SKILL.md`、`references/x.md`、`scripts/y.mjs`，
 * 没有 `skill-forge/` 这一层。需要给别的平台做「单顶层」包时用 `--layout single-top`。
 *
 * 商店只收平台目录树允许的东西（§2.1）：
 *   SKILL.md + references/ + scripts/ + templates/（+ assets/ 作为 templates 补充）
 * 开发材料一律不进包：README / CHANGELOG / LICENSE / PROVENANCE / package.json /
 * evals.json / config / contracts / bin / test / .github。
 * 规则源码从仓库的 `rules/` 重映射到包内 `scripts/rules/`，让 `scripts/skill-lint.mjs`
 * 在包里仍能找到全部判据（否则「零规则也全绿」）。
 *
 * 深层路径拍平到 ≤2：`references/a/b.md → references/a__b.md`；映射由进包集合派生，
 * 文档引用按同一张表改写；引用了不在本包的路径补「（不在本包）」。
 *
 * 用法：node scripts/pack.mjs [--write] [--layout flat|single-top] [--out <dir>] [--no-zip]
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { makeZip, listZipNames } from './zip.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MAX_BYTES = 5 * 1024 * 1024

/** 商店根文件（只有 SKILL.md；其余都是开发材料） */
const STORE_ROOT_FILES = ['SKILL.md']
/** 商店允许的目录（平台 §2.1 的目录树） */
const STORE_DIRS = ['references', 'templates', 'scripts']
/** 从仓库目录重映射到包内路径（规则要能被包内脚本找到） */
const REMAP = { 'rules': 'scripts/rules' }
const SKIP = new Set(['test', 'dist', '.git', '.github', 'node_modules'])
const FLATTEN_HEADS = new Set(['references', 'templates', 'scripts', 'assets'])

export const flattenRel = (rel) => {
  const segs = rel.split('/')
  if (segs.length <= 2 || !FLATTEN_HEADS.has(segs[0])) return rel
  return `${segs[0]}/${segs.slice(1).join('__')}`
}
export const unflattenRel = (rel) => {
  const segs = rel.split('/')
  if (segs.length !== 2 || !FLATTEN_HEADS.has(segs[0]) || !segs[1].includes('__')) return rel
  return `${segs[0]}/${segs[1].split('__').join('/')}`
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex')

function walk(dir, relBase, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (SKIP.has(e.name)) continue
    const abs = path.join(dir, e.name)
    const rel = relBase ? `${relBase}/${e.name}` : e.name
    if (e.isDirectory()) walk(abs, rel, out)
    else if (!/\.zip$/i.test(e.name)) out.push({ from: abs, rel })
  }
}

/** 收集进包文件（仓库相对路径），并做 rules → scripts/rules 的重映射 */
export function collectStore() {
  const out = []
  for (const f of STORE_ROOT_FILES) {
    const abs = path.join(ROOT, f)
    if (fs.existsSync(abs)) out.push({ from: abs, rel: f })
  }
  for (const d of STORE_DIRS) {
    const abs = path.join(ROOT, d)
    if (fs.existsSync(abs)) walk(abs, d, out)
  }
  const rulesDir = path.join(ROOT, 'rules')
  if (fs.existsSync(rulesDir)) {
    const tmp = []
    walk(rulesDir, 'rules', tmp)
    for (const r of tmp) out.push({ from: r.from, rel: `${REMAP.rules}/${r.rel.slice('rules/'.length)}` })
  }
  return out
}

function buildMap(rels) {
  const map = new Map()
  const used = new Map()
  for (const r of rels) {
    const f = flattenRel(r)
    if (f === r) continue
    if (used.has(f)) throw new Error(`拍平撞名：${r} 与 ${used.get(f)} → ${f}`)
    used.set(f, r)
    map.set(r, f)
  }
  return map
}

const REF_RE = /`([A-Za-z0-9_./\u4e00-\u9fa5-]+\.(?:md|mjs|cjs|js|json|ya?ml|txt|html|tpl))`/g
const KNOWN = new Set(['references', 'templates', 'scripts', 'rules'])
const REF_EXEMPT = /不在本包|开源仓|源仓|不随包/

function transformDoc(text, map, packaged) {
  let out = text
  for (const k of [...map.keys()].sort((a, b) => b.length - a.length)) out = out.split(k).join(map.get(k))
  return out.split(/\r?\n/).map((line) => {
    if (REF_EXEMPT.test(line)) return line
    return line.replace(REF_RE, (whole, p) => {
      const clean = p.replace(/^\.\//, '')
      if (!KNOWN.has(clean.split('/')[0])) return whole
      return packaged.has(clean) ? whole : whole + '（不在本包）'
    })
  }).join('\n')
}

export function pack({ write = false, outDir = path.join(ROOT, 'dist', 'skill-forge'), zip = true, layout = 'flat' } = {}) {
  if (!['flat', 'single-top'].includes(layout)) throw new Error(`未知 layout：${layout}（flat | single-top）`)
  const picks = collectStore()
  const rels = picks.map((p) => p.rel)
  const map = buildMap(rels)
  const packed = new Set(picks.map((p) => flattenRel(p.rel)))
  const files = []
  for (const p of picks) {
    const to = flattenRel(p.rel)
    let buf = fs.readFileSync(p.from)
    if (to.endsWith('.md')) buf = Buffer.from(transformDoc(buf.toString('utf8'), map, packed), 'utf8')
    files.push({ to, buf })
  }
  const total = files.reduce((n, f) => n + f.buf.length, 0)
  const deep = files.map((f) => f.to).filter((rel) => rel.split('/').length - 1 > 2)
  if (deep.length) throw new Error(`深度 >2：${deep.slice(0, 5).join(', ')}`)
  if (total > MAX_BYTES) throw new Error(`总大小 ${(total / 1024 / 1024).toFixed(2)} MB > 5 MB`)
  if (!files.some((f) => f.to === 'SKILL.md')) throw new Error('包内缺 SKILL.md')
  const manifest = files.slice().sort((a, b) => a.to.localeCompare(b.to)).map((f) => `${sha256(f.buf)}  ${f.to}`).join('\n') + '\n'
  if (!write) return { ok: true, dryRun: true, layout, files: files.length, bytes: total, manifest }
  fs.rmSync(outDir, { recursive: true, force: true })
  for (const f of files) {
    const abs = path.join(outDir, f.to)
    fs.mkdirSync(path.dirname(abs), { recursive: true })
    fs.writeFileSync(abs, f.buf)
  }
  fs.writeFileSync(path.join(outDir, 'MANIFEST.sha256'), manifest, 'utf8')
  let zipPath = null
  if (zip) {
    const entries = []
    const walkZip = (dir, relBase) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        if (e.isFile() && e.name === 'MANIFEST.sha256') continue // 自带清单不进 zip
        const abs = path.join(dir, e.name)
        const rel = relBase ? `${relBase}/${e.name}` : e.name
        if (e.isDirectory()) walkZip(abs, rel)
        else entries.push({ name: layout === 'single-top' ? `skill-forge/${rel}` : rel, data: fs.readFileSync(abs) })
      }
    }
    walkZip(outDir, '')
    /* 平台按「第一层是 SKILL.md」判；显式置顶，不依赖字母序 */
    entries.sort((a, b) => {
      const rank = (n) => (n === 'SKILL.md' || n === 'skill-forge/SKILL.md' ? 0 : 1)
      return rank(a.name) - rank(b.name) || a.name.localeCompare(b.name)
    })
    const zipBuf = makeZip(entries)
    zipPath = path.join(path.dirname(outDir), `${path.basename(outDir)}-store.zip`)
    fs.writeFileSync(zipPath, zipBuf)
    const names = listZipNames(zipBuf)
    if (names.length !== entries.length) throw new Error(`zip 回读条目数不符：${names.length} != ${entries.length}`)
    const bad = names.filter((n) => n.includes('//') || n.split('/').length - 1 > 2)
    if (bad.length) throw new Error(`zip 条目路径异常：${bad.slice(0, 3).join(', ')}`)
    if (layout === 'flat') assertFlatLayout(names)
  }
  return { ok: true, dryRun: false, layout, files: files.length, bytes: total, outDir, zipPath, flattened: map.size }
}

/**
 * flat 布局硬校验（导出以便测试：这条判据必须能红）
 * 规则：《WorkBuddy 技能规范》§2.4「zip 第一层必须直接是 SKILL.md，不得多套一层目录」。
 */
export function assertFlatLayout(names) {
  if (!names.length) throw new Error('zip 为空')
  if (names[0] !== 'SKILL.md') throw new Error(`flat 布局首个条目必须是 SKILL.md，实际 ${names[0]}`)
  const allowedDirs = new Set(['references', 'templates', 'scripts'])
  const illegal = [...new Set(names.filter((n) => n.includes('/')).map((n) => n.split('/')[0]))]
    .filter((d) => !allowedDirs.has(d))
  if (illegal.length) throw new Error(`flat 布局出现顶层目录：${illegal.join(', ')}`)
  return true
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const argv = process.argv.slice(2)
  try {
    const outIdx = argv.indexOf('--out')
    const layoutIdx = argv.indexOf('--layout')
    const r = pack({
      write: argv.includes('--write'),
      zip: !argv.includes('--no-zip'),
      layout: layoutIdx >= 0 ? argv[layoutIdx + 1] : 'flat',
      outDir: outIdx >= 0 ? path.resolve(argv[outIdx + 1]) : undefined,
    })
    if (r.dryRun) console.log(`[dry] ${r.layout} / ${r.files} 文件 / ${(r.bytes / 1024).toFixed(0)} KB（加 --write 才落盘）`)
    else console.log(`已生成 ${r.outDir}（${r.layout}）：${r.files} 文件 / ${(r.bytes / 1024).toFixed(0)} KB / 拍平 ${r.flattened} 个深层路径${r.zipPath ? `；zip ${(fs.statSync(r.zipPath).size / 1024).toFixed(0)} KB` : ''}`)
  } catch (e) {
    console.error(`打包失败：${e.message}`)
    process.exit(1)
  }
}
