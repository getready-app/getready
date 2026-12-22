import { lancer } from './lib.mjs';
// Rôle lecteur : Léa invite « seulement voir » et passe Yanis en lecture seule ; Yanis voit tout, ne modifie rien ;
// son propre séjour reste modifiable ; Léa le repasse « Peut modifier » pendant qu'il regarde : l'écran suit.
await lancer(import.meta.url,{tailles:[[320,640,false],[390,844,true],[820,1180,false],[1280,800,true]],ensemble:2,tag:'lecteur'},async c=>{const {js,v,until,pause}=c;
 const base=()=>js(`JSON.parse(localStorage.getItem('getready_fictif_base_v1'))`);
 const MEMBRE='userTrips/fictif-lea/members/fictif-yanis';
 // Actions cachées en lecture seule : lues dans la règle écrite par js/app.js.
 const visiblesInterdits=()=>js(`(()=>{const t=document.getElementById('read-only-styles')?.textContent||'';const sel=(t.match(/:is\\(([^)]*)\\):not/)||[])[1];if(!sel)return ['règle absente'];return [...document.querySelectorAll(sel)].filter(e=>e.offsetParent&&!['INPUT','SELECT','TEXTAREA'].includes(e.tagName)&&!e.closest('[hidden]')).map(e=>e.dataset.action+':'+(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,30))})()`);

 // --- Léa, organisatrice ---
 await c.entrer('lea','Bretagne');
 await c.onglet('settings');await pause(150);
 await until(()=>js(`[...document.querySelectorAll('#cloud-members-list .cloud-member-row')].some(r=>/yanis/.test(r.innerText))`),'membres');
 const ligneYanis=`[...document.querySelectorAll('#cloud-members-list .cloud-member-row')].find(r=>/yanis/.test(r.innerText))`;
 v('membres : Yanis « Peut modifier », bouton « Lecture seule »',await js(`(()=>{const r=${ligneYanis};return /Peut modifier/.test(r.innerText)&&!!r.querySelector('[data-next-role="viewer"]')})()`),await js(`(${ligneYanis}).innerText`));
 v('ligne des membres : rien ne dépasse, boutons de 44 px (écran tactile)',await js(`[...document.querySelectorAll('#cloud-members-list .cloud-member-row')].every(r=>{const k=r.getBoundingClientRect();return [...r.querySelectorAll('*')].every(e=>e.getBoundingClientRect().right<=k.right+.5)&&(innerWidth>=1080||[...r.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=43.5))})`)&&await c.debord(),await js(`[...document.querySelectorAll('#cloud-members-list button')].map(b=>b.textContent.trim()+':'+Math.round(b.getBoundingClientRect().height))`));
 await js(`(${ligneYanis}).querySelector('[data-next-role="viewer"]').click()`);
 await until(()=>js(`/Peut seulement voir/.test((${ligneYanis})?.innerText||'')`),'rôle changé');
 v('Yanis passé en lecture seule : message, fiche « viewer », rien d’autre changé',/peut maintenant seulement voir le séjour/.test(await js(`document.getElementById('cloud-members-feedback').textContent`))&&await js(`(()=>{const b=JSON.parse(localStorage.getItem('getready_fictif_base_v1')).documents['${MEMBRE}'];return b.role==='viewer'&&b.email==='yanis@exemple.test'&&b.uid==='fictif-yanis'&&!!b.joinedAt})()`),await js(`JSON.stringify(JSON.parse(localStorage.getItem('getready_fictif_base_v1')).documents['${MEMBRE}'])`));
 v('le focus reste sur le bouton du rôle',await js(`document.activeElement?.dataset?.roleUid==='fictif-yanis'`));
 await js(`document.querySelector('#cloud-members-list').scrollIntoView({block:'center'})`);await c.shot('membres');
 // Invitation en lecture seule.
 await js(`document.getElementById('cloud-invite-role-viewer').click();document.getElementById('cloud-invite-email').value='elea@exemple.test'`);
 await js(`document.getElementById('cloud-create-invite').click()`);await until(()=>js(`!document.getElementById('cloud-invite-result').hidden`),'invitation');
 v('invitation « seulement voir » : message et rôle enregistré',/Invitation en lecture seule créée pour elea@exemple\.test/.test(await js(`document.getElementById('cloud-invite-status').textContent`))&&await js(`Object.entries(JSON.parse(localStorage.getItem('getready_fictif_base_v1')).documents).some(([k,d])=>k.startsWith('tripInvites/')&&d.inviteeEmail==='elea@exemple.test'&&d.role==='viewer')`));
 await js(`document.getElementById('cloud-invite-role-editor').click();document.getElementById('cloud-invite-email').value='paul@exemple.test';document.getElementById('cloud-create-invite').click()`);await until(()=>js(`/paul@exemple\\.test/.test(document.getElementById('cloud-invite-status').textContent)`),'2e invitation');
 v('invitation « modifier » : sans rôle (comme avant)',await js(`Object.entries(JSON.parse(localStorage.getItem('getready_fictif_base_v1')).documents).some(([k,d])=>k.startsWith('tripInvites/')&&d.inviteeEmail==='paul@exemple.test'&&!('role' in d))`));
 v('organisatrice : pas de lecture seule',!await js(`document.body.classList.contains('is-read-only')`)&&await js(`document.getElementById('read-only-note').hidden`));

 // --- Yanis, lecteur (même base : pas de remise à zéro) ---
 await js(`document.getElementById('cloud-sign-out').click()`);
 for(let i=0;i<3;i++){await pause(300);await js(`(()=>{const d=document.getElementById('app-dialog');if(!d||!(d.open||d.offsetParent))return;const b=[...d.querySelectorAll('button')].find(x=>x.offsetParent&&/déconnecter/i.test(x.textContent))||[...d.querySelectorAll('button')].filter(x=>x.offsetParent).pop();b&&b.click()})()`);}
 await until(()=>js(`!document.getElementById('cloud-auth-form').closest('[hidden]')&&!!document.getElementById('cloud-auth-email').offsetParent`),'déconnectée',15000);
 v('aucune fenêtre restée ouverte après la déconnexion',await js(`!(document.getElementById('app-dialog')?.open)`));
 await c.seConnecter('yanis');await c.choisir('Bretagne');await pause(400);
 v('lecture seule : bande visible, classe posée',await js(`document.body.classList.contains('is-read-only')&&!document.getElementById('read-only-note').hidden&&document.getElementById('read-only-note').offsetHeight>0`));
 const avant=JSON.stringify((await base()).documents['userTrips/fictif-lea'].data);
 for(const page of ['accueil','programme','checklist','budget','infos']){
  await c.onglet(page);await pause(200);
  const restes=await visiblesInterdits();
  v(`${page} : aucun bouton pour modifier`,!restes.length,restes.slice(0,6));
  v(`${page} : rien ne dépasse`,await c.debord());
  await c.shot(page);
 }
 // Une action pour modifier, lancée quand même (clavier, ancien bouton) : refusée, expliquée.
 await c.onglet('infos');await c.act('openAddVoteModal');await pause(200);
 v('action refusée : message « Lecture seule », pas de fenêtre de vote',!await c.active('modal-vote')&&/^Lecture seule\s+Tu peux tout voir dans ce séjour, sans le modifier/.test(await js(`document.getElementById('app-dialog')?.innerText||''`)),await js(`document.getElementById('app-dialog')?.innerText||''`));
 await js(`[...document.querySelectorAll('button')].find(b=>b.offsetParent&&/^(OK|Compris|Fermer)$/.test(b.textContent.trim())&&b.closest('[role="dialog"],[role="alertdialog"],dialog'))?.click()`);await pause(150);
 // Préparatifs : une case cochée reste affichée telle quelle, et ne change pas.
 await c.onglet('checklist');await pause(150);
 const caseAvant=await js(`(()=>{const c=[...document.querySelectorAll('#page-checklist input[type="checkbox"][data-action]')].find(x=>x.offsetParent);if(!c)return null;const was=c.checked;c.click();return [was,c.checked]})()`);
 v('case des préparatifs : visible, ne change pas',!!caseAvant&&caseAvant[0]===caseAvant[1],caseAvant);
 await js(`[...document.querySelectorAll('button')].find(b=>b.offsetParent&&/^(OK|Compris|Fermer)$/.test(b.textContent.trim())&&b.closest('[role="dialog"],[role="alertdialog"],dialog'))?.click()`);await pause(150);
 // Commentaires : on lit, sans écrire.
 await c.onglet('programme');await pause(150);
 const aBulle=await js(`!!document.querySelector('#wishlist-items .comment-badge, .itinerary-activity .comment-badge')`);
 if(aBulle){await js(`document.querySelector('#wishlist-items .comment-badge, .itinerary-activity .comment-badge').click()`);await until(()=>c.active('modal-comments'),'commentaires');
  v('commentaires : lecture, sans champ ni 👍',await js(`/Lecture seule : tu peux lire/.test(document.getElementById('comments-who').textContent)&&!document.getElementById('comment-input').offsetParent&&!document.getElementById('comments-thumb').offsetParent`));await c.fermer('modal-comments');}
 await pause(1500);
 v('rien n’a été enregistré dans le séjour de Léa',JSON.stringify((await base()).documents['userTrips/fictif-lea'].data)===avant);
 // Mes séjours : l'étiquette.
 await c.onglet('sejours');await pause(200);
 v('Mes séjours : « Partagé · lecture seule »',/Partagé · lecture seule/.test(await js(`document.getElementById('page-sejours').innerText`)));
 // Son propre séjour : tout redevient modifiable.
 await c.choisir('Marseille');await pause(300);
 v('son propre séjour : plus de lecture seule',!await js(`document.body.classList.contains('is-read-only')`)&&await js(`document.getElementById('read-only-note').hidden`));
 await c.onglet('programme');await pause(150);
 v('son propre séjour : boutons pour modifier visibles',await js(`!!document.querySelector('.wishlist-add')?.offsetParent`));
 // Léa le repasse « Peut modifier » pendant qu'il regarde la Bretagne : l'écran suit, sans recharger.
 await c.choisir('Bretagne');await pause(300);
 v('retour en Bretagne : lecture seule',await js(`document.body.classList.contains('is-read-only')`));
 const changeRole=await js(`(async()=>{const url=new URL('vendor/firebase-10.12.2/firebase-firestore.js',location.href).href;const app=await import(url.replace('firebase-firestore','firebase-app'));const m=await import(url);const db=m.getFirestore(app.initializeApp({}));const ref=m.doc(db,'userTrips','fictif-lea','members','fictif-yanis');const snap=await m.getDoc(ref);await m.setDoc(ref,{...snap.data(),role:'editor'});return true})()`).catch(e=>String(e).slice(0,200));
 if(changeRole!==true)c.dit(['changement de rôle impossible depuis la page',changeRole]);
 await until(()=>js(`!document.body.classList.contains('is-read-only')`),'rôle suivi en direct',8000).catch(()=>0);
 v('rôle changé par Léa : la lecture seule disparaît sans recharger',await js(`!document.body.classList.contains('is-read-only')&&document.getElementById('read-only-note').hidden`));
 await c.onglet('programme');await pause(150);
 v('il peut de nouveau ajouter une envie',await js(`!!document.querySelector('.wishlist-add')?.offsetParent`));
});
