import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { createPopoverController, Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from '@ui-sdk/react/popover'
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
import { ChevronIcon, Cover, SpeakerIcon, highlighted, readable, speak } from '../parts'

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
  const [peek] = useState(() => createPopoverController<string>())
  const [current, setCurrent] = useState<string>()
  const [direction, setDirection] = useState<Direction>('none')
  const page = useRef<HTMLDivElement>(null)
  const cards = useMemo(() => new Map(book?.chapters.flatMap((chapter) => chapter.words.map((card) => [card.lemma, card] as const))), [book])
  const order = useMemo(() => [...cards.keys()].filter((lemma) => words[lemma] !== 'known'), [cards, words])
  const latest = useRef({ words, markWord, learn, order })
  useLayoutEffect(() => {
    latest.current = { words, markWord, learn, order }
  })

  const read = useCallback((lemma: string | undefined) => {
    const { words, markWord } = latest.current
    if (lemma && !words[lemma]) markWord(lemma, 'seen')
  }, [])

  const show = useCallback(
    (lemma: string | undefined, toward: Direction) => {
      const chip = lemma ? chipFor(page.current, lemma) : undefined
      if (!lemma || !chip) return void peek.close()
      setDirection(toward)
      chip.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
      void peek.open({ payload: lemma, anchor: chip })
    },
    [peek],
  )

  const step = useCallback(
    (by: 1 | -1) => {
      const lemma = peek.getPayload()
      if (!lemma) return
      read(lemma)
      show(neighbour(latest.current.order, lemma, by), by > 0 ? 'forward' : 'back')
    },
    [peek, read, show],
  )

  const know = useCallback(
    (lemma: string) => {
      const { order } = latest.current
      const next = neighbour(order, lemma, 1) ?? neighbour(order, lemma, -1)
      const before = latest.current.words[lemma]
      leave(chipFor(page.current, lemma), () => {
        latest.current.markWord(lemma, 'known')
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
      })
      show(next, 'forward')
    },
    [show],
  )

  const learnChapter = useCallback((cards: Card[]) => latest.current.learn(cards, 'Enjoy the chapter'), [])

  if (!book) return null
  const card = current ? cards.get(current) : undefined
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
      <div className="chapters" ref={page}>
        {book.chapters.map((chapter, index) => (
          <ChapterSection
            key={index}
            chapter={chapter}
            states={chapter.words.map((card) => stateLetter[words[card.lemma] ?? 'new']).join('')}
            current={current && chapter.words.some((card) => card.lemma === current) ? current : undefined}
            peek={peek}
            learn={learnChapter}
          />
        ))}
      </div>
      <Popover
        controller={peek}
        onPayloadChange={(lemma, details) => {
          if (details.reason === 'trigger-press') {
            read(current)
            setDirection('none')
          }
          setCurrent(lemma as string)
        }}
        onOpenChange={(open) => {
          if (open) return
          read(peek.getPayload())
          setCurrent(undefined)
        }}
      >
        <PopoverContent<string>
          className="peek"
          side="bottom"
          align="center"
          sideOffset={10}
          collisionPadding={16}
          initialFocus="[data-next]"
          finalFocus="none"
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight') step(1)
            else if (event.key === 'ArrowLeft') step(-1)
            else if (event.key.toLowerCase() === 'k' && !event.metaKey && !event.ctrlKey && card) know(card.lemma)
            else return
            event.preventDefault()
          }}
        >
          {card && (
            <WordPeek
              key={card.lemma}
              card={card}
              direction={direction}
              hasPrevious={!!neighbour(order, card.lemma, -1)}
              hasNext={!!neighbour(order, card.lemma, 1)}
              step={step}
              know={know}
            />
          )}
        </PopoverContent>
      </Popover>
      <Toaster />
    </div>
  )
}

const ChapterSection = memo(function ChapterSection({
  chapter,
  states,
  current,
  peek,
  learn,
}: {
  chapter: Chapter
  states: string
  current: string | undefined
  peek: Peek
  learn: (cards: Card[]) => void
}) {
  const items = chapter.words.map((card, i) => ({ card, seen: states[i] === 's' })).filter((_, i) => states[i] !== 'k')
  const remaining = items.map((item) => item.card)
  const done = items.every((item) => item.seen)

  useEffect(() => {
    for (const card of chapter.words) entering.delete(card.lemma)
  }, [chapter, states])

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
      <div className="chips">
        {items.map(({ card, seen }) => (
          <PopoverTrigger
            key={card.lemma}
            controller={peek}
            payload={card.lemma}
            data-lemma={card.lemma}
            data-current={card.lemma === current ? '' : undefined}
            className={`chip${seen ? ' seen' : ''}${entering.has(card.lemma) ? ' entering' : ''}`}
          >
            {card.lemma}
          </PopoverTrigger>
        ))}
        {remaining.length === 0 && <span className="all-known">All known</span>}
      </div>
    </section>
  )
})

function WordPeek({
  card,
  direction,
  hasPrevious,
  hasNext,
  step,
  know,
}: {
  card: Card
  direction: Direction
  hasPrevious: boolean
  hasNext: boolean
  step: (by: 1 | -1) => void
  know: (lemma: string) => void
}) {
  return (
    <div className="peek-body" data-direction={direction}>
      <div className="peek-head">
        <PopoverTitle className="peek-word">{card.lemma}</PopoverTitle>
        <button className="round small" aria-label="Pronounce" onClick={() => speak(card.lemma)}>
          <SpeakerIcon />
        </button>
      </div>
      {card.ipa && <span className="peek-ipa">/{readable(card.ipa)}/</span>}
      <PopoverDescription className="peek-meaning">{card.meaning}</PopoverDescription>
      {card.example && <p className="peek-example">{highlighted(card.example, card)}</p>}
      <div className="peek-foot">
        <button className="peek-known" onClick={() => know(card.lemma)}>
          I know this one
        </button>
        <div className="peek-nav">
          <button className="round small" aria-label="Previous word" disabled={!hasPrevious} onClick={() => step(-1)}>
            <ChevronIcon left />
          </button>
          <button className="round small solid" aria-label="Next word" data-next="" disabled={!hasNext} onClick={() => step(1)}>
            <ChevronIcon />
          </button>
        </div>
      </div>
    </div>
  )
}

type Direction = 'forward' | 'back' | 'none'
type Peek = ReturnType<typeof createPopoverController<string>>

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

function chipFor(page: HTMLElement | null, lemma: string): HTMLElement | undefined {
  return [...(page?.querySelectorAll<HTMLElement>('.chip[data-lemma]:not([data-leaving])') ?? [])].find((chip) => chip.dataset.lemma === lemma)
}

function neighbour(order: string[], lemma: string, by: 1 | -1): string | undefined {
  const index = order.indexOf(lemma)
  return index < 0 ? undefined : order[index + by]
}

function leave(chip: HTMLElement | undefined, commit: () => void) {
  if (!chip) return commit()
  chip.dataset.leaving = 'true'
  const container = chip.parentElement
  const finish = () => {
    const first = new Map([...(container?.children ?? [])].map((child) => [child, child.getBoundingClientRect()]))
    flushSync(commit)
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
  if (prefersReducedMotion()) return finish()
  chip.animate(
    [
      { transform: 'scale(1)', opacity: 1, filter: 'blur(0)' },
      { transform: 'scale(0.6)', opacity: 0, filter: 'blur(6px)' },
    ],
    { duration: 220, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
  ).onfinish = finish
}

function prefersReducedMotion(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}
