// Eine eigene Wortliste ist freiwillig und liegt in `privat/` (von Git ignoriert). Ohne sie gibt es die Seite „Wortschatz“ nicht.
// words: [Wort, Lesung, Bedeutung, Satz, Lesung des Satzes, Übersetzung], scenes: [Bild, Bild, Eselsbrücke] in gleicher Reihenfolge.
let words=[],scenes=[],legacy=[],original436=''
try{
 const [a,b,c]=await Promise.all([import('./privat/words.js'),import('./privat/scenes.js'),import('./privat/legacy.js')])
 words=a.default;scenes=b.default;legacy=c.default;original436=a.original436||''
}catch{ /* keine eigene Wortliste */ }
export {scenes,legacy,original436}
export default words
