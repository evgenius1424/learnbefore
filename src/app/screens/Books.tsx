import type { BookInfo } from '../../books/model'
import { Cover, PlusIcon } from '../parts'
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
  if (!shelf.length && !hasStarted) return <Welcome add={add} />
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
    </>
  )
}
