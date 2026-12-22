// Geheime Erfolge in den Einstellungen. Gespeichert in S.settings.achievements = { id: Zeitstempel }.
// Nur Spaß: schaltet nichts frei, ändert keine Lerndaten.

import * as S from './store.js';
import { h } from './ui.js';
import { t, loc } from './i18n.js';

export const ACH = [
  { id: 'regenbogen', icon: '🌈', title: 'Regenbogen', text: 'Alle sechs Akzentfarben ausprobiert.', hint: 'Kein Farbton bleibt ungetragen.' },
  { id: 'nachteule', icon: '🦉', title: 'Nachteule', text: 'Die Einstellungen zwischen Mitternacht und vier Uhr geöffnet.', hint: 'Wer spät noch schraubt …' },
  { id: 'neugier', icon: '🔍', title: 'Neugier', text: 'Nach etwas Geheimem gesucht.', hint: 'Wer sucht, der findet.' },
  { id: 'sternstunde', icon: '✨', title: 'Sternstunde', text: 'Siebenmal auf das Studymanabu-Symbol geklickt.', hint: 'Siebenmal anklopfen.' },
  { id: 'perfektionist', icon: '💎', title: 'Perfektionist', text: 'Die Behaltensrate auf 97 % gestellt.', hint: 'Höher geht es nicht.' },
  { id: 'zeitreise', icon: '⏳', title: 'Zeitreise', text: 'Eine Sicherung wiederhergestellt.', hint: 'Zurück in die Vergangenheit.' },
  { id: 'weltenbummler', icon: '🌍', title: 'Weltenbummler', text: 'Die Sprache gewechselt.', hint: 'Andere Länder, andere Wörter.' },
  { id: 'stratege', icon: '🧭', title: 'Stratege', text: 'Ein Lern-Profil übernommen.', hint: 'Wer einen Plan hat …' },
  { id: 'rundgang', icon: '🗝️', title: 'Rundgang', text: 'Alle sieben Bereiche der Einstellungen besucht.', hint: 'Jede Tür einmal öffnen.' },
  { id: 'sicher', icon: '🛡️', title: 'Sicher ist sicher', text: 'Eine Sicherung von Hand angelegt.', hint: 'Doppelt hält besser.' },
  { id: 'geheimcode', icon: '🎮', title: 'Geheimcode', text: 'Den legendären Code eingegeben.', hint: 'Ein Code aus alten Zeiten.' },
  { id: 'meister', icon: '👑', title: 'Meister der Einstellungen', text: 'Alle geheimen Erfolge gefunden.', hint: 'Finde alles.', crown: true },
];

// Zusätzlich im Browser-Speicher: Das Wiederherstellen einer alten Sicherung soll keine Erfolge löschen.
const LSK = 'sc:achievements';
const local = () => { try { return JSON.parse(localStorage.getItem(LSK) || '{}'); } catch { return {}; } };
const got = () => ({ ...local(), ...(S.settings.achievements || {}) });
function save(all) { S.setSetting('achievements', all); try { localStorage.setItem(LSK, JSON.stringify(all)); } catch { /* egal */ } }
/** Beim Start: beide Listen zusammenführen und eine vor dem Neuladen ausgelöste Meldung nachholen. */
export function resume() {
  const all = got();
  if (JSON.stringify(all) !== JSON.stringify(S.settings.achievements || {})) save(all);
  let pend = null; try { pend = localStorage.getItem('sc:achievementToast'); localStorage.removeItem('sc:achievementToast'); } catch { /* egal */ }
  const a = pend && ACH.find((x) => x.id === pend);
  if (a) setTimeout(() => toast(a), 900);
  // Krönung nachholen, falls sie durch ein Neuladen verloren ging
  if (!has('meister') && ACH.filter((x) => !x.crown).every((x) => has(x.id))) setTimeout(() => unlock('meister'), a ? 5600 : 900);
}
export const has = (id) => !!got()[id];
export const count = () => ACH.filter((a) => has(a.id)).length;

