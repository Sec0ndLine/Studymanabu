// Der Pausen-Helfer beim Üben: Nach der Lernzeit nimmt das aktive Mini die nächste Karte weg, bis Pause gemacht ist.
// Der Zustand kommt aus pause.js, das Schauspiel aus pauseActs.js. Karten und Lernstand werden dabei nie verändert.

import * as S from './store.js';
import * as P from './pause.js';
import { h, toast } from './ui.js';
import { t, tn, loc } from './i18n.js';
import { activeMini } from './miniTime.js';
import { WEAPONS } from '../werkstatt/pixel.js';
import { AUS, E, Figur, zug } from './pauseStage.js';
import { Szene, stupse, arten } from './pauseActs.js';
import { Funk, REDE } from './pauseTalk.js';
import { zimmer } from './pauseRoom.js';

// ---------- Wer es wie macht ----------
const WEICH = new Set('slime jelly drop ball sheet flame cloud moon star heart gem whale snail frog teru candle cup cap onigiri egg bulb globe hourglass inkwell'.split(' '));
const STARK = new Set('yeti ogre golem gazer mimic spider imp reaper box trunk skull hood cactus daruma book'.split(' '));
const SCHARF = new Set('shield knight samurai pencil'.split(' '));
const LEISE = new Set('cat fox owl chick penguin snake'.split(' '));
/** Welche Masche zu einem Körper passt. */
export function artVon(sp) {
  const b = sp.body, teile = sp.parts || [];
  if (sp.secret || WEICH.has(b)) return 'schleim';
  if (WEAPONS.has(b) || SCHARF.has(b)) return 'schwert';
  if (STARK.has(b)) return 'yeti';
  return LEISE.has(b) || teile.includes('cattail') ? 'katze' : 'hund';
}
/** Miau sagt nur, wer eine Katze ist. Alle anderen sprechen normal. */
function stimmeVon(sp) {
  const b = sp.body;
  return sp.secret ? 'alle' : WEAPONS.has(b) ? 'schwert' : b === 'slime' || b === 'jelly' ? 'schleim' : b === 'cat' || sp.kind === 'cat' ? 'katze' : b === 'yeti' || b === 'ogre' ? 'yeti' : 'alle';
}
// Wer noch kein Mini hat, bekommt so lange dieses.
const LEIH = { seed: 4711, name: 'Blubb', farbe: '#7fc48a', akzent: '#c9f29a', temperament: 'sanft', sp: { kind: 'slime', body: 'slime', parts: ['drip', 'gleam', 'blush'], extra: [], final: [], look: { seat: 11, eye: 1, mouth: 0, tall: 0, broad: 0 } } };
const wer = () => activeMini() || LEIH;

// ---------- Uhr: eine für die ganze App, sie überlebt Seitenwechsel und Neustart ----------
export const pauseOn = () => S.settings.pauseOn === true;
let s = null, da = null, gemerkt = 0;
const jetzt = () => Date.now();
const merke = () => { gemerkt = s.eingabe; S.setSetting('pauseState', s); };
function setze(n) {
  const alt = s; s = n;
  if (n.phase !== alt.phase || n.versuche !== alt.versuche) merke();
  if (n.phase !== alt.phase) {
    if (da) da.wechsel(alt.phase);
    else if (n.phase === 'zurueck' && alt.phase === 'pause') toast(t('Deine Pause ist um. Du kannst weiterlernen.'));
  }
  return n !== alt;
}
const tut = () => { if (s && pauseOn()) setze(P.eingabe(s, jetzt())); };
/** Solange die Pause im Hardcore-Modus aussteht, bleibt der Helfer, wie er ist. */
export const pauseFest = () => pauseOn() && P.fest(s);
/** Nach einer Änderung in den Einstellungen. */
export function pauseNeu() {
  if (!pauseOn()) { s = null; S.setSetting('pauseState', null); return; }
  s = s ? P.stelle(s, P.wahl(S.settings)) : P.lade(S.settings.pauseState, jetzt(), P.wahl(S.settings)); merke();
}
export function installPause() {
  if (pauseOn()) { s = P.lade(S.settings.pauseState, jetzt(), P.wahl(S.settings)); if (s.phase === 'pause') s = P.takt(s, jetzt()); }
  for (const e of ['pointerdown', 'keydown', 'wheel', 'input']) addEventListener(e, tut, { capture: true, passive: true });
  setInterval(() => { if (!s || !pauseOn()) return; setze(P.takt(s, jetzt(), !!da?.offen())); da?.schlag(); }, 500);
  setInterval(() => { if (s && pauseOn() && s.eingabe !== gemerkt) merke(); }, 15000);
  // Eine abgebrochene Szene ist kein Fehler.
  addEventListener('unhandledrejection', (e) => { if (e.reason === AUS) e.preventDefault(); });
  addEventListener('pagehide', () => { if (s && pauseOn()) merke(); });
}

