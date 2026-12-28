import { config } from './config.js';
import { MONATE, iso, plus, wochentag, heute, kurz, lang, feiertag, halbfeiertag, arbeitsanteil, abstand } from './datum.js';
import { FERIEN, FERIEN_BIS } from './ferien.js';
import { zustand, aendere, entferne, setzeAblage, lokaleAblage, WEG } from './speicher.js';
import { PERSONEN, bilanz, arbeitstage, cent, euro, schulden, naechsteReise } from './rechnen.js';
import { standardPackliste } from './vorgaben.js';
import { verbinde } from './cloud.js';

const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const zahl = n => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const werte = (o, feld = 'pos') => Object.entries(o ?? {}).sort((a, b) => (a[1][feld] ?? 0) - (b[1][feld] ?? 0) || (a[0] < b[0] ? -1 : 1));
const KATEGORIEN = { anreise: 'Anreise', unterkunft: 'Unterkunft', vorort: 'Vor Ort' };
const STATUS = { idee: 'Idee', geplant: 'Geplant', gebucht: 'Gebucht' };
const SYMBOL = {
  kalender: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  reisen: '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  packliste: '<path d="M4 7l2 2 3-4M4 17l2 2 3-4M13 7h7M13 17h7"/>',
  wuensche: '<path d="M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z"/>',
  links: '<path d="M15 5l-7 7 7 7"/>', rechts: '<path d="M9 5l7 7-7 7"/>', mehr: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  stift: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
};
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${SYMBOL[n]}</svg>`;

// ---------- Einstellungen nur auf diesem Gerät ----------
const geraet = { ich: null, ferien: false, person: 's', art: 'U', halb: false, zeitraum: false };
try { Object.assign(geraet, JSON.parse(localStorage.getItem('urlaub-geraet'))); } catch { /* egal */ }
const merke = w => { Object.assign(geraet, w); try { localStorage.setItem('urlaub-geraet', JSON.stringify(geraet)); } catch { /* egal */ } };

// Im Dezember wird meist schon das nächste Jahr geplant.
let jahr = +heute().slice(0, 4) + (heute().slice(5, 7) === '12' ? 1 : 0);
let start = null; // erster Tipp bei "Zeitraum"
let cloud = null, sitzung = !config.firebase;

// ---------- Hinweis mit "Rückgängig" ----------
let toastUhr, rueckgaengig;
function toast(text, zurueck) {
  rueckgaengig = zurueck;
  $('#toast').innerHTML = `<span>${esc(text)}</span>${zurueck ? '<button data-a="zurueck">Rückgängig</button>' : '<span></span>'}`;
  $('#toast').hidden = false;
  clearTimeout(toastUhr);
  toastUhr = setTimeout(() => { $('#toast').hidden = true; }, zurueck ? 6000 : 3000);
}

// ---------- Eingabeblatt ----------
let speichern = null;
function blatt(titel, inhalt, fertig, { knopf = 'Speichern', zusatz = '', pflicht = false } = {}) {
  speichern = fertig;
  $('#toast').hidden = true;
  $('#blatt').innerHTML = `<form novalidate><h2>${esc(titel)}</h2>${inhalt}<p class="fehler" role="alert"></p>
    <div class="reihe">${pflicht ? '' : '<button type="button" class="knopf hell w" data-a="zu">Abbrechen</button>'}${fertig ? `<button class="knopf w">${knopf}</button>` : ''}</div>${zusatz}</form>`;
  $('#blatt').hidden = false;
  $('#blatt').dataset.pflicht = pflicht ? '1' : '';
}
const zu = () => { $('#blatt').hidden = true; $('#blatt').innerHTML = ''; speichern = null; };
const feld = (name, titel, wert = '', extra = '') => `<label>${titel}<input name="${name}" value="${esc(wert)}" autocomplete="off" ${extra}></label>`;
const auswahl = (name, titel, optionen, wert) => `<label>${titel}<select name="${name}">${Object.entries(optionen).map(([k, v]) => `<option value="${k}" ${k === wert ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`;

// ---------- Kalender ----------
const inFerien = d => FERIEN.some(([a, b]) => a <= d && d <= b);
const eintrag = (d, p) => zustand.tage[d.slice(0, 4)]?.[p]?.[d];

// Reise an diesem Tag. Eine feste Reise geht vor einer Idee.
const reiseAm = d => Object.values(zustand.reisen).filter(r => r.von && r.von <= d && d <= (r.bis || r.von)).sort((a, b) => (a.status === 'idee') - (b.status === 'idee'))[0];

// Form eines Feldes: bei beiden Personen links Steffi, rechts David.
// Halbe Tage füllen das Dreieck unten rechts, halbe Feiertage das Dreieck oben links.
function formen(d) {
  const da = ['s', 'd'].filter(p => eintrag(d, p)), halbtag = halbfeiertag(d);
  let r = halbtag ? '<path d="M0 0H20L0 20z" fill="var(--rot2)"/>' : '';
  da.forEach((p, i) => {
    const e = eintrag(d, p), [x, y] = da.length < 2 ? [0, 20] : i ? [10, 20] : [0, 10];
    const form = halbtag ? `M${x} 20V${20 - x}L${y} ${20 - y}V20z` : e === e.toLowerCase() ? `M${x} 20L${y} 0V20z` : `M${x} 0H${y}V20H${x}z`;
    r += `<path d="${form}" fill="var(--${p})" ${e.toUpperCase() === 'G' ? 'fill-opacity=".3"' : ''}/>`;
  });
  return r && `<svg viewBox="0 0 20 20" preserveAspectRatio="none" aria-hidden="true">${r}</svg>`;
}
function beschreibung(d) {
  const t = [lang(d)];
  if (feiertag(d) || halbfeiertag(d)) t.push(feiertag(d) || halbfeiertag(d));
  for (const p in PERSONEN) {
    const e = eintrag(d, p);
    if (e) t.push(`${PERSONEN[p]}: ${e.toUpperCase() === 'U' ? 'Urlaub' : 'Gleitzeit'}${e === e.toLowerCase() ? ' halb' : ''}`);
  }
  if (reiseAm(d)) t.push(`Reise: ${reiseAm(d).ziel}`);
  if (geraet.ferien && inFerien(d)) t.push('Schulferien');
  return t.join(', ');
}
function tagHtml(d) {
  const k = ['tag'], es = arbeitsanteil(d) ? ['s', 'd'].map(p => eintrag(d, p)).filter(Boolean) : [];
  if (feiertag(d)) k.push('f'); else if (wochentag(d) > 4) k.push('we');
  if (halbfeiertag(d)) k.push('hf', 'ecke');
  else if (es.length && es.every(e => e === 'U')) k.push('voll');
  else if (es.length === 1 && es[0] !== 'G') k.push('ecke');
  else if (es.length === 2) k.push('misch');
  const reise = reiseAm(d);
  if (reise) k.push('reise', reise.status === 'idee' ? 'idee' : 'fest');
  if (geraet.ferien && inFerien(d)) k.push('sf');
  if (d === heute()) k.push('heute');
  if (d === start) k.push('start');
  const s = es.length || halbfeiertag(d) ? formen(d) : '';
  return `<button class="${k.join(' ')}" data-a="tag" data-d="${d}" aria-label="${esc(beschreibung(d))}">${s}<span>${+d.slice(8)}</span></button>`;
}
function monatHtml(m) {
  const erster = iso(jahr, m, 1), n = abstand(erster, iso(jahr, m + 1, 1));
  let t = '';
  for (let i = 0; i < n; i++) t += tagHtml(plus(erster, i));
  return `<section class="monat"><h3>${MONATE[m - 1]}</h3><div class="gitter">${['M', 'D', 'M', 'D', 'F', 'S', 'S'].map(x => `<i>${x}</i>`).join('')}${'<b></b>'.repeat(wochentag(erster))}${t}</div></section>`;
}
function kalender() {
  const konto = p => {
    const b = bilanz(zustand.tage[jahr], zustand.einstellungen.anspruch, jahr, p);
    return `<button class="konto ${p}" data-a="anspruch"><strong>${PERSONEN[p]}</strong><b>${zahl(b.rest)}</b>${b.rest === 1 ? 'Tag' : 'Tage'} übrig
      <div class="balken"><i style="width:${b.gesamt ? Math.min(100, b.urlaub / b.gesamt * 100) : 0}%"></i></div>
      <small>${zahl(b.urlaub)} von ${zahl(b.gesamt)} verplant</small><small>${zahl(b.gleitzeit)} ${b.gleitzeit === 1 ? 'Gleitzeittag' : 'Gleitzeittage'}</small></button>`;
  };
  return `<div class="kopf"><div class="jahr"><button class="icon" data-a="jahr" data-n="-1" aria-label="Jahr zurück">${svg('links')}</button><h1>${jahr}</h1><button class="icon" data-a="jahr" data-n="1" aria-label="Jahr vor">${svg('rechts')}</button></div>
    <button class="icon" data-a="menue" aria-label="Einstellungen">${svg('mehr')}</button><button class="ferien" data-a="ferien" aria-pressed="${geraet.ferien}">Schulferien</button></div>
    ${countdown()}<div class="konten">${konto('s')}${konto('d')}</div>
    ${geraet.ferien && `${jahr}-12-31` > FERIEN_BIS ? '<p class="hinweis">Ab Herbst 2030 sind die Schulferien noch nicht vollständig veröffentlicht.</p>' : ''}
    <div class="monate">${MONATE.map((_, i) => monatHtml(i + 1)).join('')}</div>`;
}
function werkzeug() {
  const w = (name, optionen, klein = '') => `<div class="wahl ${klein}">${optionen.map(([wert, text]) => `<button class="${name === 'person' ? wert : ''}" data-a="stelle" data-k="${name}" data-w="${wert}" aria-pressed="${String(geraet[name]) === String(wert)}">${text}</button>`).join('')}</div>`;
  return `${start ? `<p>Start ${kurz(start)} gewählt, jetzt den letzten Tag antippen</p>` : ''}
    <div class="zeile">${w('person', [['s', 'Steffi'], ['d', 'David'], ['b', 'Beide']])}${w('zeitraum', [[false, 'Tag'], [true, 'Zeitraum']], 'klein')}</div>
    <div class="zeile">${w('art', [['U', 'Urlaub'], ['G', 'Gleitzeit'], ['X', 'Löschen']])}${w('halb', [[false, 'Ganz'], [true, 'Halb']], 'klein')}</div>`;
}
function tippeTag(d) {
  if (geraet.zeitraum && !start) { start = d; return zeichne(); }
  const von = geraet.zeitraum ? start : d;
  start = null;
  const tage = arbeitstage(von, d);
  if (!tage.length) {
    zeichne();
    return toast(von !== d ? 'In diesem Zeitraum liegt kein Arbeitstag' : feiertag(d) ? `${feiertag(d)}, zählt nicht als Urlaub` : 'Wochenende, zählt nicht als Urlaub');
  }
  const personen = geraet.person === 'b' ? ['s', 'd'] : [geraet.person];
  const wert = geraet.art === 'X' ? WEG : geraet.halb ? geraet.art.toLowerCase() : geraet.art;
  // Zweiter Tipp mit derselben Auswahl entfernt den Eintrag wieder.
  const weg = wert === WEG || tage.every(t => personen.every(p => eintrag(t, p) === wert));
  if (weg && !tage.some(t => personen.some(p => eintrag(t, p)))) { zeichne(); return toast('Hier ist nichts eingetragen'); }
  const jeJahr = {};
  for (const t of tage) for (const p of personen) (jeJahr[t.slice(0, 4)] ??= {})[`${p}/${t}`] = weg ? WEG : wert;
  const zurueck = Object.entries(jeJahr).map(([j, w]) => aendere('tage', j, w));
  zeichne();
  const summe = tage.reduce((s, t) => s + Math.min(geraet.halb && !weg ? 0.5 : 1, arbeitsanteil(t)), 0);
  const wann = tage.length > 1 ? `${kurz(tage[0])} bis ${kurz(tage.at(-1))}` : kurz(tage[0]);
  toast(weg ? `${wann} gelöscht` : `${wann}: ${zahl(summe)} ${summe > 1 ? 'Tage' : 'Tag'} ${geraet.art === 'U' ? 'Urlaub' : 'Gleitzeit'}`, () => zurueck.forEach(f => f()));
}

// ---------- Reisen ----------
const zeitraum = r => !r.von ? 'Noch kein Datum' : r.bis && r.bis !== r.von ? `${kurz(r.von)} bis ${kurz(r.bis)}${r.bis.slice(0, 4)}` : `${kurz(r.von)}${r.von.slice(0, 4)}`;
const schuldText = c => !c ? 'Ihr seid quitt' : c > 0 ? `David schuldet Steffi ${euro(c)}` : `Steffi schuldet David ${euro(-c)}`;
function countdown() {
  const n = naechsteReise(zustand.reisen, heute());
  if (!n) return '';
  const text = n.tage > 1 ? `noch ${n.tage} Tage` : n.tage === 1 ? 'morgen' : n.tage === 0 ? 'heute' : 'unterwegs';
  return `<a class="countdown" href="#reise-${esc(n.id)}"><span class="w text">${esc(n.r.ziel)}</span><b>${text}</b></a>`;
}
function reisen() {
  const alle = Object.entries(zustand.reisen).sort((a, b) => (a[1].von || '9') < (b[1].von || '9') ? -1 : 1);
  const vorbei = ([, r]) => r.von && (r.bis || r.von) < heute();
  const karte = ([id, r]) => {
    const s = schulden(r.ausgaben);
    return `<a class="karte" href="#reise-${esc(id)}"><div class="reihe"><b class="w text">${esc(r.ziel)}</b><span class="status ${esc(r.status)}">${STATUS[r.status] ?? ''}</span></div><p class="leise">${zeitraum(r)}${s ? ` · ${schuldText(s)}` : ''}</p></a>`;
  };
  const alt = alle.filter(vorbei).reverse();
  return `<div class="kopf"><h1>Reisen</h1><button class="knopf" data-a="reise-neu">Neue Reise</button></div>${countdown()}
    ${alle.filter(r => !vorbei(r)).map(karte).join('') || '<p class="leer">Noch keine Reise. Leg eine an oder plane sie aus eurer Wunschliste.</p>'}
    ${alt.length ? `<h2 class="abstand">Vergangene Reisen</h2>${alt.map(karte).join('')}` : ''}`;
}
function reise(id) {
  const r = zustand.reisen[id];
  if (!r) return `<div class="kopf"><a class="icon" href="#reisen" aria-label="Zurück">${svg('links')}</a><h1>Reise</h1></div><p class="leer">Diese Reise gibt es nicht mehr.</p>`;
  const ausgaben = werte(r.ausgaben).reverse(), s = schulden(r.ausgaben);
  const ausgegeben = k => ausgaben.reduce((x, [, a]) => x + (!a.ausgleich && (!k || a.kategorie === k) ? a.betrag : 0), 0);
  const plan = k => r.budget?.[k] ?? 0, planGesamt = Object.keys(KATEGORIEN).reduce((x, k) => x + plan(k), 0);
  const zeile = (name, aus, soll, fett) => `<div class="budget">${fett ? `<b>${name}</b>` : `<span>${name}</span>`}<span>${euro(aus)}${soll ? ` von ${euro(soll)}` : ''}</span><div class="balken ${soll && aus > soll ? 'ueber' : ''}"><i style="width:${soll ? Math.min(100, aus / soll * 100) : 0}%"></i></div></div>`;
  return `<div class="kopf"><a class="icon" href="#reisen" aria-label="Zurück zu allen Reisen">${svg('links')}</a><h1 class="text">${esc(r.ziel)}</h1><button class="icon" data-a="reise-bearbeiten" data-id="${esc(id)}" aria-label="Reise bearbeiten">${svg('stift')}</button></div>
    <div class="reihe" style="margin-bottom:14px"><span class="w">${zeitraum(r)}</span><span class="status ${esc(r.status)}">${STATUS[r.status] ?? ''}</span></div>
    <section class="karte"><h2>Aktivitäten</h2>${werte(r.aktivitaeten).map(([k, a]) => `<div class="punkt ${a.ok ? 'an' : ''}"><button class="haken" data-a="akt-haken" data-id="${esc(id)}" data-k="${esc(k)}" aria-pressed="${!!a.ok}"><span class="kasten">✓</span><span class="text">${esc(a.text)}</span></button><button class="x" data-a="weg" data-id="${esc(id)}" data-p="aktivitaeten/${esc(k)}" aria-label="Löschen">×</button></div>`).join('')}
    <button class="plus" data-a="akt-neu" data-id="${esc(id)}">+ Aktivität</button>
    </section><section class="karte"><h2>Buchungslinks</h2>${werte(r.links).map(([k, l]) => `<div class="punkt links"><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.titel)}</a><button class="x" data-a="weg" data-id="${esc(id)}" data-p="links/${esc(k)}" aria-label="Löschen">×</button></div>`).join('')}
    <button class="plus" data-a="link-neu" data-id="${esc(id)}">+ Link, z. B. Airbnb</button>
    </section><section class="karte"><h2>Budget</h2>${Object.entries(KATEGORIEN).map(([k, n]) => zeile(n, ausgegeben(k), plan(k))).join('')}${zeile('Gesamt', ausgegeben(), planGesamt, true)}
    <button class="plus" data-a="budget" data-id="${esc(id)}">Budget ${planGesamt ? 'ändern' : 'festlegen'}</button>
    </section><section class="karte"><h2>Ausgaben</h2>${s ? `<div class="hinweis reihe"><b class="w">${schuldText(s)}</b><button class="knopf" data-a="ausgleich" data-id="${esc(id)}">Bezahlt</button></div>` : `<p class="leise">${ausgaben.length ? schuldText(s) : 'Noch keine Ausgaben'}</p>`}
    ${ausgaben.map(([k, a]) => `<div class="punkt"><button class="haken" data-a="ausgabe" data-id="${esc(id)}" data-k="${esc(k)}"><span class="w"><span class="text">${esc(a.text)}</span><br><span class="leise">${a.ausgleich ? `${PERSONEN[a.von]} an ${PERSONEN[a.fuer]}` : `${PERSONEN[a.von]} hat bezahlt, ${a.fuer === 'b' ? 'für beide' : `nur für ${PERSONEN[a.fuer]}`}`}</span></span><b>${euro(a.betrag)}</b></button><button class="x" data-a="weg" data-id="${esc(id)}" data-p="ausgaben/${esc(k)}" aria-label="Löschen">×</button></div>`).join('')}
    <button class="plus" data-a="ausgabe" data-id="${esc(id)}">+ Ausgabe</button></section>`;
}
function reiseBlatt(id, vorgabe = {}, danach) {
  const r = zustand.reisen[id] ?? vorgabe;
  blatt(zustand.reisen[id] ? 'Reise bearbeiten' : 'Neue Reise',
    `${feld('ziel', 'Ziel', r.ziel)}<div class="zwei">${feld('von', 'Von', r.von, 'type="date"')}${feld('bis', 'Bis', r.bis, 'type="date"')}</div>${auswahl('status', 'Status', STATUS, r.status ?? 'idee')}`,
    f => {
      if (!f.ziel) return 'Bitte ein Ziel eingeben.';
      if (f.bis && !f.von) return 'Bitte auch den ersten Tag angeben.';
      if (f.bis && f.bis < f.von) return 'Das Ende liegt vor dem Anfang.';
      aendere('reisen', id, { ziel: f.ziel, von: f.von, bis: f.bis || f.von, status: f.status });
      danach?.();
      location.hash = 'reise-' + id;
    }, { zusatz: zustand.reisen[id] ? `<button type="button" class="knopf rot" data-a="reise-weg" data-id="${esc(id)}">Reise löschen</button>` : '' });
}

