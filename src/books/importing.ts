import { strFromU8, unzipSync } from 'fflate'

export interface ChapterText {
  name: string
  text: string
}

export interface BookText {
  title: string
  chapters: ChapterText[]
}

export async function readFile(file: File): Promise<BookText> {
  const title = file.name.replace(knownExtensions, '')
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (isZip(bytes)) return readEpub(unzipSync(bytes), title)
  const text = new TextDecoder().decode(bytes)
  if (text.includes('\u0000')) throw new Error('This file is not a book')
  if (/\.(srt|vtt)$/i.test(file.name)) return { title, chapters: [{ name: 'the video', text: subtitles(text) }] }
  return { title, chapters: chapters(text) }
}

export async function readFolder(folder: FileSystemDirectoryEntry): Promise<BookText> {
  const files: Record<string, Uint8Array> = {}
  const walk = async (directory: FileSystemDirectoryEntry, prefix: string): Promise<void> => {
    for (const entry of await entries(directory)) {
      if (entry.isDirectory) await walk(entry as FileSystemDirectoryEntry, `${prefix}${entry.name}/`)
      else files[prefix + entry.name] = new Uint8Array(await (await fileOf(entry as FileSystemFileEntry)).arrayBuffer())
    }
  }
  await walk(folder, '')
  return readEpub(files, folder.name.replace(knownExtensions, ''))
}

export function readPasted(text: string): BookText {
  const firstLine = text.trim().split('\n')[0].trim()
  const title = firstLine.length > 0 && firstLine.length <= 60 ? firstLine : 'Pasted text'
  return { title, chapters: chapters(text) }
}

export function readEpub(files: Record<string, Uint8Array>, fallbackTitle: string): BookText {
  const containerPath = Object.keys(files).find((path) => path.endsWith('META-INF/container.xml'))
  if (!containerPath) throw new Error('This file is not a book')
  const root = containerPath.slice(0, -'META-INF/container.xml'.length)
  const read = (path: string) => (files[root + path] ? strFromU8(files[root + path]) : '')
  const container = xml(read('META-INF/container.xml'))
  const opfPath = container.querySelector('rootfile')?.getAttribute('full-path') ?? ''
  const opf = xml(read(opfPath))
  const base = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : ''
  const manifest = new Map([...opf.querySelectorAll('manifest > item')].map((item) => [item.getAttribute('id'), item.getAttribute('href') ?? '']))
  const title = opf.getElementsByTagName('dc:title')[0]?.textContent?.trim() || fallbackTitle
  const labels = tableOfContents(opf, read, base)
  const sections = [...opf.querySelectorAll('spine > itemref')]
    .map((ref) => manifest.get(ref.getAttribute('idref')))
    .filter((href): href is string => Boolean(href))
    .map((href) => ({ label: labels.get(fileName(href)), ...section(read(base + decodeURIComponent(href.split('#')[0]))) }))
    .filter((section) => wordCount(section.text) >= minimumChapterWords && !frontMatter.test(section.label ?? ''))
  return { title, chapters: sections.map((section, i) => ({ name: section.label || section.heading || `part ${i + 1}`, text: section.text })) }
}

export function chapters(text: string): ChapterText[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const headings = lines.flatMap((line, index) => (chapterHeading.test(line.trim()) ? [index] : []))
  if (headings.length >= 2) {
    const found = headings.map((start, i) => ({
      name: lines[start].trim().replace(/[.:]$/, ''),
      text: lines.slice(start + 1, headings[i + 1] ?? lines.length).join('\n').trim(),
    }))
    return found.filter((chapter) => wordCount(chapter.text) >= minimumChapterWords)
  }
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length <= wordsPerPart * 1.5) return [{ name: 'the text', text }]
  const parts: ChapterText[] = []
  for (let start = 0; start < words.length; start += wordsPerPart) {
    parts.push({ name: `part ${parts.length + 1}`, text: words.slice(start, start + wordsPerPart).join(' ') })
  }
  return parts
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

const minimumChapterWords = 300
const frontMatter = /^(copyright|contents|table of contents|title page|also by|dedication|epigraphs?|acknowledge?ments|about the author|praise|cover)\b/i
const knownExtensions = /(\.(epub|zip|txt|md|srt|vtt))+$/i
const wordsPerPart = 4000
const chapterHeading = /^(chapter|part|book|letter|stave)\s+([0-9]+|[ivxlc]+|[a-z-]+)\b.{0,60}$|^[IVXLC]+\.?$/i

function section(html: string): { heading: string; text: string } {
  const doc = new DOMParser().parseFromString(html, 'application/xhtml+xml')
  const body = doc.querySelector('parsererror') ? new DOMParser().parseFromString(html, 'text/html').body : doc.getElementsByTagName('body')[0]
  if (!body) return { heading: '', text: '' }
  const heading = body.querySelector('h1, h2, h3')?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  const blocks = [...body.querySelectorAll('p, h1, h2, h3, h4, li, blockquote, div')].filter((el) => !el.querySelector('p, div, li'))
  const text = (blocks.length ? blocks.map((el) => el.textContent ?? '') : [body.textContent ?? '']).join('\n').replace(/[ \t]+/g, ' ').trim()
  return { heading: heading.length <= 80 ? heading : '', text }
}

function xml(text: string): Document {
  return new DOMParser().parseFromString(text, 'application/xml')
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length
}

function isZip(bytes: Uint8Array): boolean {
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04
}

function entries(directory: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = directory.createReader()
  const all: FileSystemEntry[] = []
  return new Promise((resolve, reject) => {
    const next = () =>
      reader.readEntries((batch) => {
        if (batch.length === 0) return resolve(all)
        all.push(...batch)
        next()
      }, reject)
    next()
  })
}

function fileOf(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => entry.file(resolve, reject))
}

function tableOfContents(opf: Document, read: (path: string) => string, base: string): Map<string, string> {
  const labels = new Map<string, string>()
  const add = (href: string | null | undefined, label: string | null | undefined) => {
    const text = label?.replace(/\s+/g, ' ').trim()
    if (href && text && !labels.has(fileName(href))) labels.set(fileName(href), text)
  }
  for (const item of opf.querySelectorAll('manifest > item')) {
    const href = item.getAttribute('href') ?? ''
    if (item.getAttribute('properties')?.split(' ').includes('nav')) {
      for (const link of xml(read(base + decodeURIComponent(href))).querySelectorAll('nav a')) add(link.getAttribute('href'), link.textContent)
    } else if (item.getAttribute('media-type') === 'application/x-dtbncx+xml') {
      for (const point of xml(read(base + decodeURIComponent(href))).querySelectorAll('navPoint')) {
        add(point.querySelector('content')?.getAttribute('src'), point.querySelector('navLabel > text')?.textContent)
      }
    }
  }
  return labels
}

function fileName(href: string): string {
  return decodeURIComponent(href.split('#')[0].split('/').at(-1) ?? '')
}
