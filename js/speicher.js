// Gemeinsamer Datenzugriff. zustand[sammlung][id] = Dokument.
// Änderungen sind Pfade ("ausgaben/x1/betrag"), damit gleichzeitige Änderungen beider Handys sich nicht überschreiben.
export const SAMMLUNGEN = ['tage', 'einstellungen', 'reisen', 'packliste', 'wuensche'];
export const zustand = Object.fromEntries(SAMMLUNGEN.map(s => [s, {}]));
export const WEG = undefined; // Wert "löschen"

let ablage = null;
export const setzeAblage = a => { ablage = a; };

const lies = (o, pfad) => pfad.split('/').reduce((x, k) => x?.[k], o);

// Schreibt und gibt eine Funktion zurück, die genau diese Änderung rückgängig macht.
export function aendere(sammlung, id, werte) {
  const alt = zustand[sammlung][id], zurueck = {};
  for (const p in werte) zurueck[p] = structuredClone(lies(alt, p));
  ablage.schreibe(sammlung, id, werte);
  return () => ablage.schreibe(sammlung, id, zurueck);
}
export function entferne(sammlung, id) {
  const alt = structuredClone(zustand[sammlung][id]);
  ablage.entferne(sammlung, id);
  return () => ablage.schreibe(sammlung, id, alt);
}

export function wendeAn(dok, werte) {
  const neu = structuredClone(dok ?? {});
  for (const p in werte) {
    const k = p.split('/'), letzter = k.pop();
    let o = neu;
    for (const x of k) o = o[x] ??= {};
    if (werte[p] === WEG) delete o[letzter]; else o[letzter] = structuredClone(werte[p]);
  }
  return neu;
}

export function lokaleAblage(schluessel, melde) {
  try { Object.assign(zustand, JSON.parse(localStorage.getItem(schluessel)) ?? {}); } catch { /* ohne Speicher weiter */ }
  const sichere = () => {
    try { localStorage.setItem(schluessel, JSON.stringify(zustand)); } catch { /* ohne Speicher weiter */ }
    melde();
  };
  return {
    schreibe(s, id, w) { zustand[s] = { ...zustand[s], [id]: wendeAn(zustand[s][id], w) }; sichere(); },
    entferne(s, id) { const { [id]: _, ...rest } = zustand[s]; zustand[s] = rest; sichere(); },
  };
}
