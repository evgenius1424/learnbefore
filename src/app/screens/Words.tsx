import { useEffect, useState } from 'react'
import { loadAllBooks } from '../../books/library'
import { fillMeanings } from '../../books/picking'
import type { Book, BookInfo, Card } from '../../books/model'
import type { Language } from '../../picker/lexicon'
import { languageNames } from '../../books/language'
import { keyOf, sharedSpellings, type WordState } from '../../words/record'
import type { Levels } from '../settings'
import { Headword } from '../parts'

export default function Words({
  shelf,
  words,
  levels,
  lastLanguage,
  review,
}: {
  shelf: BookInfo[]
  words: Record<string, WordState>
  levels: Levels
  lastLanguage: Language
  review: (deck: Card[]) => void
}) {
  const books = useAllBooks(shelf)
  const cards = new Map<string, Card>()
  for (const book of books)
    for (const chapter of book.chapters)
      for (const card of chapter.words) {
        const key = keyOf(card)
        if (words[key] && !cards.has(key)) cards.set(key, card)
      }
  const missing = Object.keys(words).filter((key) => !cards.has(key))
  const filled = useDictionaryCards(books.length > 0 || shelf.length === 0 ? missing : [], levels)
  const list = [...cards.values(), ...missing.flatMap((key) => filled.get(key) ?? [])]
  const unsure = list.filter((card) => words[keyOf(card)] === 'seen')
  const shared = sharedSpellings(list)
  const reviewLanguage = unsure.some((card) => (card.language ?? 'en') === lastLanguage) ? lastLanguage : (unsure[0]?.language ?? 'en')
  return (
    <>
      <div className="words-head">
        <h1 className="title">Your words</h1>
        {unsure.length > 0 && (
          <button className="ghost" onClick={() => review(shuffled(unsure.filter((card) => (card.language ?? 'en') === reviewLanguage)).slice(0, 15))}>
            Worth another look
          </button>
        )}
      </div>
      <div className="word-list">
        {list.map((card) => (
          <div key={keyOf(card)} className="word-row">
            <div>
              <span className="serif">
                <Headword card={card} />
              </span>
              {shared.has(card.lemma.toLowerCase()) && <span className="language-cue">{languageNames[card.language ?? 'en']}</span>}
              {words[keyOf(card)] === 'known' && <span className="muted small">Known</span>}
            </div>
            <span className="soft">{card.meaning}</span>
          </div>
        ))}
      </div>
    </>
  )
}

export function useAllBooks(shelf: BookInfo[]): Book[] {
  const [books, setBooks] = useState<Book[]>([])
  useEffect(() => {
    let current = true
    void loadAllBooks(shelf).then((loaded) => current && setBooks(loaded))
    return () => {
      current = false
    }
  }, [shelf])
  return books
}

function useDictionaryCards(keys: string[], levels: Levels): Map<string, Card> {
  const [cards, setCards] = useState(new Map<string, Card>())
  const joined = keys.join('\n')
  useEffect(() => {
    if (!joined) return
    let current = true
    const byLanguage = new Map<Language, string[]>()
    for (const key of joined.split('\n')) {
      const split = key.indexOf(':')
      const language = key.slice(0, split) as Language
      byLanguage.set(language, [...(byLanguage.get(language) ?? []), key.slice(split + 1)])
    }
    const filling = [...byLanguage].map(([language, lemmas]) =>
      fillMeanings([{ name: '', words: lemmas.map((lemma) => ({ lemma, surface: lemma, partOfSpeech: '' })) }], language, levels[language] ?? 'comfortable'),
    )
    void Promise.all(filling).then((results) => {
      if (current) setCards(new Map(results.flatMap(([chapter]) => chapter?.words ?? []).map((card) => [keyOf(card), card])))
    })
    return () => {
      current = false
    }
  }, [joined, levels])
  return cards
}

function shuffled<T>(items: T[]): T[] {
  return [...items].sort(() => Math.random() - 0.5)
}
