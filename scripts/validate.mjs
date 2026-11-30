#!/usr/bin/env node
/**
 * validate — 用仓内契约校验 JSON（零依赖，只实现用到的 JSON Schema 子集）
 * ============================================================
 * 支持：type / required / properties / additionalProperties(bool|schema) /
 *      items / enum / const / pattern / minimum / maximum / minItems / maxLength / oneOf
 *
 * 用法：
 *   node scripts/validate.mjs <json文件> --schema contracts/evals.schema.json
 *   node scripts/validate.mjs --all          # evals.json + 三份契约自检
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export function validateAgainst(schema, data, at = '$') {
  const errs = []
  const t = schema.type
  const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v)
  if (t) {
    const actual = typeOf(data)
    const ok = t === 'number' ? actual === 'number' || actual === 'integer' : actual === t
    if (!ok) return [`${at}: 期望 ${t}，实际 ${actual}`]
  }
  if (schema.const !== undefined && data !== schema.const) errs.push(`${at}: 应为常量 ${JSON.stringify(schema.const)}`)
  if (schema.enum && !schema.enum.includes(data)) errs.push(`${at}: 不在枚举 ${schema.enum.join('|')}`)
  if (schema.pattern && typeof data === 'string' && !new RegExp(schema.pattern).test(data)) errs.push(`${at}: 不匹配 ${schema.pattern}`)
  if (typeof data === 'string' && schema.maxLength && data.length > schema.maxLength) errs.push(`${at}: 长度 ${data.length} > ${schema.maxLength}`)
  if (typeof data === 'number') {
    if (schema.minimum !== undefined && data < schema.minimum) errs.push(`${at}: ${data} < ${schema.minimum}`)
    if (schema.maximum !== undefined && data > schema.maximum) errs.push(`${at}: ${data} > ${schema.maximum}`)
  }
  if (Array.isArray(data)) {
    if (schema.minItems && data.length < schema.minItems) errs.push(`${at}: 条目 ${data.length} < ${schema.minItems}`)
    if (schema.items) data.forEach((v, i) => errs.push(...validateAgainst(schema.items, v, `${at}[${i}]`)))
  }
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    for (const k of schema.required ?? []) if (!(k in data)) errs.push(`${at}: 缺必填 ${k}`)
    const props = schema.properties ?? {}
    for (const [k, v] of Object.entries(data)) {
      if (props[k]) errs.push(...validateAgainst(props[k], v, `${at}.${k}`))
      else if (schema.additionalProperties === false) errs.push(`${at}: 未声明字段 ${k}`)
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') errs.push(...validateAgainst(schema.additionalProperties, v, `${at}.${k}`))
    }
  }
  if (schema.oneOf) {
    const hits = schema.oneOf.filter((s) => validateAgainst(s, data, at).length === 0).length
    if (hits !== 1) errs.push(`${at}: oneOf 命中 ${hits} 个（应恰好 1 个）`)
  }
  return errs
}

export function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'))
}

export function validateFile(file, schemaPath) {
  const data = readJson(file)
  const schema = readJson(schemaPath)
  return validateAgainst(schema, data, path.basename(file))
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const argv = process.argv.slice(2)
  const dir = argv.includes('--all')
  const i = argv.indexOf('--schema')
  if (dir) {
    const cases = [
      ['evals.json', 'contracts/evals.schema.json'],
      ['contracts/lint-report.schema.json', null],
      ['contracts/pack-manifest.schema.json', null],
      ['contracts/evals.schema.json', null],
    ]
    let bad = 0
    for (const [file, schema] of cases) {
      const abs = path.join(ROOT, file)
      if (!fs.existsSync(abs)) { console.log(`[SKIP] ${file} 不存在`); continue }
      if (!schema) {
        try { readJson(abs); console.log(`[OK]   ${file} 可解析`) } catch (e) { bad++; console.log(`[FAIL] ${file} 解析失败：${e.message}`) }
        continue
      }
      const errs = validateFile(abs, path.join(ROOT, schema))
      if (errs.length) { bad++; console.log(`[FAIL] ${file}\n  ${errs.join('\n  ')}`) } else console.log(`[OK]   ${file} 符合 ${schema}`)
    }
    console.log('─'.repeat(48))
    console.log(bad ? `校验失败：${bad} 项` : '校验通过')
    process.exit(bad ? 1 : 0)
  }
  const file = argv.find((a) => !a.startsWith('--') && !(i >= 0 && argv[i + 1] === a))
  if (!file || i < 0) { console.error('用法：node scripts/validate.mjs <json文件> --schema <schema.json>  |  --all'); process.exit(2) }
  const errs = validateFile(path.resolve(file), path.resolve(argv[i + 1]))
  if (errs.length) { console.error(errs.join('\n')); process.exit(1) }
  console.log(`OK：${path.basename(file)} 符合 ${path.basename(argv[i + 1])}`)
}
