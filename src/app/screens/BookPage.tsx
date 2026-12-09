import { memo, type MouseEvent, type PointerEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { createPopoverController, Popover, PopoverContent, PopoverDescription, PopoverTitle } from '@ui-sdk/react/popover'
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
import { bookLanguage, nextSession } from '../../books/cards'
import { cachedBook, loadBook, loadText } from '../../books/shelf'
import { languageNames } from '../../books/language'
import type { Language } from '../../picker/lexicon'
import type { Book, Card, Chapter } from '../../books/model'
import { statesIn, wordKey, type WordState } from '../../words/record'
import { Cover, DictionaryLink, Headword, OtherSenses, SpeakerIcon, highlighted, readable, speak, useSense } from '../parts'

export default function BookPage({
  id,
  words: allWords,
  markWord: markKey,
  learn,
  opened,
  readAs,
  remove,
}: {
  id: string
  words: Record<string, WordState>
  markWord: (key: string, state: WordState | undefined) => void
  learn: (deck: Card[], ending: string) => void
  opened: (language: Language) => void
  readAs: (book: Book, language: Language) => Promise<Book | undefined>
  remove: () => void
}) {
  const [book, setBook] = useBook(id)
  const language = book ? bookLanguage(book) : 'en'
  const [hasText, setHasText] = useState(false)
  const [rereading, setRereading] = useState(false)
  useEffect(() => {
    let current = true
    void loadText(id).then((text) => current && setHasText(Boolean(text)))
    return () => {
      current = false
    }
  }, [id])
  useEffect(() => {
    if (book) opened(language)
  }, [book, language, opened])
  useEffect(() => () => toast.dismiss(), [])
  const words = useMemo(() => statesIn(allWords, language), [allWords, language])
  const markWord = useCallback((lemma: string, state: WordState | undefined) => markKey(wordKey(language, lemma), state), [markKey, language])
  const [peek] = useState(() => createPopoverController<string>())
  const [current, setCurrent] = useState<string>()
  const cards = useMemo(() => new Map(book?.chapters.flatMap((chapter) => chapter.words.map((card) => [card.lemma, card] as const))), [book])
  const latest = useRef({ words, markWord, learn })
  useLayoutEffect(() => {
    latest.current = { words, markWord, learn }
  })

  const show = useCallback((lemma: string, chip: HTMLElement) => void peek.open({ payload: lemma, anchor: untransformed(chip) }), [peek])

  const know = useCallback(
    (lemma: string, chip: HTMLElement | undefined) => {
      if (peek.getPayload() === lemma) peek.close()
      const before = latest.current.words[lemma]
      leave(chip, () => {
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
    },
    [peek],
  )

  const learnChapter = useCallback((cards: Card[]) => latest.current.learn(cards, 'Enjoy the chapter'), [])

  if (!book) return null
  return (
    <div className="book-page">
      <aside>
        <div className="cover-large">
          <Cover title={book.title} />
        </div>
        {book.chapters.some((chapter) => chapter.words.length) && (
          <button
            className="primary"
            onClick={() =>
              learn(
                nextSession(
                  book.chapters.flatMap((chapter) => chapter.words).filter((card) => words[card.lemma] !== 'known'),
                  (lemma) => words[lemma] === 'seen',
                ),
                'Enjoy the book',
              )
            }
          >
            Learn the next words
          </button>
        )}
        {hasText &&
          otherLanguages(language).map((other) => (
            <button
              key={other}
              className="quiet"
              disabled={rereading}
              onClick={() => {
                setRereading(true)
                void readAs(book, other)
                  .then((updated) => updated && setBook(updated))
                  .finally(() => setRereading(false))
              }}
            >
              {rereading ? 'Reading…' : `Read as ${languageNames[other]}`}
            </button>
          ))}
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
        {!book.chapters.some((chapter) => chapter.words.length) && <p className="all-known">Nothing needs preparation here</p>}
        {book.chapters
          .filter((chapter) => chapter.words.length)
          .map((chapter, index) => (
            <ChapterSection
              key={index}
              chapter={chapter}
              states={chapter.words.map((card) => stateLetter[words[card.lemma] ?? 'new']).join('')}
              current={current && chapter.words.some((card) => card.lemma === current) ? current : undefined}
              know={know}
              show={show}
              learn={learnChapter}
            />
          ))}
      </div>
      <Popover
        controller={peek}
        onPayloadChange={(lemma) => setCurrent(lemma as string)}
        onOpenChange={(open) => {
          const lemma = peek.getPayload()
          if (open) return setCurrent(lemma)
          if (lemma && !latest.current.words[lemma]) latest.current.markWord(lemma, 'seen')
          setCurrent(undefined)
        }}
      >
        <PopoverContent<string> className="peek" side="bottom" align="center" sideOffset={10} collisionPadding={16} initialFocus="none" finalFocus="none">
          {({ payload }) => {
            const card = payload ? cards.get(payload) : undefined
            return card && <WordPeek key={card.lemma} card={card} know={(lemma) => know(lemma, chipFor(lemma))} />
          }}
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
  know,
  show,
  learn,
}: {
  chapter: Chapter
  states: string
  current: string | undefined
  know: (lemma: string, chip: HTMLElement) => void
  show: (lemma: string, chip: HTMLElement) => void
  learn: (cards: Card[]) => void
}) {
  const items = chapter.words.map((card, i) => ({ card, seen: states[i] === 's' })).filter((_, i) => states[i] !== 'k')
  const remaining = items.map((item) => item.card)
  const seenLemmas = new Set(items.filter((item) => item.seen).map((item) => item.card.lemma))
  const done = items.every((item) => item.seen)

  useEffect(() => {
    for (const card of chapter.words) entering.delete(card.lemma)
  }, [chapter, states])

  return (
    <section>
      <div className="chapter-head">
        <h2>Before {chapter.name}</h2>
        {remaining.length > 0 && (
          <button className="ghost" onClick={() => learn(nextSession(remaining, (lemma) => seenLemmas.has(lemma)))}>
            {done ? 'Again' : 'Learn'}
          </button>
        )}
      </div>
      <div className="chips">
        {items.map(({ card, seen }) => (
          <Chip key={card.lemma} lemma={card.lemma} seen={seen} current={card.lemma === current} know={know} show={show} />
        ))}
        {remaining.length === 0 && <span className="all-known">All known</span>}
      </div>
    </section>
  )
})

function Chip({
  lemma,
  seen,
  current,
  know,
  show,
}: {
  lemma: string
  seen: boolean
  current: boolean
  know: (lemma: string, chip: HTMLElement) => void
  show: (lemma: string, chip: HTMLElement) => void
}) {
  const press = useLongPress((chip) => show(lemma, chip))
  return (
    <button
      data-lemma={lemma}
      data-current={current ? '' : undefined}
      className={`chip${seen ? ' seen' : ''}${entering.has(lemma) ? ' entering' : ''}`}
      aria-label={`I know ${lemma}`}
      {...press.handlers}
      onClick={(event) => {
        if (!press.consumeHold()) know(lemma, event.currentTarget)
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || !event.shiftKey) return
        event.preventDefault()
        show(lemma, event.currentTarget)
      }}
    >
      {lemma}
    </button>
  )
}

function WordPeek({ card, know }: { card: Card; know: (lemma: string) => void }) {
  const [meaning, others, choose] = useSense(card)
  return (
    <div className="peek-body">
      <div className="peek-head">
        <PopoverTitle className="peek-word">
          <Headword card={card} />
        </PopoverTitle>
        <div className="peek-actions">
          <DictionaryLink lemma={card.lemma} className="round small" />
          <button className="round small" aria-label="Pronounce" onClick={() => speak(card)}>
            <SpeakerIcon />
          </button>
        </div>
      </div>
      {card.ipa && <span className="peek-ipa">/{readable(card.ipa)}/</span>}
      <PopoverDescription className="peek-meaning">{meaning.meaning}</PopoverDescription>
      {meaning.example && <p className="peek-example">{highlighted(meaning.example, card)}</p>}
      <OtherSenses others={others} choose={choose} className="peek-also" />
      <button className="peek-known" onClick={() => know(card.lemma)}>
        I know this one
      </button>
    </div>
  )
}

const entering = new Set<string>()
const stateLetter = { new: '-', seen: 's', known: 'k' } as const

function useBook(id: string): [Book | undefined, (book: Book) => void] {
  const [book, setBook] = useState(() => cachedBook(id))
  useEffect(() => {
    let current = true
    void loadBook(id).then((loaded) => current && setBook(loaded))
    return () => {
      current = false
    }
  }, [id])
  return [book?.id === id ? book : cachedBook(id), setBook]
}

function otherLanguages(language: Language): Language[] {
  return (Object.keys(languageNames) as Language[]).filter((other) => other !== language)
}

function useLongPress(hold: (chip: HTMLElement) => void) {
  const timer = useRef<number>(undefined)
  const held = useRef(false)
  const origin = useRef({ x: 0, y: 0 })
  const cancel = () => window.clearTimeout(timer.current)
  const fire = (chip: HTMLElement) => {
    held.current = true
    hold(chip)
  }
  return {
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        if (event.button !== 0) return
        held.current = false
        origin.current = { x: event.clientX, y: event.clientY }
        const chip = event.currentTarget
        cancel()
        timer.current = window.setTimeout(() => fire(chip), holdDelay)
      },
      onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
        if (Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y) > 8) cancel()
      },
      onPointerUp: cancel,
      onPointerLeave: cancel,
      onPointerCancel: cancel,
      onContextMenu: (event: MouseEvent<HTMLButtonElement>) => {
        event.preventDefault()
        cancel()
        if (!held.current) hold(event.currentTarget)
      },
    },
    consumeHold: () => {
      const was = held.current
      held.current = false
      return was
    },
  }
}

