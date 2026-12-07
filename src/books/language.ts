import type { Language } from '../picker/lexicon'
import type { BookText } from './text'

export function detectLanguage(book: BookText): Language {
  const words = book.chapters
    .map((chapter) => chapter.text)
    .join(' ')
    .slice(0, sample)
    .toLowerCase()
    .match(/\p{L}+/gu)
  let score = 0
  for (const word of words ?? []) score += (german.has(word) ? 1 : 0) - (english.has(word) ? 1 : 0)
  return score > 0 ? 'de' : 'en'
}

const sample = 50_000
const english = new Set(['the', 'and', 'of', 'to', 'a', 'in', 'was', 'he', 'that', 'it', 'his', 'her', 'with', 'you', 'is', 'had', 'for', 'on', 'she', 'at'])
const german = new Set([
  'der',
  'die',
  'und',
  'das',
  'nicht',
  'ist',
  'ich',
  'sie',
  'es',
  'zu',
  'ein',
  'mit',
  'sich',
  'den',
  'auf',
  'dem',
  'er',
  'war',
  'eine',
  'auch',
])
