import { useEffect } from 'react'
import type { Card } from '../../books/model'
import type { WordState } from '../../words/record'
import { ChevronIcon, CloseIcon, OtherMeanings, SpeakerIcon, highlighted, readable, speak, useMeaning } from '../parts'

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
  const advance = (step: number) => {
    if (card && step > 0 && !words[card.lemma]) markWord(card.lemma, 'seen')
    move(Math.max(0, Math.min(deck.length, index + step)))
  }

  const leave = () => {
    if (single && card && !words[card.lemma]) markWord(card.lemma, 'seen')
    close()
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight' && !single) advance(1)
      if (event.key === 'ArrowLeft' && !single) advance(-1)
      if (event.key === 'Escape') leave()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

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
      {card ? (
        <>
          <CardFace
            card={card}
            known={words[card.lemma] === 'known'}
            toggleKnown={() => {
              if (words[card.lemma] === 'known') return markWord(card.lemma, 'seen')
              markWord(card.lemma, 'known')
              if (!single) setTimeout(() => move(index + 1), 250)
            }}
          />
          {!single && (
            <div className="deck-nav">
              <button className="round large" aria-label="Previous word" onClick={() => advance(-1)} disabled={index === 0}>
                <ChevronIcon left />
              </button>
              <button className="round large solid" aria-label="Next word" onClick={() => advance(1)}>
                <ChevronIcon />
              </button>
            </div>
          )}
        </>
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
}

function CardFace({ card, known, toggleKnown }: { card: Card; known: boolean; toggleKnown: () => void }) {
  const [meaning, others, choose] = useMeaning(card)
  return (
    <article className="card">
      <div className="word-line">
        <h1>{card.lemma}</h1>
        <button className="round" aria-label="Pronounce" onClick={() => speak(card.lemma)}>
          <SpeakerIcon />
        </button>
      </div>
      {card.ipa && <span className="muted ipa">/{readable(card.ipa)}/</span>}
      <p className="meaning">{meaning.meaning}</p>
      {meaning.example && <p className="example">{highlighted(meaning.example, card)}</p>}
      <OtherMeanings others={others} choose={choose} className="also" />
      <div className="spacer" />
      <button className={known ? 'quiet known' : 'quiet'} onClick={toggleKnown}>
        {known ? 'Known' : 'I know this one'}
      </button>
    </article>
  )
}
