# Learnbefore for the web

A quiet reading companion in the browser. The reader adds a book in a foreign language, and the app picks the words worth knowing in each chapter and shows them as cards before the chapter is read. Terms shared with the iPhone app mean the same thing there; the iPhone repository's GLOSSARY.md is the source of truth for them.

## Language

### Reader

**Reader**:
The person preparing to read a book. In code, also what a pick needs from them: their last book language, comfort levels and known words.
_Avoid_: user, learner, account

**Book language**:
The language a book is written in. Detected from its text when it is added, never chosen in Settings.
_Avoid_: target language, locale

**Comfort level**:
How easy a book language feels to the reader: I get by, I'm comfortable, or Almost fluent. Kept per book language; every language starts at I'm comfortable. Shown in Settings under "Reading level".
_Avoid_: level, proficiency, CEFR level

**Account**:
The optional sign-in that syncs Your words, books and comfort levels between devices. Nothing needs it.
_Avoid_: profile, login, user

### Books

**Book**:
A text the reader added, with its title, book language, comfort level and chapters of picked words. Its text stays in this browser; only its picked words sync.
_Avoid_: document, file, upload, reading

**Chapter**:
One part of a book that words are picked from. Long chapters are split into parts of about 4,000 words.
_Avoid_: section, page

**Books**:
The list of the reader's books, the app's home screen.
_Avoid_: library, shelf, collection

**Add a book**:
Reading a file or pasted text, detecting its book language and picking words in every chapter. A book with nothing to learn is still added.
_Avoid_: import, upload, prepare

**Picked words**:
A book's words as its pick chose them: lemma, surface form and part of speech per chapter, in reading order. Only these sync; each device makes the cards from its own lexicon.
_Avoid_: wire cards, word list

**Read as**:
Picking a book's words again in another book language when detection got it wrong. The book keeps its old words until the new pick is saved.
_Avoid_: reread, re-pick, switch language

### Words

**Word**:
Something the app can teach: a single lemma.
_Avoid_: term, vocab item, token

**Lemma**:
The base form a word is stored and counted under, such as _trudge_ for _trudged_.
_Avoid_: root, stem, headword

**Surface form**:
A word exactly as it appears in the book.
_Avoid_: token, inflection, raw word

**Lexicon**:
The offline word book for a book language, shared with the iPhone app. It holds each lemma's forms, senses and levels.
_Avoid_: dictionary, vocabulary, database

**Pick**:
Choosing the words of each chapter worth learning, in reading order, skipping known words and words picked in earlier chapters.
_Avoid_: extraction, selection, suggestions

### Senses

**Sense**:
One distinct meaning of a word, with its part of speech, meaning and example. A card shows one sense and up to two other senses.
_Avoid_: explanation, definition, translation

**Meaning**:
The one-sentence definition of a sense.
_Avoid_: definition, explanation, gloss

**Example**:
A sentence that shows a sense in use. It comes from the lexicon, never from the reader's book.
_Avoid_: quote, usage

**Other senses**:
The quiet "or" lines under a card's meaning. Choosing one shows it as the card's sense.
_Avoid_: also, alternatives, more meanings

### Cards

**Card**:
One picked word: its sound, its sense and an example.
_Avoid_: flashcard, slide

**Learning session**:
Paging through up to twenty cards, unseen words first, from "Learn the next words" or a chapter.
_Avoid_: lesson, quiz, deck

**Peek**:
The popover that shows a word's card without leaving the book page, opened with a long press or right click.
_Avoid_: tooltip, preview

### Your words

**Your words**:
Every word whose card the reader has read, or that they said they know, one per lemma and book language.
_Avoid_: dictionary, vocabulary, saved words

**Collected word**:
One word in Your words, with its word state, box and review dates.
_Avoid_: word record, entry, saved word

**Word state**:
Where a collected word stands: Seen or Known.
_Avoid_: learned, new, progress

**Seen**:
A collected word whose card has been read at least once.
_Avoid_: learned, studied, got it

**Known**:
A collected word the reader says they know. It is never picked again. Removing a book never removes it.
_Avoid_: mastered, dismissed, ignored

**Review**:
A learning session of five to ten collected words in one language, most worth another look first, opened from Your words as "Worth another look". Tap to reveal a card's meaning.
_Avoid_: deck, practice, quiz

**Box**:
How well a seen word has held up in reviews; it sets the gap before the word is due again.
_Avoid_: level, stage, interval

**Due**:
A collected word whose gap since it was last shown has passed.
_Avoid_: overdue, scheduled

## Relationships

- A **Reader** has one **Comfort level** per **Book language**; each **Pick** uses the book's **Book language** and its **Comfort level**.
- **Add a book** and **Read as** both **Pick** every **Chapter** of a **Book**; **Read as** replaces the chapters only once the new pick is saved.
- A **Chapter** holds picked **Words** in reading order; each is shown as a **Card** with one **Sense** and its **Other senses**.
- Reading a **Card** makes its word a **Seen** **Collected word**; "I know this one" makes it **Known**.
- A **Review** picks **Due** words by their **Box**.
- With an **Account**, **Your words**, **Books** without their text, and **Comfort levels** sync with the iPhone app.

## Flagged ambiguities

- "Library" named both the book list screen and book storage, while on iPhone `Library` holds Your words. Resolved: the list and its storage are **Books** (`screens/Books`, `books/shelf`).
- "Meaning" named both a sense and its one-sentence definition. Resolved: the whole is a **Sense** (`CardSense`), **Meaning** is only the sentence.
- "Level" alone meant both the comfort level and a sense's CEFR level. Resolved: the reader's is **Comfort level** (`ComfortLevel`); CEFR stays a lexicon detail.
- "Word record" and "collected word" named the same stored word. Resolved: **Collected word** (`CollectedWord`); "record" is only the sync row (`SyncRecord`).
- "Reread" and "Read as" named the same action. Resolved: **Read as** (`readAs`).
- `WireChapter` and `WireCard` are the synced shape of **Picked words**; `Chapter` and `Card` are the cards made from them.
- Settings shows comfort levels under "Reading level"; that is UI copy for **Comfort level**, not a separate concept.
