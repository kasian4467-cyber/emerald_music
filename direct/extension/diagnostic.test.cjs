const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const script = fs.readFileSync(__dirname+'/emerald-diagnostic.user.js','utf8');
let onReady, playingListener, timer, report, close, expiry, calls=[];
class Media { constructor(){ this.tagName='AUDIO'; this.paused=true; this.ended=false; this.isConnected=false; } play(x){calls.push([this,x]);this.paused=false;return 'original-result';} }
function Audio(){return new Media();}
class Ctx {createBufferSource(){return 'buffer'} createMediaElementSource(el){return el;}}
const origPlay=Media.prototype.play, origAudio=Audio, origBuf=Ctx.prototype.createBufferSource, origSrc=Ctx.prototype.createMediaElementSource;
function el(tag){const e={tagName:tag.toUpperCase(),style:{},append(){},remove(){},attachShadow(){return{append(){}}}};if(tag==='pre')report=e;if(tag==='button')close=e;return e;}
const domMedia=new Media();domMedia.isConnected=true;
const shadowMedia=new Media();shadowMedia.isConnected=true;
const shadowRoot={querySelectorAll(s){return s==='audio,video'?[shadowMedia]:[]}};
const frameMedia=new Media();frameMedia.isConnected=true;
const frameDoc={querySelectorAll(s){return s==='audio,video'?[frameMedia]:[]}};
const topDoc={body:null,readyState:'loading',createElement:el,addEventListener(n,fn){if(n==='DOMContentLoaded')onReady=fn;else if(n==='playing')playingListener=fn;},removeEventListener(n,fn){if(n==='playing'&&fn===playingListener)playingListener=null;},querySelectorAll(s){return s==='audio,video'?[domMedia]:[{shadowRoot},{tagName:'IFRAME',contentDocument:frameDoc},{tagName:'IFRAME',contentDocument:null}];}};
const win={HTMLMediaElement:Media,Audio,AudioContext:Ctx};win.top=win;
vm.runInNewContext(script,{window:win,document:topDoc,navigator:{mediaSession:{metadata:{title:'PRIVATE'},playbackState:'playing'}},setInterval(fn){timer=fn;return 1;},clearInterval(){timer=null;},setTimeout(fn){expiry=fn;return 2;},clearTimeout(){expiry=null;}});
assert.notEqual(Media.prototype.play,origPlay);
const detached=new win.Audio('https://example.invalid/private'); assert.equal(detached.play('arg'),'original-result'); assert.deepEqual(calls,[[detached,'arg']]);
const ctx=new Ctx(); assert.equal(ctx.createBufferSource(),'buffer');assert.equal(ctx.createMediaElementSource(detached),detached);
playingListener({target:detached});
topDoc.body={appendChild(){}};onReady();timer();
assert.match(report.textContent,/Старт: loading \| hooks play\/audio\/buffer\/source: 1\/1\/1\/1/);
assert.match(report.textContent,/Медиа: DOM 1 \/ shadow 1 \/ frames 1/);
assert.match(report.textContent,/Всего 4 \| играют 1 \| вне DOM 1 \| EME 0/);
assert.match(report.textContent,/События play 1 \/ new Audio 1 \/ playing 1/);
assert.match(report.textContent,/Web Audio: buffer 1 \/ media-source 1/);
assert.match(report.textContent,/Frames 2 \| недоступно 1/);
assert.match(report.textContent,/metadata true \| playing/);
assert.doesNotMatch(report.textContent,/PRIVATE|example.invalid/);
expiry();
assert.equal(Media.prototype.play,origPlay);assert.equal(win.Audio,origAudio);assert.equal(Ctx.prototype.createBufferSource,origBuf);assert.equal(Ctx.prototype.createMediaElementSource,origSrc);assert.equal(playingListener,null);assert.equal(timer,null);
assert.match(report.textContent,/Диагностика остановлена/);
console.log('PASS: early hooks, detached audio, DOM/shadow/frame discovery, original behavior, metadata privacy, cleanup');
