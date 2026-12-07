import { createElement, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { loadBook, loadShelf, removeBook, saveBook } from '../books/library'
import type { BookInfo, Card } from '../books/model'
import { warmPicker } from '../books/picking'
import type { Level } from '../picker/picker'
import { Library } from './screens/Library'
import { loadSettings, saveSetting } from './settings'
import { changes } from '../lib/database'
import { statesByKey, statesIn, withState, type WordRecord, type WordState } from '../words/record'
import { localWords } from '../words/store'

type Screen =
  | { name: 'library' }
  | { name: 'add' }
  | { name: 'book'; id: string }
  | { name: 'cards'; deck: Card[]; index: number; ending: string; back: Screen }
  | { name: 'words' }

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'library' })
  const [shelf, setShelf] = useState<BookInfo[]>()
  const [records, setRecords] = useState<Map<string, WordRecord>>()
  const latestRecords = useRef(records)
  const words = useMemo(() => statesByKey(records?.values() ?? []), [records])
  const [level, showLevel] = useState<Level>()
  const [searching, setSearching] = useState<boolean>()
  const [syncing, setSyncing] = useState<boolean>()
  const [account, setAccount] = useState<string>()

  const showRecords = (next: Map<string, WordRecord>) => {
    latestRecords.current = next
    setRecords(next)
  }

  const setLevel = useCallback((next: Level) => {
    showLevel(next)
    void saveSetting('level', next)
  }, [])

  useEffect(() => {
    const loadAll = () => {
      loadShelf().then(setShelf, () => setShelf([]))
      localWords.all().then(
        (list) => showRecords(new Map(list.map((record) => [record.key, record]))),
        () => showRecords(new Map()),
      )
      loadSettings().then(
        (settings) => showLevel((settings.get('level')?.value as Level | undefined) ?? 'comfortable'),
        () => showLevel('comfortable'),
      )
    }
    loadAll()
    changes.addEventListener('synced', loadAll)
    if (syncAvailable && signedInBefore()) void connectAccount(setAccount)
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
    return () => {
      window.removeEventListener('keydown', onKey)
      changes.removeEventListener('synced', loadAll)
    }
  }, [])

  const markWord = useCallback((key: string, state: WordState | undefined) => {
    const current = latestRecords.current ?? new Map<string, WordRecord>()
    const saved = current.get(key)
    if (!state && (!saved || saved.deleted)) return
    const record = withState(saved, key, state)
    showRecords(new Map(current).set(key, record))
    void localWords.put([record])
  }, [])
  const learn = (deck: Card[], ending: string, back: Screen) => deck.length && setScreen({ name: 'cards', deck, index: 0, ending, back })
  const openBook = (id: string) => {
    void loadBook(id)
    setScreen({ name: 'book', id })
  }

  if (!shelf || !records || !level) return null
  return (
    <div className="app">
      <header className="top">
        <button className="logo" onClick={() => setScreen({ name: 'library' })}>
          learnbefore
        </button>
        <nav aria-label="Main">
          <button className="tab search-trigger" aria-label="Search" onClick={() => setSearching(true)} onPointerEnter={loadSearch}>
            <SearchIcon />
            <span className="search-label">Search</span>
            <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>
          </button>
          <button className={screen.name === 'words' ? 'tab' : 'tab active'} onClick={() => setScreen({ name: 'library' })}>
            Books
          </button>
          <button className={screen.name === 'words' ? 'tab active' : 'tab'} onClick={() => setScreen({ name: 'words' })} onPointerEnter={loadWords}>
            Your words
          </button>
          {syncAvailable && (
            <button
              className={account === undefined ? 'tab sync-trigger' : 'tab sync-trigger active'}
              aria-label="Sync"
              onClick={() => {
                void connectAccount(setAccount)
                setSyncing(true)
              }}
              onPointerEnter={loadSync}
            >
              <CloudIcon />
            </button>
          )}
        </nav>
        <button className="primary" onClick={() => setScreen({ name: 'add' })} onPointerEnter={loadAddBook}>
          Add a book
        </button>
      </header>
      <main>
        <Suspense fallback={null}>
          {screen.name === 'library' && (
            <Library shelf={shelf} open={openBook} preload={(id) => void Promise.all([loadBook(id), loadBookPage()])} add={() => setScreen({ name: 'add' })} />
          )}
          {screen.name === 'add' && (
            <AddBook
              level={level}
              setLevel={setLevel}
              known={(language) => {
                const states = statesIn(words, language)
                return Object.keys(states).filter((lemma) => states[lemma] === 'known')
              }}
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
          {screen.name === 'words' && <Words shelf={shelf} words={words} level={level} review={(deck) => learn(deck, 'Enjoy your reading', screen)} />}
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
        {syncing !== undefined && (
          <Suspense fallback={null}>
            <SyncDialog open={syncing} setOpen={setSyncing} email={account} />
          </Suspense>
        )}
      </main>
    </div>
  )
}

const syncAvailable = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)
let connecting: Promise<unknown> | undefined

function connectAccount(show: (email: string | undefined) => void) {
  connecting ??= import('../sync/account').then((account) => account.connect(show))
  return connecting
}

function signedInBefore() {
  if (new URLSearchParams(location.search).has('code')) return true
  return Object.keys(localStorage).some((key) => key.startsWith('sb-') && key.endsWith('-auth-token'))
}

const [AddBook, loadAddBook] = preloadable(() => import('./screens/AddBook'))
const [BookPage, loadBookPage] = preloadable(() => import('./screens/BookPage'))
const [Cards, loadCards] = preloadable(() => import('./screens/Cards'))
const [Words, loadWords] = preloadable(() => import('./screens/Words'))
const [SearchDialog, loadSearch] = preloadable(() => import('./screens/SearchDialog'))
const [SyncDialog, loadSync] = preloadable(() => import('./screens/SyncDialog'))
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

function CloudIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17.5 19a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.34 9.5 4.75 4.75 0 0 0 6.75 19Z" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}
