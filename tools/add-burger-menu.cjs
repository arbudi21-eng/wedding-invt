const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'designs');

const LABELS = {
  hero:    ['Beranda', 'Home'],
  intro:   ['Cerita', 'Story'],
  man:     ['Mempelai Pria', 'Groom'],
  woman:   ['Mempelai Wanita', 'Bride'],
  people:  ['Mempelai', 'Couple'],
  details: ['Acara', 'Details'],
  gallery: ['Galeri', 'Gallery'],
  film:    ['Film', 'Film'],
  album:   ['Album', 'Album'],
  closing: ['RSVP', 'RSVP'],
  wishes:  ['Ucapan', 'Wishes'],
  gift:    ['Hadiah', 'Gift'],
};
const ORDER = ['hero','intro','man','woman','people','details','gallery','film','album','closing','wishes','gift'];

const MENU_CSS = `
/* burger menu */
.menu-btn{position:fixed;top:calc(1rem + env(safe-area-inset-top,0px));left:1rem;z-index:60;width:44px;height:44px;border-radius:50%;border:1px solid var(--line,rgba(0,0,0,.15));background:var(--bg,var(--paper,#fff));color:var(--ink,#222);cursor:pointer;display:grid;place-items:center;padding:0;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
.menu-btn i,.menu-btn i::before,.menu-btn i::after{display:block;width:18px;height:2px;background:currentColor;border-radius:2px;content:"";transition:transform .25s,opacity .25s}
.menu-btn i{position:relative}.menu-btn i::before{position:absolute;top:-6px;left:0}.menu-btn i::after{position:absolute;top:6px;left:0}
.menu-btn[aria-expanded="true"] i{background:transparent}.menu-btn[aria-expanded="true"] i::before{top:0;transform:rotate(45deg)}.menu-btn[aria-expanded="true"] i::after{top:0;transform:rotate(-45deg)}
.menu-nav{position:fixed;top:calc(4rem + env(safe-area-inset-top,0px));left:1rem;z-index:60;min-width:200px;max-width:min(280px,calc(100vw - 2rem));padding:.6rem;background:var(--bg,var(--paper,#fff));color:var(--ink,#222);border:1px solid var(--line,rgba(0,0,0,.15));border-radius:14px;box-shadow:0 8px 32px rgba(0,0,0,.12)}
.menu-nav[hidden]{display:none}
.menu-nav a{display:block;padding:.55rem .75rem;border-radius:8px;text-decoration:none;color:inherit;font:500 .9rem/1.3 var(--sans,system-ui,sans-serif);letter-spacing:.01em}
.menu-nav a:hover,.menu-nav a:focus-visible{background:var(--line,rgba(0,0,0,.08));color:var(--clay,var(--gold,var(--accent,var(--ink,#222))));outline:none}
body.locked .menu-btn,body.locked .menu-nav{display:none!important}
@media(max-width:480px){.menu-nav{left:.75rem;right:.75rem;max-width:none}}
@media print{.menu-btn,.menu-nav{display:none!important}}
`;

function buildMenuHtml(ids) {
  const links = ids.map(id => {
    const [idLabel, enLabel] = LABELS[id] || [id, id];
    return `  <a href="#${id}" data-mid="${id}"><span data-mnav="${id}" data-id="${idLabel}" data-en="${enLabel}">${idLabel}</span></a>`;
  }).join('\n');
  return `\n<button id="menuBtn" class="menu-btn" aria-label="Menu" aria-expanded="false" aria-controls="menuNav"><i></i></button>\n<nav id="menuNav" class="menu-nav" hidden>\n${links}\n</nav>\n`;
}

function buildMenuJs() {
  return `
/* burger menu */
(()=>{const b=document.getElementById('menuBtn'),n=document.getElementById('menuNav');if(!b||!n)return;
const close=()=>{b.setAttribute('aria-expanded','false');n.hidden=true};
const open=()=>{b.setAttribute('aria-expanded','true');n.hidden=false};
b.addEventListener('click',()=>n.hidden?open():close());
n.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>close()));
document.addEventListener('click',e=>{if(!n.hidden&&!n.contains(e.target)&&e.target!==b&&!b.contains(e.target))close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!n.hidden){close();b.focus()}});
const sync=()=>{const id=document.documentElement.lang==='id';b.setAttribute('aria-label',id?'Buka menu':'Open menu');n.querySelectorAll('[data-mnav]').forEach(s=>{s.textContent=id?s.dataset.id:s.dataset.en})};
sync();new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();`;
}

function collectSectionIds(html) {
  const found = [];
  const seen = new Set();
  // Add details id to countdown section if needed
  let out = html;
  const hasDetails = /id="details"/.test(out);
  const hasCount = /id="count"/.test(out);
  if (!hasDetails && hasCount) {
    // give the nearest section containing count an id="details" if it lacks id
    out = out.replace(/<section(\s[^>]*class="rv"[^>]*)>(\s*<h2[^>]*data-t="cd")/, (m, attrs, h2) => {
      if (/\bid=/.test(attrs)) return m;
      return `<section id="details"${attrs}>${h2}`;
    });
  }
  const re = /<section[^>]*\bid="([^"]+)"[^>]*>/g;
  let m;
  while ((m = re.exec(out))) {
    const id = m[1];
    if (LABELS[id] && !seen.has(id)) { seen.add(id); found.push(id); }
  }
  found.sort((a,b)=>ORDER.indexOf(a)-ORDER.indexOf(b));
  return { out, ids: found };
}

function inject(file) {
  const p = path.join(dir, file);
  let html = fs.readFileSync(p, 'utf8');
  if (html.includes('id="menuBtn"')) return { file, skipped: true };

  const { out, ids } = collectSectionIds(html);
  html = out;
  if (!ids.length) return { file, skipped: true, reason: 'no sections' };

  const menuHtml = buildMenuHtml(ids);
  const menuJs = buildMenuJs();

  // insert CSS before </style>
  const styleIdx = html.indexOf('</style>');
  if (styleIdx === -1) return { file, skipped: true, reason: 'no style' };
  html = html.slice(0, styleIdx) + MENU_CSS + html.slice(styleIdx);

  // insert HTML before main script (before last <script> that contains parse())
  // place menu before #lang button if present, else before <script>
  const langIdx = html.indexOf('<button id="lang"');
  if (langIdx !== -1) {
    html = html.slice(0, langIdx) + menuHtml + html.slice(langIdx);
  } else {
    const scriptIdx = html.lastIndexOf('<script>');
    html = html.slice(0, scriptIdx) + menuHtml + html.slice(scriptIdx);
  }

  // insert JS before parse(); in main script
  const parseIdx = html.lastIndexOf('parse();');
  if (parseIdx !== -1) {
    html = html.slice(0, parseIdx) + menuJs + '\n' + html.slice(parseIdx);
  } else {
    // fallback: add script before </body>
    html = html.replace('</body>', `<script>${menuJs}</script>\n</body>`);
  }

  fs.writeFileSync(p, html, 'utf8');
  return { file, ids };
}

// export for build-designs patching / reuse
module.exports = { MENU_CSS, buildMenuHtml, buildMenuJs, collectSectionIds, LABELS, ORDER };

if (require.main === module) {
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.html')).sort();
  let changed = 0;
  for (const f of files) {
    const r = inject(f);
    if (r.skipped) console.log('skip', r.file, r.reason || '');
    else { console.log('ok', r.file, r.ids.join(',')); changed++; }
  }
  console.log('changed', changed);
}
