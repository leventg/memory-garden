import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { activeItems, indexContent } from '../js/content.js';
import { LANGS, setLang, stringKeys, t } from '../js/i18n.js';
import { buildICS } from '../js/ics.js';
import { plantSVG } from '../js/plants.js';
import * as store from '../js/store.js';
import { validateSubject } from '../tools/validate-content.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJSON = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

// ---------- store ----------

test('recordAnswer: yeni kart günlük sayaca ve puana işlenir, girdi değişmez', () => {
  const s0 = Object.freeze(store.defaultState());
  const { state, gained } = store.recordAnswer(s0, 'x', 'good', 'new', 100);
  assert.equal(gained, 10);
  assert.equal(state.xp, 10);
  assert.deepEqual({ ...state.days[100] }, { answered: 1, correct: 1, fresh: 1, xp: 10, sessions: 0, rev: 0, revOk: 0, long: 0, longOk: 0 });
  assert.equal(state.cards.x.stage, 1);
  assert.deepEqual(s0.cards, {});
});

test('recordAnswer: bir hafta sonraki tekrar "uzun aralık" istatistiğine yazılır', () => {
  let s = store.recordAnswer(store.defaultState(), 'x', 'good', 'new', 100).state;
  s = store.recordAnswer(s, 'x', 'good', 'review', 108).state;
  assert.equal(s.days[108].rev, 1);
  assert.equal(s.days[108].long, 1);
  assert.equal(s.days[108].longOk, 1);
  assert.equal(store.totals(s).answered, 2);
});

test('yanlış cevap da puan kazandırır; vadesinden önce tekrar alıştırma puanı alır', () => {
  let s = store.recordAnswer(store.defaultState(), 'x', 'again', 'new', 100);
  assert.equal(s.gained, 2);
  s = store.recordAnswer(store.recordAnswer(store.defaultState(), 'y', 'good', 'new', 100).state, 'y', 'good', 'review', 100);
  assert.equal(s.gained, 4);
});

test('newBudget günlük sınırdan bugün görülen yeni kartları düşer', () => {
  let s = store.defaultState();
  assert.equal(store.newBudget(s, 5), 12);
  s = store.recordAnswer(s, 'a', 'good', 'new', 5).state;
  assert.equal(store.newBudget(s, 5), 11);
  assert.equal(store.newBudget(s, 6), 12);
});

test('levelOf: seviye puanın kareköküyle artar', () => {
  assert.equal(store.levelOf(0).level, 1);
  assert.equal(store.levelOf(59).level, 1);
  assert.equal(store.levelOf(60).level, 2);
  assert.deepEqual(store.levelOf(240), { level: 3, into: 0, span: 300 });
});

test('weekDots: haftanın oynanan günleri', () => {
  const s = store.recordAnswer(store.defaultState(), 'a', 'good', 'new', 103).state;
  assert.deepEqual(store.weekDots(s, 104, 3), [false, false, true, false, false, false, false]);
});

test('yedek: dışa aktarılan durum içe aktarılabilir; yabancı dosya reddedilir', () => {
  const s = store.recordAnswer(store.defaultState(), 'a', 'good', 'new', 1).state;
  assert.deepEqual(store.importState(store.exportState(s)).cards, s.cards);
  assert.throws(() => store.importState('{"hello":1}'));
  assert.throws(() => store.importState('not json'));
});

test('load: bozuk kayıt varsayılan duruma düşer, eksik ayarlar tamamlanır', () => {
  const mem = (value) => ({ getItem: () => value, setItem() {} });
  assert.equal(store.load(mem('{oops')).onboarded, false);
  const partial = store.load(mem(JSON.stringify({ xp: 5, settings: { sessionSize: 5 } })));
  assert.equal(partial.xp, 5);
  assert.equal(partial.settings.sessionSize, 5);
  assert.equal(partial.settings.newPerDay, 12);
});

// ---------- içerik ----------

const catalog = {
  groups: [],
  subjects: [
    { id: 'bio', name: 'Biology', emoji: '🧬', flower: 0, levels: ['SL', 'HL'], pack: 'bio.json' },
    { id: 'phys', name: 'Physics', emoji: '🔭', flower: 5, levels: ['SL', 'HL'] },
  ],
};
const packs = new Map([
  [
    'bio',
    {
      topics: [
        { id: 'bio-a', name: 'A', items: [{ id: 'bio-a-01', type: 'tf' }, { id: 'bio-a-02', type: 'tf', hl: true }] },
        { id: 'bio-b', name: 'B (HL)', hl: true, items: [{ id: 'bio-b-01', type: 'tf' }] },
      ],
    },
  ],
]);

test('indexContent: yalnızca seçili dersler; SL öğrencisi HL maddelerini görmez', () => {
  const base = store.defaultState();
  const hl = indexContent({ catalog, packs, state: { ...base, subjects: { bio: { level: 'HL' } } } });
  assert.deepEqual(hl.subjects.map((s) => s.id), ['bio']);
  assert.equal(hl.order.length, 3);
  const sl = indexContent({ catalog, packs, state: { ...base, subjects: { bio: { level: 'SL' } } } });
  assert.deepEqual(sl.order.map((i) => i.id), ['bio-a-01']);
});

