// ==UserScript==
// @name         Emerald Probe
// @namespace    https://github.com/kasian4467-cyber/emerald_music
// @version      0.0.1
// @description  Диагностика: показывает, что Userscripts запускает скрипты на music.yandex.ru
// @match        https://music.yandex.ru/*
// @match        https://music.yandex.com/*
// @inject-into  auto
// @grant        none
// ==/UserScript==
(()=>{
try{
const d=document.createElement('div');
d.style.cssText='position:fixed;left:8px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:2147483647;background:#0b2a22;color:#8dffd2;padding:6px 10px;border-radius:10px;font:13px system-ui;max-width:90vw';
const upd=()=>{d.textContent='Emerald probe: запущен | audio/video: '+document.querySelectorAll('audio,video').length+' | mediaSession: '+!!navigator.mediaSession+' | externalAPI: '+(typeof window.externalAPI)};
upd();(document.body||document.documentElement).appendChild(d);
const t=setInterval(upd,1000);setTimeout(()=>{clearInterval(t);d.remove()},20000);
}catch(e){alert('Emerald probe: ошибка '+e)}
})();
