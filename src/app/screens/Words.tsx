import { useEffect, useState } from 'react'
import { loadAllBooks } from '../../books/shelf'
import { fillSenses } from '../../books/picking'
import type { Book, BookInfo, Card } from '../../books/model'
import type { Language } from '../../picker/lexicon'
import { languageNames } from '../../books/language'
import { keyOf, sharedSpellings, type CollectedWord, type WordState } from '../../words/record'
import { reviewDeck } from '../../words/review'
import type { ComfortLevels } from '../settings'
import { Headword } from '../parts'

export default function Words({
  shelf,
  words,
  records,
  levels,
  lastLanguage,
  review,
  start,
}: {
  shelf: BookInfo[]
  words: Record<string, WordState>
  records: Map<string, CollectedWord>
  levels: ComfortLevels
  lastLanguage: Language
  review: (deck: Card[]) => void
  start: () => void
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
  const byKey = new Map(list.map((card) => [keyOf(card), card]))
  const deck = reviewDeck(
    [...records.values()].filter((record) => byKey.has(record.key)),
    lastLanguage,
  )
  const shared = sharedSpellings(list)
  return (
    <>
      <div className="words-head">
        <h1 className="title">Your words</h1>
        {deck && (
          <button className="ghost" onClick={() => review(deck.keys.flatMap((key) => byKey.get(key) ?? []))}>
            Worth another look
          </button>
        )}
      </div>
      {Object.keys(words).length === 0 && (
        <section className="words-empty" aria-labelledby="words-empty-title">
          <h2 id="words-empty-title">The words you learn will be here.</h2>
          <p className="words-empty-intro">
            The words you read on cards will appear here, with their meanings. Come back for a short review whenever you like.
          </p>
          <button className="primary large" onClick={start}>
            {shelf.length ? 'Choose a book' : 'Add a book'} <span aria-hidden="true">↗</span>
          </button>
        </section>
      )}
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

function useDictionaryCards(keys: string[], levels: ComfortLevels): Map<string, Card> {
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
      fillSenses([{ name: '', words: lemmas.map((lemma) => ({ lemma, surface: lemma, partOfSpeech: '' })) }], language, levels[language] ?? 'comfortable'),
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
