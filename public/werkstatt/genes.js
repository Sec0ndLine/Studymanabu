// Bred spirits: a body, up to nine features and a place to sit, drawn from worlds whose parts belong together.
// Rules in `tidy` keep every mixture sensible. A merged card inherits its features from its parents.
import {random,turnHue,mix} from './pixel.js'
const list=s=>s?s.split(' '):[]
/** Every feature has exactly one place, so nothing is worn twice. */
export const SLOT={
 ears:list('ovalears flopears longears catears ghostears pigears roundears sideears horns ramhorns antlers snaileyes'),
 top:list('leaf flower wreath mushcap acorncap crown fire hat partyhat nightcap unihorn lure cherry cloudhair mortar candles propeller bow headphones feathers spikes fin pine bonehat antenna tuft topknot plume helmet'),
 back:list('wings batwings butterfly beewings leafwings quills snailshell balloon pack cape shelldome rays shards clouds pebbles orbit'),
 tail:list('ninetails firetail foxtail bunnytail cattail liztail devtail'),
 hand:list('umbrella starwand quill staff spear trident axe club sword scythe greatbow lamp shield openbook'),
 skin:list('tabby freckles starskin dipped honey scales swirl heartmark sprinkles bandage moss spots dots belly whitebelly gems cracks stripes hole patch ribs lava ice'),
 face:list('blush glasses moustache bandit eyepatch whiskers fangs tusks snout muzzle beard oneeye moreeyes maw tongue'),
 neck:list('scarf bowtie'),
 feet:list('paws birdfeet feet legs roots'),
 air:list('rain storm snow hearts notes fireflies petals letters bubbles embers stars falling bolt splash'),
}
const slotOf=Object.fromEntries(Object.entries(SLOT).flatMap(([s,all])=>all.map(p=>[p,s])))
// Body: class, its own parts (a|b picks one), small and grown name, places that must stay empty, how high it floats.
const BODY={
 axe:{is:'waffe',own:'axehead',name:['Beilchen','Axt'],no:'ears top tail hand skin neck feet face',keep:'blush bow',w:'schmiede wald winter glut'},
 hammer:{is:'waffe',own:'hammerhead',name:['Hämmerchen','Hammer'],no:'ears top tail hand skin neck feet face',keep:'blush bow crown',w:'schmiede glut naschwerk'},
 mace:{is:'waffe',own:'macespikes maceball',name:['Kolbling','Morgenstern'],no:'ears top tail hand skin neck feet face',keep:'blush',w:'schmiede nacht glut'},
 scepter:{is:'waffe',own:'orbhead',name:['Stäblein','Zepter'],no:'ears top tail hand skin neck feet face',keep:'blush crown',w:'himmel nacht meer winter schrein'},
 shield:{is:'waffe',own:'shieldrim',name:['Schildling','Schild'],no:'ears tail skin neck feet',keep:'horns',w:'schmiede wald winter',top:'plume crown helmet wreath'},
 fox:{is:'tier',own:'catears foxmask foxtail|ninetails',name:['Füchslein','Fuchs'],no:'ears tail skin face',keep:'glasses',w:'wald schrein winter nacht',look:{eye:4,mouth:6}},
 cat:{is:'tier',own:'catears cattail whiskers',name:['Kätzchen','Katze'],no:'ears tail face',keep:'glasses eyepatch',skin:'tabby dipped starskin belly spots',w:'nacht naschwerk schrein studierstube garten',look:{eye:4,mouth:5}},
 bear:{is:'tier',own:'roundears muzzle belly',name:['Bärchen','Bär'],no:'ears tail skin face',keep:'glasses eyepatch honey',w:'wald winter naschwerk garten'},
 owl:{is:'tier',own:'owltufts owlface wingnubs beak birdfeet',name:['Eulchen','Eule'],no:'ears tail skin feet neck',keep:'bowtie',w:'nacht wald studierstube',look:{eye:6}},
 frog:{is:'tier',own:'frogmouth froglegs',name:['Fröschlein','Frosch'],no:'ears tail feet neck face skin',keep:'spots freckles',w:'meer garten wald',top:'crown leaf flower wreath',hand:'umbrella staff lamp'},
 penguin:{is:'tier',own:'penguinface flippers beak birdfeet',name:['Pinguinchen','Pinguin'],no:'ears tail feet skin face back',keep:'pack balloon',w:'winter himmel studierstube'},
 deer:{is:'tier',shape:'cat',own:'antlered muzzle bunnytail',name:['Kitzchen','Hirsch'],no:'ears tail face',skin:'spots freckles moss',w:'wald garten winter'},
 dragon:{is:'fabel',own:'horns|antlers|spikes wings|batwings|leafwings liztail scalebelly dragonsnout',name:['Drachling','Drache'],no:'ears tail back skin face neck',keep:'scarf',w:'glut meer winter wald nacht himmel',look:{mouth:6}},
 phoenix:{is:'fabel',shape:'chick',own:'fire firetail wings beak birdfeet',name:['Funkenküken','Phönix'],no:'ears top tail back feet skin face hand neck',keep:'',w:'glut schrein himmel'},
 unicorn:{is:'fabel',shape:'cat',own:'mane catears unihorn horseface',name:['Fohling','Einhorn'],no:'ears top face',keep:'',w:'himmel garten naschwerk nacht',tail:'foxtail firetail',look:{eye:4,mouth:6}},
 griffin:{is:'fabel',shape:'bear',own:'owltufts wings beak cattail belly',name:['Greifling','Greif'],no:'ears tail back face skin',w:'himmel schmiede wald'},
 knight:{is:'ritter',own:'armour',name:['Knappe','Ritter'],no:'ears tail skin face neck feet',keep:'horns',w:'schmiede winter glut wald nacht',top:'plume plume crown wreath',hand:'sword sword spear axe club shield trident greatbow',back:'cape wings batwings',dark:1},
 samurai:{is:'ritter',own:'mempo kabuto',name:['Knäpplein','Samurai'],no:'ears top tail skin face neck feet',w:'schrein nacht schmiede',hand:'sword spear greatbow scythe',back:'cape orbit',dark:1},
 gazer:{is:'monster',own:'eyestalks oneeye maw',name:['Glotzling','Glotzer'],no:'ears top tail hand neck feet face',skin:'spots scales cracks dipped',w:'nacht meer glut',fly:5},
 mimic:{is:'monster',own:'chest',name:['Kästlein','Truhenmimik'],no:'ears tail hand skin neck face feet back',keep:'feet legs',w:'schmiede meer nacht studierstube',top:'crown bow candles leaf'},
 ogre:{is:'monster',own:'ogrearms tusks',name:['Grobling','Oger'],no:'tail skin face neck hand',keep:'spots cracks moss',ears:'sideears horns',top:'topknot bonehat tuft leaf',w:'wald schmiede glut'},
 yeti:{is:'monster',own:'furarms furface',name:['Zottelchen','Yeti'],no:'tail skin face hand feet',ears:'horns ramhorns',w:'winter wald himmel'},
 spider:{is:'monster',own:'eightlegs moreeyes fangs',name:['Spinnling','Spinne'],no:'ears tail hand feet neck face',top:'crown hat bow flower',skin:'spots gems stripes starskin',w:'nacht wald garten'},
 imp:{is:'monster',own:'horns|ramhorns devtail batwings fangs',name:['Teufelchen','Dämon'],no:'ears tail back face',hand:'trident scythe lamp',w:'glut nacht'},
 reaper:{is:'monster',shape:'hood',own:'hollow',name:['Sensling','Sensenmann'],no:'face skin neck top ears feet tail',hand:'scythe',back:'cape batwings wings',w:'nacht winter',dark:1},
 hare:{own:'',name:['Häslein','Hase'],ears:'ovalears flopears',tail:'bunnytail',look:{eye:4,mouth:4}},
 golem:{own:'rockarms',name:['Strunkling','Golem'],no:'hand feet tail neck skin',look:{eye:5},keep:'moss cracks gems'},
 cloud:{own:'',name:['Wölkchen','Wolke'],no:'feet tail hand skin neck top',keep:'freckles flower bow leaf crown',fly:9,air:1,rare:'ears back'},
 blade:{is:'waffe',own:'forge',name:['Dölchlein','Klinge'],no:'ears top tail hand skin neck feet face',keep:'blush bow',air:1},
 star:{own:'',name:['Sternchen','Stern'],no:'ears feet neck tail top',keep:'bow flower crown',fly:5},
 heart:{own:'gleam',name:['Herzchen','Herz'],no:'ears top tail neck',keep:'bandage'},
 moon:{own:'craters',name:['Möndchen','Mond'],no:'ears feet tail neck skin',keep:'nightcap starskin freckles',fly:5},
 cactus:{own:'cactusarms needles',name:['Stachelchen','Kaktus'],no:'hand ears tail feet skin back',keep:'butterfly beewings',seats:[13]},
 jelly:{own:'tentacles gleam',name:['Quällchen','Qualle'],no:'feet tail neck hand',keep:'lamp starwand',fly:8},
 chick:{own:'beak wingnubs birdfeet',name:['Küken','Vogel'],no:'feet ears neck tail',keep:'bowtie'},
 cup:{own:'handle brew steam',name:['Tässchen','Tasse'],no:'ears top tail hand back',keep:'beewings butterfly'},
 book:{own:'pages leafturn',name:['Büchlein','Foliant'],no:'ears tail skin neck',keep:'catears horns'},
 pencil:{is:'ding',own:'pencilbits',name:['Stummelchen','Bleistift'],no:'ears top skin neck tail',keep:'bow glasses',w:'studierstube garten schrein'},
 inkwell:{is:'ding',own:'inkfill inkfeather',name:['Kleckschen','Tintenfass'],no:'ears top skin tail',w:'studierstube nacht meer'},
 bulb:{is:'ding',own:'socket shine',name:['Glimmchen','Glühbirne'],no:'ears top skin tail neck feet',w:'studierstube glut nacht',back:'wings butterfly beewings orbit'},
 globe:{is:'ding',own:'land globestand',name:['Kügelchen','Globus'],no:'ears top skin tail neck feet',keep:'hat mortar',w:'studierstube meer himmel',back:'orbit clouds wings'},
 hourglass:{is:'ding',own:'sand',name:['Körnchen','Sanduhr'],no:'ears top skin tail neck feet face',keep:'blush',w:'studierstube schrein glut',back:'wings orbit batwings'},
 candle:{own:'wax wick',name:['Lichtlein','Kerze'],no:'ears top tail skin hand',keep:'lamp'},
 onigiri:{own:'nori',name:['Reisling','Reisball'],no:'neck skin',keep:'freckles'},
 acorn:{own:'acorncap',name:['Eichling','Eichel'],no:'ears top neck'},
 snail:{own:'snailshell snaileyes',name:['Schneckchen','Schnecke'],no:'ears back tail feet hand',keep:'lamp'},
 teru:{own:'tie hem',name:['Wetterlein','Wettergeist'],no:'neck tail feet skin'},
 daruma:{own:'darumaface',name:['Glückling','Daruma'],no:'neck feet skin tail'},
 egg:{own:'shell',name:['Schlüpfling','Ei'],no:'feet neck'},
 drop:{own:'gleam',name:['Tröpfchen','Tropfen'],no:'ears top neck'},
 box:{own:'',name:['Kastling','Würfel']},
 cap:{own:'',name:['Pilzling','Pilz'],no:'ears top neck skin',keep:'spots'},
 sheet:{own:'hem',name:['Spukling','Spuk'],no:'feet tail'},
 pear:{own:'',name:['Birnling','Birne']},
 round:{own:'',name:['Rundling','Kobold']},
 flame:{own:'core',name:['Flämmchen','Flamme'],no:'top ears skin neck feet'},
 ball:{own:'gleam',name:['Kügelchen','Kugel'],no:'neck'},
 slime:{own:'drip gleam',name:['Schleimchen','Schleim'],no:'feet tail neck'},
 whale:{own:'fluke whitebelly spout',name:['Wälchen','Wal'],no:'ears top tail hand feet neck skin',keep:'crown'},
 gem:{own:'facets',name:['Splitterling','Kristall'],no:'ears top neck skin tail'},
 trunk:{own:'bark',name:['Stümpfchen','Baumstumpf'],no:'neck tail skin ears',keep:'moss antlers',top:'leaf mushcap flower pine'},
 hood:{own:'hollow',name:['Kapüzchen','Kapuze'],no:'face skin neck top',dark:1},
 snake:{own:'coils',name:['Schlänglein','Schlange'],no:'feet tail neck hand'},
 skull:{own:'skullface',name:['Knöchlein','Schädel'],no:'face neck ears tail',keep:'horns'},
}
for(const [is,all] of Object.entries({tier:'hare chick snail whale jelly snake',fabel:'cloud flame teru daruma sheet star moon',monster:'golem slime skull hood',ding:'book candle',wunder:'heart cactus cup onigiri acorn egg drop box cap pear round ball gem trunk'}))for(const b of list(all))BODY[b].is=is
export const bodies=Object.keys(BODY)
/** Classes and how many of a hundred new spirits belong to them. */
export const CLASSES={waffe:['Waffe',15],tier:['Tier',23],fabel:['Fabelwesen',17],ritter:['Ritter',11],monster:['Monster',15],ding:['Lernding',11],wunder:['Wunderling',8]}
export const classOf=g=>BODY[g.body].is
const STUCK=new Set(list('blade axe hammer mace scepter'))
// Seats: 0 swing 1 cloud 2 book 3 moon 4 cushion 5 ring 7 meadow 8 glow 9 rock 10 snow 11 lily pad 12 books 13 pot
const WORLD={
 wald:{clan:'Waldgeister',role:'Heilung',of:'aus dem Tiefwald',word:'Moos',bodies:'hare golem trunk acorn snail cap round egg',ears:'ovalears roundears flopears antlers catears',top:'leaf flower mushcap wreath pine acorncap',back:'leafwings quills snailshell pack',tail:'foxtail bunnytail',hand:'lamp staff axe umbrella',skin:'moss spots belly freckles',face:'blush whiskers bandit muzzle',neck:'scarf',feet:'paws roots',air:'fireflies falling petals',seat:[7,7,2,9],colours:['#f4ede0/#f2a98f','#a9794a/#9fd06a','#8b9a5b/#ffd37a','#c98f5a/#f3e2b0','#6f8f63/#ffb26b']},
 himmel:{clan:'Himmelskinder',role:'Heilung',of:'vom hohen Himmel',word:'Wolken',bodies:'cloud star moon hare teru chick jelly ball',ears:'ovalears longears ghostears',top:'cloudhair propeller bow nightcap',back:'clouds wings balloon rays',tail:'bunnytail',hand:'starwand umbrella',skin:'starskin dipped freckles',face:'blush',neck:'scarf bowtie',feet:'birdfeet paws',air:'stars snow rain hearts',seat:[1,1,3,5],colours:['#e6f2f7/#8cc4ea','#cfdcff/#ffe07a','#ffd9e6/#9fd4ff','#ffe9a8/#ffa9c0','#bfe9f2/#ffffff']},
 glut:{clan:'Glutwesen',role:'Schaden',of:'aus dem Glutkern',word:'Glut',bodies:'flame candle golem ball drop cup slime',ears:'horns catears ramhorns',top:'fire candles spikes unihorn',back:'batwings rays quills shards',tail:'devtail liztail',hand:'trident lamp club',skin:'lava cracks dipped honey',face:'fangs oneeye',neck:'scarf',feet:'feet',air:'embers bolt',seat:[9,9,8,3],colours:['#e8663c/#ffd25e','#5a3a44/#ff8a3c','#c23b4e/#ffb65c','#f29a3f/#fff0a0','#7a3040/#ff6f5e']},
 meer:{clan:'Gezeitenvolk',role:'Schutz',of:'aus der Tiefsee',word:'Wellen',bodies:'jelly whale slime snail drop snake ball',ears:'snaileyes sideears',top:'lure fin crown',back:'shelldome orbit pebbles',tail:'liztail',hand:'trident lamp',skin:'scales whitebelly dipped spots',face:'blush moreeyes tongue',neck:'scarf',feet:'legs',air:'bubbles splash',seat:[11,11,8,5],colours:['#4fa8c9/#b8f3ee','#3d5f9c/#7ff0d6','#e88aa8/#ffe3c8','#69c9b4/#fff0b0','#7d74c9/#9fe8ff']},
 winter:{clan:'Frostgeister',role:'Schutz',of:'vom stillen Gletscher',word:'Frost',bodies:'hare teru hood drop gem ball cloud chick',ears:'roundears flopears ovalears',top:'nightcap crown cloudhair headphones',back:'shards wings cape',tail:'bunnytail foxtail',hand:'spear lamp starwand',skin:'ice freckles belly',face:'blush beard',neck:'scarf',feet:'paws',air:'snow',seat:[10,10,9,5],colours:['#eef6fb/#7cc6f2','#b8d8ee/#ffffff','#9fb3d9/#d7f4ff','#d9d2f0/#8fb8ff','#f7f2ea/#e8737e']},
 schmiede:{clan:'Klingengeister',role:'Schaden',of:'aus der alten Schmiede',word:'Stahl',bodies:'blade blade golem box skull hood',ears:'horns ramhorns',top:'plume helmet bonehat crown',back:'cape wings batwings',tail:'devtail',hand:'sword axe shield spear',skin:'cracks gems stripes',face:'eyepatch fangs',neck:'scarf',feet:'feet',air:'embers stars',seat:[9,8,7,9],colours:['#9aa6b8/#ff6fb5','#8d8f9c/#e0475c','#b3a58f/#7fe3ff','#6c7386/#ffc65c','#a9b7a8/#9dff9a']},
 naschwerk:{clan:'Naschkobolde',role:'Heilung',of:'aus der Zuckerstube',word:'Zucker',bodies:'onigiri cup heart ball slime cap drop',ears:'pigears catears roundears',top:'cherry bow partyhat candles flower',back:'butterfly balloon beewings',tail:'cattail',hand:'umbrella starwand',skin:'sprinkles honey swirl heartmark dipped',face:'blush moustache',neck:'bowtie',feet:'feet paws',air:'hearts petals',seat:[4,4,1,0],colours:['#fff1dc/#ff9ab5','#f6b6c8/#fff0b8','#c98a5c/#fff0dc','#bfe6cf/#ff9f9f','#e8c7f2/#ffe08a']},
 nacht:{clan:'Nachtschwärmer',role:'Schaden',of:'der tiefen Nacht',word:'Schatten',bodies:'sheet moon hood flame skull round star snake',ears:'ghostears catears longears horns',top:'hat nightcap candles lure',back:'batwings orbit cape',tail:'cattail devtail foxtail',hand:'lamp staff quill',skin:'starskin stripes hole',face:'fangs bandit moreeyes',neck:'bowtie scarf',feet:'feet',air:'stars fireflies embers',seat:[3,3,5,2],colours:['#4c477a/#ffe07a','#2f3a66/#8ff0ff','#6a4c86/#ffb0e0','#e9e4f5/#a58bff','#3c3a4e/#9dffb0']},
 garten:{clan:'Gartenvolk',role:'Heilung',of:'aus dem Morgengarten',word:'Blüten',bodies:'cactus cap acorn chick snail egg pear hare',ears:'flopears ovalears sideears',top:'flower wreath leaf cherry',back:'butterfly beewings leafwings',tail:'bunnytail foxtail',hand:'umbrella staff',skin:'spots dots moss heartmark',face:'blush whiskers',neck:'bowtie scarf',feet:'paws birdfeet roots',air:'petals fireflies bubbles',seat:[7,13,7,11],colours:['#86c06c/#ff9ec0','#ffe08a/#ff9a5c','#f2c1d1/#9ad67e','#c7df8b/#ffffff','#f7d6a8/#e8737e']},
 studierstube:{clan:'Bücherwichte',role:'Schutz',of:'der großen Bibliothek',word:'Tinten',bodies:'book candle cup sheet box chick pear',ears:'roundears catears horns',top:'mortar hat propeller candles headphones',back:'pack orbit pebbles wings',tail:'cattail',hand:'quill openbook lamp',skin:'patch bandage stripes',face:'glasses moustache beard',neck:'bowtie scarf',feet:'paws feet',air:'letters notes stars',seat:[12,12,2,4],colours:['#9c4f4a/#f3cf7a','#3f6f72/#f6e3b4','#c9a36b/#7a3f52','#5b6aa0/#ffe9b8','#efe3cb/#b5534f']},
 schrein:{clan:'Schreingeister',role:'Schutz',of:'vom stillen Schrein',word:'Glücks',bodies:'teru daruma onigiri hare round snake',ears:'catears ovalears',top:'wreath bow leaf crown',back:'rays orbit cape',tail:'foxtail bunnytail cattail',hand:'umbrella lamp quill',skin:'stripes whitebelly swirl',face:'whiskers blush bandit',neck:'bowtie scarf',feet:'paws',air:'petals fireflies notes',seat:[4,12,7,11],colours:['#d8423f/#ffe0a0','#fbf4e6/#e0574f','#f0a050/#fff4dc','#f3c6d3/#c0455a','#5f8f86/#ffd98a']},
}
export const worlds=Object.keys(WORLD)
/** Worlds in which a body is at home. */
export const homes=body=>BODY[body].w?list(BODY[body].w):worlds.filter(w=>list(WORLD[w].bodies).includes(body))
// A hat that covers the head leaves no room for ears.
const BIG=new Set(list('mushcap acorncap hat partyhat nightcap helmet cloudhair pine mortar fire bonehat plume'))
const LEFT=new Set(list('lamp shield openbook'))
const WIDE=new Set(list('wings batwings butterfly leafwings clouds shards snailshell balloon pack orbit'))
const FACES=new Set(list('glasses eyepatch oneeye bandit moreeyes'))
/** Removes everything that does not go together. Always returns a complete, valid set. */
export function tidy(g){
 const b=BODY[g.body],n={...g}
 for(const slot of list(b.no))if(n[slot]&&!list(b.keep).includes(n[slot]))n[slot]=''
 for(const part of Object.keys(SLOT))if(n[part]&&slotOf[n[part]]!==part)n[part]=''
 for(const own of list(b.own).flatMap(o=>o.split('|')))if(slotOf[own]&&!list(b.keep).includes(n[slotOf[own]]))n[slotOf[own]]='' // already part of the body
 if(BIG.has(n.top))n.ears=''
 if(n.hand&&WIDE.has(n.back)&&!(n.hand==='openbook'&&n.back!=='pack'))n.back=''
 if(n.hand&&!LEFT.has(n.hand)&&n.tail&&n.tail!=='bunnytail')n.tail=''
 if(n.hand==='openbook'&&['belly','whitebelly','heartmark','swirl','patch','hole'].includes(n.skin))n.skin=''
 if(n.neck&&['beard','maw'].includes(n.face))n.neck=''
 if(['quills','cape','shelldome'].includes(n.back)&&n.tail)n.tail=''
 if(b.look?.eye===5&&FACES.has(n.face))n.face=''
 if(n.face==='oneeye'||n.face==='glasses'&&n.eye>3)n.eye=n.face==='glasses'?2:n.eye
 if(g.body==='cloud'){n.air=n.mad?'storm':n.air==='snow'||n.air==='hearts'||n.air==='stars'?n.air:'rain'}
 else if(n.air==='rain'||n.air==='storm')n.air='' // weather needs a cloud
 if(STUCK.has(g.body)){n.broad=Math.max(0,n.broad);if(![0,1,2,4].includes(n.eye))n.eye=2}
 if(b.fly)n.seat=6
 else if(b.seats)n.seat=b.seats[0]
 else if(STUCK.has(g.body)&&![7,8,9,10].includes(n.seat))n.seat=8
 else if(n.seat===13&&!['cactus','cap','egg','acorn'].includes(g.body))n.seat=7
 return n
}
const spots=Object.keys(SLOT)
/** How many features somebody has besides the body. */
export const features=g=>spots.filter(s=>g[s]).length
const any=(r,a)=>a[Math.floor(r()*a.length)]
// Chance of a feature in each place.
const ODDS={ears:.6,top:.5,back:.42,tail:.4,hand:.36,skin:.5,face:.55,neck:.25,feet:.4,air:.45}
function draw(r,g,slot){
 const b=BODY[g.body],world=WORLD[slot===g.borrowed?g.guest:g.world]
 return any(r,list(b[slot]&&slot!=='air'?b[slot]:world[slot]))||''
}
const kind=r=>{let x=r()*100;for(const [id,[,share]] of Object.entries(CLASSES))if((x-=share)<0)return id;return'tier'}
// The first ghosts were plain white and came in eight shapes.
const FIRST=list('egg drop box cap sheet pear round flame')
/** One new spirit in six belongs to the white edition. */
export const whiteRoll=seed=>random(seed^0x1b873593)()<1/6
/** A completely new spirit. One in three borrows one kind of feature from a second world.
 * A white one mostly has a shape of the first ghosts and wears less. */
