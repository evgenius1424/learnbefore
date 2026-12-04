import { createElement, lazy, Suspense, useCallback, useEffect, useState, type ComponentType } from 'react'
import { loadBook, loadShelf, removeBook, saveBook } from '../books/library'
import type { BookInfo, Card, WordState } from '../books/model'
import { warmPicker } from '../books/picking'
import type { Level } from '../picker/picker'
import { useAppearance } from './appearance'
import { Library } from './screens/Library'
import { useStored } from './storage'

type Screen =
  | { name: 'library' }
  | { name: 'add' }
  | { name: 'book'; id: string }
  | { name: 'cards'; deck: Card[]; index: number; ending: string; back: Screen }
  | { name: 'words' }

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'library' })
  const [shelf, setShelf] = useState<BookInfo[]>()
  const [words, setWords] = useStored<Record<string, WordState>>('words', {})
  const [level, setLevel] = useStored<Level>('level', 'comfortable')
  const [searching, setSearching] = useState<boolean>()
  const [appearance, setAppearance] = useAppearance()

  useEffect(() => {
    loadShelf().then(setShelf, () => setShelf([]))
    whenIdle(() => {
      for (const load of screens) void load()
      if (!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) warmPicker().catch(() => {})
    })
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) return
      event.preventDefault()
      setSearching((current) => !current)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const markWord = useCallback(
    (lemma: string, state: WordState | undefined) =>
      setWords((current) => {
        const next = { ...current }
        if (state) next[lemma] = state
        else delete next[lemma]
        return next
      }),
    [setWords],
  )
  const learn = (deck: Card[], ending: string, back: Screen) => deck.length && setScreen({ name: 'cards', deck, index: 0, ending, back })
  const openBook = (id: string) => {
    void loadBook(id)
    setScreen({ name: 'book', id })
  }

  if (!shelf) return null
  return (
    <div className="app">
      <header className="top">
        <button className="logo" onClick={() => setScreen({ name: 'library' })}>
          learnbefore
        </button>
        <nav aria-label="Main">
          <button className="tab search-trigger" aria-label="Search" onClick={() => setSearching(true)} onPointerEnter={loadSearch}>
            <SearchIcon />
            <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>
          </button>
          <button className={screen.name === 'words' ? 'tab' : 'tab active'} onClick={() => setScreen({ name: 'library' })}>
            Books
          </button>
          <button className={screen.name === 'words' ? 'tab active' : 'tab'} onClick={() => setScreen({ name: 'words' })} onPointerEnter={loadWords}>
            Your words
          </button>
          <button className="primary" onClick={() => setScreen({ name: 'add' })} onPointerEnter={loadAddBook}>
            Add a book
          </button>
        </nav>
      </header>
      <main>
        <Suspense fallback={null}>
          {screen.name === 'library' && (
            <Library
              shelf={shelf}
              appearance={appearance}
              setAppearance={setAppearance}
              open={openBook}
              preload={(id) => void Promise.all([loadBook(id), loadBookPage()])}
              add={() => setScreen({ name: 'add' })}
            />
          )}
          {screen.name === 'add' && (
            <AddBook
              level={level}
              setLevel={setLevel}
              known={() => Object.keys(words).filter((lemma) => words[lemma] === 'known')}
              added={async (book) => {
                await saveBook(book)
                setShelf((current) => [book, ...(current ?? [])])
                setScreen({ name: 'book', id: book.id })
              }}
            />
          )}
          {screen.name === 'book' && (
            <BookPage
              id={screen.id}
              words={words}
              markWord={markWord}
              learn={(deck, ending) => learn(deck, ending, screen)}
              remove={() => {
                void removeBook(screen.id)
                setShelf((current) => current?.filter((book) => book.id !== screen.id))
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
          {screen.name === 'words' && <Words shelf={shelf} words={words} review={(deck) => learn(deck, 'Enjoy your reading', screen)} />}
        </Suspense>
        {searching !== undefined && (
          <Suspense fallback={null}>
            <SearchDialog
              open={searching}
              setOpen={setSearching}
              shelf={shelf}
              words={words}
              openBook={openBook}
              openWord={(card) => learn([card], 'Enjoy your reading', screen.name === 'cards' ? screen.back : screen)}
              goTo={(name) => setScreen(name === 'add' ? { name: 'add' } : { name: 'words' })}
            />
          </Suspense>
        )}
      </main>
    </div>
  )
}

const [AddBook, loadAddBook] = preloadable(() => import('./screens/AddBook'))
const [BookPage, loadBookPage] = preloadable(() => import('./screens/BookPage'))
const [Cards, loadCards] = preloadable(() => import('./screens/Cards'))
const [Words, loadWords] = preloadable(() => import('./screens/Words'))
const [SearchDialog, loadSearch] = preloadable(() => import('./screens/SearchDialog'))
const screens = [loadBookPage, loadAddBook, loadCards, loadWords, loadSearch]

function preloadable<P extends object>(load: () => Promise<{ default: ComponentType<P> }>): [ComponentType<P>, () => Promise<unknown>] {
  let loaded: ComponentType<P> | undefined
  let loading: Promise<unknown> | undefined
  const preload = () => (loading ??= load().then((module) => (loaded = module.default)))
  const Lazy = lazy(() => preload().then(() => ({ default: loaded! })))
  const Screen = (props: P) => (loaded ? createElement(loaded, props) : createElement(Lazy, props))
  return [Screen, preload]
}

function whenIdle(run: () => void) {
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 2500 })
  else setTimeout(run, 1200)
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}
