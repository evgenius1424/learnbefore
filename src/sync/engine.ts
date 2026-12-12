import { changes, cursorPrefix, readMeta, writeMeta } from '../lib/database'
import { clearOutbox, outgoing, queued, queueEverything, receive, settle, type SyncRecord } from './local'

export interface Stamped extends SyncRecord {
  seq: number
}

export interface Remote {
  push(records: SyncRecord[]): Promise<Stamped[]>
  pull(after: number, max: number): Promise<Stamped[]>
}

export interface Sync {
  now(): void
  stop(): void
}

export function startSync(remote: Remote, account: string, options: { firstSignIn?: boolean; mergeLocal?: boolean; delay?: number } = {}): Sync {
  const cursor = cursorKey(account)
  const delay = options.delay ?? 2000
  let timer: ReturnType<typeof setTimeout> | undefined
  let running = false
  let again = false
  let failures = 0
  let stopped = false

  const schedule = (wait: number) => {
    if (stopped) return
    clearTimeout(timer)
    timer = setTimeout(() => void run(), wait)
  }

  const run = async () => {
    if (running) {
      again = true
      return
    }
    running = true
    try {
      await push()
      await pull()
      failures = 0
    } catch {
      failures += 1
      schedule(Math.min(60_000, delay * 2 ** failures))
    } finally {
      running = false
      if (again) {
        again = false
        schedule(0)
      }
    }
  }

  const push = async () => {
    for (let round = 0; round < 50; round++) {
      const batch = (await queued()).slice(0, batchSize)
      if (!batch.length) return
      const merged = await remote.push(await outgoing(batch))
      live()
      await receive(merged)
      await settle(batch)
      if (batch.length < batchSize) return
    }
  }

  const pull = async () => {
    let after = (await readMeta<number>(cursor)) ?? 0
    for (;;) {
      const rows = await remote.pull(after, pageSize)
      live()
      if (!rows.length) return
      await receive(rows)
      live()
      after = rows.at(-1)!.seq
      live()
      await writeMeta(cursor, after)
      if (rows.length < pageSize) return
    }
  }

  const live = () => {
    if (stopped) throw new Error('sync stopped')
  }

  const onQueued = () => schedule(delay)
  const onVisibility = () => schedule(0)
  const onOnline = () => schedule(0)
  const ticker = setInterval(() => {
    if (document.visibilityState === 'visible') schedule(0)
  }, refreshEvery)
  changes.addEventListener('queued', onQueued)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('online', onOnline)

  void (async () => {
    const first = options.firstSignIn ?? (await readMeta<number>(cursor)) === undefined
    if (first && options.mergeLocal !== false) await queueEverything()
    schedule(0)
  })()

  return {
    now: () => schedule(0),
    stop() {
      stopped = true
      clearTimeout(timer)
      clearInterval(ticker)
      changes.removeEventListener('queued', onQueued)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('online', onOnline)
    },
  }
}

export function cursorKey(account: string): string {
  return cursorPrefix + account
}

export async function signedOut(account: string): Promise<void> {
  localStorage.removeItem(cursorKey(account))
  await writeMeta(cursorKey(account), undefined)
  await clearOutbox()
}

const refreshEvery = 30_000
const batchSize = 200
const pageSize = 500
