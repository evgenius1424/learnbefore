import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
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
import { Toaster, toast } from '@/components/ui/toast'
import { cachedBook, loadBook } from '../../books/library'
import type { Book, Card, Chapter, WordState } from '../../books/model'
import { Cover } from '../parts'

export default function BookPage({
  id,
  words,
  markWord,
  learn,
  remove,
}: {
  id: string
  words: Record<string, WordState>
  markWord: (lemma: string, state: WordState | undefined) => void
  learn: (deck: Card[], ending: string) => void
  remove: () => void
}) {
  const book = useBook(id)
  const latest = useRef({ words, markWord, learn })
  useLayoutEffect(() => {
    latest.current = { words, markWord, learn }
  })

  const know = useCallback((lemma: string) => {
    const { words, markWord } = latest.current
    const before = words[lemma]
    markWord(lemma, 'known')
    toast(lemma, {
      description: 'Known. It won’t come up again.',
      action: {
        label: 'Undo',
        onAction: () => {
          entering.add(lemma)
          latest.current.markWord(lemma, before)
        },
      },
    })
  }, [])
  const learnChapter = useCallback((cards: Card[]) => latest.current.learn(cards, 'Enjoy the chapter'), [])

  if (!book) return null
  return (
    <div className="book-page">
      <aside>
        <div className="cover-large">
          <Cover title={book.title} />
        </div>
        <button
          className="primary"
          onClick={() =>
            learn(
              book.chapters.flatMap((chapter) => chapter.words).filter((card) => words[card.lemma] !== 'known'),
              'Enjoy the book',
            )
          }
        >
          Learn the whole book
        </button>
        <AlertDialog>
          <AlertDialogTrigger className="quiet">Remove</AlertDialogTrigger>
          <AlertDialogContent className="rounded-3xl bg-card p-7">
            <AlertDialogHeader>
              <AlertDialogTitle className="font-serif text-2xl font-normal">Remove {book.title}?</AlertDialogTitle>
            </AlertDialogHeader>
            <AlertDialogFooter className="mx-0 mb-0 border-0 bg-transparent p-0 pt-3">
              <AlertDialogCancel className="h-10 rounded-full px-5">Keep</AlertDialogCancel>
              <AlertDialogAction className="h-10 rounded-full px-5" onClick={remove}>
                Remove
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </aside>
      <div className="chapters">
        <p className="hint">Tap a word you already know</p>
        {book.chapters.map((chapter, index) => (
          <ChapterSection
            key={index}
            chapter={chapter}
            states={chapter.words.map((card) => stateLetter[words[card.lemma] ?? 'new']).join('')}
            know={know}
            learn={learnChapter}
          />
        ))}
      </div>
      <Toaster />
    </div>
  )
}

const ChapterSection = memo(function ChapterSection({
  chapter,
  states,
  know,
  learn,
}: {
  chapter: Chapter
  states: string
  know: (lemma: string) => void
  learn: (cards: Card[]) => void
}) {
  const chips = useRef<HTMLDivElement>(null)
  const items = chapter.words.map((card, i) => ({ card, seen: states[i] === 's' })).filter((_, i) => states[i] !== 'k')
  const remaining = items.map((item) => item.card)
  const done = items.every((item) => item.seen)

  useEffect(() => {
    for (const card of chapter.words) entering.delete(card.lemma)
  }, [chapter, states])

  const tap = (element: HTMLButtonElement, lemma: string) => {
    if (element.dataset.leaving) return
    element.dataset.leaving = 'true'
    const finish = () => {
      const container = chips.current
      const first = new Map([...(container?.children ?? [])].map((child) => [child, child.getBoundingClientRect()]))
      flushSync(() => know(lemma))
      if (!container) return
      for (const child of container.children) {
        const before = first.get(child)
        if (!before) continue
        const after = child.getBoundingClientRect()
        const dx = before.left - after.left
        const dy = before.top - after.top
        if (dx || dy)
          child.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.2, 0.9, 0.2, 1)' })
      }
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish()
    element.animate(
      [
        { transform: 'scale(1)', opacity: 1, filter: 'blur(0)' },
        { transform: 'scale(0.6)', opacity: 0, filter: 'blur(6px)' },
      ],
      { duration: 220, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
    ).onfinish = finish
  }

  return (
    <section>
      <div className="chapter-head">
        <h2>Before {chapter.name}</h2>
        {remaining.length > 0 && (
          <button className="ghost" onClick={() => learn(remaining)}>
            {done ? 'Again' : 'Learn'}
          </button>
        )}
      </div>
      <div className="chips" ref={chips}>
        {items.map(({ card, seen }) => (
          <button
            key={card.lemma}
            className={`chip${seen ? ' seen' : ''}${entering.has(card.lemma) ? ' entering' : ''}`}
            aria-label={`I know ${card.lemma}`}
            onClick={(event) => tap(event.currentTarget, card.lemma)}
          >
            {card.lemma}
          </button>
        ))}
        {remaining.length === 0 && <span className="all-known">All known</span>}
      </div>
    </section>
  )
})

const entering = new Set<string>()
const stateLetter = { new: '-', seen: 's', known: 'k' } as const

function useBook(id: string): Book | undefined {
  const [book, setBook] = useState(() => cachedBook(id))
  useEffect(() => {
    let current = true
    void loadBook(id).then((loaded) => current && setBook(loaded))
    return () => {
      current = false
    }
  }, [id])
  return book?.id === id ? book : cachedBook(id)
}
