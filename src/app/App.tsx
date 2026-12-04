import { useEffect, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Toaster, toast } from '@/components/ui/toast'
import { Textarea } from '@ui-sdk/react/textarea'
import { acceptedFiles, readFile, readFolder, readPasted, type BookText } from '../books/importing'
import type { Book, Card, WordState } from '../books/model'
import { pickChapters } from '../books/picking'
import type { Level } from '../picker/picker'
import { Search } from './Search'
import { useStored } from './storage'

type Screen =
  | { name: 'library' }
  | { name: 'add' }
  | { name: 'book'; id: string }
  | { name: 'cards'; deck: Card[]; index: number; ending: string; back: Screen }
  | { name: 'words' }

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'library' })
  const [books, setBooks] = useStored<Book[]>('books', [])
  const [words, setWords] = useStored<Record<string, WordState>>('words', {})
  const [level, setLevel] = useStored<Level>('level', 'comfortable')

  const markWord = (lemma: string, state: WordState | undefined) =>
    setWords((current) => {
      const next = { ...current }
      if (state) next[lemma] = state
      else delete next[lemma]
      return next
    })
  const learn = (deck: Card[], ending: string, back: Screen) => deck.length && setScreen({ name: 'cards', deck, index: 0, ending, back })
  const book = screen.name === 'book' ? books.find((b) => b.id === screen.id) : undefined

  return (
    <div className="app">
      <header className="top">
        <button className="logo" onClick={() => setScreen({ name: 'library' })}>
          learnbefore
        </button>
        <nav aria-label="Main">
          <Search
            books={books}
            words={words}
            openBook={(id) => setScreen({ name: 'book', id })}
            openWord={(card) => learn([card], 'Enjoy your reading', screen.name === 'cards' ? screen.back : screen)}
            goTo={(name) => setScreen(name === 'add' ? { name: 'add' } : { name: 'words' })}
          />
          <button className={screen.name === 'words' ? 'tab' : 'tab active'} onClick={() => setScreen({ name: 'library' })}>
            Books
          </button>
          <button className={screen.name === 'words' ? 'tab active' : 'tab'} onClick={() => setScreen({ name: 'words' })}>
            Your words
          </button>
          <button className="primary" onClick={() => setScreen({ name: 'add' })}>
            Add a book
          </button>
        </nav>
      </header>
      <main>
        {screen.name === 'library' && <Library books={books} open={(id) => setScreen({ name: 'book', id })} add={() => setScreen({ name: 'add' })} />}
        {screen.name === 'add' && (
          <AddBook
            level={level}
            setLevel={setLevel}
            known={Object.keys(words).filter((lemma) => words[lemma] === 'known')}
            added={(added) => {
              setBooks((current) => [added, ...current])
              setScreen({ name: 'book', id: added.id })
            }}
          />
        )}
        {book && (
          <BookPage
            book={book}
            words={words}
            markWord={markWord}
            learn={(deck, ending) => learn(deck, ending, screen)}
            remove={() => {
              setBooks((current) => current.filter((b) => b.id !== book.id))
              setScreen({ name: 'library' })
            }}
          />
        )}
        {screen.name === 'cards' && (
          <Cards
            deck={screen.deck}
            index={screen.index}
            ending={screen.ending}
            words={words}
            markWord={markWord}
            move={(index) => setScreen({ ...screen, index })}
            close={() => setScreen(screen.back)}
          />
        )}
        {screen.name === 'words' && <Words books={books} words={words} review={(deck) => learn(deck, 'Enjoy your reading', screen)} />}
      </main>
      <Toaster />
    </div>
  )
}

function Library({ books, open, add }: { books: Book[]; open: (id: string) => void; add: () => void }) {
  return (
    <>
      <h1 className="title">Your books</h1>
      <div className="shelf">
        {books.map((book) => (
          <button key={book.id} className="book" onClick={() => open(book.id)}>
            <Cover title={book.title} />
          </button>
        ))}
        <button className="book add" onClick={add}>
          <PlusIcon />
          <span>Add a book</span>
        </button>
      </div>
    </>
  )
}

