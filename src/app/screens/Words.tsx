import { useEffect, useState } from 'react'
import { loadAllBooks } from '../../books/library'
import type { Book, BookInfo, Card } from '../../books/model'
import type { WordState } from '../../words/record'

export default function Words({ shelf, words, review }: { shelf: BookInfo[]; words: Record<string, WordState>; review: (deck: Card[]) => void }) {
  const books = useAllBooks(shelf)
  const cards = new Map<string, Card>()
  for (const book of books)
    for (const chapter of book.chapters) for (const card of chapter.words) if (words[card.lemma] && !cards.has(card.lemma)) cards.set(card.lemma, card)
  const list = [...cards.values()]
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

function shuffled<T>(items: T[]): T[] {
  return [...items].sort(() => Math.random() - 0.5)
}
