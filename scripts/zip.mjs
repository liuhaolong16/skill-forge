#!/usr/bin/env node
/**
 * 最小 zip writer（零依赖）
 * ============================
 * 为什么不引第三方：技能要「零依赖可分发包」，一个解压用户就要多装包的 zip 库会让
 * 整个技能失去「clone 下来就能跑」的性质。
 *
 * 只实现需要的部分：store / deflate 两种方法、UTF-8 文件名（flag bit 11）、
 * 中央目录 + EOCD。不支持 zip64（>4GB 或 >65535 条目时直接抛错，不静默截断）。
 *
 * 校验口径：写完后由调用方用 `unzipEntries(Buffer)` 读回来比条目名与字节，
 * 不只信写出来的头。
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function dosDateTime(date = new Date()) {
  const year = Math.max(1980, date.getFullYear())
  const time = ((date.getHours() & 0x1f) << 11) | ((date.getMinutes() & 0x3f) << 5) | ((date.getSeconds() / 2) & 0x1f)
  const day = (((year - 1980) & 0x7f) << 9) | (((date.getMonth() + 1) & 0x0f) << 5) | (date.getDate() & 0x1f)
  return { time, day }
}

const UTF8_FLAG = 0x0800

/**
 * @param {{name:string, data:Buffer, mtime?:Date}[]} entries  name 用 `/` 分隔的相对路径
 * @returns {Buffer}
 */
export function makeZip(entries) {
  if (entries.length > 65535) throw new Error(`条目数 ${entries.length} 超过 zip 上限 65535（不做 zip64）`)
  const chunks = []
  const central = []
  let offset = 0
  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, 'utf8')
    const data = e.data
    if (data.length > 0xffffffff) throw new Error(`文件过大，不支持 zip64：${e.name}`)
    const deflated = zlib.deflateRawSync(data, { level: 9 })
    const useDeflate = deflated.length < data.length
    const body = useDeflate ? deflated : data
    const method = useDeflate ? 8 : 0
    const crc = crc32(data)
    const { time, day } = dosDateTime(e.mtime ?? new Date())

    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(UTF8_FLAG, 6)
    local.writeUInt16LE(method, 8)
    local.writeUInt16LE(time, 10)
    local.writeUInt16LE(day, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(body.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    local.writeUInt16LE(0, 28)
    chunks.push(local, nameBuf, body)

    const cd = Buffer.alloc(46)
    cd.writeUInt32LE(0x02014b50, 0)
    cd.writeUInt16LE(20, 4)
    cd.writeUInt16LE(20, 6)
    cd.writeUInt16LE(UTF8_FLAG, 8)
    cd.writeUInt16LE(method, 10)
    cd.writeUInt16LE(time, 12)
    cd.writeUInt16LE(day, 14)
    cd.writeUInt32LE(crc, 16)
    cd.writeUInt32LE(body.length, 20)
    cd.writeUInt32LE(data.length, 24)
    cd.writeUInt16LE(nameBuf.length, 28)
    cd.writeUInt16LE(0, 30)
    cd.writeUInt16LE(0, 32)
    cd.writeUInt16LE(0, 34)
    cd.writeUInt16LE(0, 36)
    cd.writeUInt32LE(0, 38)
    cd.writeUInt32LE(offset, 42)
    central.push(cd, nameBuf)

    offset += local.length + nameBuf.length + body.length
  }
  const centralBuf = Buffer.concat(central)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(centralBuf.length, 12)
  eocd.writeUInt32LE(offset, 16)
  eocd.writeUInt16LE(0, 20)
  return Buffer.concat([...chunks, centralBuf, eocd])
}

/** 读回条目名（只读中央目录，用于写后自检；不做解压） */
export function listZipNames(buf) {
  const eocdIdx = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  if (eocdIdx < 0) throw new Error('不是合法 zip：找不到 EOCD')
  const total = buf.readUInt16LE(eocdIdx + 10)
  let ptr = buf.readUInt32LE(eocdIdx + 16)
  const names = []
  for (let i = 0; i < total; i++) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) throw new Error(`中央目录第 ${i} 条签名不符`)
    const nameLen = buf.readUInt16LE(ptr + 28)
    const extraLen = buf.readUInt16LE(ptr + 30)
    const commentLen = buf.readUInt16LE(ptr + 32)
    names.push(buf.slice(ptr + 46, ptr + 46 + nameLen).toString('utf8'))
    ptr += 46 + nameLen + extraLen + commentLen
  }
  return names
}

export function zipDir(dir, { root = '' } = {}) {
  const entries = []
  const walk = (cur) => {
    for (const e of fs.readdirSync(cur, { withFileTypes: true })) {
      const abs = path.join(cur, e.name)
      if (e.isDirectory()) walk(abs)
      else {
        const rel = path.relative(dir, abs).split(path.sep).join('/')
        entries.push({ name: root ? `${root}/${rel}` : rel, data: fs.readFileSync(abs), mtime: fs.statSync(abs).mtime })
      }
    }
  }
  walk(dir)
  return entries.sort((a, b) => a.name.localeCompare(b.name))
}
