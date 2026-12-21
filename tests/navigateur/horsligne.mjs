import { lancer } from './lib.mjs';
// Hors ligne complet, dans Chrome : vrai service worker (--avec-sw), réseau coupé ET fausse base « hors connexion ».
// Tous les séjours gardés à la connexion ; en avion, on passe de l'un à l'autre et on modifie ; tout part au retour.
await lancer(import.meta.url,{tailles:[[390,844,false],[1280,800,true]],ensemble:1,tag:'horsligne',options:['--sans-externe','--avec-sw']},async c=>{const {js,v,send,until,dit}=c;
 const net=s=>String(s).replace(/[\s\u00a0\u202f]+/g,' ').trim();
 const statut=async()=>net(await js(`document.getElementById('cloud-sync-status')?.textContent||''`));
 const sejours=()=>js(`[...document.getElementById('cloud-trip-select').options].map(o=>o.textContent.trim())`);
 const couper=async on=>{await send('Network.enable');await send('Network.emulateNetworkConditions',{offline:on,latency:0,downloadThroughput:-1,uploadThroughput:-1});await js(`getreadyFictif.horsLigne(${on})`);};
 const base=()=>js(`localStorage.getItem('getready_fictif_base_v1')||''`);
 const ajouter=async nom=>{await c.onglet('budget');await js(`document.getElementById('budget-people-input').value=${JSON.stringify(nom)};document.querySelector('[data-action="addBudgetPerson"]').click()`);await c.pause(600);};
 await c.entrer('lea','Bretagne');
 await until(()=>js(`['fictif-montreal','fictif-idees','fictif-marseille'].every(t=>Object.keys(localStorage).some(k=>k.startsWith('getready_local_trip_data_')&&k.endsWith(t)))`),'copies gardées',20000);
 v('à la connexion : les 3 autres séjours gardés sur l’appareil, sans les avoir ouverts',true);
 await c.recharger();await until(()=>js(`!!navigator.serviceWorker.controller&&document.getElementById('auth-gate').hidden`),'service worker actif',60000);

 // En avion : l'appli rouverte sans réseau propose les 4 séjours.
 await couper(true);await js('window.ancienne=1');await send('Page.reload');
 await until(()=>js(`!window.ancienne&&document.getElementById('auth-gate')?.hidden&&window.appData?.tripTitle?.includes('Bretagne')`),'rouvert sans réseau',30000);await c.pause(5500);
 const liste=await sejours();dit('sans réseau, séjours proposés : '+JSON.stringify(liste));
 v('sans réseau : les 4 séjours proposés',liste.length===4,liste);
 v('sans réseau : statut honnête',/^Hors connexion/.test(await statut()),await statut());
 await c.onglet('accueil');v('changer de séjour proposé (« Changer » sur téléphone, titre du haut sur ordinateur)',await js(`(()=>{const b=document.getElementById('hero-switch-trip'),t=document.getElementById('app-topbar-trip');return innerWidth<1080?!!b&&!b.hidden&&b.offsetParent!==null:t?.dataset.switchable==='true'})()`));
 await c.shot('accueil');
 await c.choisir('Montréal');v('Montréal ouvert sans réseau',await js(`appData.tripTitle==='Hiver à Montréal (fictif)'`));
 await ajouter('Essai Montréal');
 await c.choisir('Marseille');v('Marseille (séjour partagé) ouvert sans réseau',await js(`appData.tripTitle==='Anniversaire à Marseille (fictif)'`));
 await ajouter('Essai Marseille');
 v('statut : les modifications partiront au retour',/^Hors connexion : tes modifications partiront au retour du réseau\./.test(await statut()),await statut());
 v('rien n’est parti sans réseau',!/Essai Montréal|Essai Marseille/.test(await base()));
 await c.onglet('budget');await c.shot('budget');

 // Retour du réseau : les deux modifications partent, sans question.
 await couper(false);await js(`dispatchEvent(new Event('online'))`);
 await until(async()=>/Essai Montréal/.test(await base())&&/Essai Marseille/.test(await base()),'les deux modifications arrivées',30000);
 v('retour du réseau : les deux séjours modifiés sont enregistrés',true);
 await c.pause(1500);v('aucune question « quelle version garder ? »',!/Choisis|Deux versions/.test(await statut()),await statut());
 v('pas de débordement',await c.debord());
});
