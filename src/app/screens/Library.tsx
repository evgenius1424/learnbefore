import type { BookInfo } from '../../books/model'
import { Cover, PlusIcon } from '../parts'

export function Library({ shelf, open, preload, add }: { shelf: BookInfo[]; open: (id: string) => void; preload: (id: string) => void; add: () => void }) {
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
      <a className="footnote" href="/notices.html">
        Privacy and notices
      </a>
    </>
  )
}
