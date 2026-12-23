// The HTML of an Anki field -> the app's note markup (see markup.js). Its own small parser, nothing is
// ever put into the page: unknown tags fall away, their text stays; scripts and styles go with content.
// Pure functions: no DOM, usable from Node tests.

/** Put in front of a character, render() shows it as typed instead of reading it as markup. */
export const LITERAL = '\u2060';

// the names of the characters 160 to 255, in their order
const LATIN = 'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml';
const ENTITIES = {
  ...Object.fromEntries(LATIN.split(' ').map((name, i) => [name, String.fromCharCode(160 + i)])),
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ensp: ' ', emsp: ' ', thinsp: ' ', shy: '', zwj: '\u200d', zwnj: '\u200c', lrm: '', rlm: '',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„', lsaquo: '‹', rsaquo: '›', hellip: '…', bull: '•', prime: '′', Prime: '″', trade: '™', minus: '−', euro: '€', OElig: 'Œ', oelig: 'œ', Scaron: 'Š', scaron: 'š',
  Alpha: 'Α', Beta: 'Β', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  larr: '←', uarr: '↑', rarr: '→', darr: '↓', harr: '↔', lArr: '⇐', rArr: '⇒', hArr: '⇔', forall: '∀', part: '∂', exist: '∃', empty: '∅', nabla: '∇', isin: '∈', notin: '∉', sum: '∑', prod: '∏', radic: '√', prop: '∝', infin: '∞', and: '∧', or: '∨', cap: '∩', cup: '∪', int: '∫', there4: '∴', sim: '∼', cong: '≅', asymp: '≈', ne: '≠', equiv: '≡', le: '≤', ge: '≥', sub: '⊂', sup: '⊃', sube: '⊆', supe: '⊇', oplus: '⊕', otimes: '⊗', perp: '⊥',
};

export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z][a-z0-9]{1,9});/gi, (all, e) => {
    if (e[0] !== '#') return Object.hasOwn(ENTITIES, e) ? ENTITIES[e] : all;
    const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n > 0 && n <= 0x10FFFF && !(n >= 0xD800 && n <= 0xF8FF) ? String.fromCodePoint(n) : '';
  });
}

const space = (c) => c === ' ' || c === '\n' || c === '\t' || c === '\r' || c === '\f';

/** [{ text } | { tag, close, attrs }] — one pass, so hostile input cannot make it hang. */
export function tokens(html) {
  const out = [];
  let i = 0, from = 0;
  const n = html.length;
  const flush = (to) => { if (to > from) out.push({ text: html.slice(from, to) }); };
  while ((i = html.indexOf('<', i)) >= 0) {
    if (html.startsWith('<!--', i)) { flush(i); const end = html.indexOf('-->', i + 4); i = from = end < 0 ? n : end + 3; continue; }
    const close = html[i + 1] === '/';
    let p = i + (close ? 2 : 1);
    if (!/[a-z!?]/i.test(html[p] || '')) { i++; continue; } // a lone "<" is text
    let q = p + 1;
    while (q < n && !space(html[q]) && html[q] !== '>' && html[q] !== '/') q++;
    const tag = html.slice(p, q).toLowerCase(), attrs = {};
    p = q;
    while (p < n && html[p] !== '>') {
      if (space(html[p]) || html[p] === '/') { p++; continue; }
      let a = p + 1;
      while (a < n && !space(html[a]) && html[a] !== '>' && html[a] !== '=' && html[a] !== '/') a++;
      const name = html.slice(p, a).toLowerCase();
      p = a;
      while (space(html[p])) p++;
      let value = '';
      if (html[p] === '=') {
        p++;
        while (space(html[p])) p++;
        if (html[p] === '"' || html[p] === "'") {
          const end = html.indexOf(html[p], p + 1);
          value = html.slice(p + 1, end < 0 ? n : end);
          p = end < 0 ? n : end + 1;
        } else {
          let e = p;
          while (e < n && !space(html[e]) && html[e] !== '>') e++;
          value = html.slice(p, e);
          p = e;
        }
      }
      if (!Object.hasOwn(attrs, name)) attrs[name] = value;
    }
    flush(i);
    out.push({ tag, close, attrs });
    i = from = p + 1;
  }
  flush(n);
  return out;
}

