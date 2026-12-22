import {kana} from './kana.js'
const anchors='Apfel Igel Uhu Esel Ofen Kanu Kirsche Kuchen Kette Koffer Sattel Ski Sushi Sessel Sonne Tasse Chili Tsunami Tee Tonne Nagel Nische Nudel Netz Nori Hafen Himmel Fuji Helm Honig Mantel Mikro Muschel Messer Mond Yak Juwel Joghurt Radio Riese Rutsche Reh Rose Wasser Wolke Nase'.split(' ')
const map=new Map(kana.map(([c,r],i)=>[c,[r,anchors[i]]]))
const extra='がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゃゅょっ'
const images='Gabel Gitarre Gurke Geld Gold Sandale Jeans Suppe Zebra Sofa Dach Dschungel Zucker Decke Dose Ball Biene Bus Bett Boot Panda Pinsel Pudel Pelikan Post Yak Juwel Joghurt Stopp'.split(' ')
const letters='ga gi gu ge go za ji zu ze zo da ji zu de do ba bi bu be bo pa pi pu pe po ya yu yo'.split(' ')
;[...extra].forEach((c,i)=>map.set(c,[letters[i],images[i]]))
export function parts(reading){
 const out=[]
 for(const c of reading.split('・')[0]){
  let [r,img]=map.get(c)
  if('ゃゅょ'.includes(c)&&out.length){
   const prev=out.at(-1)
   prev[0]=prev[0].replace(/i$/,'')+(/(sh|ch|j)i$/.test(prev[0])?r[1]:r)
   prev[1]+=' + '+img
  }else out.push([r||'⏸',img])
 }
 return out
}
import {scenes} from './words.js'
export const memory=(_,i)=>scenes[i][2]
