import {t as _t} from '../js/i18n.js'
import {art,species,ghostLines} from './pixel.js'
import {build,lineOf} from './genes.js'
import {local,bredLine,speciesLine} from './namen.js'
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const pick=(r,a)=>a[Math.floor(r()*a.length)]

// ---------- Tabellen (nur anhängen!) ----------
const GESTALT_NAME={}
const SELTEN_NAME=local({gewoehnlich:'Gewöhnlich',selten:'Selten',legendaer:'Legendär'})
function koerper(seed){
 const r=rng(seed)
 const werte={geduld:1+Math.floor(r()*10),neugier:1+Math.floor(r()*10),mut:1+Math.floor(r()*10),wildheit:1+Math.floor(r()*10)}
 return {seed,werte,temperament:werte.wildheit>=7?'wild':werte.wildheit<=3?'sanft':'ruhig',seltenheit:ranks[0]}
}

const zeichne=(k,stage=1)=>art(k,stage,figure(k),label(k,stage))
const SPRUECHE={
 tag:{geduld:['Schön, dass du da bist. Kein Stress heute.'],neugier:['Da bist du! Was lernen wir heute?'],mut:['Los geht\'s, ich bin bereit!'],wildheit:['Endlich. Die Karten haben lange genug geschlafen.']},
 faellig:{geduld:['{n} Karten warten. Eine nach der anderen.'],neugier:['{n} Karten sind fällig. Ich bin gespannt auf die schweren.'],mut:['{n} fällige Karten. Die schaffen wir.'],wildheit:['{n} Karten trauen sich, fällig zu sein? Auf sie!']},
 gut:{geduld:['Ruhig und sicher. Sehr gut.'],neugier:['Oh, das saß! Was kommt als Nächstes?'],mut:['Ha! Volltreffer.'],wildheit:['Zerlegt. Nächste!']},
 schwer:{geduld:['Schwere Runde. Morgen sitzt es besser.'],neugier:['Interessant, welche hat dich erwischt?'],mut:['Zäh heute. Wir kommen wieder.'],wildheit:['Grrr. Die Karte merk ich mir.']},
 serie:{geduld:['{n} Tage am Stück. Das wächst.'],neugier:['{n} Tage in Folge! Wie weit geht das?'],mut:['{n} Tage Serie. Nicht aufhören!'],wildheit:['{n} Tage. Keiner hält uns auf.']},
 stufe:{geduld:['Eine Stufe höher, ganz in Ruhe verdient.'],neugier:['Neue Stufe! Was schaltet die frei?'],mut:['STUFE HOCH!'],wildheit:['STÄRKER. Mehr Karten!']}
}
const PAUSE_MS=4*60*1000
function stimme(k,ereignis,{jetzt,zuletzt,tippt,n=0}){
 if(tippt||jetzt-zuletzt<PAUSE_MS)return null
 const top=Object.entries(k.werte).sort((a,b)=>b[1]-a[1])[0][0]
 return _t(pick(rng(k.seed^jetzt),SPRUECHE[ereignis][top]),{n})
}

