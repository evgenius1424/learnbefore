import type { Language } from '../picker/lexicon'
import type { BookText } from './text'

export type Detected = Language | 'other' | undefined

export function supportedLanguage(value: string | null): Language | undefined {
  return value === 'en' || value === 'de' || value === 'ru' ? value : undefined
}

export const languageNames: Record<Language, string> = { en: 'English', de: 'German', ru: 'Russian' }

export function detectLanguage(book: BookText): Detected {
  const sample = book.chapters
    .map((chapter) => chapter.text.slice(0, perChapter))
    .join(' ')
    .slice(0, sampleLength)
  return detectText(sample)
}

export function detectText(text: string): Detected {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? []
  const ukrainianLetters = (text.match(/[іїєґ]/giu) ?? []).length
  const ukrainianHits = words.filter((word) => ukrainianWords.has(word)).length
  if (ukrainianLetters >= 2 || (ukrainianLetters > 0 && ukrainianHits >= 2)) return 'other'
  const scores = functionWordScores(text)
  const [best, hits] = [...scores].sort((a, b) => b[1] - a[1])[0] ?? []
  if (!best || !hits || hits < minimumHits) return words.filter((word) => /[а-яё]/iu.test(word)).length >= minimumHits ? 'other' : undefined
  return best === 'en' || best === 'de' || best === 'ru' ? best : 'other'
}

export function withoutForeignSentences(text: string, language: Language): string {
  return text.replace(sentence, (found) => (isForeign(found, language) ? '' : found))
}

export function isForeign(sentence: string, language: Language): boolean {
  const words = sentence.toLowerCase().match(/\p{L}+/gu) ?? []
  if (words.length < minimumSentenceWords) return false
  const scores = functionWordScores(sentence)
  const own = scores.get(language) ?? 0
  const other = Math.max(0, ...[...scores].filter(([code]) => code !== language).map(([, hits]) => hits))
  return other >= foreignHits && other >= own * 3
}

const perChapter = 2_000
const sampleLength = 50_000
const minimumHits = 3
const minimumSentenceWords = 6
const foreignHits = 3
const sentence = /[^.!?…\n]+[.!?…]+["”“»«’']?/gu

const ukrainianWords = new Set(['і', 'й', 'та', 'що', 'це', 'він', 'вона', 'вони', 'як', 'для', 'його', 'її', 'було', 'але', 'від', 'після'])

const functionWords: Record<string, Set<string>> = {
  en: new Set(['the', 'and', 'of', 'to', 'a', 'was', 'he', 'that', 'it', 'his', 'her', 'with', 'you', 'is', 'had', 'for', 'on', 'she', 'at', 'they']),
  ru: new Set(['и', 'в', 'не', 'на', 'что', 'он', 'она', 'они', 'это', 'как', 'его', 'ее', 'был', 'была', 'из', 'по', 'с', 'но', 'для', 'когда']),
  de: new Set(['der', 'die', 'und', 'das', 'nicht', 'ist', 'ich', 'sie', 'es', 'zu', 'ein', 'mit', 'sich', 'den', 'auf', 'dem', 'er', 'war', 'eine', 'auch']),
  fr: new Set(['le', 'la', 'les', 'et', 'des', 'est', 'une', 'du', 'que', 'il', 'elle', 'pas', 'qui', 'dans', 'pour', 'sur', 'avec', 'je', 'au', 'mais']),
  es: new Set(['el', 'los', 'las', 'y', 'que', 'del', 'una', 'por', 'con', 'para', 'es', 'su', 'lo', 'como', 'pero', 'sus', 'le', 'ya', 'muy', 'yo']),
  it: new Set(['il', 'di', 'che', 'e', 'la', 'un', 'una', 'per', 'non', 'con', 'del', 'della', 'gli', 'sono', 'ma', 'mi', 'si', 'lo', 'ho', 'nel']),
  nl: new Set(['de', 'het', 'een', 'en', 'van', 'ik', 'te', 'dat', 'niet', 'zijn', 'op', 'met', 'hij', 'voor', 'maar', 'was', 'ze', 'er', 'aan', 'bij']),
  uk: ukrainianWords,
  pt: new Set(['o', 'os', 'as', 'e', 'que', 'do', 'da', 'um', 'uma', 'não', 'com', 'para', 'por', 'se', 'ao', 'mas', 'dos', 'das', 'ele', 'ela']),
}

function functionWordScores(text: string): Map<string, number> {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? []
  const scores = new Map<string, number>()
  for (const word of words) for (const [code, set] of Object.entries(functionWords)) if (set.has(word)) scores.set(code, (scores.get(code) ?? 0) + 1)
  return scores
}
