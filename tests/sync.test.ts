// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, expect, test, vi } from 'vite-plus/test'
import type { WireChapter } from '../src/books/cards'
import type { ComfortLevel } from '../src/picker/picker'
import type { Remote, Stamped, Sync } from '../src/sync/engine'
import type { SyncRecord } from '../src/sync/local'
import { merge, type CollectedWord } from '../src/words/record'

vi.mock('../src/books/picking', async () => {
  const [{ withSenses }, { lexicon }, { russianLexicon }] = await Promise.all([
    import('../src/books/cards'),
    import('./fixtures-english'),
    import('./fixtures-russian'),
  ])
  return {
    fillSenses: async (chapters: WireChapter[], language: string, level: ComfortLevel) =>
      withSenses(language === 'ru' ? russianLexicon : lexicon, level, chapters),
  }
})

test('changes made offline wait in the outbox and go out once online', async () => {
  const server = fakeServer()
  const phone = await device()
  server.online = false
  phone.startSync(server.remote, 'phone', { delay: 5 })
  await phone.words.put([phone.withState(undefined, 'en:trudge', 'known', 100)])

  await vi.waitFor(async () => expect(await phone.queued()).toHaveLength(1))
  server.online = true
  window.dispatchEvent(new Event('online'))

  await vi.waitFor(async () => expect(await phone.queued()).toHaveLength(0))
  expect(server.rows.get('word:en:trudge')?.data).toMatchObject({ state: 'known' })
})

test('two devices editing the same word settle on the later change', async () => {
  const server = fakeServer()
  const phone = await device()
  await phone.words.put([phone.withState(undefined, 'en:trudge', 'known', 100)])
  const laptop = await device()
  await laptop.words.put([phone.withState(undefined, 'en:trudge', 'seen', 200)])

  const phoneSync = phone.startSync(server.remote, 'phone', { delay: 5 })
  await vi.waitFor(async () => expect(await phone.queued()).toHaveLength(0))
  laptop.startSync(server.remote, 'laptop', { delay: 5 })
  await vi.waitFor(async () => expect(await laptop.queued()).toHaveLength(0))
  phoneSync.now()

  await vi.waitFor(async () => expect((await phone.words.all())[0].state).toBe('seen'))
  expect((await laptop.words.all())[0].state).toBe('seen')
})

test('removing a word persists and syncs its tombstone to another device', async () => {
  const server = fakeServer()
  const laptop = await device()
  await laptop.words.put([laptop.withState(undefined, 'en:trudge', 'known', 100)])
  laptop.startSync(server.remote, 'laptop', { delay: 5 })
  await vi.waitFor(() => expect(server.rows.has('word:en:trudge')).toBe(true))

  const phone = await device()
  const phoneSync = phone.startSync(server.remote, 'phone', { delay: 5 })
  await vi.waitFor(async () => expect(await phone.words.all()).toHaveLength(1))
  await laptop.words.update(['en:trudge'], (stored) => stored && laptop.withState(stored, 'en:trudge', undefined, 200))
  expect((await laptop.words.all())[0].deleted).toBe(true)
  await vi.waitFor(() => expect(server.rows.get('word:en:trudge')?.deleted).toBe(true))
  phoneSync.now()
  await vi.waitFor(async () => expect((await phone.words.all())[0].deleted).toBe(true))
})

test('the first sign-in merges what is on this device with the account', async () => {
  const server = fakeServer()
  const laptop = await device()
  await laptop.words.put([laptop.withState(undefined, 'en:linger', 'seen', 100)])
  laptop.startSync(server.remote, 'laptop', { delay: 5 })
  await vi.waitFor(() => expect(server.rows.has('word:en:linger')).toBe(true))

  const phone = await device()
  await phone.words.put([phone.withState(undefined, 'en:wary', 'known', 100)])
  await phone.saveBook(book('b1'))
  await phone.saveSetting('level', 'almostFluent')
  await phone.clearOutbox()
  phone.startSync(server.remote, 'phone', { delay: 5, firstSignIn: true })

  await vi.waitFor(async () => expect((await phone.words.all()).map((word) => word.lemma).sort()).toEqual(['linger', 'wary']))
  await vi.waitFor(() => expect([...server.rows.keys()].sort()).toEqual(['book:b1', 'setting:level', 'word:en:linger', 'word:en:wary']))
})

test('a word from the iPhone arrives without its meaning', async () => {
  const server = fakeServer()
  await server.remote.push([
    {
      kind: 'word',
      key: 'en:trudge',
      data: { lemma: 'trudge', language: 'en', state: 'seen', date: 1, box: 0, gloss: 'walk', meaning: 'walk slowly' },
      updatedAt: 1,
      deleted: false,
    },
  ])
  const laptop = await device()
  laptop.startSync(server.remote, 'laptop', { delay: 5 })

  await vi.waitFor(async () =>
    expect(await laptop.words.all()).toEqual([{ key: 'en:trudge', lemma: 'trudge', language: 'en', state: 'seen', date: 1, box: 0, updatedAt: 1 }]),
  )
})

