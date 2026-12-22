// English names for the Minis. They live apart from the general dictionary, because here "Nacht" is a coat and
// "Splitter" is a motif. Lists follow the order of the German ones, so ids and saved cards stay untouched.
import {t,lang} from '../js/i18n.js'
const english=()=>lang()==='en'
const pairs=s=>Object.fromEntries(s.trim().split('\n').flatMap(l=>l.split(', ')).map(p=>p.split('=')))

const WORDS=pairs(`
Gewöhnlich=Common, Ungewöhnlich=Uncommon, Selten=Rare, Episch=Epic, Legendär=Legendary, Mythisch=Mythic, Singularität=Singularity
sanft=gentle, ruhig=calm, wild=wild
Kirsch=Cherry, Koralle=Coral, Honig=Honey, Moos=Moss, Minze=Mint, Himmel=Sky, Nacht=Night, Flieder=Lilac, Rosenquarz=Rose Quartz, Regenbogen=Rainbow
Sonnenfinsternis=Solar Eclipse, Mondklinge=Moon Blade, Nachtgarten=Night Garden, Splitter=Shards, Dornenstern=Thorn Star, Geisterfeuer=Ghost Fire, Herzschlag=Heartbeat, Perlmutt=Mother-of-Pearl
Ursprung=Origin, Erstes Licht=First Light, Sternenpfade=Star Paths, Himmelsgarten=Sky Garden, Sonnenkrone=Sun Crown
Höhenlinien=Contours, Kristall=Crystal, Schuppen=Scales, Damast=Damask, Wellen=Waves, Halbton=Halftone, Tigerstreifen=Tiger Stripes, Spinnennetz=Spiderweb, Zellen=Cells, Strahlen=Rays
Nordlicht=Northern Lights, Glut=Embers, Saphir=Sapphire, Rubin=Ruby, Smaragd=Emerald, Schwarze Perle=Black Pearl, Sonnengold=Sun Gold, Pfirsichblüte=Peach Blossom, Tiefsee=Deep Sea, Amethyst=Amethyst, Säure=Acid
Holo=Holo, Spiegelnd=Mirror, Matt=Matte
Seelenfeuer=Soulfire, Plasmasturm=Plasma Storm, Monddämmerung=Moon Dusk, Tausend Blüten=Thousand Blossoms, Gravitationsfeld=Gravity Field, Allsehendes Auge=All-Seeing Eye, Absoluter Nullpunkt=Absolute Zero, Blutmond=Blood Moon, Arkanes Archiv=Arcane Archive, Kosmischer Nebel=Cosmic Nebula, Seelenschwarm=Soul Swarm, Zeitverzerrung=Time Warp, Lebendige Tusche=Living Ink, Prismatische Resonanz=Prismatic Resonance, Leere=Void, Sonnenfeuer=Sunfire, Schattenlegion=Shadow Legion, Runenkreis=Rune Circle, Sternenregen=Star Rain, Klingenkranz=Ring of Blades, Kristallgarten=Crystal Garden, Seifenblasen=Soap Bubbles, Glühwürmchen=Fireflies, Sonnenwinde=Solar Winds, Spiegelmond=Mirror Moon, Traumquallen=Dream Jellyfish, Geisterlaternen=Ghost Lanterns, Schwarze Federn=Black Feathers, Sternbilder=Constellations, Uralte Magie=Ancient Magic
Geduldig=Patient, Neugierig=Curious, Mutig=Brave, Wild=Wild, Schüchtern=Shy, Verspielt=Playful
Sternenmeer=Sea of Stars, Endlose Bibliothek=Endless Library, Roter Blütengrund=Red Blossom Vale, Wolkentempel=Cloud Temple, Schwerelosigkeit=Weightlessness
Pixelbrecher=Pixel Breaker, Vierte Dimension=Fourth Dimension, Traumwanderer=Dream Walker, Lebendige Zeichnung=Living Drawing, Der falsche Boss=The Fake Boss, Beobachter=Observer
Schlafen=Sleeping, Buch lesen=Reading a book, Trainieren=Training, Falter jagen=Chasing butterflies, Erschrecken=Getting startled, Aura fangen=Catching the aura, Augen zuhalten=Covering eyes, Zeiger fangen=Catching the pointer, Streicheln=Being petted, Rüstung richten=Fixing the armour, Fund zeigen=Showing a find, Notieren=Taking notes, Antwort versuchen=Trying an answer, Jubeln=Cheering, Lesebrille=Reading glasses, Trinkpause=Drink break
Aura=Aura, Fortbewegung=Movement, Körper=Body, Augen=Eyes, Spur=Trail, Satellit=Satellite, Flügel=Wings, Bodenzeichen=Ground Mark, Erscheinen=Entrance, Klang=Sound, Dimension=Dimension
Schattenreise=Shadow Travel, Papierfaltung=Paper Fold, Blitzschritt=Lightning Step, Portalreise=Portal Travel, Sternenspur=Star Trail, Pflanzenpfad=Plant Path, Tintensprung=Ink Leap, Schwarmform=Swarm Form, Wolkenritt=Cloud Ride, Zeitreise=Time Travel
Schatten=Shadow, Gold=Gold, Porzellan=Porcelain, Sternenform=Star Form, Galaxie=Galaxy, Flamme=Flame, Runen=Runes, Heterochromie=Heterochromia, Blätter=Leaves, Asche=Ash, Sterne=Stars, Eiskristalle=Ice Crystals, Schwert=Sword, Mond=Moon, Bücher=Books, Geister=Ghosts
Mechanisch=Mechanical, Himmlisch=Heavenly, Dämonisch=Demonic, Kristallin=Crystalline, Magiekreis=Magic Circle, Blumen=Flowers, Raumrisse=Rifts, Meteor=Meteor, Portal=Portal, Beschwörung=Summoning, Explosion=Explosion, Glockenspiel=Chimes, Flüstern=Whisper, Donner=Thunder, Walgesang=Whale Song
Bleistift=Pencil, Aquarell=Watercolour, Tusche=Ink, Pixel=Pixel, Neon=Neon, Konstruktion=Blueprint, Sternbild=Constellation
Funken=Sparks, Schweben=Floating, Verdichtung=Condensing, Risse=Cracks, Druckwelle=Shockwave, Verwandlung=Transformation, Ruhe=Calm
Mondfedern=Moon Feathers, Sternsplitter=Star Shards, Flammenkranz=Wreath of Flame, Blattfächer=Leaf Fan, Perlen=Pearls, Frostkamm=Frost Crest
Schutz=Protection, Heilung=Healing, Schaden=Damage
Waffe=Weapon, Tier=Animal, Fabelwesen=Mythical Being, Ritter=Knight, Monster=Monster, Lernding=Study Thing, Wunderling=Wonderling
Mondsaum=Moonhem, Nebeltau=Mistdew, Windruf=Windcall, Wellenlied=Wavesong, Lichtkeim=Lightseed, Zimtblatt=Cinnamonleaf, Funkenflug=Sparkflight, Dämmerfels=Duskrock, Kupferherz=Copperheart, Morgenrot=Morningred, Sternfall=Starfall, Schneeflug=Snowflight, Moosgrund=Mossdale
`)
/** One word or sentence around the Minis in the chosen language. */
export const m=de=>english()?WORDS[de]??t(de):de
/** A list that answers in the chosen language. The positions, and so everything that is saved, stay the same. */
export const local=list=>new Proxy(list,{get:(a,key,self)=>{const v=Reflect.get(a,key,self);return typeof v==='string'?m(v):v}})

