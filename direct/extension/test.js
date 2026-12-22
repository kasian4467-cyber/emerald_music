const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(__dirname+'/emerald-direct.user.js','utf8');
const T=require('./emerald-direct.user.js');
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}else console.log('ok  ',m)};
ok(T.fmt(65)==='1:05'&&T.fmt(NaN)==='–:––','fmt');
ok(T.clampG(99)===12&&T.clampG(-99)===-12&&T.clampG('x')===0,'clampG');
ok(T.matchKind('next','Следующий трек')&&T.matchKind('prev','Предыдущий')&&T.matchKind('shuffle','Перемешать')&&T.matchKind('repeat','Повтор')&&!T.matchKind('next','Назад'),'matchKind');
ok(T.silentBytes(new Uint8Array(8).fill(128))&&!T.silentBytes(new Uint8Array([128,129])),'silentBytes');
ok(T.autoPre(-6,[5,0,0,0,0,0,0,0,0,0])===-6&&T.autoPre(-2,[8,0,0,0,0,0,0,0,0,0])===-8,'autoPre');
ok(T.maskPath('/playlists/864734625/3abcdef0123456789')==='/playlists/#/#','maskPath hides ids');
const O='https://music.yandex.ru';
let c=T.classify('blob:https://music.yandex.ru/1234',O,null,null);ok(c.same&&T.verdict(c,null).ok,'blob same-origin allowed');
c=T.classify('https://cdn.example.net/a.mp3',O,null,null);ok(!c.same&&!T.verdict(c,null).ok,'cross-origin w/o crossorigin blocked');
c=T.classify('https://cdn.example.net/a.mp3',O,'anonymous',null);ok(!T.verdict(c,false).ok&&T.verdict(c,true).ok,'cross-origin CORS probe logic');
c=T.classify('blob:https://music.yandex.ru/1',O,null,{});ok(!T.verdict(c,null).ok,'DRM (mediaKeys) blocked');
ok(!T.verdict(T.classify('',O,null,null),null).ok,'no source blocked');
ok(T.artists({artists:[{title:'A'},{title:'B'}]})==='A, B'&&T.artists(null)==='','artists');
function mkFake(store){const h={get(t,k){if(k in t)return t[k];if(k==='getElementById')return id=>store[id]||(store[id]=mkFake(store));if(k==='querySelectorAll'||k==='filter')return ()=>[];if(k==='classList')return {toggle(){},add(){},remove(){}};if(k==='getContext')return ()=>new Proxy({},{get:(a,b)=>()=>({addColorStop(){}}),set:()=>true});if(k==='getBoundingClientRect')return ()=>({width:0});return t[k]=(typeof k==='string'&&/^(onclick|oninput|onchange|textContent|hidden|value|className|checked|selectedIndex|src|innerHTML|id|style|dataset)$/.test(k))?(k==='style'?{}:k==='dataset'?{}:undefined):function(){return undefined}},set(t,k,v){t[k]=v;return true}};return new Proxy({},h)}
function run(opts){
 const store={};const logs={cms:0};
 class HME{play(){return Promise.resolve()}}
 const el=Object.assign(new HME(),{paused:false,currentSrc:opts.src,src:opts.src,crossOrigin:opts.co??null,mediaKeys:opts.keys||null,currentTime:0,duration:200,muted:false,isConnected:true,ended:false,tagName:'AUDIO'});
 let now=1000;const timers=[];
 const node=()=>({connect(){},disconnect(){},gain:{value:1},frequency:{value:0},Q:{value:0},type:'',threshold:{value:0},knee:{value:0},ratio:{value:0},attack:{value:0},release:{value:0},fftSize:1024,frequencyBinCount:512,smoothingTimeConstant:0,getByteTimeDomainData(a){a.fill(opts.silent?128:140)},getByteFrequencyData(a){a.fill(10)}});
 class AC{constructor(){this.state='running';this.destination=node()}createGain(){return node()}createBiquadFilter(){return node()}createDynamicsCompressor(){return node()}createAnalyser(){return node()}createMediaElementSource(){logs.cms++;return node()}resume(){return Promise.resolve()}}
 const doc={hidden:false,documentElement:{contains:()=>true,appendChild(){}},querySelectorAll:s=>s==='audio,video'?[el]:[],createElement:()=>{const f=mkFake(store);f.attachShadow=()=>mkFake(store);return f},createTextNode:()=>({}),addEventListener(){}};
 const win={AudioContext:AC,addEventListener(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){},devicePixelRatio:2,location:{origin:'https://music.yandex.ru',pathname:'/home',reload(){logs.reload=1}},navigator:{mediaSession:null,userAgent:'test'},fetch:async()=>{if(opts.corsFail)throw new Error('cors');return{}}};
 const ctx=vm.createContext({window:win,document:doc,HTMLMediaElement:HME,navigator:win.navigator,location:win.location,localStorage:{getItem:()=>null,setItem(){}},sessionStorage:{getItem:()=>opts.safe?'1':null,setItem(){}},performance:{now:()=>now},setInterval:f=>{timers.push(f);return 1},clearTimeout(){},setTimeout:()=>1,requestAnimationFrame:()=>1,cancelAnimationFrame(){},fetch:win.fetch,URL,Uint8Array,Float32Array,Math,JSON,Promise,Set,Array,Object,String,Number,isFinite,parseInt,console,prompt:()=>null,confirm:()=>false});
 ctx.window.window=ctx.window;
 vm.runInContext(code,ctx);
 return {store,logs,el,timers,adv:ms=>{now+=ms}};
}
(async()=>{
 let r=run({src:'blob:https://music.yandex.ru/x',silent:false});
 ok(r.store.fab&&typeof r.store.fab.onclick==='function','boot wires fab');
 r.store.fab.onclick();await r.store.attach.onclick();r.timers[0]();
 ok(r.logs.cms===1,'same-origin: createMediaElementSource called once');
 ok(/attached/.test(r.store.estat.textContent),'status attached');
 r=run({src:'https://cdn.example.net/a.mp3',silent:false});
 r.store.fab.onclick();await r.store.attach.onclick();
 ok(r.logs.cms===0,'cross-origin without CORS: Web Audio NOT attached (sound preserved)');
 ok(/blocked/.test(r.store.estat.textContent),'status blocked');
 r=run({src:'https://cdn.example.net/a.mp3',co:'anonymous',corsFail:true});
 r.store.fab.onclick();await r.store.attach.onclick();ok(r.logs.cms===0,'CORS probe fail: not attached');
 r=run({src:'blob:https://music.yandex.ru/x',keys:{}});
 r.store.fab.onclick();await r.store.attach.onclick();ok(r.logs.cms===0,'DRM: not attached');
 r=run({src:'blob:https://music.yandex.ru/x',safe:true});
 r.store.fab.onclick();await r.store.attach.onclick();ok(r.logs.cms===0&&/safe/.test(r.store.estat.textContent),'safe mode: not attached');
 r=run({src:'blob:https://music.yandex.ru/x',silent:true});
 r.store.fab.onclick();await r.store.attach.onclick();
 r.timers[0]();r.adv(5000);r.el.currentTime=6;r.timers[0]();
 ok(/silent/.test(r.store.estat.textContent)&&r.store.rb.hidden===false,'silence watchdog -> alert + rollback button');
 r.store.rb.onclick();ok(r.logs.reload===1,'rollback reloads page');
 console.log(fails?('FAILED '+fails):'ALL PASSED');process.exit(fails?1:0);
})();
