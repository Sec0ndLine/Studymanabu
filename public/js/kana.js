import {lang} from './i18n.js'
const chars='あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'
const sounds='a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n'.split(' ')
const hints=`Ein Akrobat hält mit dem Querbalken die Balance im Reifen.
Zwei schmale Beine laufen im Gleichschritt wie zwei i.
Ein Uhu mit einer kleinen Feder über dem Kopf.
Ein Esel mit kurzem Ohr und langem Schwung im Schwanz.
Ein Opa angelt im Teich. Rechts hüpft ein Fisch.
Ein Kanu mit Paddel links und einem Spritzer rechts.
Ein Kiefernzweig mit zwei Querästen und gebogener Wurzel.
Ein Kuckuck öffnet seinen Schnabel nach rechts.
Eine Kerze links neben einem Kreuz mit langem Fuß.
Zwei Kofferhälften, zwischen denen noch Luft ist.
Eine Säge mit einem Quergriff. Bei き sind es zwei.
Eine Schischanze führt hinunter und rechts wieder hoch.
Ein Sushi am Spieß hängt unter der langen Theke.
Zwei Sesselbeine an einer langen Tischplatte.
So saust ein Blitz in eine runde Wolke.
Ein Tänzer links, zwei Takte rechts.
Ein Cheerleader schwingt ein Band unter dem Kreuz.
Eine Tsunamiwelle rollt von rechts heran. Sprich ts wie in Zeit.
Eine Teekanne mit langem Deckel und Ausguss nach unten.
Ein Tor mit schrägem Pfosten und rundem Weg.
Ein Nagel links, rechts eine kleine Schnecke mit Fühler.
Zwei kurze Striche neben einer Nische. Ni heißt auch zwei.
Eine Nudel verknotet sich rechts unten. め hat keinen Knoten.
Ein Netz mit Knoten am rechten Rand. れ endet offen.
Ein einziges Nori-Blatt rollt sich ein.
Ein Haken links und ein halbes Gesicht rechts. Als Themenpartikel spricht man es wa.
Ein Hufeisen, das beim Hüpfen hi ruft.
Ein Vulkan pustet vier kleine Rauchwolken. Blase das f sanft zwischen den Lippen.
Ein Hügel, über den du he rufst. Als Richtungspartikel spricht man es e.
Ein Hotel mit zwei Dächern. は hat nur eins.
Mama trägt zwei Tabletts übereinander.
Ein Mikrofonkabel mit Schleife links und Stecker rechts.
Eine Kuh macht muh und schwingt rechts ihren Schwanz.
Zwei Linien kreuzen sich wie Maschen. Der Knoten von ぬ fehlt.
Ein Motorboot mit zwei Rudern und einem Haken.
Ein Yak mit zwei Hörnern. Das y klingt wie deutsches j.
Ein Jo-Jo mit einem großen Bogen um die Schnur. Sprich ju.
Ein Jockey mit kurzem Arm auf einem runden Pferd. Sprich jo.
Ein Radio mit kurzer Antenne und rundem Gehäuse.
Zwei Riemen, rechts der längere. Tippe beim r kurz mit der Zunge an.
Eine Rutsche mit einer kleinen Runde am Ende. ろ hat keine Schleife.
Ein Reh springt rechts aus dem Gehege. Keine Schleife wie bei ね.
Eine Rodelbahn mit offener Ausfahrt rechts unten.
Eine Welle schließt sich am Pfosten. Das w klingt wie im englischen water.
Ein Weg geht über eine Kreuzung in einen Bogen. Als Objektpartikel klingt を wie o.
Eine Nase mit Aufwärtsschwung. ん zählt als eigener Takt.`.split('\n')
const englishHints=`An acrobat balances on the crossbar inside a hoop.
Two eager legs walk side by side like the two e's in eel.
Someone gets punched in the belly: ooh! The little stroke is the head.
An exotic bird with a feather on its head runs along.
A golfer on the left, a ball flying off on the right: oh!
A dancer kicks a leg and calls ka. The small stroke is the foot.
A key with two teeth and a curved handle.
A cuckoo opens its beak to the right.
A keg on the left, next to a cross with a long foot.
Two cords lying side by side with a gap in between.
A saw with one cross handle. き has two.
A fishing hook: she has caught something.
A suit hangs on a hook, with a loop in its tie.
A mouth with one tooth says: let me set the table.
A zigzag seam that somebody sewed into a round pocket.
A t on the left and a small a beside it: ta.
A cheerleader swings a ribbon below the cross.
A tsunami wave rolls in. Say ts as in cats.
A telescope's long top with the tube bending down.
A toe with a splinter stuck in it.
A nun kneels in front of a cross, with a knot on her robe.
A needle on the left and two threads on the right. Ni also means two.
Noodles that tie a knot at the bottom right. め has no knot.
A net with a knot at the right edge. れ ends open.
A no-entry sign in one single sweep.
A tall H and a loop: ha! As the topic particle it is read wa.
A grinning mouth: he-he, he found it funny.
Mount Fuji puffs out small clouds. Blow the f softly between your lips.
A hill that points to heaven. As the direction particle it is read e.
A house with two roofs. は has only one.
Mama carries two trays, one above the other.
A music note with a loop: me, me, me!
A cow says moo and swings its tail on the right.
Two lines cross like messy chopsticks. The knot of ぬ is missing.
More hooks, more fish: a fishing hook with two worms.
A yak with two horns.
A unique fish swims through a big curve.
A yo-yo hangs from a short arm.
A radio with a short antenna and a round case.
Two reeds, the right one is longer. Tap the r lightly with your tongue.
A route with a small loop at the end. ろ has no loop.
A racer leaps to the right. No loop as in ね.
A road with an open exit at the bottom right.
A wave closes in on the post. The w sounds as in water.
A path crosses a junction into a curve. The object particle is read o.
A letter n with an upward swing. ん counts as a beat of its own.`.split('\n')
// Memory hints play with sounds, so English has its own instead of translations.
export const kana=[...chars].map((c,i)=>Object.defineProperty([c,sounds[i],hints[i]],2,{get:()=>(lang()==='en'?englishHints:hints)[i],enumerable:true}))
