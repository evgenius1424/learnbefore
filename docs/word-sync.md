# Word sync

Your words may one day be shared between learnbefore.com and the iPhone app, through the reader's iCloud or through a Learnbefore server. Nothing syncs yet. This page keeps the shared shape of a collected word, mirrored from the iOS app, which owns the names.

## Word record

One record per collected word and book language.

| Field        | Type              | Meaning                                                                                                                       |
| ------------ | ----------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `key`        | string            | `language:lemma`, such as `en:trudge`. The identity of the record everywhere: IndexedDB key, CloudKit record name, server id. |
| `lemma`      | string            | The lemma as the lexicon spells it.                                                                                           |
| `language`   | string            | Book language code (`en`).                                                                                                    |
| `state`      | `seen` \| `known` | Seen: the card was read. Known: swiped as known or "I know it now". There is no third state.                                  |
| `date`       | time              | When the word was last in a reading.                                                                                          |
| `box`        | int               | Leitner box, 0 when never reviewed.                                                                                           |
| `reviewedAt` | time, optional    | Last review that counted.                                                                                                     |
| `updatedAt`  | time              | Last change to `state` or `deleted` on this device.                                                                           |
| `deleted`    | bool, optional    | Tombstone. A deleted word stays as a record so the removal reaches other devices.                                             |

Times are UTC milliseconds since 1970 on the wire.

## Merge

Merging two copies of the same key:

1. The copy with the later `updatedAt` wins `state` and `deleted`. On a tie, known beats seen beats deleted (the iOS rule today).
2. The copy with the later `reviewedAt` wins `box` and `reviewedAt`.
3. `date` is the later of the two.
4. A deleted winner stays deleted, whatever the other copy holds.

A copy with no `updatedAt` counts as 0, so records from today's iOS app merge by the tie rule.

## Book record

One record per book, `kind` `book`, `key` the book's id (a lowercase UUID).

```json
{
  "title": "Persuasion",
  "level": "comfortable",
  "language": "en",
  "added": 1765000000000,
  "chapters": [{ "name": "Chapter 1", "words": [{ "lemma": "trudge", "surface": "trudged", "partOfSpeech": "verb" }] }]
}
```

- A book keeps the words it got when it was added, so both apps show the same lists. Both pickers leave phrases and words with many meanings out when they score close to the line. iOS picks at most 20 words per chapter; the web keeps every word and learns 20 at a time.
- Meanings never sync. Each device fills a card from its own lexicon: the first sense with the card's `partOfSpeech` (any sense if none matches) is the meaning, and the next two of the remaining senses of that part of speech, then senses of other parts of speech at or above the book level, are the quiet "or" lines. A word missing from the lexicon is dropped. Cards that arrive with a `meaning` (from older apps) are kept as they are.
- The later `updatedAt` wins the whole book. Removing a book sends it with `deleted` and no chapters, and every device removes it.
- A book still being picked is not sent until its last chapter is done.

## In this app

Records live in the IndexedDB store `words`, keyed by `key`, behind the `WordStore` interface in `src/words/store.ts` (`all()` and `put(records)`). Removing a word writes a tombstone. Meanings never sync: each device looks them up in its own lexicon, and the web drops any it receives.

Every local write to words, books (`shelf` and `chapters`, where removing a book leaves a tombstone on the shelf) and settings (`settings`, such as `level`) adds `kind:key` to the `outbox` store in the same transaction. When a reader is signed in, `src/sync/engine.ts` pushes the outbox about 2 s after the last write and whenever the tab is hidden or shown or comes back online, and every 30 s while the tab is visible, then pulls everything past its cursor. `src/sync/local.ts` merges what comes back: words with `merge(server, local)`, every other kind by later `updatedAt`, where a tie keeps the server copy. Kinds this app doesn't know are kept untouched in `extras`. Nothing in a tap waits on the network.

## Server

Spec: evgenius1424/learnbefore-ios#135. `supabase/migrations` holds one generic table, `records(user_id, kind, key, data, updated_at, deleted, seq)`, for words, books and settings. Clients read it only through `pull_records(after, max_rows)`, which pages by `seq`, and write it only through `push_records(records)`, which merges each record (`word` by the rules above, any other kind by later `updatedAt`, a tie keeps the stored copy) and returns the stored result. On the wire a record is `{ kind, key, data, updatedAt, deleted }`. `delete_account()` removes the reader and their records. `supabase/tests/run.sh` runs the SQL tests against a throwaway local Postgres; run it as a non-root user.
