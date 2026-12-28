// ==UserScript==
// @name         Emerald Direct Diagnostic
// @namespace    https://github.com/kasian4467-cyber/emerald_music
// @version      0.9.0-alpha.2
// @description  Local media discovery only; does not process, record or change audio.
// @match        https://music.yandex.ru/*
// @match        https://music.yandex.com/*
// @run-at       document-start
// @inject-into  page
// @grant        none
// ==/UserScript==
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.top !== window || window.__emeraldDiagnostic2) return;
  window.__emeraldDiagnostic2 = true;
  const counts = {play:0, audio:0, playing:0, buffer:0, mediaSource:0};
  const hooks = [], seen = new Set();
  let stopped = false, timer = null, expiry = null, overlay = null, report = null;
  function remember(el) {
    if (!el || !['AUDIO','VIDEO'].includes(el.tagName)) return;
    seen.add(el);
    if(seen.size > 32) seen.delete(seen.values().next().value);
  }
  function hook(obj, name, observe) {
    try {
      const orig = obj && obj[name];
      if (typeof orig !== 'function') return false;
      const wrapped = function(...args) {
        try { observe(this,args); } catch (_) {}
        return Reflect.apply(orig,this,args);
      };
      obj[name] = wrapped;
      if(obj[name] !== wrapped) return false;
      hooks.push(() => { if(obj[name] === wrapped) obj[name] = orig; });
      return true;
    } catch (_) { return false; }
  }
  const playHook = hook(window.HTMLMediaElement?.prototype, 'play', el => { counts.play++; remember(el); });
  let audioHook = false;
  try {
    const orig = window.Audio;
    if(typeof orig === 'function') {
      const wrapped = new Proxy(orig, {
        construct(target,args,newTarget) {
          const el = Reflect.construct(target,args,newTarget);
          try { counts.audio++; remember(el); } catch (_) {}
          return el;
        },
        apply(target,thisArg,args) {
          const el = Reflect.apply(target,thisArg,args);
          try { counts.audio++; remember(el); } catch (_) {}
          return el;
        }
      });
      window.Audio = wrapped;
      audioHook = window.Audio === wrapped;
      if(audioHook) hooks.push(() => { if(window.Audio === wrapped) window.Audio = orig; });
    }
  } catch (_) {}
  const ctxProto = (window.AudioContext || window.webkitAudioContext)?.prototype;
  // Observe invocation counts only; never create or connect a node ourselves.
  const bufferHook = hook(ctxProto, 'createBufferSource', () => { counts.buffer++; });
  const sourceHook = hook(ctxProto, 'createMediaElementSource', (_,args) => { counts.mediaSource++; remember(args[0]); });
  const onPlaying = ev => { counts.playing++; remember(ev.target); };
  document.addEventListener('playing',onPlaying,true);
  function summary() {
    const found = new Set(seen), visited = new Set();
    let dom=0, shadow=0, frameMedia=0, frames=0, blocked=0, scanned=0, truncated=false;
    function visit(root,type) {
      if(!root || visited.has(root)) return;
      visited.add(root);
      try {
        for(const el of root.querySelectorAll('audio,video')) {
          if(!found.has(el) || type==='dom') found.add(el);
          if(type==='dom') dom++; else if(type==='shadow') shadow++; else frameMedia++;
        }
        for(const el of root.querySelectorAll('*')) {
          if(++scanned > 10000) { truncated=true; return; }
          if(el.shadowRoot) visit(el.shadowRoot,'shadow');
          if(el.tagName === 'IFRAME'){
            frames++;
            try {const d=el.contentDocument; if(d) visit(d,'frame'); else blocked++;} catch (_) {blocked++;}
          }
        }
      } catch (_) {}
    }
    visit(document,'dom');
    let playing=0, detached=0, drm=0;
    for(const el of found){
      try { if(!el.paused && !el.ended) playing++; if(!el.isConnected) detached++; if(el.mediaKeys) drm++; } catch (_) {}
    }
    let ms=false, meta=false, state='unknown';
    try{ms=!!navigator.mediaSession; meta=!!navigator.mediaSession?.metadata; state=navigator.mediaSession?.playbackState || 'unknown';}catch(_){}
    return [
      'Emerald Diagnostic 0.9.0-alpha.2',
      'Старт: '+startedAt+' | hooks play/audio/buffer/source: '+[playHook,audioHook,bufferHook,sourceHook].map(Number).join('/'),
      'Медиа: DOM '+dom+' / shadow '+shadow+' / frames '+frameMedia,
      'Всего '+found.size+' | играют '+playing+' | вне DOM '+detached+' | EME '+drm,
      'События play '+counts.play+' / new Audio '+counts.audio+' / playing '+counts.playing,
      'Web Audio: buffer '+counts.buffer+' / media-source '+counts.mediaSource,
      'Frames '+frames+' | недоступно '+blocked+(truncated?' | лимит обхода':''),
      'Media Session: '+ms+' | metadata '+meta+' | '+state
    ].join('\n');
  }
  const startedAt = document.readyState;
  function paint() { if(report && !stopped) report.textContent = summary(); }
  function stop() {
    if(stopped) return;
    paint(); stopped=true; clearInterval(timer); clearTimeout(expiry);
    document.removeEventListener('playing',onPlaying,true);
    hooks.reverse().forEach(fn => {try{fn();}catch(_){}});
    seen.clear();
    if(report) report.textContent += '\nДиагностика остановлена; обнови страницу для нового запуска.';
  }
  function show() {
    if(stopped || overlay || !document.body) return;
    overlay = document.createElement('div');
    overlay.style.cssText='position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:8px;right:8px;z-index:2147483647;padding:10px;border-radius:12px;background:#0b2a22;color:#c8ffe6;font:13px system-ui;box-shadow:0 5px 18px #0008;';
    const root = overlay.attachShadow({mode:'open'});
    report = document.createElement('pre');
    report.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font:12px system-ui;margin:0 0 8px;';
    const close = document.createElement('button');
    close.textContent = 'Закрыть';
    close.style.cssText='background:#185c47;color:white;border:0;border-radius:8px;padding:7px 12px;';
    close.onclick = () => {stop();overlay.remove();};
    root.append(report,close); document.body.appendChild(overlay);
    paint();
    timer = setInterval(paint,1500);
    expiry = setTimeout(stop,120000);
  }
  if(document.body) show(); else document.addEventListener('DOMContentLoaded',show,{once:true});
})();