export {koerper,zeichne,stimme,GESTALT_NAME,SELTEN_NAME}
export function trait(k){return k.trait||['speed','reach','xp'][k.seed%3]}
export const ranks=['gewoehnlich','ungewoehnlich','selten','episch','legendaer','mythisch','singular']
export const chances=[55000,27000,12000,5000,900,99,1]
export const hues=['#cbdad6','#8add97','#6ec9ff','#ba98ff','#ffbf65','#ff738b','#86f9ff']
Object.assign(SELTEN_NAME,{ungewoehnlich:'Ungewöhnlich',episch:'Episch',mythisch:'Mythisch',singular:'Singularität'})
export function rollRank(r=Math.random){
 let n=Math.floor(r()*100000)
 for(let i=0;i<7;i++)if((n-=chances[i])<0)return i
 return 6
}
// Minis · Spur 01–92. Reihenfolge ist Teil der gespeicherten IDs.
export const tracks=`53273 egg prisma 8146ba 74ffcc Schillerei|Prismenschale|Hüter des Geleges
53142 bunny staff fff1cf c54743 Salbei|Runenläufer|Abt der Morgenröte
53134 bunny sword ddd4b8 eeb75d Malz|Burgwache|Ritter von Elfenbein
53117 snake tide 27a8ae f99545 Woge|Korallenwind|Wasserschlange des Ostens
53102 goblin bones 7d9863 ede19f Moder|Moorplünderer|König der Gruft
53096 tree lantern b67b47 ffbe46 Eichel|Laubmantel|Hainlaterne
53089 stone nugget a87952 ffea8e Brösel|Steinhand|Bernsteinriese
53087 stone sword 787078 ed7c32 Schiefer|Schalträger|Klinge der Klamm
53084 wisp hare 30284e c8c7ff Dämmer|Schweifhase|Sternensprung
53081 hood frost 788cce 85faff Reif|Frostspeer|Nordwind
53073 snake thorn 393950 ff762d Haken|Glutnatter|Dornenhydra
53070 stone pine 345da0 6ae9fc Tanne|Bergschritt|Wolkenpass
53069 whale skull 516688 f4dba3 Riff|Knochensegler|Maskenwal
53067 whale ink 273148 78dddb Feder|Tintenflosse|Orca der Schrift
53064 lantern green 504231 cafa45 Docht|Schwebelicht|Auge des Sumpfes
53063 orb pig 945982 ffbaa5 Pummel|Kullerbauch|Seidenschwarm
53059 whale cloud 293865 fdd98c Puff|Wolkenflosse|Bartwal der Sterne
53056 ogre tusk 78a586 e8c37a Brocken|Koch der Horde|Ogerfürst
53054 knight axe 99a3b2 c69960 Helm|Axtritter|Brecher der Tore
53052 cat eye 37265d ffcd8a Linsen|Schweiflicht|Zyklopenkatze
53042 imp spear 343143 bded43 Schwefel|Glimmspeer|Höllenwache
53040 jar gas 67924f 66ffe3 Zisch|Druckgeist|Nebelreaktor
53038 mage skull 723f91 ff66cb Fluch|Schädelhut|Nekromant
53034 mage brim 72a5b6 e7ab59 Saum|Wegzauberer|Meister der Fernen
53031 imp soul 444359 99e848 Zünglein|Seelenrufer|Feuervogt
53030 mask plume a54e36 ffcb64 Tamtam|Federfratze|Stimme des Vulkans
53025 knight frost 366d9b 5af8ff Klirr|Frostklinge|Eiswache
53022 mage cloud b94246 fdd785 Flaum|Zirrus|Wolkenweber
53018 stone sun 483853 ffaa35 Punkt|Sonnenkern|Sechsarm der Glut
53017 stone toxic 404346 b3ed27 Ätz|Giftriese|Pestbringer
53016 tree stump 9d5337 91c54e Stumpf|Rindenbein|Wurzelwanderer
53013 tree antler 93563e 74be87 Bast|Astgeweih|Hirsch des Waldes
52997 slime pack 9a5cc8 ecbc78 Gummi|Gepäckträger|Reisekönig
52994 slime horn 24cadd d3ffff Tropf|Flussgeist|Quellenhorn
52992 slime splash a8da29 ffff82 Spritz|Säurewoge|Limettenflut
52990 slime swamp 69a64e d4f782 Glibber|Teichwächter|Moorkrone
52981 slime crown 309790 ffc552 Gelee|Hofschleim|Gischtkaiser
52978 ghost stitch ffe5d6 7275fa Flicken|Nahtgeist|Schneider der Nacht
52977 wisp violet a454c9 f7c6ff Flimmer|Lila Funke|Kometenschweif
52975 wisp ice 298cdc 66faff Irrli|Blaufeuer|Kaltstern
52974 orb bat 30294c f9b950 Biss|Flattermaul|Schwarzmond
52971 wisp feet ec4923 ffbb33 Fünkchen|Glutfuß|Tanz der Esse
52967 crab wave 254261 24cafd Klack|Blauschere|König der Brandung
52921 jar cork 408782 f1ad65 Schluck|Glaswächter|Elixiergeist
52919 slime pool 438fd3 a8faff Pfütze|Bachläufer|See aus Glas
52915 knight solar 40374c ffab27 Brand|Sonnenlanze|Sternenschmied
52914 stone moss 898372 95b95c Flechte|Moosriese|Fels der Ruhe
52913 tree timber b66939 9fc856 Borke|Holzwerk|Forstmaschine
52909 lizard jade 344347 40ef9d Natter|Jadepanzer|Grüner Abgrund
52908 wisp shard 233654 53edff Zipfel|Splittergeist|Scherbenengel
52907 stone void 332d52 a456ff Sog|Leerefaust|Violetter Abgrund
52906 stone magma 4a3b36 ff7c24 Schmelz|Magmaklaue|Kern des Berges
52905 wisp storm 302452 79baff Donner|Blitzgeist|Sturmmaul
52903 lizard bone 47404a ff9047 Knirsch|Knochenschritt|Aschenkiefer
52896 orb ear f07ab9 fff388 Bonbon|Lichtohr|Auroraschwarm
52889 knight red b54340 f6c897 Schanze|Rotspeer|Bastion
52887 slime rogue 55bd65 e453c6 Klecksling|Schleicher|Meisterdieb
52886 cat gravel b68768 65dcff Geröll|Kieselpfote|Funkenluchs
52885 snake ash 293142 6ceaff Splitz|Aschenseele|Nachtdrache
52883 dragon wing 323864 5fcdff Saphir|Schattenschwinge|Runendrache
52882 crystal cluster 614395 cfa3ff Druse|Amethyst|Herz der Mine
52878 slime cat cc4b85 ffc459 Miau|Samtgelee|Sonnenpfote
52877 wisp coal 982439 ffbd24 Glimm|Feuerkugel|Abendrot
52872 stone float 827371 ffa63a Poldi|Schwebestein|Sonnenfels
52871 ghost grave b9bcd6 7cdfff Spuk|Grablicht|Wächter der Krypta
52832 dragon cub 223859 56e7fb Nacht|Leuchtkamm|Bergwyrm
52830 beast otter c19062 6c7788 Nuss|Helmträger|Flussotter
52828 tree autumn 657484 e76839 Ahorn|Herbstwache|Turm der Blätter
52827 beast maw efe6c7 45344a Mampf|Hungermaul|Schlund der Tiefe
52826 turtle gem 3aafbb d153e3 Perle|Opalpanzer|Insel der Edelsteine
52825 slime rock 383044 f7c560 Kies|Erzschleim|Basaltkönig
52824 spider venom 718b31 9ae51c Nadel|Giftnetz|Dornenspinne
52821 stone cube 8b86bd 9cefff Würfel|Eisblock|Gletscherfaust
52820 cat moss 6e6464 cc8afb Pfote|Moosluchs|Waldopal
52819 spider ruby 462d50 f32b57 Seide|Rubinweber|Scharlachwitwe
52817 crystal orbit 2367ad 58edff Blau|Kristallgeist|Schwebepalast
52815 beast ram 674950 61dedc Locke|Erzbock|Bergwidder
52806 pumpkin hood d66c32 ed4333 Halm|Laternenträger|Herbstnacht
52804 bot box dbe3dc 66edff Pixel|Kurier|Archivautomat
52802 hood bone 203956 77e3ff Fröstli|Maskenlicht|Blaue Stille
52801 knight plume 7176a3 e34659 Zinn|Hellebarde|Fürst der Garde
52798 mage beard 3d5482 ead3aa Bart|Weiser|Hüter der Siegel
52797 mage patch 963f48 eabe55 Falte|Wanderhut|Die lange Krempe
52790 knight shield e0d7c6 c43441 Herz|Kreuzwache|Schild der Rose
52781 knight dark 483453 b873ec Delle|Dunkelhelm|Tor der Nacht
52779 bones sword ebe1c8 80bdcf Knöchel|Schwertträger|Elfenbeinklinge
52778 knight giant 989995 e3ce96 Winz|Breitschwert|Die letzte Klinge
52769 lizard ridge 465663 a279e2 Brumm|Kammrücken|Felsenbrecher
52764 lizard sea 295368 ffcc4b Grummel|Küstenechse|Gezeitenbrecher
52758 wisp cape e65a24 ffd147 Lohe|Glutmantel|Flammenprinz
52751 slime imp 82aa5b 754090 Matsch|Hornsumpf|Tiefenmoor
52750 orb clear 55cbbd d4ffbb Blubb|Seifenmond|Schwebende See`.split('\n').map(s=>{
 const [pin,kind,tag,col,accent,...name]=s.split(' ')
 return {pin,kind,tag,col:'#'+col,accent:'#'+accent,names:name.join(' ').split('|')}
})
const clans={egg:'Dracheneier',bunny:'Hasenorden',snake:'Windschlangen',goblin:'Moorvolk',tree:'Wurzelvolk',stone:'Golems',wisp:'Irrlichter',hood:'Maskengeister',whale:'Himmelswale',lantern:'Laternen',orb:'Lichtkugeln',ogre:'Oger',knight:'Ritter',cat:'Wildkatzen',imp:'Flammendämonen',jar:'Alchemie',mage:'Magier',mask:'Totems',slime:'Schleime',ghost:'Spukwesen',crab:'Krebse',lizard:'Urzeitechsen',dragon:'Drachen',crystal:'Lebende Erze',beast:'Wildtiere',turtle:'Schildkröten',spider:'Spinnen',pumpkin:'Kürbiswacht',bot:'Automaten',bones:'Skelette'}
function expandLines(lines){
 for(const {kind,names,col,accent,pin} of tracks){
 const role='stone knight turtle bot tree mask egg crab'.split(' ').includes(kind)?'Schutz':'whale slime lantern jar orb bunny hood'.split(' ').includes(kind)?'Heilung':'Schaden'
 lines.push([...names,clans[kind],role,col,accent,accent,names[0]+' wächst über '+names[1]+' zur dritten Form „'+names[2]+'“.','Motiv '+pin+' · '+clans[kind]])
 }
}
export const miniLines=[
 ['Flocke','Feldläufer','Mondklinge','Hasenorden','Schutz','#efac78','#fff8dd','#bd4845','Behält die Ohren oben, auch wenn die Knie zittern.','Ein roter Schal, eine viel zu große Klinge und ein Eid bei Mondlicht.'],
 ['Kiesel','Moosfaust','Der wandernde Hain','Felsgeborene','Schutz','#aa8155','#ffe098','#94ca60','Versteckt bei Lob das Gesicht hinter den Fäusten.','Aus einem winzigen Trieb wird ein Wald auf den Schultern des Titanen.'],
 ['Ruß','Nachtwache','Eklipsenfürst','Aschenorden','Schaden','#36405b','#a1bfff','#789def','Schleift sein Schwert hinter sich her und tut sehr gefährlich.','Die Klingen gefallener Ritter folgen dem schwarzen Sonnenring.'],
 ['Plitsch','Flutbote','Gezeitenkrone','Quelllinge','Heilung','#28b7c7','#b8fff6','#48eee1','Springt in jede Pfütze. Die meisten hat es selbst gemacht.','Der kleine Tropfen bändigt schließlich einen ganzen Fluss.'],
 ['Zunder','Schlackenkern','Caldera','Glutgeborene','Schaden','#c43923','#fff191','#ff8a34','Wird vor Wut so heiß, dass die Füße den Boden verlassen.','Basaltplatten schließen sich um ein schwebendes Herz aus Magma.'],
 ['Knosp','Laternenast','Hüter der Lichtung','Wurzelvolk','Heilung','#926338','#ffcd69','#adc854','Teilt seine letzte Eichel, wenn niemand hinsieht.','Leuchtende Laternen weisen Verirrten den Weg durch das Geäst.'],
 ['Fahl','Federbann','Seraph der Stille','Schleierwesen','Heilung','#407385','#fff6cb','#72e9db','Sammelt verlorene Federn in einer viel zu tiefen Kapuze.','Unter dem leeren Himmel öffnet die kleine Maske sechs Flügel.'],
 ['Klecks','Tintenschweif','Orakel der Tiefe','Tintenwale','Heilung','#243556','#c4f6fe','#52bcdc','Schreibt trotzig mit der Schwanzspitze in die Luft.','Ein wandernder Sternenhimmel leuchtet unter den Flossen.'],
 ['Splitter','Sichelflügel','Azurdrache','Nachtwyrme','Schaden','#394076','#8cfbfc','#499dd9','Knurrt den eigenen Schatten an. Der knurrt zurück.','Kristalle wachsen entlang der Hörner und bilden ein zweites Flügelpaar.'],
 ['Motz','Knochenschüler','Violetter Regent','Grabmagier','Schaden','#673877','#ffd6ab','#e575de','Verflucht aus Versehen ständig den eigenen Hut.','Irrlichter und ein Stab aus geborstenem Amethyst dienen dem Magier.'],
 ['Zwick','Kristallschere','Riffbrecher','Prismenkrebse','Schutz','#384477','#83efff','#8186f6','Hält die Scheren hoch, bis jemand klein beigibt.','Die ersten Splitter wachsen zu einem Panzer aus Prismen zusammen.'],
 ['Mürb','Dornlicht','Ernteschreck','Kürbiswacht','Schaden','#c9582b','#fff791','#ffb742','Erschreckt sich selbst mit seinem eigenen Kichern.','Die Laterne brennt heller, wenn der Herbst durch den Mantel fährt.']
]
expandLines(miniLines)
// New species are only ever appended, because the index is stored with each card.
miniLines.push(...ghostLines)
/** Species that can simply be drawn. The secret behind them has its own odds. */
export const COMMON=miniLines.length
export const SECRET=COMMON
miniLines.push(['Funkenkern','Ringwelt','Herz der Galaxie','Verborgene Welten','Schutz','#4fd8ff','#ff9ad0','#ffe45c','Summt leise, wenn niemand hinsieht.','Ein kleiner Planet mit Ohren. Um ihn kreist ein Band aus Licht.'])
/** Behind the secret: spirits from the kit. What they look like is written in `genes` on their card. */
export const BRED=miniLines.length
miniLines.push(['Geistlein','Geist','Geisterwesen','Geister','Heilung','#f4ede0','#f2a98f','#ffffff','',''])
miniLines.forEach((v,i)=>GESTALT_NAME['mini'+i]=v[3])
export function miniPet(i,seed,mood){
 const k=koerper(seed),a=miniLines[i]
 Object.assign(k,{name:a[0],gestalt:'mini'+i,farbe:a[5],akzent:a[6],hut:'ohne',wesen:a[8],trait:['reach','speed','xp'][['Schutz','Heilung','Schaden'].indexOf(a[4])]})
 const shift=((seed>>>1)%25)-12
 k.farbe='#'+[1,3,5].map((n,j)=>Math.max(0,Math.min(255,parseInt(a[5].slice(n,n+2),16)+[shift,-shift,shift*2][j])).toString(16).padStart(2,'0')).join('')
 if(mood!=null){k.temperament=['sanft','ruhig','wild'][mood];k.werte.wildheit=[2,5,9][mood]}
 return k
}
/** Coats: the colour a Mini is born with. Without one it wears the colours of its species. */
export const coats={Kirsch:['#e0506a','#ffd0c2'],Koralle:['#ff8f6b','#ffe3a0'],Honig:['#f0b53c','#fff0b0'],Moos:['#7fb858','#e5f59a'],Minze:['#5fd6ae','#d8fff0'],Himmel:['#5fb4f0','#e0f6ff'],Nacht:['#5257ad','#ffe07a'],Flieder:['#a98be8','#ffd0f4'],Rosenquarz:['#f59ac0','#fff0d8'],Regenbogen:['#ff7f8a','#ffe07a']}
/** Two in five stay natural, one in fifty changes through all colours. The draw never hints at the rank. */
export function coatRoll(seed){
 const r=rng(seed^0x2f6b1c),x=r(),names=Object.keys(coats)
 return x<.4?'':x<.98?names[Math.floor(r()*(names.length-1))]:names.at(-1)
}
/** Everything the drawing needs to know about a card. */
export const figure=k=>k.genes?build(k.genes):species(+k.gestalt.slice(4),tracks)
/** Three names by stage, family, role and colours. */
export const line=k=>k.genes?bredLine(k.genes,lineOf(k.genes)):speciesLine(+k.gestalt.slice(4),miniLines[+k.gestalt.slice(4)])
export const label=(k,stage)=>line(k)[stage-1]
