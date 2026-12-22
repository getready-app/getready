import { lancer } from './lib.mjs';
// Réglages, « État du service » : lignes justes, vérification (services remplacés : rien ne part), panne nommée, hors
// ligne, copie sans donnée personnelle, accès depuis la pastille, démo sans aucune demande.
await lancer(import.meta.url,{tailles:[[390,844,false],[320,640,true],[1280,800,true]],ensemble:3,tag:'etat-service',options:['--sans-externe','--avec-sw']},async c=>{const {js,v,send,until,dit}=c;
 const lignes=()=>js(`Object.fromEntries([...document.querySelectorAll('.service-row')].map(r=>[r.dataset.service,{niveau:r.dataset.level,mot:r.querySelector('strong').textContent,detail:r.querySelector('small')?.textContent||''}]))`);
 const faux=ko=>js(`(()=>{window.__appels=[];window.__vrai??=window.fetch;const relais=String(window.CAP_COMMUN_FLIGHT_API_URL).trim();window.fetch=(a,o)=>{if(!/^https:/.test(String(a))&&String(a)!==relais)return window.__vrai(a,o);window.__appels.push([String(a),o?.credentials,o?.referrerPolicy]);return ${ko?`String(a)===relais?Promise.reject(new TypeError('x')):`:''}Promise.resolve(new Response())}})()`);
 const verifier=async()=>{await js(`document.getElementById('service-check').click()`);await until(async()=>!/Vérification|Pas encore/.test((await lignes()).services.mot),'vérifié');await c.pause(100);};
 await c.entrer('lea','Bretagne');await until(()=>js(`!!navigator.serviceWorker.controller`),'hors connexion prêt',90000).catch(async e=>{throw Error(e.message+' '+JSON.stringify(await js(`(async()=>{const r=await navigator.serviceWorker.getRegistration(),k=await caches.keys();return [r?.installing?.state,r?.waiting?.state,r?.active?.state,k,k.length?(await (await caches.open(k[0])).keys()).length:0]})()`)))});await c.onglet('settings');await c.pause(200);
 let l=await lignes();dit(l);
 v('au départ : enregistré, en ligne, prêt sans réseau, version ; services pas encore vérifiés',l.enregistrement.niveau==='ok'&&/Dernière confirmation/.test(l.enregistrement.detail)&&l.reseau.mot==='En ligne'&&l.horsligne.niveau==='ok'&&/séjours? gardé/.test(l.horsligne.detail)&&/^Version \d+$/.test(l.version.mot)&&l.services.mot==='Pas encore vérifiés',l);
 await faux(false);await verifier();l=await lignes();v('vérifiés : tous répondent, annoncé',l.services.niveau==='ok'&&await js(`document.getElementById('service-feedback').textContent==='Vérifié : tout répond.'`),l.services);
 v('trois demandes, sans compte ni adresse de la page',await js(`window.__appels.length===3&&window.__appels.every(a=>a[1]==='omit'&&a[2]==='no-referrer')`));
 v('pas de débordement',await c.debord());v('boutons : 44 px',await js(`[...document.querySelectorAll('.service-actions button:not([hidden])')].every(b=>b.getBoundingClientRect().height>=44)`));
 await js(`document.getElementById('service-panel').scrollIntoView({block:'start'})`);await c.shot('ok');
 await faux(true);await verifier();l=await lignes();v('relais en panne : nommé',l.services.niveau==='alerte'&&/recherche de vols et rappels/.test(l.services.mot),l.services);await c.shot('panne');
 await js(`document.getElementById('service-copy').click()`);await until(()=>js(`document.getElementById('service-feedback').textContent.length>0&&!/Vérifié/.test(document.getElementById('service-feedback').textContent)`),'copie');
 const t=await js(`navigator.clipboard.readText()`);dit(t.split('\n').slice(0,3));v('copié : état et navigateur, rien de personnel',/^GetReady · état du service/.test(t)&&/Navigateur : /.test(t)&&!/@|Bretagne|fictif-|Léa/.test(t),t);
 await send('Network.enable');await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});await js(`getreadyFictif.horsLigne(true)`);await until(async()=>(await lignes()).reseau.mot==='Hors ligne','hors ligne');
 l=await lignes();v('hors ligne : dit partout, vérification effacée',l.reseau.niveau==='alerte'&&l.services.mot==='Pas joignables sans réseau',l);
 await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});await js(`getreadyFictif.horsLigne(false)`);await until(async()=>(await lignes()).reseau.mot==='En ligne','retour');
 await c.onglet('accueil');await js(`(b=>{b.focus();b.click()})(document.getElementById('app-sync-pill'))`);await until(()=>js(`document.getElementById('app-dialog')?.open`),'fenêtre');
 await js(`document.querySelector('.app-dialog-confirm').click()`);await until(()=>js(`document.activeElement?.id==='service-panel'`),'section ouverte');
 v('depuis la pastille : Réglages, section visible et ciblée',await js(`document.getElementById('page-settings').classList.contains('active')&&(r=>r.top<innerHeight&&r.bottom>0)(document.getElementById('service-panel').getBoundingClientRect())`));
 await c.demo();await c.onglet('settings');await c.pause(150);await faux(false);l=await lignes();
 v('démo : dite, services pas utilisés, pas de bouton « Vérifier », aucune demande',l.enregistrement.niveau==='info'&&l.services.mot==='Pas utilisés dans la démo'&&await js(`document.getElementById('service-check').hidden&&window.__appels.length===0`),l);
});
