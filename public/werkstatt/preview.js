import {loc,t as _t,T as _T} from '../js/i18n.js'
import {h} from '../js/ui.js'
import {imprint,motifs} from './edition.js'
import {shine} from './prism.js'
import {chapter,chapters,engrave} from './living.js'
import {fieldsOf,fieldColor,signSky,HOUR} from './signature.js'
import {genome,cryptoSeed} from './colony.js'
import {hatch} from './hatch.js'
import {mood} from './progress.js'
import {press,patternName,surfaceName} from './pattern.js'
import {ranks,SELTEN_NAME} from './life.js'
const box=(cls,...kids)=>h('div',{class:cls},...kids)
/** Splits whole hours in the given proportions. The parts always add up to n. */
export function divide(n,values){
 const sum=values.reduce((a,b)=>a+b,0)
 const exact=values.map(v=>sum?v*n/sum:n/values.length),next=exact.map(Math.floor)
 const order=exact.map((v,i)=>i).sort((a,b)=>(exact[b]-next[b])-(exact[a]-next[a]))
 const rest=n-next.reduce((a,b)=>a+b,0)
 for(let i=0;i<rest;i++)next[order[i]]++
 return next
}
/** Shows a simulated future. Works on copies and never saves anything. */
export function future(roster,active,title,onclose){
 let run=4,rest=false,pet=structuredClone(active),hours=1000,stars=80,ornate=true,view
 const known=fieldsOf(active).filter(f=>f.id!=='~legacy').slice(0,4)
 const fields=known.length>1?known.map(f=>[f.id,title(f.id)]):[['~jp',_t('Japanisch')],['~math',_t('Mathematik')],['~bio',_t('Biologie')],['~history',_t('Geschichte')]]
 let weights=divide(hours,known.length>1?known.map(f=>f.ms):[4,3,2,1])
 const format=n=>n.toLocaleString(loc())
 const back=h('canvas',{width:600,height:900,'aria-hidden':'true'}),ink=h('canvas',{width:600,height:900,'aria-hidden':'true'})
 const name=h('h3',{}),caption=h('p',{'aria-live':'polite'})
 const slider=(label,max,set,tone)=>{
  const value=h('b',{}),input=h('input',{type:'range',min:0,max,step:1,'aria-label':label,oninput:e=>{set(+e.target.value);update()}})
  const row=h('label',{class:'futureRow'},h('span',{},label),value,input)
  if(tone)row.style.setProperty('--tone',tone)
  return {row,show(v,unit,top=max){input.max=top;input.value=v;value.textContent=format(v)+unit}}
 }
 const time=slider(_t('Lernzeit mit diesem Mini'),3000,v=>{weights=divide(v,weights);hours=v})
 const count=slider(_t('Gefestigte Karten'),600,v=>{stars=v})
 const shares=fields.map(([id,label],i)=>slider(label,hours,v=>{
  const others=divide(hours-v,weights.filter((_,j)=>j!==i));others.splice(i,0,v);weights=others
 },fieldColor(id)))
 const streak=slider(_t('Richtige Antworten in Folge'),10,v=>{run=v})
 const feeling=()=>mood({seen:rest?1:Date.now(),combo:run})
 const pause=h('label',{class:'futureCheck'},h('input',{type:'checkbox',onchange:e=>{rest=e.target.checked;update()}}),_t(' Nach einem Tag Pause'))
 const born=h('button',{type:'button',onclick:()=>hatch(pet,{preview:true})},_t('Schlüpfen ansehen'))
 const living=h('label',{class:'futureCheck'},h('input',{type:'checkbox',checked:true,onchange:e=>{ornate=e.target.checked;update()}}),_t(' Als Lebende Edition zeigen'))
 const own=h('button',{type:'button',onclick:()=>choose(structuredClone(active))},_t('Mein Mini'))
 const sample=h('button',{type:'button',onclick:()=>{const k=genome(cryptoSeed());press(k,roster);choose(k)}},_t('Beispiel würfeln'))
 const rarity=h('select',{onchange:e=>choose({...pet,seltenheit:e.target.value})},...ranks.map(r=>h('option',{value:r},SELTEN_NAME[r])))
 const stage=box('futureCard',back,ink)
 stage.onpointermove=e=>{const r=stage.getBoundingClientRect();view.light((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)}
 function choose(k){
  pet=k;view?.stop();view=shine(back,pet,feeling());rarity.value=pet.seltenheit
  name.textContent=pet.name
  own.setAttribute('aria-pressed',String(pet.seed===active.seed));sample.setAttribute('aria-pressed',String(pet.seed!==active.seed))
  update()
 }
 function update(){
  time.show(hours,' h');count.show(stars,'');streak.show(run,'');view.mood(feeling());shares.forEach((s,i)=>s.show(weights[i],' h',hours))
  const c=ink.getContext('2d');c.clearRect(0,0,600,900)
  const later={...pet,record:{ms:hours*HOUR,fields:weights.map((v,i)=>({id:fields[i][0],ms:v*HOUR}))}}
  if(ornate)engrave(c,later,hours,stars)
  signSky(c,later)
  const print=imprint(pet)
  caption.textContent=[motifs[print.style],patternName(print),surfaceName(ranks.indexOf(pet.seltenheit),print.style),ornate?chapters[chapter(hours)]:'',hours<1000?_T`Noch ${format(1000-hours)} h bis zur Signatur`:_t('Signatur freigeschaltet')].filter(Boolean).join(' · ')
 }
 const dialog=h('dialog',{class:'future','aria-label':_t('Blick in die Zukunft'),onclose:()=>{view?.stop();dialog.remove();onclose?.()}},
  box('futureTop',box('',h('h2',{},_t('Blick in die Zukunft')),h('p',{},_t('Alles hier ist simuliert. Dein Lernstand bleibt unverändert.'))),h('button',{type:'button',onclick:()=>dialog.close()},_t('Schließen'))),
  box('futureMain',box('futureView',stage,name,caption),
   box('futurePanel',box('futurePick',own,sample,h('label',{},_t('Seltenheit '),rarity),born),time.row,h('h4',{},_t('Lernzeit nach Fach')),...shares.map(s=>s.row),count.row,streak.row,pause,living)))
 document.body.append(dialog);dialog.showModal();choose(pet)
 return dialog
}
