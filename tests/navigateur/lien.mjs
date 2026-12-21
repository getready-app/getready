import { lancer } from './lib.mjs';
// Lien de lecture sans compte : Léa le crée ; la copie ne garde que les parties choisies ; elle suit une modification ;
// la page du lien s'ouvre sans compte, en lecture seule, sans toucher aux séjours de l'appareil ; Léa le coupe ; le lien
// ne montre plus rien ; Firebase en panne : message « Impossible pour le moment ».
await lancer(import.meta.url,{tailles:[[320,640,false],[390,844,true],[820,1180,false],[1280,800,true]],ensemble:2,tag:'lien'},async c=>{const {js,v,until,pause,send,BASE}=c;
 const base=()=>js(`JSON.parse(localStorage.getItem('getready_fictif_base_v1'))`);
 const liens=async()=>Object.entries((await base()).documents).filter(([k])=>k.startsWith('readLinks/'));
 const visiblesInterdits=()=>js(`(()=>{const t=document.getElementById('read-only-styles')?.textContent||'';const sel=(t.match(/:is\\(([^)]*)\\):not/)||[])[1];if(!sel)return ['règle absente'];return [...document.querySelectorAll(sel)].filter(e=>e.offsetParent&&!['INPUT','SELECT','TEXTAREA'].includes(e.tagName)).map(e=>e.dataset.action+':'+(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,30))})()`);
 const aller=async url=>{await js('window.ancienne=1');await send('Page.navigate',{url});await until(()=>js(`!window.ancienne&&document.readyState==='complete'`),'page');await pause(300);};
 const fermerDialogue=()=>js(`(()=>{const d=document.getElementById('app-dialog');if(!d||!(d.open||d.offsetParent))return;const b=[...d.querySelectorAll('button')].filter(x=>x.offsetParent).pop();b&&b.click()})()`);

 // --- Léa crée le lien ---
 await c.entrer('lea','Bretagne');
 await c.onglet('settings');await pause(150);
 v('bloc « Lien de lecture sans compte » et son explication',await js(`!!document.getElementById('cloud-read-link-create')?.offsetParent&&/Jamais les pièces jointes, les codes de réservation/.test(document.getElementById('cloud-read-link').innerText)`));
 await js(`document.getElementById('cloud-read-link-create').click()`);
 await until(()=>js(`!document.getElementById('cloud-read-link-result').hidden`),'lien créé');
 const url=await js(`document.getElementById('cloud-read-link-url').value`);
 const jeton=(url.match(/[?&]lien=([0-9a-f]{32})$/)||[])[1];
 v('adresse du lien : le site + ?lien= + 32 caractères, rien d’autre',!!jeton&&url.startsWith(BASE+'/?lien='),url);
 v('message, bouton « Couper le lien », focus sur « Copier »',/Lien de lecture créé/.test(await js(`document.getElementById('cloud-read-link-status').textContent`))&&await js(`!!document.getElementById('cloud-read-link-cut').offsetParent&&document.activeElement?.id==='cloud-read-link-copy'`));
 v('rien ne dépasse dans Réglages',await c.debord());
 await js(`document.getElementById('cloud-read-link').scrollIntoView({block:'center'})`);await c.shot('reglages');
 const [[chemin,doc]]=await liens();
 v('copie rangée sous le jeton, avec l’organisatrice et le séjour',chemin==='readLinks/'+jeton&&doc.ownerUid==='fictif-lea'&&doc.tripId==='legacy',[chemin,doc.ownerUid,doc.tripId]);
 const cles=Object.keys(doc.data);
 v('seulement les parties choisies (ni carnet, ni infos, ni votes, ni commentaires, ni envies)',cles.every(k=>['tripTitle','tripStart','tripEnd','tripType','tripGroup','budgetCurrency','budgetPeople','budgetLimits','budget','programme','vols','transports','checklist','checklistsJour','preferences'].includes(k))&&cles.includes('programme')&&cles.includes('budget'),cles);
 v('vols sans PNR ni places, trajets sans place ni notes',(doc.data.vols||[]).every(x=>!('pnr' in x)&&!('seats' in x))&&(doc.data.transports||[]).every(x=>!('seat' in x)&&!('notes' in x)));
 await until(async()=>(await base()).documents['userTrips/fictif-lea'].data.lienLecture?.id===jeton,'séjour enregistré avec le lien',15000).catch(()=>0);
 const sejour=(await base()).documents['userTrips/fictif-lea'].data;
 v('le séjour garde le lien (pour le mettre à jour)',sejour.lienLecture?.id===jeton&&sejour.lienLecture.ownerUid==='fictif-lea'&&sejour.lienLecture.tripId==='legacy');
 // Fin : 30 jours après la fin du séjour.
 const fin=await js(`(()=>{const d=JSON.parse(localStorage.getItem('getready_fictif_base_v1')).documents['${chemin}'].expiresAt;return JSON.stringify(d)})()`);
 c.dit(['fin du lien',fin,'fin du séjour',sejour.tripEnd]);

 // --- Une modification de Léa : la copie suit ---
 await js(`(()=>{const d=JSON.parse(JSON.stringify(window.appData));d.checklist=[...(d.checklist||[]),{id:Date.now(),texte:'Crème solaire (lien)',fait:false,categorie:'AUTRE'}];window.appData=d;window.saveTripFromSync()})()`);
 await until(async()=>((await liens())[0]?.[1].data.checklist||[]).some(x=>x.texte==='Crème solaire (lien)'),'copie mise à jour',15000).catch(()=>0);
 v('modification enregistrée : la copie du lien suit',((await liens())[0]?.[1].data.checklist||[]).some(x=>x.texte==='Crème solaire (lien)'));
 const appareilAvant=await js(`localStorage.getItem('voyage_data')`);

 // --- La page du lien, dans le même navigateur (Léa connectée) ---
 await aller(url);
 await until(()=>js(`document.body.dataset.readLink==='ready'`),'lien ouvert');
 v('page du lien : sans écran de connexion, bande « Séjour partagé par lien »',await js(`!document.documentElement.classList.contains('auth-required')&&/Séjour partagé par lien/.test(document.getElementById('read-only-note').innerText)&&!!document.getElementById('read-only-note').offsetParent`));
 v('le séjour du lien est affiché',await js(`appData.tripTitle`)===sejour.tripTitle&&await js(`(appData.checklist||[]).some(x=>x.texte==='Crème solaire (lien)')`));
 v('nom du séjour en haut (ordinateur), sans flèche ni action',await js(`innerWidth<1080||(()=>{const b=document.getElementById('app-topbar-trip');return !!b.offsetParent&&b.textContent.trim()===appData.tripTitle&&!b.querySelector('i')?.offsetParent&&/séjour partagé par lien/.test(b.getAttribute('aria-label'))})()`));
 v('ni Réglages, ni Mes séjours, ni nouveau séjour',await js(`['.nav-item[data-tab="settings"]','.nav-item[data-tab="sejours"]','.nav-new-trip','.app-topbar-settings'].every(q=>[...document.querySelectorAll(q)].every(e=>!e.offsetParent))`));
 for(const page of ['accueil','programme','checklist','budget','infos']){
  await c.onglet(page);await pause(200);
  const restes=await visiblesInterdits();
  v(`${page} : aucun bouton pour modifier`,!restes.length,restes.slice(0,6));
  v(`${page} : rien ne dépasse`,await c.debord());
  if(['accueil','budget'].includes(page))await c.shot('vue-'+page);
 }
 v('carnet : ni réservations, ni infos utiles (pas copiées)',await js(`!(appData.billets||[]).length&&!(appData.infos||[]).length`));
 await c.act('startNewTrip');await c.act('showTripsPage');await pause(200);
 v('actions de compte sans effet',await js(`document.body.dataset.page!=='sejours'&&!document.getElementById('modal-new-trip')?.classList.contains('active')`));
 await fermerDialogue();
 v('rien n’a été écrit sur l’appareil',await js(`localStorage.getItem('voyage_data')`)===appareilAvant&&await js(`localStorage.getItem('getready_read_link_view')===null`));

 // --- Retour dans l'appli : Léa, son séjour intact ; elle coupe le lien ---
 await aller(BASE+'/');await until(()=>js(`document.getElementById('auth-gate').hidden&&window.appData?.tripTitle?.length>0`),'appli');await pause(500);
 v('retour dans l’appli : séjour de Léa intact, pas en lecture seule',await js(`appData.tripTitle`)===sejour.tripTitle&&!await js(`document.body.classList.contains('is-read-only')||document.body.classList.contains('read-link-view')`));
 await c.onglet('settings');await pause(200);
 await until(()=>js(`!!document.getElementById('cloud-read-link-cut')?.offsetParent`),'bouton couper');
 await js(`document.getElementById('cloud-read-link-cut').click()`);
 await until(()=>js(`/Couper le lien de lecture/.test(document.getElementById('app-dialog')?.innerText||'')`),'question');
 await js(`[...document.querySelectorAll('#app-dialog button')].find(b=>/Couper le lien/.test(b.textContent)).click()`);
 await until(async()=>!(await liens()).length,'lien supprimé');
 await until(()=>js(`!!document.getElementById('cloud-read-link-create')?.offsetParent`),'bouton créer');
 await until(async()=>!(await base()).documents['userTrips/fictif-lea'].data.lienLecture,'séjour enregistré sans le lien',15000).catch(()=>0);
 v('lien coupé : copie supprimée, séjour sans lien, message',!(await base()).documents['userTrips/fictif-lea'].data.lienLecture&&/Lien coupé/.test(await js(`document.getElementById('cloud-read-link-status').textContent`)));
 await aller(url);await until(()=>js(`document.body.dataset.readLink==='missing'`),'lien coupé');
 v('lien coupé : « Ce lien ne montre plus rien », aucune page',/Ce lien ne montre plus rien/.test(await js(`document.getElementById('read-link-state').innerText`))&&await js(`[...document.querySelectorAll('.page')].every(p=>!p.offsetParent)`));
 v('rien ne dépasse (lien coupé)',await c.debord());await c.shot('coupe');
 // Firebase injoignable : on peut réessayer.
 await aller(url+'&fictif-panne=sdk');await until(()=>js(`['offline','missing'].includes(document.body.dataset.readLink)`),'panne');
 v('service injoignable : « Impossible d’ouvrir le séjour pour le moment »',await js(`document.body.dataset.readLink==='offline'&&/Impossible d’ouvrir le séjour pour le moment/.test(document.getElementById('read-link-state').innerText)`),await js(`document.body.dataset.readLink`));
});