// ---------- Packliste ----------
function packliste() {
  const kat = werte(zustand.packliste), alle = kat.flatMap(([, k]) => Object.values(k.punkte ?? {})), ok = alle.filter(p => p.ok).length;
  return `<div class="kopf"><h1>Packliste</h1>${ok ? '<button class="knopf hell" data-a="haken-weg">Haken zurücksetzen</button>' : ''}</div>
    ${alle.length ? `<div class="karte"><p class="leise">${ok} von ${alle.length} eingepackt</p><div class="balken" style="margin-top:8px"><i style="width:${ok / alle.length * 100}%"></i></div></div>` : ''}
    ${kat.map(([id, k]) => `<section class="karte"><div class="reihe"><h2 class="w text">${esc(k.name)}</h2><button class="x" data-a="kat-weg" data-id="${esc(id)}" aria-label="Kategorie ${esc(k.name)} löschen">×</button></div>
      ${werte(k.punkte).map(([pid, p]) => `<div class="punkt ${p.ok ? 'an' : ''}"><button class="haken" data-a="pack-haken" data-id="${esc(id)}" data-k="${esc(pid)}" aria-pressed="${!!p.ok}"><span class="kasten">✓</span><span class="text">${esc(p.text)}</span></button><button class="x" data-a="pack-weg" data-id="${esc(id)}" data-k="${esc(pid)}" aria-label="${esc(p.text)} löschen">×</button></div>`).join('')}
      <button class="plus" data-a="pack-neu" data-id="${esc(id)}">+ Punkt</button></section>`).join('')}
    <p><button class="knopf hell" data-a="kat-neu">Neue Kategorie</button></p>`;
}