test('indexContent: paketi olmayan ders ve kullanıcı dersi kendi desteleriyle çalışır', () => {
  const state = {
    ...store.defaultState(),
    subjects: { phys: { level: 'SL' }, 'u-1': { level: 'HL' } },
    customSubjects: [{ id: 'u-1', name: 'Tarih', emoji: '🌼', flower: 1 }, { id: 'u-2', name: 'Kapalı', emoji: '🌼', flower: 2 }],
    decks: [
      { id: 'd-1', subjectId: 'phys', name: 'Kartlarım', cards: [{ id: 'c-1', front: 'F = ?', back: 'ma' }] },
      { id: 'd-2', subjectId: 'u-1', name: 'Boş', cards: [] },
    ],
  };
  const content = indexContent({ catalog, packs, state });
  assert.deepEqual(content.subjects.map((s) => s.id), ['phys', 'u-1']);
  assert.equal(content.subjects[0].hasPack, false);
  assert.deepEqual(content.items.get('c-1'), { id: 'c-1', type: 'flash', q: 'F = ?', a: 'ma', topicId: 'd-1', subjectId: 'phys' });
  // içinde kart olan deste kendiliğinden açıktır; boş deste ve kilitli konu soru vermez
  assert.deepEqual(activeItems(content, {}).map((i) => i.id), ['c-1']);
});

test('katalog: kimlikler benzersiz, her paket dosyası var ve şemaya uyuyor', () => {
  const index = readJSON('content/index.json');
  const ids = index.subjects.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  const groups = new Set(index.groups.map((g) => g.id));
  const seen = new Set();
  for (const s of index.subjects) {
    assert.ok(groups.has(s.group), `${s.id}: bilinmeyen grup ${s.group}`);
    if (!s.pack) continue;
    const pack = readJSON(`content/${s.pack}`);
    assert.equal(pack.id, s.id, `${s.pack}: paket kimliği katalogla aynı olmalı`);
    assert.deepEqual(validateSubject(pack, seen), []);
  }
});

// ---------- i18n ----------

test('i18n: her dilde aynı anahtarlar var', () => {
  const en = stringKeys('en').sort();
  for (const lang of LANGS) assert.deepEqual(stringKeys(lang).sort(), en, `${lang} eksik/fazla anahtar içeriyor`);
});

test('i18n: kodda kullanılan her anahtar tanımlı, tanımlı her anahtar kullanılıyor', () => {
  const src = readdirSync(join(ROOT, 'js'))
    .filter((f) => f !== 'i18n.js')
    .map((f) => readFileSync(join(ROOT, 'js', f), 'utf8'))
    .join('\n');
  const defined = new Set(stringKeys('en'));
  const used = new Set([...src.matchAll(/\bt\(\s*'([\w.]+)'/g)].map((m) => m[1]));
  for (const m of src.matchAll(/'((?:welcome|reh)\.p\d)'/g)) used.add(m[1]); // listeden map ile çağrılanlar
  const dynamic = ['nav.', 'group.', 'stage.', 'stageHint.']; // t(`nav.${tab}`) gibi
  for (const key of used) assert.ok(defined.has(key), `tanımsız anahtar: ${key}`);
  for (const key of defined) {
    assert.ok(used.has(key) || dynamic.some((p) => key.startsWith(p)), `kullanılmayan anahtar: ${key}`);
  }
});

test('i18n: değişken yerleştirme ve dil seçimi', () => {
  assert.equal(setLang('tr'), 'tr');
  assert.equal(t('home.level', { n: 3 }), 'Seviye 3');
  assert.equal(setLang('xx'), 'en');
  assert.equal(t('home.level', { n: 3 }), 'Level 3');
  assert.equal(t('no.such.key'), 'no.such.key');
});

// ---------- diğer ----------

test('takvim hatırlatması: her gün yinelenen, yerel saatli, alarmlı etkinlik', () => {
  const ics = buildICS({ time: '19:30', url: 'https://example.org/app/', now: new Date(2026, 11, 4, 10, 0) });
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.includes('DTSTART:20261204T193000\r\n'));
  assert.ok(ics.includes('RRULE:FREQ=DAILY\r\n'));
  assert.ok(ics.includes('BEGIN:VALARM'));
  assert.ok(ics.includes('URL:https://example.org/app/'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});

test('bitki çizici: her aşama ve her çiçek için geçerli SVG üretir', () => {
  for (let stage = 0; stage <= 5; stage++) {
    for (let flower = 0; flower < 9; flower++) {
      const out = plantSVG(stage, flower);
      assert.ok(out.startsWith('<svg') && out.endsWith('</svg>'));
      assert.ok(!out.includes('NaN') && !out.includes('undefined'));
    }
  }
});

test('service worker: önbellek listesindeki her dosya var; her js modülü listede', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const listed = [...sw.matchAll(/'([\w./-]+\.(?:html|js|css|json|svg|png|woff2|webmanifest))'/g)].map((m) => m[1]);
  for (const f of listed) assert.doesNotThrow(() => readFileSync(join(ROOT, f)), `eksik dosya: ${f}`);
  for (const f of readdirSync(join(ROOT, 'js'))) assert.ok(listed.includes(`js/${f}`), `sw.js listesinde yok: js/${f}`);
});

test('i18n: İngilizcede tekil/çoğul ayrımı', () => {
  setLang('en');
  assert.equal(t('home.dueTitle', { n: 1 }), '1 card needs watering today');
  assert.equal(t('home.dueTitle', { n: 4 }), '4 cards need watering today');
  setLang('tr');
  assert.equal(t('home.dueTitle', { n: 1 }), 'Bugün 1 kart sulanmayı bekliyor');
});