test('books and their removal reach the other device', async () => {
  const server = fakeServer()
  const phone = await device()
  const laptop = await device()
  const phoneSync = phone.startSync(server.remote, 'phone', { delay: 5 })
  await laptop.saveBook(book('b1'))
  laptop.startSync(server.remote, 'laptop', { delay: 5 })
  await vi.waitFor(() => expect(server.rows.has('book:b1')).toBe(true))
  expect(server.rows.get('book:b1')?.data).toMatchObject({
    chapters: [{ name: 'one', words: [{ lemma: 'trudge', surface: 'trudged', partOfSpeech: 'verb' }] }],
  })
  expect(JSON.stringify(server.rows.get('book:b1')?.data)).not.toContain('walk slowly')

  phoneSync.now()
  await vi.waitFor(async () => expect((await phone.loadShelf()).map((info) => info.title)).toEqual(['Persuasion']))
  expect((await phone.loadBook('b1'))?.chapters[0].words[0]).toMatchObject({ lemma: 'trudge', surface: 'trudged', partOfSpeech: 'verb' })
  expect((await phone.loadBook('b1'))?.chapters[0].words[0].meaning).not.toBe('')

  await laptop.removeBook('b1')
  await vi.waitFor(() => expect(server.rows.get('book:b1')?.deleted).toBe(true))
  phoneSync.now()
  await vi.waitFor(async () => expect(await phone.loadShelf()).toEqual([]))
})

test('Russian cards and word state round-trip between devices', async () => {
  const server = fakeServer()
  const laptop = await device()
  await laptop.saveBook({
    ...book('r1'),
    title: 'Белые ночи',
    language: 'ru',
    chapters: [
      {
        name: 'one',
        words: [{ lemma: 'сумерки', surface: 'сумерки', accent: 'су́мерки', ipa: '', partOfSpeech: 'noun', meaning: 'Время после заката.', example: '' }],
      },
    ],
  })
  await laptop.words.put([laptop.withState(undefined, 'ru:сумерки', 'seen', 100)])
  const laptopSync = laptop.startSync(server.remote, 'laptop', { delay: 5 })
  await vi.waitFor(() => expect([...server.rows.keys()].sort()).toEqual(['book:r1', 'word:ru:сумерки']))

  const phone = await device()
  phone.startSync(server.remote, 'phone', { delay: 5 })
  await vi.waitFor(async () => expect((await phone.loadShelf()).map((book) => book.language)).toEqual(['ru']))
  expect((await phone.loadBook('r1'))?.chapters[0].words[0]).toMatchObject({ lemma: 'сумерки', accent: 'су́мерки' })
  await vi.waitFor(async () => expect((await phone.words.all())[0]).toMatchObject({ language: 'ru', state: 'seen' }))

  await phone.update(['ru:сумерки'], (stored) => stored && phone.withState(stored, stored.key, 'known', Date.now()))
  await vi.waitFor(() => expect(server.rows.get('word:ru:сумерки')?.data).toMatchObject({ state: 'known' }))
  laptopSync.now()
  await vi.waitFor(async () => expect((await laptop.words.all())[0].state).toBe('known'))
})

test('an unsupported synced book is retained without blocking later books', async () => {
  const phone = await device()
  const changed = await phone.receive([
    {
      kind: 'book',
      key: 'future',
      updatedAt: 1,
      data: {
        title: 'Future',
        language: 'fr',
        level: 'comfortable',
        added: 1,
        chapters: [{ name: 'one', words: [{ lemma: 'bonjour', surface: 'Bonjour', partOfSpeech: 'noun' }] }],
      },
    },
    { kind: 'book', key: 'current', updatedAt: 2, data: { title: 'Current', language: 'en', level: 'comfortable', added: 2, chapters: [] } },
  ])

  expect(changed.has('book')).toBe(true)
  expect((await phone.loadShelf()).map((book) => book.id)).toEqual(['current'])
  expect(await phone.loadBook('future')).toBeUndefined()
  expect((await phone.outgoing([{ id: 'book:future', version: '' }]))[0]?.data).toMatchObject({
    language: 'fr',
    chapters: [{ words: [{ lemma: 'bonjour', surface: 'Bonjour', partOfSpeech: 'noun' }] }],
  })
})

test('signing out keeps local data and forgets the outbox and cursor', async () => {
  const server = fakeServer()
  const phone = await device()
  server.online = false
  const sync = phone.startSync(server.remote, 'phone', { delay: 5 })
  await phone.words.put([phone.withState(undefined, 'en:trudge', 'known', 100)])
  await phone.writeMeta('learnbefore.sync.v2.phone', 7)

  sync.stop()
  await phone.signedOut('phone')

  expect(await phone.queued()).toEqual([])
  expect(await phone.readMeta('learnbefore.sync.v2.phone')).toBeUndefined()
  expect(await phone.words.all()).toHaveLength(1)
})

