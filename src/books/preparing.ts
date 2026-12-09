import type { Language } from '../picker/lexicon'
import type { ComfortLevel } from '../picker/picker'
import type { BookText } from './text'
import { detectLanguage } from './language'
import { bookVersion, loadText, saveBook, saveText } from './shelf'
import type { Book } from './model'
import { pickChapters } from './picking'

export interface Reader {
  lastLanguage: Language
  comfortLevel: (language: Language) => ComfortLevel | undefined
  known: (language: Language) => string[]
}

export async function addBook(text: BookText, reader: Reader, onChapter: (index: number) => void = () => {}): Promise<Book> {
  if (text.chapters.length === 0) throw new Error('No text found')
  const detected = detectLanguage(text)
  if (detected === 'other') throw new Error('Learnbefore reads English and German for now')
  const language = detected ?? reader.lastLanguage
  const { level, chapters } = await pick(text, language, reader, onChapter)
  const book: Book = { id: crypto.randomUUID(), title: text.title, language, level, added: Date.now(), chapters }
  await saveText(book.id, text)
  await saveBook(book)
  return book
}

export async function readAs(book: Book, language: Language, reader: Reader): Promise<Book | undefined> {
  const version = await bookVersion(book.id)
  const text = await loadText(book.id)
  if (!text || version === undefined) return undefined
  const { level, chapters } = await pick(text, language, reader)
  if ((await bookVersion(book.id)) !== version) return undefined
  const updated = { ...book, language, level, chapters }
  await saveBook(updated)
  return updated
}

async function pick(text: BookText, language: Language, reader: Reader, onChapter: (index: number) => void = () => {}) {
  const level = reader.comfortLevel(language) ?? 'comfortable'
  const chapters = await pickChapters(text, language, level, reader.known(language), onChapter)
  return { level, chapters }
}
