// Artwork uses only game state. No user text is inserted into the SVG markup.
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const path=(d,c)=>'<path d="'+d+'" fill="'+c+'"/>'
const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>'
const group=(x,y,s,body,cls='')=>'<g class="'+cls+'" transform="translate('+x+' '+y+') scale('+s+')">'+body+'</g>'
const gold='#ffda91',cream='#fff0cc',ink='#192643'
const palettes=[['#bf735d','#ffdc9b'],['#102d40','#25746f'],['#221950','#ae77ad'],['#311935','#c24448'],['#77b6b5','#ffe6ab']]
const star=(x,y,s,c)=>group(x,y,s,path('M0 -9L2 -2L8 0L2 2L0 9L-2 2L-8 0L-2 -2Z',c),'twinkle')
function town(n){
 const buildings=many(9,j=>{
  const k=[7,5,3,1,0,2,4,6,8][j],good=k<n,high=good?76+(j*19)%47:37+j%3*9
  const body=rect(-23,0,46,high,good?'#ffe9b8':'#927568')+rect(12,0,11,high,good?'#dc9669':'#6e5360')+
   path(good?'M-29 1L0 -29L29 1Z':'M-23 0L-16 -9L-4 -1L8 -14L23 0Z',good?'#ac493b':'#60455a')+
   many(3,i=>rect(-17+i*11,9,6,13,good?'#604459':'#413746'))+
   (good?rect(-6,high-23,13,23,'#644156')+many(3,i=>rect(-17+i*11,35,6,14,'#975449')):'')
  return group(22+45*j,179-high,1,body,good?'rise':'')
 })
 return circle(283,66,46,cream)+path('M0 39L125 109L319 76L400 46V200H0Z','#bd7360')+buildings+
 group(202,48,1,path('M-28 116V10H28V116Z','#763b43')+path('M-36 12L0 -38L36 12Z','#34354d')+circle(0,39,22,'#432d44')+circle(0,39,18,gold)+'<path d="M0 24V39L11 44" fill="none" stroke="#573443" stroke-width="3"/>'+rect(-8,77,16,39,ink))+
 path('M0 144Q193 177 400 148V200H0Z','#4a3446')+path('M0 165H400V169H0Z','#9a5147')+many(8,i=>circle(i*55,169,3,gold))
}
function lab(n){
 const bottle=(x,y,s,color,level)=>group(x,y,s,
 path('M-12 -66H12V-27A42 42 0 1 1 -12 -27Z','#b7f4e3')+
 circle(0,14,38,'#184656')+rect(-8,-62,16,51,'#184656')+
 path('M-35 22Q-10 '+(31-level*5)+' 36 22Q28 51 0 51Q-28 51 -35 22Z',color)+
 circle(0,10,Math.min(34,level*6),color)+rect(-15,-74,30,13,'#c37c4a')+rect(-16,-63,32,5,gold)+
 circle(-17,-3,7,'#ffffffaa')+many(6,i=>group((i*23)%40-19,10-i*13,1,circle(0,0,i%3+2,color),'bubble')))
 return many(14,i=>star(i*33,18+i*47%95,.6,gold))+circle(200,88,84,'#5fd0bb28')+rect(0,152,400,48,'#142632')+rect(0,155,400,3,'#cb874b')+
 bottle(80,131,.65,'#fe9758',3)+bottle(320,125,.79,'#bb89f4',4)+bottle(200,98,1.22,['#5df6c3','#63c7ff','#f2a4d5'][n%3],n)+star(241,62,1.4,cream)
}
function dreams(n){
 const gate=(x,y,s,lit)=>group(x,y,s,path('M-23 72V0A23 23 0 0 1 23 0V72Z',lit?'#ffcf98':'#7e71bc')+path('M-18 72V0A18 18 0 0 1 18 0V72Z',lit?'#fff5cf':'#271d52')+path('M-18 72V-1L5 -12V62Z','#473687')+circle(0,35,2,gold))
 return circle(302,51,33,cream)+circle(316,42,30,'#59417f')+many(29,i=>star((i*41)%400,(i*71)%159,i%4*.18+.33,cream))+
 path('M0 142Q45 99 112 139T275 135T400 130V200H0Z','#a582bd')+
 many(5,j=>gate(44+78*j,62+18*(j%2),j===2?1.32:.8,Array.isArray(n)?n.includes(j):j<n))+
 many(6,i=>group(200,145+10*i,1,rect(-39-i*10,0,78+i*20,10,'#4e4085')+rect(-39-i*10,0,78+i*20,3,'#ffe2d1')))+
 path('M0 132L113 200H0ZM400 132L289 200H400Z','#28215a')
}
function duel(n){
 const card=(x,y,angle,c,symbol)=>'<g transform="translate('+x+' '+y+') rotate('+angle+')"><rect x="-45" y="-62" width="90" height="124" rx="8" fill="'+c+'" stroke="'+gold+'" stroke-width="3"/>'+rect(-38,-54,76,108,'#13162c70')+circle(0,0,30,'#f8d68e30')+path(symbol,gold)+star(-30,-44,.6,cream)+star(30,44,.6,cream)+'</g>'
 return many(15,i=>path('M200 100L'+(i*39-60)+' 0H'+(i*39-44)+'Z','#ffba8318'))+
 circle(200,99,68,'#ffb05e40')+card(114,95,-14,'#24476c','M0 -31L25 -16L20 12L0 34L-20 12L-25 -16ZM0 -20V19L12 6L17 -10Z')+
 card(286,95,14,'#962d48','M-30 -21L-9 0L0 -28L10 0L30 -21L20 19H-20ZM-19 23H19V27H-19Z')+
 path('M222 23L172 108L198 103L179 177L233 80L207 88Z',cream)+many(5,j=>circle(164+j*18,185,5,j<n?gold:'#733149'))
}
function map(n){
 const points=[[63,138],[125,68],[209,122],[268,61],[340,103]]
 return path('M-10 15L56 1L100 26L151 9L191 50L222 43L244 25L338 15L398 56L370 99L410 143L333 180L288 158L232 184L171 158L144 189L31 177L4 131L23 78Z','#f3d9a1')+
 many(14,i=>group(14+i*29,35+93*(i%2),.8,path('M-21 22L0 -11L21 22Z','#749287')+path('M-10 5L0 -11L10 5L0 1Z',cream)))+
 '<path d="M63 138Q55 48 125 68T209 122T268 61T340 103" fill="none" stroke="#ab6846" stroke-width="3" stroke-dasharray="6 5"/>'+
 points.map(([x,y],j)=>circle(x,y,11,'#453848')+circle(x,y,7,j<n?'#e26a42':cream)).join('')+
 group(...points[Math.min(n,4)],1,rect(-2,-42,4,42,ink)+path('M0 -42L34 -33L0 -23Z','#b33738'),'rise')+star(372,34,2,ink)
}
export function art(index,n,token){
 const color=palettes[index],id='sky'+index+token
 return '<svg viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+color[0]+'"/><stop offset="1" stop-color="'+color[1]+'"/></linearGradient></defs>'+rect(0,0,400,200,'url(#'+id+')')+[town,lab,dreams,duel,map][index](n)+'</svg>'
}