export function roll(seed,rank=0,white=false){
 const r=random(seed^0x61c88647),is=kind(r),first=white&&random(seed^0x52dce729)()<.6,body=any(r,first?FIRST:bodies.filter(b=>BODY[b].is===is)),b=BODY[body],world=any(r,homes(body)),W=WORLD[world]
 const g={v:1,body,world,guest:r()<.36?any(r,worlds.filter(w=>w!==world)):world,borrowed:any(r,['top','back','hand','air','skin']),mad:r()<.3}
 if(white)g.white=true
 for(const slot of spots)g[slot]=r()<(b[slot]?.92:ODDS[slot]*(first?.5:1)*(list(b.rare).includes(slot)?.35:1))?draw(r,g,slot):''
 g.seat=any(r,W.seat);g.eye=b.look?.eye!=null&&(b.look.eye===5||r()<.6)?b.look.eye:any(r,[0,1,2,3,4,4,6]);g.mouth=b.look?.mouth!=null&&r()<.75?b.look.mouth:any(r,[0,1,2,3,5])
 g.tall=Math.floor(r()*5)-2;g.broad=Math.floor(r()*4)-2;g.cut=Math.floor(r()*6);g.guard=Math.floor(r()*4);g.tilt=body==='blade'?any(r,[0,0,1,1.4,-.8]):0
 const base=any(r,W.colours).split('/'),shift=r()*26-13
 g.colour=turnHue(base[0],shift);g.accent=turnHue(base[1],shift*.5)
 return complete(g,r,rank)
}
// These only show from the second stage, so a hatching card cannot give away its rank.
const SHOWY=['top','back','hand','air']
/** Nobody stays plain: at least three features where the body allows it, and more finery on rare cards. */
export function complete(g,r,rank=0){
 let n=tidy(g)
 const need=g.white||STUCK.has(g.body)||g.body==='cloud'?1:BODY[g.body].is==='wunder'?3:2
 for(let i=0;i<30&&features(n)<need;i++){const slot=any(r,spots);if(!n[slot])n=tidy({...n,[slot]:draw(r,n,slot)})}
 const finery=rank<2?0:1+Math.floor(rank/2)
 for(let i=0;i<30&&SHOWY.filter(s=>n[s]).length<finery;i++){const slot=any(r,SHOWY);if(!n[slot])n=tidy({...n,[slot]:draw(r,n,slot)})}
 // An angry cloud is a thundercloud.
 if(n.body==='cloud'&&n.mad&&!n.dark){n.dark=true;n.colour=mix(n.colour,'#565d80',.68);n.accent='#ffe07a'}
 return n
}
/** What somebody (or a language model) has to know about a body: names, class, homes and what fits where. */
export function about(body){
 const b=BODY[body],closed=[...list(b.no),...list(b.own).flatMap(o=>o.split('|')).map(p=>slotOf[p]).filter(Boolean)],fits={}
 for(const slot of spots){
  if(slot==='air'&&body==='cloud'){fits.air=list('rain storm snow hearts stars');continue}
  const fixed=b[slot]&&slot!=='air'?[...new Set(list(b[slot]))]:null,all=closed.includes(slot)?list(b.keep).filter(p=>SLOT[slot].includes(p)):fixed||SLOT[slot].filter(p=>!['rain','storm'].includes(p))
  const left=slot==='face'&&b.look?.eye===5?all.filter(p=>!FACES.has(p)):all
  if(left.length)fits[slot]=left
 }
 return{name:b.name,is:b.is,homes:homes(body),fits,has:list(b.own).map(o=>o.split('|')[0])}
}
export const worldOf=id=>({clan:WORLD[id].clan,of:WORLD[id].of,colours:WORLD[id].colours})
export const sign=g=>[g.body,...spots.map(s=>g[s]),g.seat,g.eye,g.mouth,g.tall,g.broad,g.cut,g.guard,g.tilt,...(g.white?['white']:[])].join()
/** Reads the features of one of the 112 older species, so that they can be inherited too. */
export function genesOf(k,sp){
 if(k.genes)return{...k.genes,...(k.coat?{white:false}:{}),colour:k.farbe,accent:k.akzent}
 const r=random(k.seed),g={v:1,body:BODY[sp.body]?sp.body:'round',guest:'',borrowed:'',mad:k.temperament==='wild',eye:Math.floor(r()*4),mouth:Math.floor(r()*4),seat:Math.floor(r()*6),tall:0,broad:0,cut:0,guard:0,tilt:0,colour:k.farbe,accent:k.akzent}
 for(const slot of spots)g[slot]=''
 for(const p of [...sp.parts,...sp.extra])if(slotOf[p]&&!g[slotOf[p]])g[slotOf[p]]=p
 if(sp.ghost&&!k.coat)g.white=true
 if(sp.kind==='bunny'){g.body='hare';g.ears='ovalears'}
 g.world=homes(g.body)[0]||'wald'
 g.guest=g.world
 return g
}
/**
 * A child of all given parents. Body and colour come from one, the accent from another, every
 * feature from anybody who has it. Now and then something appears that no parent had.
 */