// ---------- Wunschliste ----------
function wuensche() {
  const schnitt = w => ((w.sterne?.s ?? 0) + (w.sterne?.d ?? 0)) / 2;
  const alle = Object.entries(zustand.wuensche).sort((a, b) => schnitt(b[1]) - schnitt(a[1]) || (a[1].pos ?? 0) - (b[1].pos ?? 0));
  const sterne = (id, w, p) => `<div class="sterne ${p}"><span>${PERSONEN[p]}</span>${[1, 2, 3, 4, 5].map(n => `<button class="${(w.sterne?.[p] ?? 0) >= n ? 'an' : ''}" data-a="stern" data-id="${esc(id)}" data-p="${p}" data-n="${n}" aria-label="${PERSONEN[p]}: ${n} von 5 Sternen">★</button>`).join('')}</div>`;
  return `<div class="kopf"><h1>Wunschliste</h1><button class="knopf" data-a="wunsch">Neues Ziel</button></div>
    ${alle.map(([id, w]) => `<div class="karte"><div class="reihe"><b class="w text">${esc(w.ziel)}</b><button class="icon" data-a="wunsch" data-id="${esc(id)}" aria-label="${esc(w.ziel)} bearbeiten">${svg('stift')}</button></div>
      ${w.notiz ? `<p class="leise text">${esc(w.notiz)}</p>` : ''}${sterne(id, w, 's')}${sterne(id, w, 'd')}
      ${zustand.reisen[w.reise] ? `<a class="plus" href="#reise-${esc(w.reise)}">Zur Reise</a>` : `<button class="plus" data-a="wunsch-planen" data-id="${esc(id)}">Als Reise planen</button>`}</div>`).join('') || '<p class="leer">Wohin wollt ihr mal? Sammelt hier eure Ziele.</p>'}`;
}

