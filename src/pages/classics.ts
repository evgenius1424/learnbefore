import type { Language } from '../picker/lexicon'

export interface Classic {
  slug: string
  gutenberg: number
  language: Language
  title: string
  author: string
  about: string
  unit?: string
  continuous?: boolean
}

export interface ClassicWord {
  lemma: string
  surface: string
  article?: string
  ipa: string
  partOfSpeech: string
  meaning: string
  sentence: string
}

export interface ClassicChapter {
  name: string
  words: ClassicWord[]
}

export function wordTotal(chapters: ClassicChapter[]): number {
  return chapters.reduce((total, chapter) => total + chapter.words.length, 0)
}
