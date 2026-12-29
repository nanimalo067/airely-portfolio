(()=>{
"use strict";
const all=(sel,root=document)=>Array.from(root.querySelectorAll(sel));
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
const clamp=v=>Math.min(1,Math.max(0,v));
const marqueeSection=document.getElementById('marqueeSection');
const rows=all('.marquee-row');
const about=document.getElementById('about');
const decor=all('.about-decor img');
const textContainer=document.getElementById('animatedText');
const cards=all('.project-card');
const projects=document.getElementById('projectCards');
const text=textContainer.textContent;
const letters=[];
let rAF=0;
for(const a of all('a[href^="#"]')){
 a.addEventListener('click',ev=>{
   if(ev.button||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
   const dest=document.getElementById(a.hash.slice(1));
   if(!dest)return;
   ev.preventDefault();
   if(location.hash!==a.hash){try{history.pushState(null,'',a.hash)}catch{}}
   dest.tabIndex=-1;
   dest.focus({preventScroll:true});
   dest.scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'});
 });
}
for(const row of rows){
 row.addEventListener("focusin",event=>{
   if(!event.target.matches(':focus-visible')||reduce.matches)return;
   const {offsetWidth:w,offsetLeft:left}=event.target;
   const x=Math.min(row.scrollWidth-innerWidth,Math.max(0,left+w*.5-innerWidth*.5));
   row.style.transform='translate3d('+(-x)+'px,0,0)'
 });
 row.addEventListener("focusout",()=>requestAnimationFrame(render))
}
// The supplied reveal, with a no-motion path and a no-script baseline.
if('IntersectionObserver' in window&&!reduce.matches){
 const fadeObserver=new IntersectionObserver((entries)=>{
  for(const entry of entries)if(entry.isIntersecting){
   const el=entry.target;
   el.style.transitionDelay=(Number(el.dataset.delay)||0)+'ms';
   el.classList.add("visible");
   fadeObserver.unobserve(el);
  }
 },{rootMargin:'50px',threshold:0});
 all('.fade-in').forEach(el=>fadeObserver.observe(el));
}else all('.fade-in').forEach(el=>el.classList.add('visible'));
window.airelyReady=true;
const normalize=()=>document.documentElement.classList.remove('js');
if(!('IntersectionObserver'in window)){normalize();return}
if(!reduce.matches&&!navigator.connection?.saveData){
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const s=document.createElement('script');
    s.src="studio/laptop.js";
    s.onerror=()=>document.getElementById('still').src="studio/open.webp";
    document.head.append(s);
 }));
}else document.getElementById('still').src='studio/open.webp';
function initParagraph(){
 const fragment=document.createDocumentFragment();
 const copy=document.createElement('span'); copy.className='assist';copy.textContent=text;fragment.append(copy);
 text.split(' ').forEach((word,index)=>{
   if(index)fragment.append(' ');
   const w=document.createElement('span');w.setAttribute('aria-hidden','true');w.className='word';
   for(const c of word){
     const span=document.createElement('span');
     span.className='char';span.textContent=c;w.append(span);letters.push(span);
   }
   fragment.append(w)
 });
 textContainer.replaceChildren(fragment)
}
if(!reduce.matches)initParagraph();
let sections=[],laps=[],ranges=[],aboutRange=[],railRange=[],step=0,rim=0;
function measure(){
 const y=scrollY,view=innerHeight;
 const [mr,ab,tx]=[marqueeSection,about,textContainer].map(e=>e.getBoundingClientRect());
 railRange=[mr.top+y-view,mr.height+view];
 aboutRange=[ab.top+y-view,ab.height+view,tx.top+y-view*.83,Math.min(view*.35+tx.height*.21,view*.55)];
 laps=rows.map(e=>Math.max(0,e.scrollWidth-innerWidth));
 const props=getComputedStyle(cards[0].parentNode);
 const t=parseFloat(props.top)||0;
 rim=t;step=(parseFloat(getComputedStyle(cards[1].parentNode).top)||t)-t;
 const offset=projects.getBoundingClientRect().top+y-rim;
 let top=offset;sections=cards.map((e,i)=>{const a=top-step*i;top+=e.parentNode.getBoundingClientRect().height;return a});
 ranges=cards.map(e=>e.offsetHeight);
 render();
}
function handleMarqueeScroll(y){
 const p=clamp((y-railRange[0])/railRange[1]);
 for(const [i,row] of rows.entries()){
   if(row.querySelector(':focus-visible'))continue;
   const travel=Math.min(laps[i]*.80,railRange[1]*.32);
   const v=laps[i]*.5+(p-.5)*(i?1:-1)*travel;
   row.style.transform='translate3d('+(-v)+'px,0,0)';
 }
}
let lastProgress=-1;
function handleTextScroll(y){
 const p=clamp((y-aboutRange[2])/aboutRange[3]);
 if(p!==lastProgress)for(let i=0;i<letters.length;i++){
    const a=clamp((p*1.14-i/letters.length)/.14);
    const v=(.20+.8*a).toFixed(2);
    if(letters[i].dataset.alpha!==v){letters[i].dataset.alpha=v;letters[i].style.opacity=v}
 }
 lastProgress=p;
 const move=(clamp((y-aboutRange[0])/aboutRange[1])-.5);
 decor.forEach((img,i)=>{img.style.setProperty('--float','translate3d(0,'+move*(i%2?70:-65)+'px,0) rotate('+move*(i%2?-26:36)+'deg)')})
}
function handleProjectScale(y){
 cards.forEach((e,i)=>{
   const next=sections[i+1];
   const p=next===undefined?0:clamp((y-next+ranges[i])/(ranges[i]+1));
   const tail=next===undefined?0:clamp((y-next)/(sections.at(-1)-next||1));
   const scale=1-.036*p-.015*tail*(cards.length-i-2);
   e.style.transform='scale('+scale.toFixed(5)+')';
 })
}
function render(){
 rAF=0;
 if(reduce.matches)return;
 const y=window.scrollY;
 handleMarqueeScroll(y);
 handleTextScroll(y);
 if(step>0){handleProjectScale(y);syncPlayback()}
}
window.addEventListener("scroll",()=>{if(!rAF&&!reduce.matches)rAF=requestAnimationFrame(render)},{passive:true});
const resize=new ResizeObserver(()=>requestAnimationFrame(measure));
[...cards,about,projects,marqueeSection,document.querySelector('.services-section'),document.querySelector('.hero')].forEach(el=>resize.observe(el));
document.fonts.ready.then(measure);window.addEventListener('resize',measure);