// ---------- Anmeldung ----------
const anmeldung = () => `<form class="anmeldung" id="anmeldung"><h1>Urlaubsplaner</h1>
  <label>E-Mail<input name="mail" type="email" autocomplete="username" autocapitalize="none"></label>
  <label>Passwort<input name="pw" type="password" autocomplete="current-password"></label>
  <p class="fehler" role="alert"></p><button class="knopf">Anmelden</button>
  <button type="button" class="plus" data-a="pw-vergessen">Passwort vergessen</button></form>`;

// ---------- Zeichnen ----------
const SEITEN = { kalender, reisen, packliste, wuensche };
const TITEL = { kalender: 'Kalender', reisen: 'Reisen', packliste: 'Packen', wuensche: 'Wünsche' };
let vorher = null, gezeichnet = '';
function zeichne() {
  if (!sitzung) {
    if ($('#anmeldung')) return; // Eingaben nicht überschreiben
    $('#seite').innerHTML = anmeldung(); $('#tabs').innerHTML = $('#werkzeug').innerHTML = ''; vorher = null;
    return;
  }
  const h = decodeURIComponent(location.hash.slice(1)), id = h.startsWith('reise-') ? h.slice(6) : null;
  const seite = id ? 'reisen' : SEITEN[h] ? h : 'kalender', hier = id ? h : seite, m = $('#seite');
  const oben = hier === vorher ? m.scrollTop : 0;
  const inhalt = id ? reise(id) : SEITEN[seite]();
  // Unverändertes stehen lassen, sonst geht beim Abgleich ein gerade laufender Tipp verloren.
  if (hier !== vorher || inhalt !== gezeichnet) { m.innerHTML = gezeichnet = inhalt; m.scrollTop = oben; }
  vorher = hier;
  $('#werkzeug').innerHTML = seite === 'kalender' ? werkzeug() : '';
  $('#toast').classList.toggle('tief', seite !== 'kalender');
  $('#tabs').innerHTML = Object.keys(SEITEN).map(s => `<a href="#${s}" ${s === seite ? 'aria-current="page"' : ''}>${svg(s)}${TITEL[s]}</a>`).join('');
}

