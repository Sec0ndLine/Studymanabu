// The large Mini feels your hand: strokes on the head, tickles on the belly. Rules only, the picture is in crowd.js.
import {draw,drawOrb,LEFT,RIGHT,G,ORB} from './pixel.js'
/** Where head and belly are on the painted Mini, in its own pixels. Bodies differ, so the eyes that were painted decide. */
export function zones(k,stage,sp){
 const N=sp.secret?ORB:G,B=sp.secret?drawOrb(k,stage):draw(k,stage,sp),eye=v=>sp.secret?v===19:v===LEFT||v===RIGHT
 let n=0,ex=0,ey=0
 for(let i=0;i<B.length;i++)if(eye(B[i])){n++;ex+=i%N;ey+=Math.floor(i/N)}
 ex=n?ex/n:N/2;ey=n?ey/n:N/2
 const s=N/G,solid=(x,y)=>{for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)if(x+i>=0&&x+i<N&&y+j>=0&&y+j<N&&B[(y+j)*N+x+i])return true;return false}
 // Some have their face far down: then the belly begins right below it.
 let low=N-1;while(low>ey&&!B[low*N+Math.round(ex)])low--
 const below=Math.min(5*s,Math.max(2,(low-ey)*.35))
 /** 'head', 'belly' or '' for a place given as shares of the picture. */
 return(px,py)=>{
  const x=Math.floor(px*N),y=Math.floor(py*N)
  if(!solid(x,y)||Math.abs(x-ex)>13*s)return''
  return y<ey-2*s&&y>ey-19*s?'head':y>ey+below&&y<ey+20*s?'belly':''
 }
}
const ENOUGH=.16,HOLD=750
/**
 * Turns movements of the hand into a feeling. Simply passing by does nothing: it takes a stroke or two.
 * move(zone,way,now): way as a share of the picture. tap(zone,now): a click. at(now): '', 'stroke' or 'tickle'.
 */
export function hand(){
 let zone='',sum=0,last=-1e9,until=-1e9,kind=''
 const start=(z,now,ms)=>{kind=z==='head'?'stroke':'tickle';until=now+ms}
 return{
  move(z,way,now){
   if(z!==zone||now-last>400){zone=z;sum=0}else sum+=Math.min(way,.12)
   last=now
   if(z&&sum>=ENOUGH)start(z,now,HOLD)
  },
  tap(z,now){if(z)start(z,now,z==='head'?1500:1100);return!!z},
  at:now=>now<until?kind:'',
 }
}
/** How the body answers: {angle,x,sx,sy}. side: -1 to 1, where the hand is. power: 0 to 1, fades in and out. */
export function answer(kind,now,side,power){
 if(kind==='stroke')return{angle:side*5*power,x:0,sx:1+.02*power,sy:1-(.035+.015*Math.sin(now/260))*power} // leans into the hand
 if(kind==='tickle')return{angle:Math.sin(now/47)*2.6*power,x:Math.sin(now/38)*1.6*power,sx:1+.02*Math.sin(now/60)*power,sy:1-.03*Math.abs(Math.sin(now/75))*power}
 return{angle:0,x:0,sx:1,sy:1}
}
