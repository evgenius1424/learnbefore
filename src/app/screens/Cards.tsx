import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { flushSync } from 'react-dom'
import type { Card } from '../../books/model'
import { keyOf, type WordState } from '../../words/record'
import { ChevronIcon, CloseIcon, DictionaryLink, EyeIcon, Headword, OtherMeanings, SpeakerIcon, highlighted, readable, speak, useMeaning } from '../parts'

const GAP = 24
const settle = 'cubic-bezier(0.32, 0.72, 0, 1)'

export default function Cards({
  deck,
  index,
  ending,
  words,
  markWord,
  review,
  move,
  close,
}: {
  deck: Card[]
  index: number
  ending: string
  words: Record<string, WordState>
  markWord: (key: string, state: WordState | undefined) => void
  review?: (read: string[], revealed: Set<string>) => void
  move: (index: number) => void
  close: () => void
}) {
  const card = deck[index]
  const single = deck.length === 1
  const track = useRef<HTMLDivElement>(null)
  const [revealed, setRevealed] = useState(new Set<string>())
  const read = useRef(new Set<string>())
  const reviewed = useRef({ review, revealed })
  useEffect(() => {
    reviewed.current = { review, revealed }
  })

  useEffect(
    () => () => {
      const { review, revealed } = reviewed.current
      if (review && read.current.size) review([...read.current], revealed)
      read.current = new Set()
    },
    [],
  )

  const commit = (next: number) => {
    if (card && next > index) {
      read.current.add(keyOf(card))
      if (!words[keyOf(card)]) markWord(keyOf(card), 'seen')
    }
    move(next)
  }

  const swipe = useSwipe(track, {
    canGo: (step) => index + step >= 0 && index + step <= deck.length,
    go: (step) => commit(index + step),
  })

  const leave = () => {
    if (single && card && !words[keyOf(card)]) markWord(keyOf(card), 'seen')
    close()
  }

  const know = (key: string) => {
    if (words[key] === 'known') return markWord(key, 'seen')
    markWord(key, 'known')
    if (!single) setTimeout(() => swipe.page(1), 250)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight' && !single) swipe.page(1)
      if (event.key === 'ArrowLeft' && !single) swipe.page(-1)
      if (event.key === 'Escape') leave()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const slides = single ? [0] : [-1, 0, 1].filter((offset) => index + offset >= 0 && index + offset <= deck.length)

  return (
    <div className="deck">
      <div className="deck-head">
        <button className="round" aria-label="Close" onClick={leave}>
          <CloseIcon />
        </button>
        {!single && (
          <div className="bar thin">
            <div style={{ width: `${Math.round((index / deck.length) * 100)}%` }} />
          </div>
        )}
      </div>
      <div className="deck-window">
        <div ref={track} className="deck-track" {...(single ? {} : swipe.handlers)}>
          {slides.map((offset) => {
            const item = deck[index + offset]
            return (
              <div
                key={item ? keyOf(item) : 'finished'}
                className="deck-slide"
                aria-hidden={offset !== 0 || undefined}
                inert={offset !== 0}
                style={{ transform: `translateX(calc(${offset} * (100% + ${GAP}px)))` }}
              >
                {item ? (
                  <CardFace
                    card={item}
                    known={words[keyOf(item)] === 'known'}
                    toggleKnown={() => know(keyOf(item))}
                    hidden={Boolean(review) && !revealed.has(keyOf(item))}
                    reveal={() => setRevealed((current) => new Set(current).add(keyOf(item)))}
                  />
                ) : (
                  <div className="finished">
                    <p>{ending}</p>
                    <button className="primary large" onClick={close}>
                      Back
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
      {!single && (
        <div className="deck-nav" data-hidden={card ? undefined : ''}>
          <button className="round large" aria-label="Previous word" onClick={() => swipe.page(-1)} disabled={index === 0}>
            <ChevronIcon left />
          </button>
          <button className="round large solid" aria-label="Next word" onClick={() => swipe.page(1)}>
            <ChevronIcon />
          </button>
        </div>
      )}
    </div>
  )
}

function CardFace({ card, known, toggleKnown, hidden, reveal }: { card: Card; known: boolean; toggleKnown: () => void; hidden: boolean; reveal: () => void }) {
  const [meaning, others, choose] = useMeaning(card)
  return (
    <article className="card">
      <div className="word-line">
        <h1>
          <Headword card={card} />
        </h1>
        <button className="round" aria-label="Pronounce" onClick={() => speak(card)}>
          <SpeakerIcon />
        </button>
        <DictionaryLink lemma={card.lemma} className="round" />
      </div>
      {card.ipa && <span className="muted ipa">/{readable(card.ipa)}/</span>}
      {hidden ? (
        <button className="reveal" onClick={reveal}>
          <EyeIcon />
          Reveal the meaning
        </button>
      ) : (
        <>
          <p className="meaning">{meaning.meaning}</p>
          {meaning.example && <p className="example">{highlighted(meaning.example, card)}</p>}
          <OtherMeanings others={others} choose={choose} className="also" />
        </>
      )}
      <div className="spacer" />
      <button className={known ? 'quiet known' : 'quiet'} onClick={toggleKnown}>
        {known ? 'Known' : 'I know this one'}
      </button>
    </article>
  )
}

function useSwipe(track: React.RefObject<HTMLDivElement | null>, { canGo, go }: { canGo: (step: number) => boolean; go: (step: number) => void }) {
  const drag = useRef<Drag | null>(null)
  const busy = useRef(false)
  const suppressClick = useRef(false)

  const span = () => (track.current?.offsetWidth ?? 0) + GAP

  const finish = (step: number, from: number, velocity: number) => {
    const el = track.current
    if (!el) return
    busy.current = true
    const to = step === 0 ? 0 : -step * span()
    const distance = Math.abs(to - from)
    const speed = Math.abs(velocity)
    const duration = step === 0 ? 380 : Math.max(220, Math.min(480, speed > 0.3 ? (distance / speed) * 1.6 : 420))
    const animation = el.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], {
      duration,
      easing: settle,
      fill: 'forwards',
    })
    animation.onfinish = () => {
      if (step !== 0) flushSync(() => go(step))
      el.style.transform = ''
      animation.cancel()
      busy.current = false
    }
  }

  const page = (step: number) => {
    if (busy.current || drag.current || !canGo(step)) return
    clearSelection()
    finish(step, 0, 0)
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (busy.current || (event.pointerType === 'mouse' && event.button !== 0)) return
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, locked: undefined, samples: [] }
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current
    if (!state || state.id !== event.pointerId) return
    const dx = event.clientX - state.x
    const dy = event.clientY - state.y
    if (state.locked === undefined) {
      if (Math.hypot(dx, dy) < 8) return
      state.locked = Math.abs(dx) > Math.abs(dy)
      if (!state.locked) return void (drag.current = null)
      clearSelection()
      event.currentTarget.dataset.dragging = ''
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    const step = dx < 0 ? 1 : -1
    state.dx = canGo(step) ? dx : dx * 0.25
    state.samples.push({ x: event.clientX, t: event.timeStamp })
    if (state.samples.length > 5) state.samples.shift()
    event.currentTarget.style.transform = `translateX(${state.dx}px)`
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current
    drag.current = null
    if (!state?.locked || state.id !== event.pointerId) return
    delete event.currentTarget.dataset.dragging
    suppressClick.current = true
    const first = state.samples[0]
    const last = state.samples[state.samples.length - 1]
    const velocity = first && last && last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0
    const step = state.dx < 0 ? 1 : -1
    const far = Math.abs(state.dx) > span() * 0.25
    const flick = Math.abs(velocity) > 0.35 && Math.sign(velocity) === Math.sign(state.dx)
    finish((far || flick) && canGo(step) ? step : 0, state.dx, velocity)
  }

  const onClickCapture = (event: React.MouseEvent) => {
    if (!suppressClick.current) return
    suppressClick.current = false
    event.stopPropagation()
    event.preventDefault()
  }

  return {
    page,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onClickCapture },
  }
}

function clearSelection() {
  window.getSelection()?.removeAllRanges()
}

type Drag = {
  id: number
  x: number
  y: number
  dx: number
  locked: boolean | undefined
  samples: { x: number; t: number }[]
}