// ---------- Aktionen ----------
const punktBlatt = (titel, name, fertig) => blatt(titel, feld('text', name), f => f.text ? fertig(f.text) : 'Bitte etwas eingeben.', { knopf: 'Hinzufügen' });
const werBistDu = () => blatt('Wer benutzt dieses Handy?', auswahl('ich', 'Damit ist deine Farbe schon vorausgewählt.', PERSONEN, geraet.ich ?? 's'),
  f => { merke({ ich: f.ich, person: f.ich }); }, { knopf: 'Los geht’s', pflicht: true });

const AKTION = {
  zu, zurueck() { $('#toast').hidden = true; rueckgaengig?.(); },
  tag: ({ d }) => tippeTag(d),
  jahr({ n }) { jahr += +n; zeichne(); },
  ferien() { merke({ ferien: !geraet.ferien }); },
  stelle({ k, w }) { if (k === 'zeitraum') start = null; merke({ [k]: w === 'true' ? true : w === 'false' ? false : w }); },
  anspruch() {
    const g = p => String(bilanz({}, zustand.einstellungen.anspruch, jahr, p).gesamt).replace('.', ',');
    blatt(`Urlaubsanspruch ${jahr}`, `<div class="zwei">${feld('s', 'Steffi', g('s'), 'inputmode="decimal"')}${feld('d', 'David', g('d'), 'inputmode="decimal"')}</div>`, f => {
      const [s, d] = [f.s, f.d].map(x => x === '' ? NaN : Number(x.replace(',', '.')));
      if (![s, d].every(x => x >= 0 && x <= 366 && Number.isInteger(x * 2))) return 'Bitte ganze oder halbe Tage eingeben.';
      aendere('einstellungen', 'anspruch', { [`${jahr}/s`]: s, [`${jahr}/d`]: d });
    });
  },
  menue() {
    blatt('Einstellungen', auswahl('ich', 'Dieses Handy gehört', PERSONEN, geraet.ich ?? 's'), f => { merke({ ich: f.ich, person: f.ich }); }, {
      zusatz: cloud ? '<button type="button" class="knopf rot" data-a="abmelden">Abmelden</button>'
        : `<p class="hinweis">Testversion: Alles bleibt nur auf diesem Handy und wird noch nicht geteilt.</p>${config.beispiele ? '<button type="button" class="knopf rot" data-a="beispiele-weg">Beispieldaten löschen</button>' : ''}`,
    });
  },
  'beispiele-weg'() {
    for (const s of ['tage', 'reisen', 'wuensche']) for (const id in zustand[s]) entferne(s, id);
    zu();
  },
  async abmelden() { zu(); await cloud.abmelden(); },
  async 'pw-vergessen'() {
    const f = $('#anmeldung'), mail = f.mail.value.trim();
    if (!mail) { f.querySelector('.fehler').textContent = 'Bitte zuerst deine E-Mail eingeben.'; return; }
    try { await cloud.passwortVergessen(mail); toast('Falls es den Zugang gibt, kommt gleich eine E-Mail'); } catch { toast('Das hat nicht geklappt'); }
  },
  'reise-neu'() { reiseBlatt(neueId()); },
  'reise-bearbeiten': ({ id }) => reiseBlatt(id),
  'reise-weg'({ id }) { zu(); const z = entferne('reisen', id); location.hash = 'reisen'; toast('Reise gelöscht', z); },
  weg({ id, p }) { toast('Gelöscht', aendere('reisen', id, { [p]: WEG })); },
  'akt-neu': ({ id }) => punktBlatt('Neue Aktivität', 'Was habt ihr vor?', text => { aendere('reisen', id, { ['aktivitaeten/' + neueId()]: { text, ok: false, pos: Date.now() } }); }),
  'akt-haken'({ id, k }) { aendere('reisen', id, { [`aktivitaeten/${k}/ok`]: !zustand.reisen[id].aktivitaeten[k].ok }); },
  'link-neu'({ id }) {
    blatt('Neuer Link', feld('titel', 'Name', '', 'placeholder="z. B. Airbnb"') + feld('url', 'Adresse', '', 'type="url" inputmode="url" autocapitalize="none" placeholder="https://"'), f => {
      let u;
      try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(f.url) ? f.url : 'https://' + f.url); } catch { return 'Diese Adresse ist nicht gültig.'; }
      if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return 'Diese Adresse ist nicht gültig.';
      aendere('reisen', id, { ['links/' + neueId()]: { titel: f.titel || u.hostname.replace(/^www\./, ''), url: u.href, pos: Date.now() } });
    }, { knopf: 'Hinzufügen' });
  },
  budget({ id }) {
    const b = zustand.reisen[id].budget ?? {};
    blatt('Budget für euch beide', Object.entries(KATEGORIEN).map(([k, n]) => feld(k, `${n} in Euro`, b[k] ? String(b[k] / 100).replace('.', ',') : '', 'inputmode="decimal"')).join(''), f => {
      const w = {};
      for (const k in KATEGORIEN) if ((w['budget/' + k] = f[k] ? cent(f[k]) : 0) === null) return `Der Betrag für „${KATEGORIEN[k]}“ ist nicht gültig.`;
      aendere('reisen', id, w);
    });
  },
  ausgabe({ id, k }) {
    const a = zustand.reisen[id].ausgaben?.[k] ?? { kategorie: 'vorort', von: geraet.ich ?? 's', fuer: 'b' };
    blatt(k ? 'Ausgabe bearbeiten' : 'Neue Ausgabe', `<div class="zwei">${feld('betrag', 'Betrag in Euro', a.betrag ? (a.betrag / 100).toFixed(2).replace('.', ',') : '', 'inputmode="decimal"')}${auswahl('kategorie', 'Kategorie', KATEGORIEN, a.kategorie)}</div>
      ${feld('text', 'Wofür?', a.text)}<div class="zwei">${auswahl('von', 'Bezahlt von', PERSONEN, a.von)}${auswahl('fuer', 'Für wen?', { b: 'Beide, je zur Hälfte', s: 'Nur Steffi', d: 'Nur David' }, a.fuer)}</div>`, f => {
      const betrag = cent(f.betrag);
      if (!betrag) return 'Bitte einen gültigen Betrag eingeben.';
      const p = 'ausgaben/' + (k ?? neueId());
      aendere('reisen', id, { [p + '/betrag']: betrag, [p + '/text']: f.text || KATEGORIEN[f.kategorie], [p + '/kategorie']: f.kategorie, [p + '/von']: f.von, [p + '/fuer']: f.fuer, [p + '/pos']: a.pos ?? Date.now() });
    });
  },
  ausgleich({ id }) {
    const s = schulden(zustand.reisen[id].ausgaben), [von, fuer] = s > 0 ? ['d', 's'] : ['s', 'd'];
    toast('Als bezahlt eingetragen', aendere('reisen', id, { ['ausgaben/' + neueId()]: { betrag: Math.abs(s), text: 'Rückzahlung', von, fuer, ausgleich: true, kategorie: 'vorort', pos: Date.now() } }));
  },
  'pack-haken'({ id, k }) { aendere('packliste', id, { [`punkte/${k}/ok`]: !zustand.packliste[id].punkte[k].ok }); },
  'pack-weg'({ id, k }) { toast('Punkt gelöscht', aendere('packliste', id, { ['punkte/' + k]: WEG })); },
  'pack-neu': ({ id }) => punktBlatt(zustand.packliste[id].name, 'Was soll mit?', text => { aendere('packliste', id, { ['punkte/' + neueId()]: { text, ok: false, pos: Date.now() } }); }),
  'kat-neu': () => punktBlatt('Neue Kategorie', 'Name', name => { aendere('packliste', neueId(), { name, pos: Date.now(), punkte: {} }); }),
  'kat-weg'({ id }) { toast('Kategorie gelöscht', entferne('packliste', id)); },
  'haken-weg'() {
    const z = Object.entries(zustand.packliste).flatMap(([id, k]) => {
      const w = Object.fromEntries(Object.entries(k.punkte ?? {}).filter(([, p]) => p.ok).map(([pid]) => [`punkte/${pid}/ok`, false]));
      return Object.keys(w).length ? [aendere('packliste', id, w)] : [];
    });
    toast('Alle Haken entfernt', () => z.forEach(f => f()));
  },
  wunsch({ id }) {
    const w = zustand.wuensche[id] ?? {};
    blatt(id ? 'Ziel bearbeiten' : 'Neues Ziel', feld('ziel', 'Wohin?', w.ziel) + feld('notiz', 'Notiz (freiwillig)', w.notiz), f => {
      if (!f.ziel) return 'Bitte ein Ziel eingeben.';
      aendere('wuensche', id ?? neueId(), { ziel: f.ziel, notiz: f.notiz, pos: w.pos ?? Date.now() });
    }, { zusatz: id ? `<button type="button" class="knopf rot" data-a="wunsch-weg" data-id="${esc(id)}">Ziel löschen</button>` : '' });
  },
  'wunsch-weg'({ id }) { zu(); toast('Ziel gelöscht', entferne('wuensche', id)); },
  'wunsch-planen'({ id }) { const neu = neueId(); reiseBlatt(neu, { ziel: zustand.wuensche[id].ziel, status: 'geplant' }, () => aendere('wuensche', id, { reise: neu })); },
  stern({ id, p, n }) { aendere('wuensche', id, { ['sterne/' + p]: zustand.wuensche[id].sterne?.[p] === +n ? 0 : +n }); },
};

