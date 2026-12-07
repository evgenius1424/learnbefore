import type { Text, Token } from './picker'

export function germanTokens(source: string): Text {
  const text = source.replace(/\s+/g, ' ').trim()
  const sentences = splitSentences(text)
  const tokens: Token[] = []
  sentences.forEach((sentence, index) => {
    for (const match of sentence.matchAll(word)) {
      const end = match.index + match[0].length
      tokens.push({ surface: match[0], name: false, endsClause: endsClause(sentence, end), sentence: index })
    }
  })
  return { sentences, tokens }
}

const word = /\p{L}[\p{L}\p{M}]*(?:[-'’][\p{L}\p{M}]+)*/gu
const clauseMarks = new Set([',', '.', ';', ':', '!', '?', ')', '–', '—', '»', '«', '"', '“', '”', '„', '…'])
const sentenceEnd = /[.!?…]+[»«"“”'’)]*(?=\s+[«»"„“(–—]?\s*[\p{Lu}\d])/gu
const abbreviations = new Set([
  'z',
  'b',
  'd',
  'h',
  'u',
  'a',
  'v',
  'o',
  's',
  'bzw',
  'ca',
  'dr',
  'etc',
  'evtl',
  'ggf',
  'hr',
  'fr',
  'frl',
  'nr',
  'prof',
  'st',
  'str',
  'usw',
  'vgl',
  'geb',
  'gest',
  'jh',
  'bd',
  'mr',
  'mrs',
  'ev',
  'sog',
  'dgl',
])

function splitSentences(text: string): string[] {
  const sentences: string[] = []
  let start = 0
  for (const match of text.matchAll(sentenceEnd)) {
    const end = match.index + match[0].length
    const before = /([\p{L}\d]+)$/u.exec(text.slice(start, match.index))?.[1] ?? ''
    if (match[0].startsWith('.') && (abbreviations.has(before.toLowerCase()) || /^\d+$/.test(before))) continue
    sentences.push(text.slice(start, end).trim())
    start = end
  }
  sentences.push(text.slice(start).trim())
  return sentences.filter(Boolean)
}

function endsClause(sentence: string, end: number): boolean {
  const next = sentence.slice(end).trimStart()[0]
  return next === undefined || clauseMarks.has(next)
}
