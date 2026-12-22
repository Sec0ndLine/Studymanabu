import {t as _t,T as _T} from '../js/i18n.js'
import {h} from '../js/ui.js'
import {ranks,hues,SELTEN_NAME,zeichne} from './life.js'
import {form,clockText} from './progress.js'
import {costs,rankOf,totalTime,problem,suggest,fuse} from './fusion.js'
import {signed} from './signature.js'
const box=(cls,...kids)=>h('div',{class:cls},...kids)
/** Lets the user pick cards of one rank and merges them. */
export function fusionTable(state,save,done){
 const roster=state.forge.roster,count=r=>roster.filter(k=>rankOf(k)===r).length
 const ready=costs.findIndex((n,r)=>count(r)>=n)
 let rank=ready>=0?ready:Math.max(0,costs.findIndex((n,r)=>count(r)>0)),chosen=[],sure=false
 const tabs=box('fuseTabs'),grid=box('fuseGrid'),info=h('p',{'aria-live':'polite'}),warn=h('p',{class:'fuseWarn'})
 const button=(label,onclick,cls='')=>h('button',{type:'button',class:cls,onclick},label)
 const go=button('',()=>{
  if(!sure){sure=true;render();return}
  const used=chosen.map(id=>roster.find(k=>k.seed===id))
  let pet
  try{pet=fuse(state,chosen)}catch(e){warn.textContent=e.message;return}
  save();dialog.close();done(pet,used)
 },'fuseGo')
 const pick=button(_t('Passend auswählen'),()=>{chosen=suggest(state,rank);sure=false;render()})
 const dialog=h('dialog',{class:'future fusionTable','aria-label':_t('Karten fusionieren'),onclose:()=>dialog.remove()},
  box('futureTop',box('',h('h2',{},_t('Karten fusionieren')),h('p',{},_t('Mehrere Karten vom selben Rang werden zu einer Karte des nächsten Rangs.'))),button(_t('Schließen'),()=>dialog.close())),
  tabs,grid,info,warn,box('fuseBar',pick,go))
 function render(){
  const need=costs[rank],pets=roster.filter(k=>rankOf(k)===rank)
  tabs.replaceChildren(...costs.map((n,r)=>{
   const tab=button(SELTEN_NAME[ranks[r]]+' · '+count(r)+' / '+n,()=>{rank=r;chosen=[];sure=false;render()})
   tab.setAttribute('aria-pressed',String(r===rank));tab.style.setProperty('--foil',hues[r]);return tab
  }))
  grid.replaceChildren(...pets.map(k=>{
   const on=chosen.includes(k.seed)
   const notes=[k.seed===state.forge.active?_t('Aktiv'):'',k.living?_t('Lebende Edition'):'',signed(k)?_t('Signaturkarte'):''].filter(Boolean).join(' · ')
   const tile=button([h('div',{class:'fuseArt',html:zeichne(k,form(k),{})}),h('b',{},k.name),h('small',{},clockText(totalTime(k))),notes?h('small',{class:'fuseNote'},notes):null],()=>{
    chosen=on?chosen.filter(id=>id!==k.seed):chosen.length<need?[...chosen,k.seed]:chosen
    sure=false;render()
   },'fuseTile')
   tile.setAttribute('aria-pressed',String(on));tile.disabled=!on&&chosen.length>=need;tile.style.setProperty('--foil',hues[rank])
   return tile
  }))
  if(!pets.length)grid.append(h('p',{},_t('Du hast noch keine Karte von diesem Rang.')))
  const used=chosen.map(id=>roster.find(k=>k.seed===id)),next=SELTEN_NAME[ranks[rank+1]]
  info.textContent=_T`${chosen.length} von ${need} Karten gewählt. Ergebnis: 1 × ${next}, Gesamtzeit ${clockText(used.reduce((n,k)=>n+totalTime(k),0))}`+_t(', eigene Lernzeit 0. Die neue Karte erbt Körper, Farben und Merkmale von diesen Minis.')
  const bad=problem(state,chosen),special=used.filter(k=>k.living||signed(k))
  warn.textContent=bad?'':(sure?_t('Die gewählten Karten verlassen deine Sammlung. '):'')+(special.length?_t('Achtung, darunter sind besondere Karten: ')+special.map(k=>k.name).join(', ')+'.':'')+(chosen.includes(state.forge.active)?_t(' Die neue Karte wird dein aktiver Mini.'):'')
  go.disabled=!!bad;go.textContent=sure?_t('Wirklich verschmelzen'):_T`${need} Karten verschmelzen`
  go.classList.toggle('sure',sure)
  pick.disabled=suggest(state,rank).length<need
 }
 document.body.append(dialog);dialog.showModal();render()
 return dialog
}
