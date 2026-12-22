import { t as _t, T as _T } from '../js/i18n.js';
import {m} from './namen.js'
import {livingRoll} from './living.js'
import {press} from './pattern.js'
import {miniLines,miniPet,ranks,rollRank,coats,coatRoll,COMMON,SECRET,BRED,line,figure} from './life.js'
import {roll,breed,genesOf,sign,whiteRoll} from './genes.js'
export {line}
export const identity=k=>k.seed.toString(16).padStart(8,'0').toUpperCase()
export const colors=['#ffc278','#9affd4','#a3c6ff','#ffa1b5','#d7adff','#ffdf81','#aadd68','#70ede7']
export const crests=['Mondfedern','Sternsplitter','Flammenkranz','Blattfächer','Perlen','Frostkamm']
const first='Ari Mio Taro Sumi Neri Ravi Fio Kiri Ira Juno Nori Sol Yuna Koa Pino Runa Kumo Lumi Kio Sena Fen Eno Liv Noa'.split(' ')
const last='Mondsaum Nebeltau Windruf Wellenlied Lichtkeim Zimtblatt Funkenflug Dämmerfels Kupferherz Morgenrot Sternfall Schneeflug Moosgrund'.split(' ')
export const cryptoSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]
/** `rank` is given for merged cards. The secret only ever comes as a Singularität: always when drawn, one time in four when merged.
 * Four in five are new spirits from the kit. Merged cards always are, and take after `parents`. */
