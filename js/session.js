// Tur (oturum) kurucu. Saf fonksiyonlar.
//
// Bir tur üç şeyi dengeler:
//   1. Vadesi gelen tekrarlar her zaman önce gelir (uzun süreli hafızayı kuran kısım).
//   2. Günlük sınır dolmadıysa birkaç yeni kart eklenir (yenilik dikkati canlı tutar).
//   3. Tur, büyük olasılıkla bilinen bir kartla açılır: ilk soruda başarı, paniği başlamadan keser.

import { isDue } from './srs.js';

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Bir dersin sıradaki kartları içinde kaç kart ileriye bakılacağı (yaklaşık bir konu). */
const LOOKAHEAD = 8;

/**
 * Yeni kartları seçer. İki kural:
 *   - Dersler arasında sırayla dolaşır: aynı dersten yığılma olmaz (interleaving).
 *   - Her dersin sıradaki birkaç kartı içinden, bu turda en az kullanılmış soru türünü alır.
 *     Müfredat sırası biraz esner, karşılığında tur "hep çoktan seçmeli" olmaz.
 */
function pickNew(items, limit) {
  const groups = new Map();
  for (const it of items) {
    if (!groups.has(it.subjectId)) groups.set(it.subjectId, []);
    groups.get(it.subjectId).push(it);
  }
  const queues = [...groups.values()];
  const used = new Map();
  const uses = (it) => used.get(it.type) ?? 0;
  const out = [];
  while (out.length < limit && queues.some((q) => q.length)) {
    for (const q of queues) {
      if (!q.length || out.length >= limit) continue;
      let best = 0;
      for (let i = 1; i < Math.min(LOOKAHEAD, q.length); i++) if (uses(q[i]) < uses(q[best])) best = i;
      const [item] = q.splice(best, 1);
      used.set(item.type, uses(item) + 1);
      out.push(item);
    }
  }
  return out;
}

/** Aynı konudan iki kart arka arkaya gelmesin diye en iyi çabayla yeniden dizer. */
function spreadTopics(entries) {
  const out = [];
  const pool = entries.slice();
  while (pool.length) {
    const prev = out[out.length - 1];
    let idx = pool.findIndex((e) => !prev || e.item.topicId !== prev.item.topicId);
    if (idx === -1) idx = 0;
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

/**
 * @param {object} p
 * @param {Array}  p.items       açık konulardaki tüm maddeler, müfredat sırasıyla ({id, topicId, subjectId, ...})
 * @param {object} p.cards       id → kart durumu
 * @param {number} p.today       dayNumber()
 * @param {number} p.size        turdaki kart sayısı
 * @param {number} p.newBudget   bugün daha kaç yeni kart gösterilebilir
 * @param {Function} [p.rng]     0..1 rastgele sayı üreteci (test için)
 * @returns {Array<{item: object, kind: 'review'|'new'|'practice'}>}
 */
export function buildSession({ items, cards, today, size, newBudget, rng = Math.random }) {
  const due = items
    .filter((it) => isDue(cards[it.id], today))
    .sort((a, b) => cards[a.id].due - cards[b.id].due || cards[a.id].stage - cards[b.id].stage);
  const fresh = items.filter((it) => !cards[it.id] || cards[it.id].seen === 0);

  // Tekrar çok birikmiş olsa bile iki yer yeniye ayrılır; yoksa tur "hep aynı şeyler" hissi verir.
  const reservedNew = Math.min(2, newBudget, fresh.length);
  const reviews = due.slice(0, Math.max(0, size - reservedNew));
  const news = pickNew(fresh, Math.min(newBudget, size - reviews.length));

  let picked = [
    ...reviews.map((item) => ({ item, kind: 'review' })),
    ...news.map((item) => ({ item, kind: 'new' })),
  ];

  // Ne tekrar ne yeni kart kaldıysa: en zayıf kartlarla serbest alıştırma (zamanlamayı etkilemez).
  if (picked.length === 0) {
    const weakest = items
      .filter((it) => cards[it.id]?.seen > 0)
      .sort((a, b) => cards[a.id].stage - cards[b.id].stage || cards[b.id].lapses - cards[a.id].lapses);
    return spreadTopics(shuffle(weakest.slice(0, size), rng).map((item) => ({ item, kind: 'practice' })));
  }

  // Isınma: en yüksek aşamadaki tekrar kartı başa alınır.
  let warmup = null;
  const reviewEntries = picked.filter((e) => e.kind === 'review');
  if (reviewEntries.length > 1) {
    warmup = reviewEntries.reduce((best, e) => (cards[e.item.id].stage > cards[best.item.id].stage ? e : best));
    picked = picked.filter((e) => e !== warmup);
  }
  const rest = spreadTopics(shuffle(picked, rng));
  return warmup ? [warmup, ...rest] : rest;
}

/** Sınav provası: yalnızca daha önce görülmüş kartlardan, karışık. Hiç görülmemiş konu sorulmaz. */
export function buildRehearsal({ items, cards, size, rng = Math.random }) {
  const seen = items.filter((it) => cards[it.id]?.seen > 0);
  return spreadTopics(shuffle(seen, rng).slice(0, size).map((item) => ({ item, kind: 'practice' })));
}

/**
 * Yanlış cevaplanan kartın aynı turda nereye geri konacağı: birkaç kart sonrası.
 * Hemen ardından sormak kısa süreli hafızayı ölçer; araya başka kart girince gerçek hatırlama gerekir.
 */
export function requeueIndex(currentIndex, queueLength, gap = 3) {
  return Math.min(queueLength, currentIndex + 1 + gap);
}
