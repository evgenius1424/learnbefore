import type { ChapterText } from '../books/importing'

export function wholeChapters(chapters: ChapterText[], options: { unit?: string; continuous?: boolean } = {}): ChapterText[] {
  const whole: ChapterText[] = []
  for (const { name, text } of withoutLicence(chapters)) {
    const base = name.replace(splitPart, '')
    const last = whole.at(-1)
    if (last?.name === base) last.text += `\n${text}`
    else whole.push({ name: base, text })
  }
  const found = whole.flatMap(byGermanHeadings).filter((chapter) => chapter.text.split(/\s+/).length >= minimumWords)
  const names = chapterNames(
    found.map((chapter) => chapter.name),
    options,
  )
  return found.map((chapter, index) => ({ name: names[index], text: withoutHeading(chapter) }))
}

export function chapterNames(names: string[], { unit = 'Chapter', continuous = false }: { unit?: string; continuous?: boolean } = {}): string[] {
  const parsed = names.map(numbered)
  let book = 1
  let previous = { kind: '', number: 0 }
  const books = parsed.map(({ kind, number }) => {
    if (!number) return book
    if (kind === previous.kind && number <= previous.number) book++
    previous = { kind, number }
    return book
  })
  return parsed.map(({ kind, number, title }, index) => {
    if (!number) return title
    const place = `${titled(kind || unit)} ${continuous ? index + 1 : number}`
    const prefix = book > 1 && !continuous ? `Book ${books[index]}, ${place.toLowerCase()}` : place
    return title ? `${prefix}: ${title}` : prefix
  })
}

const splitPart = /(?:, |^)part \d+$/
const numberedHeading = /^(?:(chapter|stave|letter)\s+)?([ivxlc]+|\d+|[a-z]+(?:-[a-z]+)?)(?:[.:—]|\s|$)\s*(.*)$/i
const smallWords = /(?<!:) (Of|The|And|In|On|To|At|A|An|By|For|With|Into|From|Out)(?= )/g
const germanHeading = /(\p{Lu}\p{L}*tes Kapitel)\b\.?/u
const minimumWords = 200
const start = /\*\*\* ?START OF TH[^*]*\*\*\*/i
const end = /\*\*\* ?END OF TH/i

function numbered(name: string): { kind: string; number: number; title: string } {
  const heading = (/(?:chapter|stave)\s+[ivxlc]+\b.*$/i.exec(name)?.[0] ?? name).replace(/\s*[-—]\s*continued\b/gi, '')
  const [, kind = '', numeral, title] = numberedHeading.exec(heading) ?? []
  const number = numeral ? numberOf(numeral, Boolean(kind)) : 0
  return number ? { kind, number, title: readableTitle(title) } : { kind: '', number: 0, title: readableTitle(heading) }
}

function numberOf(numeral: string, isLabelled: boolean): number {
  if (/^\d+$/.test(numeral)) return Number(numeral)
  if (/^[IVXLC]+$/.test(numeral)) {
    const values = [...numeral].map((letter) => romanValues[letter])
    return values.reduce((total, value, index) => total + (value < (values[index + 1] ?? 0) ? -value : value), 0)
  }
  if (!isLabelled) return 0
  const [first, second] = numeral.toLowerCase().split('-')
  const tens = tensWords.indexOf(first)
  return tens >= 0 ? (tens + 2) * 10 + (second ? unitWords.indexOf(second) + 1 : 0) : unitWords.indexOf(first) + 1
}

function readableTitle(title: string): string {
  return title
    .replace(/(?<!\b\p{L})[.:]+$/u, '')
    .split(' ')
    .map((word) => (/^[^a-zß]+$/.test(word) && !/^(\p{Lu}\.)+/u.test(word) ? titled(word) : word))
    .join(' ')
    .replace(smallWords, (word) => word.toLowerCase())
}

function withoutLicence(chapters: ChapterText[]): ChapterText[] {
  const first = chapters.findIndex((chapter) => start.test(chapter.text))
  const kept: ChapterText[] = []
  for (const chapter of chapters.slice(Math.max(first, 0))) {
    const opening = start.exec(chapter.text)
    const text = opening ? chapter.text.slice(opening.index + opening[0].length) : chapter.text
    const ending = end.exec(text)
    if (/project gutenberg/i.test(chapter.name)) break
    kept.push({ name: chapter.name, text: ending ? text.slice(0, ending.index) : text })
    if (ending) break
  }
  return kept
}

function byGermanHeadings(chapter: ChapterText): ChapterText[] {
  const [before, ...rest] = chapter.text.split(germanHeading)
  if (!rest.length) return [chapter]
  const found: ChapterText[] = [{ name: chapter.name, text: before }]
  for (let i = 0; i < rest.length; i += 2) found.push({ name: rest[i], text: rest[i + 1] })
  return found
}

function withoutHeading({ name, text }: ChapterText): string {
  const at = name ? text.indexOf(name) : -1
  return at >= 0 && at < 400 ? text.slice(at + name.length) : text
}

const romanValues: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 }
const tensWords = ['twenty', 'thirty', 'forty', 'fifty']
const unitWords = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')

function titled(word: string): string {
  return word.toLowerCase().replace(/^[^\p{L}]*\p{L}|-\p{L}/gu, (letter) => letter.toUpperCase())
}
