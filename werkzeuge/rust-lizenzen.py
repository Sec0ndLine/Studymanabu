"""Sammelt die Lizenztexte aller Rust-Pakete der App. Aufruf: rust-lizenzen.py <registry-ordner> <cargo-metadata.json> …  → app/LIZENZEN-RUST.txt"""
import collections, glob, json, os, sys
registry, packages = sys.argv[1], {}
for file in sys.argv[2:]:
    data = json.load(open(file)); used = {n['id'] for n in data['resolve']['nodes']}
    for p in data['packages']:
        if p['source'] and p['id'] in used: packages[(p['name'], p['version'])] = p
texts, bare = collections.defaultdict(list), []
for (name, version), p in sorted(packages.items()):
    found = [f for f in glob.glob(f'{registry}/src/*/{name}-{version}/*') if os.path.isfile(f) and os.path.basename(f).upper().startswith(('LICENSE', 'LICENCE', 'COPYING', 'NOTICE', 'COPYRIGHT', 'UNLICENSE'))]
    for f in found: texts[open(f, encoding='utf8', errors='replace').read().strip()].append(f'{name} {version}')
    if not found: bare.append(f'{name} {version}: {p["license"]}, {p["repository"] or "ohne Adresse"}')
out = ['Rust-Pakete in der Studymanabu-App und ihre Lizenzen', '', *(f'{n} {v}: {p["license"] or p["license_file"]}' for (n, v), p in sorted(packages.items())), '', 'Ohne beigelegten Text (es gilt die genannte Lizenz):', *bare]
for text, names in sorted(texts.items(), key=lambda x: x[1][0]): out += ['', '=' * 80, ', '.join(sorted(set(names))), '', text]
open('app/LIZENZEN-RUST.txt', 'w').write('\n'.join(out) + '\n')
print(len(packages), 'Pakete,', len(texts), 'Texte,', len(bare), 'ohne Text'); print(collections.Counter(p['license'] for p in packages.values() if 'MIT' not in (p['license'] or '')))