document.addEventListener('click', e => {
  if (e.target.id === 'blatt' && !e.target.dataset.pflicht) return zu();
  const b = e.target.closest('[data-a]');
  if (!b) return;
  AKTION[b.dataset.a]({ ...b.dataset });
  // Eigene Änderungen sofort zeigen.
  if (geplant || ['ferien', 'stelle'].includes(b.dataset.a)) { geplant = false; zeichne(); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, k === 'pw' ? v : v.trim()]));
  const fehler = e.target.querySelector('.fehler');
  if (e.target.id === 'anmeldung') {
    try { await cloud.anmelden(f.mail, f.pw); } catch (x) {
      fehler.textContent = x.code === 'auth/network-request-failed' ? 'Keine Verbindung. Bitte später noch einmal versuchen.'
        : x.code === 'auth/too-many-requests' ? 'Zu viele Versuche. Bitte kurz warten.' : 'E-Mail oder Passwort stimmt nicht.';
    }
    return;
  }
  const meldung = speichern?.(f);
  if (typeof meldung === 'string') { fehler.textContent = meldung; return; }
  zu(); zeichne();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#blatt').dataset.pflicht) zu(); });
addEventListener('hashchange', () => { start = null; zu(); zeichne(); });
// Nach Mitternacht oder langem Schlaf stimmen Countdown und "heute" sonst nicht.
document.addEventListener('visibilitychange', () => { if (!document.hidden) zeichne(); });

