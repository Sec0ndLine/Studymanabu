// Every Mini is drawn here, pixel by pixel on a 48 x 48 grid, from rules, its species and its seed.
// One loop has 16 frames. Nothing is stored except species, seed, colours and stage.
const {PI,sin,cos,min,max,abs,round,floor,ceil,sqrt,hypot}=Math,TAU=PI*2
export const G=48,FRAMES=16
const cl=x=>min(1,max(0,x)),arch=x=>sqrt(max(0,1-(1-cl(x))**2))
export const random=n=>()=>{n|=0;n=n+0x6D2B79F5|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
export const ghostLines=[
 ['Eiling','Schalenspuk','Der letzte Dotter','Wackelt, sobald jemand an Frühstück denkt.'],
 ['Tropfling','Regenspuk','Flut im Nebel','Hinterlässt keine Pfützen, nur kalte Socken.'],
 ['Kastling','Bildstörer','Herr der Röhre','Wohnt im Rauschen zwischen zwei Sendern.'],
 ['Pilzling','Sporenspuk','Hutkönig','Lüftet nachts den Hut und erschrickt vor sich selbst.'],
 ['Spukling','Lakengeist','Die alte Haube','Behauptet, unter dem Laken sei nichts. Stimmt.'],
 ['Birnling','Kellergeist','Mitternachtsbirne','Rollt bei jeder Frage erst einmal zur Seite.'],
 ['Ohrling','Lauscher','Ohr der Nacht','Hört, wenn du eine Antwort nur geraten hast.'],
 ['Flackerling','Kaltlicht','Die stille Flamme','Leuchtet heller, sobald es im Zimmer ruhig wird.'],
].map(([a,b,c,text],i)=>[a,b,c,'Röhrengeister',['Heilung','Schutz','Schaden'][i%3],'#dcd8d6','#ffffff','#f7d8a1',text,'Ein weißer Geist aus lauter einzelnen Bildpunkten. Seine Farben laufen an den Rändern auseinander.'])

// ---------- Bodies: [height, half width, width of a row from head (0) to hem (1)] ----------
const BODY={
 egg:[25,11,v=>v<.42?.86*arch(v/.42):.86+.14*cl((v-.42)/.35)],
 drop:[27,11,v=>v<.64?sin(cl(v/.64)*PI/2)**1.45:1],
 box:[20,11,v=>v<.14?.78+.22*arch(v/.14):1],
 cap:[24,10,v=>v<.52?1.2*arch(v/.5):v<.58?1.2:.66],
 sheet:[25,11,v=>v<.45?.92*arch(v/.45):.92+.08*v],
 pear:[26,12,v=>v<.4?.62*arch(v/.3):.62+.38*sin(cl((v-.4)/.35)*PI/2)],
 round:[23,12,v=>v<.36?.95*arch(v/.36):.95+.05*v],
 flame:[28,11,v=>v<.7?sin(cl(v/.7)*PI/2)**1.9:1-.1*(v-.7)],
 ball:[21,12,v=>v<.5?arch(v/.5):1-.3*((v-.5)/.5)**3],
 slime:[18,14,v=>v<.6?.82*arch(v/.6):.82+.3*((v-.6)/.4)**2],
 whale:[17,17,v=>v<.6?arch(v/.6):1-.32*((v-.6)/.4)**2],
 gem:[27,11,v=>v<.34?.12+.88*v/.34:v<.74?1:1-.55*(v-.74)/.26],
 trunk:[23,10,v=>.92-.12*sin(v*PI)+.2*cl((v-.8)/.2)],
 hood:[26,12,v=>v<.46?.12+.88*sin(v/.46*PI/2)**.8:1-.06*(v-.46)],
 snake:[26,11,v=>v<.4?.74*arch(v/.2):v<.52?.5:v<.76?.98-.1*abs((v-.64)/.12)**3:1.25-.12*abs((v-.88)/.12)**3],
 flat:[15,16,v=>v<.6?arch(v/.6):1-.25*((v-.6)/.4)**2],
 skull:[22,11,v=>v<.4?arch(v/.4):v<.64?1:.66],
 hare:[23,11,v=>v<.5?.9*arch(v/.28):v<.58?.84:.9+.1*sin((v-.58)/.42*PI)],
 chick:[19,11,v=>v<.5?.94*arch(v/.42):.94+.06*sin((v-.5)/.5*PI)],
 cactus:[25,8,v=>v<.25?arch(v/.25):1],
 jelly:[18,13,v=>v<.62?arch(v/.62):1-.1*((v-.62)/.38)],
 cup:[18,11,v=>v<.8?1-.06*v:.95-.9*(v-.8)],
 book:[21,12,()=>1],
 pencil:[33,7,v=>v<.2?max(.06,v/.2):1],
 inkwell:[18,12,v=>v<.2?.5:v<.36?.5+.5*arch((v-.2)/.16):1],
 bulb:[26,11,v=>v<.62?sqrt(max(0,1-((v-.36)/.365)**2)):v<.76?.72-.27*(v-.62)/.14:.45],
 globe:[23,12,v=>v<.86?sqrt(max(0,1-((v-.43)/.44)**2)):v<.93?.2:.62],
 hourglass:[28,10,v=>v<.09||v>.91?1:max(.16,.86*sqrt(max(0,1-((abs(v-.5)-.22)/.21)**2)))],
 candle:[22,8,v=>v<.08?.86:1],
 onigiri:[21,13,v=>v<.16?.42*arch(v/.16):min(1,.42+.78*(v-.16))],
 acorn:[21,11,v=>v<.45?1:max(.42,sqrt(max(0,1-((v-.45)/.6)**2)))],
 snail:[15,13,v=>v<.55?.9*arch(v/.55):.9+.18*((v-.55)/.45)],
 teru:[25,11,v=>v<.46?.82*arch(v/.23)*(v>.3?sqrt(max(.2,1-((v-.3)/.2)**2)):1):v<.52?.42:.5+.5*((v-.52)/.48)**.7],
 daruma:[23,12,v=>v<.45?.94*arch(v/.4):1-.22*((v-.45)/.55)**2.4],
 blade:[38,9,v=>v<.03?.12:v<.08?.28:v<.27?.14:v<.32?1:.54],
 fox:[24,12,v=>v<.3?.5+.5*sin(v/.3*PI/2):v<.5?1-.42*((v-.3)/.2)**1.3:.58+.24*sin((v-.5)/.5*PI*.7)],
 cat:[23,11,v=>v<.5?.96*arch(v/.24)-(v>.38?.5*(v-.38):0):v<.56?.62:.62+.26*sin((v-.56)/.44*PI*.7)],
 bear:[23,12,v=>v<.48?.86*arch(v/.22):v<.54?.78:.84+.16*sin((v-.54)/.46*PI)],
 owl:[22,11,v=>v<.6?arch(v/.28):1-.4*((v-.6)/.4)**2],
 penguin:[23,10,v=>v<.4?.8*arch(v/.2):.8+.2*sin((v-.4)/.6*PI*.8)],
 dragon:[25,11,v=>v<.42?.84*arch(v/.2):v<.5?.72:.74+.26*sin((v-.5)/.5*PI*.75)],
 ogre:[24,13,v=>v<.34?.62*arch(v/.2):min(1,.62+.38*arch((v-.34)/.2))],
 spider:[15,11,v=>v<.5?arch(v/.5):1-.5*((v-.5)/.5)**2],
 imp:[21,10,v=>v<.5?.96*arch(v/.25):v<.58?.7:.7+.16*sin((v-.58)/.42*PI)],
 mimic:[20,13,v=>v<.4?.82+.18*arch(v/.2):1],
 shield:[27,13,v=>v<.05?.9:v<.48?1:max(.05,cos((v-.48)/.52*PI/2)**.8)],
 // These are not symmetric rows but a real outline: x from -1 to 1, v from top to bottom.
 cloud:[16,16,()=>1,(x,v,o)=>{if(o%2)x=-x;return[[-.64,.68,.36,.34],[-.2,.45,.4,.42],[.3,.36,.4,.37],[.68,.64,.32,.34],[0,.75,.86,.25]].some(([a,b,q,w],i)=>((x-a)/(q+(o>1&&i===1?.06:0)))**2+((v-b+(o>1&&i===2?.12:0))/w)**2<1)}],
 golem:[25,11,()=>1,(x,v)=>{const a=abs(x);return v<.6?a<(v<.1?.78+v*2:v>.52?.9:1):v>.86?a<.82&&a>.12:a<.64}],
 frog:[17,15,()=>1,(x,v)=>(((abs(x)-.52)/.33)**2+((v-.24)/.25)**2<1)||((x/1)**2+((v-.66)/.42)**2<1)],
 gazer:[23,13,()=>1,(x,v)=>x*x+((v-.5)*2)**2<1.02],
 yeti:[26,12,()=>1,(x,v,o)=>{const a=abs(x),r=(v<.4?.8*arch(v/.24):.84+.14*sin((v-.4)/.6*PI));return a<r-(floor(v*26+o)%3)*.07&&!(v>.9&&a<.14)}],
 knight:[26,11,()=>1,(x,v)=>{const a=abs(x);return v<.46?a<.74*arch(v/.16):v<.64?a<(v<.5?.9:1):v<.82?a<.72:a<.68&&a>.1}],
 samurai:[26,12,()=>1,(x,v)=>{const a=abs(x);return v<.3?a<.62*arch(v/.2)+(v>.2?(v-.2)*4:0):v<.5?a<.58:v<.66?a<.96:a<.66+(v-.66)*.7}],
 axe:[38,15,()=>1,(x,v,o)=>{const a=abs(x);return a<.1||v>.05&&abs(v-.26)<.13+.1*a*a&&(o%2||x<.42)}],
 hammer:[37,14,()=>1,(x,v)=>{const a=abs(x);return a<.12||v<.37&&a<(v<.03||v>.34?.9:1)}],
 mace:[37,12,()=>1,(x,v)=>{const a=abs(x);return a<.13||(x/.86)**2+((v-.26)/.27)**2<1}],
 scepter:[38,11,()=>1,(x,v)=>{const a=abs(x);return a<.12||(x/.86)**2+((v-.27)/.25)**2<1||v>.44&&v<.56&&a<.62-(v-.44)*3.6}],
 star:[24,13,()=>1,(x,v)=>{const y=(v-.54)*1.95;return hypot(x,y)<.56+.5*abs(cos(2.5*Math.atan2(x,-y)))**1.5}],
 heart:[21,13,()=>1,(x,v)=>{const a=x*1.16,b=1.16-2.2*v;return(a*a+b*b-1)**3-a*a*b**3<=0}],
 moon:[25,13,()=>1,(x,v)=>{const y=(v-.5)*2;return x*x+y*y<1.02&&(x-.74)**2+(y+.62)**2>.36}],
}
// ---------- Species: body, own features, and what their second name adds from stage two ----------
const KIND={
 egg:['egg','spots shell'],bunny:['round','longears belly paws'],snake:['snake','coils tongue'],goblin:['round','sideears fangs tuft'],
 tree:['trunk','bark crownleaf','wood'],stone:['box','cracks fists','rock'],wisp:['flame','core'],hood:['hood','hollow','',1],
 whale:['whale','fluke whitebelly spout'],lantern:['box','frame lampface'],orb:['ball','gleam'],ogre:['pear','tusks topknot belly'],
 knight:['box','helmet visor','',1],cat:['round','catears cattail whiskers'],imp:['round','horns devtail fangs'],jar:['ball','glass'],
 mage:['pear','hat robe'],mask:['box','stripes'],slime:['slime','drip gleam'],ghost:['sheet','hem'],crab:['flat','claws legs'],
 lizard:['pear','spikes liztail belly'],dragon:['pear','horns wings liztail belly'],crystal:['gem','facets'],beast:['round','roundears belly muzzle'],
 turtle:['flat','shelldome'],spider:['ball','eightlegs moreeyes'],pumpkin:['ball','ribs stem'],bot:['box','antenna screen','metal',1],bones:['skull','skullface','bone'],
}
const EXTRA={
 'bunny staff':'staff scarf','bunny sword':'sword scarf','snake tide':'fin','snake thorn':'thorns','snake ash':'fire','egg prisma':'shards',
 'goblin bones':'bonehat','tree lantern':'lamp','tree stump':'rings','tree antler':'antlers','tree timber':'axe','tree autumn':'falling',
 'stone nugget':'gems','stone sword':'sword scarf','stone pine':'pine','stone sun':'rays','stone toxic':'bubbles','stone moss':'moss','stone void':'hole','stone magma':'lava','stone float':'pebbles','stone cube':'ice',
 'wisp hare':'longears','wisp violet':'stars','wisp ice':'shards','wisp feet':'feet','wisp shard':'shards','wisp storm':'bolt','wisp coal':'embers','wisp cape':'cape',
 'hood frost':'spear','hood bone':'bonehat','hood wing':'wings','whale skull':'bonehat','whale ink':'stars','whale cloud':'clouds','lantern green':'embers',
 'orb pig':'pigears snout','orb bat':'batwings','orb ear':'longears','orb clear':'bubbles','ogre tusk':'club','knight axe':'axe','knight frost':'shards spear','knight solar':'rays','knight red':'plume spear','knight plume':'plume spear','knight shield':'plume shield','knight dark':'horns sword','knight giant':'sword shield',
 'cat eye':'oneeye','cat gravel':'embers','cat moss':'moss','imp spear':'trident','imp soul':'embers','jar gas':'bubbles','jar cork':'cork bubbles',
 'mage skull':'staff bonehat','mage brim':'staff','mage cloud':'clouds','mage beard':'beard staff','mage patch':'patch staff','mask plume':'feathers',
 'slime pack':'pack','slime horn':'horns','slime splash':'splash','slime swamp':'leaf','slime crown':'crown','slime pool':'splash bubbles','slime rogue':'scarf sword','slime cat':'catears','slime rock':'pebbles','slime imp':'horns devtail',
 'ghost stitch':'patch','ghost grave':'embers','crab wave':'splash','crab prism':'shards','lizard jade':'gems','lizard bone':'bonehat','lizard ridge':'thorns','lizard sea':'fin',
 'dragon wing':'gems','dragon cub':'fire','crystal cluster':'shards','crystal orbit':'orbit','beast otter':'shield','beast maw':'maw','beast ram':'ramhorns','turtle gem':'gems','spider venom':'bubbles','spider ruby':'gems','pumpkin hood':'embers cape','bot box':'pack','bones sword':'sword shield',
}
const OWN=['bunny sword','stone pine','knight dark','slime crown','stone magma','tree lantern','hood wing','whale ink','dragon wing','mage skull','crab prism','pumpkin hood']
const GHOST=['egg','drop','box','cap','sheet','pear','round','flame']
/** What the figure of a card is made of. `index` is the stored number of the species. */
export function species(index,tracks){
 const ghost=index-12-tracks.length
 if(ghost>=0&&ghost<8)return{ghost:true,body:GHOST[ghost],parts:[['dots'],['ghostears'],['hem']][[3,6,4].indexOf(ghost)]||[],extra:[],dress:''}
 if(ghost===8)return{secret:true}
 const track=index<12?null:tracks[index-12],name=track?track.kind+' '+track.tag:OWN[index],kind=name.split(' ')[0]
 const [body,parts,dress='',dark=0]=KIND[kind]
 return{kind,body,parts:parts.split(' '),extra:(EXTRA[name]||'').split(' ').filter(Boolean),dress,dark:!!dark}
}
// Colours by number. 8 and 20 shine and get no outline.
const L=1,M=2,D=3,LINE=4,INK=5,LEFT=6,RIGHT=7,HALO=8,AL=9,A=10,AD=11,SL=12,SM=13,SD=14,CREAM=15,WOOD=16,WOODD=17,LEAF=18,LEAFD=19,GLOW=20,SEAT=21,SEATM=22,SEATD=23,BONE=24,BONED=25,PINK=26,NIGHT=27,WATER=28
export {LEFT,RIGHT}
const hex=v=>'#'+v.map(x=>round(min(255,max(0,x))).toString(16).padStart(2,'0')).join('')
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
export const mix=(a,b,t)=>{const x=rgb(a),y=rgb(b);return hex(x.map((v,i)=>v*(1-t)+y[i]*t))}
export function turnHue(c,deg){
 const [r,g,b]=rgb(c),a=deg*PI/180,k=cos(a),s=sin(a),w=(1-k)/3,q=s/sqrt(3)
 return hex([r*(k+w)+g*(w-q)+b*(w+q),r*(w+q)+g*(k+w)+b*(w-q),r*(w-q)+g*(w+q)+b*(k+w)])
}
const ok=(c,d)=>/^#[0-9a-f]{6}$/i.test(c)?c:d
/** Shadows move towards violet and lights towards cream, so no ramp looks grey. */
export function palette(k,sp,hue=0){
 const turn=c=>hue?turnHue(c,hue):c
 const accent=turn(sp.tint?mix(ok(k.akzent,'#f7d8a1'),sp.tint,.55):ok(k.akzent,'#f7d8a1'));let base=turn(ok(k.farbe,'#dcd8d6'))
 const P=Array(29).fill('#0b0a10'),ramp=(c,i)=>{P[i]=mix(c,'#fff6e4',.34);P[i+1]=c;P[i+2]=mix(c,'#2b1f5c',.34)}
 const keep=k.coat?.4:1 // a coat may cover wood or stone, but not hide it
 if(sp.dress==='rock')base=mix(base,'#8f8a96',.3*keep)
 if(sp.dress==='wood')base=mix(base,'#a9713f',.45*keep)
 if(sp.dress==='bone')base=mix(base,'#f1e6cc',.7*keep)
 if(sp.dress==='plate')base=mix(base,'#aab4c4',.8*keep)
 if(sp.dress==='metal')base=mix(base,'#b9c2cf',.4*keep)
 ramp(base,L);ramp(accent,AL);ramp('#b9c4d4',SL)
 P[LINE]=mix(base,'#1b1330',.66)
 const white=(sp.ghost||sp.white)&&!k.coat
 if(white){P[L]='#ffffff';P[M]=mix('#bcb8bc',accent,.4);P[D]=mix('#77737c',accent,.35);P[LINE]='#3d3943'}
 P[SEAT]=white?P[L]:P[AL];P[SEATM]=white?P[M]:mix(accent,base,.25);P[SEATD]=white?P[D]:mix(mix(accent,base,.25),'#2b1f5c',.4)
 P[HALO]=mix(accent,'#a9782a',.45);P[GLOW]=mix(accent,'#ffffff',.25);P[CREAM]='#fff3da';P[WOOD]='#a9713f';P[WOODD]='#6b4130';P[LEAF]='#8ccb5e';P[LEAFD]='#4d8a4b';P[BONE]='#f6ecd6';P[BONED]='#b9a98c';P[PINK]=mix(base,'#f58c96',.62);P[NIGHT]='#2a2350';P[WATER]='#7fb0d6'
 if(sp.dark)P[LEFT]=P[RIGHT]=mix(accent,'#ffffff',.45)
 return P
}
const FACE={pencil:.46,inkwell:.56,bulb:.36,globe:.42,hourglass:.28,cap:.74,drop:.6,flame:.6,hood:.5,slime:.5,whale:.46,snake:.2,flat:.5,trunk:.52,gem:.5,skull:.4,hare:.34,chick:.42,cactus:.36,jelly:.46,fox:.3,cat:.3,bear:.3,owl:.32,penguin:.3,dragon:.28,ogre:.24,spider:.5,imp:.32,mimic:.22,shield:.36,frog:.22,gazer:.36,yeti:.3,knight:.3,samurai:.38,axe:.25,hammer:.16,mace:.24,scepter:.25,cup:.48,book:.45,candle:.4,onigiri:.56,acorn:.6,snail:.56,teru:.27,daruma:.46,blade:.5,cloud:.6,golem:.32,star:.56,heart:.4,moon:.56}
/** Weapons stand in the ground and can be picked up. */
export const WEAPONS=new Set(['blade','axe','hammer','mace','scepter'])
// Bodies with two small arms, unless they already have claws, fists, fins or the like.
const ARMS=new Set('egg drop box cap sheet pear round flame ball slime gem trunk hood skull hare cup book pencil inkwell bulb globe hourglass candle onigiri acorn teru daruma fox cat bear dragon imp knight samurai heart'.split(' '))
const ARMED=new Set('claws fists rockarms ogrearms furarms cactusarms flippers wingnubs eightlegs legs shelldome'.split(' '))
const HELD_RIGHT='staff spear trident axe club sword scythe greatbow umbrella starwand quill'.split(' '),HELD_LEFT='lamp shield'.split(' ')
export const hasArms=sp=>!sp.secret&&ARMS.has(sp.body)&&!sp.parts.some(p=>ARMED.has(p))
const GAP={frog:.52,mimic:.4,hammer:.36,axe:.27,owl:.46,knight:.34,samurai:.3}
// How far a part stands above the head.
const HIGH={ovalears:12,longears:9,antlers:9,pine:11,hat:10,feathers:10,mushcap:5,nightcap:9,partyhat:11,unihorn:8,lure:9,propeller:6,wick:8,snaileyes:8,cherry:6,mortar:6,fin:8,horns:5,catears:4,spikes:5,topknot:6,bonehat:7,candles:8,fire:6,crown:5,leaf:5,flower:4,headphones:3,plume:5,acorncap:3,antenna:7,tuft:4,kabuto:8,eyestalks:9,owltufts:4,mane:3,plumecrest:6}
const BACK=new Set('longears catears roundears sideears pigears ghostears horns antlers wings batwings cattail liztail devtail fluke eightlegs claws shelldome cape pack rays feathers spikes thorns fin pine clouds shards pebbles ramhorns legs topknot orbit ovalears flopears snaileyes butterfly leafwings beewings quills snailshell balloon foxtail bunnytail headphones steam handle cactusarms tentacles roots birdfeet eyestalks owltufts ninetails firetail mane furarms macespikes flippers'.split(' '))
/**
 * One picture as 48 x 48 colour numbers.
 * u: place in the loop from 0 to 1, shut: eyes closed, gaze: [x,y] in pixels,
 * mood: 0 calm, 1 happy, 2 sleepy, 3 proud, 4 thinking, hop: 0 to 1 during a jump,
 * arms: '' by mood, 'up', 'flail' (carried through the air) or 'none',
 * gape: how far the mouth opens to an O, from 0 to 1, bliss: eyes closed with pleasure, hearts rise,
 * wut: how angry it is, from 0 to 4 (brows, then eyes and steam, then teeth),
 * talk: the mouth moves, prop: what it is busy with (read, write, lens, tea, idea).
 */
export function draw(k,stage,sp,{u=0,shut=false,gaze=[0,0],mood=0,hop=null,only='',talk=false,prop='',arms='',gape=0,wut=0,bliss=false}={}){
 if(wut)mood=0
 const r=random(k.seed),w=n=>floor(r()*n),own={seat:w(6),eye:w(4),mouth:w(4)},phase=r()*TAU
 const {seat,eye,mouth,tall,broad,cut=0,guard=0,tilt=0,float:air=0}={...own,tall:w(3)-1,broad:w(3)-1,...sp.look}
 const trinket=w(3),wild=k.temperament==='wild',calm=k.temperament==='ruhig'
 const B=new Uint8Array(G*G)
 const p=(x,y,c)=>{x=round(x);y=round(y);if(x>=0&&y>=0&&x<G&&y<G)B[y*G+x]=c}
 const at=(x,y)=>{x=round(x);y=round(y);return x>=0&&y>=0&&x<G&&y<G?B[y*G+x]:0}
 const box=(x,y,b,h,c)=>{for(let j=0;j<h;j++)for(let i=0;i<b;i++)p(x+i,y+j,c)}
 const disc=(x,y,a,b,c,low)=>{for(let j=-b;j<=b;j++){const e=round(a*sqrt(1-(j/(b+.5))**2));for(let i=-e;i<=e;i++)p(x+i,y+j,low&&(j>b*.35||i>e-2&&i>0)?low:c)}}
 const gem=(x,y,s,a,b)=>{for(let j=-s;j<=s;j++)for(let i=abs(j)-s;i<=s-abs(j);i++)p(x+i,y+j,i<0||j<-i?a:b)}
 const both=fn=>{fn(-1);fn(1)}
 const wave=(n,o=0)=>sin(TAU*u*n+o)
 const sway=wave(1,phase)*(mood===1?1.6:mood===2?.5:wild?1.4:calm?.65:1),breath=wave(2,phase)>.3?1:0
 let up=0,press=0
 if(hop!=null){press=hop<.13?3*hop/.13:hop<.23?3-5*(hop-.13)/.1:hop<.67?-2:hop<.77?4:4*(1-cl((hop-.77)/.23));up=hop>.13&&hop<.67?sin((hop-.13)/.54*PI)*9:0}
 press=round(press);up=round(up)
 const [bh,bw,wide,inside]=BODY[sp.body],cx=24,blade=WEAPONS.has(sp.body),own1=[...sp.parts,...(stage>1?sp.extra:[]),...(stage>2?sp.final||[]:[])]
 const ground=blade?42:stage===1?34:37,high0=max(0,...own1.map(n=>HIGH[n]||0)),rest=ground-(air?air+1:0)
 // Tall ears or hats make the body a little smaller, so that nothing leaves the picture.
 const size=min(stage===1?.72:stage===2?.9:1,sp.look?(rest-1-high0)/(bh+tall):9)
 // They also jump only as high as there is room.
 if(sp.look)up=max(0,min(up,rest-2-high0-round((bh+tall)*size)))
 const base=ground-up-(air?round(air+wave(1)*1.4):0)
 const h=max(8,round((bh+tall)*size)+breath-press),W=round((bw+broad)*size)+(press>0?round(press/2):press<0?-1:0)
 const lean=y=>round(sway*(base-y)/h*(blade?1:2.5)+(base-y)*tilt*.22),tip=x=>round(-x*sway*.11)
 const head=base-h,hx=cx+lean(head),top=head-1
 const within=(x,v)=>!inside||inside(x/W,v,cut)
 const edge=y=>{const v=cl((y-head)/h);let e=max(0,round(wide(v)*W));while(inside&&e>0&&!within(e,v)&&!within(-e,v))e--;return e},mid=y=>cx+lean(y)
 const high=FACE[sp.body]??.42,gy=round(base-h*(1-high)),wideGap=GAP[sp.body]?max(3,round(W*GAP[sp.body])):blade?(wide(high)*W<4.6?2:3):min(6,max(3,round(wide(high)*W*.5)))
 // The face follows the gaze only as far as its screen, or the body, reaches. Otherwise the eyes end up on the case.
 const screen=own1.includes('screen'),visor=own1.includes('visor'),half=round(W*.75),big=eye===5?1:0,reach=min(half-2-big,round(W*1.5)-half-1-big*2),gap=screen||visor?min(wideGap,max(3,reach-2)):wideGap // one pixel of air, one to look aside
 // Free space beside the eyes when the face sits `v` rows higher or lower: the narrowest row counts, also when leaning.
 const room=v=>{if(screen||visor)return reach-1-gap;let n=99;for(let y=gy+v-2;y<=gy+v+3;y++)n=min(n,y<head||y>base?-9:edge(y)-abs(mid(y)-mid(gy)));return n-gap-2}
 let gazeY=screen||visor?max(-1,min(visor&&eye===0?-1:1,gaze[1])):gaze[1]
 while(!screen&&!visor&&gazeY&&room(gazeY)<0)gazeY-=Math.sign(gazeY)
 const free=max(0,room(gazeY));gaze=[max(-free,min(free,gaze[0])),gazeY]
 const gx=mid(gy)+gaze[0],fy=gy+gaze[1],my=screen?min(gy+4,fy+(eye===2?3:4)):fy+(eye===2?3:4)
 const names=(only==='blade'?sp.parts.slice(0,1):own1).filter((n,_,all)=>!(n==='crownleaf'&&all.includes('rings'))),has=n=>names.includes(n)
 // ---- seat ----
 const ring=front=>{for(let a=0;a<TAU;a+=.02)if(sin(a)>=0===front){const x=round(cos(a)*21),y=round(sin(a)*4)-tip(x);box(cx+x,ground-5+y,1,front?2:1,front?SEATM:SEATD)}}
 const floor1=()=>{
  if(seat===0){for(let x=-19;x<=19;x++)box(cx+x,42-round((abs(x)/19)**2.1*7)-tip(x),1,2,abs(x)>17?SEAT:SEATM);box(cx-2,44,4,1,SEATD)}
  // Puffs of different width share one flat underside.
  if(seat===1)for(const [x,q] of [[-13,4],[13,4],[-6,6],[6,6],[0,7]]){const o=round(wave(1,x)*.6);for(let y=38+o;y<=44;y++){const e=round(q*sqrt(max(0,1-((min(y,41+o)-41-o)/3.6)**2)));for(let i=-e;i<=e;i++)p(cx+x+i,y,y===44?SEATD:y>41?SEATM:SEAT)}}
  if(seat===2)for(let x=-17;x<=17;x++){const y=40-round(sin(cl(abs(x)/17)*PI)*2.2);box(cx+x,y,1,3,x?SEAT:LINE);p(cx+x,y+3,SEATD);if(abs(x)>3&&abs(x)<15)p(cx+x,y+1,SEATM)}
  if(seat===3)for(let x=-18;x<=18;x++){const low=45-round((1-sqrt(1-(x/18.4)**2))*13),y0=min(low,40-round((x/18)**2*8));for(let y=y0;y<=low;y++)p(cx+x,y-tip(x),y===y0?SEAT:y===low?SEATD:SEATM)}
  if(seat===4)for(let x=-14;x<=14;x++){const rim=abs(x)>12,d=rim?2:4;for(let j=0;j<d;j++)p(cx+x,39+j+(rim?1:0),j===0?SEAT:j===d-1?SEATD:SEATM)}
  if(seat===5)ring(false)
  const oval=(y,a,b,top,low)=>{for(let j=-b;j<=b;j++){const e=round(a*sqrt(1-(j/(b+.5))**2));for(let x=-e;x<=e;x++)p(cx+x,y+j,j>b*.3?low:top)}}
  if(seat===7){oval(42,18,2,LEAF,LEAFD);for(let x=-17;x<=17;x++){const n=[1,3,0,2,4,1,0,3,2,5,1][(x*7+k.seed%11+121)%11];for(let j=0;j<n;j++)p(cx+x+(j>2?round(wave(1,x)):0),41-j,(x&1)?LEAFD:LEAF)}for(const x of [-13,-6,12])box(cx+x,39,2,2,x<-9?CREAM:A)}
  if(seat===8){oval(42,19,2,AD,AD);oval(42,14,1,A,A);box(cx-8,42,17,1,AL);box(cx-4,42,9,1,CREAM);for(let i=0;i<4;i++){const q=(u*2+i*.25)%1;p(cx+[-15,-9,10,16][i],41-round(q*5),q<.7?GLOW:0)}}
  if(seat===9){for(let y=36;y<45;y++){const e=round(16*sqrt(1-((45-y)/10)**2))+((y*5)%3);for(let x=-e;x<=e;x++)p(cx+x,y,y<38?BONE:(x*3+y*5+60)%11<2?WOODD:y>42||x>e-3?WOODD:WOOD)}for(const x of [-18,-12,13,17])box(cx+x,44,2,1,WOODD)}
  if(seat===10){oval(42,18,2,CREAM,SL);disc(cx-9,40,5,2,CREAM);disc(cx+8,40,6,2,CREAM);box(cx-3,43,8,1,SM)}
  if(seat===11){oval(42,17,2,LEAF,LEAFD);for(let x=5;x<17;x++)p(cx+x,42-round((x-5)*.15),WATER);box(cx-19,45,9,1,WATER);box(cx+6,45,12,1,WATER);disc(cx-12,39,2,1,PINK);p(cx-12,38,CREAM)}
  if(seat===12)for(const [y,x,b,c] of [[38,-11,22,A],[41,-14,26,LEAFD],[44,-12,25,WOOD]]){box(cx+x,y,b,3,c);box(cx+x+(y===41?2:b-9),y+1,7,1,CREAM)}
  if(seat===13)for(let y=37;y<46;y++){const e=y<40?10:round(8.6-(y-40)*.45);for(let x=-e;x<=e;x++)p(cx+x,y,y===40||x>e-2?WOODD:WOOD)}
 }
 const showSeat=only!=='blade'&&only!=='free'&&(stage>1||blade)&&!air
 if(showSeat&&!blade)floor1()
 if(only==='ground'){floor1();return B}
 const hand=cx+W+(sp.body==='flat'||sp.body==='whale'?1:4)+lean(gy),flap=round(wave(2)*2)
 const pole=(y,c=WOOD)=>box(hand,y,2,base-y,c)
 const membrane=(len,a,b)=>both(d=>{if(sp.look)len=min(len,22-W);for(let i=0;i<len;i++){const x=mid(gy+3)+d*(edge(gy+3)-1+i),lift=round(flap*i/len),y0=gy-round(sin(i/len*PI*.6)*len*.7)-lift,y1=gy+5-round(i*.35)-lift-(i%4===3?2:0);for(let y=y0;y<=y1;y++)p(x,y,y===y0||i%4===0?b:a)}})
 const part={
  longears(){both(d=>{const q=round(wave(1,d)*.8);for(let j=0;j<11;j++){const x=hx+d*4-1+(j>6?d+q:0);box(x,head+3-j,3,1,L);if(j>2&&j<9)p(x+1,head+3-j,A)}})},
  catears(){both(d=>{for(let j=0;j<7;j++)for(let i=0;i<=j*.8;i++)p(hx+d*(W*.62+1+j*.15)-d*i,head-3+j,i>0&&i<j*.8-1&&j>2?A:i===0&&d>0?M:L)})},
  ghostears(){both(d=>{for(let j=0;j<6;j++)for(let i=0;i<=j*.7;i++)p(hx+d*(W*.62+1+j*.15)-d*i,head-3+j,i===0&&d>0?M:L)})},
  pigears(){both(d=>{for(let j=0;j<5;j++)box(hx+d*(6+(j>2?1:0))-1,head-2+j,3,1,j<2?L:A)})},
  roundears(){both(d=>{disc(hx+d*8,head+2,3,3,L,M);disc(hx+d*8,head+2,1,1,A)})},
  sideears(){both(d=>{for(let i=0;i<8;i++){const q=round((8-i)*.35);for(let y=-q;y<=q;y++)p(mid(gy)+d*(edge(gy)-1+i),gy-1-round(i*.3)+y,y===q?M:i<4&&y===0?A:L)}})},
  horns(){both(d=>[0,1,2,3,3,3,2].forEach((x,j)=>box(hx+d*(5+x)-(d<0&&j<3?1:0),head+2-j,j<3?2:1,1,j<2?BONED:BONE)))},
  ramhorns(){both(d=>{const x=hx+d*(W-1),y=gy-4;disc(x,y,5,5,BONE,BONED);disc(x,y+1,2,2,BONED);p(x,y+1,BONE);box(x+d*3-1,y+4,2,3,BONE)})},
  antlers(){both(d=>{for(let j=0;j<9;j++)p(hx+d*(4+round(j*.5)),head-j,WOOD);for(const [x,y,n] of [[6,-3,3],[8,-6,3]])for(let i=0;i<n;i++)p(hx+d*(x+i),head+y-i,WOOD);for(const [x,y] of [[4,-5],[4,-6],[3,-7]])p(hx+d*x,head+y,WOOD)})},
  topknot(){box(hx-1,top-4,3,5,LINE);box(hx-2,top-5,5,2,LINE);box(hx-1,top-1,3,1,A)},
  tuft(){for(const [x,y] of [[-2,0],[0,-2],[0,-1],[0,0],[2,-1],[2,0],[3,-2]])p(hx+x,top+y,LINE)},
  wings(){membrane(stage===1?7:11,A,AD)},
  batwings(){membrane(stage===1?6:9,LINE,INK)},
  cattail(){for(let i=0;i<14;i++){const x=cx+W-2+round(sin(i/13*PI*.8)*7+wave(1,i*.2)*(i/9));box(x,base-2-i,2,1,i>10?A:M)}},
  liztail(){for(let i=0;i<11;i++){const q=max(1,round(5-i*.42));box(cx+W-3+i,base-q-round((i/10)**2*(6+wave(1)*1.5)),1,q,i>8?A:M)}},
  devtail(){for(let i=0;i<10;i++)p(cx+W-1+i*.7,base-2-round((i/9)**1.6*9+wave(1,i*.3)*i/9),D);gem(cx+W+6,base-13-round(wave(1,2.7)),2,A,AD)},
  fluke(){const o=round(wave(1));for(let i=0;i<5;i++)box(cx+W-3+i,gy-2-i+o,2,5,M);both(d=>{for(let i=0;i<5;i++)box(cx+W+2+d*(i+1),gy-7-round(i*.8)+o,1,4-round(i*.5),A)})},
  eightlegs(){both(d=>{for(let i=0;i<4;i++){const x0=edge(base-9+i*2)-1,s=wave(2,i*1.6+d)>.2?1:0;for(let j=0;j<6+i%2;j++)p(cx+d*(x0+j),base-9+i*2-min(j,3)-s,D);for(let j=0;j<5;j++)p(cx+d*(x0+6+i%2+(j>2?1:0)),base-11+i*2+j-s,D)}})},
  claws(){both(d=>{const x=cx+d*(W+2),y=gy-5-round(wave(1,d)*1.4);for(let j=0;j<6;j++)box(x-1,y+3+j,2,1,M);disc(x,y,4,4,A,AD);box(x+(d>0?-1:0),y-4,2,4,0);p(x+(d>0?1:-1),y-1,AD)})},
  legs(){both(d=>{for(let i=0;i<3;i++)for(let j=0;j<4;j++)p(cx+d*(W-3+i*2+(j>1?1:0)),base-3+i+j,D)})},
  shelldome(){const y0=head+4;for(let y=y0-12;y<=y0+4;y++){const e=round((W-1)*sqrt(max(0,1-((y-y0-2)/14.5)**2)));for(let x=-e;x<=e;x++)p(mid(y)+x,y,(x+30+(((y-y0+12)/4|0)%2)*3)%7===0||(y-y0+12)%4===3?AD:x>e-3?AD:A)}},
  cape(){for(let y=gy+4;y<=base;y++){const e=edge(y)+2+round((y-gy)/(base-gy)*3+wave(1,y*.3)*.6);for(let x=-e;x<=e;x++)p(mid(y)+x,y,abs(x)>e-1?AD:A)}},
  pack(){box(cx-W-4,base-14,7,11,WOOD);box(cx-W-4,base-14,7,3,A);box(cx-W-4,base-4,7,1,WOODD);p(cx-W-1,base-10,GLOW)},
  rays(){for(let i=0;i<12;i++){const a=i*TAU/12+u*TAU/12;for(let q=0;q<(i%2?2:4);q++)p(mid(gy)+cos(a)*(W+5+q),gy+1+sin(a)*(W+4+q),GLOW)}},
  feathers(){for(const [x,n,c] of [[-8,6,AD],[8,6,AD],[-4,9,A],[4,9,A],[0,11,AL]])for(let j=0;j<n;j++){const X=hx+round(x*(1+j*.05)+wave(1,x)*.5*j/n);box(X-1,head+2-j,j>n-2?1:3,1,j===n-3?CREAM:c)}},
  spikes(){for(const [x,s] of [[-6,3],[0,4],[6,3]])for(let j=0;j<s+1;j++)box(hx+x-j*.5,head-s+1+j+(x?1:0),j+1,1,j<2?AL:A)},
  thorns(){both(d=>{for(let i=0;i<3;i++){const y=gy+2+i*5;for(let j=0;j<3;j++)box(mid(y)+d*(edge(y)+2-j),y-j*.4,1,1+j,j<1?AL:AD)}})},
  fin(){for(let i=-5;i<=5;i++){const n=round(8-abs(i)*1.1+(i%2?0:1));for(let j=0;j<n;j++)p(hx+i+round(j*.2),head+1-j,i%2?AD:A)}},
  pine(){box(hx-1,head-2,2,4,WOODD);for(let j=0;j<10;j++){const e=j<3?j:j<6?j-1.5:j-3.5;for(let i=-round(e);i<=round(e);i++)p(hx+i,head-11+j,i>e-2&&j>2?LEAFD:LEAF)}},
  clouds(){const o=round(wave(1)*1.2);for(const [x,y,q] of [[-W-3,base-8,4],[-W+1,base-6,3],[W+4,gy-1,4],[W,gy+1,3]])disc(cx+x+o,y,q,q-1,CREAM,SEATM)},
  shards(){both(d=>{for(const [x,n,y] of [[W+3,10,1],[W-1,7,2],[W+6,6,0]]){for(let j=0;j<n;j++){const e=j<2?0:1;box(cx+d*x-e,base-n+j-1+y,1+e*2,1,j<1?CREAM:AL);if(e)p(cx+d*x+1,base-n+j-1+y,A)}}})},
  pebbles(){both(d=>{const o=round(wave(1,d)*1.6);disc(cx+d*(W+5),gy+3+o,2,2,M,D);disc(cx+d*(W+3),base-6-o,1,1,M,D);disc(cx+d*(W+7),base-9+o,1,1,L,M)})},
  orbit(){for(let a=PI;a<TAU;a+=.03)p(cx+cos(a)*(W+8),gy+4+sin(a)*4+cos(a)*3,GLOW)},
  // ---- in front ----
  dots(){for(const [x,y,q] of [[-5,6,2],[4,4,1],[6,9,1]])box(mid(head+y)+x,head+y,q+1,q,M)},
  hem(){},
  spots(){for(const [x,y,q] of [[-5,5,2],[3,3,1],[6,9,2],[-7,12,1]])disc(mid(head+y*size)+x*size,head+y*size,q,q,A)},
  shell(){const y0=base-round(h*.26);for(let y=y0-2;y<=base;y++)for(let x=-edge(y);x<=edge(y);x++){const z=y0+[0,-1,-2,-1,0,1][((x%6)+6)%6];if(y>=z)p(mid(y)+x,y,y===z?LINE:y===base||x>edge(y)-2?BONED:BONE)}},
  belly(){disc(mid(base-5),base-round(h*.2)-1,round(W*.55),round(h*.18),CREAM)},
  whitebelly(){for(let y=base-round(h*.28);y<=base;y++){const e=edge(y)-1;for(let x=-e;x<=e;x++)p(mid(y)+x,y,(x+40)%4===0?BONED:CREAM)}},
  spout(){const n=floor(u*8)%4;for(let j=0;j<3+n;j++)p(hx,top-j,AL);if(n>1)both(d=>{p(hx+d,top-3-n+1,AL);p(hx+d*2,top-3-n+2,AL);p(hx+d*3,top-1-n+2,GLOW)})},
  paws(){both(d=>box(mid(base)+d*5-2,base-2,4,3,CREAM))},
  coils(){for(const q of [.5,.76]){const y=head+round(h*q);for(let x=-edge(y+1);x<=edge(y+1);x++)p(mid(y)+x,y+1,D)}for(let x=-edge(base-5)+2;x<edge(base-5);x+=4){p(mid(base-4)+x,base-3,A);p(mid(base-9)+x+2,base-9,A)}},
  tongue(){if(floor(u*8)%4<2){box(gx,my+1,1,3,A);p(gx-1,my+4,A);p(gx+1,my+4,A)}},
  fangs(){both(d=>p(gx+d*2,my+1,CREAM))},
  tusks(){both(d=>box(gx+d*4-(d<0?1:0),my-2,2,3,CREAM))},
  bark(){for(const [x,y,n] of [[-6,3,5],[6,5,6],[-7,14,4],[4,16,4]])if(y+n<h)box(mid(head+y)+x*size,head+y,1,n,D)},
  crownleaf(){const o=round(wave(1)*.7);for(const [x,y,q] of [[-9,2,5],[9,2,5],[-5,-2,6],[5,-2,6],[0,-4,6]])disc(hx+x*size+o,head+y*size,round(q*size),round(q*size*.8),A,AD);for(const [x,y] of [[-6,-4],[1,-7],[7,-2],[-10,1]])box(hx+x*size+o,head+y*size,2,1,AL)},
  rings(){for(let x=-edge(head+3);x<=edge(head+3);x++){const y=head+round((x/W)**2*2);box(hx+x,y,1,3,abs(x)>W-3?WOODD:CREAM)}box(hx-4,head+1,8,1,WOOD);p(hx,head+1,CREAM);box(hx+6,head-4,1,4,LEAFD);box(hx+7,head-5,3,2,LEAF)},
  cracks(){const c=has('lava')?AL:LINE;for(const list of [[[-7,3],[-6,4],[-6,5],[-5,6],[-6,7]],[[6,2],[5,3],[6,4],[7,5]],[[3,-3],[4,-4],[4,-5],[5,-6],[7,-6]],[[-8,-4],[-7,-5],[-5,-5]]])for(const [x,y] of list){const Y=y<0?base+y:head+y;p(mid(Y)+x*size,Y,c);if(has('lava'))p(mid(Y)+x*size+1,Y,GLOW)}},
  fists(){both(d=>{const y=base-5-round(wave(1,d)*.8);disc(cx+d*(W+3),y,stage===1?2:4,stage===1?2:3,M,D);box(cx+d*(W+3)-1,y-1,1,2,D)})},
  core(){for(let y=head+round(h*.5);y<base;y++){const e=round(edge(y)*.6*sin(cl((y-head-h*.5)/(h*.3))*PI/2));for(let x=-e;x<=e;x++)p(mid(y)+x,y,AL)}},
  hollow(){disc(mid(gy),gy+1,round(W*.68),round(h*.23),INK)},
  frame(){for(let a=PI;a<TAU;a+=.1)p(hx+cos(a)*5,head+sin(a)*4,SD);for(const y of [head,head+1,base-1,base])for(let x=-edge(y);x<=edge(y);x++)p(mid(y)+x,y,SM)
   both(d=>{for(let y=head+2;y<base;y++)p(mid(y)+d*edge(y),y,SD)})},
  lampface(){for(let y=head+3;y<base-2;y++)for(let x=2-edge(y);x<=edge(y)-2;x++)p(mid(y)+x,y,AL)},
  gleam(){box(mid(head+4)-round(W*.5),head+3,2,3,CREAM);p(mid(head+4)-round(W*.5)+3,head+2,CREAM)},
  helmet(){for(let y=head;y<=gy+5;y++)for(let x=-edge(y);x<=edge(y);x++){const c=at(mid(y)+x,y);p(mid(y)+x,y,c===L?SL:c===M?SM:SD)}box(hx-1,head,2,gy-3-head,SD);both(d=>p(mid(gy+5)+d*(W-3),gy+4,A))},
  visor(){box(mid(gy)-round(W*.75),gy-3,round(W*1.5)+1,6,INK);for(const x of [-4,0,4])box(mid(gy+4)+x*size,gy+4,1,2,INK)},
  whiskers(){both(d=>{for(const y of [2,4])box(gx+d*(gap+4)-(d<0?2:0),fy+y,3,1,LINE)})},
  glass(){for(let y=head;y<base-round(h*.5);y++)for(let x=-edge(y);x<=edge(y);x++){const c=at(mid(y)+x,y);if(c===L)p(mid(y)+x,y,CREAM);else if(c)p(mid(y)+x,y,SL)}for(let x=-edge(base-round(h*.5));x<=edge(base-round(h*.5));x++)p(mid(base-h*.5)+x,base-round(h*.5)+(sin(x*.7+TAU*u)>.3?1:0),AL);box(hx-5,head-1,11,2,SM);box(hx-3,head-4,7,3,has('cork')?WOOD:A)},
  hat(){const n=round(13*size)+1,o=round(wave(1)*.6);for(let j=0;j<n;j++){const e=round(j*.52),x=hx+(j<4?3-j+o:0);for(let i=-e;i<=e;i++)p(x+i,head+4-n+j,i>e-2&&j>3?AD:j>n-4?CREAM:A)}const b=W+(has('clouds')?1:3);for(let x=-b;x<=b;x++)box(hx+x,head+4+(abs(x)>b-3?1:0),1,2,abs(x)>b-2?AD:A)},
  robe(){for(let y=my+4;y<base;y+=3)p(mid(y),y,AL);for(let x=-edge(base-1);x<=edge(base-1);x++)p(mid(base)+x,base-1,A)},
  stripes(){for(const y of [head+2,base-3])for(let x=-edge(y)+1;x<edge(y);x++)box(mid(y)+x,y+(((x%4)+4)%4<2?0:1),1,1,A);both(d=>{box(gx+d*(gap+3)-(d<0?1:0),fy-1,2,1,A);box(gx+d*(gap+3)-(d<0?1:0),fy+1,2,1,AL)})},
  drip(){both(d=>box(mid(base)+d*(edge(base)-3),base,3,1,M));p(cx+W+2,base-8+floor(u*8),A)},
  facets(){for(let y=head;y<=base;y++){const e=edge(y);for(let x=-e;x<=e;x++)p(mid(y)+x,y,x<-e*.35?L:x>e*.4?D:y<head+h*.34?L:M)}for(let i=0;i<5;i++)p(hx-3-i*.5,head+5+i,CREAM)},
  muzzle(){disc(gx,my,5,3,CREAM);box(gx-1,my-2,3,2,INK)},
  snout(){disc(gx,my,4,2,A,AD);p(gx-1,my,INK);p(gx+1,my,INK)},
  ribs(){for(const x of [-.72,-.34,.34,.72])for(let y=head+2;y<base;y++){const e=edge(y);p(mid(y)+x*e,y,M)}},
  stem(){box(hx-1,top-3,3,4,WOODD);box(hx+1,top-4,2,2,WOODD);box(hx+2,top-1,4,2,LEAF)},
  antenna(){const q=round(wave(2)*1.2);box(hx,top-3,1,4,SD);box(hx+q-1,top-6,3,3,floor(u*4)%2?GLOW:A)},
  screen(){box(mid(gy)-round(W*.75),gy-4,round(W*1.5)+1,10,INK);for(let x=-5;x<6;x+=2)p(mid(base-2)+x,base-2,x<0?A:SD)},
  skullface(){for(let x=-3;x<=3;x+=2)box(mid(base-3)+x,base-3,1,3,BONED);box(gx,fy+3,1,2,INK)},
  moreeyes(){both(d=>{p(gx+d*2,fy-5,INK);p(gx+d*(gap+3),fy-3,INK)})},
  scarf(){const y=my+3;for(let x=-edge(y)-1;x<=edge(y)+1;x++)box(mid(y)+x,y,1,3,x%5===0?AD:A);for(let i=0;i<7;i++)box(mid(y)+edge(y)+1+i,y+1+round(i*.3+sin(i*.8+TAU*u)*.8),1,3,i>4?AL:A)},
  staff(){pole(gy-5);gem(hand,gy-8,3,AL,A)},
  spear(){pole(gy-5);for(let j=0;j<6;j++)box(hand-(j>2?1:0),gy-11+j,j>2?4:2,1,j<3?SL:SM)},
  trident(){pole(gy-4,SD);for(const x of [-3,0,4])box(hand+x,gy-10,x?1:2,6,SL);box(hand-3,gy-5,8,1,SM)},
  axe(){pole(gy-6);for(let j=0;j<8;j++){const n=[3,5,6,6,6,6,5,3][j];for(let i=0;i<n;i++)p(hand+2+i,gy-7+j,i>n-2?CREAM:SM)}},
  club(){pole(gy+2);for(let j=0;j<9;j++){const e=j<2?2:3;box(hand+1-e,gy-7+j,e*2,1,j%3===1?WOODD:WOOD)}p(hand-2,gy-4,BONE);p(hand+4,gy-2,BONE)},
  sword(){const y0=gy-10;box(hand,y0+1,3,base-y0-9,SL);p(hand+1,y0,SL);for(let y=y0+2;y<base-8;y++)p(hand+2,y,SD);box(hand-2,base-8,7,2,A);box(hand,base-6,3,4,WOODD)},
  shield(){const x=cx-W-4,y=base-12;for(let j=0;j<11;j++){const e=j<6?4:4-(j-5)*.8;for(let i=-round(e);i<=round(e);i++)p(x+i,y+j,abs(i)===round(e)||j===0?SM:i===0||j===4?CREAM:A)}},
  plume(){for(let i=0;i<10;i++){const q=i<3?2:3;box(hx-1+i,top-4+round((i/9)**2*9-sin(i*.5)*2+wave(1,i*.3)*.6),2,q,i%3===2?AL:A)}},
  bonehat(){disc(hx,top-2,5,4,BONE,BONED);box(hx-3,top-2,2,2,INK);box(hx+2,top-2,2,2,INK);for(const x of [-2,0,2])p(hx+x,top+2,BONED)},
  beard(){for(let y=my+1;y<base-1;y++){const e=round((1-(y-my)/(base-my))*W*.62);for(let x=-e;x<=e;x++)p(mid(y)+x,y,(x+20)%3===0&&y>my+2?BONED:CREAM)}},
  lamp(){const x=cx-W-4,y=gy+2+round(wave(1));box(x,y-5,1,3,WOODD);box(x,y-6,5,1,WOOD);box(x-2,y-2,5,6,GLOW);box(x-2,y-3,5,1,SD);box(x-2,y+4,5,1,SD)},
  gems(){gem(hx,head+2,3,AL,A);both(d=>gem(mid(base-5)+d*round(W*.66),base-5,2,AL,AD))},
  moss(){for(let x=-W;x<=W;x++){const n=2+[0,1,2,1,0,2,3,1][((x*5)%8+8)%8];for(let j=0,y=head;y<base&&j<n;y++)if(at(hx+x,y)>0&&at(hx+x,y)<4){p(hx+x,y,j===n-1?LEAFD:LEAF);j++}}p(hx+3,head-1,LEAF);p(hx-4,head-1,LEAF)},
  hole(){const y=base-round(h*.24);for(let a=0;a<TAU;a+=.15)p(mid(y)+cos(a)*6,y+sin(a)*4.4,GLOW);disc(mid(y),y,4,3,INK);p(mid(y)+cos(TAU*u)*2,y+sin(TAU*u)*1.5,GLOW)},
  ice(){for(let y=head;y<=base;y++){const c=at(mid(y)-edge(y),y);if(c)p(mid(y)-edge(y)+1,y,CREAM)}for(let i=0;i<4;i++)box(mid(base)-7+i*4,base+1,2,i%2?2:1,AL);box(hx-5,head+2,5,1,CREAM)},
  lava(){},
  bubbles(){for(let i=0;i<4;i++){const q=(u+i*.25)%1,x=cx+[-W-4,W+4,-W-1,W+1][i]+round(sin(q*9+i));box(x,base-4-round(q*20),i%2?2:1,i%2?2:1,GLOW)}},
  embers(){for(let i=0;i<5;i++){const q=(u+i*.2)%1;if(q<.85)p(cx+[-W-3,W+3,-W-6,W+5,W+1][i]+round(sin(q*7+i)*1.5),base-3-round(q*24),GLOW)}},
  stars(){for(const [x,y,o] of [[-W-4,-7,0],[W+4,-3,2],[-W-2,7,4],[W+6,8,1]])if((floor(u*6)+o)%6<4){const s=(floor(u*6)+o)%6<2;p(cx+x,gy+y,GLOW);if(s)for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]])p(cx+x+i,gy+y+j,GLOW)}},
  feet(){both(d=>{box(mid(base)+d*5-2,base,5,3,A);box(mid(base)+d*5-2,base+2,5,1,AD)})},
  bolt(){both(d=>{if(floor(u*8+(d>0?3:0))%4<3)for(const [x,y] of [[0,0],[1,1],[2,2],[1,3],[0,4],[1,5],[2,6],[3,7]])p(cx+d*(W+4+x),gy-5+y,GLOW)})},
  fire(){for(let i=-4;i<=4;i++){const n=round(6-abs(i)+wave(2,i*1.3)*1.6);for(let j=0;j<n;j++)p(hx+i,head+1-j,j>n-3?AL:A)}},
  falling(){for(let i=0;i<4;i++){const q=(u+i*.25)%1;box(cx+[-W-4,W+3,-W-1,W+6][i]+round(sin(q*8)*2),head+round(q*(h-2)),2,1,i%2?A:AL)}},
  splash(){both(d=>{for(let i=0;i<7;i++)p(cx+d*(W+1+i),base-2-round(sin(i/6*PI)*(4+wave(2,d))),A);for(const [x,y] of [[4,-8],[7,-6]])box(cx+d*(W+x),base+y+round(wave(2,x)),1,2,GLOW)})},
  leaf(){const o=wave(1)>0?1:0;box(hx,top-2,1,3,LEAFD);box(hx+1,top-4+o,4,2,LEAF);box(hx-4,top-3,4,2,LEAF);p(hx+2,top-3+o,LEAFD)},
  crown(){for(let x=-5;x<=5;x++){const n=[3,1,2,4,2,5,2,4,2,1,3][x+5];box(hx+x,top-n+1,1,n+1,x===5||x===3?AD:AL)}for(const x of [-3,0,3])p(hx+x,top+1,CREAM)},
  patch(){const x=mid(base-6)+2,y=base-8;box(x,y,6,5,A);for(const [i,j] of [[-1,1],[6,1],[-1,3],[6,3],[1,-1],[4,-1],[1,5],[4,5]])p(x+i,y+j,LINE)},
  // ---- second set: parts for bred spirits ----
  ovalears(){both(d=>{for(let j=0;j<14;j++){const q=j<2||j>11?1:2,x=hx+d*5+(d>0?round(j*.42+wave(1)*j*.05):-round(j*.1));for(let i=-q;i<=q;i++)p(x+i,head+3-j,i===q&&d>0?M:L);if(j>2&&j<11)box(x-(d>0?0:1),head+3-j,q>1?2:1,1,d>0?PINK:M)}})},
  flopears(){both(d=>{for(let j=0;j<13;j++){const q=j<2?1:j>10?1:2;box(mid(head+4)+d*(W+1+(j>1?1:0))-q,head+3+j+round(wave(1,d)*.5),q*2+1,1,j>7?A:M)}})},
  snaileyes(){both(d=>{for(let j=0;j<7;j++)p(hx+d*(3+round(j*.3)),head+1-j,M);disc(hx+d*5,head-7+round(wave(1,d)*.7),1,1,A);p(hx+d*5,head-7+round(wave(1,d)*.7),CREAM)})},
  flower(){const x=hx+5,y=head;for(const [i,j] of [[-2,-1],[2,-1],[-1,2],[1,2],[0,-3]])box(x+i-1,y+j-1,2,2,A);for(const [i,j] of [[-2,-1],[0,-3]])p(x+i-1,y+j-1,AL);box(x-1,y-1,2,2,CREAM)},
  wreath(){for(let x=-edge(head+4)-1;x<=edge(head+4)+1;x++){const y=head+3-round((1-(x/(W+1))**2)*2);p(hx+x,y,LEAFD);p(hx+x,y-1,LEAF);if((x+30)%5===0){box(hx+x,y-2,2,2,A);p(hx+x,y-2,AL)}}},
  mushcap(){const o=round(W*1.25);for(let y=head-5;y<=head+4;y++){const e=round(o*sqrt(max(0,1-((head+4-y)/10)**2)));for(let x=-e;x<=e;x++)p(hx+x,y,y===head+4||x>e-2?AD:A)}for(const [x,y,q] of [[-7,0,1],[0,-3,1],[6,1,2],[-1,2,1]])disc(hx+x,head+y,q+1,q,CREAM)},
  acorncap(){for(let y=head-2;y<=head+5;y++){const e=round((W+1)*sqrt(max(0,1-((head+5-y)/9)**2)));for(let x=-e;x<=e;x++)p(hx+x,y,(x+y+60)%4===0||(x-y+60)%4===0?WOODD:WOOD)}box(hx-1,head-5,2,3,WOODD)},
  propeller(){for(let x=-4;x<=4;x++)p(hx+x,head-(abs(x)<3?1:0),A);box(hx,head-4,1,3,SD);const n=[7,4,1,4][floor(u*32)%4];box(hx-n,head-5,n*2+1,1,AL);p(hx,head-5,CREAM)},
  bow(){const x=hx+(has('ovalears')?0:5),y=head+1;both(d=>{for(let i=1;i<5;i++)for(let j=-ceil(i/2);j<=ceil(i/2);j++)p(x+d*i,y+j,j>0?AD:A)});box(x,y-1,1,3,AL)},
  headphones(){for(let a=PI;a<=TAU;a+=.06){p(hx+cos(a)*(W+1),gy-2+sin(a)*(gy-head+1),SD);p(hx+cos(a)*(W+1),gy-3+sin(a)*(gy-head+1),SM)}both(d=>{box(mid(gy)+d*(edge(gy)+1)-(d<0?2:0),gy-4,3,7,A);box(mid(gy)+d*(edge(gy)+(d<0?3:3)),gy-3,1,5,AD)})},
  wick(){box(hx,head-2,1,3,NIGHT);const o=round(wave(2)*.8);for(let j=0;j<7;j++){const e=[0,1,1,2,2,2,1][j];for(let x=-e;x<=e;x++)p(hx+x+(j<3?o:0),head-8+j,abs(x)<1&&j>2?CREAM:j>4?A:AL)}},
  partyhat(){for(let j=0;j<10;j++){const e=round(j*.5);for(let x=-e;x<=e;x++)p(hx+x+1,head-8+j,(j+x+20)%5<2?AL:A)}box(hx,head-10,3,3,CREAM)},
  nightcap(){for(let j=0;j<9;j++){const e=round(2+j*(W-3)/8);for(let x=-e;x<=e;x++)p(hx+x+round((8-j)*.6),head-5+j,j>6?CREAM:(x+j+40)%6<2?AL:A)}const o=round(wave(1));for(let i=0;i<6;i++)box(hx+6+i,head-5+i,3,2,A);disc(hx+13,head+2+o,2,2,CREAM)},
  unihorn(){for(let j=0;j<9;j++){const e=round((j+1)*.2);for(let x=-e;x<=e;x++)p(hx+x,head-7+j,(j+x+9)%3===0?AD:CREAM)}},
  lure(){for(let i=0;i<9;i++)p(hx+1+i,head-round(sin(i/8*PI*.75)*8),D);const o=round(wave(1)*.8),y=head-4+o;disc(hx+10,y,2,2,GLOW);p(hx+9,y-1,CREAM)},
  cherry(){disc(hx,head-1,3,3,A,AD);p(hx-1,head-2,CREAM);for(let j=0;j<4;j++)p(hx+j*.6,head-4-j,LEAFD);box(hx+3,head-7,3,2,LEAF)},
  cloudhair(){const o=round(wave(1)*.6);for(const [x,y,q] of [[-7,2,3],[7,2,3],[-3,-1,4],[4,-1,4]])disc(hx+x,head+y+o,q,q,CREAM,SL)},
  mortar(){for(let x=-9;x<=9;x++){const n=round((9-abs(x))*.28);box(hx+x,head-2-n,1,n*2+1,NIGHT)}box(hx-5,head,11,3,INK);for(let j=0;j<6;j++)p(hx+8,head-2+j,AL);box(hx+7,head+4,3,2,A)},
  candles(){both(d=>{box(hx+d*5-1,head-3,2,5,CREAM);p(hx+d*5-1,head-5-(wave(2,d)>0?1:0),AL);p(hx+d*5-1,head-4,A)})},
  butterfly(){both(d=>{const o=flap>0?0:-1,n=min(10,22-W);for(let i=0;i<n+o;i++){const x=mid(gy+4)+d*(edge(gy+4)+i),a=round(sin((i+1)/(n+1)*PI*.8)*8),b=round(sin((i+1)/(n+1)*PI)*6);for(let j=-a;j<=b;j++)if(j!==1)p(x,gy+4+j,i===n+o-1||j===-a||j===b?AD:(i>3&&i<6&&abs(j+4)<2)?CREAM:j>1?AL:A)}})},
  beewings(){both(d=>{for(const [y,q,n] of [[-3,3,7],[3,2,5]]){const x=mid(gy)+d*(edge(gy)+q+1);for(let j=-q;j<=q;j++){const e=round(n/2*sqrt(1-(j/(q+.5))**2));for(let i=-e;i<=e;i++)p(x+i+d,gy+y+j+(wave(4)>0?0:-1),i===d*e?SM:CREAM)}}})},
  leafwings(){both(d=>{for(const [a,n] of [[-.75,10],[.1,8]])for(let i=0;i<min(n,23-W);i++){const x=mid(gy+3)+d*(edge(gy+3)-1+i*cos(a)),y=gy+4+i*sin(a)-flap*i/n,q=round(sin(i/(n-1)*PI)*2.4);for(let j=-q;j<=q;j++)p(x,y+j,j===0?LEAFD:LEAF)}})},
  quills(){for(let a=-2.9;a<-.2;a+=.24){const n=5+(round(a*9)&1)*2;for(let i=0;i<n;i++){const x=mid(gy+2)+cos(a)*(W-1+i),y=gy+4+sin(a)*(gy+3-head+i);p(x,y,i>n-3?CREAM:WOODD);p(x+1,y,WOODD)}}},
  snailshell(){const x=cx+(sp.body==='snail'?5:W-1),y=base-9;disc(x,y,8,8,A,AD);for(let a=0;a<TAU*1.8;a+=.1){const q=7-a*.6;if(q>0)p(x+cos(a+PI)*q,y+sin(a+PI)*q,AL)}},
  balloon(){const o=round(wave(1)*1.5),x=cx-W-4+o,y=max(6,gy-12);for(let j=y+5;j<base-7;j++)p(x+round(sin(j*.4)*.8),j,LINE);disc(x,y,4,5,A,AD);box(x-2,y-3,1,2,CREAM);p(x,y+6,AD)},
  foxtail(){for(let i=0;i<15;i++){const a=i/14,q=round(1+sin(a*PI*.86)*3.6),x=cx+W-2+round(sin(a*2)*9+wave(1,a)*a*1.5),y=base-2-i;for(let j=-q;j<=q;j++)p(x+j,y,i>10?CREAM:j>q-2?AD:A)}},
  bunnytail(){disc(cx+W+1,base-5,3,3,CREAM,SL)},
  umbrella(){const x=hand,y=gy-9;box(x,y,1,base-y,WOODD);for(let i=-6;i<=6;i++){const n=round(5*sqrt(1-(i/6.5)**2));for(let j=0;j<n;j++)p(x+i,y-j,i%4===0?AD:A);p(x+i,y+(i%4===0?0:1),i%4===0?0:A)}},
  starwand(){box(hand,gy-3,1,base-gy+1,WOOD);const x=hand,y=gy-6;for(const [i,n] of [[-4,0],[-3,1],[-2,2],[-1,3],[0,5],[1,3],[2,2],[3,1],[4,0]])for(let j=-n;j<=min(n,3);j++)if(!(abs(i)<1&&j>1))p(x+i,y+j,i>1?A:AL)},
  quill(){for(let j=0;j<16;j++){const x=hand+round(j*.3)-2,q=j<5?0:round(sin((j-4)/12*PI)*2.6);for(let i=-q;i<=q;i++)p(x+i,base-3-j,i===0?SM:CREAM);if(!q)p(x,base-3-j,NIGHT)}},
  openbook(){const y=base-7;both(d=>{for(let i=0;i<8;i++){const q=round(sin(i/7*PI*.6)*2);box(cx+d*i,y-q,1,6,CREAM);p(cx+d*i,y+6-q,A);if(i>1&&i<7){p(cx+d*i,y+1-q,SM);p(cx+d*i,y+3-q,SM)}}});box(cx,y,1,7,AD)},
  // Skins only colour what already belongs to the body.
  paint(fn){for(let y=head;y<=base;y++)for(let x=-W-1;x<=W+1;x++){const c=at(mid(y)+x,y);if(c===L||c===M||c===D){const n=fn(x,y-head,y,c);if(n)p(mid(y)+x,y,n)}}},
  freckles(){part.paint((x,j)=>(x*7+j*5+90)%17===0&&j>4?M:0)},
  starskin(){part.paint((x,j,y,c)=>{const q=(x*13+j*29+400)%43;return q===0?CREAM:q===7?GLOW:j>h*.5-x*.2?(c===L?NIGHT:INK):0})},
  dipped(){part.paint((x,j,y,c)=>{const z=h*.64+sin(x*.8)*1.6;return j>z?(c===L?A:AD):j>z-1?AL:0})},
  honey(){part.paint((x,j,y,c)=>{const n=3+[0,3,5,2,0,1,4,6,2,0,1][(x+33)%11];return j<=n?(j===n?AD:c===L?A:AD):0});box(hx-5,head+2,3,1,CREAM)},
  scales(){part.paint((x,j)=>j>h*.45&&(x+(j>>1)%2*2+60)%4===0&&j%2?A:0)},
  swirl(){for(let a=0;a<TAU*1.6;a+=.12){const q=.6+a*.46;p(mid(base-6)+cos(a)*q,base-round(h*.24)+sin(a)*q*.9,A)}},
  heartmark(){const x=mid(base-5),y=base-round(h*.26);for(const [j,q] of [[0,2],[1,2],[2,1],[3,0]])for(let i=-q;i<=q;i++)p(x+i,y+j,A);p(x-2,y-1,A);p(x-1,y-1,AL);p(x+1,y-1,A);p(x+2,y-1,A)},
  sprinkles(){part.paint((x,j)=>{const q=(x*5+j*11+300)%23;return q===0?A:q===9?CREAM:q===15?PINK:0})},
  bandage(){const x=mid(head+3)-6,y=head+3;for(let i=0;i<7;i++)box(x+i,y+round(i*.5),1,3,i===3?BONED:BONE)},
  bowtie(){const y=my+4;both(d=>{for(let i=1;i<4;i++)box(mid(y)+d*i,y-round(i/2),1,round(i/2)*2+1,A)});p(mid(y),y,AL)},
  // Faces and feet
  blush(){both(d=>box(gx+d*(gap+(eye===5?5:3))-(d<0?2:0),fy+2,3,2,PINK))},
  beak(){const o=mood===1||hop!=null?1:0;box(gx-2,my-1,5,1,A);box(gx-1,my,3,1,A);p(gx,my+1,AD);if(o)box(gx-1,my+2,3,1,AD)},
  moustache(){both(d=>{box(gx+d*2-1,my,3,2,WOODD);p(gx+d*4,my-1+1,WOODD);p(gx+d*5,my-1,WOODD)})},
  glasses(){both(d=>{const x=gx+d*gap;for(let a=0;a<TAU;a+=.2)p(x+cos(a)*3.6,fy+sin(a)*3.6+.5,AD)});box(gx-gap+4,fy,max(0,gap*2-7),1,AD)},
  eyepatch(){for(let x=-edge(fy-3);x<=edge(fy-3);x++)p(mid(fy)+x,fy-3-round(x*.15),NIGHT);disc(gx+gap,fy,3,3,NIGHT)},
  bandit(){for(let y=fy-2;y<=fy+3;y++)for(let x=-edge(y);x<=edge(y);x++)if(abs(x)>1||y>fy-1)p(mid(y)+x,y,AD)},
  birdfeet(){both(d=>{const x=cx+d*4;box(x,base,1,3,AD);box(x-2,base+2,5,1,A)})},
  tentacles(){for(let i=-4;i<=4;i++)for(let j=0;j<(i%2?9:6);j++)box(cx+i*W*.2+sin(j*.7+TAU*u+i)*1.3,base+j,j<4?2:1,1,i%2?A:M)},
  roots(){both(d=>{for(const [o,n] of [[3,4],[7,6]])for(let i=0;i<n;i++)box(cx+d*(o+i),base-1+round(i*.5),1,2,D)})},
  // Parts that make a body what it is
  rockarms(){both(d=>{const o=round(wave(1,d)*.9),x=cx+d*(W+3),y=gy+4+o;for(let i=0;i<7;i++)box(cx+d*(W*.6+i*.9)-1,base-round(h*.3)-round(i*.7)+o*(i/7),3,3,M);disc(x,y,3,3,M,D);for(const i of [-2,0,2]){p(x+i,y-4,BONE);p(x+i,y-3,BONED)}});both(d=>{for(const i of [3,5,7])p(cx+d*i*size,base,BONE)})},
  cactusarms(){both(d=>{const y=base-round(h*(d>0?.34:.5));box(cx+d*(W+1)-(d<0?3:0),y,4,3,M);box(cx+d*(W+3)-1,y-6,3,7,L);p(cx+d*(W+3)+1,y-5,CREAM)})},
  needles(){part.paint((x,j)=>(x+60)%5===0&&(j+(x+60)%2)%4===0?CREAM:0)},
  handle(){for(let a=-1.4;a<1.5;a+=.12)box(cx+W-1+cos(a)*6,base-round(h*.5)+sin(a)*5,2,2,M)},
  steam(){for(let i=-1;i<=1;i++){const n=(u*2+i*.3+1)%1;for(let j=0;j<4;j++)p(hx+i*5+round(sin(j+TAU*u+i)),head-2-j-round(n*3),SL)}},
  brew(){for(let x=-W+1;x<W;x++){p(hx+x,head,AD);p(hx+x,head+1,x%5===0?AL:A)}},
  pencilbits(){for(let y=head;y<=base;y++){const v=(y-head)/h,e=edge(y);if(v<.2)for(let x=-e;x<=e;x++)p(mid(y)+x,y,v<.08?NIGHT:x>e-2?BONED:BONE);else if(v>.8)for(let x=-e;x<=e;x++)p(mid(y)+x,y,v<.88?(y&1?SM:SD):PINK);else for(const x of [-.36,.36])p(mid(y)+W*x,y,M)}},
 inkfill(){for(let y=base-round(h*.24);y<=base;y++){const e=edge(y)-1;for(let x=-e;x<=e;x++)if(y>base-round(h*.24)||sin(x*.7+TAU*u)>0)p(mid(y)+x,y,NIGHT)}box(hx-round(W*.5)-1,head,round(W*.5)*2+3,2,AD)},
 inkfeather(){const o=wave(1)*1.6;for(let j=0;j<13;j++){const x=hx+1+round(j*.45+o*j/13),q=j<3?0:round(sin((j-2)/11*PI)*2.4);for(let i=-q;i<=q;i++)p(x+i,head-1-j,i===0?SM:i<0?AL:A);if(!q)p(x,head-1-j,SM)}},
 socket(){for(let y=head+round(h*.76);y<=base;y++){const e=edge(y)+1;for(let x=-e;x<=e;x++)p(mid(y)+x,y,(y&1)?SM:SD)}const y=head+round(h*.6);for(const x of [-3,-1,1,3])p(mid(y)+x,y+(abs(x)===1?1:0),AD);p(mid(y),y,AD)},
 shine(){const on=floor(u*16)%8<6;if(on)for(let i=0;i<7;i++){const a=PI+i*PI/6,d=W+3+(i+floor(u*8))%2;for(let j=0;j<2;j++)p(hx+cos(a)*(d+j),head+h*.36+sin(a)*(d+j)*1.05,GLOW)}},
 land(){for(let y=head+1;y<head+h*.84;y++){const e=edge(y);for(let x=1-e;x<e;x++){const lon=Math.asin(x/(e+.5))+TAU*u,lat=(y-head)/h*5;if(sin(lon*2+lat)+.7*sin(lon*3-lat*1.7+1)>.75)p(mid(y)+x,y,x>e*.5?LEAFD:LEAF)}}},
 globestand(){const y0=head+h*.42;for(let a=-.5;a<2.2;a+=.05)p(hx+cos(a)*(W+2),y0+sin(a)*(W+1),WOOD);for(let y=head+round(h*.87);y<=base;y++){const e=edge(y);for(let x=-e;x<=e;x++)p(mid(y)+x,y,y===base?WOODD:WOOD)}},
 sand(){const low=base-round(h*.09),n=round(h*.3*cl(u*1.15));for(let y=low-n;y<low;y++){const e=min(edge(y)-1,round((y-low+n+1)*1.3));for(let x=-e;x<=e;x++)p(mid(y)+x,y,x>e*.4?AD:A)}if(u<.88)for(let y=head+round(h*.46);y<low-n;y++)p(mid(y)+((y+floor(u*16))%3===0?1:0),y,A);for(let y=head;y<=base;y++){const v=(y-head)/h;if(v<.09||v>.91)for(let x=-edge(y);x<=edge(y);x++)p(mid(y)+x,y,y===base||y===head+round(h*.09)-1?WOODD:WOOD)}},
 leafturn(){const q=(u*16-9)/6;if(q<0||q>1)return;const a=PI*q;for(let j=0;j<10;j++)for(let i=0;i<2;i++)p(hx+cos(a)*(j+1),head-1-sin(a)*(j*.9)-i,i?CREAM:BONED)},
 pages(){for(let y=head;y<=base;y++){box(mid(y)-W,y,3,1,D);box(mid(y)+W-1,y,2,1,(y&1)?CREAM:BONED)}box(hx-W,base-2,W*2+1,2,CREAM);box(hx+W-6,head,3,round(h*.3),A);p(hx+W-5,head+round(h*.3)-1,M)},
  wax(){for(const [x,n] of [[-6,5],[-3,2],[2,4],[5,7]])box(hx+round(x*size),head,2,n,CREAM);box(cx-W-2,base-1,W*2+5,2,SM)},
  nori(){const y=base-round(h*.27);for(let j=y;j<=base;j++)for(let x=-5;x<=5;x++)p(mid(j)+x,j,NIGHT)},
  tie(){const y=head+round(h*.5);box(mid(y)-5,y,11,2,A);box(mid(y)+2,y+2,2,4,AD);box(mid(y)-1,y+2,2,3,A)},
  darumaface(){disc(gx,fy+1,round(W*.72),round(h*.24),CREAM);both(d=>{for(let i=0;i<4;i++)p(gx+d*(gap-1+i),fy-3-(i===1||i===2?1:0),NIGHT)});both(d=>{for(let i=0;i<4;i++)p(mid(base-4)+d*(3+i),base-3-round(sin(i)*2),AL)})},
  craters(){for(const [x,y,q] of [[-7,-5,1],[-4,7,2],[4,8,1]])disc(cx+x,base-h/2+y,q+1,q,M)},
  wingnubs(){both(d=>{for(let j=0;j<6;j++)box(mid(gy+6)+d*(edge(gy+6)-(j<3?1:2))-(d<0?1:0),gy+4+j+(hop!=null||mood===1?-3:0),2+(j<3?1:0),1,M)})},
  forge(){
   const glow=cut%2===1
   for(let y=head;y<=base;y++){const v=(y-head)/h,e=edge(y)
    for(let x=-e-3;x<=e+3;x++){
     const on=at(mid(y)+x,y)>0&&abs(x)<=e;let c=0
     if(v<.08)c=on?(x<0?AL:A):0
     else if(v<.27)c=on?((y&1)?D:LINE):0
     else if(v<.32)c=on?(x<0?SL:SM):0
     else if(on){const q=only==='blade'?e*min(1,(1-v)*6):e;if(abs(x)>q){p(mid(y)+x,y,0);continue}const low=v>.74;c=glow?(x===-e?AD:x<-1?AL:x<2?(low?AL:CREAM):x===e?AD:A):low&&only!=='blade'?(x<0?AL:A):x<-e+2?CREAM:x<1?SL:x<e?SM:SD
      // A wavy or thorny edge
      if(cut>3&&abs(x)===e&&(y+(x>0?2:0))%4<2)c=0}
     if(c||on)p(mid(y)+x,y,c)
    }
   }
   const y=head+round(h*.29);if(cut===2||cut===3)for(const [x,j] of [[-6,9],[6,13],[-6,17]])if(y+j<base-3){p(mid(y+j)+x,y+j,A);p(mid(y+j)+x+(x<0?-1:1),y+j-1,AL);p(mid(y+j)+x,y+j+1,AD)}
   if(guard===1)both(d=>{box(mid(y)+d*8-1,y-3,2,4,SM);p(mid(y)+d*9,y-4,SL)})
   if(guard===2)both(d=>{box(mid(y)+d*8-1,y,2,4,SM);p(mid(y)+d*7,y+4,AL)})
   if(guard===3){disc(mid(y),y,5,3,A,AD);disc(mid(y),y,1,1,CREAM)}
  },
  // ---- animals, creatures, knights, monsters, weapons ----
  foxmask(){for(let y=fy;y<=head+round(h*.5);y++){const e=edge(y);for(let x=-e;x<=e;x++)if(abs(x)>max(1,7-(y-fy)*1.1)||y>fy+4)p(mid(y)+x,y,CREAM)}disc(mid(base-4),base-round(h*.2),round(W*.36),round(h*.17),CREAM);box(gx-1,my-1,3,2,INK)},
  tabby(){for(const x of [-3,0,3])box(hx+x,head+1,1,x?3:4,D);both(d=>{for(const y of [2,5])box(mid(fy+y)+d*(edge(fy+y)-1)-(d<0?0:1),fy+y,2,1,D);for(const y of [7,11])box(mid(base-y)+d*(edge(base-y)-1)-(d<0?0:2),base-y,3,1,D)})},
  owltufts(){both(d=>{for(let j=0;j<6;j++)box(hx+d*(W-2+(j<3?1:0))-(d>0?j>>1:0),head-2+j,1+(j>>1),1,D)})},
  owlface(){both(d=>{disc(gx+d*gap,fy,5,5,CREAM,CREAM)});for(let y=base-9;y<base-1;y+=3)for(let x=-6;x<=6;x+=4)p(mid(y)+x+(y%2)*2,y,D)},
  antlered(){part.antlers();part.sideears()},
  penguinface(){both(d=>disc(gx+d*(gap-1),fy+1,4,4,CREAM));for(let y=fy+4;y<base-1;y++){const e=edge(y)-2;for(let x=-e;x<=e;x++)p(mid(y)+x,y,x>e-2?BONE:CREAM)}},
  flippers(){both(d=>{const o=hop!=null||mood===1?-4:round(wave(2,d)*.8);for(let j=0;j<10;j++)box(mid(gy+4)+d*(edge(gy+6)+1+round(j*.25))-1,gy+5+j+(o<-2?-round(j*1.2):o),3,1,D)})},
  frogmouth(){const y=base-round(h*.42);for(let x=-7;x<=7;x++)p(cx+x,y+round((1-(x/7)**2)*2),INK);disc(cx,base-3,round(W*.55),2,CREAM);both(d=>box(cx+d*10-1,y-1,3,2,PINK))},
  froglegs(){both(d=>{disc(cx+d*(W-2),base-3,4,3,M,D);box(cx+d*(W+1)-2,base,5,1,A)})},
  dragonsnout(){disc(gx,my+1,6,3,L,M);both(d=>{p(gx+d*3,my-1,INK);p(gx+d*4,my+4,CREAM);p(gx+d*4,my+5,CREAM)})},
  scalebelly(){for(let y=base-round(h*.4);y<base;y++){const e=round(W*.42*sin(cl((y-base+h*.42)/(h*.25))*PI/2));for(let x=-e;x<=e;x++)p(mid(y)+x,y,y%3===0?BONED:CREAM)}},
  backspikes(){for(const [x,n] of [[-5,3],[0,5],[5,3]])for(let j=0;j<n;j++)box(hx+x-round(j*.4),head-n+j+(x?2:1),round(j*.8)+1,1,j<2?AL:A)},
  firetail(){for(const [a,n] of [[.15,14],[.55,12],[.95,9]])for(let i=0;i<n;i++){const x=cx+W-2+i*cos(a),y=base-5-i*sin(a)+wave(1,i*.4)*i*.12,q=round(sin((i+2)/(n+1)*PI)*1.7);for(let j=-q;j<=q;j++)p(x,y+j,i>n-4?GLOW:abs(j)<q?AL:A)}},
  ninetails(){const n=cut%3+2;for(let t=0;t<n;t++){const a=-.25-t*(1.5/n);for(let i=0;i<15;i++){const q=round(sin((i+1)/16*PI)*2.6),x=cx+W*.5+i*cos(a)*1.05,y=base-5+i*sin(a)*1.05+wave(1,t+i*.2)*i*.08;for(let j=-q;j<=q;j++)p(x-j*sin(a),y+j*cos(a),i>10?CREAM:j>q-2?AD:A)}}},
  mane(){for(let j=0;j<h*.62;j++){const y=head-2+j,x=hx-edge(y)-1+round(wave(1,j*.3)*.5);box(x-(j%4<2?2:1),y,4,1,[A,AL,PINK][floor(j/3)%3])}for(let i=0;i<5;i++)box(hx-4+i,head-1+(i>2?1:0),2,3,i%2?A:AL)},
  horseface(){disc(gx,my+1,5,3,CREAM);both(d=>p(gx+d*2,my+1,BONED))},
  armour(){
   const t=head+round(h*.46),s=head+round(h*.64),b=head+round(h*.82)
   for(let x=-W;x<=W;x++){p(mid(t)+x,t,at(mid(t)+x,t)?D:0)}
   for(let y=s;y<b;y++)for(let x=-round(W*.46);x<=round(W*.46);x++)p(mid(y)+x,y,x>W*.46-2?AD:A)
   for(let x=-round(W*.7);x<=round(W*.7);x++)p(mid(b)+x,b,WOODD);box(mid(b)-1,b-1,3,3,AL)
   both(d=>{disc(mid(t+3)+d*round(W*.82),t+2,3,2,L,D)})
   const e=round(W*.6);if(guard===0){box(gx-e,fy-2,e*2+1,5,INK);for(const x of [-4,0,4])box(gx+x,fy+4,1,2,D)}
   else if(guard===1){box(gx-e,fy-2,e*2+1,5,INK);box(gx-1,fy-2,3,10,INK)}
   else if(guard===2){both(d=>disc(gx+d*gap,fy,3,3,INK));for(let y=fy+4;y<fy+7;y+=2)for(let x=-4;x<5;x+=2)p(gx+x,y,INK)}
   else{box(gx-e,fy-1,e*2+1,4,INK);box(gx,head,1,fy-head-1,AL);both(d=>box(gx+d*e-(d<0?0:1),fy+3,2,5,D))}
  },
  kabuto(){const y=head+round(h*.2);for(let x=-W-1;x<=W+1;x++)box(hx+x,y+round((abs(x)/W)**2*3),1,3,(x+60)%4===0?AD:A);both(d=>{for(let i=0;i<9;i++)box(hx+d*(2+round(sin(i/8*1.7)*6))-(d<0?1:0),y-1-i,2,2,i>6?CREAM:GLOW)});disc(hx,y-1,2,2,GLOW)},
  mempo(){const e=round(W*.5);box(gx-e,fy-2,e*2+1,5,INK);for(let y=my;y<my+5;y++)for(let x=-e+round((y-my)*.6);x<=e-round((y-my)*.6);x++)p(gx+x,y,y===my+1&&abs(x)<4?(x&1?CREAM:INK):AD);for(let y=base-round(h*.34);y<base-1;y++)for(let x=-edge(y);x<=edge(y);x++)if((y-base+60)%4===0)p(mid(y)+x,y,A)},
  eyestalks(){for(const [x,n] of [[-9,6],[-4,9],[4,9],[9,6]]){const o=round(wave(1,x));for(let j=0;j<n;j++)p(cx+x+o*j/n,base-h*.9+(abs(x)>5?4:0)-j,M);disc(cx+x+o,base-h*.9+(abs(x)>5?4:0)-n,2,2,CREAM);p(cx+x+o+(gaze[0]>0?1:gaze[0]<0?-1:0),base-h*.9+(abs(x)>5?4:0)-n,INK)}},
  ogrearms(){both(d=>{const o=round(wave(1,d)*.8),x=cx+d*(W+2),y=base-round(h*.46);for(let j=0;j<9;j++)box(x-2,y+j,5,1,j>6?M:L);disc(x+d,y+10+o,3,3,M,D)});box(mid(base)-round(W*.9),base-5,round(W*1.8)+1,3,WOOD);box(mid(base)-2,base-5,4,3,BONE)},
  furarms(){both(d=>{const up2=wild?-9:0,o=round(wave(1,d)*1.2);for(let j=0;j<11;j++){const y=gy+6+(up2?-j:j)+o;box(cx+d*(W+1+round(j*.25))-2,y,4+(j%3===0?1:0),1,j%3===2?M:L)}const y=gy+6+(up2?-11:11)+o;for(const i of [-2,0,2])box(cx+d*(W+4)+i,y,1,2,BONED)})},
  furface(){disc(gx,fy+1,round(W*.6),round(h*.17),A,AD)},
  chest(){
   const lid=head+round(h*.4),open=lid+5
   part.paint((x,j,y,c)=>y>=lid&&y<open?INK:(j%5===4?WOODD:c===L?WOOD:WOODD))
   for(const y of [head,lid-1,open,base])for(let x=-edge(y);x<=edge(y);x++)p(mid(y)+x,y,A)
   both(d=>{for(let y=head;y<=base;y++)if(y<lid||y>=open)box(mid(y)+d*(edge(y)-2)-(d<0?0:1),y,2,1,AD)})
   for(let x=-W+2;x<W-1;x+=3){box(mid(lid)+x,lid,2,2,CREAM);p(mid(lid)+x,lid+2,CREAM);if(x<W-3)box(mid(lid)+x+1,open-2,2,2,BONE)}
   for(let j=0;j<7;j++)box(mid(open)+3+round(wave(1)*j*.2),open-2+j,4,1,PINK);box(mid(open)-5,open+1,3,4,GLOW);p(mid(open)-4,open+2,INK)
  },
  shieldrim(){part.paint((x,j,y,c)=>{const e=edge(y);return abs(x)>e-2||j<2?(x<0?SL:SM):cut%3===0&&(abs(x)<2||abs(j-h*.36)<1.5&&abs(x)>gap+3)?A:cut%3===1&&(x+j)%12<5&&j>h*.5?A:cut%3===2&&x>0?(c===L?A:AD):0});for(const [x,y] of [[-W+3,head+3],[W-3,head+3],[0,base-5]])p(mid(y)+x,y,CREAM)},
  // Wooden shaft for every weapon with a head on top
  shaft(from){for(let y=from;y<=base;y++)for(let x=-2;x<=2;x++)if(at(mid(y)+x,y)&&at(mid(y)+x,y)<4)p(mid(y)+x,y,x>0?WOODD:WOOD);for(let j=0;j<4;j++)box(mid(base-8)-1,base-7-j*3,3,1,A)},
  metal(x,y,light){const g=cut>2;return light?CREAM:g?(x<0?AL:x>W*.4?AD:A):(x<0?SL:x>W*.4?SD:SM)},
  axehead(){const low=head+round(h*.5);part.paint((x,j,y)=>y<low&&(abs(x)>1||j>h*.1&&j<h*.4)?part.metal(x,y,abs(x)>W*.84):0);part.shaft(low);box(hx-1,head,3,3,WOODD);const o=round(W*.56);both(d=>{if(d<0||cut%2)gem(mid(gy)+d*(o+1),gy+1,1,AL,A)})},
  hammerhead(){const low=head+round(h*.37);part.paint((x,j,y)=>y<=low?(abs(x)>W*.72?(x<0?AL:A):abs(x)>W*.66?SD:part.metal(x,y,j<2)):0);part.shaft(low+1)},
  macespikes(){const y=head+h*.26;for(let i=0;i<10;i++){const a=i*TAU/10+.3;for(let q=0;q<4;q++)box(mid(y)+cos(a)*(W*.84+q)-(q<2?1:0),y+sin(a)*(h*.26+q)-(q<2?1:0),q<2?2:1,q<2?2:1,q>2?CREAM:SM)}},
  maceball(){const low=head+round(h*.53);part.paint((x,j,y,c)=>y<low?part.metal(x,y,j<3&&x<0):0);part.shaft(low)},
  orbhead(){const low=head+round(h*.45),y0=head+h*.27;part.paint((x,j,y,c)=>y<low&&(x/.86/W)**2+((y-y0)/(h*.25))**2<1?(x<-W*.3&&y<y0?CREAM:c===L?AL:A):0);part.shaft(low);both(d=>{for(let i=0;i<9;i++)box(mid(y0)+d*(round(W*.86*cos(i/8*1.35))+1)-(d<0?1:0),y0+round(h*.25*sin(i/8*1.35)),2,2,WOODD)});const a=TAU*u;p(mid(y0)+cos(a)*(W+2),y0+sin(a)*4,GLOW);p(mid(y0)-cos(a)*(W+2),y0-sin(a)*4,GLOW)},
  scythe(){pole(gy-8);for(let i=0;i<13;i++){const y=gy-9+round((i/12)**2*7);box(hand+1-i,y,1,max(1,round(4-i*.28)),i>9?CREAM:i%3?SL:SM)}},
  greatbow(){for(let a=-1.25;a<=1.25;a+=.06)box(hand-2+cos(a)*6,gy+3+sin(a)*13,2,1,WOOD);for(let y=gy-9;y<gy+16;y++)p(hand,y,CREAM);box(hand-5,gy+3,10,1,WOODD);box(hand+5,gy+2,2,3,SL)},
  // Weather
  rain(){for(let i=0;i<9;i++){const q=(u*2+i*.37)%1,y=base+1+q*(45-base);box(cx-11+(i*8)%23,y,1,i%3+1,WATER)}},
  storm(){for(let i=0;i<13;i++){const q=(u*4+i*.37)%1,y=base+1+q*(45-base);box(cx-12+(i*8)%25-round(q*3),y,1,i%3+2,WATER)}const f=floor(u*16);if(f===4||f===5||f===12)for(let j=0;j<13;j++){const x=(f>9?6:-5)+[0,-1,-2,-3,0,1,0,-1,-2,-3,-4,-2,-3][j];box(cx+x,base+j,j<11?2:1,1,j<4?CREAM:GLOW)}},
  snow(){for(let i=0;i<8;i++){const q=(u+i*.29)%1,x=cx-19+(i*11)%39+round(sin(q*6+i)*2),y=4+q*38;if(x<cx-W||x>cx+W||y<head-2||air&&y>base)box(x,y,i%3?1:2,i%3?1:2,CREAM)}},
  hearts(){both(d=>{const q=(u+(d>0?.5:0))%1,x=cx+d*(W+4)+round(sin(q*7)),y=gy+4-round(q*16);if(q<.85){p(x-1,y,PINK);p(x+1,y,PINK);box(x-1,y+1,3,1,PINK);p(x,y+2,PINK)}})},
  notes(){both(d=>{const q=(u+(d>0?.45:0))%1,x=cx+d*(W+5)+round(sin(q*6)),y=gy+2-round(q*14);if(q<.88){box(x,y,1,4,GLOW);box(x-1,y+3,2,2,GLOW);p(x+1,y,GLOW);p(x+2,y+1,GLOW)}})},
  fireflies(){for(let i=0;i<6;i++){const a=TAU*(u+i/6),x=cx+cos(a+i)*(W+5+i%3),y=gy+2+sin(a*1+i*2)*11;if((floor(u*16)+i*3)%8<6)box(x,y,i%2?2:1,i%2?2:1,GLOW)}},
  petals(){for(let i=0;i<5;i++){const q=(u+i*.2)%1,x=cx+[-W-5,W+4,-W-2,W+7,W+1][i]+round(sin(q*8+i)*2);box(x,head+round(q*(base-head)),2,1,i%2?PINK:A)}},
  letters(){const G1=[[2,5,7,5,5],[7,2,7,5,6],[6,5,6,5,6],[2,7,2,7,2]];for(let i=0;i<4;i++){const q=(u+i*.25)%1,x=cx+[-W-7,W+4,-W-5,W+6][i],y=base-8-round(q*22);if(q<.86)G1[i].forEach((v,j)=>{for(let z=0;z<3;z++)if(v>>(2-z)&1)p(x+z,y+j,GLOW)})}},
  numbers(){const D3=[[2,6,2,2,7],[6,1,2,4,7],[6,1,2,1,6],[7,1,2,2,2],[0,2,7,2,0],[0,7,0,7,0]];part.signs(D3)},
  bits(){part.signs([[2,5,5,5,2],[2,6,2,2,7],[2,5,5,5,2],[1,2,4,2,1],[2,6,2,2,7],[4,2,1,2,4]])},
  signs(all){for(let i=0;i<4;i++){const q=(u+i*.25)%1,x=cx+[-W-7,W+4,-W-5,W+6][i],y=base-8-round(q*22);if(q<.86)all[(i+k.seed%3)%all.length].forEach((v,j)=>{for(let z=0;z<3;z++)if(v>>(2-z)&1)p(x+z,y+j,GLOW)})}},
  oneeye(){},maw(){},
  // Two little arms with round hands. A hand that holds something reaches for it.
  arms(){both(d=>{
   let y=min(base-4,my+(stage===1?1:2)),e=0
   while(y>head+2&&(e=edge(y))<3)y--
   const holds=d>0?HELD_RIGHT.some(has):HELD_LEFT.some(has),size=stage===1?3:4,x0=mid(y)+d*(e-1)
   const raised=arms==='up'||!arms&&(mood===1||hop!=null&&hop>.13&&hop<.77)
   // How far the arm has dropped or risen at its hand, in rows.
   const drop=holds?1:arms==='flail'?round(sin(TAU*u*6+d*1.3)*4):raised?-4+round(wave(4,d)*.8):mood===2?4:3+round(wave(2,d*1.4)*.8)
   const room=d>0?G-3-x0:x0-2,n=max(2,min(size+(holds?1:0),room-1))
   for(let i=0;i<=n;i++){const q=y+round(drop*(i/n)**1.2);box(x0+d*i-(d<0?1:0),q,2,2,M);p(x0+d*i,q+2,D)}
   const x=x0+d*n-(d<0?1:0),q=y+drop;box(x,q-1,2,4,L);box(x+(d<0?-1:0),q,3,2,L);p(x+(d<0?-1:2),q+1,D);p(x,q+2,M)
  })},
 }
 for(const n of names)if(BACK.has(n))part[n]?.()
 // ---- body, row by row ----
 for(let j=0;j<=h;j++){
  const v=j/h,y=base-h+j,low=h-j
  let e=wide(v)*W;if(!has('hem')&&sp.body!=='slime')e-=low===0?2:low===1?1:0
  const f=lean(y)+(sp.body==='flame'?round(wave(2,j*.5)*(1-v)**2*2.2):0)
  e=round(e)
  if(e<0||e<2&&j<3&&!['drop','flame','hood','gem'].includes(sp.body))continue
  for(let x=-e;x<=e;x++){
   if(inside){if(within(x,v))p(cx+f+x,y,!within(x+2,v)||!within(x,v+2.4/h)?M:L);continue}
   if(has('hem')&&low<2&&floor((x+60+floor(u*12))/3)%2)continue
   p(cx+f+x,y,sp.body==='cap'&&v>.58&&v<.66?D:low===0||v>.45&&x>e-2||v>.62&&x<1-e?M:L)
  }
 }
 if(arms!=='none'&&!only.startsWith('b')&&hasArms(sp)&&prop!=='read'&&prop!=='write')part.arms()
 for(const n of names)if(!BACK.has(n))part[n]?.()
 if(stage===2&&sp.ghost&&!has('ghostears')){if(trinket===1)part.leaf();if(trinket===2)part.antenna()}
 if(has('orbit')){for(let a=0;a<PI;a+=.03)p(cx+cos(a)*(W+8),gy+4+sin(a)*4+cos(a)*3,GLOW);const a=TAU*u;gem(cx+cos(a)*(W+8),gy+4+sin(a)*4+cos(a)*3,2,CREAM,A)}
 if(showSeat&&blade)floor1()
 if(showSeat&&seat===5)ring(true)
 // ---- face ----
 const ink=sp.dark?LEFT:INK
 const happy=!wut&&(mood===1||hop!=null&&hop>.13&&hop<.77)
 if(has('oneeye')){const e=shut||bliss||mood===2;if(e)box(gx-4,fy+1,9,1,LEFT);else{disc(gx,fy,5,4,CREAM);disc(gx+gaze[0],fy+gaze[1],2,2,LEFT);p(gx+1,fy-1,CREAM)}}
 else for(const d of [-1,1]){
  const x=gx+d*gap-1,y=fy,c=d<0?LEFT:RIGHT
  if(bliss){p(x-1,y,c);box(x,y+1,2,1,c);p(x+2,y,c);if(!screen&&!visor)box(x-1+d*2,y+4,3,1,PINK)}
  else if(happy){p(x-1,y+1,c);p(x,y,c);p(x+1,y,c);p(x+2,y+1,c)}
  else if(shut||mood===2)box(x-1,y+1,4,1,c)
  else if(mood===3){box(x,y-1,2,4,c);box(x-1,y,4,2,c)}
  else if(has('skullface')){disc(x+1,y,2,2,c);p(x+1,y,AL)}
  else if(mood===4){box(x,y-2,3,3,c);if(!sp.dark)box(x-1,y-5+(d>0?-1:0),4,1,LINE)}
  else if(eye===4){box(x,y-1,3,3,c);box(x+1,y-2,1,5,c);p(x,y-1,CREAM)}
  else if(eye===5){disc(x+1,y,3,3,c);disc(x+1,y,2,2,GLOW);box(x,y-1,2,2,CREAM)}
  else if(eye===6){box(x-1,y-2,4,5,c);box(x-1,y-2,2,2,CREAM);p(x+1,y+1,AL)}
  else if(sp.look?eye===3:calm||eye===3){box(x-1,y,4,2,c);if(!sp.dark)box(x-1,y-1,4,1,LINE)}
  else if(eye===0){box(x,y-1,3,4,c);box(x+1,y-2,1,6,c)}
  else if(eye===1){box(x,y-2,3,5,c);p(x+1,y-1,sp.dark?INK:CREAM)}
  else box(x,y,2,2,c)
  // Angry: thick brows that fall towards the middle
  if(wut>1&&!shut){box(x-1,y-2,5,5,CREAM);box(x+(d<0?1:0),y-1,2,3,INK)}
  if(wut){for(let i=0;i<6;i++){const ab=d<0?i:5-i;box(x-2+i,y-5+(ab>>1)+(wut>2?1:0),1,2,INK)}}
  else if(wild&&!shut&&!mood&&!happy&&!sp.dark){p(x+(d<0?-1:2),y-4,LINE);p(x+(d<0?0:1),y-4,LINE);p(x+(d<0?1:0),y-3,LINE);p(x+(d<0?2:-1),y-3,LINE)}
 }
 if(has('maw')){box(gx-6,my,13,5,INK);for(let x=-6;x<=6;x+=3){box(gx+x,my,2,2,CREAM);if(x<6)box(gx+x+1,my+3,2,2,CREAM)}}
 else if(has('visor')||has('hollow')||has('snout')||has('skullface')||has('beard')||has('beak')||has('moustache')||has('frogmouth')||has('chest')||has('armour')||has('mempo')||mouth===6){}
 else if(wut>2&&!has('muzzle')){box(gx-3,my,7,4,INK);for(const x of [-2,0,2]){box(gx+x,my+1,1,2,CREAM)}}
 else if(hop!=null&&hop>.13&&hop<.77||talk&&floor(u*16)%2)box(gx-1,my,3,3,ink)
 else if(wut){box(gx-1,my,3,1,ink);p(gx-2,my+1,ink);p(gx+2,my+1,ink)}
 else if(has('muzzle'))box(gx-1,my+1,3,1,ink)
 else if(mood===2)box(gx,my+1,2,wave(1)>0?2:1,ink)
 else if(mouth===0||mood===1||bliss){box(gx-2,my,5,1,ink);box(gx-1,my+1,3,1,ink)}
 else if(mouth===4){box(gx,my-1,2,1,PINK);p(gx,my+1,ink);p(gx-1,my+2,ink);p(gx+1,my+2,ink)}
 else if(mouth===5){for(const x of [-2,0,2])p(gx+x,my,ink);p(gx-1,my+1,ink);p(gx+1,my+1,ink)}
 else if(mouth===1){p(gx-2,my,ink);p(gx+2,my,ink);box(gx-1,my+1,3,1,ink)}
 else if(mouth===2){box(gx-2,my,5,1,ink);if(!sp.dark){p(gx-1,my+1,CREAM);p(gx+1,my+1,CREAM)}}
 else box(gx-1,my,2,2,ink)
 // A wide O for swallowing. It covers whatever mouth or beard there is.
 if(gape>0){
  // The largest opening below the eyes that lies on what is painted there. Every body narrows differently, so it is measured.
  const under=fy+(has('oneeye')?5:3),cover=(y,a,b)=>{let n=0,on=0;for(let j=-b;j<=b;j++){const e=round(a*sqrt(1-(j/(b+.5))**2));for(let i=-e;i<=e;i++){n++;if(at(gx+i,y+j))on++}}return on/n}
  let a=2,b=1,y=my,best=-1
  find:for(let q=max(1,round(1+gape*3));q>0;q--)for(let e=max(2,q+(gape>.3?1:0));e>1;e--)for(let v=under+q;v<=min(base-q+1,under+q+3);v++)if(cover(v,e,q)>=.9){a=e;b=q;y=v;best=1;break find}
  if(best<0)for(let v=fy+1;v<=min(base,fy+6);v++){const c=cover(v,2,1);if(c>best){best=c;y=v}} // a thin handle: where it covers most
  disc(gx,y,a,b,sp.dark?LEFT:LINE);disc(gx,y,max(1,a-1),max(1,b-1),INK);if(b>2)box(gx-1,y+b-2,3,1,PINK)
 }
 // ---- what it is busy with ----
 if(prop==='read'){
  const y=base-7
  for(const d of [-1,1])for(let i=0;i<9;i++){const q=round(sin(i/8*PI*.6)*2);box(cx+d*i,y-q,1,7,CREAM);p(cx+d*i,y+7-q,A);if(i>1&&i<8)for(const l of [2,4])p(cx+d*i,y+l-q,SM)}
  box(cx,y,1,8,AD)
  const q=(u*16-10)/5;if(q>=0&&q<=1)for(let i=1;i<9;i++)box(cx+cos(PI*q)*i,y-sin(PI*q)*i*.8-1,1,6,i===8?BONED:CREAM)
 }
 if(prop==='write'){
  const y=base-5,n=floor(u*16)
  box(cx-8,y,15,7,CREAM);box(cx-8,y+7,15,1,BONED)
  for(let i=0;i<n;i++)p(cx-6+i%8*1.5,y+2+floor(i/8)*2,NIGHT)
  const x=cx-5+n%8*1.5,o=n%2
  for(let j=0;j<11;j++){const e=j<3?0:j<9?1:0;for(let i=-e;i<=e;i++)p(x+j*.6+i,y+1+floor(n/8)*2-j-o,i===0?SM:i<0?AL:A)}
 }
 if(prop==='lens'){
  const x=gx-gap+round(wave(1)*2),y=fy
  disc(x,y,5,5,SM);disc(x,y,4,4,CREAM);disc(x+gaze[0]*.5,y,1,2,INK);p(x-2,y-2,SL)
  for(let j=0;j<6;j++)box(x-4-j,y+4+j,2,2,j<1?SD:WOOD)
 }
 if(prop==='tea'){
  const x=cx+W-1,y=base-8
  box(x-3,y,7,6,A);box(x-3,y,7,1,WOODD);box(x+4,y+1,2,1,A);box(x+5,y+2,1,2,A);box(x+4,y+4,2,1,A);box(x-2,y+6,5,1,AD)
  for(let i=0;i<2;i++){const q=(u*2+i*.5)%1;for(let j=0;j<3;j++)p(x-1+i*3+round(sin(j+TAU*u)),y-2-j-round(q*3),SL)}
 }
 if(prop==='idea'){
  const y=max(5,top-10)
  disc(hx,y,3,3,GLOW);box(hx-1,y-2,1,2,CREAM);box(hx-1,y+4,3,2,SD)
  if(floor(u*16)%4<3)for(const [i,j] of [[-6,0],[6,0],[-5,-4],[5,-4],[0,-6]])p(hx+i,y+j,GLOW)
 }
 // ---- moods around the head ----
 if(bliss&&!only&&!has('hearts'))part.hearts()
 if(mood===2){const z=(u*2)%1,x=cx+W+2+round(z*6),y=head+6-round(z*9),g=z>.5?4:3;if(z<.9){box(x,y,g,1,GLOW);for(let i=0;i<g;i++)p(x+g-1-i,y+i,GLOW);box(x,y+g-1,g,1,GLOW)}}
 if(mood===3||mood===1)for(let i=0;i<4;i++){const z=(u*3+i*.27)%1,a=-PI*(.15+.23*i),d=W+4+z*7,x=cx+cos(a)*d,y=base-h/2+sin(a)*d*1.1;if(z<.75){p(x,y,GLOW);if(z>.12&&z<.45)for(const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]])p(x+i,y+j,GLOW)}}
 // Steam: small clouds that rise from the head
 if(wut>1)for(const d of [-1,1])for(let i=0;i<(wut>2?2:1);i++){const z=(u*2+i/2+(d>0?.25:0))%1,x=cx+d*(W+2+round(z*5)),y=head+5-round(z*13);if(z<.85){if(z<.25)box(x,y,2,2,CREAM);else if(z<.65){box(x-1,y,4,2,CREAM);box(x,y-1,2,4,CREAM)}else{p(x-1,y,CREAM);p(x+2,y-1,CREAM)}}}
 if(mood===4)for(let i=0;i<3;i++)if(floor(u*8)%4>i)box(cx+W+2+i*3,head+4-i*2,i===2?3:2,i===2?3:2,GLOW)
 if(stage===3&&!only){
  let y0=0;while(y0<head&&!Array.from({length:13},(_,i)=>B[y0*G+min(G-1,max(0,hx-6+i))]).some(Boolean))y0++
  const y=y0-6
  if(y>=0){box(hx-4,y,9,1,HALO);box(hx-4,y+4,9,1,HALO);for(const d of [0,1]){box(hx+(d?5:-6),y+1,2,1,HALO);box(hx+(d?5:-6),y+3,2,1,HALO);p(hx+(d?7:-7),y+2,HALO)}}
  // Two small companions: little ghosts for ghosts, lights for everybody else.
  for(const d of [-1,1]){const x=cx+d*20,y=13+d*3+round(wave(1,d)*2)
   if(sp.ghost||sp.white){box(x-1,y,3,1,L);box(x-2,y+1,5,4,L);for(const i of [0,2,4])p(x-2+i,y+5,M);p(x-1,y+2,INK);p(x+1,y+2,INK)}
   else{gem(x,y,2,AL,A);if((floor(u*8)+d)%4===0)for(const [i,j] of [[4,0],[-4,0],[0,4],[0,-4]])p(x+i,y+j,GLOW)}}
 }
 return B
}

