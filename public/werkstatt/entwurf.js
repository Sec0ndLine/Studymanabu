// Lets a language model design a Mini. The model never draws: it picks parts from lists and answers with JSON.
// Prompt and schema are made from the tables in genes.js, so they always match the kit.
// `fromDesign` turns any answer into a valid spirit, whatever the model got wrong.
import {SLOT,CLASSES,bodies,worlds,about,worldOf,complete,roll} from './genes.js'
import {random,mix} from './pixel.js'
import {pick as say} from '../js/i18n.js'
import {BODIES,LANDS,m} from './namen.js'
const PLACE=()=>say({ears:'Ohren oder Hörner',top:'auf dem Kopf',back:'auf dem Rücken oder um ihn herum',tail:'Schwanz',hand:'in der Hand',skin:'Muster auf dem Körper',face:'im Gesicht',neck:'am Hals',feet:'Füße',air:'schwebt in der Luft, rain und storm nur bei cloud'},{ears:'ears or horns',top:'on the head',back:'on the back or around it',tail:'tail',hand:'in the hand',skin:'pattern on the body',face:'on the face',neck:'around the neck',feet:'feet',air:'floats in the air, rain and storm only with cloud'})
const EYES=()=>say(['rund','hochkant','schmal','groß','Knopfaugen','leuchtend','sehr groß'],['round','upright','narrow','big','button eyes','glowing','very big']),MOUTHS=()=>say(['Lächeln','offen','klein','Zähne','Hasenmund','Katzenmund','keiner'],['smile','open','small','teeth','hare mouth','cat mouth','none'])
const slots=Object.keys(SLOT)
/** Every combination of places has its own short line, so a small model sees what is free. */
const line=body=>{const a=about(body),full=s=>a.fits[s].length>=SLOT[s].length-2
 return `- ${body} (${say(a.name,BODIES[body])[1]}): ${slots.filter(s=>a.fits[s]).map(s=>full(s)?s:`${s}[${a.fits[s].join(' ')}]`).join(', ')||say('nichts','nothing')}${a.has.length?` | ${say('hat schon','already has')}: ${a.has.join(' ')}`:''}`}