// ---------- Start ----------
function fuellePackliste() {
  if (zustand.einstellungen.app?.packliste) return;
  for (const [id, k] of Object.entries(standardPackliste())) aendere('packliste', id, k);
  aendere('einstellungen', 'app', { packliste: true });
}
function beispiele() {
  if (zustand.einstellungen.app?.beispiele) return;
  const tage = (p, von, bis, w) => Object.fromEntries(arbeitstage(von, bis).map(d => [`${p}/${d}`, w]));
  aendere('tage', '2027', { ...tage('s', '2027-05-18', '2027-05-28', 'U'), ...tage('d', '2027-05-18', '2027-05-26', 'U'), ...tage('s', '2027-03-25', '2027-03-25', 'u'), ...tage('d', '2027-02-08', '2027-02-08', 'G'), 's/2027-12-24': 'U', 'd/2027-12-24': 'U' });
  aendere('reisen', 'bsp', { ziel: 'Gardasee', von: '2027-05-15', bis: '2027-05-26', status: 'geplant', budget: { anreise: 25000, unterkunft: 80000, vorort: 60000 },
    aktivitaeten: { a: { text: 'Wanderung am Monte Baldo', pos: 1 }, b: { text: 'Bootstour', pos: 2 } }, links: { a: { titel: 'Airbnb', url: 'https://www.airbnb.de/', pos: 1 } },
    ausgaben: { a: { text: 'Anzahlung Unterkunft', betrag: 24000, von: 's', fuer: 'b', kategorie: 'unterkunft', pos: 1 }, b: { text: 'Vignette', betrag: 1280, von: 'd', fuer: 'b', kategorie: 'anreise', pos: 2 } } });
  aendere('wuensche', 'b1', { ziel: 'Lofoten', notiz: 'Mit dem Auto, Mitternachtssonne', sterne: { s: 5, d: 4 }, pos: 1 });
  aendere('wuensche', 'b2', { ziel: 'Lissabon', notiz: '', sterne: { s: 4, d: 3 }, pos: 2 });
  aendere('einstellungen', 'app', { beispiele: true });
}

