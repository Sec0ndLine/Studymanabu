import {m} from './namen.js'
import {loc,tn,t as _t,T as _T} from '../js/i18n.js'
import {counter} from './counter.js'
import {signed,fieldsOf,fieldColor,signSky,HOUR} from './signature.js'
import {chapter,chapters,engrave} from './living.js'
import {imprint,hearts,heraldry,motifs,motto} from './edition.js'
import {shine} from './prism.js'
import {patternName,surfaceName} from './pattern.js'
import {future} from './preview.js'
import {xp,level,form,duration,clockText,mood} from './progress.js'
import {h} from '../js/ui.js'
import {animus} from './animus.js'
import {totalTime,totalAnswers} from './fusion.js'
import {fusionTable} from './fusionTable.js'
import {hatch} from './hatch.js'
import {crowd} from './crowd.js'
import {zeichne,SELTEN_NAME,ranks,hues} from './life.js'
import {activate,available,recruit,line} from './colony.js'
const box=(cls,...kids)=>h('div',{class:cls},...kids)
const btn=(v,click,cls='',disabled=false)=>h('button',{type:'button',class:cls,onclick:click,disabled},v)
const small=v=>h('small',{},v)
const seenEP=new Map()
export function village(view,state,save,title,demo,talks={}){
 const s=state.forge
 const el=box('havens')
 view.append(el)
 let onlyAura=false,kill=()=>{},query='',fresh,dialog,albumPage=0,picked=null
 const turned=new Set()
 const active=()=>s.roster.find(k=>k.seed===s.active)
 const sessions=k=>tn('{n} Sitzung','{n} Sitzungen',k.record.sessions||0)
 function heartRow(k){
  const n=hearts(k)
  const icons=[0,1,2].map(i=>h('span',{class:i<n?'intact':'broken',html:'<svg viewBox="0 0 32 30" aria-hidden="true"><path fill="currentColor" d="'+(i<n?'M16 28C12 24 1 17 1 9C1 0 12 -1 16 6C20 -1 31 0 31 9C31 17 20 24 16 28Z':'M12 25Q0 16 1 9C1 0 10 1 13 5L10 13L15 15L11 19Z M18 28L15 20L20 14L15 11L19 5C25 -2 32 4 31 10Q30 18 18 28Z')+'"/></svg>'}))
  const row=box('hearts',...icons)
  row.setAttribute('aria-label',n+_t(' von 3 Herzen'))
  return row
 }
 const renderPet=k=>h('div',{class:'havenPortrait',html:zeichne(k,form(k))})
 function use(k){activate(state,k);save()}
 // A new card is already saved here. The animation only presents it.
 function born(k,used=[]){
  onlyAura=false;fresh=picked=k.seed;albumPage=0;query=''
  dialog=hatch(k,{used,state,onclose:render})
 }
 function recruitOne(){
  const k=recruit(state)
  if(!k)return
  save();born(k)
 }
 function render(){
  kill();kill=()=>{}
  const count=available(state)
  const current=active()
  const header=box('havenHead',box('',small('STUDYMANABU   /   '+s.roster.length+' MINIS'),h('h1',{},_t('Sammelbuch'))),box('havenRow',btn(_t('Blick in die Zukunft'),()=>{dialog=future(s.roster,current,title)}),btn(_t('Karten fusionieren'),()=>{dialog=fusionTable(state,save,born)})))
  el.replaceChildren(header)
  if(demo)el.append(box('havenDemo',small(_t('DEMO · JE 5 ANTWORTEN UND 5 MINUTEN')),...[_t('Japanisch'),_t('Geschichte'),_t('Biologie')].map(name=>btn(name+' +5',()=>{demo(name);render()}))))
  // The counter starts where it was last seen and rolls up to what studying has added since.
  const now=xp(current),ep=counter(seenEP.get(current.seed)??now)
  let before=seenEP.get(current.seed)??now
  seenEP.set(current.seed,now);requestAnimationFrame(()=>ep.to(now,450))
  const invite=box('havenInvite',box('',small(_t('AKTIV')),ep.el,h('b',{},current.name+' · '+(imprint(current).style===6?sessions(current):duration(current))),h('strong',{},count?tn('{n} Wurf verfügbar','{n} Würfe verfügbar',count):_T`Noch ${5-state.success%5} × Gut oder Leicht`)),btn(_t('Mini würfeln'),recruitOne,'primaryMini',!count))
  {
   const effect=k=>animus.auraId(k,animus.load(state,k))
   const auraName=k=>animus.choices.aura[effect(k)]||''
   const countAura=s.roster.filter(k=>effect(k)>=0).length

   const filter=btn(_t('Mit Aura · ')+countAura,()=>{onlyAura=!onlyAura;filter.setAttribute('aria-pressed',String(onlyAura));albumPage=0;cards()})
   filter.setAttribute('aria-pressed',String(onlyAura))
   const search=h('input',{type:'search',placeholder:_t('Name, Art oder Aura'),value:query,'aria-label':_t('Minis suchen'),oninput:e=>{query=e.target.value;albumPage=0;cards()}})
   const deck=box('havenDeck'),pager=box('havenPager'),hint=small('')
   const mode=(id,name)=>{const b=btn(name,()=>{state.albumView=id;save();cards()});b.dataset.mode=id;return b}
   const modes=h('div',{class:'havenModes',role:'group','aria-label':_t('Ansicht')},mode('karten',_t('Karten')),mode('schar',_t('Schar')))
   // Next to the stage: who this is, and the way back to the card.
   const about=k=>{
    const on=k===active(),effect=auraName(k)
    return[small(SELTEN_NAME[k.seltenheit]+(on?_t(' · Aktiv'):'')),h('h2',{},k.name),h('p',{},[line(k)[form(k)-1],m(k.temperament),m(k.coat||''),effect&&'✦ '+effect].filter(Boolean).join(' · ')),
     box('learnLine',small(_t('Lernzeit')),h('strong',{},duration(k))),box('learnLine',small(_t('Antworten')),h('strong',{},k.record.answers)),
     box('foilButtons',btn(on?_t('Aktiv'):_t('Aktivieren'),()=>{picked=k.seed;use(k);render()},'primaryMini',on),btn(_t('Karte zeigen'),()=>{state.albumView='karten';save();reveal=k.seed;cards()}))]
   }
   let reveal=null
   el.append(invite,hint,box('havenTools',h('h2',{},_t('Meine Minis')),modes,filter,search,pager),deck)
   let drivers=[]
   kill=()=>{for(const fx of drivers)fx.stop();drivers=[]}
   function cards(){
    for(const fx of drivers)fx.stop();drivers=[]
    const match=s.roster.filter(k=>(!onlyAura||effect(k)>=0)&&[k.name,signed(k)?_t('Signaturkarte'):'',k.living?_t('Lebende Edition'):'',m(k.coat||''),auraName(k),motifs[imprint(k).style],patternName(imprint(k)),...line(k).slice(0,5),SELTEN_NAME[k.seltenheit]].join(' ').toLowerCase().includes(query.toLowerCase()))
    const all=state.albumView==='schar'
    for(const b of modes.children)b.setAttribute('aria-pressed',String((b.dataset.mode==='schar')===all))
    hint.textContent=all?_t('Wer dasselbe Fach gelernt hat, steht zusammen. Klick einen Mini an: Er hüpft, und die anderen schauen hin. Nur dein aktiver Mini sammelt Erfahrung.'):_t('Klicke auf eine Karte, um sie umzudrehen. Nur dein aktiver Mini sammelt Erfahrung.')
    deck.className=all?'':'havenDeck';pager.hidden=all
    if(all){
     const group=crowd(match,picked??s.active,{info:about,onpick:k=>{picked=k.seed},title,...talks,
      // `match` can be a search result, so what the other Minis learned is kept.
      book:state.crowdBook,onteach:v=>{const here=new Set(s.roster.map(k=>String(k.seed)));state.crowdBook=Object.fromEntries(Object.entries({...state.crowdBook,...v}).filter(([seed])=>here.has(seed)));save()},
      // The active Mini shows what it earned since the last visit, all others just fill up.
      ep:k=>{const to=xp(k),from=before;if(k===current&&from<to){before=to;return{from,to}}return{from:to-to%100,to,quiet:true}},
      chatty:state.crowdTalk!==false,onchatty:v=>{state.crowdTalk=v;save()}})
     drivers.push(group);deck.replaceChildren(group.el)
     return
    }
    if(reveal!=null){albumPage=Math.max(0,Math.floor(match.findIndex(k=>k.seed===reveal)/12));picked=reveal}
    const max=Math.max(1,Math.ceil(match.length/12));albumPage=Math.min(max-1,albumPage)
    pager.replaceChildren(btn('‹',()=>{albumPage--;cards()},'',albumPage===0),small((albumPage+1)+' / '+max),btn('›',()=>{albumPage++;cards()},'',albumPage===max-1))
    deck.replaceChildren()
    if(!match.length)deck.append(_t('Keine passenden Minis.'))
    for(const k of match.slice(albumPage*12,albumPage*12+12)){
     const current=k===active()
     const art=renderPet(k),name=auraName(k)
     if(name){
      art.classList.add('withAura')
      drivers.push(animus.attach(art,k,form(k),state,{},{map:true,album:true,special:-1,tier:0}))
     }
     const points=xp(k),progress=points%100
     const print=imprint(k),heart=print.style===6,rank=ranks.indexOf(k.seltenheit)
     const seal=h('div',{class:'seal',html:heraldry(k)})
     const rarity=SELTEN_NAME[k.seltenheit]
     const actions=box('foilButtons',btn(current?_t('Aktiv'):_t('Aktivieren'),()=>{use(k);render()},'primaryMini',current))
     const front=box('miniFoil'+(current?' chosenMini':''),
      seal,box('foilLabel',small(rarity),small(current?_t('● Aktiv'):'Lv. '+level(k))),
      art,h('h2',{class:'cardTitle'},k.name),
      box('auraStamp',name?'✦  '+name:[line(k)[form(k)-1],m(k.temperament),m(k.coat||'')].filter(Boolean).join(' · ')),
      box('levelLine',h('strong',{},'Level '+level(k)),small(progress+_t(' / 100 EP'))),
      h('progress',{value:progress,max:100,'aria-label':_t('Fortschritt zu Level ')+(level(k)+1)}),
      heart?box('heartFront',heartRow(k),h('strong',{},sessions(k))):box('learnLine',small(_t('Lernzeit')),h('strong',{},duration(k))),
      box('learnLine',small(_t('Antworten')),h('strong',{},k.record.answers)),
      k.fusion?box('learnLine fusionLine',small(_t('Gesamtzeit')),h('strong',{},clockText(totalTime(k)))):null,
      box('learnLine patternLine',small(_t('Muster')),h('strong',{},surfaceName(rank,print.style)+' · '+motifs[print.style]+(patternName(print)?' · '+patternName(print):''))),actions)
     const hours=Math.floor(k.record.ms/3600000),stars=k.record.stars?.length||0
     if(signed(k)){
      const legend=box('signatureLegend',h('strong',{},_t('✦ Persönliche Signatur')))
      for(const field of fieldsOf(k)){
       legend.append(box('signatureField',h('i',{style:{background:fieldColor(field.id)}}),h('span',{},title(field.id)),small((field.ms/HOUR).toLocaleString(loc(),{maximumFractionDigits:1})+' h')))
      }
      front.append(legend)
     }
     if(k.living)front.append(box('livingTag',_t('✦ Lebende Edition · ')+tn('{n} Stern','{n} Sterne',stars)))
     const canvas=h('canvas',{width:600,height:900,'aria-hidden':'true'})
     const back=box('printBack alive art'+print.style,canvas,box('varnish'))
     const layer=k.living||signed(k)?h('canvas',{width:600,height:900,class:'livingInk','aria-hidden':'true'}):null
     if(layer)back.append(layer)
     if(heart)back.append(box('oath',h('p',{},motto(k)),heartRow(k),h('strong',{},sessions(k))))
     if(print.style===5)for(let i=0;i<16;i++){
      const spark=box('coal')
      spark.style.setProperty('--pos',(i*37+print.crest)%99+'%')
      spark.style.animationDelay=-i*.39+'s'
      back.append(spark)
     }
     const inner=box('turnSheet',front,back)
     const card=box('folio grade'+rank+(fresh===k.seed?' minted':''),inner)
     let painted=false,glow
     function flip(){
      if(turned.has(k.seed))turned.delete(k.seed);else turned.add(k.seed)
      update()
     }
     const control=btn('',flip,'turnControl')
     card.append(control)
     function update(){
      const show=turned.has(k.seed)
      if(show&&!painted){if(k.living)engrave(layer.getContext('2d'),k,hours,stars);if(signed(k))signSky(layer.getContext('2d'),k);painted=true}
      if(show&&!glow){const view=shine(canvas,k);glow=view;drivers.push(view)}
      else if(!show&&glow){glow.stop();glow=null}
      card.classList.toggle('turned',show)
      front.setAttribute('aria-hidden',String(show));front.inert=show
      back.setAttribute('aria-hidden',String(!show))
      control.setAttribute('aria-label',k.name+' · '+(show?_t('Vorderseite zeigen'):_t('Rückseite zeigen')))
      control.setAttribute('aria-pressed',String(show))
      control.title=show?motifs[print.style]+(signed(k)?_t(' · Persönliche Signatur'):'')+(k.living?' · '+chapters[chapter(hours)]+' · '+tn('{n} Stern','{n} Sterne',stars):'')+_t(' · Zur Vorderseite'):_t('Karte umdrehen')
     }
     update()
     card.onpointermove=e=>{
      const r=card.getBoundingClientRect()
      glow?.light((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
      card.style.setProperty('--shineX',100*(1-(e.clientX-r.left)/r.width)+'%')
      card.style.setProperty('--shineY',100*(e.clientY-r.top)/r.height+'%')
     }
     card.style.setProperty('--foil',hues[rank])
     card.style.setProperty('--fur',k.farbe)
     if(heart)for(const node of card.querySelectorAll('.heartFront,.oath'))node.mini=k
     deck.append(card)
     if(k.seed===reveal){reveal=null;requestAnimationFrame(()=>card.scrollIntoView({block:'center'}))}
    }
   }
   cards();fresh=null
   const refresh=setInterval(()=>{
    if(!el.isConnected)return
    for(const node of deck.querySelectorAll('.heartFront,.oath')){
     const pet=node.mini
     if(pet)node.querySelector('.hearts')?.replaceWith(heartRow(pet))
    }
   },60000)
   const stop=kill
   kill=()=>{clearInterval(refresh);stop()}

   el.append(h('label',{},h('input',{type:'checkbox',checked:!state.hideStudyPet,onchange:e=>{state.hideStudyPet=!e.target.checked;save()}}),_t(' Aktiven Mini beim Lernen zeigen')))
   el.append(h('details',{},h('summary',{},_t('Wie wachsen meine Minis?')),h('p',{},_t('Karten vom selben Rang lassen sich fusionieren: 3 Gewöhnliche, 4 Ungewöhnliche, 5 Seltene, 6 Epische, 7 Legendäre oder 8 Mythische ergeben eine neue Karte des nächsten Rangs. Ihre eigene Lernzeit beginnt bei null. Die Gesamtzeit zählt alle verschmolzenen Karten zusammen und läuft mit dir weiter.')),h('p',{},_t('Die Rückseite deines Minis reagiert auf dein Lernen. Mit jeder richtigen Antwort in Folge werden Flammen höher und Sterne schneller, bis zur zehnten. Nach einer halben Stunde Pause lässt die Glut langsam nach, nach einem Tag glimmt sie nur noch.')),h('p',{},_t('Schon beim Würfeln bekommt jeder neue Mini ein eigenes Muster: Motiv, Überdruck, Farbverlauf, Ausschnitt und eine Nummer. In deiner Sammlung kommt keine Nummer doppelt vor. Minis von früher behalten ihr gedrucktes Motiv.')),h('p',{},_t('Die Seltenheit bestimmt die Oberfläche: Gewöhnliche und ungewöhnliche Karten sind matt, seltene spiegeln und wechseln ihre Farben, ab Episch kommt der Holo-Effekt dazu. Perlmutt und Splitter sind eine Stufe voraus: Sie spiegeln immer und zeigen Holo schon ab Selten.')),h('p',{},_t('Nach 1.000 Stunden mit einem Mini erscheint seine persönliche Signatur. Jedes Fach bekommt ein Sternbild. Die Lernzeit bestimmt, wie groß und hell es wird. Wir zählen nach Stapel, sonst nach Ordner oder Dokument. Frühere Stunden ohne Fach bleiben separat.')),h('p',{},_t('Die Lebende Edition erscheint bei etwa einem von 1.000 neuen Minis. Jede volle Lernstunde setzt einen Goldpunkt. Bei 10, 50, 100 und 500 Stunden wächst der Rahmen. Für jede Karte, die mit diesem Mini eine Stabilität von mindestens 21 Tagen erreicht, erscheint einmalig ein Stern.')),h('p',{},_t('Herzkarten zählen gemeinsame Sitzungen ab der ersten Antwort oder einer aktiven Minute. Nach 15 Minuten Pause oder am nächsten Kalendertag beginnt eine neue Sitzung. Ab der ersten Sitzung bricht für je drei volle Tage ohne gemeinsames Lernen ein Herz. Level und Sammlung bleiben erhalten.')),h('p',{},_t('Pro aktiver Lernminute gibt es 1 EP. Antworten geben 2 EP für Nochmal, 5 für Schwer und 10 für Gut oder Leicht. Je 100 EP steigt dein Mini ein Level auf. Bei 50 und 200 EP verändert er seine Gestalt.')),h('p',{},_t('Die Uhr läuft bei Karteikarten, Hiragana, Wortschatz, Dokumenten und auf dem Canvas. Nach 60 Sekunden ohne Eingabe oder beim Wechsel in ein anderes Fenster pausiert sie. Alle fünf guten oder leichten Kartenwiederholungen bekommst du einen Wurf.'))))
  }
 }
 render()
 return {destroy(){kill();if(dialog?.open){dialog.onclose=null;dialog.close();dialog.remove()}el.remove()}}
}
