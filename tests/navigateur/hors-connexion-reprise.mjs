import http from 'node:http';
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
// Page rechargée pendant l'installation (raté sur GitHub, 22/12/2026) : elle est encore en route quand le mode hors
// connexion démarre. Le navigateur ne l'y reliait jamais. Un relais retient la deuxième page trois secondes.
await lancer(import.meta.url,{tailles:[[390,844,false]],ensemble:1,tag:'oubliee',options:['--sans-externe','--avec-sw']},async c=>{const {js,v,until}=c;
 let pages=0;const cible=new URL(c.BASE);
 const relais=http.createServer((q,s)=>{const page=q.headers['sec-fetch-mode']==='navigate',attente=page&&++pages===2?3000:0;
  setTimeout(()=>{const r=http.request({host:cible.hostname,port:cible.port,path:q.url,method:q.method,headers:{...q.headers,host:cible.host}},x=>{s.writeHead(x.statusCode,x.headers);x.pipe(s);});r.on('error',()=>s.destroy());q.pipe(r);},attente);});
 await new Promise(r=>relais.listen(0,'127.0.0.1',r));
 try{
  await js('window.ancienne=1');await c.send('Page.navigate',{url:`http://127.0.0.1:${relais.address().port}/`});
  await until(()=>js(`!window.ancienne&&navigator.serviceWorker.getRegistration().then(r=>!!r?.installing)`),'installation commencée');
  await js('window.ancienne=1;setTimeout(()=>location.reload(),0)');await until(()=>js(`!window.ancienne&&document.readyState==='complete'`),'page rechargée');
  const relie=await until(()=>js(`!!navigator.serviceWorker.controller`),'relié',8000).catch(()=>false);
  const etat=await js(`navigator.serviceWorker.getRegistration().then(r=>[r?.installing?.state,r?.active?.state])`);
  v('page rechargée pendant l’installation : reliée au mode hors connexion',relie===true&&pages===2,{relie,etat,pages});
 }finally{relais.closeAllConnections();relais.close();}
});
