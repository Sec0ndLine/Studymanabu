// What the Minis in the crowd ask each other: cards of a subject that were already learned. Reads only.
import { t } from './i18n.js';
import * as S from './store.js';
import * as KB from './kb.js';
import { cardFaces } from './cards.js';
import { clean, short, clozeAnswer } from './petSpeech.js';
import { judge } from './petQuiz.js';

/** Notes of a subject as the Minis count it (see fieldFor in miniTime.js). */
function notesOf(subject) {
  const ids = subject === '~jp' ? [S.settings.jpDeckwords, S.settings.jpDeckkana].filter(Boolean) : S.nodes.has(subject) ? [subject] : [];
  return new Set(ids.flatMap((id) => [...KB.scopeSet(id)]));
}
// ---------- Japanese without a Japanese keyboard ----------
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const SOUND = Object.fromEntries(('あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa をo んn '
  + 'がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo だda ぢji づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo ぁa ぃi ぅu ぇe ぉo').split(' ').map((x) => [x[0], x.slice(1)]));
const hiragana = (s) => s.normalize('NFKC').replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[^\p{Script=Hiragana}ー]/gu, '');
/** わたし -> watashi. */
export function romaji(kana) {
  let out = '', twice = false;
  for (const c of hiragana(kana)) {
    if (c === 'っ') { twice = true; continue; }
    const y = { ゃ: 'a', ゅ: 'u', ょ: 'o' }[c];
    if (y) { out = /(sh|ch|j)i$/.test(out) ? out.slice(0, -1) + y : out.replace(/i$/, 'y') + y; continue; }
    const r = SOUND[c] || '';
    out += twice && r ? (r.startsWith('ch') ? 't' : r[0]) + r : r; twice = false;
  }
  return out;
}
/** Different spellings of the same sound become one: ō, ou and oo, si and shi, tu and tsu. */
const sound = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').replace(/si/g, 'shi').replace(/ti/g, 'chi').replace(/tu/g, 'tsu').replace(/(?<![sc])hu/g, 'fu').replace(/zi/g, 'ji').replace(/cch/g, 'tch').replace(/ou|oo/g, 'o').replace(/uu/g, 'u').replace(/aa/g, 'a').replace(/ii/g, 'i');

/** Every way to say the same: without brackets, and each meaning of a list alone. */
const meanings = (text) => { const bareText = text.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim(); return [bareText, ...bareText.split(/\s*[,;\/]\s*/)]; };

/** The first two lines of a Japanese card are reading and meaning, the rest are examples. */
function faces(node, card) {
  if (node.jpSource) {
    const back = (node.back || '').split('\n').map(clean).filter(Boolean), word = clean(node.text || '');
    if (!word || !back.length || card.kind !== 'f') return null;
    const kana = node.jpSource.startsWith('kana'), parts = kana ? back.slice(0, 1) : back.slice(0, 2).filter((x, i) => i || x !== word);
    // Writing the asked word down again is no answer.
    return { q: kana ? t('Wie liest man {x}?', { x: word }) : t('Was heißt {x}?', { x: word }), a: parts.join(' · '), accept: parts.flatMap((x) => (KANA.test(x) ? [x] : meanings(x))).filter((x) => x && x !== word) };
  }
  const f = cardFaces(node, card, S.childrenOf(node.id).map((id) => S.nodes.get(id)?.text || ''));
  if (!f) return null;
  const a = f.cloze ? clean(clozeAnswer(f.back)) : clean(f.list ? f.list.join(', ') : f.back);
  return { q: clean(f.front), a, accept: [a] };
}
/**
 * [{ id, q, a, accept, known, due }]. `known` is only true for a card that sits and is not due: everything
 * else must not be given away, so nobody sees an answer shortly before it is asked.
 */
export function subjectQuestions(subject, now = Date.now()) {
  const notes = notesOf(subject), last = new Map(), out = [], same = new Map();
  for (const [id, , rating] of S.reviews) last.set(id, rating);
  for (const c of S.cards.values()) {
    if (c.suspended || !notes.has(c.node) || KB.isPrivate(c.node) || KB.isPausedDoc(c.node)) continue;
    const node = S.nodes.get(c.node), f = node && faces(node, c);
    if (!f?.q || !f.a) continue;
    // Two cards can ask the same word (人 is ひと and じん): then both answers are right.
    if (same.has(f.q)) same.get(f.q).push(...f.accept); else same.set(f.q, [...f.accept]);
    if (last.has(c.id)) out.push({ id: c.id, q: short(f.q, 110), a: short(f.a, 110), accept: same.get(f.q), known: last.get(c.id) >= 3 && c.due > now, due: c.due <= now });
  }
  return out;
}
/** A typed answer: 'ja', 'fast' (a typo), 'teils' (something of it is right) or 'nein'. */
export function checkAnswer(x, typed) {
  const text = typed.trim(), rank = ['nein', 'teils', 'fast', 'ja'];
  if (!text) return 'nein';
  if (KANA.test(text)) return x.accept.some((a) => KANA.test(a) && hiragana(a) === hiragana(text)) ? 'ja' : 'nein';
  const tries = [text, text.replace(/^(der|die|das|ein|eine|zu|sich|the|a|an|to)\s+/i, '')];
  let best = 0;
  for (const a of x.accept) for (const t of tries) {
    if (KANA.test(a)) { if (sound(t) && sound(romaji(a)) === sound(t)) best = 3; continue; }
    best = Math.max(best, rank.indexOf(judge(a, t)), t.length > 3 && a.toLowerCase().split(/[^\p{L}\p{N}]+/u).includes(t.toLowerCase()) ? 1 : 0);
  }
  return rank[best];
}
