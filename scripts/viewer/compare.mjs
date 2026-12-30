// node scripts/viewer/compare.mjs : review/gallery-v35/index.html, V3.4 beside V3.5. Opens with a double click: no server, no network, nothing of it is in the site's build.
// Needs film.mjs run on both versions into review/films/v34 and v35, and the pictures in review/compare with their names.json.
import fs from 'node:fs';
const OUT = 'review/gallery-v35', PARTS = [
  ['home', 'Homepage', 'The whole page, scrolled at the same speed. In V3.5 the day is told by the dial, the gate writes a log, the prescription comes into focus.'],
  ['machine', 'The G, a regression check', 'The approved machine is unchanged. New: the light behind the board comes up a moment earlier, and the board says which table and which match.'],
  ['igri', 'IGRI Season 2', 'A saved result says who moved and why. Both ways to swap two teams stand side by side and keep their results.'],
  ['winter-arc', 'Winter Arc', 'The day is told once from waking to sleep. Moving one time shows how far every row went, and what stops it. One phone leads the shelf.'],
  ['gategard', 'GateGard', 'Something arrives, the rules are read, the answer is given and written down. Under 50 percent the answer is "Not sure" and the gate stays shut.'],
  ['medread', 'MedRead', 'What was read is quoted, with the likeness on a scale and the line it has to reach.'],
  ['about', 'About and the versions', 'V3.5 joins the archive, the sentence counts by itself, and every picture opens in the same viewer.'],
  ['contact', 'Contact and the closing', 'It now says who you are writing to. The rest was kept.'],
  ['pictures', 'Screenshots', 'On a phone a wide screen shows the part its text is about. A picture opens large and can be zoomed. V3.4 opened a bare file instead, so its film stays on the page.'],
];
for (const v of ['v34', 'v35']) { fs.mkdirSync(`${OUT}/films/${v}`, { recursive: true }); for (const [id] of PARTS) for (const s of ['wide', 'tall']) fs.copyFileSync(`review/films/${v}/${id}-${s}.mp4`, `${OUT}/films/${v}/${id}-${s}.mp4`); }
fs.mkdirSync(`${OUT}/pictures`, { recursive: true }); const names = JSON.parse(fs.readFileSync('review/compare/names.json', 'utf8')); for (const f of Object.keys(names)) fs.copyFileSync(`review/compare/${f}`, `${OUT}/pictures/${f}`);
const film = (v, id, name) => `<figure data-v="${v}"><video muted playsinline controls preload="metadata" data-src="films/${v}/${id}" aria-label="${name}, ${v === 'v34' ? 'V3.4' : 'V3.5'}"></video><figcaption>${v === 'v34' ? 'V3.4, before' : 'V3.5, now'}</figcaption></figure>`;
const pics = (id) => Object.entries(names).filter(([, n]) => n.part === id).map(([f, n]) => `<figure data-only="${n.shape}"><button><img loading="lazy" src="pictures/${f}" alt="${n.text}"></button><figcaption>${n.text}</figcaption></figure>`).join('');
fs.writeFileSync(`${OUT}/index.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>V3.4 and V3.5, side by side</title><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#141412;color:#eeece4;font:16px/1.5 system-ui,sans-serif;padding:0 clamp(16px,4vw,56px) 80px}h1{font-size:1.7rem;margin:22px 0 4px}h2{font-size:1.35rem;margin:0 0 4px}p{margin:0 0 12px;color:#b9b5aa;max-width:75ch}section{padding:36px 0;border-top:1px solid #3a372f;scroll-margin-top:150px}
.bar{position:sticky;top:0;z-index:2;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px 0;background:#141412f2}button,nav a{min-height:44px;padding:0 15px;border:1px solid #5d594f;background:#22221f;color:inherit;font:inherit;cursor:pointer}nav{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 20px}nav a{display:flex;align-items:center;text-decoration:none;border-color:transparent}button[aria-pressed=true]{background:#eeece4;color:#141412}button:focus-visible,a:focus-visible{outline:3px solid #e6843f;outline-offset:2px}.bar i{width:12px}
.films{display:flex;gap:14px}.films figure{flex:1 1 0;min-width:0}[data-shape=tall] .films figure{max-width:390px}figure{margin:0}video,img{display:block;width:100%;background:#22221f}figcaption{padding:8px 0;color:#b9b5aa;font-size:.92rem}[hidden]{display:none!important}
.do{display:flex;gap:8px;margin:0 0 12px}.pics{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));margin-top:14px}.pics button{display:block;width:100%;padding:0;border:0;cursor:zoom-in}.pics img{height:200px;object-fit:cover;object-position:top}
dialog{padding:0;border:0;width:100vw;height:100dvh;max-width:none;max-height:none;background:#0c0c0b;overflow:auto}dialog img{width:auto;max-width:100%;margin:auto;cursor:zoom-in}dialog.big img{max-width:none;cursor:zoom-out}dialog button{position:fixed;right:16px;top:16px}</style>
<body data-shape="wide"><h1>V3.4 and V3.5, side by side</h1><p>Every film is the real site doing the same visit, recorded live in Chrome on this Mac. The phone is an emulated 390 by 844, not a real one. Choose a size and a speed, then play a section: both films start together.</p>
<div class="bar"><button data-shape="wide" aria-pressed="true">Desktop</button><button data-shape="tall" aria-pressed="false">Mobile</button><i></i>${[['both', 'Both'], ['v34', 'V3.4'], ['v35', 'V3.5']].map(([v, n]) => `<button data-show="${v}" aria-pressed="${v === 'both'}">${n}</button>`).join('')}<i></i>${[1, .5, .25].map((v) => `<button data-speed="${v}" aria-pressed="${v === 1}">${v}×</button>`).join('')}</div>
<nav aria-label="Sections">${PARTS.map(([id, n]) => `<a href="#${id}">${n}</a>`).join('')}</nav>
${PARTS.map(([id, n, t]) => `<section id="${id}"><h2>${n}</h2><p>${t}</p><div class="do"><button data-play>Play both</button><button data-stop>Pause</button><button data-again>From the start</button></div><div class="films">${film('v34', id, n)}${film('v35', id, n)}</div>${pics(id) ? `<div class="pics">${pics(id)}</div>` : ''}</section>`).join('')}
<dialog aria-label="Enlarged picture"><button>Close</button><img alt=""></dialog><script>
const q=(s,r=document)=>[...r.querySelectorAll(s)],one=(s,r=document)=>r.querySelector(s);let shape='wide',speed=1;
const press=(list,on)=>list.forEach(b=>b.setAttribute('aria-pressed',b===on));
const load=()=>{document.body.dataset.shape=shape;q('video').forEach(v=>{v.src=v.dataset.src+'-'+shape+'.mp4';v.defaultPlaybackRate=v.playbackRate=speed});q('[data-only]').forEach(f=>f.hidden=f.dataset.only!==shape&&f.dataset.only!=='')};
q('.bar [data-shape]').forEach(b=>b.onclick=()=>{shape=b.dataset.shape;press(q('.bar [data-shape]'),b);load()});
q('[data-speed]').forEach(b=>b.onclick=()=>{speed=+b.dataset.speed;press(q('[data-speed]'),b);q('video').forEach(v=>v.defaultPlaybackRate=v.playbackRate=speed)});
q('[data-show]').forEach(b=>b.onclick=()=>{press(q('[data-show]'),b);q('[data-v]').forEach(f=>f.hidden=b.dataset.show!=='both'&&f.dataset.v!==b.dataset.show)});
q('section').forEach(s=>{const vs=q('video',s),seen=()=>vs.filter(v=>!v.closest('[hidden]')),go=()=>{const t=Math.min(...seen().map(v=>v.ended?0:v.currentTime));seen().forEach(v=>{v.currentTime=t});Promise.all(seen().map(v=>v.readyState>2?0:new Promise(d=>v.addEventListener('canplay',d,{once:true})))).then(()=>seen().forEach(v=>v.play()))};
one('[data-play]',s).onclick=go;one('[data-stop]',s).onclick=()=>vs.forEach(v=>v.pause());one('[data-again]',s).onclick=()=>{vs.forEach(v=>{v.currentTime=0});go()}});
const d=one('dialog');q('.pics button').forEach(b=>b.onclick=()=>{d.classList.remove('big');one('img',d).src=b.firstChild.src;one('img',d).alt=b.firstChild.alt;d.showModal()});one('img',d).onclick=()=>d.classList.toggle('big');one('button',d).onclick=()=>d.close();load()</script></body></html>`);
console.log(OUT, PARTS.length, 'sections', Object.keys(names).length, 'pictures');
