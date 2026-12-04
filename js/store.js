// Uygulama durumu. Durum geçişleri saf fonksiyonlardır; kalıcılık (localStorage) en altta ayrı durur.

import { review } from './srs.js';

const KEY = 'memorygarden.v1';

export function defaultState() {
  return {
    v: 1,
    onboarded: false,
    name: '',
    lang: null, // null: tarayıcı dilinden seç
    settings: { sessionSize: 8, newPerDay: 12, explainLocal: true, reminderTime: '19:00' },
    subjects: {}, // subjectId → { level: 'SL' | 'HL' }
    customSubjects: [], // katalogda olmayan, kullanıcının eklediği dersler: { id, name, emoji, flower }
    unlocked: {}, // topicId → true (derste işlenen konular)
    cards: {},
    days: {},
    xp: 0,
    decks: [], // { id, subjectId, name, cards: [{ id, front, back }] }
  };
}

const emptyDay = () => ({ answered: 0, correct: 0, fresh: 0, xp: 0, sessions: 0, rev: 0, revOk: 0, long: 0, longOk: 0 });

/** Çaba da ödüllendirilir: yanlış cevap sıfır puan değildir. */
export function xpFor(outcome, kind, stageBefore) {
  if (kind === 'practice') return outcome === 'again' ? 1 : 4;
  if (outcome === 'again') return 2;
  if (outcome === 'hinted') return 6;
  return stageBefore >= 3 ? 15 : 10; // uzun aradan sonra hatırlamak daha değerli
}

/**
 * Bir cevabı duruma işler: kartı yeniden planlar, günlük kaydı ve puanı günceller.
 * @returns {{state: object, gained: number}}
 */
export function recordAnswer(state, itemId, outcome, kind, today) {
  const before = state.cards[itemId];
  const wasNew = !before || before.seen === 0;
  const stageBefore = before?.stage ?? 0;
  const gapDays = wasNew ? 0 : today - before.last;
  const scheduled = !wasNew && before.due <= today;

  const card = review(before, outcome, today);
  const gained = xpFor(outcome, scheduled || wasNew ? kind : 'practice', stageBefore);

  const day = { ...emptyDay(), ...state.days[today] };
  day.answered += 1;
  day.xp += gained;
  if (outcome !== 'again') day.correct += 1;
  if (wasNew) day.fresh += 1;
  if (scheduled) {
    day.rev += 1;
    if (outcome !== 'again') day.revOk += 1;
    if (gapDays >= 7) {
      day.long += 1;
      if (outcome !== 'again') day.longOk += 1;
    }
  }

  return {
    state: { ...state, cards: { ...state.cards, [itemId]: card }, days: { ...state.days, [today]: day }, xp: state.xp + gained },
    gained,
  };
}

export function endSession(state, today) {
  const day = { ...emptyDay(), ...state.days[today] };
  day.sessions += 1;
  return { ...state, days: { ...state.days, [today]: day } };
}

export const newBudget = (state, today) => Math.max(0, state.settings.newPerDay - (state.days[today]?.fresh ?? 0));

export function levelOf(xp) {
  const level = 1 + Math.floor(Math.sqrt(xp / 60));
  const floor = 60 * (level - 1) ** 2;
  const ceil = 60 * level ** 2;
  return { level, into: xp - floor, span: ceil - floor };
}

/** Tüm günlerin toplamı: tekrar başarı oranları için. */
export function totals(state) {
  const t = emptyDay();
  for (const d of Object.values(state.days)) for (const k of Object.keys(t)) t[k] += d[k] ?? 0;
  return t;
}

/** Bu haftanın (Pazartesi başlangıçlı) hangi günlerinde oynandığı: [bool × 7]. */
export function weekDots(state, today, weekdayMon0) {
  const monday = today - weekdayMon0;
  return Array.from({ length: 7 }, (_, i) => (state.days[monday + i]?.answered ?? 0) > 0);
}

// ---------- kalıcılık ----------

export function load(storage = globalThis.localStorage) {
  const base = defaultState();
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw);
    return { ...base, ...saved, settings: { ...base.settings, ...saved.settings } };
  } catch {
    return base;
  }
}

export function save(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportState(state) {
  return JSON.stringify({ app: 'memory-garden', exported: new Date().toISOString(), state }, null, 1);
}

/** Dışa aktarılmış dosyayı doğrular; geçersizse hata fırlatır. */
export function importState(text) {
  const parsed = JSON.parse(text);
  if (parsed?.app !== 'memory-garden' || typeof parsed.state?.cards !== 'object') throw new Error('not-a-backup');
  const base = defaultState();
  return { ...base, ...parsed.state, settings: { ...base.settings, ...parsed.state.settings } };
}