export function breed(parents,seed,rank=0){
 const r=random(seed^0x3c6ef372),from=()=>any(r,parents),a=from(),b=parents.length>1?any(r,parents.filter(p=>p!==a)):a
 const g={v:1,body:a.body,world:a.world,guest:b.world,borrowed:any(r,['top','back','hand','air','skin']),mad:from().mad,colour:a.colour,accent:b.accent}
 for(const slot of spots){
  const own=parents.map(p=>p[slot]).filter(Boolean)
  g[slot]=r()<.1?draw(r,g,slot):own.length&&r()<.86?any(r,own):''
 }
 if(parents.filter(p=>p.white).length/parents.length>r())g.white=true
 for(const f of ['seat','eye','mouth','tall','broad','cut','guard'])g[f]=from()[f]
 g.tilt=g.body==='blade'?from().tilt||0:0
 if(BODY[g.body].look?.eye===5)g.eye=5
 else if(g.eye===5)g.eye=4
 let n=complete(g,r,rank)
 for(let i=0;i<20&&parents.some(p=>sign(p)===sign(n));i++){const slot=any(r,spots);n=complete({...n,[slot]:draw(r,n,slot)},r,rank)}
 return n
}
/** What the pixel kit needs. Features arrive step by step: face first, things in the hand later, wings last. */
export function build(g){
 const b=BODY[g.body],on=(...s)=>s.map(x=>g[x]).filter(Boolean)
 const storm=g.body==='cloud'||['fireflies','stars'].includes(g.air)&&g.body==='star'
 const own=list(b.own).map(o=>{const all=o.split('|');return all[g.cut%all.length]})
 return{bred:true,white:!!g.white,kind:g.body,body:b.shape||g.body,dark:!!b.dark,dress:g.body==='knight'?'plate':g.body==='golem'?(['wald','garten'].includes(g.world)?'wood':'rock'):'',
  parts:[...own,...on('ears','skin','face','feet','tail'),...(storm?on('air'):[])],
  extra:[...on('neck','top','hand'),...(storm?[]:on('air'))],final:on('back'),
  look:{seat:g.seat,eye:g.eye,mouth:g.mouth,tall:g.tall,broad:g.broad,cut:g.cut,guard:g.guard,tilt:g.tilt,float:b.fly||0}}
}
// Words for features that give a name. The rarest sight comes first.
const WORD={storm:'Blitz',starskin:'Sternen',crown:'Kronen',fire:'Feuer',lure:'Leucht',unihorn:'Einhorn',antlers:'Geweih',butterfly:'Falter',beewings:'Bienen',batwings:'Nacht',leafwings:'Blatt',wings:'Flügel',snailshell:'Schnecken',balloon:'Ballon',quills:'Igel',orbit:'Planeten',shards:'Splitter',rays:'Sonnen',mushcap:'Pilz',flower:'Blumen',wreath:'Kranz',cherry:'Kirsch',mortar:'Gelehrten',hat:'Zauber',nightcap:'Schlummer',partyhat:'Fest',propeller:'Propeller',headphones:'Klang',pine:'Tannen',candles:'Kerzen',foxtail:'Fuchs',ninetails:'Geister',firetail:'Glut',scythe:'Sensen',greatbow:'Bogen',sword:'Schwert',axe:'Axt',spear:'Speer',club:'Keulen',cape:'Mantel',plume:'Feder',horns:'Horn',ramhorns:'Widder',spikes:'Stachel',tabby:'Tiger',cattail:'Katzen',devtail:'Teufels',umbrella:'Schirm',quill:'Feder',openbook:'Lese',starwand:'Wunsch',lamp:'Laternen',trident:'Dreizack',shield:'Schild',honey:'Honig',lava:'Lava',ice:'Eis',moss:'Moos',heartmark:'Herz',sprinkles:'Streusel',glasses:'Brillen',eyepatch:'Piraten',bandit:'Räuber',moustache:'Schnurrbart',oneeye:'Zyklopen',snow:'Schnee',rain:'Regen',hearts:'Herz',notes:'Lieder',fireflies:'Glimmer',letters:'Buchstaben',bubbles:'Blubber',embers:'Funken',petals:'Blüten',bow:'Schleifen',scarf:'Schal'}
const STEEL=['Stahl','Licht','Dornen','Rosen','Wellen','Flammen']
const join=(a,b)=>a+b.toLowerCase()
const firstWord=(parts,body)=>parts.map(p=>WORD[p]).find(w=>w&&!body.toLowerCase().startsWith(w.toLowerCase().slice(0,4)))
/** The same seven-part line every species has: three names, family, role and colours. */
export function lineOf(g){
 const b=BODY[g.body],w=WORLD[g.world],[small,big]=b.name
 const young=g.body==='blade'?STEEL[g.cut]:firstWord([g.skin,g.ears,g.tail,g.face,...(g.body==='cloud'?[g.air]:[])],small)
 const grown=g.body==='blade'?STEEL[g.cut]:firstWord([g.body==='cloud'&&g.mad?'storm':'',g.top,g.hand,g.skin,g.air,g.tail,g.face],big)||w.word
 const proud=firstWord([g.back],big)||grown
 return[young?join(young,small):small,join(grown,big),join(proud,big)+' '+w.of,g.white?'White Edition':w.clan,w.role,g.colour,g.accent]
}