const videos=all('.clip video');
const posterLoader=new IntersectionObserver(entries=>{
 for(const item of entries) if(item.isIntersecting){
   const el=item.target;el.poster=el.dataset.poster;posterLoader.unobserve(el)
 }
},{rootMargin:'85% 0px'});
const manual=new WeakMap(), seen=new Map();
let active=null;
function play(v){
 if(!v.poster)v.poster=v.dataset.poster;
 if(!v.src)v.src=v.dataset.file;
 v.muted=true;
 v.play().catch(()=>{});
}
function syncPlayback(){
 let best=0,candidate=null;
 seen.forEach((ratio,v)=>{if(ratio>.28&&ratio>=best){best=ratio;candidate=v}});
 if(step>0){
    let idx=-1;
    for(let i=0;i<sections.length;i++) if(scrollY>=sections[i]-.64*innerHeight)idx=i;
    if(idx>=0)candidate=(scrollY<sections.at(-1)+ranges.at(-1)+rim+step*idx-.11*innerHeight)?videos[idx]:null;
    else candidate=null
 }
 if(document.hidden)candidate=null;
 if(candidate===active)return;
 if(active)active.pause();
 active=candidate;
 if(active&&manual.get(active)!==false&&!reduce.matches&&!navigator.connection?.saveData)play(active)
}
const videoObserver=new IntersectionObserver(entries=>{
 for(const e of entries)seen.set(e.target,e.intersectionRatio);
 syncPlayback()
},{threshold:[0,.16,.29,.45,.6,.75,.9,.98,1]});
videos.forEach((v,i)=>{
 const b=v.parentElement.nextElementSibling;
 const reflect=()=>{
   b.classList.toggle('playing',!v.paused);
   b.setAttribute('aria-label',(v.paused?'Воспроизвести':'Остановить')+' видео '+b.dataset.title);
 };
 b.hidden=false;reflect();
 v.addEventListener('play',reflect);v.addEventListener('pause',reflect);
 b.addEventListener('click',()=>{
   if(!v.paused){manual.set(v,false);v.pause();return}
   if(active&&active!==v)active.pause();
   active=v;manual.set(v,true);play(v)
 });
 posterLoader.observe(v);videoObserver.observe(v);
});
document.addEventListener('visibilitychange',syncPlayback);
measure();
reduce.addEventListener('change',()=>{
 if(reduce.matches){
   videos.forEach(v=>v.pause());rows.forEach(row=>row.style.transform='translateX(-8vw)');
   decor.forEach(im=>im.style.removeProperty('--float'));
 }else{
   if(!letters.length)initParagraph();lastProgress=-1;
   all('.fade-in').forEach(e=>e.classList.add('visible'));
   active=null;syncPlayback()
 }
 requestAnimationFrame(measure)
});
cards.forEach((card,i)=>card.addEventListener('focusin',e=>{
 if(e.target.matches(':focus-visible')&&step>0){
   const jump=sections[i]-Math.min(20,rim);
   if(Math.abs(scrollY-jump)>50)window.scrollTo({top:jump,behavior:'instant'})
 }
}));
})();
