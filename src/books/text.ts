export interface ChapterText {
  name: string
  text: string
}

export interface BookText {
  title: string
  chapters: ChapterText[]
}

export interface Block {
  heading: boolean
  text: string
}

export const minimumChapterWords = 300

export function chapters(text: string): ChapterText[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const headings = lines.flatMap((line, index) => (chapterHeading.test(line.trim()) ? [index] : []))
  if (headings.length >= 2) {
    const found = headings.map((start, i) => ({
      name: lines[start].trim().replace(/[.:]$/, ''),
      text: lines
        .slice(start + 1, headings[i + 1] ?? lines.length)
        .join('\n')
        .trim(),
    }))
    return found.filter((chapter) => wordCount(chapter.text) >= minimumChapterWords).flatMap(inParts)
  }
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length <= wordsPerPart * 1.5) return [{ name: 'the text', text }]
  const parts: ChapterText[] = []
  for (let start = 0; start < words.length; start += wordsPerPart) {
    parts.push({ name: `part ${parts.length + 1}`, text: words.slice(start, start + wordsPerPart).join(' ') })
  }
  return parts
}

export function chaptersFromBlocks(blocks: Block[]): ChapterText[] {
  if (blocks.filter((block) => block.heading).length < 2) return chapters(blocks.map((block) => block.text).join('\n'))
  const found: ChapterText[] = []
  let current: ChapterText | undefined
  for (const block of blocks) {
    if (block.heading && (!current || wordCount(current.text) >= minimumChapterWords)) {
      if (current) found.push(current)
      current = { name: block.text, text: '' }
    } else if (block.heading) {
      if (frontMatter.test(current!.name)) current!.text = ''
      current!.name = block.text
    } else {
      current ??= { name: '', text: '' }
      current.text += (current.text ? '\n' : '') + block.text
    }
  }
  if (current) found.push(current)
  const kept = found.filter((chapter) => wordCount(chapter.text) >= minimumChapterWords && !frontMatter.test(chapter.name))
  return kept.map((chapter, i) => ({ name: chapter.name || `part ${i + 1}`, text: chapter.text })).flatMap(inParts)
}

export function blocksFromHtml(root: Element): Block[] {
  const elements = [...root.querySelectorAll('h1, h2, h3, p, li, blockquote, div, td')].filter((el) => !el.querySelector('p, div, li, h1, h2, h3, blockquote'))
  if (elements.length === 0) return [{ heading: false, text: clean(root.textContent ?? '') }]
  return elements
    .map((el) => ({ heading: /^H[1-3]$/.test(el.tagName.toUpperCase()), text: clean(el.textContent ?? '') }))
    .filter((block) => block.text)
    .map((block) => (block.heading && block.text.length > 80 ? { heading: false, text: block.text } : block))
}

export function inParts(chapter: ChapterText): ChapterText[] {
  const words = chapter.text.split(/\s+/).filter(Boolean)
  if (words.length <= wordsPerPart * 1.5) return [chapter]
  const count = Math.round(words.length / wordsPerPart)
  const size = Math.ceil(words.length / count)
  return Array.from({ length: count }, (_, i) => ({ name: `${chapter.name}, part ${i + 1}`, text: words.slice(i * size, (i + 1) * size).join(' ') }))
}

export function subtitles(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((line) => !/^\s*(\d+|WEBVTT.*|NOTE.*|.*-->.*)\s*$/.test(line))
    .map((line) => line.replace(/<[^>]+>/g, '').trim())
    .filter(Boolean)
    .join(' ')
}

export function decodeText(bytes: Uint8Array): string {
  const utf8 = new TextDecoder().decode(bytes)
  if (utf8.includes('\u0000')) throw new Error('This file is not a book')
  const broken = (utf8.match(/�/g) ?? []).length
  return broken > utf8.length / 1000 ? new TextDecoder('windows-1252').decode(bytes) : utf8
}

export function xml(text: string): Document {
  return new DOMParser().parseFromString(text, 'application/xml')
}

export function html(text: string): Document {
  return new DOMParser().parseFromString(text, 'text/html')
}

export function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length
}

export const frontMatter = /^(copyright|contents|table of contents|title page|also by|dedication|epigraphs?|acknowledge?ments|about the author|praise|cover)\b/i

const wordsPerPart = 4000
const chapterHeading = /^(chapter|part|book|letter|stave)\s+([0-9]+|[ivxlc]+|[a-z-]+)\b.{0,60}$|^[IVXLC]+\.?$/i
