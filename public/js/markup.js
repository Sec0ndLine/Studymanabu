// Inline note markup -> safe HTML. Everything is escaped first; only our own tags are added.
//   **bold**  *italic*  __underline__  ~~strike~~  ^^sup^^  ,,sub,,  ==highlight==  =={red}colored highlight==
//   %%{red}colored text%%  `code`  $formula$  [[Link to note]]  [text](https://url)  #tag  {{cloze}}  https://urls  ![](/files/…) pictures of the app
// A word joiner (U+2060) in front of a sign shows it as typed (imported texts use this).
// Card separators (>> :: ...) are shown as a small arrow so the note stays readable.

import { CLOZE_GAP, CLOZE_OPEN, CLOZE_CLOSE } from './cards.js';
import { t as _t } from './i18n.js';

const LITERAL = /\u2060([*_~^,=%`$\[\]{}#!])/g;
/** Only pictures stored by the app itself: nothing is ever loaded from elsewhere. */
const PICTURE = /!\[([^\]\n]{0,100})\]\((\/files\/[0-9a-f]{24}\.(?:png|jpg|gif|webp))\)/g;

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SEP_LABEL = { '>>': '→', '>>>': '→', '<<': '←', '<>': '↔', '::': '↔', ';;': '·' };

/**
 * @param {string} text  raw note text
 * @param {object} opts  { cards: true to show separators/clozes as card hints, 'raw' to keep them as typed, resolve: (title) => nodeId|null }
 */
export function render(text, opts = {}) {
  let s = esc(text);
  // Finished pieces (code, formulas, links, tags) are put aside so that nothing below changes them.
  const codes = [], source = [];
  const put = (html, src) => { codes.push(html); source.push(src); return `\u0001${codes.length - 1}\u0001`; };
  const typed = (x) => { for (let i = 0; i < 6 && x.includes('\u0001'); i++) x = x.replace(/\u0001(\d+)\u0001/g, (_, n) => source[n] ?? ''); return x; }; // as it was written, for attributes
  s = s.replace(LITERAL, (all, c) => put(c, all));
  s = s.replace(/`([^`\n]+)`/g, (all, c) => put(`<code>${c}</code>`, all));
  s = s.replace(/\$(?=\S)([^$\n]*?\S)\$/g, (all, m) => put(`<span class="math">${math(m)}</span>`, all));

  s = s.replace(PICTURE, (all, alt, url) => put(`<img class="md-img" src="${url}" alt="${typed(alt)}">`, all));

  s = s.replace(/\[\[([^\]\n]{1,200})\]\]/g, (all, title) => {
    const name = typed(title), id = opts.resolve ? opts.resolve(unescape(name)) : null;
    return put(`<a class="ref${id ? '' : ' ref-missing'}" data-ref="${esc(id || '')}" data-title="${name}">${title}</a>`, all);
  });
  s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (all, txt, url) => put(`<a class="ext" href="${typed(url)}" target="_blank" rel="noopener noreferrer">${txt}</a>`, all));
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g, (_, pre, url) => pre + put(`<a class="ext" href="${typed(url)}" target="_blank" rel="noopener noreferrer">${typed(url)}</a>`, url));
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
  s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<i>$2</i>');
  s = s.replace(/(^|[\s(])#([\p{L}\p{N}_][\p{L}\p{N}_\-\/]*)/gu, (_, pre, tag) => pre + put(`<span class="tag" data-tag="${tag}">#${tag}</span>`, '#' + tag));
  s = s.replace(/__([^_\n]+)__/g, '<u>$1</u>');
  s = s.replace(/~~([^~\n]+)~~/g, '<s>$1</s>');
  s = s.replace(/\^\^([^\^\n]+)\^\^/g, '<sup>$1</sup>');
  s = s.replace(/,,([^,\n]+),,/g, '<sub>$1</sub>');
  s = s.replace(/%%\{(\w+)\}([^%\n]+)%%/g, '<span class="tc-$1">$2</span>');
  s = s.replace(/==\{(\w+)\}([^=\n]+)==/g, '<mark class="hl-$1">$2</mark>');
  s = s.replace(/==([^=\n]+)==/g, '<mark>$1</mark>');
  if (opts.cards !== 'raw') s = s.replace(/\{\{([^{}]+)\}\}/g, opts.cards === false ? '$1' : '<span class="cloze">$1</span>');
  if (opts.cards !== false && opts.cards !== 'raw') {
    s = s.replace(/(^|\s)(&gt;&gt;&gt;|&gt;&gt;|&lt;&lt;|&lt;&gt;|::|;;)(?=\s|$)/, (_, pre, sep) => {
      const raw = sep.replace(/&gt;/g, '>').replace(/&lt;/g, '<');
      return `${pre}<span class="sep" title="Karteikarte ${raw}">${SEP_LABEL[raw] || raw}</span>`;
    });
  }
  // review faces use private-use markers for the cloze gap / answer
  s = s.replaceAll(CLOZE_GAP, '<span class="gap">[…]</span>')
    .replaceAll(CLOZE_OPEN, '<span class="answer">').replaceAll(CLOZE_CLOSE, '</span>');
  for (let i = 0; i < 6 && s.includes('\u0001'); i++) s = s.replace(/\u0001(\d+)\u0001/g, (_, n) => codes[n] ?? '');
  return opts.blocks ? blocks(s) : s.replace(/\n/g, '<br>');
}

/**
 * Zeilenformate (nur Board-Elemente, opts.blocks): "# ", "## ", "### " Überschrift, "- " Aufzählung,
 * "1. " nummerierte Liste. Andere Zeilen bleiben Zeilen mit <br>.
 */
function blocks(s) {
  const out = [];
  let plain = [], list = null;
  const flushPlain = () => { if (plain.length) { out.push(plain.join('<br>')); plain = []; } };
  const flushList = () => {
    if (!list) return;
    const start = list.tag === 'ol' && list.start !== 1 ? ` start="${list.start}"` : '';
    out.push(`<${list.tag} class="ml"${start}>${list.items.join('')}</${list.tag}>`);
    list = null;
  };
  for (const line of s.split('\n')) {
    let m = /^(#{1,3}) (.*)$/.exec(line);
    if (m) { flushPlain(); flushList(); out.push(`<div class="mh mh${m[1].length}">${m[2]}</div>`); continue; }
    m = /^(?:[-•] (.*)|(\d{1,3})[.)] (.*))$/.exec(line);
    if (m) {
      const tag = m[2] ? 'ol' : 'ul';
      flushPlain();
      if (list && list.tag !== tag) flushList();
      if (!list) list = { tag, items: [], start: m[2] ? Number(m[2]) : 1 };
      list.items.push(`<li>${m[2] ? m[3] : m[1]}</li>`);
      continue;
    }
    flushList();
    plain.push(line);
  }
  flushPlain(); flushList();
  return out.join('');
}

/**
 * Live view for editing: formatted like render(), but every character of the raw text stays in the DOM.
 * Format characters (**, %%{red}, ==, …) sit in hidden <span class="mk"> elements, so textContent === text and
 * caret offsets keep matching the stored text. data-r = o(pen)/c(lose), data-p = pair number.
 */
export function renderLive(text, opts = {}) {
  if (!text) return '';
  let s = esc(text);
  if (opts.code) return s + (text.endsWith('\n') ? '<br>' : '');
  const keep = [];
  const P = (html) => { keep.push(html); return `\u0001${keep.length - 1}\u0001`; };
  let pair = 0;
  const wrap = (open, inner, close, tagOpen, tagClose) => {
    const p = pair++;
    return P(`<span class="mk" data-r="o" data-p="${p}">${open}</span>`) + P(tagOpen) + inner + P(tagClose) + P(`<span class="mk" data-r="c" data-p="${p}">${close}</span>`);
  };
  s = s.replace(LITERAL, (all) => P(all));
  s = s.replace(/`([^`\n]+)`/g, (_, c) => P(wrap('`', c, '`', '<code>', '</code>')));
  s = s.replace(/\$(?=\S)([^$\n]*?\S)\$/g, (_, m) => P(wrap('$', m, '$', '<span class="math">', '</span>')));
  s = s.replace(/\[\[([^\]\n]{1,200})\]\]/g, (_, t) => P(wrap('[[', t, ']]', '<span class="ref">', '</span>')));
  s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t, url) => P(wrap('[', t, `](${url})`, '<span class="ext">', '</span>')));
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g, (_, pre, url) => pre + P(`<span class="ext">${url}</span>`));
  s = s.replace(/\*\*([^*\n]+)\*\*/g, (_, x) => wrap('**', x, '**', '<b>', '</b>'));
  s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, (_, pre, x) => pre + wrap('*', x, '*', '<i>', '</i>'));
  s = s.replace(/(^|[\s(])#([\p{L}\p{N}_][\p{L}\p{N}_\-\/]*)/gu, (_, pre, t) => pre + P(`<span class="tag">#${t}</span>`));
  s = s.replace(/__([^_\n]+)__/g, (_, x) => wrap('__', x, '__', '<u>', '</u>'));
  s = s.replace(/~~([^~\n]+)~~/g, (_, x) => wrap('~~', x, '~~', '<s>', '</s>'));
  s = s.replace(/\^\^([^\^\n]+)\^\^/g, (_, x) => wrap('^^', x, '^^', '<sup>', '</sup>'));
  s = s.replace(/,,([^,\n]+),,/g, (_, x) => wrap(',,', x, ',,', '<sub>', '</sub>'));
  s = s.replace(/%%\{(\w+)\}([^%\n]+)%%/g, (_, c, x) => wrap(`%%{${c}}`, x, '%%', `<span class="tc-${c}">`, '</span>'));
  s = s.replace(/==\{(\w+)\}([^=\n]+)==/g, (_, c, x) => wrap(`=={${c}}`, x, '==', `<mark class="hl-${c}">`, '</mark>'));
  s = s.replace(/==([^=\n]+)==/g, (_, x) => wrap('==', x, '==', '<mark>', '</mark>'));
  s = s.replace(/\{\{([^{}]+)\}\}/g, (_, x) => wrap('{{', x, '}}', '<span class="cloze">', '</span>'));
  s = s.replace(/(^|\s)(&gt;&gt;&gt;|&gt;&gt;|&lt;&lt;|&lt;&gt;|::|;;)(?=\s|$)/, (_, pre, sep) => pre + P(`<span class="sep-live">${sep}</span>`));
  for (let i = 0; i < 6 && s.includes('\u0001'); i++) s = s.replace(/\u0001(\d+)\u0001/g, (_, n) => keep[Number(n)]);
  return s + (text.endsWith('\n') ? '<br>' : '');
}

