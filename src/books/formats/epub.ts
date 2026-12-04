import { strFromU8 } from 'fflate'
import { blocksFromHtml, chaptersFromBlocks, html, xml, type BookText } from '../text'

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
  const blocks = [...opf.querySelectorAll('spine > itemref')]
    .map((ref) => manifest.get(ref.getAttribute('idref')))
    .filter((href): href is string => Boolean(href))
    .flatMap((href) => {
      const label = labels.get(fileName(href))
      const body = documentBody(read(base + decodeURIComponent(href.split('#')[0])))
      const inner = body ? blocksFromHtml(body) : []
      return label ? [{ heading: true, text: label }, ...inner.map((block) => ({ heading: false, text: block.text }))] : inner
    })
  return { title, chapters: chaptersFromBlocks(blocks) }
}

function documentBody(source: string): Element | undefined {
  const doc = new DOMParser().parseFromString(source, 'application/xhtml+xml')
  return doc.querySelector('parsererror') ? html(source).body : doc.getElementsByTagName('body')[0]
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
