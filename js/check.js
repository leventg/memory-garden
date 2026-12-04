// Cevap karşılaştırma. Saf fonksiyonlar.

/** Büyük/küçük harf, aksan, noktalama ve fazla boşluk farklarını siler. */
export function normalize(s) {
  return String(s)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')
    .replace(/,/g, '.')
    .replace(/[−–—]/g, '-') // eksi işareti ve tireler: işaret kaybolursa −1/2 ile 1/2 aynı sayılır
    .replace(/⁄/g, '/') // "½" NFKD ile "1⁄2" olur
    .replace(/[^a-z0-9.%/+\-\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^-\s+(?=\d)/, '-')
    .replace(/^(the|a|an) /, '');
}

export function editDistance(a, b) {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
    }
  }
  return prev[b.length];
}

/**
 * Yazılan cevap kabul edilenlerden biriyle eşleşiyor mu?
 * Sayılarda tam eşleşme aranır. 6+ harfli kelimelerde tek harflik yazım hatası affedilir:
 * amaç bilgiyi ölçmek, klavye becerisini değil.
 *
 * Hoşgörü bilerek dar tutuldu. İki harfe çıkarılırsa "hypotonic" ↔ "hypertonic" ya da
 * "endocytosis" ↔ "exocytosis" gibi zıt anlamlı terimler birbirinin yerine kabul edilir.
 * İlk harfin tutması şartı da "afferent" ↔ "efferent" türü çiftleri ayırır.
 */
export function clozeMatches(input, answers) {
  const given = normalize(input);
  if (!given) return false;
  for (const answer of answers) {
    const want = normalize(answer);
    if (given === want) return true;
    if (/\d/.test(want) || want.length < 6 || given[0] !== want[0]) continue;
    if (editDistance(given, want) <= 1) return true;
  }
  return false;
}

/** İpucu: ilk harf açık, gerisi alt çizgi. "hydrogen" → "h _ _ _ _ _ _ _" */
export function clozeHint(answer) {
  return [...String(answer)].map((ch, i) => (i === 0 || ch === ' ' || ch === '-' ? ch : '_')).join(' ');
}
