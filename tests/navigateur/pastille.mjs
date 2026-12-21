import { lancer } from './lib.mjs';
// Pastille d'état de la synchro : visible sur toutes les pages, « Enregistré » → hors ligne → « En attente » (modif) → envoi au retour → « Enregistré » ; fenêtre et « Réessayer maintenant » ; démo ; titres jamais sous les ronds.
await lancer(import.meta.url,{tailles:[[390,844,false],[320,640,false],[1280,800,true]],ensemble:1,tag:'pastille',options:['--sans-externe','--avec-sw']},async c=>{const {js,v,send,until,dit}=c;
 const etat=()=>js(`(()=>{const b=document.getElementById('app-sync-pill');const r=b.getBoundingClientRect();return {etat:b.dataset.state,mot:b.querySelector('.app-sync-pill-label').textContent,nom:b.getAttribute('aria-label'),visible:!b.hidden&&r.width>0&&r.height>0,l:Math.round(r.width),h:Math.round(r.height),annonce:document.getElementById('app-sync-live').textContent}})()`);
 const couper=async on=>{await send('Network.enable');await send('Network.emulateNetworkConditions',{offline:on,latency:0,downloadThroughput:-1,uploadThroughput:-1});await js(`getreadyFictif.horsLigne(${on})`);};
 const titreLibre=()=>js(`(()=>{const p=document.getElementById('app-sync-pill').getBoundingClientRect();const h=document.querySelector('.page.active h1');if(!h)return true;const g=document.createRange();g.selectNodeContents(h);return [...g.getClientRects()].every(r=>r.right<=p.left+1||r.bottom<=p.top||r.top>=p.bottom)})()`);
 await c.entrer('lea','Bretagne');
 await until(async()=>(await etat()).etat==='ready','pastille Enregistré',20000);
 let x=await etat();dit(x);
 const ordi=c.w>=1080;
 v(ordi?'connectée : pastille « Enregistré » visible':'téléphone, tout enregistré : pas de troisième rond (titres sur une ligne)',x.mot==='Enregistré'&&/^Enregistré/.test(x.nom)&&x.visible===ordi,x);
 for(const page of ['accueil','programme','checklist','budget','infos','settings']){await c.onglet(page);await c.pause(300);const y=await etat();v(`pastille ${ordi?'visible':'cachée'} sur ${page}`,y.visible===ordi,y);v(`titre de ${page} jamais sous les ronds`,await titreLibre());}
 v('pas de débordement',await c.debord());
 await c.onglet('accueil');await c.shot('enregistre');
 await couper(true);await until(async()=>(await etat()).etat==='offline','pastille Hors ligne',15000);
 x=await etat();v('réseau coupé : « Hors ligne », visible, annoncé',x.visible&&x.mot==='Hors ligne'&&x.annonce.length>0,x);
 v('au doigt : 44 px ou plus sur téléphone',ordi||(x.l>=44&&x.h>=44),x);
 for(const page of ['accueil','budget','infos']){await c.onglet(page);await c.pause(300);v(`hors ligne : titre de ${page} jamais sous les ronds`,await titreLibre());}
 await c.onglet('budget');await js(`document.getElementById('budget-people-input').value='Pastille';document.querySelector('[data-action="addBudgetPerson"]').click()`);
 await until(async()=>(await etat()).etat==='waiting','pastille En attente',15000);
 x=await etat();v('modification hors ligne : « En attente »',x.mot==='En attente',x);dit(x);
 await c.shot('en-attente');
 await js(`(b=>{b.focus();b.click()})(document.getElementById('app-sync-pill'))`);await until(()=>js(`document.getElementById('app-dialog')?.open`),'fenêtre');
 const f=await js(`({titre:document.getElementById('app-dialog-title').textContent,message:document.getElementById('app-dialog-message').textContent,ok:document.querySelector('.app-dialog-confirm').textContent,non:document.querySelector('.app-dialog-cancel').textContent,focus:document.activeElement?.closest('#app-dialog')!==null})`);
 v('fenêtre : phrase complète, rien n’est perdu, « Réessayer maintenant »',f.titre==='Modifications en attente'&&/partiront au retour du réseau/.test(f.message)&&/Rien n’est perdu/.test(f.message)&&f.ok==='Réessayer maintenant'&&f.non==='Fermer'&&f.focus,f);
 await c.shot('fenetre');
 await js(`document.querySelector('.app-dialog-cancel').click()`);await c.pause(300);
 v('fermée : le focus revient sur la pastille',await js(`document.activeElement?.id==='app-sync-pill'`));
 await couper(false);
 await until(async()=>(await etat()).etat==='ready','retour : Enregistré',30000);
 x=await etat();v('réseau revenu : envoyé, « Enregistré », annoncé',x.mot==='Enregistré'&&/Connexion revenue/.test(x.annonce),x);
 v('la modification est bien en ligne',await js(`(localStorage.getItem('getready_fictif_base_v1')||'').includes('Pastille')`));
 await c.demo();await c.pause(600);
 x=await etat();v('démo : « Démo » (à l’ordinateur ; au téléphone, le bandeau de la démo suffit)',x.etat==='demo'&&x.mot==='Démo'&&x.visible===ordi,x);
 if(ordi){await js(`document.getElementById('app-sync-pill').click()`);await until(()=>js(`document.getElementById('app-dialog')?.open`),'fenêtre démo');
 v('démo : la fenêtre le dit',/rien n’est envoyé/.test(await js(`document.getElementById('app-dialog-message').textContent`)));
 await js(`document.querySelector('.app-dialog-confirm').click()`);}await c.shot('demo');
});