// ---------- The secret: a small living planet on its own finer grid ----------
export const ORB=72,TURNS=32
export const orbColours=['','#0b0830','#181058','#2b1478','#5a1fd0','#0a2bb8','#1463f0','#1f9df5','#4fd8ff','#b8fbff','#ffffff','#ff4f9e','#ff9ad0','#ffe9c9','#ffe45c','#ffa25c','#ff6f8e','#b96bff','#6f7dff','#05041a','#7b2fe0']
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]
export function drawOrb(k,stage,{u=0,shut=false,gaze=[0,0],mood=0,hop=null,bliss=false}={}){
 const N=ORB,B=new Uint8Array(N*N),r=random(k.seed^77),c=N/2,up=hop==null?0:round(sin(cl(hop)*PI)*7)
 const p=(x,y,v)=>{x=round(x);y=round(y);if(x>=0&&y>=0&&x<N&&y<N)B[y*N+x]=v}
 const disc=(x,y,q,v)=>{for(let j=-q;j<=q;j++)for(let i=-q;i<=q;i++)if(i*i+j*j<=q*q+.8)p(x+i,y+j,v)}
 const R=[12,14,16][stage-1],cy=c+1-up+round(sin(TAU*u)*1),a=TAU*u
 // A window into space with a ragged, dithered rim.
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const d=hypot(x-c,y-c)/35,t=(BAYER[y%4*4+x%4]+.5)/16;if(d+t*.16<1)B[y*N+x]=y/N+t*.3>.82?3:y/N+t*.3>.5?2:1}
 for(let i=0;i<46;i++){const q=r()*TAU,d=sqrt(r())*31,tw=sin(TAU*(u*(1+i%2)+r()));if(tw>-.35)p(c+cos(q)*d,c+sin(q)*d,[20,17,11,9,13][i%5])}
 const path=t=>{const x=cos(t)*32,y=sin(t)*9,q=.66;return[c+x*cos(q)-y*sin(q),c+x*sin(q)+y*cos(q)-up*.4]}
 const ribbon=front=>{if(stage<2)return;const n=220;for(let i=n;i>=0;i--){const f=i/n,t=a-f*TAU*.86;if(sin(t)>0!==front)continue;const [x,y]=path(t),v=f<.12?14:f<.28?15:f<.46?16:f<.68?17:18,q=f<.3?1.5:f<.55?1:0;if(q>1)for(const [i,j] of [[0,0],[1,0],[0,1],[1,1],[-1,0],[0,-1]])p(x+i,y+j,v);else if(q)for(const [i,j] of [[0,0],[1,0],[0,1]])p(x+i,y+j,v);else if(f<.8||i%2)p(x,y,v)}}
 if(stage===3)for(const s of [-1,1])for(let i=0;i<40;i++){const f=r(),w=r(),x=c+s*(16+f*16)+sin(a+i)*1.2,y=c-s*(2+f*9)+(w-.5)*(9+f*9)+cos(a+i*2);if(hypot(x-c,y-c)<33)i<13?disc(x,y,i%4===0?2:1,s<0?4:5):i<16?disc(x,y,1,i<15?11:9):p(x,y,[9,8,11,10][i%4])}
 ribbon(false)
 for(let t=0;t<TAU;t+=.02)p(c+cos(t)*(R+2),cy+sin(t)*(R+2),t>.4&&t<3.4?20:4)
 // Two pointed ears grow out of the rim, so the planet reads as a creature.
 for(const s of [-1,1])for(let j=0;j<8;j++)for(let i=0;i<=j;i++)p(c+s*(R*.78-i+j*.1),cy-R*.98+j-1,i===0?12:j>4&&i>1?11:6)
 for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++){
  const edge=R*(1+.035*sin(3*Math.atan2(y,x)+a)+.025*sin(5*Math.atan2(y,x)-a*2)),d=hypot(x,y);if(d>edge)continue
  const t=(BAYER[((y+40)%4)*4+(x+40)%4]+.5)/16-.5,lat=y/R,lon=Math.asin(max(-1,min(1,x/max(1,sqrt(R*R-y*y)))))+a
  const land=sin(lon*2+lat*2.4)+.8*sin(lon*3-lat*4.1+1.3)+.5*sin(lon+lat*7)
  const shade=lat*.5+.5+t*.35
  let v=land>.55?(shade<.45?5:6):shade<.28?6:shade<.6?7:8
  if(d>edge-1.2)v=x<0&&y<0?12:y>R*.5?9:land>.55?5:7
  if(lat>.72+t*.2)v=10
  // Pink and cream clouds race around the planet.
  const band=(y0,h,o,n)=>abs(y-y0)<=h&&sin(lon*1-a*1+a*n+o)>.45+abs(y-y0)*.16
  if(band(-round(R*.28),1,0,2))v=x%3?12:10
  if(band(round(R*.56),1,2.2,1))v=x%3?13:10
  p(c+x,cy+y,v)
 }
 const ex=c+gaze[0],ey=cy+1+gaze[1],g=round(R*.42),happy=mood===1||hop!=null
 for(const s of [-1,1]){const x=ex+s*g-1
  if(bliss){for(const [i,j] of [[-1,0],[0,1],[1,1],[2,1],[3,0]])box2(x+i,ey+j)}
  else if(happy){for(const [i,j] of [[-1,1],[0,0],[1,0],[2,0],[3,1]])box2(x+i,ey+j)}
  else if(shut||mood===2)for(let i=-1;i<4;i++)p(x+i,ey+1,19)
  else{for(let j=-2;j<4;j++)for(let i=0;i<3;i++)p(x+i,ey+j,19);p(x,ey-1,10);p(x+1,ey-1,10);p(x,ey,10)}
  p(x+s*4,ey+5,11);p(x+s*4+1,ey+5,11);p(x+s*4+2,ey+5,11)}
 function box2(x,y){p(x,y,19);p(x,y+1,19)}
 if(hop!=null){for(let j=0;j<3;j++)for(let i=-1;i<2;i++)p(ex+i,ey+5+j,19)}
 else{p(ex-2,ey+5,19);p(ex+2,ey+5,19);for(let i=-1;i<2;i++)p(ex+i,ey+6,19)}
 ribbon(true)
 return B
}

