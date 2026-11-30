#!/usr/bin/env node
/**
 * pack — 把技能打包成商店形态（零依赖）
 * ============================================================
 * 平台解析器约束（绘卷 1.1.10 实证）：外层 zip 条目深度必须 ≤2。
 * 所以深层路径进包时拍平：`references/a/b.md → references/a__b.md`；
 * 映射表由「进包集合」派生（不手写清单），文档引用按同一张表改写，
 * 引用了不在本包的路径则补「（不在本包）」。
 *
 * 不进包：test/ dist/ .git/ .github/ node_modules/ *.zip
 * 断言：单顶层、深度 ≤2、总大小 ≤5 MB、MANIFEST 与字节一致。
 *
 * 用法：node scripts/pack.mjs [--write] [--out dist/skill-forge-store] [--no-zip]
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { makeZip, listZipNames } from './zip.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MAX_BYTES = 5 * 1024 * 1024
const ROOT_FILES = ['SKILL.md', 'README.md', 'CHANGELOG.md', 'LICENSE', 'PROVENANCE.md', 'PLATFORM-DELIVERY.md', 'package.json', 'skill-forge.config.json', 'evals.json']
const DIRS = ['references', 'templates', 'rules', 'contracts', 'scripts', 'bin']
const SKIP = new Set(['test', 'dist', '.git', '.github', 'node_modules'])
const FLATTEN_HEADS = new Set(['references', 'templates', 'rules', 'contracts', 'scripts', 'bin', 'docs'])
const PREFIX = 'skill-forge/'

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

function collect() {
  const out = []
  for (const f of ROOT_FILES) {
    const abs = path.join(ROOT, f)
    if (fs.existsSync(abs)) out.push({ from: abs, rel: f })
  }
  const walk = (dir, relBase) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (SKIP.has(e.name)) continue
      const abs = path.join(dir, e.name)
      const rel = `${relBase}/${e.name}`
      if (e.isDirectory()) walk(abs, rel)
      else if (!/\.zip$/i.test(e.name)) out.push({ from: abs, rel })
    }
  }
  for (const d of DIRS) {
    const abs = path.join(ROOT, d)
    if (fs.existsSync(abs)) walk(abs, d)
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
const KNOWN = new Set(['references', 'templates', 'rules', 'contracts', 'scripts', 'bin', 'docs'])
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

export function pack({ write = false, outDir = path.join(ROOT, 'dist', 'skill-forge'), zip = true } = {}) {
  const picks = collect()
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
  const manifest = files.slice().sort((a, b) => a.to.localeCompare(b.to)).map((f) => `${sha256(f.buf)}  ${f.to}`).join('\n') + '\n'
  if (!write) return { ok: true, dryRun: true, files: files.length, bytes: total, manifest }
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
        const abs = path.join(dir, e.name)
        const rel = relBase ? `${relBase}/${e.name}` : e.name
        if (e.isDirectory()) walkZip(abs, rel)
        else entries.push({ name: `${PREFIX}${rel}`, data: fs.readFileSync(abs) })
      }
    }
    walkZip(outDir, '')
    const zipBuf = makeZip(entries)
    /* 目录名与 skill name 对齐（dist/skill-forge），zip 仍叫 skill-forge-store.zip 便于识别形态 */
    zipPath = path.join(path.dirname(outDir), `${path.basename(outDir)}-store.zip`)
    fs.writeFileSync(zipPath, zipBuf)
    const names = listZipNames(zipBuf)
    if (names.length !== entries.length) throw new Error(`zip 回读条目数不符：${names.length} != ${entries.length}`)
    const bad = names.filter((n) => n.includes('//') || n.split('/').length - 1 > 2)
    if (bad.length) throw new Error(`zip 条目路径异常（重复斜杠或深度 >2）：${bad.slice(0, 3).join(', ')}`)
  }
  return { ok: true, dryRun: false, files: files.length, bytes: total, outDir, zipPath, flattened: map.size }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const argv = process.argv.slice(2)
  try {
    const outIdx = argv.indexOf('--out')
    const r = pack({ write: argv.includes('--write'), zip: !argv.includes('--no-zip'), outDir: outIdx >= 0 ? path.resolve(argv[outIdx + 1]) : undefined })
    if (r.dryRun) console.log(`[dry] ${r.files} 文件 / ${(r.bytes / 1024).toFixed(0)} KB（加 --write 才落盘）`)
    else console.log(`已生成 ${r.outDir}：${r.files} 文件 / ${(r.bytes / 1024).toFixed(0)} KB / 拍平 ${r.flattened} 个深层路径${r.zipPath ? `；zip ${(fs.statSync(r.zipPath).size / 1024).toFixed(0)} KB` : ''}`)
  } catch (e) {
    console.error(`打包失败：${e.message}`)
    process.exit(1)
  }
}
