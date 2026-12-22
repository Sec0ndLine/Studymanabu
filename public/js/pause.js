// Uhr und Zustand des Pausen-Helfers. Ohne DOM, ohne eigene Uhrzeit: "jetzt" kommt immer von außen.
// Alle Funktionen geben einen neuen Zustand zurück, der alte bleibt unverändert.
//
// lernen -> stups -> sperre -> pause -> zurueck -> lernen
//   ^---- Aufschub (einmal am Tag, nie im Hardcore-Modus)

export const MIN = 60000;
export const RUHE = 2 * MIN;       // so lange ohne Eingabe, dann steht die Uhr
export const SPRUNG = 5000;        // größere Lücken zwischen zwei Takten sind Standby, keine Lernzeit
export const AUFSCHUB = 10 * MIN;
export const SITZT_AB = 3;         // nach so vielen Versuchen gibt er die Karte nicht mehr her
export const LERN = { min: 1, max: 90, vor: 15 }, PAUSE = { min: 1, max: 60, vor: 5 };
const PHASEN = ['lernen', 'stups', 'sperre', 'pause', 'zurueck'];

const grenze = (v, { min, max, vor }) => { const n = Math.round(Number(v)); return v != null && v !== '' && Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : vor; };
const tag = (t) => { const d = new Date(t); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
export const lernt = (s) => s.phase === 'lernen' || s.phase === 'stups';

/** Die Wahl aus den Einstellungen, immer in gültigen Grenzen. */
export const wahl = (st = {}) => ({ lern: grenze(st.pauseLearn, LERN), pause: grenze(st.pauseBreak, PAUSE), hart: !!st.pauseHard });

const frisch = (s, jetzt) => ({ ...s, phase: 'lernen', gelernt: 0, ziel: s.lern * MIN, versuche: 0, pausenEnde: 0, dauer: 0, takt: jetzt, eingabe: jetzt, runde: s.runde + 1 });
export const neu = (jetzt, w = wahl()) => frisch({ ...w, not: '', runde: -1 }, jetzt);

/** Eine Einstellung hat sich geändert. Eine laufende Pause behält ihre Länge. */
export function stelle(s, w) {
  if (s.lern === w.lern && s.pause === w.pause && s.hart === w.hart) return s;
  const n = { ...s, ...w };
  if (s.phase === 'lernen' && s.lern !== w.lern) n.ziel = w.lern * MIN;
  return n;
}
/** Im Hardcore-Modus lässt sich nichts umstellen, solange die Pause aussteht. */
export const fest = (s) => !!s && s.hart && (s.phase === 'sperre' || s.phase === 'pause' || s.phase === 'stups');

/** Ein Schlag der Uhr. offen: Die Übung ist zu sehen und hat den Fokus. */
export function takt(s, jetzt, offen = true) {
  if (s.phase === 'pause') {
    // Wird die Uhr des Rechners zurückgestellt, dauert die Pause trotzdem nie länger als gewählt.
    const ende = Math.min(s.pausenEnde, jetzt + s.dauer);
    return jetzt >= ende ? { ...s, takt: jetzt, phase: 'zurueck' } : { ...s, takt: jetzt, pausenEnde: ende };
  }
  if (!lernt(s)) return { ...s, takt: jetzt };
  const d = jetzt - s.takt, zaehlt = offen && d > 0 && d <= SPRUNG && jetzt - s.eingabe <= RUHE;
  const gelernt = s.gelernt + (zaehlt ? d : 0);
  return { ...s, takt: jetzt, gelernt, phase: gelernt >= s.ziel ? 'stups' : s.phase };
}
/** Der Mensch hat etwas getan. War er so lange weg wie eine Pause, hat er sie schon gemacht. */
export function eingabe(s, jetzt) {
  if (jetzt - s.eingabe >= Math.max(s.pause * MIN, RUHE)) {
    if (lernt(s)) return frisch(s, jetzt);
    if (s.phase === 'sperre') return { ...s, phase: 'zurueck', eingabe: jetzt };
  }
  return { ...s, eingabe: jetzt };
}

/** Die angefangene Karte zählt noch, erst danach ist Schluss. */
export const bewertet = (s) => (s.phase === 'stups' ? { ...s, phase: 'sperre', versuche: 0 } : s);
export const versuch = (s) => (s.phase === 'sperre' ? { ...s, versuche: s.versuche + 1 } : s);
/** Kürzer als eingestellt geht im Hardcore-Modus nicht. */
export const mindestens = (s) => (s.hart ? s.pause : PAUSE.min);
export function pausiere(s, jetzt, min = s.pause) {
  if (!lernt(s) && s.phase !== 'sperre') return s;
  const dauer = Math.max(mindestens(s), grenze(min, PAUSE)) * MIN;
  return { ...s, phase: 'pause', dauer, pausenEnde: jetzt + dauer, takt: jetzt };
}
export const weiter = (s, jetzt) => (s.phase === 'zurueck' ? frisch(s, jetzt) : s);

export const aufschubFrei = (s, jetzt) => !s.hart && (s.phase === 'stups' || s.phase === 'sperre') && s.not !== tag(jetzt);
export const aufschub = (s, jetzt) => (aufschubFrei(s, jetzt) ? { ...s, phase: 'lernen', ziel: s.gelernt + AUFSCHUB, versuche: 0, not: tag(jetzt), takt: jetzt, eingabe: jetzt } : s);

/** Wie wütend er ist, von 0 bis 4. um: so lange wartet er schon auf die Pause. */
export function wut(s, um) {
  const w = Math.floor(Math.max(0, um) / 15000);
  return s.phase === 'stups' ? Math.min(2, w) : s.phase === 'sperre' ? Math.min(4, 1 + Math.max(s.versuche, w)) : 0;
}
export const rest = (s, jetzt) => Math.max(0, s.phase === 'pause' ? s.pausenEnde - jetzt : s.ziel - s.gelernt);
export const anteil = (s) => Math.min(1, s.gelernt / s.ziel);
export const steht = (s, jetzt) => lernt(s) && jetzt - s.eingabe > RUHE;

/** Gespeichertes nur übernehmen, wenn es stimmig ist. Die Wahl kommt immer aus den Einstellungen. */
export function lade(roh, jetzt, w = wahl()) {
  const n = neu(jetzt, w);
  if (!roh || typeof roh !== 'object' || !PHASEN.includes(roh.phase)) return n;
  const zahl = (k, min = 0) => (Number.isFinite(roh[k]) ? Math.max(min, roh[k]) : n[k]);
  const s = { ...n, phase: roh.phase, gelernt: zahl('gelernt'), ziel: zahl('ziel', MIN), takt: zahl('takt'), eingabe: Math.min(jetzt, zahl('eingabe')), versuche: zahl('versuche'), pausenEnde: zahl('pausenEnde'), dauer: Math.min(PAUSE.max * MIN, zahl('dauer')), runde: zahl('runde'), not: String(roh.not || '') };
  return roh.phase === 'lernen' && roh.lern !== w.lern ? { ...s, ziel: w.lern * MIN } : s;
}
