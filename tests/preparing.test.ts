// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vite-plus/test'
import type { BookText } from '../src/books/text'
import type { Chapter } from '../src/books/model'
import type { Language } from '../src/picker/lexicon'
import type { ComfortLevel } from '../src/picker/picker'
import type { Reader } from '../src/books/preparing'

const picks = vi.hoisted(() => ({
  calls: [] as { language: Language; level: ComfortLevel; known: string[] }[],
  next: async (_text: BookText): Promise<Chapter[]> => [],
}))

vi.mock('../src/books/picking', () => ({
  pickChapters: async (text: BookText, language: Language, level: ComfortLevel, known: string[], onChapter: (index: number) => void) => {
    picks.calls.push({ language, level, known })
    const chapters = await picks.next(text)
    chapters.forEach((_, index) => onChapter(index))
    return chapters
  },
}))

beforeEach(() => {
  vi.resetModules()
  globalThis.indexedDB = new IDBFactory()
  picks.calls = []
  picks.next = async () => [chapter('One', 'trudge')]
})

test('adding a book picks in the detected language at its comfort level and saves book and text', async () => {
  const { addBook, library } = await modules()
  const progress: number[] = []

  const book = await addBook(english, reader({ comfortLevel: (language) => (language === 'en' ? 'almostFluent' : undefined) }), (index) => progress.push(index))

  expect(book).toMatchObject({ title: 'Moor', language: 'en', level: 'almostFluent' })
  expect(picks.calls).toEqual([{ language: 'en', level: 'almostFluent', known: ['en-known'] }])
  expect(progress).toEqual([0])
  expect(await library.loadText(book.id)).toEqual(english)
  expect((await library.loadShelf()).map((info) => info.id)).toEqual([book.id])
})

test('a book with nothing to learn is still saved', async () => {
  const { addBook, library } = await modules()
  picks.next = async () => []

  const book = await addBook(english, reader())

  expect(book.chapters).toEqual([])
  expect((await library.loadBook(book.id))?.chapters).toEqual([])
})

test('a book in no supported language falls back to the last language, an unknown one is refused', async () => {
  const { addBook, library } = await modules()

  const short = await addBook({ title: 'Note', chapters: [{ name: 'One', text: 'Moor' }] }, reader({ lastLanguage: 'de' }))
  expect(short.language).toBe('de')
  expect(picks.calls[0].level).toBe('comfortable')

  await expect(addBook(french, reader())).rejects.toThrow('English, German, and Russian')
  await expect(addBook({ title: 'Empty', chapters: [] }, reader())).rejects.toThrow('No text found')
  expect(await library.loadShelf()).toHaveLength(1)
})

test('a Russian book uses its own level and known words', async () => {
  const { addBook, library } = await modules()
  const text: BookText = {
    title: 'Дом',
    chapters: [{ name: 'Один', text: 'Он был в доме, и она сказала, что это не так, но они уже ушли.' }],
  }
  const book = await addBook(text, reader({ comfortLevel: (language) => (language === 'ru' ? 'gettingBy' : undefined) }))
  expect(book.language).toBe('ru')
  expect(picks.calls).toEqual([{ language: 'ru', level: 'gettingBy', known: ['ru-known'] }])
  expect(await library.loadText(book.id)).toEqual(text)
})

test('a failed pick saves neither book nor text', async () => {
  const { addBook, library } = await modules()
  picks.next = async () => {
    throw new Error('The word picker stopped')
  }

  await expect(addBook(english, reader())).rejects.toThrow('The word picker stopped')
  expect(await library.loadShelf()).toEqual([])
})

test('Read as picks the saved text again in the new language and saves it', async () => {
  const { addBook, readAs, library } = await modules()
  const book = await addBook(english, reader())
  picks.next = async () => [chapter('One', 'Gelübde')]

  const updated = await readAs(book, 'de', reader({ comfortLevel: (language) => (language === 'de' ? 'gettingBy' : undefined) }))

  expect(updated).toMatchObject({ id: book.id, language: 'de', level: 'gettingBy' })
  expect(picks.calls[1]).toEqual({ language: 'de', level: 'gettingBy', known: ['de-known'] })
  expect((await library.loadShelf())[0]).toMatchObject({ language: 'de', level: 'gettingBy' })
})

test('Read as keeps the book when the pick fails or the book changed meanwhile', async () => {
  const { addBook, readAs, library } = await modules()
  const book = await addBook(english, reader())

  picks.next = async () => {
    throw new Error('The word picker stopped')
  }
  await expect(readAs(book, 'de', reader())).rejects.toThrow()

  picks.next = async () => {
    await new Promise((resolve) => setTimeout(resolve, 2))
    await library.saveBook({ ...book, title: 'Renamed' })
    return [chapter('One', 'Gelübde')]
  }
  expect(await readAs(book, 'de', reader())).toBeUndefined()

  library.forget(book.id)
  expect(await library.loadBook(book.id)).toMatchObject({ language: 'en', title: 'Renamed', chapters: book.chapters })
})

async function modules() {
  const [preparing, library] = await Promise.all([import('../src/books/preparing'), import('../src/books/shelf')])
  return { ...preparing, library }
}

function reader(overrides: Partial<Reader> = {}): Reader {
  return { lastLanguage: 'en', comfortLevel: () => undefined, known: (language) => [`${language}-known`], ...overrides }
}

function chapter(name: string, lemma: string): Chapter {
  return { name, words: [{ lemma, surface: lemma, ipa: '', partOfSpeech: 'verb', meaning: 'A meaning.', example: 'An example.' }] }
}

const english: BookText = {
  title: 'Moor',
  chapters: [{ name: 'One', text: 'The man was on the moor and he had walked with his dog to the house that she had built for them.' }],
}

const french: BookText = {
  title: 'Lande',
  chapters: [{ name: 'Un', text: 'Le chien est dans la maison et il ne veut pas sortir avec elle pour une promenade dans le parc qui est au bout de la rue.' }],
}
