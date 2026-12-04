import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { strToU8, zipSync } from 'fflate'

const here = new URL('.', import.meta.url).pathname
const excerpts = ['call-of-the-wild', 'alice', 'heart-of-darkness'].map((name) =>
  readFileSync(`${here}../../parity/excerpts/${name}.txt`, 'utf8').split(/\n\s*\n/).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean),
)
const names = ['Chapter One', 'Chapter Two', 'Chapter Three']
const title = 'Three Old Chapters'
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const htmlBody = `<h1>${title}</h1><p>Contents</p>` + names.map((name, i) => `<h2>${name}</h2>` + excerpts[i].map((p) => `<p>${escape(p)}</p>`).join('')).join('')
const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body>${htmlBody}</body></html>`
writeFileSync(`${here}book.html`, html)
for (const format of ['docx', 'odt', 'rtf']) execFileSync('textutil', ['-convert', format, '-output', `${here}book.${format}`, `${here}book.html`])

writeFileSync(`${here}book.txt`, `${title}\n\n` + names.map((name, i) => `${name.toUpperCase()}\n\n${excerpts[i].join('\n\n')}`).join('\n\n\n'))

const fb2 = `<?xml version="1.0" encoding="windows-1251"?><FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0"><description><title-info><book-title>${title}</book-title></title-info></description><body><title><p>${title}</p></title>${names.map((name, i) => `<section><title><p>${name}</p></title>${excerpts[i].map((p) => `<p>${escape(p)}</p>`).join('')}</section>`).join('')}</body><body name="notes"><section><p>A note that should be ignored entirely.</p></section></body></FictionBook>`
writeFileSync(`${here}book.fb2`, Buffer.from(fb2.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/—/g, '-'), 'latin1'))

writeFileSync(`${here}book.epub`, zipSync({
  mimetype: strToU8('application/epub+zip'),
  'META-INF/container.xml': strToU8('<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'),
  'OEBPS/content.opf': strToU8(`<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${title}</dc:title></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${names.map((_, i) => `<item id="c${i}" href="c${i}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine><itemref idref="nav"/>${names.map((_, i) => `<itemref idref="c${i}"/>`).join('')}</spine></package>`),
  'OEBPS/nav.xhtml': strToU8(`<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol>${names.map((name, i) => `<li><a href="c${i}.xhtml">${name}</a></li>`).join('')}</ol></nav></body></html>`),
  ...Object.fromEntries(names.map((name, i) => [`OEBPS/c${i}.xhtml`, strToU8(`<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><body><h2>${i + 1}</h2>${excerpts[i].map((p) => `<p>${escape(p)}</p>`).join('')}</body></html>`)])),
}))

writeFileSync(`${here}book.mobi`, mobi(title, `<html><body>${names.map((name, i) => `<h2>${name}</h2>` + excerpts[i].map((p) => `<p>${escape(p)}</p>`).join('')).join('<mbp:pagebreak/>')}</body></html>`))

function mobi(name, text) {
  const data = Buffer.from(text, 'utf8')
  const records = []
  for (let i = 0; i < data.length; i += 4096) records.push(Buffer.concat([palmDoc(data.subarray(i, i + 4096)), Buffer.from([0x81])]))
  const exth = Buffer.alloc(12 + 8 + Buffer.byteLength(name))
  exth.write('EXTH', 0)
  exth.writeUInt32BE(exth.length, 4)
  exth.writeUInt32BE(1, 8)
  exth.writeUInt32BE(503, 12)
  exth.writeUInt32BE(8 + Buffer.byteLength(name), 16)
  exth.write(name, 20)
  const header = Buffer.alloc(16 + 0xe8)
  header.writeUInt16BE(2, 0)
  header.writeUInt32BE(data.length, 4)
  header.writeUInt16BE(records.length, 8)
  header.writeUInt16BE(4096, 10)
  header.write('MOBI', 16)
  header.writeUInt32BE(0xe8, 20)
  header.writeUInt32BE(2, 24)
  header.writeUInt32BE(65001, 28)
  header.writeUInt32BE(0x50, 0x80)
  header.writeUInt32BE(header.length + exth.length, 0x54)
  header.writeUInt32BE(Buffer.byteLength(name), 0x58)
  header.writeUInt16BE(0b10, 0xf2)
  const record0 = Buffer.concat([header, exth, Buffer.from(name), Buffer.alloc(4)])
  const all = [record0, ...records]
  const pdb = Buffer.alloc(78 + all.length * 8 + 2)
  pdb.write(name.slice(0, 31), 0)
  pdb.write('BOOKMOBI', 60)
  pdb.writeUInt16BE(all.length, 76)
  let offset = pdb.length
  all.forEach((record, i) => {
    pdb.writeUInt32BE(offset, 78 + i * 8)
    pdb.writeUInt32BE(i * 2, 82 + i * 8)
    offset += record.length
  })
  return Buffer.concat([pdb, ...all])
}

function palmDoc(input) {
  const out = []
  let i = 0
  while (i < input.length) {
    let best = 0
    let distance = 0
    for (let d = 1; d <= Math.min(i, 2047); d++) {
      let n = 0
      while (n < 10 && i + n < input.length && input[i + n] === input[i - d + n]) n++
      if (n > best) [best, distance] = [n, d]
    }
    if (best >= 3) {
      const pair = 0x8000 | (distance << 3) | (best - 3)
      out.push(pair >> 8, pair & 0xff)
      i += best
    } else if (input[i] === 0x20 && i + 1 < input.length && input[i + 1] >= 0x40 && input[i + 1] <= 0x7f) {
      out.push(input[i + 1] ^ 0x80)
      i += 2
    } else if (input[i] >= 0x09 && input[i] <= 0x7f) {
      out.push(input[i++])
    } else {
      out.push(1, input[i++])
    }
  }
  return Buffer.from(out)
}
