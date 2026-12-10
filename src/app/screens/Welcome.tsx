import { useState } from 'react'
import { Popover, PopoverClose, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from '@ui-sdk/react/popover'
import type { Card } from '../../books/model'
import { highlighted, readable, speak, SpeakerIcon } from '../parts'

export function Welcome({ add, back }: { add: () => void; back?: () => void }) {
  const [selected, setSelected] = useState(0)
  const card = exampleWords[selected]

  return (
    <div className="welcome">
      {back && (
        <button className="quiet welcome-back" onClick={back}>
          <span aria-hidden="true">← </span>Back to your books
        </button>
      )}
      <section className="welcome-hero" aria-labelledby="welcome-title">
        <div className="welcome-copy">
          <p className="welcome-eyebrow">Reading in another language</p>
          <Popover>
            <h1 id="welcome-title" aria-label="Learn the words before you encounter them.">
              Learn the words
              <br className="welcome-break" /> before you{' '}
              <span className="welcome-encounter-phrase">
                <PopoverTrigger className="welcome-word" aria-label="encounter: show meaning">
                  encounter
                </PopoverTrigger>{' '}
                them.
              </span>
            </h1>
            <PopoverContent className="word-preview welcome-definition" side="bottom" align="start" sideOffset={12} collisionPadding={16}>
              <PopoverClose className="welcome-definition-close" aria-label="Close definition">
                ×
              </PopoverClose>
              <p className="welcome-eyebrow">{encounterCard.partOfSpeech}</p>
              <div className="example-headword">
                <PopoverTitle>encounter</PopoverTitle>
                <button className="example-speaker" aria-label="Hear encounter" onClick={() => speak(encounterCard)}>
                  <SpeakerIcon />
                </button>
              </div>
              <p className="example-ipa">/{readable(encounterCard.ipa)}/</p>
              <PopoverDescription className="example-meaning">{encounterCard.meaning}</PopoverDescription>
              <p className="example-sentence">“{highlighted(encounterCard.example, encounterCard)}”</p>
              <p className="welcome-definition-note">There. One less unfamiliar word.</p>
            </PopoverContent>
          </Popover>
          <p className="welcome-intro">Looking up words can pull you out of a good story.</p>
          <p className="welcome-description">Add your book and learn a few words before each chapter. Then go back to reading.</p>
          <button className="primary large" onClick={add}>
            Add a book <span aria-hidden="true">↗</span>
          </button>
          <p className="welcome-formats">
            EPUB, PDF and other book files.
            <br />
            Or paste a chapter. No account needed.
          </p>
        </div>

        <div className="welcome-example" aria-labelledby="example-title">
          <div className="example-heading">
            <span className="welcome-eyebrow">An example</span>
          </div>
          <h2 id="example-title">Before Chapter 1</h2>
          <p className="example-instruction">Pick a word to see its meaning.</p>
          <fieldset className="example-words" aria-label="Example words">
            {exampleWords.map((word, index) => (
              <button key={word.lemma} aria-pressed={selected === index} onClick={() => setSelected(index)}>
                {word.lemma}
              </button>
            ))}
          </fieldset>
          <div className="word-preview example-card" aria-live="polite" aria-atomic="true">
            <p className="welcome-eyebrow">{card.partOfSpeech}</p>
            <div className="example-headword">
              <h3>{card.lemma}</h3>
              <button className="example-speaker" aria-label={`Hear ${card.lemma}`} onClick={() => speak(card)}>
                <SpeakerIcon />
              </button>
            </div>
            <p className="example-ipa">/{readable(card.ipa)}/</p>
            <div className="example-text-stack">
              {exampleWords.map((word, index) => (
                <p key={word.lemma} className="example-meaning" aria-hidden={selected !== index}>
                  {word.meaning}
                </p>
              ))}
            </div>
            <div className="example-text-stack">
              {exampleWords.map((word, index) => (
                <p key={word.lemma} className="example-sentence" aria-hidden={selected !== index}>
                  “{highlighted(word.example, word)}”
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="welcome-how" aria-labelledby="how-title">
        <div className="welcome-how-heading">
          <h2 id="how-title">How it works</h2>
        </div>
        <ol className="welcome-steps">
          <li>
            <span className="step-number" aria-hidden="true">
              01
            </span>
            <h3>Add your book</h3>
            <p>Choose a book file, or paste the chapter you’re about to read.</p>
          </li>
          <li>
            <span className="step-number" aria-hidden="true">
              02
            </span>
            <h3>Learn a few words</h3>
            <p>We pick words for your reading level. Read their meanings, hear them, and skip the ones you know.</p>
          </li>
          <li>
            <span className="step-number" aria-hidden="true">
              03
            </span>
            <h3>Get back to reading</h3>
            <p>Put Learnbefore aside and read your book. Come back when you’re ready for the next chapter.</p>
          </li>
        </ol>
      </section>
      <footer className="welcome-footer">
        <p>
          Your book is processed on this device.
          <br />
          <span>Sign in to sync your words and book list between devices.</span>
        </p>
      </footer>
    </div>
  )
}

const encounterCard: Card = {
  lemma: 'encounter',
  surface: 'encounter',
  language: 'en',
  partOfSpeech: 'verb',
  ipa: 'ɪnˈkaʊnɝ',
  meaning: 'To come across someone or something, often unexpectedly.',
  example: 'You’ll encounter new words in every chapter.',
}

// Meanings and examples from the bundled English lexicon; this preview never saves progress.
const exampleWords: Card[] = [
  {
    lemma: 'reverie',
    surface: 'reverie',
    language: 'en',
    partOfSpeech: 'noun',
    ipa: 'ˈɹɛvɝi',
    meaning: 'A state of thinking quietly about pleasant things.',
    example: 'He sat by the window, lost in a summer reverie.',
  },
  {
    lemma: 'wistful',
    surface: 'wistful',
    language: 'en',
    partOfSpeech: 'adjective',
    ipa: 'ˈwɪstfəɫ',
    meaning: 'Feeling gentle sadness while wanting something that is gone or far away.',
    example: 'He gave the empty garden a wistful glance.',
  },
  {
    lemma: 'linger',
    surface: 'lingered',
    language: 'en',
    partOfSpeech: 'verb',
    ipa: 'ˈɫɪŋɝ',
    meaning: 'To stay somewhere longer than needed, not wanting to leave.',
    example: 'She lingered at the door, hoping he would call her back.',
  },
]
