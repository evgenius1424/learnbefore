import { useEffect } from 'react'
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import type { Book, BookInfo, Card } from '../../books/model'
import { languageNames } from '../../books/language'
import { keyOf, sharedSpellings, type WordState } from '../../words/record'
import { Headword } from '../parts'
import { useAllBooks } from './Words'

export default function SearchDialog({
  open,
  setOpen,
  shelf,
  words,
  openBook,
  openWord,
  goTo,
}: {
  open: boolean
  setOpen: (open: boolean) => void
  shelf: BookInfo[]
  words: Record<string, WordState>
  openBook: (id: string) => void
  openWord: (card: Card) => void
  goTo: (screen: 'add' | 'books' | 'words' | 'settings') => void
}) {
  const books = useAllBooks(shelf)
  useLockedPage(open)
  const cards = uniqueCards(books)
  const shared = sharedSpellings(cards.values())

  const run = (value: string) => {
    setOpen(false)
    const [kind, id] = [value.slice(0, value.indexOf(':')), value.slice(value.indexOf(':') + 1)]
    if (kind === 'book') openBook(id)
    if (kind === 'word') {
      const card = cards.get(id)
      if (card) openWord(card)
    }
    if (kind === 'go' && (id === 'add' || id === 'books' || id === 'words' || id === 'settings')) goTo(id)
  }

  return (
    <>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Find a book, word or setting" className="search">
        <Command onAction={run} filter={matches}>
          <CommandInput placeholder="Find a book, word or setting" />
          <CommandEmpty className="text-muted-foreground empty:hidden">Nothing here yet</CommandEmpty>
          <CommandList className="search-list">
            {shelf.length > 0 && (
              <CommandGroup heading="Books">
                {shelf.map((book) => (
                  <CommandItem key={book.id} value={`book:${book.id}`} label={book.title} className="search-item data-highlighted:bg-accent">
                    <span className="serif-item">{book.title}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {cards.size > 0 && (
              <CommandGroup heading="Words">
                {[...cards.values()].map((card) => (
                  <CommandItem
                    key={keyOf(card)}
                    value={`word:${keyOf(card)}`}
                    label={card.lemma}
                    keywords={[card.surface]}
                    className="search-item data-highlighted:bg-accent"
                  >
                    <span className="serif-item">
                      <Headword card={card} />
                    </span>
                    {shared.has(card.lemma.toLowerCase()) && <span className="language-cue">{languageNames[card.language ?? 'en']}</span>}
                    <span className="search-meaning">{card.meaning}</span>
                    {words[keyOf(card)] === 'known' && <span className="search-state">Known</span>}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            <CommandGroup heading="Go to">
              <CommandItem value="go:books" label="Books" className="search-item data-highlighted:bg-accent">
                Books
              </CommandItem>
              <CommandItem value="go:add" label="Add a book" keywords={['upload', 'epub']} className="search-item data-highlighted:bg-accent">
                Add a book
              </CommandItem>
              <CommandItem value="go:words" label="Your words" keywords={['known', 'review']} className="search-item data-highlighted:bg-accent">
                Your words
              </CommandItem>
              <CommandItem
                value="go:settings"
                label="Settings"
                keywords={['reading', 'level', 'language', 'sync', 'account']}
                className="search-item data-highlighted:bg-accent"
              >
                Settings
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  )
}

function matches(item: { label: string; keywords?: readonly string[] }, query: string): number {
  const typed = query.trim().toLowerCase()
  if (!typed) return 1
  const texts = [item.label, ...(item.keywords ?? [])].map((text) => text.toLowerCase())
  if (texts.some((text) => text.startsWith(typed))) return 2
  return texts.some((text) => text.split(/\s+/).some((part) => part.startsWith(typed))) ? 1 : 0
}

function uniqueCards(books: Book[]): Map<string, Card> {
  const cards = new Map<string, Card>()
  for (const book of books) for (const chapter of book.chapters) for (const card of chapter.words) if (!cards.has(keyOf(card))) cards.set(keyOf(card), card)
  return cards
}

function useLockedPage(locked: boolean) {
  useEffect(() => {
    if (!locked) return
    const root = document.documentElement
    const viewport = window.visualViewport
    const follow = () => {
      root.style.setProperty('--visible-top', `${viewport?.offsetTop ?? 0}px`)
      root.style.setProperty('--visible-height', `${viewport?.height ?? window.innerHeight}px`)
    }
    const hold = (event: TouchEvent) => {
      if (!(event.target instanceof Element && event.target.closest('.search-list'))) event.preventDefault()
    }
    follow()
    viewport?.addEventListener('resize', follow)
    viewport?.addEventListener('scroll', follow)
    document.addEventListener('touchmove', hold, { passive: false })
    return () => {
      viewport?.removeEventListener('resize', follow)
      viewport?.removeEventListener('scroll', follow)
      document.removeEventListener('touchmove', hold)
    }
  }, [locked])
}
