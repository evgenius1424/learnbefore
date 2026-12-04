import type { BookInfo } from '../../books/model'
import { appearances, type Appearance } from '../appearance'
import { Cover, PlusIcon } from '../parts'

export function Library({
  shelf,
  appearance,
  setAppearance,
  open,
  preload,
  add,
}: {
  shelf: BookInfo[]
  appearance: Appearance
  setAppearance: (appearance: Appearance) => void
  open: (id: string) => void
  preload: (id: string) => void
  add: () => void
}) {
  return (
    <>
      <h1 className="title">Your books</h1>
      <div className="shelf">
        {shelf.map((book) => (
          <button key={book.id} className="book" onClick={() => open(book.id)} onPointerEnter={() => preload(book.id)} onFocus={() => preload(book.id)}>
            <Cover title={book.title} />
          </button>
        ))}
        <button className="book add" onClick={add}>
          <PlusIcon />
          <span>Add a book</span>
        </button>
      </div>
      <footer className="footnotes">
        <div className="appearance" aria-label="Appearance">
          {appearances.map((item) => (
            <button key={item.value} aria-pressed={appearance === item.value} onClick={() => setAppearance(item.value)}>
              {item.label}
            </button>
          ))}
        </div>
        <a href="/notices.html">Privacy and notices</a>
      </footer>
    </>
  )
}