// Species: small, grown and proud name, in the order of `miniLines`.
const CLANS={Dracheneier:'Dragon Eggs',Hasenorden:'Order of Hares',Windschlangen:'Wind Serpents',Moorvolk:'Moor Folk',Wurzelvolk:'Root Folk',Golems:'Golems',Irrlichter:'Will-o’-the-Wisps',Maskengeister:'Mask Spirits',Himmelswale:'Sky Whales',Laternen:'Lanterns',Lichtkugeln:'Light Orbs',Oger:'Ogres',Ritter:'Knights',Wildkatzen:'Wildcats',Flammendämonen:'Flame Demons',Alchemie:'Alchemy',Magier:'Mages',Totems:'Totems',Schleime:'Slimes',Spukwesen:'Spooks',Krebse:'Crabs',Urzeitechsen:'Ancient Lizards',Drachen:'Dragons','Lebende Erze':'Living Ores',Wildtiere:'Wild Beasts',Schildkröten:'Turtles',Spinnen:'Spiders',Kürbiswacht:'Pumpkin Watch',Automaten:'Automatons',Skelette:'Skeletons',
 Felsgeborene:'Rockborn',Aschenorden:'Order of Ash',Quelllinge:'Springlings',Glutgeborene:'Emberborn',Schleierwesen:'Veiled Ones',Tintenwale:'Ink Whales',Nachtwyrme:'Night Wyrms',Grabmagier:'Grave Mages',Prismenkrebse:'Prism Crabs',Röhrengeister:'Tube Ghosts','Verborgene Welten':'Hidden Worlds',Geister:'Spirits'}
