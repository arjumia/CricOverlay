// Set real destination URLs and video files here when available.
const routes={};
const dialog=document.querySelector('#modal'),title=document.querySelector('#modalTitle'),text=document.querySelector('#modalText'),extra=document.querySelector('#modalExtra');
function show(t,m){title.textContent=t;text.textContent=m;extra.replaceChildren();dialog.showModal()}
document.querySelectorAll('[data-info]').forEach(el=>el.addEventListener('click',e=>{e.preventDefault();const key=el.dataset.info;if(el.closest('.nav .links')&&!routes[key])return;if(routes[key]){location.href=routes[key];return}const service=el.closest('.service');show(key,service?service.querySelector('p').textContent:'This page has not been connected yet. Contact CricOverlay for more information.');const a=document.createElement('a');a.href='mailto:almamunarju25@gmail.com';a.className='btn primary';a.textContent='Contact us';extra.append(a)}));
dialog.querySelector('.close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>extra.replaceChildren());const menu=document.querySelector('.menu'),links=document.querySelector('#links');menu.onclick=()=>{const open=links.classList.toggle('open');menu.setAttribute('aria-expanded',open)};links.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{links.classList.remove('open');menu.setAttribute('aria-expanded','false')}));
// Production integration: set to your existing admin backend's public video-list endpoint.
// Expected JSON: [{"title":"Match highlights","url":"https://.../match.mp4","poster":"https://.../cover.jpg"}]
// Also accepts {videos:[...]}. With no endpoint, local browser storage is used for preview only.
const VIDEO_API = '';
const VIDEO_KEY='cricoverlay.videos';
const grid=document.getElementById('videoGrid'), statusEl=document.getElementById('videoStatus');
function safeURL(value){try{const u=new URL(value,location.href);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}}
function readLocal(){try{const a=JSON.parse(localStorage.getItem(VIDEO_KEY)||'[]');return Array.isArray(a)?a:[]}catch{return []}}
function renderVideos(items){grid.replaceChildren();for(const item of items){if(!item||typeof item!=='object')continue;const url=safeURL(item.url||item.src||item.videoUrl);if(!url)continue;const card=document.createElement('article');card.className='video';const v=document.createElement('video');v.controls=true;v.preload='none';v.playsInline=true;v.src=url;const poster=safeURL(item.poster||item.thumbnail||'');if(item.poster||item.thumbnail){if(poster)v.poster=poster}const h=document.createElement('h3');h.textContent=item.title||item.name||'Cricket Video';card.append(v,h);grid.append(card)}statusEl.hidden=grid.children.length>0;statusEl.textContent='No videos published yet.'}
async function refreshVideos(){try{const d=await CricApp.call('public-content');renderVideos(d.videos||[]);const w=d.web||{},hero=document.querySelector('.hero .wrap>div');if(w.eyebrow)hero.querySelector('.eyebrow').textContent=w.eyebrow;if(w.hero1)hero.querySelector('.hero-line.first').textContent=w.hero1;if(w.hero2)hero.querySelector('.hero-line.second').textContent=w.hero2;if(w.description)hero.querySelector('p').textContent=w.description}catch{statusEl.hidden=false;statusEl.textContent='Videos are temporarily unavailable.'}}
refreshVideos();
