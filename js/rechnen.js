// Reine Rechenregeln ohne Oberfläche.
import { arbeitsanteil, plus, abstand } from './datum.js';

export const PERSONEN = { s: 'Steffi', d: 'David' };
export const STANDARD_ANSPRUCH = { s: 36, d: 30 };

// Eintrag: "U" Urlaub, "G" Gleitzeit, Kleinbuchstabe = halber Tag.
export function bilanz(tage, anspruch, jahr, p) {
  let urlaub = 0, gleitzeit = 0;
  for (const [d, e] of Object.entries(tage?.[p] ?? {})) {
    const wert = Math.min(e === e.toLowerCase() ? 0.5 : 1, arbeitsanteil(d));
    if (e.toLowerCase() === 'u') urlaub += wert; else gleitzeit += wert;
  }
  const gesamt = anspruch?.[jahr]?.[p] ?? STANDARD_ANSPRUCH[p];
  return { urlaub, gleitzeit, gesamt, rest: gesamt - urlaub };
}

export function arbeitstage(von, bis) {
  if (von > bis) [von, bis] = [bis, von];
  const r = [];
  for (let d = von; d <= bis; d = plus(d, 1)) if (arbeitsanteil(d)) r.push(d);
  return r;
}

// Betrag in Cent aus deutscher Eingabe, null bei Unsinn.
export function cent(text) {
  let t = String(text ?? '').replace(/[\s€]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(parseFloat(t) * 100) : null;
}
export const euro = c => (c / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: c % 100 ? 2 : 0 });

// > 0: David schuldet Steffi, < 0: Steffi schuldet David (in Cent).
// fuer: "b" = beide je zur Hälfte, "s"/"d" = nur für diese Person.
export function schulden(ausgaben) {
  let doppelt = 0;
  for (const a of Object.values(ausgaben ?? {})) {
    const anteil = a.fuer === 'b' ? a.betrag : a.fuer === a.von ? 0 : 2 * a.betrag;
    doppelt += a.von === 's' ? anteil : -anteil;
  }
  return Math.sign(doppelt) * Math.round(Math.abs(doppelt) / 2);
}

export function naechsteReise(reisen, heute) {
  return Object.entries(reisen)
    .filter(([, r]) => r.status !== 'idee' && r.von && (r.bis || r.von) >= heute)
    .sort((a, b) => a[1].von < b[1].von ? -1 : 1)
    .map(([id, r]) => ({ id, r, tage: abstand(heute, r.von) }))[0];
}
