import type { Text, Token } from './picker'
import { cleanRussianSpelling } from './spelling'

// Keep Cyrillic words intact, including combining marks and hyphenated forms.
export function russianTokens(source: string): Text {
  const text = cleanRussianSpelling(source).replace(/\s+/g, ' ').trim()
  const sentences = splitSentences(text)
  const tokens: Token[] = []
  sentences.forEach((sentence, index) => {
    for (const match of sentence.matchAll(/\p{L}[\p{L}\p{M}]*(?:[-'’][\p{L}\p{M}]+)*/gu)) {
      tokens.push({ surface: match[0], name: false, sentence: index })
    }
  })
  return { sentences, tokens }
}

const abbreviations = new Set(['г', 'гг', 'т', 'д', 'п', 'н', 'э', 'пр', 'др', 'ул', 'стр', 'рис', 'им', 'тов', 'руб'])
const boundary = /[.!?…]+[»«"“”'’)]*(?=\s+[«»"„“(–—]?\s*[\p{Lu}\d])/gu

function splitSentences(text: string): string[] {
  const sentences: string[] = []
  let start = 0
  for (const match of text.matchAll(boundary)) {
    const end = match.index + match[0].length
    const before = /([\p{L}\d]+)$/u.exec(text.slice(start, match.index))?.[1] ?? ''
    if (match[0].startsWith('.') && (abbreviations.has(before.toLowerCase()) || /^\d+$/.test(before) || [...before].length === 1)) continue
    sentences.push(text.slice(start, end).trim())
    start = end
  }
  sentences.push(text.slice(start).trim())
  return sentences.filter(Boolean)
}
