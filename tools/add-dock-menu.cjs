// Adds the bottom "dock" menu bar (from design 29-open-invitation) to every
// design. The dock mirrors the burger menu links, highlights the section in
// view, and only appears once the cover is opened (body.locked is removed).
//
// Usage: node tools/add-dock-menu.cjs   (run from project root)
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'designs');

const DOCK_CSS = `
/* dock menu */
#dock{position:fixed;z-index:45;left:50%;transform:translateX(-50%);bottom:calc(.8rem + env(safe-area-inset-bottom,0px));display:flex;gap:.15rem;max-width:calc(100% - 1rem);overflow-x:auto;background:var(--bg,var(--paper,#fff));border:1px solid var(--line,rgba(0,0,0,.12));padding:.35rem;border-radius:99px;box-shadow:0 8px 28px rgba(0,0,0,.2);scrollbar-width:none;-webkit-overflow-scrolling:touch}
#dock::-webkit-scrollbar{display:none}
#dock[hidden]{display:none}
#dock a{font:500 .6rem var(--sans,system-ui,sans-serif);letter-spacing:.08em;text-transform:uppercase;padding:.6rem .75rem;border-radius:99px;color:var(--ink,#222);text-decoration:none;white-space:nowrap}
#dock a.on{background:var(--clay,var(--gold,var(--accent,var(--mocha,var(--ink,#222)))));color:var(--bg,#fff)}
body.locked #dock{display:none!important}
body.has-dock{padding-bottom:calc(4.6rem + env(safe-area-inset-bottom,0px))}
@media(max-width:480px){#dock a{padding:.55rem .6rem;letter-spacing:.05em}}
@media print{#dock{display:none!important}}
`;

const DOCK_JS = `
/* dock menu */
(()=>{const n=document.getElementById('menuNav'),d=document.getElementById('dock');if(!n||!d)return;
const sync=()=>{const id=document.documentElement.lang==='id';d.querySelectorAll('[data-mnav]').forEach(s=>{s.textContent=id?s.dataset.id:s.dataset.en})};
const build=()=>{d.textContent='';n.querySelectorAll('a').forEach(a=>{const s=a.querySelector('[data-mnav]'),href=a.getAttribute('href');if(!s||!href)return;const b=document.createElement('a');b.href=href;b.dataset.mid=a.dataset.mid||'';const sp=document.createElement('span');sp.setAttribute('data-mnav',s.dataset.mnav||'');sp.dataset.id=s.dataset.id||s.textContent;sp.dataset.en=s.dataset.en||s.textContent;sp.textContent=s.textContent;b.append(sp);d.append(b)});sync()};
let started=false;
const start=()=>{if(started||!('IntersectionObserver'in window))return;started=true;
const links=[...d.querySelectorAll('a')];
const ob=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;links.forEach(a=>{const on=a.getAttribute('href')==='#'+e.target.id;a.classList.toggle('on',on);if(on){const left=a.offsetLeft-(d.clientWidth-a.offsetWidth)/2;if(d.scrollTo)d.scrollTo({left:left,behavior:'smooth'})}})}),{rootMargin:'-45% 0px -45% 0px'});
document.querySelectorAll('section[id]').forEach(s=>ob.observe(s))};
const show=()=>{const locked=document.body.classList.contains('locked');d.hidden=locked;document.body.classList.toggle('has-dock',!locked);if(!locked)start()};
build();show();
new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
new MutationObserver(show).observe(document.body,{attributes:true,attributeFilter:['class']});
})();`;

function inject(file) {
  const p = path.join(dir, file);
  let html = fs.readFileSync(p, 'utf8');
  if (html.includes('id="dock"')) return { file, skipped: true, reason: 'already has dock' };

  let changed = false;

  if (!html.includes('/* dock menu */')) {
    const styleIdx = html.indexOf('</style>');
    if (styleIdx === -1) return { file, skipped: true, reason: 'no style' };
    html = html.slice(0, styleIdx) + DOCK_CSS + html.slice(styleIdx);
    changed = true;
  }

  if (!html.includes('id="dock"')) {
    const navMatch = html.match(/(<nav id="menuNav"[^>]*>[\s\S]*?<\/nav>)/);
    if (!navMatch) return { file, skipped: true, reason: 'no burger nav' };
    html = html.replace(navMatch[1], navMatch[1] + '\n<nav id="dock" class="dock" hidden></nav>');
    changed = true;
  }

  if (!html.includes('/* dock menu */') || !html.includes('const n=document.getElementById(\'menuNav\'),d=document.getElementById(\'dock\')')) {
    const parseIdx = html.lastIndexOf('parse();');
    if (parseIdx !== -1) {
      html = html.slice(0, parseIdx) + DOCK_JS + '\n' + html.slice(parseIdx);
    } else {
      html = html.replace('</body>', '<script>' + DOCK_JS + '</script>\n</body>');
    }
    changed = true;
  }

  if (!changed) return { file, skipped: true, reason: 'nothing to do' };
  fs.writeFileSync(p, html, 'utf8');
  return { file };
}

module.exports = { DOCK_CSS, DOCK_JS, inject };

if (require.main === module) {
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.html')).sort();
  let changed = 0;
  for (const f of files) {
    const r = inject(f);
    if (r.skipped) console.log('skip', r.file, r.reason || '');
    else { console.log('ok', r.file); changed++; }
  }
  console.log('changed', changed);
}
