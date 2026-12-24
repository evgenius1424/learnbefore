import { readFile } from 'node:fs/promises'
import initSqlJs from 'sql.js'
import type { BookText } from '../books/importing'
import { withoutForeignSentences } from '../books/language'
import { Lexicon, type Language } from '../picker/lexicon'
import { pickWords } from '../picker/picker'
import { tokenize } from '../picker/tokens'
import { wholeChapters } from './chapters'
import type { Classic, ClassicChapter, ClassicWord } from './classics'

export type IsClear = (word: { lemma: string; surface: string; partOfSpeech: string }) => boolean

export function pickClassic(lexicon: Lexicon, classic: Classic, book: BookText, isClear: IsClear): ClassicChapter[] {
  const excluding = new Set<string>()
  const chapters = wholeChapters(book.chapters, classic)
  const limit = chapters.length > manyChapters ? 6 : 10
  return chapters
    .map((chapter) => {
      const text = tokenize(withoutForeignSentences(chapter.text, lexicon.language), lexicon.language)
      const words = pickWords(lexicon, text, 'comfortable', { excluding, plainWords: true })
        .flatMap((word): ClassicWord[] => {
          const { lemma, surface, article, ipa, sense } = word
          if (!sense || !isClear({ lemma, surface, partOfSpeech: sense.partOfSpeech })) return []
          const sentence = excerpt(text.sentences[text.tokens[word.position].sentence], surface)
          return sentence ? [{ lemma, surface, article, ipa, partOfSpeech: sense.partOfSpeech, meaning: sense.meaning, sentence }] : []
        })
        .slice(0, limit)
      words.forEach((word) => excluding.add(word.lemma))
      return { name: chapter.name, words }
    })
    .filter((chapter) => chapter.words.length > 0)
}

export async function openLexicon(language: Language): Promise<Lexicon> {
  const file = (name: string) => readFile(`public/${name}-${language}.txt`, 'utf8')
  return new Lexicon(await initSqlJs(), {
    language,
    database: new Uint8Array(await readFile(`public/lexicon-${language}.sqlite`)),
    stopWords: await file('stopwords'),
    pronunciations: await file('pronunciations'),
    frequency: language === 'en' ? undefined : await file('frequency'),
  })
}

const longestExcerpt = 200
const manyChapters = 20

function excerpt(sentence: string, surface: string): string | undefined {
  const text = sentence.replace(/\s+/g, ' ').replace(/_/g, '').trim()
  const at = text.search(new RegExp(`(?<![\\p{L}-])${surface}(?![\\p{L}-])`, 'u'))
  if (at < 0) return undefined
  if (text.length <= longestExcerpt) return text
  const room = (longestExcerpt - surface.length) / 2
  const start = at <= room ? 0 : text.indexOf(' ', at - room) + 1
  const after = at + surface.length + room
  const end = after >= text.length ? text.length : text.lastIndexOf(' ', after)
  return `${start > 0 ? '… ' : ''}${text.slice(start, Math.max(end, at + surface.length))}${end < text.length ? ' …' : ''}`
}
