import { blocksFromHtml, chaptersFromBlocks, html, type BookText } from '../text'

export function isMobi(bytes: Uint8Array): boolean {
  const type = ascii(bytes, 60, 8)
  return type === 'BOOKMOBI' || type === 'TEXtREAd'
}

export function readMobi(bytes: Uint8Array, fallbackTitle: string): BookText {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const recordCount = view.getUint16(76)
  const offsets = Array.from({ length: recordCount }, (_, i) => view.getUint32(78 + i * 8))
  const record = (index: number) => bytes.subarray(offsets[index], index + 1 < recordCount ? offsets[index + 1] : bytes.length)
  const header = record(0)
  const headerView = new DataView(header.buffer, header.byteOffset, header.byteLength)
  const compression = headerView.getUint16(0)
  const textRecords = headerView.getUint16(8)
  if (headerView.getUint16(12) !== 0) throw new Error('This book is protected with DRM')
  const isMobiHeader = ascii(header, 16, 4) === 'MOBI'
  const mobiLength = isMobiHeader ? headerView.getUint32(20) : 0
  const encoding = isMobiHeader && headerView.getUint32(28) === 65001 ? 'utf-8' : 'windows-1252'
  const trailingFlags = isMobiHeader && mobiLength >= 0xe4 ? headerView.getUint16(0xf2) : 0
  const title = (isMobiHeader && mobiTitle(header, headerView, encoding)) || fallbackTitle

  const decompress =
    compression === 1
      ? (data: Uint8Array) => data
      : compression === 2
        ? palmDoc
        : compression === 17480
          ? huffCdic(record, headerView.getUint32(0x70), headerView.getUint32(0x74))
          : undefined
  if (!decompress) throw new Error('This Kindle file uses a format we can’t read')

  const parts: Uint8Array[] = []
  for (let i = 1; i <= textRecords && i < recordCount; i++) parts.push(decompress(withoutTrailingEntries(record(i), trailingFlags)))
  const source = new TextDecoder(encoding).decode(concat(parts))
  const marked = source.replace(/<mbp:pagebreak\s*\/?>/gi, '<hr data-pagebreak>')
  return { title, chapters: chaptersFromBlocks(blocksFromHtml(html(marked).body)) }
}

export function palmDoc(data: Uint8Array): Uint8Array {
  const output: number[] = []
  for (let i = 0; i < data.length;) {
    const c = data[i++]
    if (c === 0 || (c >= 0x09 && c <= 0x7f)) output.push(c)
    else if (c <= 0x08) for (let n = 0; n < c && i < data.length; n++) output.push(data[i++])
    else if (c >= 0xc0) output.push(0x20, c ^ 0x80)
    else {
      const pair = (c << 8) | data[i++]
      const distance = (pair >> 3) & 0x7ff
      const length = (pair & 7) + 3
      for (let n = 0; n < length; n++) output.push(output[output.length - distance])
    }
  }
  return Uint8Array.from(output)
}

function huffCdic(record: (index: number) => Uint8Array, first: number, count: number): (data: Uint8Array) => Uint8Array {
  const huff = record(first)
  const view = new DataView(huff.buffer, huff.byteOffset, huff.byteLength)
  if (ascii(huff, 0, 4) !== 'HUFF') throw new Error('This Kindle file uses a format we can’t read')
  const table1Offset = view.getUint32(8)
  const table2Offset = view.getUint32(12)
  const table1 = Array.from({ length: 256 }, (_, i) => {
    const value = view.getUint32(table1Offset + i * 4)
    const length = value & 0x1f
    return { length, terminal: (value & 0x80) !== 0, max: ((BigInt(value >>> 8) + 1n) << BigInt(32 - length)) - 1n }
  })
  const minimum: bigint[] = [0n]
  const maximum: bigint[] = [0n]
  for (let length = 1; length <= 32; length++) {
    minimum.push(BigInt(view.getUint32(table2Offset + (length - 1) * 8)) << BigInt(32 - length))
    maximum.push(((BigInt(view.getUint32(table2Offset + (length - 1) * 8 + 4)) + 1n) << BigInt(32 - length)) - 1n)
  }
  const dictionary: { data: Uint8Array; done: boolean }[] = []
  for (let i = 1; i < count; i++) {
    const cdic = record(first + i)
    const cdicView = new DataView(cdic.buffer, cdic.byteOffset, cdic.byteLength)
    const phrases = cdicView.getUint32(8)
    const bits = cdicView.getUint32(12)
    const n = Math.min(1 << bits, phrases - dictionary.length)
    for (let j = 0; j < n; j++) {
      const offset = cdicView.getUint16(16 + j * 2)
      const flags = cdicView.getUint16(16 + offset)
      dictionary.push({ data: cdic.subarray(18 + offset, 18 + offset + (flags & 0x7fff)), done: (flags & 0x8000) !== 0 })
    }
  }
  const unpack = (data: Uint8Array): Uint8Array => {
    const padded = new Uint8Array(data.length + 8)
    padded.set(data)
    const padView = new DataView(padded.buffer)
    let bitsLeft = data.length * 8
    let position = 0
    let window = padView.getBigUint64(0)
    let shift = 32
    const parts: Uint8Array[] = []
    while (true) {
      if (shift <= 0) {
        position += 4
        window = padView.getBigUint64(position)
        shift += 32
      }
      const code = (window >> BigInt(shift)) & 0xffffffffn
      let { length, terminal, max } = table1[Number(code >> 24n)]
      if (!terminal) {
        while (code < minimum[length]) length++
        max = maximum[length]
      }
      shift -= length
      bitsLeft -= length
      if (bitsLeft < 0) break
      const entry = dictionary[Number((max - code) >> BigInt(32 - length))]
      if (!entry.done) {
        entry.data = unpack(entry.data)
        entry.done = true
      }
      parts.push(entry.data)
    }
    return concat(parts)
  }
  return unpack
}

function withoutTrailingEntries(data: Uint8Array, flags: number): Uint8Array {
  let result = data
  for (let bit = 1; bit < 16; bit++) {
    if (!(flags & (1 << bit))) continue
    let size = 0
    for (const byte of result.subarray(-4)) {
      if (byte & 0x80) size = 0
      size = (size << 7) | (byte & 0x7f)
    }
    result = result.subarray(0, result.length - size)
  }
  if (flags & 1) result = result.subarray(0, result.length - ((result[result.length - 1] & 3) + 1))
  return result
}

function mobiTitle(header: Uint8Array, view: DataView, encoding: string): string {
  const exthFlags = view.getUint32(0x80)
  if (exthFlags & 0x40) {
    let offset = 16 + view.getUint32(20)
    if (ascii(header, offset, 4) === 'EXTH') {
      const count = view.getUint32(offset + 8)
      offset += 12
      for (let i = 0; i < count && offset + 8 <= header.length; i++) {
        const type = view.getUint32(offset)
        const length = view.getUint32(offset + 4)
        if (type === 503) return new TextDecoder(encoding).decode(header.subarray(offset + 8, offset + length)).trim()
        offset += length
      }
    }
  }
  const nameOffset = view.getUint32(0x54)
  return new TextDecoder(encoding).decode(header.subarray(nameOffset, nameOffset + view.getUint32(0x58))).trim()
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + length))
}

function concat(parts: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let offset = 0
  for (const part of parts) {
    result.set(part, offset)
    offset += part.length
  }
  return result
}
