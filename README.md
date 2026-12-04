# Memory Garden · Hafıza Bahçesi

A calm study game for IB Diploma students. Every topic is a plant: it grows from seed to flower as the
material moves into long-term memory.

**Play it:** <https://leventg.github.io/memory-garden/>. On a phone, open that address and add it to the home
screen ([how](#put-it-on-a-phone)).

It is designed around students with ADHD who learn a topic, forget it within days and then panic in exams.
It is useful for anyone who wants to remember what they study.

**Türkçe özet:** IB Diploma öğrencileri için sakin bir çalışma oyunu. Kısa turlar, süre yok, puan kırma yok.
Unutulan kart ertesi gün yeniden gelir; hatırlandıkça aralık açılır (1, 3, 7, 16, 35, 90 gün). Arayüz Türkçe
ve İngilizce. Çalıştırmak için: `npm start`, sonra `http://localhost:8080`.

## How it works

- **Short rounds.** Eight cards by default, about five minutes. No timer, no lives, no points taken away.
- **Spaced repetition.** A card you remember comes back after 1, 3, 7, 16, 35 and then 90 days. A card you
  forget comes back later in the same round and again the next day.
- **Only what you have covered.** You choose your subjects and level, then switch on the topics your class has
  done. You never get a question from a topic you have not met.
- **Five kinds of question**, mixed within a round: multiple choice, true or false, fill in the blank, matching
  and ordering. You can also write your own cards for any subject.
- **"Not yet", never "wrong".** A missed card is shown in blue with the answer and a short explanation.
  Effort earns points too.
- **Progress you can trust.** The progress page shows how many cards you recalled after a gap of a week or
  more, which topics are in long-term memory, and what is coming up.
- **Exam rehearsal.** Ten questions from cards you have already seen, with the answers shown only at the end:
  exam conditions without a grade.
- **Works offline** and installs on a phone like an app. No account, no ads, no tracking. Progress stays on the
  device.

## Why it is built this way

| Problem | What the game does | Where |
|---|---|---|
| Material fades within days | Reviews are scheduled at widening gaps, just before forgetting | `js/srs.js` |
| Re-reading feels like learning but is not | Every card makes you recall the answer before you see it | `js/games.js` |
| Missed days pile up into guilt | No streak to lose. A late review that you still remember gets credit for the whole gap | `stageProvenBy` in `js/srs.js` |
| Cramming the night before | Answering a card again before it is due does not move it forward | `review` in `js/srs.js` |
| A first wrong answer triggers panic | Each round opens with the card you know best | `buildSession` in `js/session.js` |
| Long sessions lose attention | Small rounds, a daily limit on new cards, mixed subjects and question types | `js/session.js` |
| Exam conditions are frightening | Low-stakes rehearsal and a one-minute breathing break | `js/app.js` |

## Subjects

The catalog lists every IB Diploma subject. Four have a question pack so far (96 questions each):

| Subject | Topics covered |
|---|---|
| Biology (SL and HL) | Water, nucleic acids, carbohydrates and lipids, proteins, cell structure, membranes, organelles, enzymes, respiration, photosynthesis, DNA replication, cell division |
| Psychology | Biological, cognitive and sociocultural approaches; research methods |
| Business Management | Unit 1, topics 2.1 to 2.4, sources of finance, costs and revenues, the toolkit |
| Mathematics: Applications and Interpretation | Number and algebra, functions, trigonometry, statistics, probability, differentiation |

Every other subject works with your own cards today. **Packs for the remaining subjects are the most useful
contribution**: see [CONTRIBUTING.md](CONTRIBUTING.md).

The existing packs were drafted with the help of AI and spot-checked by hand. They have not been reviewed
question by question by a teacher. Corrections are welcome.

## Run it

You need Node.js (developed and tested on version 24). There are no dependencies to install.

```sh
npm start        # serves the app at http://localhost:8080
npm test         # unit tests
npm run validate # checks every question pack against docs/CONTENT.md
```

The service worker is off on `localhost` so that edits show up at once. Open `http://localhost:8080/?sw=1` to
test offline behaviour.

## Put it on a phone

The app is a static site, published at <https://leventg.github.io/memory-garden/>. To run your own copy, host
the repository folder on any HTTPS static host (GitHub Pages, Cloudflare Pages, Netlify). Then:

- **Android (Chrome):** open the site, then choose "Install app" or "Add to Home screen" from the menu.
- **iPhone and iPad (Safari):** open the site, tap Share, then "Add to Home Screen".

## Limits you should know about

- **No sync.** Progress lives in the browser's storage on one device. Settings has an export and import for
  moving it. Clearing the browser's site data deletes it.
- **No push notifications.** The app has no server and sends no notifications. Settings can add a daily
  reminder to the phone's own calendar instead.
- **Not in the app stores.** It installs from the browser. Wrapping it for the stores is possible later.

## Project layout

```
index.html, sw.js, manifest.webmanifest   app shell
css/app.css                               all styles
js/srs.js, session.js, check.js, store.js pure logic, unit-tested
js/app.js, games.js, plants.js            screens, question mini-games, plant drawing
js/i18n.js                                interface text (Turkish, English)
content/index.json                        subject catalog
content/<subject>.json                    question packs
tests/, tools/                            tests, validator, dev server, icon builder
```

Code comments are in Turkish; documentation is in English.

## Not affiliated with the IB

This project has not been developed, endorsed or supported by the International Baccalaureate Organization.
"International Baccalaureate" and "IB" are its trademarks. All questions are original and written against the
publicly available syllabus topic names. The project contains no past papers, markschemes or textbook material,
and does not accept any.

## Credits

Fonts: [Fraunces](https://github.com/undercasetype/Fraunces) and
[Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next), both under the
SIL Open Font License 1.1 (see `fonts/`).

## License

[MIT](LICENSE), for the code and the question packs alike. The fonts in `fonts/` keep their own licence, the
SIL Open Font License 1.1.