/** Schaltet einen Erfolg frei (einmalig) und zeigt die goldene Meldung. */
export function unlock(id, { later = false } = {}) {
  if (has(id) || !ACH.some((a) => a.id === id)) return false;
  save({ ...got(), [id]: Date.now() });
  if (later) { try { localStorage.setItem('sc:achievementToast', id); } catch { /* egal */ } } else toast(ACH.find((a) => a.id === id));
  const rest = ACH.filter((a) => !a.crown);
  if (id !== 'meister' && rest.every((a) => has(a.id))) setTimeout(() => unlock('meister'), 1800);
  window.dispatchEvent(new CustomEvent('sc:achievement', { detail: id }));
  return true;
}

let queue = Promise.resolve();
function toast(a) {
  queue = queue.then(() => new Promise((done) => {
    const el = h('div', { class: 'ach-toast' + (a.crown ? ' crown' : ''), role: 'status', 'aria-live': 'polite' },
      h('span', { class: 'ach-sparks', 'aria-hidden': 'true' }, Array.from({ length: 12 }, (_, i) => h('i', { style: { '--i': i } }))),
      h('span', { class: 'ach-medal' }, a.icon),
      h('span', { class: 'ach-txt' }, h('small', {}, t('Erfolg freigeschaltet')), h('b', {}, t(a.title)), h('span', {}, t(a.text))));
    document.body.append(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); el.classList.add('hide'); setTimeout(() => { el.remove(); done(); }, 450); }, 4200);
  }));
}

/** Sammlung für „Über Studymanabu“: gefundene golden, gesperrte als Rätsel. */
export function collection() {
  const n = count();
  const grid = h('div', { class: 'ach-grid' }, ACH.map((a) => {
    const when = got()[a.id];
    return when
      ? h('div', { class: 'ach-card on' + (a.crown ? ' crown' : ''), title: new Date(when).toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' }) },
        h('span', { class: 'ach-medal' }, a.icon), h('b', {}, t(a.title)), h('small', {}, t(a.text)))
      : h('div', { class: 'ach-card' }, h('span', { class: 'ach-medal' }, '?'), h('b', {}, '???'), h('small', {}, t(a.hint)));
  }));
  return h('div', { class: 'ach-wrap' },
    h('div', { class: 'ach-head' }, h('h3', {}, t('Geheime Erfolge')), h('span', { class: 'ach-count' }, `${n} / ${ACH.length}`)),
    h('div', { class: 'ach-bar', style: { '--p': (n / ACH.length * 100) + '%' } }),
    n ? null : h('p', { class: 'ach-intro' }, t('In den Einstellungen sind Erfolge versteckt. Probier dich durch.')),
    grid);
}

// ---------- kleine Zähler für die Auslöser ----------
const seen = { accents: new Set(), sections: new Set(), clicks: 0, keys: [] };
export function sawAccent(k) { seen.accents.add(k); (S.settings.accentsTried || []).forEach((x) => seen.accents.add(x)); S.setSetting('accentsTried', [...seen.accents]); if (seen.accents.size >= 6) unlock('regenbogen'); }
export function sawSection(id, total) { seen.sections.add(id); if (seen.sections.size >= total) unlock('rundgang'); }
export function iconClick() { if (++seen.clicks >= 7) { seen.clicks = 0; unlock('sternstunde'); } }
export function searched(q) { if (/erfolg|geheim|easter|achievement|secret|versteckt|hidden/i.test(q)) unlock('neugier'); }
export function opened() { const hr = new Date().getHours(); if (hr >= 0 && hr < 4) unlock('nachteule'); }
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
export function key(e) {
  seen.keys.push(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  seen.keys = seen.keys.slice(-KONAMI.length);
  if (seen.keys.join() === KONAMI.join()) { seen.keys = []; unlock('geheimcode'); }
}