const FIRST=`Flake|Fieldrunner|Moon Blade|Keeps the ears up, even when the knees are shaking.|A red scarf, a blade far too big and an oath by moonlight.
Pebble|Mossfist|The Wandering Grove|Hides behind those fists when praised.|A tiny shoot becomes a forest on the shoulders of the titan.
Soot|Nightwatch|Eclipse Prince|Drags the sword along and acts very dangerous.|The blades of fallen knights follow the black ring of the sun.
Plish|Flood Herald|Crown of Tides|Jumps into every puddle. Most of them are home-made.|In the end the little drop tames a whole river.
Tinder|Slag Core|Caldera|Gets so hot with anger that the feet leave the ground.|Plates of basalt close around a floating heart of magma.
Bud|Lantern Bough|Keeper of the Clearing|Shares the last acorn when nobody is looking.|Glowing lanterns in the branches show the lost their way.
Pale|Feather Spell|Seraph of Silence|Collects lost feathers in a hood that is far too deep.|Beneath the empty sky the little mask opens six wings.
Blot|Inktail|Oracle of the Deep|Stubbornly writes in the air with the tip of the tail.|A wandering starry sky glows beneath the fins.
Shard|Sicklewing|Azure Dragon|Growls at its own shadow. The shadow growls back.|Crystals grow along the horns and form a second pair of wings.
Grump|Bone Pupil|Violet Regent|Keeps cursing that hat by accident.|Will-o’-the-wisps and a staff of cracked amethyst serve the mage.
Nip|Crystal Claw|Reef Breaker|Keeps the claws up until somebody gives in.|The first shards grow together into a shell of prisms.
Crumble|Thornlight|Harvest Fright|Gets a fright from that very own giggle.|The lantern burns brighter when autumn blows through the coat.`
const TRACKS=`Shimmer|Prism Shell|Keeper of the Clutch
Sage|Rune Runner|Abbot of Dawn
Malt|Castle Guard|Ivory Knight
Surge|Coral Wind|Serpent of the East
Musty|Moor Raider|King of the Crypt
Acorn|Leafcloak|Grove Lantern
Crumb|Stonehand|Amber Giant
Slate|Scarfbearer|Blade of the Gorge
Dusk|Tailed Hare|Starleap
Rime|Frost Spear|North Wind
Hook|Ember Viper|Thorn Hydra
Fir|Mountain Stride|Cloud Pass
Reef|Bone Sailer|Mask Whale
Quill|Inkfin|Orca of Script
Wick|Floating Light|Eye of the Swamp
Chub|Rollbelly|Silk Swarm
Puff|Cloudfin|Baleen of the Stars
Chunk|Cook of the Horde|Ogre Prince
Helm|Axe Knight|Breaker of Gates
Lentil|Taillight|Cyclops Cat
Sulphur|Glowspear|Hell Guard
Hiss|Pressure Ghost|Mist Reactor
Hex|Skull Hat|Necromancer
Hem|Pathmage|Master of Distances
Flicker|Soul Caller|Fire Warden
Tomtom|Feather Grimace|Voice of the Volcano
Clink|Frost Blade|Ice Guard
Fluff|Cirrus|Cloud Weaver
Dot|Sun Core|Six Arms of Ember
Etch|Poison Giant|Plaguebringer
Stump|Barkleg|Rootwalker
Bast|Branch Antler|Stag of the Forest
Gummy|Porter|King of Travels
Drip|River Ghost|Spring Horn
Splash|Acid Surge|Lime Flood
Glibber|Pond Keeper|Moor Crown
Jelly|Court Slime|Sea Spray Emperor
Patch|Seam Ghost|Tailor of the Night
Glimmer|Lilac Spark|Comet Tail
Wispy|Bluefire|Coldstar
Bite|Flutterbat|Black Moon
Sparklet|Emberfoot|Dance of the Forge
Clack|Blueclaw|King of the Surf
Gulp|Glasswarden|Elixir Ghost
Puddle|Brook Runner|Lake of Glass
Blaze|Sun Lance|Star Smith
Lichen|Moss Giant|Rock of Rest
Bark|Timberwork|Forest Machine
Adder|Jade Shell|Green Abyss
Nub|Splinter Ghost|Shard Angel
Pull|Void Fist|Violet Abyss
Melt|Magma Claw|Heart of the Mountain
Thunder|Lightning Ghost|Stormmaw
Crunch|Bonestep|Ashjaw
Candy|Light Ear|Aurora Swarm
Rampart|Red Spear|Bastion
Blotling|Sneaker|Master Thief
Scree|Pebble Paw|Spark Lynx
Split|Ash Soul|Night Dragon
Sapphire|Shadow Wing|Rune Dragon
Geode|Amethyst|Heart of the Mine
Meow|Velvet Jelly|Sunpaw
Glow|Fireball|Sunset
Poldi|Floating Stone|Sun Rock
Spook|Grave Light|Guardian of the Crypt
Night|Glowcrest|Mountain Wyrm
Nut|Helmbearer|River Otter
Maple|Autumn Guard|Tower of Leaves
Munch|Hungry Maw|Gullet of the Deep
Pearl|Opal Shell|Isle of Gems
Gravel|Ore Slime|Basalt King
Needle|Poison Web|Thorn Spider
Cube|Ice Block|Glacier Fist
Paw|Moss Lynx|Forest Opal
Silk|Ruby Weaver|Scarlet Widow
Blue|Crystal Ghost|Floating Palace
Curl|Ore Buck|Mountain Ram
Stalk|Lantern Bearer|Autumn Night
Pixel|Courier|Archive Automaton
Frosty|Mask Light|Blue Silence
Tin|Halberd|Prince of the Guard
Beard|Sage|Keeper of the Seals
Crease|Wandering Hat|The Long Brim
Heart|Cross Guard|Shield of the Rose
Dent|Dark Helm|Gate of Night
Knuckle|Swordbearer|Ivory Blade
Tiny|Broadsword|The Last Blade
Grumble|Crestback|Rockbreaker
Growl|Coast Lizard|Tidebreaker
Flare|Ember Cloak|Flame Prince
Mud|Hornbog|Deep Moor
Blub|Soap Moon|Floating Lake`.split('\n')
const GHOSTS=`Eggling|Shell Spook|The Last Yolk|Wobbles as soon as somebody thinks of breakfast.
Dropling|Rain Spook|Flood in the Mist|Leaves no puddles, only cold socks.
Boxling|Glitcher|Lord of the Tube|Lives in the static between two channels.
Shroomling|Spore Spook|Hat King|Lifts the hat at night and gets a fright.
Spookling|Sheet Ghost|The Old Bonnet|Claims there is nothing under the sheet. True.
Pearling|Cellar Ghost|Midnight Pear|Rolls aside first at every question.
Earling|Eavesdropper|Ear of the Night|Hears it when you only guessed an answer.
Flickerling|Cold Light|The Silent Flame|Glows brighter as soon as the room goes quiet.`.split('\n')
const SECRET=['Spark Core','Ring World','Heart of the Galaxy','Hums softly when nobody is looking.','A small planet with ears. A band of light circles it.']
const SPECIES=[...FIRST.split('\n').map(s=>s.split('|')),
 ...TRACKS.map(s=>{const n=s.split('|');return[...n,n[0]+' grows through '+n[1]+' into the third form, “'+n[2]+'”.','']}),
 ...GHOSTS.map(s=>[...s.split('|'),'A white ghost made of single pixels. The colours drift apart at the edges.']),
 SECRET,['Little Spirit','Spirit','Spirit Being','','']]
