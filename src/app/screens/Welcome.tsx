import { useState, type ReactNode } from 'react'
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from '@ui-sdk/react/popover'
import type { Card } from '../../books/model'
import { highlighted, readable, speak, SpeakerIcon } from '../parts'

export function Welcome({ add }: { add: () => void }) {
  const [selected, setSelected] = useState(0)

  return (
    <section className="welcome" aria-labelledby="welcome-title">
      <div className="welcome-copy">
        <Popover>
          <h1 id="welcome-title">
            Learn the words before you{' '}
            <span className="nowrap">
              <PopoverTrigger className="welcome-word">encounter</PopoverTrigger> them
            </span>
          </h1>
          <PopoverContent className="peek" side="bottom" align="start" sideOffset={12} collisionPadding={16}>
            <div className="peek-body">
              <Word card={encounter} title={<PopoverTitle className="peek-word">encounter</PopoverTitle>} />
              <PopoverDescription className="welcome-aside">There. One less unfamiliar word.</PopoverDescription>
            </div>
          </PopoverContent>
        </Popover>
        <p className="welcome-lede">
          Add a book in English, German, or Russian. Before each chapter, meet the few words that might stop you. Then go back to the book.
        </p>
        <div className="welcome-actions">
          <button className="primary large" onClick={add}>
            Add a book
          </button>
          <a href="/books">See the words in a classic</a>
        </div>
      </div>

      <div className="welcome-sample">
        <h2>Before chapter one</h2>
        <div className="chips">
          {sampleWords.map((word, index) => (
            <button
              key={word.lemma}
              className="chip"
              data-current={selected === index ? '' : undefined}
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
            >
              {word.lemma}
            </button>
          ))}
        </div>
        <div className="welcome-stack" aria-live="polite">
          {sampleWords.map((word, index) => (
            <div key={word.lemma} className="peek-body" aria-hidden={selected !== index} inert={selected !== index}>
              <Word card={word} title={<h3 className="peek-word">{word.lemma}</h3>} />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Word({ card, title }: { card: Card; title: ReactNode }) {
  return (
    <>
      <div className="peek-head">
        {title}
        <button className="round small" aria-label={`Hear ${card.lemma}`} onClick={() => speak(card)}>
          <SpeakerIcon />
        </button>
      </div>
      <span className="peek-ipa">/{readable(card.ipa)}/</span>
      <p className="peek-meaning">{card.meaning}</p>
      <p className="peek-example">{highlighted(card.example, card)}</p>
    </>
  )
}

const encounter: Card = {
  lemma: 'encounter',
  partOfSpeech: 'verb',
  surface: 'encountered',
  language: 'en',
  ipa: 'ɪnˈkaʊnɝ',
  meaning: 'To meet someone by chance or face a difficulty.',
  example: 'On the road home they encountered a stranger with a lantern.',
}

const sampleWords: Card[] = [
  {
    lemma: 'reverie',
    partOfSpeech: 'noun',
    surface: 'reverie',
    language: 'en',
    ipa: 'ˈɹɛvɝi',
    meaning: 'A state of thinking quietly about pleasant things.',
    example: 'He sat by the window, lost in a summer reverie.',
  },
  {
    lemma: 'wistful',
    partOfSpeech: 'adjective',
    surface: 'wistful',
    language: 'en',
    ipa: 'ˈwɪstfəɫ',
    meaning: 'Feeling gentle sadness while wanting something that is gone or far away.',
    example: 'He gave the empty garden a wistful glance.',
  },
  {
    lemma: 'linger',
    partOfSpeech: 'verb',
    surface: 'lingered',
    language: 'en',
    ipa: 'ˈɫɪŋɝ',
    meaning: 'To stay somewhere longer than needed, not wanting to leave.',
    example: 'She lingered at the door, hoping he would call her back.',
  },
]
