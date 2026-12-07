// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { expect, test } from 'vite-plus/test'
import { readBytes } from '../src/books/importing'
import { palmDoc } from '../src/books/formats/mobi'

const openings = ['call-of-the-wild', 'alice', 'heart-of-darkness'].map((name) =>
  readFileSync(`parity/en/excerpts/${name}.txt`, 'utf8').split(/\s+/).filter(Boolean).slice(3, 9).join(' ').replace(/[’‘]/g, "'").replace(/[“”]/g, '"'),
)

test.each(['epub', 'html', 'docx', 'odt', 'rtf', 'txt', 'fb2', 'mobi', 'pdf', 'no-outline.pdf'])('reads the chapters of a %s book', async (format) => {
  const file = format.includes('.') ? `book-${format}` : `book.${format}`
  const book = await readBytes(new Uint8Array(readFileSync(`tests/books/${file}`)), file)
  expect(book.chapters.map((chapter) => chapter.name.toLowerCase())).toEqual(['chapter one', 'chapter two', 'chapter three'])
  book.chapters.forEach((chapter, i) => expect(normalized(chapter.text)).toContain(normalized(openings[i])))
  expect(book.title).not.toMatch(/\.(epub|pdf|mobi|fb2|docx|odt|rtf|html|txt)$/)
})

test('reads a book inside a zip', async () => {
  const { zipSync } = await import('fflate')
  const zipped = zipSync({
    'Three Old Chapters.fb2': new Uint8Array(readFileSync('tests/books/book.fb2')),
  })
  const book = await readBytes(zipped, 'Three Old Chapters.fb2.zip')
  expect(book.title).toBe('Three Old Chapters')
  expect(book.chapters).toHaveLength(3)
})

test('decodes PalmDOC back references and space pairs', () => {
  const encoded = Uint8Array.of(0x61, 0x62, 0x63, 0x80, 0x18, 0xe4, 0x01, 0xff)
  expect([...palmDoc(encoded)]).toEqual([0x61, 0x62, 0x63, 0x61, 0x62, 0x63, 0x20, 0x64, 0xff])
})

function normalized(text: string): string {
  return text.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/—/g, '-').replace(/\s+/g, ' ')
}

test.each(['ncx', 'nav'])('keeps nested EPUB sections in their parent chapter across files and splits at anchors (%s)', async (format) => {
  const { strToU8, zipSync } = await import('fflate')
  const words = (word: string) => Array(320).fill(word).join(' ')
  const files = {
    'META-INF/container.xml': '<container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>',
    'OPS/book.opf': `<package><manifest>${format === 'ncx' ? '<item id="toc" href="toc.ncx" media-type="application/x-dtbncx+xml"/>' : '<item id="toc" href="nav/toc.xhtml" properties="nav"/>'}<item id="a" href="a.xhtml"/><item id="b" href="b.xhtml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>`,
    'OPS/nav/toc.xhtml':
      '<html xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol><li><a href="../a.xhtml#one">Chapter one</a><ol><li><a href="../b.xhtml#viii">viii</a></li></ol></li><li><a href="../b.xhtml#two">Chapter two</a></li></ol></nav></body></html>',
    'OPS/toc.ncx':
      '<ncx><navMap><navPoint><navLabel><text>Chapter one</text></navLabel><content src="a.xhtml#one"/><navPoint><navLabel><text>viii</text></navLabel><content src="b.xhtml#viii"/></navPoint></navPoint><navPoint><navLabel><text>Chapter two</text></navLabel><content src="b.xhtml#two"/></navPoint></navMap></ncx>',
    'OPS/a.xhtml': `<html><body><h1 id="one">Chapter one</h1><p>${words('first')}</p></body></html>`,
    'OPS/b.xhtml': `<html><body><h2 id="viii">viii</h2><p>${words('continuation')}</p><h1 id="two">Chapter two</h1><p>${words('second')}</p></body></html>`,
  }
  const book = await readBytes(zipSync(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)]))), 'book.epub')
  expect(book.chapters.map((chapter) => chapter.name)).toEqual(['Chapter one', 'Chapter two'])
  expect(book.chapters[0].text).toContain('continuation')
  expect(book.chapters[0].text).not.toContain('second')
  expect(book.chapters[1].text).toContain('second')
})
