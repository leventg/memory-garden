# Content format

Every subject is listed in `content/index.json` (the catalog). A subject may have a question pack,
`content/<subject>.json`. A subject without a pack can still be chosen in the app; students study it with
their own cards.

All questions must be **original**, written against the publicly available syllabus topic names.
Never copy or paraphrase past papers, markschemes, question banks or textbooks. Pull requests that do are closed.

Run `npm run validate` after every change. It checks everything on this page.

## Catalog entry

```json
{ "id": "chem", "group": "g4", "name": "Chemistry", "emoji": "⚗️", "flower": 6, "levels": ["SL", "HL"], "pack": "chem.json" }
```

| Field | Meaning |
|---|---|
| `id` | Lowercase letters, digits and `-`. Never change it after release. |
| `group` | One of the ids in `groups` (`g1`–`g6`, `core`). |
| `name` | The official subject name, in English. |
| `flower` | 0–7: which flower this subject grows in the garden (see `js/plants.js`). |
| `levels` | `["SL", "HL"]`, `["SL"]`, or `[]` if the subject has no levels. |
| `pack` | File name of the question pack. Leave it out if there is none yet. |

## Pack file

```json
{
  "id": "chem",
  "name": "Chemistry",
  "emoji": "⚗️",
  "topics": [
    { "id": "chem-s1-1", "name": "S1.1 Introduction to the particulate nature of matter", "items": [] }
  ]
}
```

- `id` is the same as in the catalog.
- Each topic `id` starts with `<subject id>-`. Each item `id` starts with `<topic id>-` (for example `chem-s1-1-03`).
- Topics appear in the app in file order. Put them in the order the syllabus teaches them.
- Add `"hl": true` to a topic or an item that only HL students study. SL students never see it.

**Ids are permanent.** A student's progress is stored against the item id. To retire a question, delete it;
to change what a question asks, give it a new id. Fixing a typo or improving an explanation keeps the id.

## Item types

Fields every item has:

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | See above. |
| `type` | yes | `mcq`, `tf`, `cloze`, `match` or `order`. |
| `q` | yes | The question or instruction. At most 240 characters. |
| `explain` | yes | One or two sentences saying *why* the answer is right. At most 280 characters. |
| `explainTr` | no | The same explanation in Turkish, shown under the English one when the app language is Turkish. Other languages follow the same pattern (`explainEs`, `explainFr`, …). |
| `hl` | no | `true` if only HL students study this. |

### `mcq`: multiple choice

```json
{ "id": "bio-a1-1-01", "type": "mcq",
  "q": "Which property of water allows it to move up xylem vessels against gravity?",
  "choices": ["Cohesion between water molecules", "High specific heat capacity", "Low viscosity", "Transparency"],
  "answer": 0,
  "explain": "Hydrogen bonds hold water molecules together, so the column of water is pulled up as one." }
```

Exactly four different choices. `answer` is the index (0–3) of the correct one. The app shuffles the choices,
so do not write choices that depend on position ("all of the above", "both A and B").

### `tf`: true or false

```json
{ "id": "…", "type": "tf", "q": "Hydrogen bonds form within a single water molecule.", "answer": false, "explain": "…" }
```

### `cloze`: fill in the blank, typed

```json
{ "id": "…", "type": "cloze",
  "q": "Water molecules stick to each other through ___ bonds.",
  "answers": ["hydrogen", "H"],
  "explain": "…" }
```

`q` contains exactly one `___`. `answers[0]` is the answer shown to the student; the rest are accepted
alternatives (plural forms, other spellings, `0.5` and `1/2`). Keep answers to one to three words or a number.
The app ignores case and accents, forgives one wrong letter in words of six letters or more, and requires an
exact match for anything containing a digit.

### `match`: pair the tiles

```json
{ "id": "…", "type": "match", "q": "Match each term to its meaning.",
  "pairs": [["Cohesion", "Water molecules attract each other"], ["Adhesion", "Water is attracted to other polar surfaces"]],
  "explain": "…" }
```

Four or five pairs. No repeats on either side. At most 60 characters per tile.

### `order`: put the steps in sequence

```json
{ "id": "…", "type": "order", "q": "Put the stages of mitosis in order.",
  "items": ["Prophase", "Metaphase", "Anaphase", "Telophase"],
  "explain": "…" }
```

Write `items` in the **correct** order (four to six, at most 60 characters each). The app shuffles them.

## Writing good items

- One fact or idea per item. No long case studies.
- Short stems. No trick questions and no negative stems ("Which is NOT…").
- Distractors should be the mistakes students really make, and only one choice may be defensible.
- The explanation says why, in plain words. It does not just repeat the answer.
- Within a topic, go from basic recall to slightly harder application.
- Mix the types. A topic of eight items works well as three `mcq`, one `tf`, two `cloze`, one `match`, one `order`.
- No LaTeX. Use Unicode for maths and chemistry: `x²`, `√`, `π`, `≤`, `Σ`, `→`, `×`, `CO₂`, `½`.
- If you are not sure a fact is right, leave the item out. A wrong answer key teaches a wrong fact.
