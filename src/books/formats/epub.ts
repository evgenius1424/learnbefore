import { strFromU8 } from 'fflate'
import { blocksFromHtml, chaptersFromBlocks, clean, html, xml, type Block, type BookText } from '../text'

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
  const entries = tableOfContents(opf, read, base)
  const documents = [...opf.querySelectorAll('spine > itemref')]
    .map((ref) => manifest.get(ref.getAttribute('idref')))
    .filter((href): href is string => Boolean(href))
    .map((href) => ({ path: resolvePath(base, href).path, body: documentBody(read(resolvePath(base, href).path)) }))
  const blocks: Block[] = []
  let found = false
  for (const { path, body } of documents) {
    if (!body) continue
    const targets = entries.filter((entry) => entry.path === path)
    const starts = targets.filter((entry) => !entry.fragment)
    for (const entry of starts) {
      blocks.push({ heading: true, text: entry.label })
      found = true
    }
    const anchors = new Map(targets.filter((entry) => entry.fragment).map((entry) => [entry.fragment, entry.label]))
    const visit = (element: Element) => {
      const id = element.getAttribute('id') || element.getAttribute('name')
      const label = id && anchors.get(id)
      if (label) {
        blocks.push({ heading: true, text: label })
        found = true
      }
      if (element.matches('h1, h2, h3, p, li, blockquote, div, td') && !element.querySelector('p, div, li, h1, h2, h3, blockquote')) {
        // A target can be an anchor inside a paragraph or heading.
        for (const child of element.children) visitAnchors(child)
        const text = clean(element.textContent ?? '')
        if (text) blocks.push({ heading: false, text })
      } else {
        for (const child of element.children) visit(child)
      }
    }
    const visitAnchors = (element: Element) => {
      const id = element.getAttribute('id') || element.getAttribute('name')
      const label = id && anchors.get(id)
      if (label) {
        blocks.push({ heading: true, text: label })
        found = true
      }
      for (const child of element.children) visitAnchors(child)
    }
    visit(body)
  }
  if (found) return { title, chapters: chaptersFromBlocks(blocks) }
  return { title, chapters: chaptersFromBlocks(documents.flatMap(({ body }) => (body ? blocksFromHtml(body) : []))) }
}

function documentBody(source: string): Element | undefined {
  const doc = new DOMParser().parseFromString(source, 'application/xhtml+xml')
  return doc.querySelector('parsererror') ? html(source).body : doc.getElementsByTagName('body')[0]
}

type Entry = { path: string; fragment: string; label: string }

function tableOfContents(opf: Document, read: (path: string) => string, base: string): Entry[] {
  for (const item of opf.querySelectorAll('manifest > item')) {
    const href = item.getAttribute('href') ?? ''
    const tocPath = resolvePath(base, href).path
    const tocBase = tocPath.slice(0, tocPath.lastIndexOf('/') + 1)
    const entries: Entry[] = []
    const add = (target: string | null | undefined, label: string | null | undefined) => {
      const text = clean(label ?? '')
      if (target && text) entries.push({ ...resolvePath(tocBase, target), label: text })
    }
    if (item.getAttribute('properties')?.split(/\s+/).includes('nav')) {
      const doc = xml(read(tocPath))
      const navs = [...doc.querySelectorAll('nav')]
      const nav = navs.find((element) => (element.getAttribute('epub:type') ?? '').split(/\s+/).includes('toc')) ?? navs[0]
      const list = nav?.querySelector('ol')
      for (const li of list?.children ?? []) {
        const link = [...li.children].find((child) => child.localName === 'a')
        add(link?.getAttribute('href'), link?.textContent)
      }
    } else if (item.getAttribute('media-type') === 'application/x-dtbncx+xml') {
      for (const point of xml(read(tocPath)).querySelectorAll('navMap > navPoint')) {
        add(point.querySelector('content')?.getAttribute('src'), point.querySelector('navLabel > text')?.textContent)
      }
    }
    if (entries.length) return entries
  }
  return []
}

function resolvePath(base: string, href: string): { path: string; fragment: string } {
  const url = new URL(href, `https://epub.invalid/${base}`)
  return { path: decodeURIComponent(url.pathname.slice(1)), fragment: decodeURIComponent(url.hash.slice(1)) }
}
