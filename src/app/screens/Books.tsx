import { useState } from 'react'
import type { BookInfo } from '../../books/model'
import { languageNames } from '../../books/language'
import { Cover } from '../parts'
import { Welcome } from './Welcome'

export function Books({
  shelf,
  hasStarted,
  open,
  preload,
  add,
}: {
  shelf: BookInfo[]
  hasStarted: boolean
  open: (id: string) => void
  preload: (id: string) => void
  add: () => void
}) {
  const [showsWelcome, setShowsWelcome] = useState(false)
  if (showsWelcome || (!shelf.length && !hasStarted)) return <Welcome add={add} back={shelf.length || hasStarted ? () => setShowsWelcome(false) : undefined} />

  return (
    <>
      <div className="books-heading">
        <h1 className="title">{shelf.length ? 'Your books' : 'Ready for another book?'}</h1>
        <p className="muted">A few words before your next chapter.</p>
        <button className="quiet books-about" onClick={() => setShowsWelcome(true)}>
          How it works <span aria-hidden="true">↗</span>
        </button>
      </div>
      {!shelf.length && (
        <div className="books-empty">
          <p>Add your next book. The words you’ve already met are still in Your words.</p>
          <button className="primary large" onClick={add}>
            Add a book
          </button>
        </div>
      )}
      <div className="shelf">
        {shelf.map((book) => (
          <button
            key={book.id}
            className="book book-entry"
            onClick={() => open(book.id)}
            onPointerEnter={() => preload(book.id)}
            onFocus={() => preload(book.id)}
          >
            <Cover title={book.title} />
            <span className="book-meta">
              <span>{languageNames[book.language ?? 'en']}</span>
              <span>
                Open book <span aria-hidden="true">↗</span>
              </span>
            </span>
          </button>
        ))}
      </div>
    </>
  )
}
