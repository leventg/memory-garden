// Aralıklı tekrar zamanlayıcısı. Saf fonksiyonlar: DOM yok, saat yok (gün numarası dışarıdan verilir).
//
// Bir kartın "stage" değeri, kaç kez üst üste ve giderek açılan aralıklarla hatırlandığını gösterir.
// Her doğru hatırlama bir sonraki tekrarı daha uzağa iter: 1 → 3 → 7 → 16 → 35 → 90 gün.
// Unutma eğrisini yenen şey tekrarın kendisi değil, tekrarın *unutmaya yakın anda* yapılmasıdır.

/** Gün 04:00'te döner: gece yarısından sonra çalışan biri için "bugün" hâlâ aynı gündür. */
export const DAY_START_HOUR = 4;

/** INTERVALS[stage] = o aşamaya ulaşan kartın kaç gün sonra tekrar sorulacağı. */
export const INTERVALS = [0, 1, 3, 7, 16, 35, 90];
export const MAX_STAGE = INTERVALS.length - 1;

/** 7 günlük aradan sonra hatırlanan kart bu aşamaya gelir: "uzun süreli hafızada" sayılır. */
export const LONG_TERM_STAGE = 4;

/** Yerel takvim gününü tam sayı olarak verir (saat dilimi ve 04:00 gün başlangıcı hesaba katılır). */
export function dayNumber(date = new Date()) {
  const localMs = date.getTime() - date.getTimezoneOffset() * 60_000 - DAY_START_HOUR * 3_600_000;
  return Math.floor(localMs / 86_400_000);
}

export function newCard() {
  return { stage: 0, due: 0, seen: 0, correct: 0, lapses: 0, last: 0, gap: 0 };
}

/**
 * Daha önce öğrenilmiş bir kart unutulduğunda hangi aşamaya düşeceğini belirler.
 *
 * TODO(human): Bu karar oyunun "hissini" belirliyor, o yüzden size bırakıyorum.
 *   - `return 0`                      → klasik Leitner: kart baştan başlar. Hafıza için en güvenlisi,
 *                                        ama haftalarca büyüttüğü bitkinin tohuma dönmesi cesaret kırar.
 *   - `return Math.max(1, stage - 1)` → çok yumuşak: tek basamak geri. Moral yüksek, ama gerçekten
 *                                        unutulmuş kart fazla seyrek sorulabilir.
 *   - aşağıdaki varsayılan            → iki basamak geri: emek boşa gitmez, kart yine de sıklaşır.
 * Kart her durumda ertesi gün tekrar sorulur; bu fonksiyon yalnızca ondan sonraki aralığı etkiler.
 *
 * @param {number} stage unutulmadan önceki aşama (1..MAX_STAGE)
 * @returns {number} yeni aşama (0..stage)
 */
export function lapseStage(stage) {
  return Math.max(0, stage - 2);
}

/**
 * `gapDays` günlük aradan sonra hatırlamanın kanıtladığı aşama.
 * Kart planlanandan geç sorulup yine de hatırlandıysa, fiilen daha uzun bir aralığı geçmiştir:
 * 1 günlük kartı 10 gün sonra hatırlamak, 7 günlük tekrarı geçmekle aynı kanıttır.
 * Böylece gün kaçırmak cezalandırılmaz; geç ama doğru hatırlama hak ettiği krediyi alır.
 */
export function stageProvenBy(gapDays) {
  let stage = 0;
  while (stage < MAX_STAGE && INTERVALS[stage] <= gapDays) stage += 1;
  return stage;
}

/**
 * Bir cevabı karta işler ve yeni kart durumunu döndürür (girdi değiştirilmez).
 *
 * @param {object|undefined} card  mevcut durum (ilk kez görülüyorsa undefined)
 * @param {'good'|'hinted'|'again'} outcome  doğru / ipucuyla doğru / henüz değil
 * @param {number} today  dayNumber()
 */
export function review(card, outcome, today) {
  const c = { ...newCard(), ...card };
  const wasNew = c.seen === 0;
  // Vadesi gelmeden yapılan tekrar (serbest alıştırma, sınav provası): doğru cevap aralığı uzatmaz.
  // Aksi halde aynı gün beş kez çözmek kartı "öğrenilmiş" gösterir; ezberin tam olarak yaptığı hata bu.
  const early = !wasNew && today < c.due;
  c.seen += 1;

  if (outcome === 'again') {
    if (!wasNew) c.lapses += 1;
    c.stage = wasNew ? 0 : lapseStage(c.stage);
    c.due = today + 1;
    c.last = today;
    return c;
  }

  c.correct += 1;
  if (early) return c;

  const gapDays = wasNew ? 0 : today - c.last;
  c.gap = Math.max(c.gap, gapDays);
  if (outcome === 'good') c.stage = Math.min(MAX_STAGE, Math.max(c.stage + 1, stageProvenBy(gapDays)));
  c.due = today + INTERVALS[Math.max(1, c.stage)];
  c.last = today;
  return c;
}

export const isDue = (card, today) => !!card && card.seen > 0 && card.due <= today;
export const isLongTerm = (card) => !!card && card.stage >= LONG_TERM_STAGE;

/**
 * Bir konunun bitki aşaması (0 tohum … 5 çiçek açmış) ve ustalık yüzdesi.
 * Görülmemiş kartlar 0 sayılır: bitki, konunun *tamamı* yerleştikçe büyür.
 */
export function topicGrowth(itemIds, cards) {
  if (itemIds.length === 0) return { plant: 0, mastery: 0, seen: 0, longTerm: 0, total: 0 };
  let sum = 0;
  let seen = 0;
  let longTerm = 0;
  for (const id of itemIds) {
    const c = cards[id];
    if (!c || c.seen === 0) continue;
    seen += 1;
    sum += c.stage;
    if (isLongTerm(c)) longTerm += 1;
  }
  const avg = sum / itemIds.length;
  let plant = 0;
  if (seen > 0) plant = avg < 1 ? 1 : avg < 2 ? 2 : avg < 3 ? 3 : avg < 4.5 ? 4 : 5;
  const mastery = Math.min(100, Math.round((avg / LONG_TERM_STAGE) * 100));
  return { plant, mastery, seen, longTerm, total: itemIds.length };
}

/** Önümüzdeki `days` gün için gün başına vadesi gelecek kart sayısı (indeks 0 = bugün + gecikenler). */
export function forecast(cards, today, days = 7) {
  const out = new Array(days).fill(0);
  for (const c of Object.values(cards)) {
    if (!c || c.seen === 0) continue;
    const offset = Math.max(0, c.due - today);
    if (offset < days) out[offset] += 1;
  }
  return out;
}
