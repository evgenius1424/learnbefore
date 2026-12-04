import { strFromU8 } from 'fflate'
import { chaptersFromBlocks, clean, xml, type Block, type BookText } from '../text'

export function isFb2(start: string): boolean {
  return start.includes('<FictionBook')
}

export function readFb2(bytes: Uint8Array, fallbackTitle: string): BookText {
  const head = strFromU8(bytes.subarray(0, 200), true)
  const encoding = /encoding=["']([\w-]+)["']/i.exec(head)?.[1] ?? 'utf-8'
  const doc = xml(new TextDecoder(encoding).decode(bytes))
  const title = clean(doc.getElementsByTagName('book-title')[0]?.textContent ?? '') || fallbackTitle
  const body = [...doc.getElementsByTagName('body')].find((el) => !el.getAttribute('name')) ?? doc.getElementsByTagName('body')[0]
  const blocks: Block[] = []
  const walk = (element: Element) => {
    for (const child of element.children) {
      const name = child.localName
      if (name === 'title') blocks.push({ heading: element.localName === 'section', text: clean(child.textContent ?? '') })
      else if (name === 'section' || name === 'cite' || name === 'poem' || name === 'stanza' || name === 'epigraph') walk(child)
      else if (name === 'p' || name === 'v' || name === 'subtitle' || name === 'text-author')
        blocks.push({ heading: false, text: clean(child.textContent ?? '') })
    }
  }
  if (body) walk(body)
  return { title, chapters: chaptersFromBlocks(blocks.filter((block) => block.text)) }
}
