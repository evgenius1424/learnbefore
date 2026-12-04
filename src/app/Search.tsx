import { useEffect, useState } from 'react'
import { SearchIcon } from 'lucide-react'
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import type { Book, Card, WordState } from '../books/model'

export function Search({
  books,
  words,
  openBook,
  openWord,
  goTo,
}: {
  books: Book[]
  words: Record<string, WordState>
  openBook: (id: string) => void
  openWord: (card: Card) => void
  goTo: (screen: 'add' | 'words') => void
}) {
  const [open, setOpen] = useState(false)
  const cards = uniqueCards(books)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setOpen((current) => !current)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const run = (value: string) => {
    setOpen(false)
    const [kind, id] = [value.slice(0, value.indexOf(':')), value.slice(value.indexOf(':') + 1)]
    if (kind === 'book') openBook(id)
    if (kind === 'word') {
      const card = cards.get(id)
      if (card) openWord(card)
    }
    if (kind === 'go') goTo(id as 'add' | 'words')
  }

  return (
    <>
      <button className="tab search-trigger" aria-label="Search" onClick={() => setOpen(true)}>
        <SearchIcon aria-hidden="true" />
        <kbd>{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Find a word or a book" className="search">
        <Command onAction={run} filter={matches}>
          <CommandInput placeholder="Find a word or a book" />
          <CommandEmpty className="text-muted-foreground empty:hidden">Nothing here yet</CommandEmpty>
          <CommandList className="search-list">
            {books.length > 0 && (
              <CommandGroup heading="Books">
                {books.map((book) => (
                  <CommandItem key={book.id} value={`book:${book.id}`} label={book.title} className="search-item data-highlighted:bg-accent">
                    <span className="serif-item">{book.title}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {cards.size > 0 && (
              <CommandGroup heading="Words">
                {[...cards.values()].map((card) => (
                  <CommandItem key={card.lemma} value={`word:${card.lemma}`} label={card.lemma} keywords={[card.surface]} className="search-item data-highlighted:bg-accent">
                    <span className="serif-item">{card.lemma}</span>
                    <span className="search-meaning">{card.meaning}</span>
                    {words[card.lemma] === 'known' && <span className="search-state">Known</span>}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            <CommandGroup heading="Go to">
              <CommandItem value="go:add" label="Add a book" keywords={['upload', 'epub']} className="search-item data-highlighted:bg-accent">
                Add a book
              </CommandItem>
              <CommandItem value="go:words" label="Your words" keywords={['known', 'review']} className="search-item data-highlighted:bg-accent">
                Your words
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

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

function uniqueCards(books: Book[]): Map<string, Card> {
  const cards = new Map<string, Card>()
  for (const book of books) for (const chapter of book.chapters) for (const card of chapter.words) if (!cards.has(card.lemma)) cards.set(card.lemma, card)
  return cards
}