export const designPrompt=()=>say(`Du entwirfst kleine Pixel-Geister für die Lern-App Studymanabu. Du zeichnest nicht selbst. Du wählst Bausteine aus festen Listen, das Programm zeichnet daraus den Geist.

ANTWORT
Antworte mit genau einem JSON-Objekt. Kein Text davor oder danach, keine Erklärung, kein Markdown.

VORGEHEN
1. Lies den Wunsch und finde EINE klare Idee, zum Beispiel "schläfriger Eisritter".
2. Wähle den Körper (body), der die Idee am besten trägt. Er ist das Wichtigste.
3. Wähle die Welt (world), die zur Stimmung passt.
4. Wähle 2 bis 4 Merkmale, die dieselbe Idee erzählen. Alle anderen Plätze bleiben "".
5. Wähle zwei Farben mit deutlichem Unterschied.
6. Gehe am Ende jeden Platz durch: Steht er hinter deinem Körper? Steht dein Wort in seiner Liste? Wenn nicht, schreibe "".

REGELN
- Nimm nur Wörter aus den Listen, genau so geschrieben. Erfinde keine Bausteine.
- Hinter jedem Körper stehen seine freien Plätze. Was nach "hat schon" steht, ist fest dabei und wird nicht noch einmal gewählt. Steht ein Platz nicht da, bleibt er "". Stehen Wörter in eckigen Klammern, sind dort nur diese erlaubt.
- Große Hüte (${'mushcap acorncap hat partyhat nightcap helmet cloudhair pine mortar fire bonehat plume'}) brauchen ears "".
- Entweder etwas in der Hand oder etwas auf dem Rücken, nicht beides.
- Weniger ist mehr: Ein Geist ist nur 48 Pixel groß.
- color ist die Körperfarbe, accent die Schmuckfarbe. Beide als #rrggbb, kräftig oder hell, nie fast schwarz.
- name ist ein kurzer erfundener Rufname mit 3 bis 10 Buchstaben, keine bekannte Figur.
- mad ist true für wilde, böse oder zornige Geister, sonst false.
- white ist true nur für schneeweiße Geister im Stil alter Röhrenbilder, sonst false.

KÖRPER
${Object.entries(CLASSES).map(([id,[name]])=>`${name}:\n${bodies.filter(b=>about(b).is===id).map(line).join('\n')}`).join('\n')}

WELTEN (mit Beispielfarben color/accent)
${worlds.map(w=>{const x=worldOf(w);return `- ${w}: ${x.clan} ${x.of}, ${x.colours.slice(0,2).join(' ')}`}).join('\n')}

MERKMALE
${slots.map(s=>`- ${s} (${PLACE()[s]}): ${SLOT[s].join(' ')}`).join('\n')}

AUGEN (eye): ${EYES().map((n,i)=>i+' '+n).join(', ')}
MUND (mouth): ${MOUTHS().map((n,i)=>i+' '+n).join(', ')}
tall und broad: -2 klein/schmal bis 2 groß/breit (broad höchstens 1)

BEISPIEL
Wunsch: ein schläfriger Eisritter
{"name":"Firnold","body":"knight","world":"winter","ears":"horns","top":"","back":"cape","tail":"","hand":"","skin":"","face":"","neck":"","feet":"","air":"snow","color":"#dbe9f4","accent":"#6fb7e8","eye":2,"mouth":2,"tall":1,"broad":0,"mad":false,"white":false}

Wunsch: eine freche Katze, die gern liest
{"name":"Mimsi","body":"cat","world":"studierstube","ears":"","top":"","back":"","tail":"","hand":"openbook","skin":"tabby","face":"glasses","neck":"bowtie","feet":"","air":"","color":"#e8a04e","accent":"#4f8fb8","eye":4,"mouth":5,"tall":0,"broad":0,"mad":false,"white":false}`,
`You design little pixel ghosts for the study app Studymanabu. You do not draw anything yourself. You pick parts from fixed lists and the program draws the ghost from them.

ANSWER
Answer with exactly one JSON object. No text before or after it, no explanation, no Markdown.

STEPS
1. Read the wish and find ONE clear idea, for example "sleepy ice knight".
2. Pick the body that carries the idea best. It matters most.
3. Pick the world that fits the mood.
4. Pick 2 to 4 features that tell the same idea. All other places stay "".
5. Pick two colours that differ clearly.
6. Go through every place at the end: Is it listed after your body? Is your word in its list? If not, write "".

RULES
- Use only words from the lists, spelled exactly like that. Do not invent parts.
- The free places of every body are listed after it. Whatever follows "already has" is part of the body and is not picked again. If a place is not listed, it stays "". If there are words in square brackets, only those are allowed there.
- Big hats (${'mushcap acorncap hat partyhat nightcap helmet cloudhair pine mortar fire bonehat plume'}) need ears "".
- Either something in the hand or something on the back, not both.
- Less is more: a ghost is only 48 pixels tall.
- color is the colour of the body, accent the colour of the details. Both as #rrggbb, strong or light, never almost black.
- name is a short made-up name with 3 to 10 letters, not a known character.
- mad is true for wild, evil or angry ghosts, otherwise false.
- white is true only for snow-white ghosts in the style of old tube pictures, otherwise false.

BODIES
${Object.entries(CLASSES).map(([id,[name]])=>`${m(name)}:
${bodies.filter(b=>about(b).is===id).map(line).join('\n')}`).join('\n')}

WORLDS (with example colours color/accent)
${worlds.map(w=>{const [clan,of]=LANDS[w];return `- ${w}: ${clan} ${of}, ${worldOf(w).colours.slice(0,2).join(' ')}`}).join('\n')}

FEATURES
${slots.map(s=>`- ${s} (${PLACE()[s]}): ${SLOT[s].join(' ')}`).join('\n')}

EYES (eye): ${EYES().map((n,i)=>i+' '+n).join(', ')}
MOUTH (mouth): ${MOUTHS().map((n,i)=>i+' '+n).join(', ')}
tall and broad: -2 small/narrow to 2 big/wide (broad 1 at most)

EXAMPLE
Wish: a sleepy ice knight
{"name":"Firnold","body":"knight","world":"winter","ears":"horns","top":"","back":"cape","tail":"","hand":"","skin":"","face":"","neck":"","feet":"","air":"snow","color":"#dbe9f4","accent":"#6fb7e8","eye":2,"mouth":2,"tall":1,"broad":0,"mad":false,"white":false}

Wish: a cheeky cat that loves to read
{"name":"Mimsy","body":"cat","world":"studierstube","ears":"","top":"","back":"","tail":"","hand":"openbook","skin":"tabby","face":"glasses","neck":"bowtie","feet":"","air":"","color":"#e8a04e","accent":"#4f8fb8","eye":4,"mouth":5,"tall":0,"broad":0,"mad":false,"white":false}`)
/** JSON schema for servers with structured output (LM Studio, Ollama `format`, llama.cpp). Wrong words become impossible. */
export function designSchema(){
 const pick=a=>({type:'string',enum:a}),hex={type:'string',pattern:'^#[0-9a-fA-F]{6}$'},int=(a,b)=>({type:'integer',minimum:a,maximum:b})
 const properties={name:{type:'string',minLength:3,maxLength:10},body:pick(bodies),world:pick(worlds),...Object.fromEntries(slots.map(s=>[s,pick(['',...SLOT[s]])])),color:hex,accent:hex,eye:int(0,6),mouth:int(0,6),tall:int(-2,2),broad:int(-2,1),mad:{type:'boolean'},white:{type:'boolean'}}
 return{type:'object',properties,required:Object.keys(properties),additionalProperties:false}
}
/** The last complete JSON object in an answer; small models like to talk or think before it. */
export function lastObject(text){
 const s=String(text??'').replace(/<think>[\s\S]*?<\/think>/g,'')
 for(let end=s.lastIndexOf('}');end>=0;end=s.lastIndexOf('}',end-1))for(let at=s.lastIndexOf('{',end);at>=0;at=at?s.lastIndexOf('{',at-1):-1)try{const o=JSON.parse(s.slice(at,end+1));if(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length>2)return o}catch{}
 return null
}
const bright=c=>[1,3,5].reduce((n,i,j)=>n+parseInt(c.slice(i,i+2),16)*[.3,.59,.11][j],0)/255
function colour(v,fallback){
 let c=/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():fallback
 for(let i=0;i<4&&bright(c)<.24;i++)c=mix(c,'#ffffff',.18)
 return c
}
/** Returns {genes,name,notes}. `notes` lists what had to be corrected. Null if there is no JSON at all. */
export function fromDesign(answer,seed=1){
 const o=typeof answer==='string'?lastObject(answer):answer
 if(!o||typeof o!=='object')return null
 const notes=[],word=v=>String(v??'').trim().toLowerCase(),spare=roll(seed)
 let body=word(o.body)
 if(!bodies.includes(body)){const near=bodies.find(b=>about(b).name.some(n=>n.toLowerCase()===body));notes.push(`body "${body.slice(0,24)}" → ${near||spare.body}`);body=near||spare.body}
 const a=about(body);let world=word(o.world);if(!worlds.includes(world)){notes.push(`world "${world.slice(0,24)}" → ${a.homes[0]}`);world=a.homes[0]||'wald'}
 const base=worldOf(world).colours[0].split('/'),num=(v,lo,hi,d)=>Number.isFinite(+v)&&v!==''&&v!=null?Math.max(lo,Math.min(hi,Math.round(+v))):d
 const g={v:1,body,world,guest:world,borrowed:'',mad:o.mad===true||o.mad==='true',colour:colour(o.color??o.colour,base[0]),accent:colour(o.accent,base[1]),seat:spare.seat,eye:num(o.eye,0,6,0),mouth:num(o.mouth,0,6,0),tall:num(o.tall,-2,2,0),broad:num(o.broad,-2,1,0),cut:spare.cut,guard:spare.guard,tilt:0}
 // Eye style 5 glows and belongs to golems, they have no other one.
 if(body==='golem')g.eye=5;else if(g.eye===5)g.eye=3
 for(const s of slots){const v=word(o[s]);g[s]=a.fits[s]?.includes(v)?v:'';if(v&&!g[s])notes.push(`${s} "${v.slice(0,24)}"`)}
 if(g.air==='storm')g.mad=true
 if(o.white===true||o.white==='true')g.white=true
 const genes=complete(g,random(seed)),name=String(o.name??'').replace(/[^\p{L} -]/gu,'').trim().slice(0,14)
 for(const s of slots)if(g[s]&&genes[s]!==g[s])notes.push(`${s} "${g[s]}"`)
 return{genes,name,notes}
}
