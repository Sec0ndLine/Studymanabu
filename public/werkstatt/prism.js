import {imprint} from './edition.js'
import {illustrate,border} from './prints.js'
import {variant,finishes,surface} from './pattern.js'
import {ranks} from './life.js'
import {mood} from './progress.js'
// All moving card backs share one hidden WebGL canvas, so the number of open
// cards never reaches the browser's context limit.
const W=600,H=900
const vertex='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'
const fragment=`precision highp float;
uniform sampler2D art;
uniform vec2 ab,shift,seed,light;
uniform vec3 pa,pb,pc,pd;
uniform float t,tc,tm,power,holo,gloss,style,foil,v2,kind,hue,angle,scale,warp,zoom,turn,blend,tone,drift;
const float TAU=6.2831853;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){return vec2(hash(p),hash(p+71.7));}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+17.;a*=.5;}return s;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 palette(float x){return clamp(pa+pb*cos(TAU*(pc*x+pd+hue)),0.,1.);}
vec3 rainbow(float x){return .5+.5*cos(TAU*(x+vec3(0.,.33,.67)));}
vec3 turnHue(vec3 c,float a){vec3 k=vec3(.57735);return c*cos(a)+cross(k,c)*sin(a)+k*dot(k,c)*(1.-cos(a));}
float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
// Distance to the nearest cell point, distance to the border, cell value.
vec3 cells(vec2 p){
 vec2 n=floor(p),f=fract(p);float a=8.,b=8.,id=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 g=vec2(float(i),float(j)),o=hash2(n+g);float d=length(g+o-f);
  if(d<a){b=a;a=d;id=hash(n+g+3.1);}else if(d<b)b=d;
 }
 return vec3(a,b-a,id);
}
float overprint(vec2 p){
 vec2 q=rot(angle)*(p-.5*vec2(1.,1.5))*scale*5.+seed;
 q+=warp*1.4*(vec2(fbm(q*.6),fbm(q*.6+9.))-.5);
 if(kind<.5){float f=abs(fract(fbm(q*.55)*13.)-.5);return smoothstep(.16,.04,f);}
 if(kind<1.5){vec3 c=cells(q*.85);return c.z*.75*smoothstep(0.,.05,c.y)+smoothstep(.05,0.,c.y);}
 if(kind<2.5){q*=1.5;float m=0.;
  for(int i=0;i<2;i++){vec2 g=q+float(i)*vec2(.5,.5);vec2 f=fract(g)-vec2(.5,0.);float d=length(f);m=max(m,smoothstep(.05,0.,abs(d-.48))+.5*smoothstep(.05,0.,abs(d-.3))+.25*step(d,.48)*(1.-d));}
  return min(1.,m);}
 if(kind<3.5){vec2 g=fract(q*.62)-.5;float a=atan(g.y,g.x),r=length(g);float f=.27+.13*cos(a*(4.+floor(warp*4.)));
  return max(smoothstep(.03,0.,abs(r-f)),max(.6*step(r,f*.55),.7*smoothstep(.02,0.,abs(abs(g.x)+abs(g.y)-.48))));}
 if(kind<4.5)return smoothstep(.1,.8,.5+.5*sin(q.y*5.+sin(q.x*1.7)*1.8+sin(q.x*.6+seed.x)*2.));
 if(kind<5.5){vec2 g=fract(q*2.4)-.5;float r=.08+.5*fbm(floor(q*2.4)*.16+seed);return smoothstep(r,r-.07,length(g));}
 if(kind<6.5){float f=fbm(vec2(q.x*.5,q.y*1.9));return smoothstep(.06,.12,abs(sin(q.y*2.2+f*9.))-.35);}
 if(kind<7.5){vec2 g=q-seed;float n=9.+floor(warp*9.),a=atan(g.y,g.x)/TAU*n,r=length(g);float s=abs(fract(a)-.5);
  float ring=abs(fract(r*1.4+.5*s*s*4.)-.5);return max(smoothstep(.04*(1.+1./(r+.2)),0.,.5-s),smoothstep(.07,.01,ring));}
 if(kind<8.5){vec3 c=cells(q*1.3);return smoothstep(.75,.1,c.x);}
 vec2 g=q-seed;float a=atan(g.y,g.x)/TAU*(14.+floor(warp*18.));
 return (.35+.65*step(.5,hash(vec2(floor(a),seed.x))))*smoothstep(0.,.07,min(fract(a),1.-fract(a)));
}
vec3 nacre(float v){
 v=mod(v,10.);vec3 c[2];float f=fract(v),n=floor(v);
 c[0]=vec3(0.);c[1]=vec3(0.);
 for(int i=0;i<2;i++){float m=mod(n+float(i),10.);vec3 z=vec3(22,23,48);
  if(m>8.5)z=vec3(32,35,60);else if(m>7.5)z=vec3(87,113,147);else if(m>6.5)z=vec3(165,176,206);else if(m>5.5)z=vec3(255,244,226);
  else if(m>4.5)z=vec3(255,194,163);else if(m>3.5)z=vec3(235,149,245);else if(m>2.5)z=vec3(129,243,250);else if(m>1.5)z=vec3(160,180,216);else if(m>.5)z=vec3(70,71,103);
  if(i==0)c[0]=z;else c[1]=z;}
 return mix(c[0],c[1],f)/255.;
}
// The mineral field of the Perlmutt print, as in prints.js.
float field(vec2 uv){
 float x=uv.x*5.,y=uv.y*7.;
 for(int i=1;i<=4;i++){float k=float(i);
  x+=.68*sin(k*y+ab.x+.32*cos(k*x))/k;
  y+=.63*cos(k*x+ab.y+.22*sin(k*y))/k;}
 return x*.41+y*.67+sin(x*1.6+y)*.34;
}
// Four-pointed star of the Dornenstern print: 1 on its outline, 0 in its centre.
float spike(vec2 p){p=abs(p)/vec2(.77,1.);float r=sqrt(p.x)+sqrt(p.y);return r*r;}
// Stars that keep flying towards the viewer. Each layer fades in far away and out up close.
float flight(vec2 p){
 float sum=0.;
 for(int i=0;i<4;i++){
  float z=fract(tm*.06+float(i)*.25),n=floor(tm*.06+float(i)*.25)+float(i)*17.;
  vec2 q=p/exp2(z*3.4-1.7)/70.,c=floor(q);vec2 o=hash2(c+n*3.7);
  float s=spike((fract(q)-.2-.6*o)*(5.+9.*o.y));
  sum+=step(.45,o.x)*smoothstep(1.,.55,s)*smoothstep(0.,.25,z)*smoothstep(1.,.7,z);
 }
 return sum;
}
vec4 fire(vec2 uv){
 vec2 f=vec2(uv.x,(1.-uv.y)*1.5);
 vec2 sway=vec2(fbm(vec2(f.x*3.+ab.x,f.y*2.-tm*.55))-.47,0.);
 float big=fbm(vec2(f.x*5.5+ab.x*9.,f.y*1.7-tm*.8)+sway*2.4);
 float small=fbm(vec2(f.x*13.+ab.y*9.,f.y*4.5-tm*1.9)+sway*4.);
 float tongue=smoothstep(.24,.72,big*.68+small*.32)*power;
 float side=min(uv.x,1.-uv.x);
 float heat=max(1.-f.y/(.06+.72*tongue),max(.66*(1.-side/(.02+.24*tongue)),.6*(1.-uv.y*1.5/(.02+.17*tongue))));
 heat=clamp(heat,0.,1.);
 vec3 c=mix(vec3(.2,.06,.42),vec3(.6,.25,.9),smoothstep(.02,.3,heat));
 c=mix(c,vec3(1.,.55,.95),smoothstep(.25,.6,heat));
 c=mix(c,vec3(1.,.94,1.),smoothstep(.55,.92,heat));
 return vec4(c,smoothstep(0.,.16,heat));
}
void main(){
 vec2 uv=vec2(gl_FragCoord.x/${W}.,1.-gl_FragCoord.y/${H}.);
 vec2 p=vec2(uv.x,uv.y*1.5);
 vec2 w=rot(turn)*(p-vec2(.5,.75))/zoom;
 vec2 at=vec2(w.x,w.y/1.5)+.5+shift;
 vec3 col,print;
 float wave=sin(tc*.42+uv.x*1.6-uv.y*2.1);
 float slope=0.,flow=0.;
 if(style>6.5){
  float v=field(at),e=.0025;
  vec2 n=vec2(field(at+vec2(e,0.))-v,field(at+vec2(0.,e))-v)/e;
  flow=10.+4.8*sin(4.*v)+.8*sin(10.*v)+.52*cos(19.*v)+.25*sin(56.*v);
  float s=sin(4.*v+dot(n,vec2(.02)));
  print=nacre(flow+tc*.45);
  // A thin film changes colour with height, viewing angle and time.
  vec3 film=rainbow(v*.55+slope+dot(uv-light,vec2(.8,-.6))+tc*.07);
  print=mix(print,print*.45+film*.62,.42*holo);
  vec3 nrm=normalize(vec3(-n*cos(4.*v)*.16,1.));
  vec2 lamp=light+.22*vec2(sin(t*.5),cos(t*.37));
  vec3 l=normalize(vec3(lamp-uv,.45)),half3=normalize(l+vec3(0.,0.,1.));
  float spec=pow(max(dot(nrm,half3),0.),46.);
  print=print*(.78+.3*dot(nrm,l))+spec*mix(vec3(.8),.35+.65*film,holo)*.85+.03*s;
 }else{
  vec2 m=abs(mod(at+1.,2.)-1.);
  print=texture2D(art,m).rgb;
  vec2 x=(at-.5)*vec2(400.,600.);
  if(style<1.5)print+=vec3(1.,.87,.68)*flight(x)*.6*(1.-luma(print));
  if(style>3.5&&style<4.5){
   // Endless tunnel: each star opens into the next one.
   vec3 jade=vec3(.545,.78,.682),night=vec3(.035,.07,.07);
   float r=spike(x/153.),turns=log(max(r,.0004))/log(5.7)-tm*.14,band=fract(turns);
   float aa=.012+.02/(1.+40.*r);
   float on=smoothstep(.48-aa,.48+aa,band)*(1.-smoothstep(1.-aa,1.,band))+smoothstep(aa,0.,band);
   vec3 tunnel=mix(night,jade*(.55+.45*smoothstep(0.,.5,r)),on);
   tunnel+=vec3(.8,1.,.93)*.35*smoothstep(.06,0.,abs(band-.5));
   print+=jade*flight(x)*.7*(1.-luma(print));
   print=mix(print,tunnel,1.-smoothstep(.97,1.03,r));
   // Every star leaves the centre and fades towards the edge.
   print+=jade*on*.34*smoothstep(.97,1.03,r)*exp(-(r-1.)*.42);
   print+=vec3(.8,1.,.93)*exp(-r*70.);
  }
  if(style>4.5&&style<5.5){vec4 blaze=fire(uv);print=mix(print,blaze.rgb,blaze.a);}
 }
 col=turnHue(print,drift*(1.15*wave+.5*sin(tc*.23)));
 float body=luma(print);
 if(v2>.5){
  vec3 dyed=palette(body*.75+uv.y*.35+.2*wave+tc*.018)*(.12+1.15*body);
  col=mix(col,dyed,tone);
  float o=overprint(p);
  vec3 ink=palette(.35+o*.4+fbm(p*2.+seed)*.8+tc*.035);
  ink*=clamp(.5/max(luma(ink),.05),1.,2.2);
  float room=style>6.5?.45:1.-.82*smoothstep(.12,.55,body);
  col+=ink*o*blend*room*(1.-col*.65);
 }
 // Prism light: facets for Splitter, a sheet of colour for every other print.
 vec2 lean=uv-light;
 if(style>2.5&&style<3.5){
  vec2 g=abs(mod(at+1.,2.)-1.)*vec2(400.,600.);float row=floor(g.y/14.+.5);
  vec2 cell=vec2(floor((g.x-7.5*mod(row,2.))/15.+.5),row);
  float id=hash(cell+7.),flash=pow(.5+.5*sin(TAU*id+t*(.7+id)+dot(lean,vec2(9.,-7.))),7.);
  vec3 prism=rainbow(id*.35+dot(cell,vec2(.035,.028))+dot(lean,vec2(.9,.6))+tc*.09);
  prism=mix(col,prism,holo);
  float on=smoothstep(.18,.5,body);
  col=mix(col,prism*(.5+.8*body),on*.62)+on*flash*(.35+.65*prism)*mix(.3,.8,holo);
 }
 float beam=dot(uv,vec2(.83,.56))-fract(t*.085)*2.6+.55;
 vec3 split=rainbow(beam*2.4+.1);
 float strong=(style>6.5||(style>2.5&&style<3.5))?1.:0.;
 col+=split*exp(-beam*beam*38.)*(.12+.38*foil+.28*strong)*holo;
 col+=vec3(1.,.97,.9)*exp(-pow(beam-.02,2.)*2600.)*(.1+.25*foil+.3*strong)*gloss;
 col+=rainbow(dot(lean,vec2(1.6,1.1))+tc*.05)*(.02+.1*foil)*holo*smoothstep(.75,0.,length(lean));
 col*=power<1.?.5+.5*power:1.+.35*(power-1.)*(1.+.3*sin(t*2.6));
 gl_FragColor=vec4(clamp(col,0.,1.),1.);
}`
let device
function open(){
 if(device!==undefined)return device
 device=null
 try{
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true})
  if(!gl)return null
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(program,shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  const p=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0)
  const spots={},at=name=>spots[name]??=gl.getUniformLocation(program,name)
  // After a lost context the next card opens a fresh device.
  canvas.addEventListener('webglcontextlost',()=>{device=undefined;for(const v of [...views])v.lost()})
  device={canvas,gl,set(name,...v){if(at(name))gl['uniform'+v.length+'f'](at(name),...v)}}
 }catch(e){console.warn('Kartenglanz nicht verfügbar:',e.message)}
 return device
}
const views=new Set()
let frame=0,last=0,cost=0
function tick(now){
 frame=0
 // About 30 frames per second, fewer when drawing takes long.
 if(now-last>=Math.max(31,cost*2.5)){
  last=now;const start=performance.now()
  for(const v of [...views])v.draw(now)
  cost=cost*.8+(performance.now()-start)*.2
 }
 if(views.size)frame=requestAnimationFrame(tick)
}
/** Draws a card back and keeps it moving until stop(). */
export function shine(target,k,energy=mood(k.record)){
 const c=target.getContext('2d'),print=imprint(k),v=variant(print)
 const rank=Math.max(0,ranks.indexOf(k.seltenheit)),look=surface(rank,print.style)
 const still=()=>illustrate(c,k)
 const d=open()
 if(!d){still();return {mood(){},light(){},draw(){},stop(){}}}
 const {gl,set}=d
 const texture=gl.createTexture()
 {
  const source=document.createElement('canvas')
  // Perlmutt is computed in the shader and needs no drawing.
  source.width=print.style===7?2:W;source.height=print.style===7?2:H
  if(print.style!==7)illustrate(source.getContext('2d'),k,false,false)
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
  for(const [name,value] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,name,value)
 }
 let n=print.key
 const rnd=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)
 const ab=[rnd()*6,rnd()*5]
 let moved=0,before=0,level=energy,aim=energy
 const goal=[.6,.32],lamp=[.6,.32]
 const calm=matchMedia('(prefers-reduced-motion:reduce)').matches
 const f=finishes[v?.finish||0]
 const view={
  draw(now,force){
   if(!force){
    if(!target.isConnected){view.stop();return}
    if(document.hidden)return
    const r=target.getBoundingClientRect()
    if(r.bottom<0||r.top>innerHeight)return
   }
   for(const i of [0,1])lamp[i]+=(goal[i]-lamp[i])*.12
   // The speed may change at any moment, so motion time is added up step by step.
   level+=(aim-level)*(force?1:.06)
   const speed=level<.45?.15+level*1.9:1+(level-.45)*3.2
   moved+=before?Math.min(.2,(now-before)/1000)*speed:now/1000%600;before=now
   gl.bindTexture(gl.TEXTURE_2D,texture)
   set('tm',calm?0:moved);set('power',level<.45?.3+level*1.556:1+(level-.45)*.95)
   set('t',calm?0:now/1000%3600);set('style',print.style)
   set('tc',calm||!look.colours?0:now/1000%3600);set('holo',look.holo?1:0);set('gloss',look.gloss)
   set('foil',[.05,.12,.27,.38,.48,.58,.74][rank])
   set('ab',...ab);set('light',...lamp);set('drift',!look.colours?0:print.style===6?.35:1)
   set('v2',v?1:0);set('zoom',v?.zoom??1);set('turn',v?.turn??0);set('shift',...(v?.shift??[0,0]))
   if(v){
    for(const name of ['kind','hue','angle','scale','warp','blend','tone'])set(name,v[name])
    set('seed',...v.seed);['pa','pb','pc','pd'].forEach((name,i)=>set(name,...f[i+1]))
   }
   gl.drawArrays(gl.TRIANGLES,0,3)
   c.drawImage(d.canvas,0,0,target.width,target.height)
   border(c,k)
  },
  lost(){views.delete(view);still()},
  mood(e){aim=e},
  light(x,y){goal[0]=x;goal[1]=y},
  stop(){if(views.delete(view))gl.deleteTexture(texture)},
 }
 view.draw(performance.now(),true)
 views.add(view)
 if(calm)view.stop()
 else if(!frame)frame=requestAnimationFrame(tick)
 return view
}
