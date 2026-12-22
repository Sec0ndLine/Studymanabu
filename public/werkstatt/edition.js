// Edition 1. This reversible 32-bit mix keeps distinct local seeds distinct.
import { t as _t, T as _T } from '../js/i18n.js';
import {local} from './namen.js'
export function imprint(k){
 if(!k.print){
  let x=k.seed>>>0
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  x=(x^(x>>>16))>>>0
  k.print={v:1,key:x,style:x%8,crest:(x>>>3)%24}
 }
 return k.print
}
export const motifs=local(['Sonnenfinsternis','Mondklinge','Nachtgarten','Splitter','Dornenstern','Geisterfeuer','Herzschlag','Perlmutt'])
export function dayNumber(now){
 const d=new Date(now)
 return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000
}
export function hearts(k,now=Date.now()){
 const r=k.record
 if(r?.lastDay==null)return 3
 const missed=Math.max(0,dayNumber(now)-r.lastDay-1)
 return Math.max(0,(r.lives??3)-Math.floor(missed/3))
}
export function practice(k,ms,answer,now=Date.now()){
 if(imprint(k).style!==6)return
 const r=k.record,day=dayNumber(now)
 if(!ms&&!answer)return
 if(r.lastTouch==null||now-r.lastTouch>=900000||day!==dayNumber(r.lastTouch)){
  r.partial=0;r.counted=false
 }
 r.lastTouch=now
 r.partial=(r.partial||0)+ms
 if(!r.counted&&(answer||r.partial>=60000)){
  r.sessions=(r.sessions||0)+1;r.counted=true
 }
 if(r.counted){
  r.lives=hearts(k,now)
  r.lastDay=day
 }
}
export function motto(k){
 return [_t('Mein Gehirn lädt noch. Bitte nicht schütteln.'),_t('Ich weiß es! Frag mich nur was anderes.'),_t('Drei Herzen. Ein Hirn. Wo ist mein Stift?'),_t('Wir haben gelernt. Der Beweis sitzt vor dir.'),_t('Ich esse Karteikarten. Am liebsten die leichten.'),_t('Heute schon mit Wissen geworfen?')][(imprint(k).key>>>8)%6]
}
export function heraldry(k){
 const {crest}=imprint(k)
 const side=[
 'M18 45 2 14 29 30 39 48 10 38 25 53 13 51 35 67 41 59Z',
 'M39 71 23 62 8 20 24 30 18 2 39 35 28 42Z',
 'M40 25 23 4 25 23 9 23 21 38 2 50 21 60 17 81 38 67Z',
 'M28 34 17 29 1 43 2 57 16 70 29 66 8 53 29 51Z',
 'M36 21Q-4 19 14 50Q26 68 2 75Q34 78 24 50Q14 31 36 21M35 64Q34 88 12 86Q35 98 43 73Z',
 'M45 31 35 9 7 28 18 35 2 65 21 57 30 87 40 61 24 48Z'
 ][crest%6]
 const crown=['M39 24 50 2 61 24 50 15Z','M34 30 25 0 44 14 50 4 56 14 75 0 66 30Z','M46 28 46 11 50 1 54 11 54 28Z','M32 29 50 6 68 29 50 18Z'][Math.floor(crest/6)]
 return '<svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true"><path d="'+side+'"/><path transform="translate(100) scale(-1 1)" d="'+side+'"/><path d="'+crown+' M38 72 50 98 62 72 50 79Z"/><circle cx="50" cy="50" r="23" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="50" cy="50" r="17"/><path d="M50 35 53 47 64 50 53 53 50 65 47 53 36 50 47 47Z" fill="#17212d"/></svg>'
}
