import { useEffect } from 'react'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, CarouselViewport } from '@ui-sdk/react/carousel'
import type { Card, WordState } from '../../books/model'
import { ChevronIcon, CloseIcon, SpeakerIcon, highlighted, readable, speak } from '../parts'

export default function Cards({
  deck,
  index,
  ending,
  words,
  markWord,
  move,
  close,
}: {
  deck: Card[]
  index: number
  ending: string
  words: Record<string, WordState>
  markWord: (lemma: string, state: WordState | undefined) => void
  move: (index: number) => void
  close: () => void
}) {
  const card = deck[index]
  const single = deck.length === 1

  const go = (next: number) => {
    if (card && next > index && !words[card.lemma]) markWord(card.lemma, 'seen')
    move(Math.max(0, Math.min(deck.length, next)))
  }

  const leave = () => {
    if (single && card && !words[card.lemma]) markWord(card.lemma, 'seen')
    close()
  }

  const know = (lemma: string) => {
    if (words[lemma] === 'known') return markWord(lemma, 'seen')
    markWord(lemma, 'known')
    if (!single) setTimeout(() => move(index + 1), 250)
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (event.key === 'ArrowRight' && !single) go(index + 1)
      if (event.key === 'ArrowLeft' && !single) go(index - 1)
      if (event.key === 'Escape') leave()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const head = (
    <div className="deck-head">
      <button className="round" aria-label="Close" onClick={leave}>
        <CloseIcon />
      </button>
      {!single && (
        <div className="bar thin">
          <div className="deck-progress" />
        </div>
      )}
    </div>
  )

  if (single && card) {
    return (
      <div className="deck">
        {head}
        <CardFace card={card} state={words[card.lemma]} know={know} />
      </div>
    )
  }

  return (
    <Carousel aria-label="Words" className="deck" page={index + 1} onPageChange={(page) => go(page - 1)}>
      {head}
      <CarouselViewport>
        <CarouselContent className="deck-slides">
          {deck.map((item) => (
            <CarouselItem key={item.lemma} className="deck-slide">
              <CardFace card={item} state={words[item.lemma]} know={know} />
            </CarouselItem>
          ))}
          <CarouselItem className="deck-slide">
            <div className="finished">
              <p>{ending}</p>
              <button className="primary large" onClick={close}>
                Back
              </button>
            </div>
          </CarouselItem>
        </CarouselContent>
      </CarouselViewport>
      <div className="deck-nav" data-hidden={card ? undefined : ''}>
        <CarouselPrevious className="round large" aria-label="Previous word">
          <ChevronIcon left />
        </CarouselPrevious>
        <CarouselNext className="round large solid" aria-label="Next word">
          <ChevronIcon />
        </CarouselNext>
      </div>
    </Carousel>
  )
}

function CardFace({ card, state, know }: { card: Card; state: WordState | undefined; know: (lemma: string) => void }) {
  return (
    <article className="card">
      <div className="word-line">
        <h1>{card.lemma}</h1>
        <button className="round" aria-label="Pronounce" onClick={() => speak(card.lemma)}>
          <SpeakerIcon />
        </button>
      </div>
      {card.ipa && <span className="muted ipa">/{readable(card.ipa)}/</span>}
      <p className="meaning">{card.meaning}</p>
      {card.example && <p className="example">{highlighted(card.example, card)}</p>}
      <div className="spacer" />
      <button className={state === 'known' ? 'quiet known' : 'quiet'} onClick={() => know(card.lemma)}>
        {state === 'known' ? 'Known' : 'I know this one'}
      </button>
    </article>
  )
}