test('a sync still in flight at sign-out changes nothing afterwards', async () => {
  const server = fakeServer()
  await server.remote.push([{ kind: 'word', key: 'en:trudge', data: { lemma: 'trudge', language: 'en', state: 'seen', date: 1, box: 0 }, updatedAt: 1 }])
  const phone = await device()
  let release = () => {}
  const pull = server.remote.pull
  server.remote.pull = async (after, max) => {
    await new Promise<void>((resolve) => (release = resolve))
    return pull(after, max)
  }
  const sync = phone.startSync(server.remote, 'phone', { delay: 5 })
  await new Promise((resolve) => setTimeout(resolve, 20))

  sync.stop()
  await phone.signedOut('phone')
  release()
  await new Promise((resolve) => setTimeout(resolve, 20))

  expect(await phone.words.all()).toEqual([])
  expect(await phone.readMeta('learnbefore.sync.v2.phone')).toBeUndefined()
})

test("a write reads the stored word, so a stale tab keeps the other tab's change", async () => {
  const phone = await device()
  await phone.words.put([phone.withState(undefined, 'en:trudge', 'known', 100)])

  await phone.update(['en:trudge'], (stored) => stored && { ...stored, box: 2 })

  expect((await phone.words.all())[0]).toMatchObject({ state: 'known', box: 2 })
})

test('an older copy of a removed book does not bring it back', async () => {
  const phone = await device()
  await phone.saveBook(book('b1'))
  await phone.removeBook('b1')

  await phone.receive([{ kind: 'book', key: 'b1', data: { title: 'b1', level: 'comfortable', language: 'en', added: 1, chapters: [] }, updatedAt: 1 }])

  expect(await phone.loadShelf()).toEqual([])
})

afterEach(() => {
  for (const sync of running.splice(0)) sync.stop()
  localStorage.clear()
})

const running: Sync[] = []

async function device() {
  vi.resetModules()
  globalThis.indexedDB = new IDBFactory()
  const [engine, local, store, record, library, settings, db] = await Promise.all([
    import('../src/sync/engine'),
    import('../src/sync/local'),
    import('../src/words/store'),
    import('../src/words/record'),
    import('../src/books/shelf'),
    import('../src/app/settings'),
    import('../src/lib/database'),
  ])
  return {
    startSync: (...args: Parameters<typeof engine.startSync>) => {
      const sync = engine.startSync(...args)
      running.push(sync)
      return sync
    },
    signedOut: engine.signedOut,
    queued: local.queued,
    outgoing: local.outgoing,
    clearOutbox: local.clearOutbox,
    words: store.localWords,
    withState: record.withState,
    saveBook: library.saveBook,
    removeBook: library.removeBook,
    loadShelf: library.loadShelf,
    loadBook: library.loadBook,
    saveSetting: settings.saveSetting,
    readMeta: db.readMeta,
    writeMeta: db.writeMeta,
    update: store.localWords.update,
    receive: local.receive,
  }
}

function fakeServer() {
  const rows = new Map<string, Stamped>()
  let seq = 0
  const server = {
    rows,
    online: true,
    remote: {
      async push(records: SyncRecord[]) {
        if (!server.online) throw new Error('offline')
        return records.map((incoming) => {
          const id = `${incoming.kind}:${incoming.key}`
          const stored = rows.get(id)
          const merged = !stored
            ? incoming
            : incoming.kind === 'word'
              ? mergeWords(stored, incoming)
              : incoming.updatedAt > stored.updatedAt
                ? incoming
                : stored
          const row = { ...merged, seq: ++seq }
          rows.set(id, row)
          return row
        })
      },
      async pull(after: number, max: number) {
        if (!server.online) throw new Error('offline')
        return [...rows.values()]
          .filter((row) => row.seq > after)
          .sort((a, b) => a.seq - b.seq)
          .slice(0, max)
      },
    } satisfies Remote,
  }
  return server
}

function mergeWords(stored: SyncRecord, incoming: SyncRecord): SyncRecord {
  const word = (record: SyncRecord) =>
    ({ ...(record.data as object), key: record.key, updatedAt: record.updatedAt, ...(record.deleted ? { deleted: true } : {}) }) as CollectedWord
  const { key, updatedAt, deleted, ...data } = merge(word(stored), word(incoming))
  return { kind: 'word', key, data, updatedAt, deleted: Boolean(deleted) }
}

function book(id: string) {
  return {
    id,
    title: 'Persuasion',
    level: 'comfortable' as const,
    added: 1,
    chapters: [{ name: 'one', words: [{ lemma: 'trudge', surface: 'trudged', ipa: '', partOfSpeech: 'verb', meaning: 'walk slowly', example: '' }] }],
  }
}
