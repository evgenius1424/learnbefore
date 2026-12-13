import { createElement, lazy, startTransition, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { loadBook, loadShelf, removeBook } from '../books/shelf'
import type { Book, BookInfo, Card } from '../books/model'
import { warmPicker } from '../books/picking'
import * as preparing from '../books/preparing'
import type { Language } from '../picker/lexicon'
import { supportedLanguage } from '../books/language'
import type { ComfortLevel } from '../picker/picker'
import { Books } from './screens/Books'
import { levelKey, loadSettings, saveSetting, type ComfortLevels } from './settings'
import { stamp } from '../lib/clock'
import { changes, writeCount } from '../lib/database'
import { statesByKey, statesIn, withState, type CollectedWord, type WordState } from '../words/record'
import { localWords } from '../words/store'
import { afterReview } from '../words/review'
import { followAccount, resumeAccount, savedAccount, syncAvailable } from '../sync/account'

type Screen =
  | { name: 'books' }
  | { name: 'add' }
  | { name: 'book'; id: string }
  | { name: 'cards'; deck: Card[]; index: number; ending: string; back: Screen; review?: true }
  | { name: 'words' }
  | { name: 'settings' }

export function App() {
  const [screen, showScreen] = useState<Screen>({ name: 'books' })
  const setScreen = (next: Screen) => startTransition(() => showScreen(next))
  const [shelf, setShelf] = useState<BookInfo[]>()
  const [records, setRecords] = useState<Map<string, CollectedWord>>()
  const latestRecords = useRef(records)
  const words = useMemo(() => statesByKey(records?.values() ?? []), [records])
  const [levels, showLevels] = useState<ComfortLevels>()
  const [lastLanguage, setLastLanguage] = useState<Language>(() => supportedLanguage(localStorage.getItem(lastLanguageKey)) ?? 'en')
  const [searching, setSearching] = useState<boolean>()
  const [account, setAccount] = useState<string | undefined>(savedAccount)
  const [hasStarted, setHasStarted] = useState(() => localStorage.getItem('learnbefore.started') === 'true')

  const rememberStarted = useCallback(() => {
    localStorage.setItem('learnbefore.started', 'true')
    setHasStarted(true)
  }, [])

  const showRecords = (next: Map<string, CollectedWord>) => {
    latestRecords.current = next
    setRecords(next)
  }

  const setLevel = useCallback((language: Language, next: ComfortLevel) => {
    showLevels((current) => ({ ...current, [language]: next }))
    void saveSetting(levelKey(language), next)
  }, [])

  const readIn = useCallback((language: Language) => {
    setLastLanguage(language)
    localStorage.setItem(lastLanguageKey, language)
  }, [])

  useEffect(() => {
    const loadAll = () => {
      loadShelf().then(
        (books) => {
          setShelf(books)
          if (books.length) rememberStarted()
        },
        () => setShelf([]),
      )
      const writes = writeCount()
      localWords.all().then(
        (list) => {
          if (writeCount() !== writes) return loadAll()
          showRecords(new Map(list.map((record) => [record.key, record])))
          if (list.length) rememberStarted()
        },
        () => showRecords(new Map()),
      )
      loadSettings().then(
        (settings) =>
          showLevels(
            Object.fromEntries(
              languages.flatMap((language) => {
                const value = settings.get(levelKey(language))?.value as ComfortLevel | undefined
                return value ? [[language, value]] : []
              }),
            ),
          ),
        () => showLevels({}),
      )
    }
    loadAll()
    changes.addEventListener('synced', loadAll)
    void resumeAccount(setAccount)
    for (const load of screens) void load()
    whenIdle(() => {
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
  }, [rememberStarted])

  const markWord = useCallback((key: string, state: WordState | undefined) => {
    const current = latestRecords.current ?? new Map<string, CollectedWord>()
    const saved = current.get(key)
    if (!state && (!saved || saved.deleted)) return
    const now = stamp()
    showRecords(new Map(current).set(key, withState(saved, key, state, now)))
    void localWords.update([key], (stored) => (!state && (!stored || stored.deleted) ? undefined : withState(stored, key, state, now)))
  }, [])
  const recordReview = useCallback((read: string[], revealed: Set<string>) => {
    const current = latestRecords.current ?? new Map<string, CollectedWord>()
    const now = stamp()
    const changed = read.flatMap((key) => {
      const saved = current.get(key)
      if (!saved || saved.deleted) return []
      const reviewed = afterReview(saved, revealed.has(key), now)
      return reviewed === saved ? [] : [reviewed]
    })
    if (!changed.length) return
    const next = new Map(current)
    for (const record of changed) next.set(record.key, record)
    showRecords(next)
    void localWords.update(
      changed.map((record) => record.key),
      (stored) => {
        if (!stored || stored.deleted) return undefined
        const reviewed = afterReview(stored, revealed.has(stored.key), now)
        return reviewed === stored ? undefined : reviewed
      },
    )
  }, [])
  const learn = (deck: Card[], ending: string, back: Screen, review?: true) => deck.length && setScreen({ name: 'cards', deck, index: 0, ending, back, review })
  const openBook = (id: string) => {
    void loadBook(id)
    setScreen({ name: 'book', id })
  }
  const reader: preparing.Reader = {
    lastLanguage,
    comfortLevel: (language) => levels?.[language],
    known: (language) => {
      const states = statesIn(words, language)
      return Object.keys(states).filter((lemma) => states[lemma] === 'known')
    },
  }
  const readAs = async (book: Book, language: Language) => {
    const updated = await preparing.readAs(book, language, reader)
    if (!updated) return undefined
    setShelf((current) => current?.map((info) => (info.id === book.id ? { ...info, language, level: updated.level } : info)))
    readIn(language)
    return updated
  }

  if (!shelf || !records || !levels) return null
  const readLanguages = languages.filter(
    (language) =>
      levels[language] || shelf.some((book) => (book.language ?? 'en') === language) || Object.keys(words).some((key) => key.startsWith(`${language}:`)),
  )
  return (
    <div className="app">
      <header className="top">
        <button className="logo" onClick={() => setScreen({ name: 'books' })}>
          learnbefore
        </button>
        <nav aria-label="Main">
          <button className="tab search-trigger" aria-label="Search" onClick={() => setSearching(true)} onPointerEnter={loadSearch}>
            <SearchIcon />
            <span className="search-label">Search</span>
            <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>
          </button>
          <button className={screen.name === 'words' || screen.name === 'settings' ? 'tab' : 'tab active'} onClick={() => setScreen({ name: 'books' })}>
            Books
          </button>
          <button className={screen.name === 'words' ? 'tab active' : 'tab'} onClick={() => setScreen({ name: 'words' })} onPointerEnter={loadWords}>
            Your words
          </button>
          <button
            className={screen.name === 'settings' ? 'tab sync-trigger active' : 'tab sync-trigger'}
            aria-label="Settings"
            onClick={() => {
              void followAccount(setAccount)
              setScreen({ name: 'settings' })
            }}
            onPointerEnter={loadSettingsScreen}
          >
            <GearIcon />
          </button>
        </nav>
        <button className="primary" onClick={() => setScreen({ name: 'add' })} onPointerEnter={loadAddBook}>
          Add a book
        </button>
      </header>
      <main>
        <Suspense fallback={null}>
          {screen.name === 'books' && (
            <Books
              shelf={shelf}
              hasStarted={hasStarted}
              open={openBook}
              preload={(id) => void Promise.all([loadBook(id), loadBookPage()])}
              add={() => setScreen({ name: 'add' })}
            />
          )}
          {screen.name === 'add' && (
            <AddBook
              reader={reader}
              added={(book) => {
                rememberStarted()
                readIn(book.language ?? 'en')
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
              opened={readIn}
              readAs={readAs}
              remove={() => {
                void removeBook(screen.id)
                setShelf((current) => current?.filter((book) => book.id !== screen.id))
                setScreen({ name: 'books' })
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
              review={screen.review ? recordReview : undefined}
              move={(index) => showScreen({ ...screen, index })}
              close={() => setScreen(screen.back)}
            />
          )}
          {screen.name === 'settings' && (
            <Settings
              languages={readLanguages.length ? readLanguages : [lastLanguage]}
              levels={levels}
              setLevel={setLevel}
              sync={syncAvailable}
              email={account}
            />
          )}
          {screen.name === 'words' && (
            <Words
              shelf={shelf}
              words={words}
              records={records}
              levels={levels}
              lastLanguage={lastLanguage}
              remove={(key) => markWord(key, undefined)}
              review={(deck) => learn(deck, 'Enjoy your reading', screen, true)}
            />
          )}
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
              goTo={(name) => {
                if (name === 'settings') void followAccount(setAccount)
                setScreen({ name })
              }}
            />
          </Suspense>
        )}
      </main>
    </div>
  )
}

const languages: Language[] = ['en', 'de', 'ru']
const lastLanguageKey = 'learnbefore.lastLanguage'

const [AddBook, loadAddBook] = preloadable(() => import('./screens/AddBook'))
const [BookPage, loadBookPage] = preloadable(() => import('./screens/BookPage'))
const [Cards, loadCards] = preloadable(() => import('./screens/Cards'))
const [Words, loadWords] = preloadable(() => import('./screens/Words'))
const [SearchDialog, loadSearch] = preloadable(() => import('./screens/SearchDialog'))
const [Settings, loadSettingsScreen] = preloadable(() => import('./screens/Settings'))
const screens = [loadAddBook, loadBookPage, loadCards, loadWords, loadSearch, loadSettingsScreen]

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

function GearIcon() {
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
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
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
