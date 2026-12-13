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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'

export default function Words({
  shelf,
  words,
  records,
  levels,
  lastLanguage,
  review,
  remove,
}: {
  shelf: BookInfo[]
  words: Record<string, WordState>
  records: Map<string, CollectedWord>
  levels: ComfortLevels
  lastLanguage: Language
  review: (deck: Card[]) => void
  remove: (key: string) => void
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
      {Object.keys(words).length === 0 && <p className="muted">Words from your cards gather here.</p>}
      <div className="word-list">
        {list.map((card) => (
          <div key={keyOf(card)} className="word-row" tabIndex={-1}>
            <div>
              <span className="serif">
                <Headword card={card} />
              </span>
              {shared.has(card.lemma.toLowerCase()) && <span className="language-cue">{languageNames[card.language ?? 'en']}</span>}
              {words[keyOf(card)] === 'known' && <span className="muted small word-known">Known</span>}
              <AlertDialog>
                <AlertDialogTrigger className="word-remove" aria-label={`Remove ${card.lemma} (${languageNames[card.language ?? 'en']})`}>
                  Remove
                </AlertDialogTrigger>
                <AlertDialogContent className="rounded-3xl bg-card p-7">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="font-serif text-2xl font-normal">Remove {card.lemma}?</AlertDialogTitle>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="mx-0 mb-0 border-0 bg-transparent p-0 pt-3">
                    <AlertDialogCancel className="h-10 rounded-full px-5">Keep</AlertDialogCancel>
                    <AlertDialogAction className="h-10 rounded-full px-5" onClick={() => remove(keyOf(card))}>
                      Remove
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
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