function AddBook({ level, setLevel, known, added }: { level: Level; setLevel: (level: Level) => void; known: string[]; added: (book: Book) => void }) {
  const [pasted, setPasted] = useState('')
  const [reading, setReading] = useState<{ text: BookText; ready: Set<number> }>()
  const [problem, setProblem] = useState('')
  const [dragging, setDragging] = useState(false)

  const start = async (load: () => Promise<BookText>) => {
    setProblem('')
    try {
      const text = await load()
      if (text.chapters.length === 0) throw new Error('No text found')
      setReading({ text, ready: new Set() })
      const chapters = await pickChapters(text, level, known, (index) =>
        setReading((current) => current && { ...current, ready: new Set(current.ready).add(index) }),
      )
      if (chapters.length === 0) throw new Error('No words worth learning here')
      added({ id: crypto.randomUUID(), title: text.title, level, chapters })
    } catch (error) {
      setReading(undefined)
      setProblem(error instanceof Error ? error.message : String(error))
    }
  }
  const chooseFile = (file: File | undefined) => file && start(() => readFile(file))

  if (reading) {
    const progress = reading.ready.size / reading.text.chapters.length
    return (
      <div className="narrow">
        <p className="reading">Reading {reading.text.title}</p>
        <div className="bar">
          <div style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <ol className="progress">
          {reading.text.chapters.map((chapter, index) => (
            <li key={index} className={reading.ready.has(index) ? 'ready' : ''}>
              {chapter.name}
            </li>
          ))}
        </ol>
      </div>
    )
  }

  return (
    <div className="narrow form">
      <h1 className="title">Add a book</h1>
      <div className="field">
        <span>How comfortable are you reading in English?</span>
        <Select items={levels} value={level} onValueChange={(value) => value && setLevel(value as Level)}>
          <SelectTrigger className="level">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-2xl p-1.5">
            {levels.map((item) => (
              <SelectItem key={item.value} value={item.value} className="py-2.5 pl-3 text-base">
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <label
        className={dragging ? 'drop dragging' : 'drop'}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          const entry = event.dataTransfer.items[0]?.webkitGetAsEntry()
          if (entry?.isDirectory) start(() => readFolder(entry as FileSystemDirectoryEntry))
          else chooseFile(event.dataTransfer.files[0])
        }}
      >
        <UploadIcon />
        <span className="big">Drop a book</span>
        <span className="muted">or choose a file</span>
        <input type="file" accept={acceptedFiles} onChange={(event) => chooseFile(event.target.files?.[0])} />
      </label>
      <label className="field">
        <span>Or paste text</span>
        <Textarea
          className="paste"
          autoResize
          value={pasted}
          onValueChange={setPasted}
          submitShortcut="mod+enter"
          onSubmit={() => pasted.trim() && start(async () => readPasted(pasted))}
          placeholder="A chapter or a whole book"
        />
      </label>
      {problem && <p className="problem">{problem}</p>}
      <AnimatePresence initial={false}>
        {pasted.trim() && (
          <motion.div
            className="paste-actions"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 500, damping: 40 }}
          >
            <button className="primary large" onClick={() => start(async () => readPasted(pasted))}>
              Find the words
            </button>
            <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ ↵' : 'Ctrl ↵'}</kbd>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function BookPage({
  book,
  words,
  markWord,
  learn,
  remove,
}: {
  book: Book
  words: Record<string, WordState>
  markWord: (lemma: string, state: WordState | undefined) => void
  learn: (deck: Card[], ending: string) => void
  remove: () => void
}) {
  const unknown = (cards: Card[]) => cards.filter((card) => words[card.lemma] !== 'known')
  const know = (lemma: string) => {
    const before = words[lemma]
    markWord(lemma, 'known')
    toast(lemma, { description: 'Known. It won’t come up again.', action: { label: 'Undo', onAction: () => markWord(lemma, before) } })
  }
  return (
    <div className="book-page">
      <aside>
        <div className="cover-large">
          <Cover title={book.title} />
        </div>
        <button className="primary" onClick={() => learn(unknown(book.chapters.flatMap((chapter) => chapter.words)), 'Enjoy the book')}>
          Learn the whole book
        </button>
        <AlertDialog>
          <AlertDialogTrigger render={<button className="quiet" />}>Remove</AlertDialogTrigger>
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
        {book.chapters.map((chapter, index) => {
          const remaining = unknown(chapter.words)
          const done = remaining.every((word) => words[word.lemma])
          return (
            <section key={index}>
              <div className="chapter-head">
                <h2>Before {chapter.name}</h2>
                {remaining.length > 0 && (
                  <button className="ghost" onClick={() => learn(remaining, 'Enjoy the chapter')}>
                    {done ? 'Again' : 'Learn'}
                  </button>
                )}
              </div>
              <div className="chips">
                <AnimatePresence mode="popLayout" initial={false}>
                  {remaining.map((word) => (
                    <motion.button
                      layout
                      key={word.lemma}
                      className={words[word.lemma] ? 'chip seen' : 'chip'}
                      aria-label={`I know ${word.lemma}`}
                      onClick={() => know(word.lemma)}
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.6, filter: 'blur(6px)', transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] } }}
                      whileTap={{ scale: 0.9 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                    >
                      {word.lemma}
                    </motion.button>
                  ))}
                </AnimatePresence>
                {remaining.length === 0 && <span className="all-known">All known</span>}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

function Cards({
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
  const advance = (step: number) => {
    if (card && step > 0 && !words[card.lemma]) markWord(card.lemma, 'seen')
    move(Math.max(0, Math.min(deck.length, index + step)))
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') advance(1)
      if (event.key === 'ArrowLeft') advance(-1)
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="deck">
      <div className="deck-head">
        <button className="round" aria-label="Close" onClick={close}>
          <CloseIcon />
        </button>
        <div className="bar thin">
          <div style={{ width: `${Math.round((index / deck.length) * 100)}%` }} />
        </div>
      </div>
      {card ? (
        <>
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
            <button
              className={words[card.lemma] === 'known' ? 'quiet known' : 'quiet'}
              onClick={() => {
                if (words[card.lemma] === 'known') return markWord(card.lemma, 'seen')
                markWord(card.lemma, 'known')
                setTimeout(() => move(index + 1), 250)
              }}
            >
              {words[card.lemma] === 'known' ? 'Known' : 'I know this one'}
            </button>
          </article>
          <div className="deck-nav">
            <button className="round large" aria-label="Previous word" onClick={() => advance(-1)} disabled={index === 0}>
              <ChevronIcon left />
            </button>
            <button className="round large solid" aria-label="Next word" onClick={() => advance(1)}>
              <ChevronIcon />
            </button>
          </div>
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

function Words({ books, words, review }: { books: Book[]; words: Record<string, WordState>; review: (deck: Card[]) => void }) {
  const cards = new Map<string, Card>()
  for (const book of books) for (const chapter of book.chapters) for (const card of chapter.words) if (words[card.lemma] && !cards.has(card.lemma)) cards.set(card.lemma, card)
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

function Cover({ title }: { title: string }) {
  return (
    <div className="cover" style={{ background: covers[hash(title) % covers.length] }}>
      <span>{title}</span>
    </div>
  )
}

function highlighted(example: string, card: Card): ReactNode {
  const stem = card.lemma.split(' ')[0]
  const patterns = [escaped(card.surface), escaped(card.lemma), escaped(stem.slice(0, Math.max(3, stem.length - 2))) + "[\\w'-]*"]
  for (const pattern of patterns) {
    const match = new RegExp(`\\b${pattern}`, 'i').exec(example)
    if (!match) continue
    return (
      <>
        {example.slice(0, match.index)}
        <u>{match[0]}</u>
        {example.slice(match.index + match[0].length)}
      </>
    )
  }
  return example
}

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function readable(ipa: string): string {
  return ipa.replaceAll('ɫ', 'l').replaceAll('ɹ', 'r').replaceAll('ɡ', 'g')
}

function speak(text: string) {
  if (!window.speechSynthesis) return
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'en-US'
  utterance.rate = 0.9
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}

function shuffled<T>(items: T[]): T[] {
  return [...items].sort(() => Math.random() - 0.5)
}

function hash(text: string): number {
  let value = 0
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) >>> 0
  return value
}

const levels = [
  { value: 'gettingBy', label: 'I get by' },
  { value: 'comfortable', label: 'I’m comfortable' },
  { value: 'almostFluent', label: 'Almost fluent' },
]

const covers = [
  'linear-gradient(160deg, #2A3238 0%, #161B1E 100%)',
  'linear-gradient(160deg, #2B2A25 0%, #15140F 100%)',
  'linear-gradient(160deg, #262A33 0%, #13151A 100%)',
  'linear-gradient(160deg, #2C2826 0%, #171413 100%)',
  'linear-gradient(160deg, #23302C 0%, #121816 100%)',
]

function PlusIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

function UploadIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

function SpeakerIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M4 10v4h4l5 4V6L8 10H4zM16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11" />
    </svg>
  )
}

function ChevronIcon({ left = false }: { left?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d={left ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}
