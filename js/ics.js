// Günlük hatırlatma için takvim dosyası (.ics) üretir. Saf fonksiyon.
//
// Bu uygulamanın sunucusu yok, dolayısıyla push bildirimi de yok.
// Telefonun kendi takvimi ise zaten her gün alarm çalabilir; hatırlatmayı ona emanet ediyoruz.

const pad = (n) => String(n).padStart(2, '0');

/**
 * @param {object} p
 * @param {string} p.time  "HH:MM" (yerel saat)
 * @param {string} p.url   uygulamanın adresi
 * @param {Date}   [p.now]
 */
export function buildICS({ time, url, now = new Date() }) {
  const [hh, mm] = time.split(':').map(Number);
  const ymd = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const stamp = `${now.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ib-garden//TR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    'UID:ib-garden-daily-reminder',
    `DTSTAMP:${stamp}`,
    `DTSTART:${ymd}T${pad(hh)}${pad(mm)}00`, // saat dilimsiz ("floating"): telefon nerede olursa olsun yerel saatte çalar
    'DURATION:PT10M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:Bahçeni sula 🌱 (5 dakika)',
    `DESCRIPTION:Bugünkü kartların hazır: ${url}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Bahçeni sula 🌱',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
