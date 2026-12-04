// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { expect, test } from 'vite-plus/test'
import { readBytes } from '../src/books/importing'
import { palmDoc } from '../src/books/formats/mobi'

const openings = ['call-of-the-wild', 'alice', 'heart-of-darkness'].map((name) =>
  readFileSync(`parity/excerpts/${name}.txt`, 'utf8').split(/\s+/).filter(Boolean).slice(3, 9).join(' ').replace(/[’‘]/g, "'").replace(/[“”]/g, '"'),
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
