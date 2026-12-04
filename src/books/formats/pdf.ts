import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { chapters, clean, frontMatter, minimumChapterWords, wordCount, type BookText, type ChapterText } from '../text'

export function isPdf(start: string): boolean {
  return start.startsWith('%PDF')
}

export async function readPdf(bytes: Uint8Array, fallbackTitle: string): Promise<BookText> {
  if (import.meta.env.MODE !== 'test') pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise
  const metadata = await doc.getMetadata().catch(() => undefined)
  const info = metadata?.info as { Title?: string } | undefined
  const title = clean(info?.Title ?? '') || fallbackTitle
  const pages: string[][] = []
  for (let number = 1; number <= doc.numPages; number++) pages.push(await pageLines(await doc.getPage(number)))
  const texts = withoutRunningLines(pages).map(joinLines)
  const starts = await outlineStarts(doc)
  if (starts.length >= 2) {
    const found: ChapterText[] = starts.map((start, i) => ({
      name: start.title,
      text: texts.slice(start.page, starts[i + 1]?.page ?? texts.length).join('\n'),
    }))
    const kept = found.filter((chapter) => wordCount(chapter.text) >= minimumChapterWords && !frontMatter.test(chapter.name))
    if (kept.length > 0) return { title, chapters: kept }
  }
  return { title, chapters: chapters(texts.join('\n')) }
}

async function pageLines(page: pdfjs.PDFPageProxy): Promise<string[]> {
  const content = await page.getTextContent()
  const lines: string[] = []
  let line = ''
  for (const item of content.items) {
    if (!('str' in item)) continue
    line += item.str
    if (item.hasEOL) {
      lines.push(line.trim())
      line = ''
    }
  }
  if (line.trim()) lines.push(line.trim())
  return lines.filter(Boolean)
}

function withoutRunningLines(pages: string[][]): string[][] {
  const key = (line: string) => line.toLowerCase().replace(/\d+/g, '#')
  const counts = new Map<string, number>()
  for (const lines of pages) for (const line of new Set([...lines.slice(0, 2), ...lines.slice(-2)].map(key))) counts.set(line, (counts.get(line) ?? 0) + 1)
  const running = (line: string) => /^[\divxlc#\s.-]+$/i.test(line) || (pages.length >= 5 && (counts.get(key(line)) ?? 0) >= pages.length * 0.3)
  return pages.map((lines) => lines.filter((line, i) => !((i < 2 || i >= lines.length - 2) && running(line))))
}

function joinLines(lines: string[]): string {
  let text = ''
  for (const line of lines) {
    if (text.endsWith('-') && /^\p{Ll}/u.test(line)) text = text.slice(0, -1) + line
    else text += (text ? '\n' : '') + line
  }
  return text
}

async function outlineStarts(doc: pdfjs.PDFDocumentProxy): Promise<{ title: string; page: number }[]> {
  const outline = (await doc.getOutline().catch(() => null)) ?? []
  const items = outline.length === 1 && outline[0].items.length > 1 ? outline[0].items : outline
  const starts: { title: string; page: number }[] = []
  for (const item of items) {
    try {
      const destination = typeof item.dest === 'string' ? await doc.getDestination(item.dest) : item.dest
      const reference = destination?.[0]
      if (!reference) continue
      const page = typeof reference === 'number' ? reference : await doc.getPageIndex(reference)
      starts.push({ title: clean(item.title), page })
    } catch {
      continue
    }
  }
  return starts.sort((a, b) => a.page - b.page)
}
