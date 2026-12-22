// There is no build step that would notice a forgotten import. A click would: "symbol is not defined".
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const dirs = ['public/js', 'public/werkstatt'].map((d) => path.join(import.meta.dirname, '..', d));
const files = dirs.flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.js')).map((f) => path.join(d, f)));
// Without comments, strings and the fixed text of templates (CSS and shaders have functions of their own)
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1').replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, "''")
  .replace(/`(?:[^`\\]|\\.)*`/g, (t) => [...t.matchAll(/\$\{([^{}]*)\}/g)].map((m) => `(${m[1]})`).join(';') || "''");
const code = new Map(files.map((f) => [f, bare(fs.readFileSync(f, 'utf8'))]));

test('every shared function that is called is imported or defined in the same file', () => {
  const shared = new Set();
  for (const s of code.values()) for (const [, name] of s.matchAll(/export\s+(?:async\s+)?(?:function\*?|const)\s+([\w$]{3,})/g)) shared.add(name);
  assert.ok(shared.size > 200);
  const missing = [];
  for (const [f, s] of code) for (const name of new Set([...s.matchAll(/(?<![\w$.])([\w$]{3,})\(/g)].map((m) => m[1]))) {
    if (!shared.has(name)) continue;
    // anywhere without a call: import, declaration, parameter, destructuring
    const others = [...s.matchAll(new RegExp(`(?<![\\w$.])${name}(?![\\w$])(?!\\()`, 'g'))].length, declared = new RegExp(`function\\*?\\s+${name}\\b|(?<![\\w$.])${name}\\((?:[^()]|\\([^()]*\\))*\\)\\s*\\{`).test(s);
    if (!others && !declared) missing.push(`${path.basename(f)}: ${name}`);
  }
  assert.deepEqual(missing, []);
});
