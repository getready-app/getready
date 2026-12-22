import { lancer } from './lib.mjs';
// Première visite avec un réseau qui flanche (22/12/2026) : un fichier du mode hors connexion rate une fois (redemandé
// aussitôt) ou trois fois (toute l'installation échoue, puis est retentée). Avant, rien n'était retenté avant la
// prochaine ouverture. Le mode doit devenir prêt sans recharger la page.
for(const [pannes,limite] of [[1,30000],[3,60000]])await lancer(import.meta.url,{tailles:[[390,844,false]],ensemble:1,tag:'reprise',options:['--sans-externe','--avec-sw','--pannes-hors-ligne',String(pannes)]},async c=>{const {js,v,until}=c;
 await js('window.ancienne=1');await c.send('Page.navigate',{url:c.BASE+'/'});await until(()=>js(`!window.ancienne&&document.readyState==='complete'`),'page');
 await js('window.meme=1');await until(()=>js(`!!navigator.serviceWorker.controller`),'hors connexion prêt',limite);
 v(`${pannes} panne(s) : prêt hors connexion, sans recharger la page`,await js('window.meme===1'));
 const f=await js(`(async()=>{const k=await caches.keys();return [k.length,!!(await caches.match('images/icon-512-maskable.png?v=3')),(await (await caches.open(k[0])).keys()).length]})()`);
 v('tout est gardé, y compris le fichier qui avait raté',f[0]===1&&f[1]&&f[2]>=40,f);
});
