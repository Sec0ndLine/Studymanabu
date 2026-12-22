// What a Mini on a board has eaten shows on it: the subject of its cards adds features and tints its accent.
// Body and main colour stay, so it is always recognised. Nothing is stored here, it follows from the cards.
import {SLOT,about,bodies} from './genes.js'
const list=s=>s.split(' ')
/** Subject: name, tint, features in the order they appear (after 1, 3 and 6 cards, later ones step in where a place is taken), words. */
export const MENU={
 bio:{name:'Biologie',tint:'#7cc25f',wears:list('petals leaf moss leafwings flower spots'),words:'biologie bio zelle zellen pflanze* tier tiere photosynthese chloroplast* mitochondri* gen gene genetik dna evolution enzym* ökosystem* blatt blätter wurzel blüte* bakteri* chlorophyll organism* art arten biology cell cells plant* animal* photosynthesis genetics enzyme* ecosystem* leaf leaves root bacteria* species'},
 mathe:{name:'Mathe',tint:'#5f8fe8',wears:list('numbers glasses dots antenna bowtie stripes'),words:'mathe mathematik gleichung* ableitung* integral* funktion funktionen bruch brüche vektor* matrix matrizen wahrscheinlichkeit* geometrie algebra stochastik winkel dreieck* wurzel primzahl* prozent* term terme logarithm* math maths mathematics equation* derivative* function functions fraction* probability geometry angle* triangle* prime* percent* calculus'},
 chemie:{name:'Chemie',tint:'#58c9b0',wears:list('bubbles glasses gems antenna bandage tuft'),words:'chemie atom atome molekül* säure säuren base basen reaktion* ion ionen periodensystem oxid* elektron* bindung bindungen salz salze katalysator* mol chemistry molecule* acid* reaction* oxygen hydrogen electron* bond* salt* catalyst*'},
 physik:{name:'Physik',tint:'#ffd24a',wears:list('bolt antenna orbit stripes glasses tuft'),words:'physik kraft kräfte energie strom spannung widerstand geschwindigkeit* beschleunigung* masse impuls welle wellen magnet* optik quanten* newton joule watt volt ampere physics force forces energy current voltage resistance velocity acceleration momentum wave* quantum*'},
 informatik:{name:'Informatik',tint:'#57d17a',wears:list('bits headphones stripes antenna glasses bowtie'),words:'informatik code programm* algorithm* array* compiler variable* schleife* datenbank* netzwerk* server python javascript rust java bit bits byte bytes tcp ip router linux http sql programming loop* database* network*'},
 sprache:{name:'Sprache',tint:'#e88a5a',wears:list('letters scarf glasses bow freckles tuft'),words:'deutsch englisch französisch spanisch latein vokabel* grammatik verb verben nomen adjektiv* satzglied* wortart* literatur gedicht* metapher* rhetorik* konjunktiv german english french spanish latin vocabulary grammar verbs noun* adjective* literature poem* metaphor*'},
 japanisch:{name:'Japanisch',tint:'#ff9cb8',wears:list('petals bow swirl wreath scarf blush'),words:'japanisch japan hiragana katakana kanji kana japanese'},
 geschichte:{name:'Geschichte',tint:'#c69a55',wears:list('falling plume cracks scarf moustache bandage'),words:'geschichte krieg kriege kaiser* könig* römer römisch* mittelalter revolution* antike weltkrieg* reich reformation napoleon jahrhundert* history war wars emperor* king* roman* medieval century centuries'},
 erdkunde:{name:'Erdkunde',tint:'#4fb0c9',wears:list('splash orbit leaf spots whitebelly scarf'),words:'erdkunde geografie geographie kontinent* hauptstadt hauptstädte klima* vulkan* gebirge fluss flüsse ozean* plattentektonik landkarte* bevölkerung geography continent* capital climate* volcano* mountain* river* ocean* population'},
 musik:{name:'Musik',tint:'#b68cff',wears:list('notes headphones bowtie heartmark bow dots'),words:'musik note noten akkord* melodie* rhythm* takt tonleiter* komponist* gitarre klavier oktave* music chord* melody melodies scale* composer* guitar piano octave*'},
 kunst:{name:'Kunst',tint:'#ff7f9e',wears:list('splash sprinkles bow moustache scarf dots'),words:'kunst malerei farbe farben gemälde perspektive skulptur* pixelart zeichnen maler* komposition epoche* painting* colour* drawing* sculpture* perspective composition'},
 weltraum:{name:'Weltraum',tint:'#7f8cff',wears:list('stars starskin orbit lure antenna freckles'),words:'astronomie weltraum planet* stern sterne galaxie* sonne mond umlaufbahn* urknall teleskop* universum astronomy space star stars galaxy galaxies sun moon orbit* telescope* universe'},
 medizin:{name:'Medizin',tint:'#ff8484',wears:list('hearts bandage glasses bowtie scarf blush'),words:'medizin herz lunge niere* blut nerv nerven gehirn muskel* knochen krankheit* symptom* diagnose* therapie* anatomie immunsystem virus viren medicine heart lung* kidney* blood nerve* brain muscle* bone* disease* diagnosis therapy anatomy'},
 wirtschaft:{name:'Wirtschaft',tint:'#e8c24a',wears:list('letters bowtie moustache gems glasses stripes'),words:'wirtschaft bwl markt märkte angebot nachfrage inflation aktie aktien bilanz* zins zinsen kapital steuer steuern recht gesetz* vertrag verträge umsatz economics economy business market markets demand supply stock stocks interest capital tax taxes law contract* revenue'},
 allgemein:{name:'Allgemeinwissen',tint:'#f0c987',wears:list('fireflies tuft freckles scarf glasses leaf'),words:''},
}
const table=Object.entries(MENU).flatMap(([id,m])=>m.words.split(' ').filter(Boolean).map(w=>[id,w.replace('*',''),w.endsWith('*')]))
/** The subject of some texts. The name of the board or folder counts as much as three words. */
export function taste(texts,place=''){
 const score={},add=(text,n)=>{
  const t=String(text??'').toLowerCase(),words=t.match(/[\p{L}\p{N}]+/gu)||[]
  if(/[\u3040-\u30ff]/.test(t))score.japanisch=(score.japanisch||0)+n*2
  for(const [id,w,open]of table)for(const x of words)if(open?x.startsWith(w):x===w)score[id]=(score[id]||0)+n
 }
 for(const t of texts)add(t,1)
 add(place,3)
 const [best]=Object.entries(score).sort((a,b)=>b[1]-a[1])
 // One everyday word alone, like "Vertrag" or "Art", says nothing.
 return best&&(best[1]>1||table.some(([id,w,open])=>id===best[0]&&w.length>8&&texts.some(t=>(String(t??'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).some(x=>open?x.startsWith(w):x===w))))?best[0]:'allgemein'
}
export const levelOf=n=>n>=6?3:n>=3?2:n>=1?1:0
const slotOf=Object.fromEntries(Object.entries(SLOT).flatMap(([s,all])=>all.map(p=>[p,s])))
/** The figure of a card with what it has eaten. `food`: {theme,level}. Returns the same object when there is nothing to add. */
export function feed(sp,food){
 const m=MENU[food?.theme]
 if(!m||!food.level||sp.secret)return sp
 const has=[...sp.parts,...sp.extra,...(sp.final||[])],taken=new Set(has.map(p=>slotOf[p]).filter(Boolean)),fits=sp.bred&&bodies.includes(sp.kind)?about(sp.kind).fits:null
 const isAir=p=>slotOf[p]==='air'||!slotOf[p],wears=[]
 // Big hats and helmets of the older species count as a full head.
 if(has.some(p=>/hat|helm|kabuto|hood|crownleaf|shelldome|mushcap|cloudhair|pine|horns|ears/.test(p)))taken.add('top')
 if(has.some(p=>/hollow|visor|screen|skullface|mempo|armour|facets|chest/.test(p)))taken.add('face')
 for(const p of m.wears){
  if(wears.length>=food.level)break
  if(has.includes(p))continue
  if(isAir(p)){if(!wears.some(isAir))wears.push(p);continue}
  if(taken.has(slotOf[p])||fits&&!fits[slotOf[p]]?.includes(p))continue
  taken.add(slotOf[p]);wears.push(p)
 }
 const keep=all=>(all||[]).filter(p=>slotOf[p]!=='air'||!wears.some(isAir)||p===wears.find(isAir))
 return{...sp,parts:[...keep(sp.parts),...wears],extra:keep(sp.extra),final:keep(sp.final),tint:m.tint}
}