/** Remove format pairs that became empty (e.g. after deleting the last bold letter), keeping the caret in place. */
export function dropEmptyPairs(text, caret) {
  const re = /\*\*\*\*|____|~~~~|\^\^\^\^|,,,,|``|\$\$|\{\{\}\}|==\{\w+\}==|====|%%\{\w+\}%%|\[\[\]\]|\[\]\(https?:\/\/[^\s)]+\)/g;
  let out = '', last = 0, c = caret, m;
  while ((m = re.exec(text))) {
    out += text.slice(last, m.index);
    if (m.index < caret) c -= Math.min(m[0].length, caret - m.index);
    last = m.index + m[0].length;
  }
  return { text: out + text.slice(last), caret: Math.max(0, c) };
}

// Tiny formula display without a math library: \alpha → α, x^2 → x², x_1 → x₁
const SYM = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', omega: 'ω',
  Delta: 'Δ', Sigma: 'Σ', Omega: 'Ω', Pi: 'Π', cdot: '·', times: '×', div: '÷', pm: '±', leq: '≤', geq: '≥', neq: '≠', approx: '≈', infty: '∞', sqrt: '√', to: '→', sum: '∑', int: '∫', partial: '∂' };
function math(m) {
  return m.replace(/\\([A-Za-z]+)/g, (all, w) => SYM[w] || all)
    .replace(/\^\{([^}]*)\}|\^(\S)/g, (_, a, b) => `<sup>${a ?? b}</sup>`)
    .replace(/_\{([^}]*)\}|_(\S)/g, (_, a, b) => `<sub>${a ?? b}</sub>`);
}

function unescape(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

/** Plain text without markup characters, for titles, search and AI prompts. */
export function plain(text) {
  const kept = [];
  return String(text ?? '')
    .replace(LITERAL, (_, c) => { kept.push(c); return `\u0002${kept.length - 1}\u0002`; })
    .replace(PICTURE, (_, alt) => alt || _t('[Bild]'))
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]\n]+)\]\((https?:[^)\s]+)\)/g, '$1')
    .replace(/%%\{\w+\}([^%]+)%%/g, '$1')
    .replace(/==\{\w+\}([^=]+)==/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/~~([^~\n]+)~~/g, '$1')
    .replace(/\^\^([^\^\n]+)\^\^/g, '$1')
    .replace(/,,([^,\n]+),,/g, '$1')
    .replace(/\{\{([^{}]+)\}\}/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1$2') // *italic*, as render() reads it
    .replace(/==([^=]+)==/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\u0002(\d+)\u0002/g, (all, i) => kept[i] ?? all);
}