let geplant = false;
const melde = () => { if (!geplant) { geplant = true; queueMicrotask(neu); } };
// Solange ein Finger auf dem Bildschirm liegt, wartet die Aktualisierung vom anderen Handy.
let finger = false;
const neu = () => { if (!finger) { geplant = false; zeichne(); } };
addEventListener('pointerdown', () => { finger = true; }, true);
for (const art of ['pointerup', 'pointercancel']) addEventListener(art, () => setTimeout(() => { finger = false; if (geplant) neu(); }, 60), true);
if (config.firebase) {
  $('#seite').innerHTML = '<p class="leer">Einen Moment …</p>';
  verbinde(config.firebase, {
    melde, bereit: fuellePackliste,
    angemeldet() { sitzung = true; zeichne(); if (!geraet.ich) werBistDu(); },
    abgemeldet() { sitzung = false; zu(); zeichne(); },
    fehler(x) { console.error(x); toast(x.code === 'permission-denied' ? 'Dieser Zugang ist nicht freigeschaltet' : 'Speichern hat nicht geklappt'); },
  }).then(c => { cloud = c; setzeAblage(c); }).catch(x => { console.error(x); $('#seite').innerHTML = '<p class="leer">Die App konnte nicht geladen werden. Bitte einmal mit Internet öffnen.</p>'; });
} else {
  setzeAblage(lokaleAblage('urlaub-test', melde));
  fuellePackliste();
  if (config.beispiele) beispiele();
  zeichne();
  if (!geraet.ich) werBistDu();
}
if ('serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => {});
