# Contributing

Thank you for helping. The three most useful things, in order:

1. **Fix a mistake in a question.** A wrong answer key teaches a wrong fact, so these come first.
2. **Write a question pack** for a subject that has none.
3. **Translate the interface** into another language.

## Fix or add questions

1. Read [docs/CONTENT.md](docs/CONTENT.md). It is short and has an example of every question type.
2. Edit `content/<subject>.json`. For a new subject, create the file and add `"pack": "<file>.json"` to its
   entry in `content/index.json`.
3. Run `npm run validate` and `npm test`.
4. Open a pull request. Say which syllabus (subject, level, first assessment year) you wrote against.

Rules for content:

- **Original work only.** Do not copy or paraphrase past papers, markschemes, question banks or textbooks,
  and do not take material from sites that share them. Such pull requests are closed.
- **Be sure of your facts.** If you used AI to draft questions, check every one yourself and say so in the
  pull request. A teacher's review is very welcome; mention it if you had one.
- **Never change the id of a published question** unless you change what it asks. Progress is stored by id.
- Mark HL-only topics and items with `"hl": true`.

## Translate the interface

All interface text is in `js/i18n.js`. Copy the `en` block, change the language code and translate the values.
`npm test` fails if a language is missing a key. Text of the form `'one card|{n} cards'` holds a singular and a
plural; a language that does not need the distinction can give a single form.

Tone: speak to a student who is anxious about exams. Plain words, no exclamation marks, nothing that scolds.
A missed card is "not yet", never "wrong".

To translate question explanations, add an `explainXx` field (for example `explainEs`) next to `explain`.

## Change the code

- No build step and no dependencies. Plain ES modules that run in the browser as they are.
- Logic lives in pure functions (`js/srs.js`, `js/session.js`, `js/check.js`, `js/store.js`) with tests in
  `tests/`. Add a test with any change there.
- Before changing how cards are scheduled, read the table in the README. Each rule is there for a reason:
  no timers, no streak to lose, no red for mistakes, no credit for cramming.
- User text is always added to the page as text, never as HTML.
- If you add a file the app loads, add it to the list in `sw.js`. A test checks this.

## Report a problem

Open an issue. For a question, give its id (for example `bio-c1-2-08`) and say what is wrong.
