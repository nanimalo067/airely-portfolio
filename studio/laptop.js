const VS = `
precision highp float;
attribute vec3 p,n;
attribute float slot;
varying vec3 ray;
attribute vec2 uv;
uniform vec4 pose;
uniform vec4 zoom;
varying vec3 N,P,local;
varying vec2 tc;
varying float id;
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
void main(){
  vec3 v=p/14000.0; vec3 no=n; local=v; tc=uv; id=slot;
  // Object coordinates exported from Blender, the axis is along the hinge.
  if(slot>9.5){
    mat2 r=rot(pose.x);
    v.yz=r*v.yz+vec2(1.005,.098); no.yz=r*no.yz;
  }
  v.z-=zoom.z;
  mat2 yaw=rot(pose.y),pitch=rot(pose.z-1.570796327),roll=rot(pose.w);
  v.xy=yaw*v.xy; no.xy=yaw*no.xy;
  v.yz=pitch*v.yz; no.yz=pitch*no.yz;
  v.xy=roll*v.xy; no.xy=roll*no.xy;
  v.xy+=zoom.xy;
  P=v; N=no;
  vec3 reflected=v-vec3(0.,0.,8.5);
  reflected.xy=reflected.xy*roll;
  reflected.yz=reflected.yz*pitch;
  reflected.xy=reflected.xy*yaw;
  ray=reflected*vec3(1.,1.,-1.);
  float w=8.5-v.z;
  gl_Position=vec4(v.xy*vec2(1.,1.25)*zoom.w*8.5,-v.z,w);
}`;
const FS = `
precision highp float;
varying vec3 N,P,local;
varying vec2 tc;
varying float id;
uniform vec4 power;
uniform sampler2D keys;
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return min(max(d.x,d.y),0.)+length(max(d,0.));}
float edge(float d,float s){return 1.-smoothstep(-s,s,d);}
float pill(vec2 p){return min(length(p-vec2(-.5,0.))-.5,box(p+vec2(.25,0.),vec2(.25,.5)));}
vec3 Figma(vec2 q,vec3 col){
 float s=.013;
 col=mix(col,vec3(1.,.276,.098),edge(pill(q-vec2(0,1.)),s));
 col=mix(col,vec3(1.,.448,.403),edge(pill(vec2(-q.x,q.y-1.)),s));
 col=mix(col,vec3(.635,.355,1.),edge(pill(q),s));
 col=mix(col,vec3(.10,.748,1.),edge(length(q-vec2(.5,0.))-.5,s));
 float g=min(length(q-vec2(-.5,-1.))-.5,box(q-vec2(-.25,-.75),vec2(.25)));
 return mix(col,vec3(.05,.852,.545),edge(g,s));
}
float sq(float a){return a*a;}
float gauss(float x,float s){return exp(-sq(x/s));}
vec3 silk(vec2 pos){
 vec2 p=pos;
 float phase=power.w;
 vec3 violet=vec3(.37,.12,.92),pink=vec3(.99,.16,.49),blue=vec3(.06,.27,.87);
 vec3 c=vec3(.017,.014,.046);
 c+=vec3(.092,.033,.24)*exp(-1.6*dot(p+vec2(.6,.15),p+vec2(.6,.15)));
 float y=p.y+.17*sin(phase+p.x*2.);
 float k=y+.54-.48*sin(2.6*p.x+.15+.13*cos(phase))-.10*p.x;
 float g=y+.67-.39*sin(2.2*p.x-.15)-.34*p.x;
 float h=y+.91+.45*sin(2.2*p.x-.38)-.22*p.x;
 float v=y+.84-.78*sin(1.92*p.x-1.)+.55*p.x;
 c+=mix(violet,pink,smoothstep(-.4,.65,p.x))*(gauss(k,.39)*.53+gauss(k,.066)*.28);
 c+=mix(blue,violet,smoothstep(-1.45,.05,p.x))*(gauss(v,.3)*.65+gauss(v,.075)*.42+gauss(v,.012)*.17);
 c+=mix(violet,pink,smoothstep(-.73,.6,p.x))*(gauss(h,.25)*.41+.38*gauss(h,.058)+.35*gauss(h,.013));
 c+=mix(blue,vec3(1.,.35,.15),smoothstep(-.05,.96,p.x))*(gauss(g,.19)*.53+gauss(g,.036)*.33+gauss(g,.008)*.32);
 c*=.14+.86*smoothstep(.15,1.28,length(p*vec2(1.12,.92)));
 return c;
}
vec3 display(vec2 uv){
 vec2 p=(uv*2.-1.)*vec2(1.641,1.);
 vec3 c=vec3(.017,.022,.035);
 if(power.y>0. && power.z<1.) {
  vec2 q=abs(p);float windows=edge(box(q-vec2(.109),vec2(.101)),.003);
  vec2 r=p+vec2(0,.66);
  float spinner=gauss(length(r)-.048,.006)*smoothstep(.0,1.,fract(atan(r.y,r.x)*.15915+power.x*1.35));
  c+=vec3(.15,.64,1.)*windows*power.y+vec3(.88)*spinner*power.y;
 }
 if(power.z>0.){
   vec3 tint=silk(p);
   vec2 shape=(p-vec2(0.,.015))*(3.46-.32*power.z);
   c=mix(c,Figma(shape,tint),power.z);
 }
 return c;
}
// Local position fixes the grain to the metal during rotation.
uniform vec4 lightRig;
varying vec3 ray;
float grain(vec2 p) {
 vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 h+=dot(h,h.yzx+33.33);
 return fract((h.x+h.y)*h.z)-.5;
}
// Project the reflected view ray onto the hinged display. Wider light
// lobes approximate the soft reflection of the wallpaper on satin metal.
vec3 spill(vec2 xy){
 vec2 slope=ray.xz/max(ray.y,.11);
 float h=((1.005-xy.y)*slope.y-.04)/max(.11,lightRig.x-slope.y*lightRig.y);
 float x=xy.x+slope.x*(1.005-xy.y+lightRig.y*h);
 vec2 p=vec2(x, h-1.04);
 float hot=gauss(p.y+.57-.36*sin(2.25*x+power.w*.24),.44);
 float f=1.-smoothstep(1.24,1.9,abs(x));
 return f*(power.z*(vec3(.32,.21,1.)*gauss(x+.92,.48)+
 mix(vec3(.61,.14,.94),vec3(1.,.16,.38),smoothstep(-.7,1.1,x))*hot+
 vec3(.02,.65,.85)*gauss(length(p),.42))+
 power.y*vec3(.08,.56,1.)*gauss(length(p),.43));
}
void main(){
 vec3 n=normalize(N);
 vec3 eye=normalize(vec3(0.,0.,8.5)-P);
 vec3 r=reflect(-eye,n);
 float fr=pow(1.-clamp(dot(n,eye),0.,1.),4.);
 float t=power.w;
 float x=local.x,y=local.y;
 vec3 pearl=vec3(.79,.858,1.),pink=vec3(1.,.19,.44),blue=vec3(.26,.36,1.);
 float sweep=.33*r.y+r.x+.22*P.x+.18*sin(t);
 vec3 env=vec3(.036,.039,.06)+pearl*(.54*gauss(r.y+.14*r.x-.43,.26)+.11*gauss(r.y-.15,.72)+.72*gauss(r.y-.36,.046));
 env+=pink*gauss(sweep+.78,.28)*.95+blue*gauss(sweep-.55,.38)*.98;
 env+=pearl*(gauss(sweep-.58,.048)*1.12+gauss(sweep+.43,.11)*.92+gauss(r.y+.85,.08)*.72);
 float diffuse=.2+.58*max(0.,dot(n,normalize(vec3(-.25,.84,.38))));
 vec3 col=vec3(diffuse)*pearl*.63+env*.67+fr*.23;
 vec3 wash=(pink*gauss(x+1.6,.33)+blue*gauss(x-1.61,.5))*smoothstep(-1.3,1.,y);
 // Penumbra of the lid cast onto the deck from a moving area light.
 float occ=1.-smoothstep(lightRig.z-.23,lightRig.z+.23,y);
 float hinge=1.-.84*smoothstep(.68,1.02,y);
 float ao=(.39+.61*occ)*hinge;
 if(id<.5||abs(id-6.)<.5||abs(id-10.)<.5){
   bool lid=id>9.5;
   vec2 point=local.xy+local.z*.12;
   float gr=grain(floor(point*238.))*.62+grain(floor(point*vec2(25.,238.)))*.38;
   float rough=.29+gr*.06+.023*sin(x*2.2+y*3.);
   float key=r.x+.34*P.x-.28*P.y+.33*sin(t*1.45)+.12;
   float panel=gauss(key,rough*1.08);
   float bounce=gauss(key+.96,.45);
   float broad=gauss(r.y-.28+.24*r.x,.38);
   vec3 metal=vec3(.078,.079,.102)+pearl*(.21*diffuse+.09*broad+.092*bounce);
   metal+=vec3(.94,.93,1.)*(.34*panel+.071*gauss(key+.14,.09));
   metal+=env*.14+wash*.38+vec3(gr*.033);
   if(lid){
     col=metal+pearl*(.085+.13*gauss(sweep-.36,.64));
   }else{
     float bed=box(vec2(x,y-.39),vec2(1.435,.54));
     float pad=box(vec2(x,y+.594),vec2(.705,.379));
     float edgeRoll=1.-smoothstep(.0,.036,1.05-abs(y));
     col=metal*ao*(1.-.44*gauss(bed,.054));
     col+=spill(local.xy)*(.22+.15*fr)*hinge;
     if(id>5.5)col=col*.76+pearl*.029;
     col*=1.-.32*gauss(pad,.012);
     col+=edgeRoll*pearl*(.025+.44*panel);
   }
 }else if(abs(id-1.)<.5){
   col=vec3(.041,.043,.062)+env*.44+pearl*gauss(sweep+.13,.21)*.14;
   col*=.52+.48*smoothstep(-.083,.026,local.z);
 }else if(abs(id-2.)<.5||id>13.5){
   float glint=gauss(x+.47*y+lightRig.w,.19);
   float flank=gauss(x-.63*y-.54-lightRig.w,.4);
   // Filter narrow softbox highlights across the sub-pixel rolled edge.
   vec3 band=env*(.61+.55*fr);
   float rollOff=smoothstep(.79,1.,max(abs(x)/1.63,abs(y)/1.05));
   vec3 broadLight=pearl*(.32+.26*gauss(sweep+.4,.36))+
      pink*.32*gauss(x+1.14,.91)+blue*.34*gauss(x-1.2,.91);
   band=mix(band,broadLight,rollOff*(id<2.5?.76:.43));
   col=vec3(.081)+band+wash*.52+pearl*(.09+.86*glint+.36*flank);
 }else if(abs(id-3.)<.5){col=vec3(.009,.009,.016)+env*.019;}
 else if(abs(id-4.)<.5){
   float label=texture2D(keys,tc).r;
   float cap=smoothstep(.059,.086,local.z);
   float ribbon=gauss(x-.4*y+lightRig.w,.55);
   col=(vec3(.037,.037,.054)+env*.051+vec3(.035)*diffuse+wash*.095+pearl*(ribbon*.083))*(.28+.72*cap)*ao;
   col+=fr*env*.15*ao+spill(local.xy)*.065*cap+label*vec3(.81,.84,.98)*(.62+.38*ao);
 }
 else if(id>6.5&&id<7.5)col=vec3(.69,.86,1.);
 else if(abs(id-11.)<.5)col=vec3(.014,.014,.022)+env*.058+fr*.19;
 else if(abs(id-12.)<.5){
   col=display(tc);
   float rim=gauss(tc.y-1.,.042)*.072+gauss(tc.y,.024)*.034;
   float line=tc.x-.29+tc.y*.36+.38*r.x+.17*sin(t);
   float gloss=gauss(line,.18)*.069+gauss(line-.158,.025)*.03;
   col+=pearl*(gloss+rim)+.022*env+fr*.19;
   col*=1.-.25*gauss(tc.y,.039);
 } else if(abs(id-13.)<.5)col=env*.33+vec3(.02,.07,.15);
 gl_FragColor=vec4(col,1.);
}`;
function createNotebook(canvas, geometry, legend) {
 const gl=canvas.getContext('webgl',{antialias:true, alpha:true, powerPreference:'low-power', preserveDrawingBuffer:false});
 if(!gl) return;
 const prog=gl.createProgram();
 function attach(type,source) {
  const sh=gl.createShader(type);
  gl.shaderSource(sh,source);
  gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(prog,sh);
 }
 attach(gl.VERTEX_SHADER,VS);attach(gl.FRAGMENT_SHADER,FS);
 gl.bindAttribLocation(prog,0,'p');
 gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);
 // One low-cost softbox behind the lid. It follows the actual lid centre
 // in projection, without full-resolution blur textures or offscreen passes.
 const halo=gl.createProgram();
 const lightShader=(type,src)=>{
   const sh=gl.createShader(type);
   gl.shaderSource(sh,src);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
   gl.attachShader(halo,sh);
 };
 lightShader(gl.VERTEX_SHADER,`
 attribute vec2 plane;
 uniform vec4 pose,zoom;
 varying vec2 uv,coord;
 mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
 void main(){
   vec3 c=vec3(0.,1.005+cos(pose.x),.098+sin(pose.x)-zoom.z);
   c.xy=rot(pose.y)*c.xy;
   c.yz=rot(pose.z-1.570796327)*c.yz;
   c.xy=rot(pose.w)*c.xy+zoom.xy;
   vec2 center=c.xy*vec2(1.,1.25)*zoom.w*8.5/(8.5-c.z);
   coord=plane;
   uv=rot(-pose.w)*(plane-center)*vec2(1.,.8);
   gl_Position=vec4(plane,.995,1.);
 }`);
 lightShader(gl.FRAGMENT_SHADER,`
 precision mediump float;
 varying vec2 uv,coord;
 uniform vec4 power;
 void main(){
   vec2 p=uv;
   vec2 d=abs(p)-vec2(.435,.214);
   float dist=length(max(d,0.))+min(max(d.x,d.y),0.);
   float flare=exp(-max(0.,dist)*6.65);
   float strength=(.18+.38*power.y+.82*power.z)*(1.-smoothstep(.76,1.,max(abs(coord.x),abs(coord.y))));
   float side=smoothstep(-.32,.42,p.x+.1*sin(power.w)+.34*p.y);
   vec3 c=mix(vec3(.231,.04,.17),vec3(.056,.098,.25),side);
   c+=vec3(.058,.021,.072)*exp(-12.*abs(p.y+.29));
   float a=flare*strength;
   gl_FragColor=vec4((c+.012)*a,.35*a);
 }`);
 gl.bindAttribLocation(halo,0,'plane');
 gl.linkProgram(halo);
 if(!gl.getProgramParameter(halo,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(halo));
 const plane=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,plane);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const HU=Object.fromEntries(['pose','zoom','power'].map(k=>[k,gl.getUniformLocation(halo,k)]));
 const [nverts,count]=new Uint32Array(geometry,0,2);
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(geometry,8,nverts*16),gl.STATIC_DRAW);
 for(const [name,size,type,norm,offset] of [['p',3,gl.SHORT,false,0],['n',3,gl.BYTE,true,6],['slot',1,gl.UNSIGNED_BYTE,false,9],['uv',2,gl.UNSIGNED_SHORT,true,10]]){
   const attr=gl.getAttribLocation(prog,name);
   gl.vertexAttribPointer(attr,size,type,norm,16,offset);
   gl.enableVertexAttribArray(attr);
 }
 const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(geometry,8+nverts*16),gl.STATIC_DRAW);
 const tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex);
 const atlas=document.createElement('canvas');
 atlas.width=2048;atlas.height=512;
 atlas.getContext('2d').drawImage(legend,0,0,atlas.width,atlas.height);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 const U=Object.fromEntries(['pose','zoom','power','lightRig'].map(k=>[k,gl.getUniformLocation(prog,k)]));
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
 const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
 function draw(time,mx=0,my=0,scroll=0) {
   const t=Math.max(0,time);
   const swing=ease((t-.05)/1.52);
   const open=swing+.058*Math.sin(Math.PI*ease((t-1.21)/.62));
   const reveal=ease((t-1.95)/.57);
   const idle=t*.84;
   const yaw=-.84+.51*swing+.105*Math.sin(idle-3.1)+mx*.21+scroll*.64;
   const pitch=.48-.102*swing+.027*Math.sin(idle*.85)+my*.08+scroll*.12;
   const roll=-.24+.17*swing+.033*Math.sin(idle*.77)+mx*.036-.13*scroll;
   const a=3.085-1.781*open+.016*Math.sin(idle*.79);
   gl.viewport(0,0,canvas.width,canvas.height);
   gl.clearColor(0,0,0,0);
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   const camera=(u)=>{
   gl.uniform4f(u.pose,a,yaw,pitch,roll);
   gl.uniform4f(u.zoom,.01+mx*.064+.031*Math.sin(idle*.92),-.035+.046*Math.sin(idle*1.17)-my*.054,.15+.67*swing,.374+.020*swing-.02*scroll);
   gl.uniform4f(u.power,t,ease((t-1.07)/.25)*(1-ease((t-1.91)/.22)),reveal,idle*.45);
   };
   gl.useProgram(prog);
   gl.bindBuffer(gl.ARRAY_BUFFER,buf);
   gl.vertexAttribPointer(0,3,gl.SHORT,false,16,0);
   camera(U);
   const sa=Math.sin(a),ca=Math.cos(a);
   const penumbra=1.005+2.04*(ca-sa*(.53+.075*Math.sin(idle*.83)-.1*yaw));
   gl.uniform4f(U.lightRig,sa,ca,penumbra,1.68*Math.sin(idle*.86)+yaw*.86);
   gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
   gl.useProgram(halo);
   gl.bindBuffer(gl.ARRAY_BUFFER,plane);
   gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
   camera(HU);
   gl.depthMask(false);
   gl.drawArrays(gl.TRIANGLES,0,3);
   gl.depthMask(true);
 }
 return draw;
}
/* Live stage */
(async()=>{
 const wrap=document.getElementById('magnetWrap');
 const canvas=wrap.querySelector("canvas");
 const still=document.getElementById("still");
 const reduce=matchMedia("(prefers-reduced-motion: reduce)");
 const motion=matchMedia("(hover:hover) and (pointer:fine)");
 const mobile=matchMedia('(max-width:760px)');
 let backup=null;
 const fallback=(reason='paused')=>{
   wrap.classList.remove("ready");
   wrap.dataset.stage=reason;
   if(reduce.matches||navigator.connection?.saveData||reason==='context'){
     if(backup){backup.pause();backup.remove();backup=null}
     still.src='studio/open.webp';return
   }
   if(backup)return;
   const video=backup=document.createElement("video");
   video.className='boot';video.disablePictureInPicture=true;
   video.muted=true;video.playsInline=true;video.setAttribute('aria-hidden','true');
   video.src='studio/lid.mp4';
   const stopVideo=()=>{video.remove();still.src='studio/open.webp'};
   video.addEventListener('error',stopVideo,{once:true});
   video.addEventListener('playing',()=>video.classList.add('started'),{once:true});
   video.addEventListener('ended',()=>video.classList.add('settled'),{once:true});
   canvas.after(video);
   const vwatch=new IntersectionObserver(([e])=>{
     if(!video.isConnected||video.ended){vwatch.disconnect();return}
     if(e.isIntersecting&&!reduce.matches){video.play().catch(err=>{if(err.name!=='AbortError')stopVideo()})}
     else video.pause()
   });
   vwatch.observe(wrap);
   if(motion.matches)window.addEventListener('pointermove',ev=>{
     if(!video.isConnected||reduce.matches||scrollY>innerHeight)return;
     wrap.style.setProperty('--tilt',((ev.clientX/innerWidth-.5)*16).toFixed(2)+'deg');
     wrap.style.setProperty('--lift',((.5-ev.clientY/innerHeight)*10).toFixed(2)+'deg')
   },{passive:true});
   reduce.addEventListener('change',()=>fallback("preference"),{once:true});
 };
 let id=0,visible=true,start=0,last=0,mx=0,my=0,dx=0,dy=0,needsSize=true;
 const stop=()=>{cancelAnimationFrame(id);id=0};
 canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();stop();visible=false;fallback('context')});
 try {
  if(reduce.matches||navigator.connection?.saveData)return fallback();
  const legend=new Image();legend.src="studio/legends.png";
  const mesh=async()=>{
    if('DecompressionStream' in window){
      try{
        const res=await fetch("studio/notebook.pack");
        if(res.ok)return await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()
      }catch{}
    }
    const res=await fetch("studio/notebook.bin");
    if(!res.ok)throw Error('Missing mesh');
    return res.arrayBuffer();
  };
  const [data]=await Promise.all([mesh(),legend.decode()]);
  if(reduce.matches)return fallback();
  const draw=createNotebook(canvas,data,legend);
  if(!draw)return fallback("video");
  const small=(navigator.deviceMemory||8)<=3||navigator.hardwareConcurrency<=4;
  let next=0;
  function size(){
   const limit=mobile.matches?(small?936:1200):1710;
   const scale=Math.min(mobile.matches&&!small?2.75:2,Math.max(1.6,devicePixelRatio));
   const w=Math.min(Math.round(wrap.getBoundingClientRect().width*scale),limit);
   if(w>0&&canvas.width!==w){canvas.width=w;canvas.height=Math.round(w*.8)}
   needsSize=false;
  }
  function frame(t){
    id=0;
    if(document.hidden||!visible||reduce.matches)return;
    const age=(t-start)/1000;
    const period=1000/((age<2.8&&!small)||Math.abs(dx-mx)+Math.abs(dy-my)>.01?60:30);
    if(t+.6>=next||needsSize){
     next=(next>0&&Math.abs(t-next)<period?next:t)+period;
     if(needsSize)size();
     const k=1-Math.exp(-Math.min(t-last,70)*.0076);
     mx+=(dx-mx)*k;my+=(dy-my)*k;
     draw(age,mx,my,Math.max(0,Math.min(1,window.scrollY/innerHeight)));
     last=t;
    }
    id=requestAnimationFrame(frame);
  }
  const restart=()=>{
    stop();
    if(reduce.matches){fallback();return}
    if(visible&&!document.hidden){
     size();draw((performance.now()-start)/1000,mx,my,Math.min(1,scrollY/innerHeight));
     wrap.classList.add("ready");id=requestAnimationFrame(frame)
    }
  };
  size();draw(0);start=last=performance.now();
  wrap.classList.add("ready");
  id=requestAnimationFrame(frame);
  const MAGNET_PADDING=150,MAGNET_STRENGTH=3;
  function handleMouseMove(e){
    if(!visible||!motion.matches||reduce.matches)return;
    const r=wrap.getBoundingClientRect();
    const x=(e.clientX-r.left-r.width/2)/(r.width/2+MAGNET_PADDING);
    const y=(e.clientY-r.top-r.height/2)/(r.height/2+MAGNET_PADDING);
    dx=Math.tanh(x*5/MAGNET_STRENGTH);dy=Math.tanh(y*5/MAGNET_STRENGTH);
  }
  window.addEventListener("pointermove",handleMouseMove,{passive:true});
  document.documentElement.addEventListener("pointerleave",()=>dx=dy=0);
  addEventListener("resize",()=>needsSize=true,{passive:true});
  document.addEventListener('visibilitychange',restart);
  reduce.addEventListener('change',restart);
  new IntersectionObserver(([e])=>{if(visible!==e.isIntersecting){visible=e.isIntersecting; restart()}}).observe(wrap);
 }catch{fallback("backup")}
})();
