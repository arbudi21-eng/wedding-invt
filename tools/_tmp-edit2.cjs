const fs=require('fs');
const p='designs/29-open-invitation.html';
let s=fs.readFileSync(p,'utf8');
const old=`const tr=$('#track');if(tr){tr.textContent='';const dt=$('#dots');if(dt)dt.textContent='';const ph=EVENT.photos.length?EVENT.photos:[];ph.forEach((src,i)=>{const c=document.createElement('div');c.className='slide';const beat=EVENT.story[i]||{};const title=beat.title||'';const text=String(beat.text||'').split(/\\\\n+/).filter(Boolean).join(' ');c.innerHTML='<div class="card">'+(src?'<img src="'+src+'" alt="">':'')+'</div><div class="st"><h3 class="cp">'+title+'</h3><p class="sp">'+text+'</p></div>';tr.appendChild(c);if(dt)dt.appendChild(document.createElement('i'))});
  const dotsEl=$('#dots');if(dotsEl&&tr.children.length){const upd=()=>{const cs=[...tr.children],mid=tr.scrollLeft+tr.clientWidth/2;let k=0,b=1e9;cs.forEach((c,i)=>{const d=Math.abs(c.offsetLeft+c.offsetWidth/2-mid);if(d<b){b=d;k=i}});[...dotsEl.children].forEach((e,i)=>e.classList.toggle('on',i===k))};tr.addEventListener('scroll',upd,{passive:true});upd()}}`;
const neu=`const tr=$('#track');if(tr){tr.textContent='';const dt=$('#dots');if(dt)dt.textContent='';const ph=EVENT.photos.length?EVENT.photos:[];ph.forEach((src,i)=>{if(!src)return;const beat=EVENT.story[i]||{};const title=beat.title||'';const text=String(beat.text||'').split(/\\\\n+/).filter(Boolean).join(' ');const c=document.createElement('div');c.className='slide';c.innerHTML='<div class="card"><img src="'+src+'" alt="" loading="lazy"></div><div class="st"><h3 class="cp">'+title+'</h3><p class="sp">'+text+'</p></div>';tr.appendChild(c);if(dt)dt.appendChild(document.createElement('i'))});
  const dotsEl=$('#dots');if(dotsEl&&tr.children.length){const upd=()=>{const cs=[...tr.children],mid=tr.scrollLeft+tr.clientWidth/2;let k=0,b=1e9;cs.forEach((c,i)=>{const d=Math.abs(c.offsetLeft+c.offsetWidth/2-mid);if(d<b){b=d;k=i}});[...dotsEl.children].forEach((e,i)=>e.classList.toggle('on',i===k))};tr.addEventListener('scroll',upd,{passive:true});upd()}}`;
if(!s.includes(old)){console.log('OLD NOT FOUND');process.exit(1);}
s=s.replace(old,neu);
// also remove the separate #sc text rendering block (story text without photo not needed)
s=s.replace(" const sc=$('#sc');sc.textContent='';EVENT.story.forEach(c=>{const d=h('div','ch');d.append(h('h3',0,c.title));String(c.text).split(/\\\\n+/).forEach(p=>p.trim()&&d.append(h('p','sp',p)));sc.append(d)});", " const sc=$('#sc');if(sc)sc.textContent='';");
fs.writeFileSync(p,s,'utf8');
console.log('done');
