import { lancer } from './lib.mjs';
// Les deux cartes, sur la démo : carte du séjour (étape, placer un lieu par son nom ou à la main), puis « Carte & adresses » du Carnet.
// La recherche de lieu répond ici avec un lieu inventé ; Google Maps est bloqué : on vérifie l'adresse demandée, pas sa carte.
await lancer(import.meta.url,{tailles:[[390,844,true],[1280,800,false]],options:[],tag:'cartes'},async c=>{const {js,v,act,clic,until,send,debord}=c;
 await send('Network.enable');await send('Network.setBlockedURLs',{urls:['*google.com/maps*']});await c.demo();await c.onglet('programme');
 const texte=id=>js(`document.getElementById('${id}').textContent.trim()`),visible=id=>js(`document.getElementById('${id}').getClientRects().length>0`);
 const lieu=(etape,id)=>js(`(()=>{const e=appData.programme.find(x=>x.id===${etape});return (${id}?e.activites.find(a=>a.id===${id}):e).position||''})()`);
 await clic('#itinerary-view-map');await until(()=>js(`document.getElementById('trip-map-message').hidden&&!!document.querySelector('#trip-map canvas')`),'carte');
 v('carte affichée, planning caché',await visible('trip-map-panel')&&!await visible('programme-list'));
 v('filtre : tout le séjour et chaque étape',await js(`document.getElementById('trip-map-filter').options.length===appData.programme.length+1`));
 const [etape,activite]=await js(`(()=>{const e=appData.programme[1],a=e.activites[0];delete a.position;a.lien='';return [e.id,a.id]})()`);
 await js(`(()=>{const s=document.getElementById('trip-map-filter');s.value='${etape}';s.dispatchEvent(new Event('change',{bubbles:true}))})()`);
 v('étape choisie : son activité est à placer',await visible('trip-map-missing')&&await js(`document.getElementById('trip-map-missing-list').textContent.includes(appData.programme[1].activites[0].texte)`));
 // Depuis le planning, « voir sur la carte » une activité sans position : la fenêtre s'ouvre pour la placer.
 await clic('#itinerary-view-list');v('retour au planning',await visible('programme-list')&&!await visible('trip-map-panel'));
 await act('showStageOnMap',[etape,activite]);await until(()=>c.active('modal-place'),'fenêtre du lieu');v('fenêtre : le nom de l’activité et une recherche prête',await js(`document.getElementById('place-modal-name').textContent===appData.programme[1].activites[0].texte&&document.getElementById('place-query').value.length>1`));
 await js(`window.vraiFetch=window.fetch;window.panne=true;window.fetch=(u,o)=>/photon/.test(String(u?.url||u))?(window.panne?Promise.reject(new Error('panne inventée')):Promise.resolve(new Response(JSON.stringify({features:[{geometry:{coordinates:[135.5,34.7]},properties:{name:'Lieu inventé',city:'Ville inventée'}}]}),{headers:{'content-type':'application/json'}}))):window.vraiFetch(u,o)`);
 const chercher=async()=>{await js(`(()=>{const e=document.getElementById('place-query');e.value='Lieu inventé';e.focus()})()`);await c.touche('Enter');};
 await chercher();await until(async()=>/Recherche impossible/.test(await texte('place-status')),'message de panne');v('recherche en panne : message clair',true);
 await js('window.panne=false');await chercher();await until(()=>js(`!!document.querySelector('#place-results button')`),'résultat');await clic('#place-results button');await until(async()=>!await c.active('modal-place'),'fenêtre fermée');
 v('lieu choisi : position enregistrée',/^34\.7\d*,135\.5/.test(await lieu(etape,activite))&&await js(`localStorage.getItem('getready_demo_japon_v1').includes('135.5')`),await lieu(etape,activite));
 v('lieu choisi : sa fiche est affichée',await visible('trip-map-selected')&&await js(`document.getElementById('trip-map-selected').textContent.includes(appData.programme[1].activites[0].texte)`));
 // À la main : annuler ne change rien, toucher la carte change la position.
 const avant=await lieu(etape,activite),aLaMain=async()=>{await act('openPlaceModal',[`activity:${activite}`]);await until(()=>c.active('modal-place'),'fenêtre du lieu');await act('placeByHand');await until(async()=>!await c.active('modal-place'),'fenêtre fermée');};
 await aLaMain();v('à la main : bandeau affiché',await visible('trip-map-picking'));await act('cancelPlaceByHand');v('annulé : rien ne change',!await visible('trip-map-picking')&&await lieu(etape,activite)===avant);
 await aLaMain();await c.pause(400);const p=await js(`(()=>{const r=document.querySelector('#trip-map canvas').getBoundingClientRect();return [r.left+r.width*.3,r.top+r.height*.35]})()`);for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x:p[0],y:p[1],button:'left',clickCount:1});
 await until(async()=>await lieu(etape,activite)!==avant,'position changée',5000).catch(()=>{});v('carte touchée : nouvelle position',await lieu(etape,activite)!==avant&&!await visible('trip-map-picking'),await lieu(etape,activite));v('carte : rien ne dépasse',await debord());
 // Carnet, « Carte & adresses ».
 await js(`appData.programme[1].activites[0].lien='34.7,135.5'`);await c.onglet('infos');await act('switchNotebookTab',['infos']);await c.pause(200);
 v('hébergements proposés',await js(`document.getElementById('map-hotel-select').options.length===appData.programme.length+1`));v('activités avec un lieu proposées',await js(`document.getElementById('map-itinerary-select').options.length>1`));
 const choisir=(id,i)=>js(`(()=>{const s=document.getElementById('${id}');s.selectedIndex=${i};s.dispatchEvent(new Event('change',{bubbles:true}))})()`),lien=()=>js(`document.getElementById('map-directions-link').getAttribute('href')||''`),cadre=()=>js(`document.getElementById('map-embed-iframe').getAttribute('src')||''`);
 await choisir('map-hotel-select',1);await choisir('map-itinerary-select',1);v('départ et arrivée : itinéraire',/origin=/.test(await lien())&&/destination=/.test(await lien())&&/saddr=/.test(await cadre()),[await lien(),await cadre()]);
 await choisir('map-hotel-select',0);await choisir('map-itinerary-select',0);v('aucun lieu : ni carte ni lien',!await visible('map-embed-iframe')&&!await visible('map-directions-link')&&await lien()==='');v('Carnet : rien ne dépasse',await debord());
});