function untransformed(chip: HTMLElement) {
  return {
    getBoundingClientRect: () => {
      const parent = chip.offsetParent?.getBoundingClientRect() ?? new DOMRect()
      return new DOMRect(parent.left + chip.offsetLeft, parent.top + chip.offsetTop, chip.offsetWidth, chip.offsetHeight)
    },
  }
}

function chipFor(lemma: string): HTMLElement | undefined {
  return document.querySelector<HTMLElement>(`.chip[data-lemma="${CSS.escape(lemma)}"]:not([data-leaving])`) ?? undefined
}

function leave(chip: HTMLElement | undefined, commit: () => void) {
  const container = chip?.parentElement
  if (!chip || !container || prefersReducedMotion()) return commit()
  chip.dataset.leaving = 'true'
  const siblings = [...container.children].filter((child): child is HTMLElement => child !== chip && child instanceof HTMLElement)
  const first = new Map(siblings.map((child) => [child, child.getBoundingClientRect()]))
  const box = container.getBoundingClientRect()
  const rect = chip.getBoundingClientRect()
  Object.assign(chip.style, {
    position: 'absolute',
    left: `${rect.left - box.left}px`,
    top: `${rect.top - box.top}px`,
    width: `${rect.width}px`,
    pointerEvents: 'none',
  })
  for (const child of siblings) {
    const before = first.get(child)!
    const after = child.getBoundingClientRect()
    const dx = before.left - after.left
    const dy = before.top - after.top
    if (dx || dy) child.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 460, easing: glide })
  }
  chip.animate(
    [
      { transform: 'scale(1)', opacity: 1, filter: 'blur(0)' },
      { transform: 'scale(0.92)', opacity: 0, filter: 'blur(3px)', offset: 0.4 },
      { transform: 'scale(0.85)', opacity: 0, filter: 'blur(4px)' },
    ],
    { duration: 200, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
  ).onfinish = () => flushSync(commit)
}

function prefersReducedMotion(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

const holdDelay = 420
const glide = 'cubic-bezier(0.32, 0.72, 0, 1)'
