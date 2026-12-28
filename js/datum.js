// Datumsrechnung mit ISO-Texten (JJJJ-MM-TT), intern in UTC, damit die Sommerzeit nichts verschiebt.
export const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const iso = (j, m, t) => new Date(Date.UTC(j, m - 1, t)).toISOString().slice(0, 10);
export const plus = (d, n) => iso(+d.slice(0, 4), +d.slice(5, 7), +d.slice(8) + n);
export const wochentag = d => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7; // 0 = Montag
export const abstand = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const heute = () => { const d = new Date(); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
export const kurz = d => `${+d.slice(8)}.${+d.slice(5, 7)}.`;
export const lang = d => `${+d.slice(8)}. ${MONATE[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

export function ostern(j) {
  const a = j % 19, b = Math.floor(j / 100), c = j % 100, d = b >> 2, e = b % 4;
  const g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30;
  const i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return iso(j, Math.floor(n / 31), n % 31 + 1);
}

const jahre = {};
function feiertage(j) {
  const o = ostern(j);
  return {
    [`${j}-01-01`]: 'Neujahr', [plus(o, -2)]: 'Karfreitag', [plus(o, 1)]: 'Ostermontag', [`${j}-05-01`]: 'Tag der Arbeit',
    [plus(o, 39)]: 'Christi Himmelfahrt', [plus(o, 50)]: 'Pfingstmontag', [plus(o, 60)]: 'Fronleichnam',
    [`${j}-10-03`]: 'Tag der Deutschen Einheit', [`${j}-11-01`]: 'Allerheiligen',
    [`${j}-12-25`]: '1. Weihnachtstag', [`${j}-12-26`]: '2. Weihnachtstag',
  };
}
export const feiertag = d => (jahre[d.slice(0, 4)] ??= feiertage(+d.slice(0, 4)))[d];
export const halbfeiertag = d => ({ '12-24': 'Heiligabend', '12-31': 'Silvester' })[d.slice(5)];

// Wie viel eines Tages überhaupt Arbeitstag ist: 0, 0,5 oder 1.
export const arbeitsanteil = d => wochentag(d) > 4 || feiertag(d) ? 0 : halbfeiertag(d) ? 0.5 : 1;
