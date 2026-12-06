# Word sync

Your words may one day be shared between learnbefore.com and the iPhone app, through the reader's iCloud or through a Learnbefore server. Nothing syncs yet. This page keeps the shared shape of a collected word, mirrored from the iOS app, which owns the names.

## Word record

One record per collected word and book language.

| Field                                                 | Type              | Meaning                                                                                                                       |
| ----------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `key`                                                 | string            | `language:lemma`, such as `en:trudge`. The identity of the record everywhere: IndexedDB key, CloudKit record name, server id. |
| `lemma`                                               | string            | The lemma as the lexicon spells it.                                                                                           |
| `language`                                            | string            | Book language code (`en`).                                                                                                    |
| `state`                                               | `seen` \| `known` | Seen: the card was read. Known: swiped as known or "I know it now". There is no third state.                                  |
| `date`                                                | time              | When the word was last in a reading.                                                                                          |
| `box`                                                 | int               | Leitner box, 0 when never reviewed.                                                                                           |
| `reviewedAt`                                          | time, optional    | Last review that counted.                                                                                                     |
| `updatedAt`                                           | time              | Last change to `state` or `deleted` on this device.                                                                           |
| `deleted`                                             | bool, optional    | Tombstone. A deleted word stays as a record so the removal reaches other devices.                                             |
| `partOfSpeech`, `gloss`, `meaning`, `example`, `core` | string, optional  | The sense the word was learned with. Either app may fill missing ones from its lexicon.                                       |

Times are UTC milliseconds since 1970 on the wire.

## Merge

Merging two copies of the same key:

1. The copy with the later `updatedAt` wins `state` and `deleted`. On a tie, known beats seen beats deleted (the iOS rule today).
2. The copy with the later `reviewedAt` wins `box` and `reviewedAt`.
3. `date` is the later of the two.
4. A deleted winner stays deleted, whatever the other copy holds.

A copy with no `updatedAt` counts as 0, so records from today's iOS app merge by the tie rule.

## In this app

Records live in the IndexedDB store `words`, keyed by `key`, behind the `WordStore` interface in `src/words/store.ts` (`all()` and `put(records)`). A sync adapter wraps it: pull remote records, `merge` them (`src/words/record.ts`), put the winners, push local changes. Removing a word writes a tombstone. Senses are not stored yet; they come from the books.

## Server

Spec: evgenius1424/learnbefore-ios#135. `supabase/migrations` holds one generic table, `records(user_id, kind, key, data, updated_at, deleted, seq)`, for words, books and settings. Clients read it only through `pull_records(after, max_rows)`, which pages by `seq`, and write it only through `push_records(records)`, which merges each record (`word` by the rules above, any other kind by later `updatedAt`, a tie keeps the stored copy) and returns the stored result. On the wire a record is `{ kind, key, data, updatedAt, deleted }`. `delete_account()` removes the reader and their records. `supabase/tests/run.sh` runs the SQL tests against a throwaway local Postgres; run it as a non-root user.
