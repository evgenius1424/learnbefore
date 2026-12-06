import { useEffect, useState } from 'react'
import { loadAllBooks } from '../../books/library'
import { fillMeanings } from '../../books/picking'
import type { Book, BookInfo, Card } from '../../books/model'
import type { Level } from '../../picker/picker'
import type { WordState } from '../../words/record'

export default function Words({
  shelf,
  words,
  level,
  review,
}: {
  shelf: BookInfo[]
  words: Record<string, WordState>
  level: Level
  review: (deck: Card[]) => void
}) {
  const books = useAllBooks(shelf)
  const cards = new Map<string, Card>()
  for (const book of books)
    for (const chapter of book.chapters) for (const card of chapter.words) if (words[card.lemma] && !cards.has(card.lemma)) cards.set(card.lemma, card)
  const missing = Object.keys(words).filter((lemma) => !cards.has(lemma))
  const filled = useDictionaryCards(books.length > 0 || shelf.length === 0 ? missing : [], level)
  const list = [...cards.values(), ...missing.flatMap((lemma) => filled.get(lemma) ?? [])]
  const unsure = list.filter((card) => words[card.lemma] === 'seen')
  return (
    <>
      <div className="words-head">
        <h1 className="title">Your words</h1>
        {unsure.length > 0 && (
          <button className="ghost" onClick={() => review(shuffled(unsure).slice(0, 15))}>
            Worth another look
          </button>
        )}
      </div>
      <div className="word-list">
        {list.map((card) => (
          <div key={card.lemma} className="word-row">
            <div>
              <span className="serif">{card.lemma}</span>
              {words[card.lemma] === 'known' && <span className="muted small">Known</span>}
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

function useDictionaryCards(lemmas: string[], level: Level): Map<string, Card> {
  const [cards, setCards] = useState(new Map<string, Card>())
  const key = lemmas.join(' ')
  useEffect(() => {
    if (!key) return
    let current = true
    const words = key.split(' ').map((lemma) => ({ lemma, surface: lemma, partOfSpeech: '' }))
    void fillMeanings([{ name: '', words }], level).then(([chapter]) => {
      if (current) setCards(new Map((chapter?.words ?? []).map((card) => [card.lemma, card])))
    })
    return () => {
      current = false
    }
  }, [key, level])
  return cards
}

function shuffled<T>(items: T[]): T[] {
  return [...items].sort(() => Math.random() - 0.5)
}