// what render() would read as markup; a match gets LITERAL before its first sign until none is left
const MARKUP = [/`[^`\n]+`/, /\$(?=\S)[^$\n]*?\S\$/, /\[\[[^\]\n]{1,200}\]\]/, /!?\[[^\]\n]*\]\((?=https?:\/\/|\/files\/)/,
  /\*\*[^*\n]+\*\*/, /(?<![*\w])\*[^*\n]+\*(?!\w)/, /__[^_\n]+__/, /~~[^~\n]+~~/, /\^\^[^^\n]+\^\^/, /,,[^,\n]+,,/, /%%\{\w+\}[^%\n]+%%/, /==(?:\{\w+\})?[^=\n]+==/, /\{\{[^{}]+\}\}/];

export function escapeMarkup(line) {
  let s = line;
  for (const re of MARKUP) {
    for (let guard = 0; guard < 500; guard++) {
      const seen = s.replace(/\u2060./g, '\u0001\u0001'); // same length: escaped signs no longer count
      const m = re.exec(seen);
      if (!m) break;
      s = s.slice(0, m.index) + LITERAL + s.slice(m.index);
    }
  }
  return s;
}

const BLOCK = new Set(['div', 'p', 'table', 'tr', 'blockquote', 'section', 'article', 'header', 'footer', 'center', 'dl', 'dt', 'dd', 'figure', 'figcaption', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'pre', 'details', 'summary']);
const DROP = new Set(['script', 'style', 'template', 'iframe', 'object', 'noscript', 'title', 'svg', 'canvas', 'audio', 'video', 'select', 'textarea']);
const B = 1, I = 2, U = 4, S = 8, SUP = 16, SUB = 32, MARK = 64, CODE = 128;
const TAGS = { b: B, strong: B, h1: B, h2: B, h3: B, h4: B, h5: B, h6: B, i: I, em: I, u: U, ins: U, s: S, strike: S, del: S, sup: SUP, sub: SUB, mark: MARK, code: CODE, kbd: CODE, tt: CODE, samp: CODE };
const VOID = new Set(['br', 'img', 'hr', 'input', 'meta', 'link', 'wbr', 'source', 'embed', 'area', 'base', 'col', 'param', 'track']);
const styled = (style = '') => (/font-weight\s*:\s*(bold|[6-9]00)/i.test(style) ? B : 0) | (/font-style\s*:\s*italic/i.test(style) ? I : 0) | (/text-decoration[^;]*underline/i.test(style) ? U : 0) | (/text-decoration[^;]*line-through/i.test(style) ? S : 0);
// Signs that stand for one piece of finished markup while a line is put together (private use area).
const HOLD = 0xE200;
/** Cloze markers pass through; formatting never reaches across them. */
const BOUNDARY = /[\uE110-\uE115]/;

/**
 * htmlToText(html, { image(src) -> text, sound() -> text }) -> note markup.
 * Formulas \(…\), \[…\], [$]…[/$], [$$]…[/$$], [latex]…[/latex] become $…$.
 */
export function htmlToText(html, hooks = {}) {
  const held = [];
  const hold = (x) => { if (held.length > 6000) return ''; held.push(x); return String.fromCharCode(HOLD + held.length - 1); };
  // formulas first: what is inside them is not text to be formatted
  const formula = (all, ...groups) => {
    const display = /^(\\\[|\[\$\$\]|\[latex\])/i.test(all);
    const inner = decodeEntities(groups.find((g) => typeof g === 'string').replace(/<br\s*\/?>|<\/?(?:div|p)\b[^<>]*>/gi, ' ').replace(/<[a-z/!][^<>]*>/gi, '')).replace(/\s+/g, ' ').trim();
    // render() draws a formula only without spaces inside its ends, also when a gap stands there
    const tight = inner.replace(/ +(?=[\uE111\uE113\uE115]+$)/, '').replace(/^([\uE110\uE112\uE114]+) +/, '$1');
    if (!inner || inner.includes('$')) return all;
    return (display ? '<br>' : '') + hold(`$${tight}$`) + (display ? '<br>' : '');
  };
  const source = String(html ?? '').replace(/[\uE000-\uF8FF\u0000-\u0008\u000B-\u001F\u2060]/g, (c) => (BOUNDARY.test(c) || (c >= '\uE100' && c <= '\uE101') ? c : ''))
    .replace(/\\\(([\s\S]{1,2000}?)\\\)|\\\[([\s\S]{1,2000}?)\\\]|\[\$\]([\s\S]{1,2000}?)\[\/\$\]|\[\$\$\]([\s\S]{1,2000}?)\[\/\$\$\]|\[latex\]([\s\S]{1,2000}?)\[\/latex\]/gi, formula);

  const lines = [[]];
  const stack = [], lists = [];
  let skip = null, pre = 0, link = null;
  const flags = () => stack.reduce((f, x) => f | x.flags, 0);
  const line = () => lines[lines.length - 1];
  const hasText = () => line().some((r) => r.text.trim());
  const newline = () => { if (lines.length < 2000) lines.push([]); };
  const soft = () => { if (hasText()) newline(); };
  const add = (text, f = flags()) => { if (text) line().push({ text, f }); };

  const words = (raw) => {
    let t = decodeEntities(raw).replace(/[\uE000-\uF8FF]/g, (c) => (BOUNDARY.test(c) || c === '\uE100' || c === '\uE101' || (c >= '\uE200' && c.charCodeAt(0) - HOLD < held.length) ? c : ''));
    if (hooks.sound) t = t.replace(/\[sound:([^\]\n]*)\]/g, (_, name) => hold(hooks.sound(name)));
    if (pre) {
      t.split('\n').forEach((part, i) => { if (i) newline(); add(part.replace(/\t/g, '    '), flags() | CODE); });
      return;
    }
    add(t.replace(/[ \t\r\n\f]+/g, ' '));
  };

  for (const tok of tokens(source)) {
    if (skip) { if (tok.close && tok.tag === skip) skip = null; continue; }
    if (tok.text != null) { words(tok.text); continue; }
    const { tag, close, attrs } = tok;
    if (DROP.has(tag)) { if (!close) skip = tag; continue; }
    if (tag === 'br') { newline(); continue; }
    if (tag === 'hr') { soft(); add('———', 0); newline(); continue; }
    if (tag === 'img') { if (!close && hooks.image) add(hold(hooks.image(decodeEntities(attrs.src || '')))); continue; }
    if (tag === 'td' || tag === 'th') { if (!close && hasText()) add(' | ', 0); }
    if (tag === 'a') {
      if (!close) { const href = decodeEntities(attrs.href || '').trim(); link = /^https?:\/\/[^\s()<>"\uE000-\uF8FF]+$/i.test(href) ? { href, line: line(), at: line().length } : null; }
      else if (link) {
        if (link.line === line() && line().length > link.at) {
          const label = line().splice(link.at).map((r) => r.text).join('');
          add(/[[\]\uE100-\uE2FF]/.test(label) || !label.trim() ? label : hold(`[${label}](${link.href})`), 0);
        }
        link = null;
      }
      continue;
    }
    if (tag === 'li') {
      soft();
      if (!close) {
        const list = lists[lists.length - 1];
        add('\u00a0\u00a0'.repeat(Math.max(0, lists.length - 1)) + hold(list?.n != null ? `${list.n++}. ` : '- '), 0);
        line().marker = true;
      }
    } else if (BLOCK.has(tag)) {
      // a block right behind a list marker stays on its line
      if (!(line().marker && line().length === 1)) soft();
    }
    if (tag === 'ul' || tag === 'ol') { if (!close && lists.length < 8) lists.push({ n: tag === 'ol' ? Number(attrs.start) || 1 : null }); else if (close) lists.pop(); }
    if (tag === 'pre') pre = Math.max(0, pre + (close ? -1 : 1));
    if (VOID.has(tag)) continue;
    if (close) {
      for (let i = stack.length - 1; i >= 0; i--) if (stack[i].tag === tag) { stack.splice(i, 1); break; }
    } else if (stack.length < 200) stack.push({ tag, flags: (TAGS[tag] || 0) | styled(attrs.style) });
  }

  const out = lines.map((runs) => compose(runs, hold, held));
  // a single non-breaking space (Anki's editor writes many) becomes a space, so that search finds the words
  return out.join('\n').replace(/(?<!\u00a0)\u00a0(?!\u00a0)/g, ' ').replace(/\n{3,}/g, '\n\n').replace(/^[\s\u00a0]+|[\s\u00a0]+$/g, '');
}

/** One line from its runs: formatting marks, then everything typed that would look like markup is escaped. */
function compose(runs, hold, held) {
  const merged = [];
  for (const r of runs) {
    for (const part of r.text.split(/([\uE110-\uE115])/)) {
      if (!part) continue;
      const fence = BOUNDARY.test(part), last = merged[merged.length - 1];
      if (!fence && last && !last.fence && last.f === r.f) last.text += part; else merged.push({ text: part, f: r.f, fence });
    }
  }
  let s = '';
  merged.forEach((r, i) => {
    if (r.fence || !r.f || !r.text.trim()) { s += r.text; return; }
    const lead = /^\s*/.exec(r.text)[0], tail = /\s*$/.exec(r.text)[0];
    let core = r.text.slice(lead.length, r.text.length - tail.length);
    const wrap = (mark, not) => { if (!not.test(core)) core = hold(mark) + core + hold(mark); };
    if (r.f & CODE) {
      if (!/[`\uE100-\uE2FF]/.test(core)) core = hold('`' + core + '`');
    } else {
      // render() reads *italic* only between non-letters, and not bold and italic at once
      const before = (s + lead).slice(-1), after = (tail + (merged[i + 1]?.text || '')).charAt(0);
      if (r.f & B) wrap('**', /\*/); else if (r.f & I && !/[\w*\uE200-\uF8FF]/.test(before) && !/[\w*]/.test(after)) wrap('*', /\*/);
      if (r.f & U) wrap('__', /_/);
      if (r.f & S) wrap('~~', /~/);
      if (r.f & SUP) wrap('^^', /\^/); else if (r.f & SUB) wrap(',,', /,/);
      if (r.f & MARK) wrap('==', /=/);
    }
    s += lead + core + tail;
  });
  s = s.replace(/^[ \t]+|[ \t]+$/g, '');
  return escapeMarkup(s).replace(/[\uE200-\uF8FF]/g, (c) => held[c.charCodeAt(0) - HOLD] ?? '');
}
