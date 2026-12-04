import test from 'node:test';
import assert from 'node:assert/strict';

import { INTERVALS, LONG_TERM_STAGE, MAX_STAGE, dayNumber, forecast, lapseStage, review, stageProvenBy, topicGrowth } from '../js/srs.js';
import { buildRehearsal, buildSession, requeueIndex } from '../js/session.js';
import { clozeHint, clozeMatches, normalize } from '../js/check.js';

// Belirlenimli sözde-rastgele üreteç (mulberry32): testler her koşuda aynı sırayı görür.
function seeded(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mkItems = (n, subjectId = 's', topicId = 't') =>
  Array.from({ length: n }, (_, i) => ({ id: `${subjectId}-${topicId}-${i}`, subjectId, topicId: `${subjectId}-${topicId}` }));

// ---------- srs ----------

test('her doğru hatırlama aralığı açar: 1, 3, 7, 16, 35, 90 gün', () => {
  let card;
  let day = 100;
  const gaps = [];
  for (let i = 0; i < MAX_STAGE; i++) {
    card = review(card, 'good', day);
    gaps.push(card.due - day);
    day = card.due;
  }
  assert.deepEqual(gaps, INTERVALS.slice(1));
  assert.equal(card.stage, MAX_STAGE);
});

test('7 günlük aradan sonra hatırlanan kart uzun süreli sayılır', () => {
  let card = review(undefined, 'good', 0); // stage 1, 1 gün sonra
  card = review(card, 'good', 1); // stage 2, 3 gün sonra
  card = review(card, 'good', 4); // stage 3, 7 gün sonra
  assert.ok(card.stage < LONG_TERM_STAGE);
  card = review(card, 'good', 11);
  assert.equal(card.stage, LONG_TERM_STAGE);
  assert.equal(card.gap, 7);
});

test('vadesinden önce doğru cevap aralığı uzatmaz (aynı gün ezber işe yaramaz)', () => {
  const first = review(undefined, 'good', 10);
  const crammed = review(review(first, 'good', 10), 'good', 10);
  assert.equal(crammed.stage, first.stage);
  assert.equal(crammed.due, first.due);
  assert.equal(crammed.seen, 3);
});

test('yanlış cevap: kart ertesi gün gelir, aşama lapseStage kadar düşer', () => {
  let card = { stage: 4, due: 50, seen: 5, correct: 5, lapses: 0, last: 34, gap: 16 };
  card = review(card, 'again', 50);
  assert.equal(card.due, 51);
  assert.equal(card.stage, lapseStage(4));
  assert.equal(card.lapses, 1);
});

test('lapseStage sözleşmesi: 0..stage aralığında kalır', () => {
  for (let s = 1; s <= MAX_STAGE; s++) {
    const next = lapseStage(s);
    assert.ok(Number.isInteger(next) && next >= 0 && next <= s, `lapseStage(${s}) = ${next}`);
  }
});

test('yeni kartta ilk yanlış "unutma" sayılmaz', () => {
  const card = review(undefined, 'again', 5);
  assert.equal(card.lapses, 0);
  assert.equal(card.stage, 0);
  assert.equal(card.due, 6);
});

test('ipucuyla doğru: aşama artmaz ama kart yeniden planlanır', () => {
  const before = { stage: 2, due: 20, seen: 2, correct: 2, lapses: 0, last: 17, gap: 1 };
  const after = review(before, 'hinted', 20);
  assert.equal(after.stage, 2);
  assert.equal(after.due, 20 + INTERVALS[2]);
});

test('review girdiyi değiştirmez', () => {
  const before = Object.freeze({ stage: 1, due: 3, seen: 1, correct: 1, lapses: 0, last: 2, gap: 0 });
  assert.doesNotThrow(() => review(before, 'good', 3));
});

test('dayNumber: 04:00 öncesi önceki güne aittir', () => {
  const lateNight = new Date(2026, 11, 5, 1, 30);
  const sameEvening = new Date(2026, 11, 4, 22, 0);
  const nextMorning = new Date(2026, 11, 5, 8, 0);
  assert.equal(dayNumber(lateNight), dayNumber(sameEvening));
  assert.equal(dayNumber(nextMorning), dayNumber(sameEvening) + 1);
});

test('topicGrowth: görülmemiş konu tohumdur, tamamı yerleşmiş konu çiçek açar', () => {
  const ids = ['a', 'b'];
  assert.equal(topicGrowth(ids, {}).plant, 0);
  const full = { a: { stage: 6, seen: 9 }, b: { stage: 5, seen: 8 } };
  const g = topicGrowth(ids, full);
  assert.equal(g.plant, 5);
  assert.equal(g.mastery, 100);
  assert.equal(g.longTerm, 2);
});

test('forecast: gecikenler bugüne yazılır', () => {
  const cards = { a: { seen: 1, due: 8 }, b: { seen: 1, due: 10 }, c: { seen: 1, due: 12 }, d: { seen: 0, due: 0 } };
  assert.deepEqual(forecast(cards, 10, 3), [2, 0, 1]);
});

// ---------- session ----------

test('ilk gün: tur yalnızca yeni kartlardan oluşur ve günlük sınırı aşmaz', () => {
  const s = buildSession({ items: mkItems(30), cards: {}, today: 1, size: 8, newBudget: 5, rng: seeded(1) });
  assert.equal(s.length, 5);
  assert.ok(s.every((e) => e.kind === 'new'));
});

test('vadesi gelen tekrarlar önceliklidir ama iki yer yeniye ayrılır', () => {
  const items = mkItems(30);
  const cards = {};
  for (const it of items.slice(0, 20)) cards[it.id] = { stage: 1, due: 5, seen: 1, correct: 1, lapses: 0 };
  const s = buildSession({ items, cards, today: 5, size: 8, newBudget: 10, rng: seeded(2) });
  assert.equal(s.length, 8);
  assert.equal(s.filter((e) => e.kind === 'review').length, 6);
  assert.equal(s.filter((e) => e.kind === 'new').length, 2);
});

test('tur en yüksek aşamadaki tekrar kartıyla açılır (ısınma)', () => {
  const items = mkItems(6);
  const cards = {};
  items.forEach((it, i) => (cards[it.id] = { stage: i + 1, due: 5, seen: 3, correct: 3, lapses: 0 }));
  const s = buildSession({ items, cards, today: 5, size: 6, newBudget: 0, rng: seeded(3) });
  assert.equal(s[0].item.id, items[5].id);
});

test('yeni kartlar dersler arasında dönüşümlü seçilir', () => {
  const items = [...mkItems(10, 'bio'), ...mkItems(10, 'psy'), ...mkItems(10, 'bm')];
  const s = buildSession({ items, cards: {}, today: 1, size: 6, newBudget: 6, rng: seeded(4) });
  const perSubject = {};
  for (const e of s) perSubject[e.item.subjectId] = (perSubject[e.item.subjectId] || 0) + 1;
  assert.deepEqual(perSubject, { bio: 2, psy: 2, bm: 2 });
});

test('yapılacak bir şey kalmadıysa en zayıf kartlarla serbest alıştırma', () => {
  const items = mkItems(5);
  const cards = {};
  items.forEach((it, i) => (cards[it.id] = { stage: i, due: 99, seen: 1, correct: 1, lapses: 0 }));
  const s = buildSession({ items, cards, today: 5, size: 3, newBudget: 0, rng: seeded(5) });
  assert.equal(s.length, 3);
  assert.ok(s.every((e) => e.kind === 'practice'));
  assert.deepEqual(s.map((e) => e.item.id).sort(), items.slice(0, 3).map((i) => i.id));
});

test('hiç kart yoksa tur boştur', () => {
  assert.deepEqual(buildSession({ items: [], cards: {}, today: 1, size: 8, newBudget: 8 }), []);
});

test('sınav provası hiç görülmemiş kart sormaz', () => {
  const items = mkItems(10);
  const cards = { [items[0].id]: { seen: 1 }, [items[1].id]: { seen: 2 } };
  const s = buildRehearsal({ items, cards, size: 10, rng: seeded(6) });
  assert.equal(s.length, 2);
});

test('requeueIndex: yanlış kart birkaç kart sonraya, en fazla sıranın sonuna konur', () => {
  assert.equal(requeueIndex(0, 8), 4);
  assert.equal(requeueIndex(6, 8), 8);
});

// ---------- check ----------

test('cloze: büyük/küçük harf, artikel ve tek harflik yazım hatası affedilir', () => {
  assert.ok(clozeMatches('  Hydrogen ', ['hydrogen']));
  assert.ok(clozeMatches('the mitochondria', ['mitochondrion', 'mitochondria']));
  assert.ok(clozeMatches('glycolisis', ['glycolysis']));
});

test('cloze: zıt anlamlı benzer terimler birbirinin yerine kabul edilmez', () => {
  assert.ok(!clozeMatches('hypertonic', ['hypotonic']));
  assert.ok(!clozeMatches('exocytosis', ['endocytosis']));
  assert.ok(!clozeMatches('efferent', ['afferent']));
  assert.ok(!clozeMatches('meiosis', ['mitosis']));
  assert.ok(!clozeMatches('adhesion', ['cohesion']));
});

test('cloze: sayılarda tam eşleşme, virgül/nokta farkı önemsiz', () => {
  assert.ok(clozeMatches('0,5', ['0.5', '1/2']));
  assert.ok(clozeMatches('1/2', ['0.5', '1/2']));
  assert.ok(!clozeMatches('0.6', ['0.5']));
  assert.ok(!clozeMatches('', ['0']));
});

test('normalize ve ipucu', () => {
  assert.equal(normalize('İyon-Kanalı!'), 'iyon-kanali');
  assert.equal(clozeHint('active site'), 'a _ _ _ _ _   _ _ _ _');
});

test('yeni kartlarda soru türleri çeşitlenir (hep çoktan seçmeli gelmez)', () => {
  const types = ['mcq', 'mcq', 'mcq', 'tf', 'cloze', 'cloze', 'match', 'order'];
  const items = ['bio', 'psy'].flatMap((s) => types.map((type, i) => ({ id: `${s}-${i}`, subjectId: s, topicId: `${s}-t`, type })));
  const s = buildSession({ items, cards: {}, today: 1, size: 8, newBudget: 8, rng: seeded(7) });
  const kinds = new Set(s.map((e) => e.item.type));
  assert.ok(kinds.size >= 4, `yalnızca ${[...kinds]} geldi`);
});

test('geç ama doğru hatırlama, kanıtladığı aralık kadar ilerler', () => {
  assert.deepEqual([0, 1, 2, 3, 6, 7, 10, 16, 200].map(stageProvenBy), [1, 2, 2, 3, 3, 4, 4, 5, MAX_STAGE]);
  let card = review(undefined, 'good', 0); // stage 1, ertesi gün planlı
  card = review(card, 'good', 10); // 9 gün geç geldi ve hatırlandı
  assert.equal(card.stage, LONG_TERM_STAGE);
  assert.equal(card.due, 10 + INTERVALS[LONG_TERM_STAGE]);
});

test('zamanında yapılan tekrar yine tek basamak ilerler', () => {
  let card = review(undefined, 'good', 0);
  card = review(card, 'good', 1);
  assert.equal(card.stage, 2);
});