// ---------- Output as SVG for cards ----------
const runs=(N,test)=>{
 let d=''
 for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(test(x,y)){const a=x;while(x<N&&test(x,y))x++;d+='M'+a+' '+y+'h'+(x-a)+'v1h'+(a-x)+'z'}
 return d
}
let count=0
const svg=(label,defs,place,body)=>'<svg class="miniSvg" viewBox="-12 -24 184 192" role="img" aria-label="'+label+'"><defs>'+defs+'</defs><g transform="'+place+'" shape-rendering="crispEdges">'+body+'</g></svg>'
const colours=B=>[...new Set(B)].filter(Boolean).sort((a,b)=>a-b)
/** Moving picture: every frame is a group, CSS shows one after another. Without CSS only the first is visible. */
export function art(k,stage,sp,label=''){
 const id='pix'+(++count),hidden=f=>f?' visibility="hidden"':''
 if(sp.secret){
  let body=''
  for(let f=0;f<TURNS;f++){const B=drawOrb(k,stage,{u:f/TURNS,shut:f===20||f===21});body+='<g class="miniFrame orbFrame"'+hidden(f)+'>'+colours(B).map(c=>'<path d="'+runs(ORB,(x,y)=>B[y*ORB+x]===c)+'" fill="'+orbColours[c]+'"/>').join('')+'</g>'}
  return svg(label,'','translate(-10 -18) scale(2.5)',body)
 }
 const wheel=k.coat==='Regenbogen',P=palette(k,sp)
 let defs='<pattern id="'+id+'l" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M0 .8h1v.2h-1z" fill="#130f1c" opacity=".13"/></pattern>',body=''
 for(let f=0;f<FRAMES;f++){
  const B=draw(k,stage,sp,{u:f/FRAMES,shut:f===11}),Q=wheel?palette(k,sp,f*360/FRAMES):P
  const solid=(x,y)=>x>=0&&y>=0&&x<G&&y<G&&B[y*G+x]>0&&B[y*G+x]!==HALO&&B[y*G+x]!==GLOW
  const s=id+'s'+f,use=(x,fill)=>'<use href="#'+s+'" x="'+x+'" fill="'+fill+'"/>'
  defs+='<path id="'+s+'" d="'+runs(G,(x,y)=>B[y*G+x]||solid(x-1,y)||solid(x+1,y)||solid(x,y-1)||solid(x,y+1))+'"/>'
  body+='<g class="miniFrame"'+hidden(f)+'>'+use(-.45,'#ff2f5f')+use(.45,'#21c7ff')+use(0,'#15121b')
   +colours(B).map(c=>'<path'+(c===LEFT||c===RIGHT?' class="mBlink"':'')+' d="'+runs(G,(x,y)=>B[y*G+x]===c)+'" fill="'+Q[c]+'"/>').join('')+use(0,'url(#'+id+'l)')+'</g>'
 }
 return svg(label,defs,'translate(-6.4 -12) scale(3.6)',body)
}

