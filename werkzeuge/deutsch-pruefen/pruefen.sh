#!/bin/bash
# Prüft alle deutschen Oberflächentexte (Schlüssel in public/js/i18n.js und t()-Texte)
# 1. Rechtschreibung gegen das Hunspell-Wörterbuch de_DE_frami
# 2. Stil: doppelte Wörter im selben Text, Synonyme aus dem deutschen Thesaurus
cd "$(dirname "$(readlink -f "$0")")"
echo "=== Rechtschreibung ==="; node rechtschreibung.cjs
echo; echo "=== Stil (Thesaurus) ==="; node stil.cjs
