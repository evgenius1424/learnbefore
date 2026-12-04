import { strFromU8 } from 'fflate'
import { chaptersFromBlocks, clean, xml, type Block, type BookText } from '../text'

export function readDocx(files: Record<string, Uint8Array>, fallbackTitle: string): BookText {
  const doc = xml(strFromU8(files['word/document.xml']))
  const title = files['docProps/core.xml'] ? clean(xml(strFromU8(files['docProps/core.xml'])).getElementsByTagName('dc:title')[0]?.textContent ?? '') : ''
  const blocks: Block[] = [...doc.getElementsByTagName('w:p')].map((paragraph) => {
    const style = paragraph.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') ?? ''
    const outline = paragraph.getElementsByTagName('w:outlineLvl')[0]?.getAttribute('w:val')
    const text = clean([...paragraph.getElementsByTagName('w:t')].map((run) => run.textContent ?? '').join(''))
    return { heading: /^(heading ?[1-3]|title)$/i.test(style) || outline === '0' || outline === '1', text }
  })
  return { title: title || fallbackTitle, chapters: chaptersFromBlocks(blocks.filter((block) => block.text)) }
}

export function readOdt(files: Record<string, Uint8Array>, fallbackTitle: string): BookText {
  const doc = xml(strFromU8(files['content.xml']))
  const meta = files['meta.xml'] ? clean(xml(strFromU8(files['meta.xml'])).getElementsByTagName('dc:title')[0]?.textContent ?? '') : ''
  const body = doc.getElementsByTagName('office:text')[0]
  const blocks: Block[] = body
    ? [...body.getElementsByTagName('*')]
        .filter((el) => el.tagName === 'text:h' || el.tagName === 'text:p')
        .map((el) => ({ heading: el.tagName === 'text:h' && Number(el.getAttribute('text:outline-level') ?? 1) <= 3, text: clean(el.textContent ?? '') }))
        .filter((block) => block.text)
    : []
  return { title: meta || fallbackTitle, chapters: chaptersFromBlocks(blocks) }
}
