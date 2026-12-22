// ==UserScript==
// @name         Emerald Direct
// @namespace    https://github.com/kasian4467-cyber/emerald_music
// @version      0.9.0-alpha.1
// @description  Emerald Direct: управление Яндекс Музыкой, эквалайзер и Emerald Pulse (экспериментально)
// @match        https://music.yandex.ru/*
// @match        https://music.yandex.com/*
// @run-at       document-end
// @inject-into  auto
// @grant        none
// ==/UserScript==
(()=>{
'use strict';
try{
const VER='0.9.0-alpha.1',KEY='emerald-direct:',FREQ=[31,62,125,250,500,1000,2000,4000,8000,16000];
const BUILTIN=[['Ровный',[0,0,0,0,0,0,0,0,0,0]],['Бас',[5,5,4,2,0,0,0,0,0,0]],['Вокал',[0,-2,-2,0,2,4,4,2,0,0]],['Объём',[3,2,0,-1,-1,0,1,2,3,3]],['Мягкий',[1,2,2,1,0,-1,-2,-3,-3,-4]]];
const RX={next:/след|next|вперед|вперёд/i,prev:/пред|prev|назад/i,shuffle:/перемеш|shuffle|вперемешку/i,repeat:/повтор|repeat|loop/i};
const clampG=v=>Math.max(-12,Math.min(12,Number(v)||0));
const fmt=s=>{if(!isFinite(s)||s<0)return'–:––';s=Math.floor(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const matchKind=(k,l)=>!!RX[k]&&RX[k].test(l||'');
const silentBytes=a=>{for(let i=0;i<a.length;i++)if(a[i]!==128)return false;return a.length>0};
const autoPre=(pre,vals)=>Math.min(pre,-Math.max(0,...vals));
const maskPath=p=>String(p).replace(/[0-9a-f]{16,}/gi,'#').replace(/\d{3,}/g,'#');
function classify(src,pageOrigin,crossOrigin,keys){let scheme='none',origin='';try{if(src){const u=new URL(src,pageOrigin);scheme=u.protocol.slice(0,-1);origin=u.origin}}catch{}return{scheme,origin,same:origin===pageOrigin,crossOrigin:crossOrigin==null?null:crossOrigin,drm:!!keys}}
function verdict(c,probe){if(c.scheme==='none')return{ok:false,why:'нет источника'};if(c.drm)return{ok:false,why:'защищённый поток (EME/DRM), подключение запрещено'};if(c.same)return{ok:true,why:'тот же источник (same-origin/blob)'};if(c.crossOrigin===null)return{ok:false,why:'чужой источник без атрибута crossorigin: Web Audio вернёт тишину'};if(probe===true)return{ok:true,why:'CORS подтверждён'};return{ok:false,why:'CORS не подтверждён: Web Audio вернёт тишину'}}
const artists=t=>Array.isArray(t&&t.artists)?t.artists.map(a=>a&&a.title||a).join(', '):'';
if(typeof window==='undefined'||typeof document==='undefined'){if(typeof module!=='undefined')module.exports={clampG,fmt,matchKind,silentBytes,autoPre,maskPath,classify,verdict,artists};return}
if(window.__emeraldDirect)return;window.__emeraldDirect=VER;

const ls={get(k,d){try{const v=localStorage.getItem(KEY+k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem(KEY+k,JSON.stringify(v))}catch{}}};
let safe=false;try{safe=sessionStorage.getItem(KEY+'safe')==='1'}catch{}
const S=Object.assign({eq:true,vals:Array(10).fill(0),pre:-6,comp:true,limit:true,q:1.4,rep:0,fps:30,mode:'ring'},ls.get('s',{}));
S.vals=(Array.isArray(S.vals)&&S.vals.length===10?S.vals:Array(10).fill(0)).map(clampG);
let custom=ls.get('presets',[]);if(!Array.isArray(custom))custom=[];
custom=custom.filter(p=>p&&typeof p.n==='string'&&Array.isArray(p.v)&&p.v.length===10).slice(0,20).map(p=>({n:p.n.slice(0,24),v:p.v.map(clampG)}));
const save=()=>ls.set('s',S);

const seen=new Set();let lastEl=null;
const MP=HTMLMediaElement.prototype,origPlay=MP.play;
MP.play=function(){try{seen.add(this);lastEl=this}catch{}return origPlay.apply(this,arguments)};
const els=()=>{const a=new Set(seen);document.querySelectorAll('audio,video').forEach(e=>a.add(e));return[...a].filter(e=>e.isConnected||e===lastEl||!e.paused)};
function active(){const l=els();return l.find(e=>!e.paused&&(e.currentSrc||e.src))||(lastEl&&l.includes(lastEl)?lastEl:null)||l.find(e=>e.currentSrc||e.src)||l[0]||null}

const xapi=()=>{const x=window.externalAPI;return x&&typeof x==='object'?x:null};
const xcall=(n,...a)=>{const x=xapi();if(x&&typeof x[n]==='function'){try{return{v:x[n](...a)}}catch{}}return null};
const lab=b=>[b.getAttribute('aria-label'),b.title,b.getAttribute('data-test-id')].filter(Boolean).join(' ');
function findBtn(kind){const all=[...document.querySelectorAll('button,[role=button]')].filter(b=>matchKind(kind,lab(b))&&b.getBoundingClientRect().width>0);return all.find(b=>b.closest('[class*="player" i],[data-test-id*="player" i]'))||all[0]||null}
const click=k=>{const b=findBtn(k);if(b){b.click();return true}return false};
const A={
 toggle(){const e=active();if(!e)return false;if(e.paused){const p=e.play();p&&p.catch&&p.catch(()=>{})}else e.pause();return true},
 seek(t){const e=active();if(e&&isFinite(e.duration)){e.currentTime=Math.max(0,Math.min(e.duration,t));return true}return false},
 next(){return !!(xcall('next')||click('next'))},
 prev(){return !!(xcall('prev')||click('prev'))},
 shuffle(){return !!(xcall('toggleShuffle')||click('shuffle'))},
 repeat(){return !!(xcall('toggleRepeat')||click('repeat'))}
};
function meta(){const m=navigator.mediaSession&&navigator.mediaSession.metadata;
 if(m&&(m.title||m.artist)){const art=(m.artwork||[]).slice().sort((a,b)=>(parseInt(b.sizes)||0)-(parseInt(a.sizes)||0))[0];return{title:m.title,artist:m.artist,album:m.album,art:art&&art.src,src:'mediaSession'}}
 const r=xcall('getCurrentTrack');if(r&&r.v){const t=r.v;return{title:t.title,artist:artists(t),album:t.album&&t.album.title,art:t.cover?'https://'+String(t.cover).replace('%%','400x400'):null,src:'externalAPI'}}
 return{title:document.title,artist:'',album:'',art:null,src:'document.title'}}
function queue(){for(const n of['getTracksList','getTrackList','getQueue']){const r=xcall(n);if(r&&Array.isArray(r.v))return r.v.slice(0,100).map(t=>({title:(t&&t.title)||'?',artist:artists(t)}))}return null}
window.addEventListener('ended',ev=>{const e=active();if(S.rep===1&&e&&ev.target===e){ev.stopImmediatePropagation();e.currentTime=0;const p=e.play();p&&p.catch&&p.catch(()=>{})}},true);

const E={state:'off',why:'',ctx:null,el:null,node:null};
let zeroSince=0,zeroT0=0;
function buildGraph(){const AC=window.AudioContext||window.webkitAudioContext;const c=E.ctx=new AC();
 E.pre=c.createGain();E.filters=FREQ.map(f=>{const b=c.createBiquadFilter();b.type='peaking';b.frequency.value=f;return b});
 E.comp=c.createDynamicsCompressor();E.lim=c.createDynamicsCompressor();
 E.lim.threshold.value=-3;E.lim.knee.value=0;E.lim.ratio.value=20;E.lim.attack.value=.003;E.lim.release.value=.1;
 E.an=c.createAnalyser();E.an.fftSize=1024;E.an.smoothingTimeConstant=.6;E.an0=c.createAnalyser();E.an0.fftSize=512;
 E.fd=new Uint8Array(E.an.frequencyBinCount);E.td=new Uint8Array(E.an.fftSize);E.sb=new Uint8Array(E.an0.fftSize);
 c.onstatechange=()=>{if(c.state==='interrupted'||c.state==='suspended'){const e=E.el;if(e&&!e.paused)c.resume().catch(()=>{})}}}
function wire(){const ch=[E.pre,...E.filters];if(S.comp)ch.push(E.comp);if(S.limit)ch.push(E.lim);ch.push(E.an);
 ch.forEach(n=>{try{n.disconnect()}catch{}});
 try{for(let i=0;i<ch.length-1;i++)ch[i].connect(ch[i+1]);E.an.connect(E.ctx.destination)}catch{try{E.pre.connect(E.ctx.destination)}catch{}}}
function gains(){if(!E.ctx)return;E.filters.forEach((f,i)=>{f.gain.value=S.eq?S.vals[i]:0;f.Q.value=S.q});E.pre.gain.value=S.eq?10**(autoPre(S.pre,S.vals)/20):1}
async function attach(){
 if(safe){E.state='safe';E.why='безопасный режим: движок отключён после сбоя звука';return}
 const e=active();if(!e){E.state='noel';E.why='нет активного медиаэлемента: запусти трек';return}
 if(E.el===e&&E.state==='attached')return;
 const c=classify(e.currentSrc||e.src,location.origin,e.crossOrigin,e.mediaKeys);
 let probe=null;
 if(!c.same&&c.crossOrigin!==null&&!c.drm&&c.scheme.startsWith('http')){try{await fetch(e.currentSrc,{method:'HEAD',mode:'cors',credentials:'omit'});probe=true}catch{probe=false}}
 const v=verdict(c,probe);E.why=v.why;if(!v.ok){E.state='blocked';return}
 try{
  if(!E.ctx)buildGraph();
  await E.ctx.resume();
  if(!e.__emNode)e.__emNode=E.ctx.createMediaElementSource(e);
  if(E.node&&E.node!==e.__emNode){try{E.node.disconnect()}catch{}}
  E.node=e.__emNode;E.node.connect(E.pre);E.node.connect(E.an0);E.el=e;wire();gains();zeroSince=0;E.state='attached'}
 catch(err){E.state='error';E.why=String(err&&err.message||err)}
}
function watch(){if(E.state!=='attached'||document.hidden)return;const e=E.el;
 if(!e||e.paused||e.muted||e.ended||E.ctx.state!=='running'){zeroSince=0;return}
 E.an0.getByteTimeDomainData(E.sb);
 if(!silentBytes(E.sb)){zeroSince=0;return}
 const now=performance.now();if(!zeroSince){zeroSince=now;zeroT0=e.currentTime;return}
 if(now-zeroSince>4000&&e.currentTime-zeroT0>3){E.state='silent';E.why='Web Audio отдаёт тишину при идущем воспроизведении'}}
function rollback(){try{sessionStorage.setItem(KEY+'safe','1')}catch{}location.reload()}

const host=document.createElement('div');host.id='emerald-direct-host';
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
:host{all:initial}*{box-sizing:border-box}
#fab{position:fixed;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 96px);width:46px;height:46px;border-radius:50%;border:1px solid #6effc955;background:#0b2a22;color:#8dffd2;font:700 20px system-ui;z-index:2147483646;box-shadow:0 6px 20px #0006}
#sheet{position:fixed;left:0;right:0;bottom:0;max-height:82vh;overflow:auto;background:#081b17;color:#e4fff4;font:15px system-ui;border-radius:20px 20px 0 0;padding:14px 14px calc(env(safe-area-inset-bottom,0px) + 16px);z-index:2147483647;box-shadow:0 -10px 40px #000a}
#sheet[hidden]{display:none}
h3{margin:6px 0 2px;font-size:18px}.sub{color:#9bbeb1;font-size:13px;margin:2px 0}
button,select{background:#185c47;color:#fff;border:0;border-radius:12px;padding:10px 12px;margin:3px;font:inherit}
button:active{background:#27976d}button.on{background:#27976d}.tabs{display:flex;gap:4px}.tabs button{flex:1;margin:0;padding:8px 4px;background:#10251f;font-size:13px}.tabs button.on{background:#28634f}
.row{display:flex;flex-wrap:wrap;justify-content:center;align-items:center}input[type=range]{width:100%;accent-color:#52e0ab}
.cover{width:140px;height:140px;margin:8px auto;border-radius:16px;background:linear-gradient(135deg,#093e30,#2cb88c);display:grid;place-items:center;font-size:48px;overflow:hidden}.cover img{width:100%;height:100%;object-fit:cover}
.time{display:flex;justify-content:space-between;color:#9bbeb1;font-size:12px}#bands{display:flex;justify-content:space-between;overflow:auto}.band{display:flex;flex-direction:column;align-items:center;min-width:27px;font-size:10px}
.band input{writing-mode:vertical-lr;direction:rtl;width:22px;height:110px}pre{white-space:pre-wrap;font-size:11px;background:#04100d;padding:8px;border-radius:10px}
#pw{position:relative;background:radial-gradient(ellipse,#123b2e,#061310);border-radius:16px;overflow:hidden}#pw.fs{position:fixed;inset:0;z-index:2147483647;border-radius:0}
#cv{width:100%;height:240px;display:block}#pw.fs #cv{height:100%}#pmsg{position:absolute;inset:0;display:grid;place-items:center;color:#9bbeb1;text-align:center;padding:16px;margin:0}#pexit{position:absolute;top:calc(env(safe-area-inset-top,0px) + 10px);right:10px}
.warn{background:#4a1d1d;border-radius:10px;padding:8px;margin:6px 0}.q div{padding:4px 0;border-bottom:1px solid #ffffff12;font-size:13px}
</style>
<button id="fab" aria-label="Emerald Direct">E</button>
<div id="sheet" hidden>
<div class="row" style="justify-content:space-between"><strong>Emerald Direct <small class="sub">${VER}</small></strong><button id="close" aria-label="Закрыть">✕</button></div>
<div class="tabs"><button data-t="play" class="on">Плеер</button><button data-t="sound">Звук</button><button data-t="pulse">Pulse</button><button data-t="diag">Диагн.</button></div>
<section data-p="play"><div class="cover"><img id="art" alt="" hidden><span id="ph">♫</span></div><h3 id="title">—</h3><p class="sub" id="artist"></p>
<input id="seek" type="range" min="0" max="1000" value="0" aria-label="Перемотка"><div class="time"><span id="pos">–:––</span><span id="dur">–:––</span></div>
<div class="row"><button id="prev">⏮</button><button id="play">▶︎</button><button id="next">⏭</button></div>
<div class="row"><button id="shuf">Перемешать (Яндекс)</button><button id="rep">Повтор (Яндекс)</button><button id="rep1">Повтор трека (Emerald): выкл</button></div>
<p class="sub" id="note"></p><details><summary>Очередь</summary><div class="q" id="queue"></div></details></section>
<section data-p="sound" hidden><p class="sub" id="estat"></p><div class="row"><button id="attach">Подключить движок</button><button id="rb" hidden>Откатить и перезагрузить</button></div>
<label><input type="checkbox" id="eqon"> Эквалайзер</label><div class="row"><select id="preset"></select><button id="psave">Сохранить</button><button id="pdel">Удалить</button><button id="reset">Сброс</button></div>
<div id="bands"></div><p>Предусиление <input id="pre" type="range" min="-18" max="0" step="1"><small class="sub" id="prev2"></small></p>
<div class="row"><label>Q <select id="q"><option value="2.8">Узкая</option><option value="1.4">Средняя</option><option value="0.7">Широкая</option></select></label><button id="comp">Компрессор</button><button id="lim">Лимитер</button></div></section>
<section data-p="pulse" hidden><div id="pw"><canvas id="cv"></canvas><p id="pmsg"></p><button id="pexit" hidden>✕</button></div>
<div class="row"><select id="mode"><option value="ring">Кольцо</option><option value="bars">Спектр</option><option value="wave">Осциллограмма</option></select><select id="fps"><option value="15">15 fps (эконом)</option><option value="30">30 fps</option><option value="60">60 fps</option></select><button id="pfs">Полный экран</button></div></section>
<section data-p="diag" hidden><div class="row"><button id="drun">Запустить диагностику</button><button id="dcopy">Копировать отчёт</button></div><pre id="rep0">Нажми «Запустить диагностику».</pre></section>
</div>`;
const $=id=>root.getElementById(id);
const ui={open:false,tab:'play',full:false};
const sliders=[];
FREQ.forEach((f,i)=>{const d=document.createElement('div');d.className='band';const o=document.createElement('output');const r=document.createElement('input');r.type='range';r.min=-12;r.max=12;r.step=1;r.setAttribute('aria-label',f+' Гц');
 r.oninput=()=>{S.vals[i]=+r.value;o.textContent=r.value;gains();save();syncPreset();pre2()};d.append(o,r,document.createTextNode(f>=1000?f/1000+'k':f));$('bands').append(d);sliders.push({r,o})});
function paintVals(){sliders.forEach(({r,o},i)=>{r.value=S.vals[i];o.textContent=S.vals[i]})}
function pre2(){$('pre').value=S.pre;$('prev2').textContent=' '+Math.round(autoPre(S.pre,S.vals))+' dB (авто)'}
function syncPreset(){const eq=(a,b)=>a.every((x,i)=>x===b[i]);let k=BUILTIN.findIndex(p=>eq(p[1],S.vals));if(k<0){const c=custom.findIndex(p=>eq(p.v,S.vals));k=c>=0?BUILTIN.length+1+c:BUILTIN.length}$('preset').selectedIndex=k}
function renderPresets(){const s=$('preset');s.textContent='';BUILTIN.map(p=>p[0]).concat(['Свой']).concat(custom.map(p=>'★ '+p.n)).forEach(n=>{const o=document.createElement('option');o.textContent=n;s.append(o)});syncPreset()}
$('preset').onchange=()=>{const k=$('preset').selectedIndex,n=BUILTIN.length;const v=k<n?BUILTIN[k][1]:k>n&&custom[k-n-1]?custom[k-n-1].v:null;if(v){S.vals=v.slice();paintVals();gains();save();pre2()}};
$('psave').onclick=()=>{const n=(prompt('Название пресета')||'').trim().slice(0,24);if(!n)return;const v=S.vals.slice(),i=custom.findIndex(p=>p.n===n);if(i>=0)custom[i].v=v;else if(custom.length<20)custom.push({n,v});else return;ls.set('presets',custom);renderPresets()};
$('pdel').onclick=()=>{const k=$('preset').selectedIndex-BUILTIN.length-1;if(k<0||!custom[k]||!confirm('Удалить пресет «'+custom[k].n+'»?'))return;custom.splice(k,1);ls.set('presets',custom);renderPresets()};
$('reset').onclick=()=>{S.vals=Array(10).fill(0);paintVals();gains();save();syncPreset();pre2()};
$('pre').oninput=()=>{S.pre=+$('pre').value;gains();save();pre2()};
$('q').onchange=()=>{S.q=+$('q').value;gains();save()};
$('eqon').onchange=()=>{S.eq=$('eqon').checked;gains();save()};
$('comp').onclick=()=>{S.comp=!S.comp;if(E.ctx)wire();save();flags()};
$('lim').onclick=()=>{S.limit=!S.limit;if(E.ctx)wire();save();flags()};
function flags(){$('comp').textContent='Компрессор: '+(S.comp?'вкл':'выкл');$('comp').className=S.comp?'on':'';$('lim').textContent='Лимитер: '+(S.limit?'вкл':'выкл');$('lim').className=S.limit?'on':'';$('rep1').textContent='Повтор трека (Emerald): '+(S.rep?'вкл':'выкл');$('rep1').className=S.rep?'on':'';$('eqon').checked=S.eq;$('q').value=String(S.q);$('mode').value=S.mode;$('fps').value=String(S.fps)}
$('attach').onclick=async()=>{await attach();tick()};$('rb').onclick=rollback;
$('rep1').onclick=()=>{S.rep=S.rep?0:1;save();flags()};
$('prev').onclick=()=>note(A.prev()?'':'Кнопка «Предыдущий» не найдена');$('next').onclick=()=>note(A.next()?'':'Кнопка «Следующий» не найдена');
$('play').onclick=()=>note(A.toggle()?'':'Нет активного плеера: запусти трек на странице');
$('shuf').onclick=()=>note(A.shuffle()?'Состояние перемешивания смотри в интерфейсе Яндекса':'Кнопка перемешивания не найдена');
$('rep').onclick=()=>note(A.repeat()?'Состояние повтора смотри в интерфейсе Яндекса':'Кнопка повтора не найдена');
let seeking=false;$('seek').oninput=()=>{seeking=true;const e=active();if(e&&isFinite(e.duration))$('pos').textContent=fmt($('seek').value/1000*e.duration)};
$('seek').onchange=()=>{const e=active();if(e&&isFinite(e.duration))A.seek($('seek').value/1000*e.duration);seeking=false};
let noteT=0;function note(t){$('note').textContent=t;clearTimeout(noteT);if(t)noteT=setTimeout(()=>$('note').textContent='',4000)}
function show(tab){ui.tab=tab;root.querySelectorAll('.tabs button').forEach(b=>b.className=b.dataset.t===tab?'on':'');root.querySelectorAll('section').forEach(s=>s.hidden=s.dataset.p!==tab);tick()}
root.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>show(b.dataset.t));
$('fab').onclick=()=>{ui.open=true;$('sheet').hidden=false;$('fab').hidden=true;tick()};
$('close').onclick=()=>{ui.open=false;$('sheet').hidden=true;$('fab').hidden=false;setFull(false);syncPulse()};

const ST={off:'Движок не подключён. Подключение необратимо до перезагрузки страницы.',safe:'',noel:'',blocked:'',error:'',silent:'',attached:'Движок подключён.'};
function render(){
 const e=active(),m=meta();
 $('title').textContent=m.title||'—';$('artist').textContent=[m.artist,m.album].filter(Boolean).join(' — ')+(m.src?'  ·  '+m.src:'');
 const okArt=m.art&&/^https:\/\//.test(m.art);const im=$('art');if(okArt){if(im.src!==m.art)im.src=m.art;im.hidden=false;$('ph').hidden=true}else{im.hidden=true;$('ph').hidden=false}
 $('play').textContent=e&&!e.paused?'⏸':'▶︎';
 if(e&&isFinite(e.duration)&&!seeking){$('seek').value=Math.round(e.currentTime/e.duration*1000)||0;$('pos').textContent=fmt(e.currentTime);$('dur').textContent=fmt(e.duration)}
 else if(!e){$('pos').textContent='–:––';$('dur').textContent='–:––'}
 $('estat').textContent='Статус: '+E.state+(E.why?' — '+E.why:ST[E.state]?' — '+ST[E.state]:'');
 $('estat').className=E.state==='silent'||E.state==='blocked'||E.state==='error'?'warn':'sub';$('rb').hidden=E.state!=='silent';
 $('attach').hidden=E.state==='attached'||E.state==='safe';
 const q=queue(),qb=$('queue');qb.textContent='';
 if(q){q.forEach((t,i)=>{const d=document.createElement('div');d.textContent=(i+1)+'. '+t.title+(t.artist?' — '+t.artist:'');qb.append(d)})}
 else{const d=document.createElement('div');d.className='sub';d.textContent='Очередь недоступна: нужен externalAPI Яндекс Музыки (в новом дизайне его нет без расширения-полифила).';qb.append(d)}
}
const P={last:0,sm:new Float32Array(64)};
function setFull(on){ui.full=on;$('pw').classList.toggle('fs',on);$('pexit').hidden=!on;if(on){const el=$('pw'),rf=el.requestFullscreen||el.webkitRequestFullscreen;try{rf&&rf.call(el)}catch{}}else{try{(document.fullscreenElement||document.webkitFullscreenElement)&&(document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch{}}syncPulse()}
$('pfs').onclick=()=>setFull(true);$('pexit').onclick=()=>setFull(false);
$('mode').onchange=()=>{S.mode=$('mode').value;save()};$('fps').onchange=()=>{S.fps=+$('fps').value;save()};
let raf=0;
const pulseOk=()=>(ui.open&&ui.tab==='pulse'||ui.full)&&!document.hidden&&E.state==='attached'&&E.el&&!E.el.paused;
function frame(ts){raf=requestAnimationFrame(frame);if(ts-P.last<1000/S.fps)return;P.last=ts;draw()}
function syncPulse(){const on=pulseOk();if(on&&!raf)raf=requestAnimationFrame(frame);if(!on&&raf){cancelAnimationFrame(raf);raf=0}
 const msg=E.state!=='attached'?'Нет аудиосигнала: подключи движок на вкладке «Звук».':(E.el&&E.el.paused?'Пауза':'');$('pmsg').textContent=msg;$('pmsg').hidden=!msg}
function draw(){
 const cv=$('cv'),dpr=Math.min(2,window.devicePixelRatio||1),w=Math.max(2,Math.round(cv.clientWidth*dpr)),h=Math.max(2,Math.round(cv.clientHeight*dpr));
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 const g=cv.getContext('2d');g.clearRect(0,0,w,h);
 E.an.getByteFrequencyData(E.fd);const n=E.fd.length*.75|0;
 for(let i=0;i<64;i++){const lo=Math.floor(Math.pow(i/64,2)*n),hi=Math.max(lo+1,Math.floor(Math.pow((i+1)/64,2)*n));let s=0;for(let k=lo;k<hi;k++)s+=E.fd[k];const v=s/(hi-lo)/255;P.sm[i]+=(v-P.sm[i])*(v>P.sm[i]?.55:.12)}
 const gr=g.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#2ee9a6');gr.addColorStop(.5,'#b5ffe5');gr.addColorStop(1,'#438bdf');g.strokeStyle=gr;g.fillStyle=gr;g.lineCap='round';g.lineWidth=Math.max(2,w/220);
 const m=S.mode;
 if(m==='ring'){const bass=(P.sm[0]+P.sm[1]+P.sm[2]+P.sm[3]+P.sm[4])/5,R=Math.min(w,h)*(.2+bass*.07),L=Math.min(w,h)*.25;g.shadowBlur=14*dpr;g.shadowColor='#36e6ae';
  for(let i=0;i<96;i++){const t=i*Math.PI*2/96,v=P.sm[Math.floor(i*64/96)],x=w/2,y=h/2;g.beginPath();g.moveTo(x+Math.cos(t)*R,y+Math.sin(t)*R);g.lineTo(x+Math.cos(t)*(R+3*dpr+v*L),y+Math.sin(t)*(R+3*dpr+v*L));g.stroke()}
  g.shadowBlur=0;g.beginPath();g.arc(w/2,h/2,R-6*dpr,0,Math.PI*2);g.stroke()}
 else if(m==='wave'){E.an.getByteTimeDomainData(E.td);g.beginPath();for(let i=0;i<E.td.length;i++){const x=i*w/(E.td.length-1),y=h/2+(E.td[i]-128)*h/260;i?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()}
 else{for(let i=0;i<64;i++){const v=P.sm[i],x=(i+.5)*w/64,hh=v*h*.46;g.beginPath();g.moveTo(x,h/2-hh);g.lineTo(x,h/2+hh);g.stroke()}}
}

async function runDiag(){
 const L=[],add=(k,v)=>L.push(k+': '+v),e=active();
 add('Версия',VER);add('UA',navigator.userAgent);add('Страница',location.origin+maskPath(location.pathname));
 add('Режим standalone',String(!!navigator.standalone));
 add('AudioContext',String(!!(window.AudioContext||window.webkitAudioContext)));add('OfflineAudioContext',String(!!(window.OfflineAudioContext||window.webkitOfflineAudioContext)));
 add('mediaSession',String(!!navigator.mediaSession));const mm=meta();add('Метаданные (источник)',mm.src+(mm.title?'':' (пусто)'));
 add('Fullscreen API',String(!!(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen)));
 const x=xapi();add('externalAPI',x?'есть: '+Object.keys(x).slice(0,60).join(','):'нет');
 const list=els();add('Медиаэлементов',list.length);
 for(const m of list.slice(0,4)){const c=classify(m.currentSrc||m.src,location.origin,m.crossOrigin,m.mediaKeys);let p='';if(!c.same&&c.crossOrigin!==null&&!c.drm&&c.scheme.startsWith('http')){try{await fetch(m.currentSrc,{method:'HEAD',mode:'cors',credentials:'omit'});p=' CORS-probe=ok'}catch{p=' CORS-probe=fail'}}
  add(' - '+m.tagName.toLowerCase(),'paused='+m.paused+' ready='+m.readyState+' dur='+(isFinite(m.duration)?Math.round(m.duration):'?')+' scheme='+c.scheme+' same-origin='+c.same+' crossorigin='+c.crossOrigin+' drm='+c.drm+p+' => '+verdict(c,p.includes('ok')?true:p.includes('fail')?false:null).why)}
 for(const k of['next','prev','shuffle','repeat']){const b=findBtn(k);add('Кнопка '+k,b?'найдена: «'+lab(b).slice(0,40)+'»':'не найдена')}
 add('Движок',E.state+(E.why?' ('+E.why+')':''));add('Безопасный режим',String(safe));
 let dsp='недоступно';try{const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;const sr=44100,len=sr/3;const run=async gain=>{const oc=new OC(1,len,sr),o=oc.createOscillator(),f=oc.createBiquadFilter();o.frequency.value=62;f.type='peaking';f.frequency.value=62;f.Q.value=1.4;f.gain.value=gain;o.connect(f);f.connect(oc.destination);o.start();const r=await oc.startRendering();const d=r.getChannelData(0);let s=0;for(let i=len/2|0;i<len;i++)s+=d[i]*d[i];return Math.sqrt(s)};const a=await run(0),b=await run(12);dsp='усиление 62 Гц при +12 дБ = '+(20*Math.log10(b/a)).toFixed(1)+' дБ ('+(Math.abs(20*Math.log10(b/a)-12)<1.5?'норма':'отклонение')+')'}catch(err){dsp='ошибка: '+(err&&err.message)}
 add('Самотест DSP (OfflineAudioContext)',dsp);
 return L.join('\n')}
let lastRep='';
$('drun').onclick=async()=>{$('rep0').textContent='Выполняется…';try{lastRep=await runDiag()}catch(err){lastRep='Ошибка диагностики: '+(err&&err.message)}$('rep0').textContent=lastRep};
$('dcopy').onclick=async()=>{try{await navigator.clipboard.writeText(lastRep||$('rep0').textContent);$('rep0').textContent+='\n\n[Скопировано]'}catch{$('rep0').textContent+='\n\n[Не удалось скопировать: выдели текст вручную]'}};

function tick(){if(!ui.open)return;if(!document.hidden)render();syncPulse()}
function boot(){if(!document.documentElement.contains(host))document.documentElement.appendChild(host);renderPresets();paintVals();pre2();flags();setInterval(()=>{watch();tick()},500)}
document.addEventListener('visibilitychange',()=>{syncPulse()});
if(document.documentElement)boot();else document.addEventListener('readystatechange',boot,{once:true});
}catch(err){try{const d=document.createElement('div');d.style.cssText='position:fixed;left:8px;right:8px;top:8px;z-index:2147483647;background:#4a1d1d;color:#fff;padding:8px;border-radius:10px;font:12px system-ui';d.textContent='Emerald Direct: ошибка запуска: '+(err&&err.message||err);(document.body||document.documentElement).appendChild(d)}catch{}}
})();

