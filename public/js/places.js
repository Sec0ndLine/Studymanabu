// Fixed order across the gallery, reviews and the memory route.
export const places=['Hafentor','Bambuswald','Teehaus','Bergsee','Mondtempel']
const palettes=[
 ['#78b3bf','#ffe6ab','#4a8791','#185267','#a83928','#f8c679'],
 ['#6c9d88','#e7e5a1','#598464','#1f554b','#356744','#bbc779'],
 ['#e7a084','#ffecbc','#b56547','#733c35','#b32f22','#ffc969'],
 ['#9699c5','#f8d3c9','#667798','#344761','#7f4669','#ffe0c0'],
 ['#252955','#a591b8','#534977','#20203d','#ae4453','#ffd082']
]
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
export function landscape(id){
 const k=id%5
 const [sky,haze,mid,ink,paint,gold]=palettes[k]
 const sun=60+(id*47)%255
 const left=(id*7)%29
 const rect=(x,y,w,h,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>'
 const path=(d,c)=>'<path d="'+d+'" fill="'+c+'"/>'
 const move=(x,y,scale,body)=>'<g transform="translate('+x+' '+y+') scale('+scale+')">'+body+'</g>'
 const pine=(x,y,size)=>move(x,y,size,path('M0 0L-6 13L-3 12L-11 23L-6 21L-15 33L-2 30V39H2V30L15 33L6 21L11 23L3 12L6 13Z',ink))
 const temple=(x,y,n)=>move(x,y,1,rect(-1,-18,2,20,ink)+repeat(n,j=>move(0,j*15,1+j*.075,rect(-12,6,24,15,ink)+rect(-9,12,18,5,gold)+rect(-4,11,2,7,ink)+rect(2,11,2,7,ink)+path('M0 -3Q-12 9 -26 6L-20 11H20L26 6Q12 9 0 -3Z',ink))))
 const scene=[
  move(64,48,.94,path('M-28 68L-22 5H-15L-20 68M28 68L22 5H15L20 68M-34 17H34V22H-34ZM-4 5H4V20H-4Z',paint)+path('M-41 -3Q0 3 41 -3L36 6H-36Z',ink)+rect(-36,6,72,4,paint)),
  repeat(11,j=>move(j<5?9+j*17:303+(j-5)*16,-12+(j*19)%28,1,'<g transform="rotate('+(j%3*5-6)+')">'+rect(0,-12,6,168,j%2?ink:paint)+repeat(4,z=>rect(-1,34*z,8,2,mid)+move(3,34*z,.72,path('M0 0Q15 -15 30 -9L10 -5Q23 -5 26 4ZM0 0Q-12 -20 -21 -16Q-13 -6 0 0',z%2?ink:paint)))+'</g>')),
  repeat(2,j=>move(j?315:48,35+j*8,1,rect(-30,13,66,79,ink)+rect(-25,29,55,49,gold)+repeat(8,m=>rect(-25+m*7,29,2,49,ink))+rect(-25,49,55,3,ink)+path('M-38 8Q0 5 35 -6L48 18H-45Z',ink)+repeat(5,m=>rect(-31+13*m,20,12,17,paint))+rect(-29,78,60,8,paint))),
  path('M0 109L64 36H76L160 109Z',mid)+path('M32 73L64 36H76L114 68L80 50L83 59L69 49L52 64L58 52Z','#fff2df')+repeat(6,j=>pine(284+j*18,78-6*j,.85+.15*j)),
  temple(63,38,5)+temple(306,67,3)+repeat(6,j=>pine(10+j*12,74+(j*13)%14,1))
 ][k]
 const water=k===0||k===3||k===4
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="360" height="160" viewBox="0 0 360 160" preserveAspectRatio="none"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="'+sky+'"/><stop offset="0.72" stop-color="'+haze+'"/></linearGradient></defs>'+rect(0,0,360,160,'url(#a)')+'<circle cx="'+sun+'" cy="'+(30+id%27)+'" r="26" fill="#fff3cd"/>'+repeat(8,j=>rect((j*91+id*13)%348-26,(j*17+id*3)%59+6,25+j*5,1.3,'#fff6db70'))+path('M0 70L'+(80+left)+' 52L162 90L284 47L360 72V127H0Z',mid)+scene+path('M0 89Q88 116 159 108Q284 94 360 105V160H0Z',ink)+(water?rect(0,115,360,45,mid)+repeat(31,j=>rect((41*j+id)%369-18,118+(j*17)%40,19+(j*7)%36,1,j%2?'#ffeac566':'#1c344722')):'')+path('M0 160Q164 104 360 157V160Z',ink)+repeat(2,j=>move(j?342:15,129,1,repeat(6,n=>'<circle cx="'+((n*13)%43-24)+'" cy="'+((n*17)%24)+'" r="'+(7+n)+'" fill="'+(n%2?ink:paint)+'"/>')))+repeat(12,j=>'<ellipse transform="translate('+((id*17+109*j)%360)+' '+((id*29+23*j)%144)+') rotate('+(id+j*31)+')" rx="2.8" ry="1.3" fill="'+(j%3?'#fff5dc':gold)+'"/>')+'</svg>'
 return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")'
}