export function genome(seed,rank=null,parents=null){
 let x=seed
 const rand=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}
 const n=max=>Math.floor(rand()*max)
 const id=n(COMMON),pet=miniPet(id,seed,n(3)),drawn=rollRank(rand)
 pet.seltenheit=ranks[rank??drawn]
 pet.name=first[n(first.length)]+' '+m(last[n(last.length)])
 pet.dna={crest:n(6),tint:n(8),size:85+n(30),spots:n(7)+2,phase:n(360)}
 const rgb=v=>[1,3,5].map(i=>parseInt(v.slice(i,i+2),16))
 const accent=colors[pet.dna.tint],shift=rgb(accent)
 pet.farbe='#'+rgb(pet.farbe).map((v,j)=>Math.round(.74*v+.26*shift[j]).toString(16).padStart(2,'0')).join('')
 pet.akzent=accent
 const kit=n(5)>0||!!parents
 if(kit){
  pet.gestalt='mini'+BRED;pet.genes=parents?breed(parents.map(k=>genesOf(k,figure(k))),seed,rank??drawn):roll(seed,rank??drawn,whiteRoll(seed))
  pet.farbe=pet.genes.colour;pet.akzent=pet.genes.accent;pet.temperament=pet.genes.mad?'wild':n(2)?'sanft':'ruhig'
 }
 // Most spirits from the kit wear the colours of their world.
 const coat=pet.genes?.white?'':!kit||n(5)<2?coatRoll(seed):''
 if(coat){pet.coat=coat;pet.farbe=coats[coat][0];pet.akzent=coats[coat][1]}
 pet.wesen=_T`${line(pet)[0]} aus der Familie ${line(pet)[3]}. `+['Folgt jeder leuchtenden Spur.','Lässt sich gern Zeit am Wasser.','Wacht über die jüngsten Triebe.','Versteckt sich am liebsten im Blätterdach.'][n(4)]
 if((rank??drawn)===ranks.length-1&&(rank==null||seed%4===0)){
  const own=miniLines[SECRET]
  pet.gestalt='mini'+SECRET;pet.farbe=own[5];pet.akzent=own[6];pet.wesen=own[8];delete pet.coat;delete pet.genes
 }
 // The draw is independent of rarity. Keep its result with this card.
 pet.living=livingRoll(seed)
 pet.auraRoll=n(8)===0?n(18):-1
 return pet
}
const lookKey=k=>[k.gestalt,k.farbe,k.temperament,k.dna?.crest,k.dna?.size,k.dna?.spots,k.dna?.tint,k.coat,k.genes&&sign(k.genes)].join('|')
export function drawMini(state,random=cryptoSeed,rank=null,parents=null){
 const s=state.forge
 const seeds=new Set(s.roster.map(k=>k.seed)),seen=new Set(s.roster.map(lookKey)),names=new Set(s.roster.map(k=>k.name))
 for(let i=0;i<1000;i++){
  const seed=random()>>>0
  if(seeds.has(seed))continue
  const pet=genome(seed,rank,parents)
  if(seen.has(lookKey(pet)))continue
  if(names.has(pet.name))pet.name+=' '+line(pet)[0]
  press(pet,s.roster)
  if(state.individualLevels)pet.record={ms:0,points:0,answers:0}
  pet.born=state.score;pet.found=Date.now()
  s.roster.unshift(pet)
  if(state.individualLevels)return pet
  const island=state.isles[state.zone]
  if(island.residents.length<8)island.residents.push(seed)
  return pet
 }
 throw Error(_t('Keine neue Signatur gefunden'))
}
/** Somebody new starts with three eggs instead of three Minis. */
export const EGGS=3
export const firstAlbum=()=>({...migrate(null,cryptoSeed,0),eggs:EGGS})
/** Opens one of them. Luck alone decides, with the same odds as any other draw. Null when none is left. */
export function openEgg(s,random){
 if(!s.eggs)return null
 const k=drawMini(s,random)
 s.eggs--;s.forge.active??=k.seed
 return k
}
export function migrate(previous,random=cryptoSeed,least=EGGS){
 const f=previous?.forge||{},seen=new Set()
 const roster=structuredClone((f.roster||[]).filter(k=>/^mini\d+$/.test(k.gestalt)&&line(k)&&!seen.has(k.seed)&&seen.add(k.seed)))
 const owned=data=>Object.fromEntries(roster.filter(k=>data?.[k.seed]).map(k=>[k.seed,structuredClone(data[k.seed])]))
 const s={score:previous?.score||0,hideStudyPet:previous?.hideStudyPet||false,forge:{roster,active:f.active,kits:owned(f.kits),looks:owned(f.looks),crafted:f.crafted||[]},zone:0,isles:Array.from({length:3},()=>({residents:[],positions:{}})),subjects:[],success:0,rolled:0,processed:0,blossoms:0,custom:(previous?.packs||[]).flat().filter(v=>v.type==='gear')}
 const home=s.isles[0]
 if(seen.has(f.active))home.residents.push(f.active)
 for(const k of roster)if(home.residents.length<8&&!home.residents.includes(k.seed))home.residents.push(k.seed)
 while(roster.length<least)drawMini(s,random)
 if(!seen.has(f.active)&&home.residents.length){
  s.forge.active=home.residents[0]
  s.forge.kits[s.forge.active]??=structuredClone(f.kits?.[f.active]||previous?.gear||{})
 }
 return s
}
export function syncGrowth(s,reviews,subject){
 const counts=new Map(),days=new Set()
 const groups=new Map(s.subjects.map(d=>[d.id,d]))
 for(let j=0;j<reviews.length;j++){
  const [id,ts,rating]=reviews[j]
  if(rating<3)continue
  const n=1+(counts.get(id)||0);counts.set(id,n);days.add(new Date(ts).toDateString())
  if(j<s.processed)continue
  const group=subject(id)||'_other'
  if(!groups.has(group)){const entry={id:group,count:0,flowers:0};s.subjects.push(entry);groups.set(group,entry)}
  const data=groups.get(group)
  data.count++;s.success++
  if(n===3){data.flowers++;s.blossoms++}
 }
 s.processed=Math.max(s.processed,reviews.length)
 s.score=Math.max(s.score,s.success)
 s.days=Math.max(s.days||0,days.size)
}
export const available=s=>Math.max(0,Math.floor(s.success/5)-s.rolled)
export function recruit(s,random){
 if(!available(s))return null
 const k=drawMini(s,random);s.rolled++;return k
}
export function activate(s,k){
 if(s.individualLevels){s.forge.active=k.seed;return}
 const home=s.isles[s.zone]
 if(!home.residents.includes(k.seed)){
  if(home.residents.length>=8)home.residents.pop()
  for(const other of s.isles)other.residents=other.residents.filter(id=>id!==k.seed)
  home.residents.push(k.seed)
 }
 s.forge.active=k.seed
}
export function clampPoint(x,y){
 const d=Math.max(1,Math.hypot((x-480)/360,(y-340)/137))
 return [480+(x-480)/d,340+(y-340)/d]
}