export const speciesCount=SPECIES.length
/** The line of a species in the chosen language: names, family, role, colours, two sentences. */
export function speciesLine(i,de){
 const en=english()&&SPECIES[i]
 if(!en)return de
 return[en[0],en[1],en[2],CLANS[de[3]]??de[3],m(de[4]),de[5],de[6],de[7],en[3],en[4]||de[9].replace(/^Motiv (\S+) · (.+)$/,(_,pin,clan)=>'Motif '+pin+' · '+(CLANS[clan]??clan))]
}

// Bred spirits: the same parts of a name, put together the English way.
export const BODIES=Object.fromEntries(`axe Hatchet|Axe, hammer Little Hammer|Hammer, mace Macelet|Morning Star, scepter Wandlet|Sceptre, shield Shieldling|Shield, fox Fox Cub|Fox, cat Kitten|Cat, bear Bear Cub|Bear, owl Owlet|Owl, frog Froglet|Frog, penguin Pengling|Penguin, deer Fawn|Stag, dragon Drakeling|Dragon, phoenix Spark Chick|Phoenix, unicorn Foal|Unicorn, griffin Griffling|Griffin, knight Squire|Knight, samurai Little Squire|Samurai, gazer Gazeling|Gazer, mimic Chestling|Chest Mimic, ogre Roughling|Ogre, yeti Shaggy|Yeti, spider Spiderling|Spider, imp Little Devil|Demon, reaper Scytheling|Reaper, hare Bunny|Hare, golem Stumpling|Golem, cloud Cloudlet|Cloud, blade Little Dagger|Blade, star Starlet|Star, heart Little Heart|Heart, moon Moonlet|Moon, cactus Prickles|Cactus, jelly Jellylet|Jellyfish, chick Chick|Bird, cup Little Cup|Cup, book Booklet|Tome, pencil Stubby|Pencil, inkwell Blotlet|Inkwell, bulb Glimmerlet|Light Bulb, globe Globelet|Globe, hourglass Grainlet|Hourglass, candle Little Light|Candle, onigiri Riceling|Rice Ball, acorn Acornling|Acorn, snail Snaillet|Snail, teru Weatherling|Weather Spirit, daruma Luckling|Daruma, egg Hatchling|Egg, drop Droplet|Drop, box Boxling|Cube, cap Shroomling|Mushroom, sheet Spookling|Spook, pear Pearling|Pear, round Roundling|Kobold, flame Flamelet|Flame, ball Orblet|Orb, slime Slimelet|Slime, whale Whalelet|Whale, gem Shardling|Crystal, trunk Stumplet|Tree Stump, hood Hoodling|Hood, snake Snakelet|Snake, skull Bonelet|Skull`.split(', ').map(s=>{const i=s.indexOf(' ');return[s.slice(0,i),s.slice(i+1).split('|')]}))
const FEATURE=pairs(`storm=Lightning, starskin=Star, crown=Crown, fire=Fire, lure=Glow, unihorn=Unicorn, antlers=Antler, butterfly=Butterfly, beewings=Bee, batwings=Night, leafwings=Leaf, wings=Winged, snailshell=Snail, balloon=Balloon, quills=Hedgehog, orbit=Planet, shards=Shard, rays=Sun, mushcap=Mushroom, flower=Flower, wreath=Wreath, cherry=Cherry, mortar=Scholar, hat=Magic, nightcap=Slumber, partyhat=Party, propeller=Propeller, headphones=Sound, pine=Fir, candles=Candle, foxtail=Fox, ninetails=Ghost, firetail=Ember, scythe=Scythe, greatbow=Bow, sword=Sword, axe=Axe, spear=Spear, club=Club, cape=Cloak, plume=Plume, horns=Horn, ramhorns=Ram, spikes=Spike, tabby=Tiger, cattail=Cat, devtail=Devil, umbrella=Umbrella, quill=Quill, openbook=Reading, starwand=Wish, lamp=Lantern, trident=Trident, shield=Shield, honey=Honey, lava=Lava, ice=Ice, moss=Moss, heartmark=Heart, sprinkles=Sprinkle, glasses=Spectacle, eyepatch=Pirate, bandit=Bandit, moustache=Moustache, oneeye=Cyclops, snow=Snow, rain=Rain, hearts=Heart, notes=Song, fireflies=Glimmer, letters=Letter, bubbles=Bubble, embers=Spark, petals=Blossom, bow=Ribbon, scarf=Scarf`)
export const featureWords=Object.keys(FEATURE)
export const LANDS={
 wald:['Forest Spirits','of the Deep Forest','Moss'],himmel:['Children of the Sky','of the High Sky','Cloud'],glut:['Ember Beings','of the Ember Core','Ember'],
 meer:['Tide Folk','of the Deep Sea','Wave'],winter:['Frost Spirits','of the Silent Glacier','Frost'],schmiede:['Blade Spirits','of the Old Forge','Steel'],
 naschwerk:['Sweet Kobolds','of the Sugar Parlour','Sugar'],nacht:['Night Revellers','of the Deep Night','Shadow'],garten:['Garden Folk','of the Morning Garden','Blossom'],
 studierstube:['Book Gnomes','of the Great Library','Ink'],schrein:['Shrine Spirits','of the Silent Shrine','Lucky'],
}
const STEEL=['Steel','Light','Thorn','Rose','Wave','Flame']
const firstWord=(parts,body)=>parts.map(p=>FEATURE[p]).find(w=>w&&!body.toLowerCase().includes(w.toLowerCase().slice(0,4)))
/** The English twin of `lineOf` in genes.js. */
export function bredLine(g,de){
 if(!english())return de
 const [small,big]=BODIES[g.body],[clan,of,word]=LANDS[g.world],sword=g.body==='blade'&&STEEL[g.cut]
 const young=sword||firstWord([g.skin,g.ears,g.tail,g.face,...(g.body==='cloud'?[g.air]:[])],small)
 const grown=sword||firstWord([g.body==='cloud'&&g.mad?'storm':'',g.top,g.hand,g.skin,g.air,g.tail,g.face],big)||word
 const proud=firstWord([g.back],big)||grown
 return[young?young+' '+small:small,grown+' '+big,proud+' '+big+' '+of,g.white?'White Edition':clan,m(de[4]),de[5],de[6]]
}