const uhr = (ms) => { const n = Math.ceil(ms / 1000); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
const minuten = (ms) => { const n = Math.max(1, Math.ceil(ms / P.MIN)); return tn('{n} Minute', '{n} Minuten', n); };
const dunkel = () => { const d = document.documentElement.dataset.theme; return d ? d === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };

/** Hängt den Helfer an eine Übung. redraw zeichnet die Übung neu. */
export function pauseHelper({ root, view, redraw }) {
  if (!s) pauseNeu();
  const wenig = matchMedia('(prefers-reduced-motion: reduce)'), ruhig = () => wenig.matches;
  const pet = wer(), name = pet.name || 'Mini';
  const hinten = h('div', { class: 'pz-lage hinten', 'aria-hidden': 'true' }), vorn = h('div', { class: 'pz-lage vorn', 'aria-hidden': 'true' });
  const buehne = h('div', { class: 'pz-stage', tabindex: '-1' }, hinten, vorn), steuer = h('div', { class: 'pz-steuer' }), sagt = h('div', { class: 'pz-sagt', role: 'status' });
  const rest = h('span', { class: 'pz-rest' }), frueh = h('button', { class: 'btn ghost', onclick: () => oeffnePause() }, t('Pause')), kopf = h('span', { class: 'pz-kopf' }, rest, frueh);
  const figur = new Figur(pet, vorn, { ruhig }), art = artVon(figur.sp), stimme = stimmeVon(figur.sp), masche = arten[art];
  const B = { el: buehne, karte: null, aktion: null, hinten, vorn, figur };
  B.funk = new Funk(B, ruhig, t('Geduld'));
  B.leeren = () => {
    hinten.replaceChildren(); vorn.replaceChildren(figur.el); figur.el.querySelectorAll('.dran').forEach((e) => e.remove());
    for (const e of [B.karte, B.aktion, buehne, ...B.aktion.children]) e.style.transform = e.style.opacity = e.style.translate = e.style.transformOrigin = '';
    B.karte.classList.remove('weg', 'verdeckt'); B.aktion.classList.remove('weg');
  };
  root.classList.add('pz');
  let lauf = 0, spielt = false, waehlt = false, wahlMin = 0, stupsNr = 0, umSeit = 0, gesagt = '', freuBis = 0, aufBis = 0, gewechselt = '', ruht = null, zu = false;
  const sage = (text) => { if (!text) return; sagt.textContent = ''; setTimeout(() => { sagt.textContent = text; }, 60); };
  const steht = () => !zu && buehne.isConnected && !!B.karte;
  const gesperrt = () => s.phase === 'sperre';

  // ---------- Szenen ----------
  /** Spielt eine Szene. Was vorher lief, hört an seiner nächsten Wartestelle auf. */
  async function spiele(fn) {
    if (!steht()) return false;
    const id = ++lauf, k = B.karte; spielt = true;
    try { await fn(new Szene(B, () => lauf === id && B.karte === k && buehne.isConnected)); return lauf === id; } catch (e) { if (e !== AUS) throw e; return false; } finally { if (lauf === id) spielt = false; }
  }
  /** Steht ohne Auftritt da: nach dem Neuladen, beim Zurückkommen und ohne Bewegung. */
  function stelle() {
    if (!steht()) return;
    lauf++; spielt = false; B.leeren(); const z = new Szene(B, () => true); z.grund();
    if (gesperrt()) { Object.assign(figur, z.sitzplatz(2.2)); B.karte.classList.add('verdeckt'); fort(s.hart); }
    if (s.phase === 'zurueck') figur.mood = 1;
    if (ruhig()) figur.el.animate([{ opacity: 0 }, { opacity: 1 }], 350);
    beschrifte();
  }
  /** Im Hardcore-Modus ist auch der Knopf weg. */
  function fort(v) { B.aktion.classList.toggle('fort', v); B.aktion.inert = v; }
  const kommtWieder = async (z) => {
    const tueren = [...vorn.querySelectorAll('.tuer')]; figur.el.querySelectorAll('.dran').forEach((e) => e.remove());
    if (tueren.length) { vorn.querySelectorAll('.hand').forEach((e) => e.remove()); tueren.forEach((e) => e.classList.add('auf')); B.karte.classList.remove('weg'); await z.warte(240); }
    figur.cv.style.clipPath = ''; Object.assign(figur, { mood: 0, gape: 0, arms: '', shut: false, talk: false, wackel: 0, flip: 1, w: 0 });
    const [x, y] = z.stange, draussen = figur.x > z.W + 20, kommt = z.herein();
    if (!draussen) await z.nach(figur, { x, y, r: 0, sx: 1, sy: 1, gr: z.g }, 280, E.weich, 40);
    await kommt; await z.warte(160);
  };
  function dazwischen(n) { // n: wie oft schon versucht wurde
    if (ruhig()) { stelle(); return; }
    const akte = [masche.eins, masche.zwei, masche.drei, masche.sitzt];
    spiele(async (z) => {
      if (s.hart) {
        if (n) { await masche.nein(z); return; }
        fort(false); await z.herein(); await z.warte(260); await akte[s.runde % 3].call(masche, z); beschrifte(); await z.warte(350); await masche.greif(z); fort(true); return;
      }
      if (!akte[n]) { await masche.nein(z); return; }
      if (n) await kommtWieder(z); else { await z.herein(); await z.warte(260); }
      await akte[n].call(masche, z);
    }).then((fertig) => { if (fertig && steht()) beschrifte(); });
  }
  function versuche() {
    if (!gesperrt() || spielt) return; // er ist noch beschäftigt, der nächste Klick zählt wieder
    if (waehlt) { waehlt = false; steuere(); }
    setze(P.versuch(s)); if (s.hart || s.versuche === P.SITZT_AB) sage(t('{x} gibt die Karte nicht her.', { x: name }));
    dazwischen(Math.min(s.versuche, 4));
  }
  async function stupsen() { while (s.phase === 'stups' && !waehlt && !ruhig() && steht()) { const fertig = await spiele(async (z) => { await z.warte(stupsNr ? 3600 : 500); await stupse[stupsNr++ % stupse.length](z); }); if (!fertig) return; } }
  function beruhige() {
    if (!steht()) return;
    if (ruhig()) { figur.mood = 2; return; }
    if (spielt && gesperrt()) { stelle(); if (s.hart) B.karte.classList.add('weg'); } // die Szene bricht ab, das Ergebnis bleibt
    spiele(async (z) => { if (figur.x > z.W) return; Object.assign(figur, { gape: 0, arms: '', talk: false, wackel: 0 }); await z.nach(figur, { r: 0, w: 0, sx: 1, sy: .9 }, 300); await z.nach(figur, { sy: 1 }, 260); figur.mood = 2; });
  }

  // ---------- Was er sagt ----------
  function rede() {
    if (!steht()) return;
    const an = s.phase === 'stups' || gesperrt(); if (waehlt || !an) umSeit = 0; else umSeit ||= performance.now();
    const w = waehlt || !an ? 0 : P.wut(s, performance.now() - umSeit); figur.wut = w;
    const text = waehlt ? (an ? t('Na endlich! Wie lange?') : t('Gute Idee. Wie lange?')) : !an ? '' : s.phase === 'stups' ? (w ? t('Letzte Karte. Dann ist Pause!') : tn('{n} Minute ist um.', '{n} Minuten sind um.', s.lern) + ' ' + t(REDE[stimme][0])) : t(REDE[stimme][w]);
    // Während er die Karte stiehlt, schweigt er. Danach sagt er, was er davon hält.
    const zeigt = text && (waehlt || s.phase === 'stups' || !spielt);
    B.funk.sage(zeigt ? { name, geduld: 4 - w, text, wut: w, frei: !gesperrt() } : null); if (!zeigt) figur.talk = false;
    if (zeigt && text !== gesagt) { gesagt = text; if (w || waehlt) sage(`${name}: ${text}`); }
  }

  // ---------- Knöpfe ----------
  function beschrifte() {
    if (!steht()) return;
    if (s.phase === 'zurueck') { B.aktion.replaceChildren(); return; }
    if (!gesperrt()) return;
    const wort = B.karte.classList.contains('weg') || vorn.querySelector('.tuer') ? t('Karte ziehen') : t('Antwort zeigen');
    let b = B.aktion.querySelector('.pz-hol'); if (!b) { b = h('button', { class: 'btn pz-hol', onclick: (e) => { e.stopPropagation(); versuche(); } }); B.aktion.replaceChildren(b); }
    if (b.dataset.wort !== wort) { b.dataset.wort = wort; b.replaceChildren(wort + ' ', h('kbd', {}, t('Leertaste'))); }
  }
  function steuere() {
    const hier = steuer.contains(document.activeElement); root.classList.toggle('pz-zu', gesperrt() || s.phase === 'zurueck'); buehne.classList.toggle('gesperrt', gesperrt()); root.classList.toggle('pz-wahl', waehlt); steuer.replaceChildren();
    if (s.phase === 'pause') return;
    if (s.phase === 'zurueck') { steuer.append(h('button', { class: 'btn primary lg pz-weiter', onclick: () => setze(P.weiter(s, jetzt())) }, t('Weiterlernen'))); return; }
    if (waehlt) {
      const ab = P.mindestens(s), zahl = h('input', { type: 'number', min: ab, max: P.PAUSE.max, value: wahlMin, inputmode: 'numeric', 'aria-label': t('Pause in Minuten') }), regler = h('input', { type: 'range', class: 'set-range', min: ab, max: P.PAUSE.max, value: wahlMin, 'aria-label': t('Pause in Minuten') });
      const zeig = (v) => { wahlMin = v; regler.value = v; regler.style.setProperty('--fill', (v - ab) / Math.max(1, P.PAUSE.max - ab) * 100 + '%'); regler.setAttribute('aria-valuetext', minuten(v * P.MIN)); }; zeig(wahlMin);
      regler.oninput = () => { zeig(+regler.value); zahl.value = regler.value; };
      zahl.oninput = () => { const v = Math.round(+zahl.value); if (zahl.value && v >= ab && v <= P.PAUSE.max) zeig(v); };
      zahl.onchange = () => { zeig(Math.min(P.PAUSE.max, Math.max(ab, Math.round(+zahl.value) || wahlMin))); zahl.value = wahlMin; };
      const los = () => { waehlt = false; setze(P.pausiere(s, jetzt(), wahlMin)); }; zahl.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); zahl.onchange(); los(); } };
      steuer.append(h('div', { class: 'pz-wann' }, h('b', {}, t('Pause')), regler, h('span', { class: 'pz-min' }, zahl, ' min'), h('div', { class: 'pz-tun' }, h('button', { class: 'btn primary lg pz-los', onclick: los }, t('Pause starten')), h('button', { class: 'btn ghost lg', onclick: dochNicht }, t('Doch nicht')))));
      return;
    }
    if (s.phase === 'lernen') return;
    const ja = h('button', { class: 'btn primary lg pz-ja', onclick: oeffnePause }, t('Ich mache jetzt Pause')); steuer.append(ja); if (hier) ja.focus();
    if (s.hart) steuer.append(h('small', {}, gesperrt() ? t('Hardcore-Modus: Weiter geht es erst nach der Pause.') : t('Diese Karte kannst du noch fertig machen.')));
    else if (P.aufschubFrei(s, jetzt())) {
      const k = h('button', { class: 'pz-not', 'aria-label': t('Morgen ist Prüfung. Fünf Sekunden gedrückt halten für zehn Minuten mehr.') }, h('span', {}, t('Morgen ist Prüfung'))); steuer.append(h('div', { class: 'pz-notplatz' }, k, h('div', { class: 'klammer' }))); halte(k);
    } else steuer.append(h('small', {}, t('Aufschub für heute verbraucht')));
  }
  function oeffnePause() { if (waehlt || s.phase === 'pause' || s.phase === 'zurueck') return; waehlt = true; wahlMin = s.pause; beruhige(); steuere(); schlag(); steuer.querySelector('.pz-los')?.focus(); }
  function dochNicht() {
    waehlt = false; steuere(); schlag(); figur.mood = 0;
    if (!gesperrt()) { stelle(); if (s.phase === 'stups') stupsen(); }
    (steuer.querySelector('.pz-ja') || B.aktion?.querySelector('button'))?.focus({ preventScroll: true });
  }
  /** Fünf Sekunden halten. Das Mini verlässt die Bühne und hängt sich an die Schrift. */
  function halte(k) {
    let an = false, klammer = null;
    const los = (e) => {
      if (an || e.type === 'keydown' && (e.repeat || ![' ', 'Enter'].includes(e.key)) || e.type === 'pointerdown' && e.button) return;
      e.preventDefault(); k.focus({ preventScroll: true }); an = true; if (e.pointerId != null) k.setPointerCapture?.(e.pointerId);
      klammer = new Figur(pet, k.nextSibling, { gr: 1.5, ruhig }); Object.assign(klammer, { arms: 'flail', gaze: [-3, 0], wackel: ruhig() ? 0 : 2.5 }); figur.alpha = 0;
      zug(5000, (f) => { k.style.setProperty('--h', f); if (klammer && !ruhig()) { klammer.x = Math.sin(f * 90) * (1 + f * 3) - f * 6; k.style.transform = `translateX(${(Math.sin(f * 90) * (1 + f * 1.5)).toFixed(1)}px)`; klammer.gape = f > .7 ? .6 : 0; } }, () => an && k.isConnected)
        .then(() => { figur.alpha = 1; an = false; klammer?.weg(); sage(t('Zehn Minuten mehr.')); setze(P.aufschub(s, jetzt())); }).catch((x) => { if (x !== AUS) throw x; });
    };
    const ab = (e) => { if (!an || e.type === 'keyup' && ![' ', 'Enter'].includes(e.key)) return; e.preventDefault?.(); an = false; klammer?.weg(); klammer = null; k.style.setProperty('--h', 0); k.style.transform = ''; figur.alpha = 1; };
    k.onpointerdown = k.onkeydown = los; k.onpointerup = k.onpointercancel = k.onkeyup = k.onblur = k.onlostpointercapture = ab; k.oncontextmenu = (e) => e.preventDefault();
  }

  // ---------- Pausenzimmer ----------
  const raum = h('div', { class: 'pz-raum', tabindex: '-1' }), platz = h('div', { class: 'pz-zimmer' }), zeit = h('div', { class: 'pz-uhr', role: 'timer' }), bis = h('p', {});
  raum.append(platz, zeit, bis);
  function baueRaum() {
    if (!raum.isConnected) return;
    const g = Math.max(2, Math.min(5, Math.floor(Math.min((view.clientWidth - 32) / 148, (view.clientHeight - 230) / 84)))), key = g + '|' + dunkel(); if (platz.dataset.g === key && ruht) return;
    platz.dataset.g = key; ruht?.weg(); const b = zimmer(g, dunkel(), ruhig()); platz.replaceChildren(b.el); platz.style.width = b.W * g + 'px';
    ruht = new Figur(pet, platz, { gr: g, sitz: true, ruhig }); Object.assign(ruht, { x: 82 * g, y: 67 * g, mood: 2 });
  }
  function raumUhr() {
    const r = P.rest(s, jetzt()); zeit.textContent = uhr(r); bis.textContent = t('Pause bis {x} Uhr', { x: new Date(jetzt() + r).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }) });
    if (!ruht) return; const wach = r < Math.min(20000, s.dauer / 10); ruht.mood = wach || performance.now() < aufBis ? 0 : 2; if (wach && !ruht.wach) { ruht.wach = true; ruht.springe(); }
  }

  // ---------- Takt ----------
  let kopfWar = '';
  function schlag() {
    if (zu) return; if (s.phase === 'pause' && raum.isConnected) raumUhr();
    const text = P.lernt(s) ? (s.phase === 'stups' ? t('Zeit ist um') : P.steht(s, jetzt()) ? t('angehalten, noch {n} min', { n: Math.ceil(P.rest(s, jetzt()) / P.MIN) }) : t('noch {n} min', { n: Math.ceil(P.rest(s, jetzt()) / P.MIN) })) : '';
    if (text !== kopfWar) rest.textContent = kopfWar = text; frueh.hidden = !P.lernt(s) || waehlt; frueh.textContent = t('Pause');
  }
  const redet = setInterval(rede, 100);
  // Er lebt leise mit: schaut dem Zeiger nach, freut sich, wird gegen Ende müde.
  let zeiger = null; const folgt = (e) => { zeiger = [e.clientX, e.clientY, performance.now()]; }; addEventListener('pointermove', folgt, { passive: true });
  const lebt = setInterval(() => {
    if (!steht() || spielt || waehlt || ruhig()) return; const n = performance.now();
    if (s.phase === 'lernen') { const a = P.anteil(s); figur.mood = n < freuBis ? 1 : a > .97 || a > .8 && Math.floor(n / 4000) % 3 === 0 ? 2 : 0; }
    const r = buehne.getBoundingClientRect(), k = (v, w) => Math.max(-w, Math.min(w, Math.round(v)));
    figur.gaze = !zeiger || n - zeiger[2] > 4000 ? [0, 0] : [k((zeiger[0] - r.left - figur.x) / 70, 3), k((zeiger[1] - r.top - figur.y + 44) / 80, 2)];
  }, 130);
  let breit = 0, hoch = 0;
  const misst = new ResizeObserver(() => {
    if (s.phase === 'pause') { baueRaum(); return; }
    if (!steht() || buehne.clientWidth === breit && B.karte.offsetHeight === hoch) return;
    const erst = !breit; breit = buehne.clientWidth; hoch = B.karte.offsetHeight; if (erst) return;
    if (s.phase === 'lernen' || s.phase === 'stups') { const [x, y] = new Szene(B, () => true).stange; if (!spielt) Object.assign(figur, { x, y, gr: buehne.clientWidth >= 700 ? 3 : 2 }); else { stelle(); if (s.phase === 'stups') stupsen(); } } else if (!spielt || buehne.clientWidth !== breit) stelle();
  });
  misst.observe(view);

  buehne.onclick = (e) => { if (gesperrt() && !e.target.closest('button')) versuche(); };
  da = {
    offen: () => steht() && P.lernt(s) && !document.hidden && document.hasFocus() && !document.querySelector('.modal-back,dialog[open],.set-back'),
    schlag,
    /** Eine neue Phase: ansagen, zeichnen, spielen. */
    wechsel(von) {
      sage({ stups: t('Die Lernzeit ist um. {x} möchte, dass du eine Pause machst. Diese Karte kannst du noch fertig machen.', { x: name }), sperre: t('Üben ist gesperrt. {x} wartet auf deine Pause.', { x: name }), pause: t('Pause, {x}.', { x: minuten(s.dauer) }), zurueck: t('Deine Pause ist um. Du kannst weiterlernen.'), lernen: von === 'zurueck' ? t('Lernzeit läuft, {x}.', { x: minuten(s.ziel) }) : '' }[s.phase]);
      umSeit = 0; gewechselt = s.phase;
      if (s.phase === 'stups') { steuere(); schlag(); stupsNr = 0; if (ruhig()) figur.mood = 2; else if (!waehlt) stupsen(); gewechselt = ''; return; }
      if (s.phase === 'sperre') { waehlt = false; return; } // die Übung zeichnet gleich die nächste Karte
      waehlt = false; redraw();
    }
  };

  return {
    kopf,
    ruht: () => s.phase === 'pause',
    /** Das Pausenzimmer statt der Karte. */
    raum() { lauf++; spielt = false; B.funk.sage(null); root.classList.remove('pz-zu'); steuere(); root.append(raum, sagt); baueRaum(); raumUhr(); if (gewechselt) raum.focus({ preventScroll: true }); gewechselt = ''; },
    /** Nimmt Karte und Knöpfe auf die Bühne. */
    zeige(karte, aktion) {
      lauf++; spielt = false; ruht?.weg(); ruht = null; B.karte?.remove(); B.aktion?.remove(); Object.assign(B, { karte, aktion }); buehne.prepend(karte, aktion); root.append(buehne, steuer, sagt); figur.lebe(); figur.wachse(); breit = 0; misst.disconnect(); misst.observe(view); misst.observe(karte);
      const neu = gewechselt, fokus = neu && document.activeElement === document.body; gewechselt = ''; karte.inert = gesperrt() || s.phase === 'zurueck';
      steuere(); schlag(); if (neu === 'sperre' && !ruhig()) { B.leeren(); new Szene(B, () => true).grund(); beschrifte(); } else stelle();
      if (neu === 'sperre' || neu === 'zurueck') buehne.scrollIntoView({ block: 'nearest' });
      if (neu === 'sperre') dazwischen(0); else if (neu === 'zurueck' && !ruhig()) spiele((z) => masche.bring(z)); else if (s.phase === 'stups') stupsen(); else if (!neu && performance.now() < freuBis) figur.springe();
      if (fokus) (neu === 'zurueck' ? steuer.querySelector('button') : buehne)?.focus({ preventScroll: true });
    },
    bewertet(g) { if (g >= 3) freuBis = performance.now() + 1300; setze(P.bewertet(s)); },
    /** true: Die Taste gehört dem Helfer. */
    taste(e) {
      if (e.key === 'Escape' && waehlt) { dochNicht(); return true; }
      if (P.lernt(s)) return false;
      if (e.key !== ' ' && e.key !== 'Enter' && !/^[1-4]$/.test(e.key)) return true;
      e.preventDefault(); if (e.repeat) return true;
      if (s.phase === 'pause') { aufBis = performance.now() + 1400; raumUhr(); } // er blinzelt nur
      else if (gesperrt()) versuche(); else if (!/^[1-4]$/.test(e.key)) setze(P.weiter(s, jetzt()));
      return true;
    },
    destroy() { zu = true; lauf++; da = null; clearInterval(redet); clearInterval(lebt); misst.disconnect(); removeEventListener('pointermove', folgt); figur.weg(); ruht?.weg(); B.funk.sage(null); }
  };
}