// ---------- Output on a canvas for the gallery: a tube with colour fringes and scan lines ----------
// Every target has its own three layers. WebKit copies them later than asked when the target is large:
// with shared layers the large Mini showed whichever Mini was painted last.
const tubes=new WeakMap()
export function tube(ctx,B,N,P,scale){
 let parts=tubes.get(ctx)
 if(!parts)tubes.set(ctx,parts=[0,1,2].map(()=>{const c=document.createElement('canvas');c.width=c.height=N;return c.getContext('2d')}))
 const n=N*scale,table=P.map(c=>c?rgb(c):null)
 ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,n,n);ctx.imageSmoothingEnabled=false
 parts.forEach((part,i)=>{const data=part.createImageData(N,N);for(let j=0;j<B.length;j++)if(B[j]){data.data[j*4+i]=table[B[j]][i];data.data[j*4+3]=255}part.putImageData(data,0,0)})
 ctx.globalCompositeOperation='lighter';const o=max(.6,scale*.2);[-o,0,o].forEach((x,i)=>ctx.drawImage(parts[i].canvas,x,0,n,n))
 ctx.globalCompositeOperation='source-atop';ctx.fillStyle='#00000022';for(let y=0;y<n;y+=scale)ctx.fillRect(0,y+scale-max(1,scale*.18),n,max(1,scale*.18))
 ctx.globalCompositeOperation='source-over'
}
