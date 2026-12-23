import { t as _t, T as _T, lang } from './i18n.js';
import {imprint} from '../werkstatt/edition.js'
import * as S from './store.js'
import * as KB from './kb.js'
import {firstAlbum,migrate,syncGrowth} from '../werkstatt/colony.js'
import {restoreProgress,stopStudy} from './miniTime.js'
import {subjectQuestions,checkAnswer} from './petTalk.js'
import {village} from '../werkstatt/island.js'
import {nest} from './firstEggs.js'
import {h} from './ui.js'

export function prepareAlbum(){
 const key='inseln:v1'
 const old=S.settings[key]
 const state=old?structuredClone(old):S.settings['buddy:v1']?migrate(S.settings['buddy:v1']):firstAlbum()
 const first=!state.individualLevels
 if(!first)for(const k of state.forge.roster)restoreProgress(k,state.score)
 const save=()=>S.setSetting(key,structuredClone(state))
 syncGrowth(state,S.reviews,id=>{
  const node=S.cards.get(id)?.node
  return node&&(KB.deckOf(node)||S.docOf(node)?.id)
 })
 if(!old)for(const pet of state.forge.roster)if(pet.found&&pet.dna)pet.born=state.score
 if(first){
  for(const k of state.forge.roster)restoreProgress(k,state.score)
  state.individualLevels=true
 }
 let changed=false
 for(const k of state.forge.roster){
  if(!k.print){imprint(k);changed=true}
  if(/ · [0-9A-F]{8}$/.test(k.name)){k.name=k.name.slice(0,-11);changed=true}
 }
 if(changed||first||!old||old.processed!==state.processed)save()
 return {state,save}
}
export function homeIslands(view){
 // Write the running clock first, so the album and a fusion see every second.
 stopStudy()
 const {state,save}=prepareAlbum()
 if(state.eggs){ // the collection opens when all eggs have hatched
  let inner,gone=false
  const n=nest(state,save,{done(){n.stop();n.el.remove();if(!gone)inner=homeIslands(view)}})
  view.append(n.el)
  return{destroy(){gone=true;n.stop();n.el.remove();inner?.destroy()}}
 }
 return village(view,state,save,id=>id==='~jp'?_t('Japanisch'):id==='~legacy'?_t('Ohne Fachzuordnung'):id==='_other'?_t('Weitere Karten'):S.nodes.has(id)?KB.titleOf(id):_t('Archiviertes Fach'),undefined,{questions:id=>subjectQuestions(id),check:checkAnswer})
}
/** The very first start: three eggs over the app. Closing it loses nothing, they wait in the collection.
 * setLanguage(v): changes the language of the whole app. The dialog then opens again in that language. */
/** then(): what follows once the eggs are chosen or put off. Changing the language opens the dialog again and does not count. */
export function firstStart(setLanguage,then=()=>{}){
 const {state,save}=prepareAlbum()
 if(!state.eggs)return then()
 let n,again=false
 const box=document.createElement('dialog');box.className='eggsBox'
 const end=()=>{n.stop();box.remove();if(!again)then()}
 n=nest(state,save,{done:()=>box.close(),later:()=>box.close()})
 const pick=h('div',{class:'set-seg eggLang',role:'radiogroup','aria-label':'Language / Sprache'},[['en','English'],['de','Deutsch']].map(([v,name])=>h('button',{type:'button',role:'radio',lang:v,'aria-checked':String(v===lang()),onclick(){if(v===lang())return;again=true;box.close();setLanguage(v);firstStart(setLanguage,then)}},name)))
 const brand=h('div',{class:'eggBrand'},h('b',{translate:'no'},'LoreCraft'),h('span',{},_t('Lernen mit Minis')))
 box.append(pick,brand,n.el);box.addEventListener('close',end);document.body.append(box);box.showModal();n.el.querySelector('.egg')?.focus()
}
