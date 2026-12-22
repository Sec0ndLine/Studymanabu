import { t as _t, T as _T } from './i18n.js';
import { api } from './net.js';
import {today,showCards} from './flashcards.js'
import {cardDialog,deckDialog,deckColor,deckMenu} from './cardui.js'
import * as S from './store.js'
import * as KB from './kb.js'
import {h,icons,toast} from './ui.js'
import {createDeck,addCard} from './decks.js'
import {kana} from './kana.js'
import {hint,picture,streaks,mark,context} from './picture.js'
import {answerMini} from './miniTime.js'
import {homeIslands} from './buddy.js'
import {homeArt} from './homeArt.js'
import {shelf} from './shelf.js'
import {boardsPage} from './boardsPage.js'
import words,{original436} from './words.js'
import {parts} from './memory.js'
import {t,tn,loc,lang} from './i18n.js'
/** The words of an own list (words.js) are explained in German. In English the page only stays for people who already started with them. */
export const germanWords=()=>words.length>0&&(lang()!=='en'||S.settings.lastWord!=null)
import {symbol} from './symbole.js'
import {heroText,recentDocs,homeDecks} from './heute.js'
import {ring} from './lernstand.js'

export const pages={home:'Heute',boards:'Canvas',library:'Konzepte & Dateien',kana:'Hiragana',words:'Wortschatz',inseln:'Sammelbuch'}
const box=(cls,...kids)=>h('div',{class:cls},...kids)
const b=(text,onclick,cls='btn')=>h('button',{class:cls,onclick},text)
const go=k=>()=>location.hash='#/'+k
const title=t=>h('h1',{},t)
const sub=t=>h('h2',{},t)
const fine=t=>h('small',{},t)
const line=(...kids)=>box('sline',...kids)
const primary='btn primary'
const shuffle=a=>{
 a=[...a]
 for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
function makeDoc(app,text,category,lines=[],extra={}){
 const id=S.uid()
 S.tx(()=>{
  S.putNode(id,{text,category,pos:S.posAfter(null),...extra})
  lines.forEach((text,pos)=>S.putNode(S.uid(),{text,pos,parent:id}))
 })
 app.open(id)
}
export const newJournal=app=>makeDoc(app,_t('Lernjournal · ')+new Date().toLocaleDateString(loc()),'Journal',['Mein Lernziel','Meine Methode und warum ich sie gewählt habe','Das kann ich jetzt aus dem Gedächtnis erklären','Hier bin ich noch unsicher','Das wiederhole ich als Nächstes'].map(x=>_t(x)))
/** Eine Zeile der Übersichten: Bild, Titel, Unterzeile, Angabe rechts; der Knopf erscheint beim Darüberfahren. */
function entry({art,name,detail,side,hint,open,action,menu}){
 return h('li',{class:'dl',oncontextmenu:menu?e=>{e.preventDefault();menu(e.clientX,e.clientY)}:null},
  h('button',{class:'dl-main',onclick:open},art,h('span',{class:'dl-t'},h('b',{},name),h('small',{title:hint},detail)),side),action)
}

export function studio(view,page,app){
 view.scrollTop=0
 if(page==='inseln')return homeIslands(view)
 const root=box('studio')
 view.append(root)
 let stop=()=>{}
 const docs=()=>KB.topLevel().sort((a,b)=>b.updated-a.updated)
 const score=i=>S.settings['kana'+i]||0
 const done=kana.filter((_,i)=>score(i)>=2).length
 const board=docs().find(KB.isBoard)
 const row=(t,d,fn,icon,canvas)=>b([h('span',{class:'tile'+(canvas?' is-canvas':''),html:icon}),box('',h('strong',{},t),fine(d)),h('i',{html:symbol('chev',16)})],fn,'srow')
 const docrow=n=>row(KB.titleOf(n.id),n.attachment?_t('Datei'):_t(n.category)||(KB.isBoard(n)?_t('Canvas'):_t('Dokument')),()=>app.open(n.id),symbol(KB.isBoard(n)?'board':'doc',19,1.6),KB.isBoard(n))
 const make=(...a)=>makeDoc(app,...a)
 const journal=()=>newJournal(app)
 const openBoard=()=>board?app.open(board.id):app.newDoc('board')
 const tools=()=>line(b(_t('+ Notiz'),()=>app.newDoc('doc')),b(_t('Lerncanvas'),openBoard),b(_t('+ Lernjournal'),journal))
 if(page==='home'){
  root.classList.add('home')
  const refresh=()=>app.refresh(), day=today()
  const hero=heroText(day,S.cards.size,KB.decks().length)
  const main={learn:['play',t('Jetzt lernen'),()=>app.review()],plan:['',t('Zeitplan ansehen'),go('cards/stats')],deck:['plus',t('Stapel anlegen'),()=>deckDialog(null,refresh)],card:['plus',t('Karte anlegen'),()=>cardDialog({after:refresh})]}[hero.action]
  const big=(icon,text,run,cls)=>h('button',{class:'btn lg '+cls,onclick:run,html:icon?symbol(icon,17):''},text)
  const goal=box('studyPlan',homeArt(),sub(hero.title),h('p',{},hero.text),
   box('row',big(...main,'primary'),['deck','card'].includes(hero.action)?null:big('',t('Karte anlegen'),()=>cardDialog({after:refresh}),'paper')))

  const history=new Map()
  for(const [id,,g] of S.reviews)history.set(id,g>=3?Math.min(2,(history.get(id)||0)+1):0)
  const totals=new Map()
  for(const card of S.cards.values()){
    const id=KB.deckOf(card.node)||KB.NO_DECK
    if(!totals.has(id))totals.set(id,{total:0,known:0,due:0,fresh:0})
    const t=totals.get(id)
    t.total++
    if(history.get(card.id)===2)t.known++
    if(card.suspended || KB.isPausedDoc(card.node))continue
    if(card.state==='new')t.fresh++
    else if(card.due<=Date.now())t.due++
  }
  const all=[...KB.decks(),...(totals.has(KB.NO_DECK)?[{id:KB.NO_DECK}]:[])].map(d=>({d,paused:d.priority==='paused',total:0,known:0,due:0,fresh:0,...totals.get(d.id)}))
  const firm=t('Gefestigt heißt: zweimal hintereinander „Gut“ oder „Leicht“.')
  const deckRow=({d,paused,total,known,due,fresh})=>{
   const own=d.id!==KB.NO_DECK,name=own?KB.titleOf(d.id):t('Ohne Stapel'),share=total?known/total:0,open=()=>showCards({deck:d.id})
   const learn=!paused&&(due||fresh&&day.freshAvail)
   return entry({name,open,hint:total?firm:null,art:h('span',{class:'dl-ring',html:ring(share,26,own?deckColor(d):'var(--ink-3)')}),
    detail:total?t('{p} % gefestigt',{p:Math.round(share*100)})+', '+t('{a} von {b}',{a:known,b:total}):t('Noch keine Karten'),
    side:h('span',{class:'dl-n'},paused?t('pausiert'):due?t('{n} fällig',{n:due}):fresh?t('{n} neu',{n:fresh}):total?t('erledigt'):''),
    action:learn?h('button',{class:'btn sm primary','aria-label':t('{x} lernen',{x:name}),onclick:()=>app.review(d.id)},t('Lernen')):own&&!paused?h('button',{class:'btn sm','aria-label':t('Karte zu {x} hinzufügen',{x:name}),onclick:()=>cardDialog({deckId:d.id,after:refresh})},t('Karte anlegen')):null,
    menu:own?(x,y)=>deckMenu(x,y,d.id,{app,after:refresh,show:open}):null})
  }
  const shown=homeDecks(all)
  const head=(name,...kids)=>h('header',{class:'sh'},sub(name),box('row',...kids))
  const quiet=(text,run,icon)=>h('button',{class:'btn ghost sm',onclick:run,html:icon?symbol(icon,15,2):''},text)
  const deckBox=h('section',{},head(t('Meine Stapel'),quiet(t('Stapel anlegen'),()=>deckDialog(null,refresh),'plus')),
   all.length?h('ul',{class:'dlist'},shown.map(deckRow)):h('p',{class:'dim'},t('Lege einen Stapel für eine Sprache, ein Fach oder ein eigenes Lernprojekt an.')),
   box('row linkrow',quiet(all.length>shown.length?t('Alle {n} Stapel',{n:all.length}):t('Alle Stapel'),go('cards/decks')),quiet(t('Statistik und Vorschau'),go('cards/stats')),quiet(t('Prüfungen'),go('cards/exams'))))

  const kind=n=>n.attachment?t('Datei'):n.category?t(n.category):KB.isBoard(n)?t('Canvas'):t('Dokument')
  const docRowNew=n=>{const f=S.nodes.get(KB.folderOf(n));return entry({name:KB.titleOf(n.id),detail:(f?KB.titleOf(f.id)+', ':'')+kind(n),open:()=>app.open(n.id),
   art:h('span',{class:'tile'+(KB.isBoard(n)?' is-canvas':''),html:symbol(KB.isBoard(n)?'board':'doc',19,1.6)}),side:h('i',{class:'dl-go',html:symbol('chev',16)})})}
  const scores=streaks(),known=scores.filter(x=>x===2).length,once=scores.filter(x=>x===1).length
  const vocab=h('button',{class:'vocab',onclick:go('words'),title:t('Gemerkt heißt: zweimal hintereinander richtig.')},h('span',{class:'vk','aria-hidden':'true'},'語'),
   h('span',{class:'dl-t'},h('b',{},t('Wortschatz Japanisch')),h('small',{},t('{a} von {b} Wörtern gemerkt',{a:known,b:words.length})+(once?', '+t('{n} einmal richtig',{n:once}):'')),h('span',{class:'thin'},h('i',{style:{width:known/(words.length||1)*100+'%'}}))),h('i',{class:'dl-go',html:symbol('chev',16)}))
  const list=recentDocs(docs(),S.settings.lastOpen,KB.isBoard)
  const work=h('section',{},head(t('Weiterarbeiten'),quiet(t('Alle Dateien'),go('library'))),
   list.length?h('ul',{class:'dlist'},list.map(docRowNew)):h('p',{class:'dim'},t('Noch leer. Mit dem Plus links oben legst du eine Notiz oder ein Canvas an.')),germanWords()?vocab:null)
  root.append(h('header',{class:'ph'},title(t('Heute')),h('p',{},new Date().toLocaleDateString(loc(),{weekday:'long',day:'numeric',month:'long'}))),goal,box('cols',deckBox,work))
 }
 if(page==='boards'){root.classList.add('wide');boardsPage(root,{open:id=>app.open(id),create:()=>app.newDoc('board'),menu:app.itemMenu})}
 if(page==='library'){
  const input=h('input',{type:'file',hidden:true,onchange:async()=>{
   const f=input.files[0];if(!f)return
   if(f.size>25*1024*1024)return toast(_t('Maximal 25 MB pro Datei'))
   try{
    const r=await api('/api/files',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:f})
    if(!r.ok)throw Error()
    make(f.name,'Datei',[_t('Meine Notizen zur Datei')],{attachment:(await r.json()).url,filename:f.name})
   }catch{toast(_t('Speichern fehlgeschlagen'))}
  }})
  const list=box('')
  const filter=h('select',{'aria-label':_t('Typ'),onchange:show},['Alle','Dokument','Canvas','Konzept','Datei','Journal'].map(x=>h('option',{value:x},_t(x))))
  const search=h('input',{placeholder:_t('Titel suchen'),oninput:show})
  // The overview shows everything at a glance. Searching and filtering always use the list.
  let place=null
  const pick=kind=>{S.setSetting('libraryView',kind);show()}
  const views=box('shelfViews',b(_t('Überblick'),()=>pick('shelf')),b(_t('Liste'),()=>pick('list')))
  function show(){
   const whole=S.settings.libraryView!=='list',open=whole&&filter.value==='Alle'&&!search.value.trim()&&KB.topLevel().length>0
   ;[...views.children].forEach((x,i)=>x.setAttribute('aria-pressed',String(whole===!i)))
   root.classList.toggle('wide',open)
   if(!open){place?.stop();place=null}
   else{if(!place){place=shelf(app);stop=()=>place?.stop();list.replaceChildren(place.el)}return}
   const matches=docs().filter(n=>(filter.value==='Alle'||filter.value===(n.category||(KB.isBoard(n)?'Canvas':'Dokument')))&&KB.titleOf(n.id).toLowerCase().includes(search.value.toLowerCase()))
   list.replaceChildren(...matches.map(docrow))
   if(!matches.length)list.append(fine(_t('Keine passenden Einträge')))
  }
  root.append(title(_t('Bibliothek')),line(box('sline',...tools().children,b(_t('+ Konzept'),()=>make(_t('Neues Konzept'),'Konzept',[_t('In eigenen Worten'),_t('Beispiel'),_t('Verbindung zu anderen Konzepten')])),b(_t('+ Datei bis 25 MB'),()=>input.click())),input),line(box('sline',search,filter),views),list)
  show()
 }

 function ensureDeck(k){
  const isKana=k==='kana', key='jpDeck'+k
  const existing=()=>S.nodes.get(S.settings[key])
   if(!KB.isDeck(existing())){
    let id
    S.tx(()=>{
     id=createDeck(isKana?_t('Hiragana · 46 Grundzeichen'):_t('Japanisch · Wörter 1–499'))
     ;(isKana?kana:words).forEach(([front,r,m,...examples],i)=>{
      const nid=addCard(id,{type:'f',front,back:[r,m,...examples,isKana?'':hint(i)].filter(Boolean).join('\n')})
      S.putNode(nid,{jpSource:k+i,...(isKana?{}:{initialMemo:hint(i)})})
     })
    })
    S.setSetting(key,id)
   }
   return existing().id
 }
 function deck(k){
  const isKana=k==='kana', key='jpDeck'+k
  const existing=()=>S.nodes.get(S.settings[key])
  const button=b('',()=>{
   app.open(ensureDeck(k))
  })
  button.textContent=KB.isDeck(existing())?_t('Stapel öffnen →'):t('{n} Karten als Stapel anlegen',{n:isKana?46:499})
  return button
 }
 if(page==='kana'){
  const grid=box('sgrid'),detail=box('spaper')
  function choose(i){
   S.setSetting('lastKana',i)
   const [c,r,m]=kana[i]
   grid.querySelectorAll('button').forEach((el,j)=>el.classList.toggle('chosen',i===j))
   const pad=h('canvas',{width:480,height:480,'aria-label':_t('Schreibfläche für ')+c})
   const ctx=pad.getContext('2d')
   const reset=()=>{
    ctx.clearRect(0,0,480,480);ctx.textAlign='center';ctx.font='350px "Noto Serif CJK JP"';ctx.fillStyle=getComputedStyle(pad).getPropertyValue('--pad-guide').trim()||'#ded9cc';ctx.fillText(c,240,360)
   }
   requestAnimationFrame(reset)   // erst im Dokument sind die Farben des Themas bekannt
   function draw(e){
    const rect=pad.getBoundingClientRect()
    ctx.lineTo((e.clientX-rect.left)*480/rect.width,(e.clientY-rect.top)*480/rect.height);ctx.stroke()
   }
   pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);ctx.beginPath();ctx.strokeStyle=getComputedStyle(pad).getPropertyValue('--accent').trim()||'#822e42';ctx.lineWidth=12;ctx.lineCap='round';draw(e)}
   pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))draw(e)}
   const example=words.find(w=>w[1].includes(c))
   detail.replaceChildren(line(sub(c+'  ·  '+r),fine((i+1)+' / 46')),pad,line(fine(_t('Zeichne die Form nach')),b(_t('Leeren'),reset)),h('p',{},m),example&&germanWords()?fine(example[1]+' · '+example[2]):fine(''),line(b('←',()=>choose((i+45)%46)),b(_t('Weiter  →'),()=>choose((i+1)%46),primary)))
  }
  kana.forEach(([c,r],i)=>{
   if([36,37,44].includes(i))grid.append(box(''))
   grid.append(b([c,fine(r+(score(i)>=2?' ✓':''))],()=>choose(i),score(i)>=2?'known':''))
  })
  root.append(line(title(_t('Hiragana')),b(_t('5 Zeichen üben'),quiz,primary)),fine(_t('Lies jede Reihe von links nach rechts. Ein Häkchen gibt es nach zwei richtigen Antworten in Folge pro Zeichen.')),
   box('scols',grid,detail),deck('kana'))
  choose(S.settings.lastKana||0)
 }
 function quiz(){
  const indices=kana.map((_,i)=>i)
  const ids=shuffle((done===46?shuffle(indices):indices).sort((a,b)=>Math.min(2,score(a))-Math.min(2,score(b))).slice(0,5))
  let right=0
  function ask(){
   view.scrollTop=0
   if(!ids.length){
    root.replaceChildren(title(right+_t(' von 5 richtig')),line(b(_t('Zur Zeichentafel'),goBack),b(_t('Nächste Runde'),quiz,primary)))
    return
   }
   const i=ids.shift(),[c,r,m]=kana[i]
   const opts=box('sanswers'),answer=box('')
   for(const option of shuffle([r,...shuffle(kana.map(a=>a[1]).filter(x=>x!==r)).slice(0,3)])){
    opts.append(b(option,()=>{
     const ok=option===r
     if(ok)right++
     answerMini(ok?3:1)
     S.setSetting('kana'+i,ok?score(i)+1:0)
     for(const el of opts.children){el.disabled=true;if(el.textContent===r)el.classList.add('known')}
     answer.append(sub((ok?_t('Richtig! '):_t('Noch einmal merken · '))+c+' = '+r),h('p',{},m),b(ids.length?_t('Weiter →'):_t('Ergebnis'),ask,primary))
    }))
   }
   root.replaceChildren(line(fine(_t('Frage ')+(5-ids.length)+' / 5'),b(_t('Zur Zeichentafel'),goBack)),box('spaper quiz',sub(_t('Wie liest du dieses Zeichen?')),box('glyph',c),opts,answer))
  }
  function goBack(){if(page==='kana')studioReset();else go('kana')()}
  function studioReset(){view.replaceChildren();studio(view,page,app)}
  ask()
 }
 if(page==='words'&&!words.length)root.append(line(title(_t('Wortschatz'))),fine(_t('Hier ist keine Wortliste vorhanden.')))
 else if(page==='words'){
  const state=streaks()
  const scope=h('select',{'aria-label':_t('Lernstand'),onchange:filter},[_t('Alle Wörter'),_t('Noch offen'),_t('Einmal richtig'),_t('Gemerkt')].map(t=>h('option',{},t)))
  const field=h('input',{placeholder:_t('Wort, Lesung oder Nummer'),oninput:filter})
  const list=box('slist'),detail=box('spaper')
  function filter(){
   const q=field.value.trim().toLowerCase()
   list.replaceChildren(...words.flatMap(([c,r,m],i)=>(!scope.selectedIndex||scope.selectedIndex===state[i]+1)&&(!q||+q===i+1||[c,r,m].join(' ').toLowerCase().includes(q))?[b([fine(String(i+1)),c,['',' •',' ✓'][state[i]]],()=>show(i),'word'+(i===S.settings.lastWord?' chosen':''))]:[]))
   if(!list.children.length)list.append(fine(_t('Keine Treffer')))
  }
  function show(i){
   S.setSetting('lastWord',i)
   const [c,r,m,jp,reading,de]=words[i]
   const memo=h('textarea',{rows:4,'aria-label':_t('Eigene Eselsbrücke'),oninput:()=>S.setSetting('memo'+i,memo.value)})
   memo.value=hint(i)
   const rate=ok=>{
    answerMini(ok?3:1)
    mark(i,ok);state[i]=ok?Math.min(2,state[i]+1):0
    toast(ok?(state[i]===2?_t('Gemerkt ✓'):_t('Einmal richtig')):_t('Zurück auf Anfang'))
    filter()
    const seq=[...list.querySelectorAll('button')].map(el=>+el.firstChild.textContent-1)
    show(seq.find(j=>j>i)??seq[0]??(i+1)%words.length)
   }
   const reveal=box('',sub(m),picture(i),fine(_t('Meine Eselsbrücke')),memo,line(b(_t('Nochmal'),()=>rate(false)),b(_t('Gewusst  →'),()=>rate(true),primary)),h('p',{},jp),fine(reading),h('p',{},de))
   if(i===435)reveal.append(fine(t('Angabe „{x}“ nach dem Beispielsatz korrigiert.',{x:original436})))
   const flip=b(_t('Antwort zeigen'),()=>flip.replaceWith(reveal),primary)
   detail.replaceChildren(fine(_t('Wort ')+(i+1)+' / '+words.length),box('glyph',c),h('p',{},r+'   ·   '+parts(r).map(x=>x[0]).join(' ')),fine(context(i)),flip,line(b(_t('← Zurück'),()=>show((i+words.length-1)%words.length)),b(_t('Weiter →'),()=>show((i+1)%words.length))))
   filter()
   const selected=list.querySelector('.chosen'); if(selected)list.scrollTop=selected.offsetTop-list.offsetTop-list.clientHeight/2
  }
  root.append(line(title(_t('Wortschatz')),deck('words')),fine(_t('Freies Üben zählt für den Wortschatz. Für Spaced Repetition nutze den Stapel.')),box('scols words',box('',field,scope,list),detail))
  show(S.settings.lastWord||0)
 }
 return{destroy(){stop()}}
}
