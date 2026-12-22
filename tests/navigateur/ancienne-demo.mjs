import { readFileSync } from 'node:fs';
import { lancer } from './lib.mjs';
// Ancienne démo « Lisbonne » restée dans un navigateur (M14) : elle ne doit jamais se mêler aux vrais séjours ni partir en
// ligne ; l'appli propose de l'effacer, avec une copie si on veut.
const DEMO=readFileSync(new URL('../exemples/ancienne-demo-lisbonne.json',import.meta.url),'utf8');
await lancer(import.meta.url,{tailles:[[320,720,true],[390,844,false],[1280,800,false]],ensemble:3,tag:'lisbonne'},async c=>{const {js,v,until}=c;
 const question=()=>js(`document.getElementById('app-dialog')?.open&&document.getElementById('app-dialog-title').textContent`),cote=()=>js(`localStorage.getItem('getready_ancienne_demo')`);
 const enLigne=()=>js(`Object.entries(localStorage).some(([k,t])=>k!=='getready_ancienne_demo'&&/Lisbonne entre copines/.test(t))`);
 // Le navigateur d'avant : la démo comme séjour, jamais relié à un compte.
 const vieuxNavigateur=async()=>{await c.ecranConnexion();await js(`(()=>{const t=${JSON.stringify(DEMO)};for(const k of Object.keys(localStorage))if(/^(voyage_|getready_)/.test(k))localStorage.removeItem(k);localStorage.setItem('voyage_data',t);localStorage.setItem('voyage_japon_data',t)})()`);
  await js('window.ancienne=1');await c.send('Page.reload');await until(()=>js(`!window.ancienne&&document.readyState==='complete'&&!!window.appData&&!!document.getElementById('cloud-auth-email')`),'rouvert');};
 await vieuxNavigateur();v('mise de côté avant la connexion',!!await cote()&&!await enLigne());await c.pause(1200);v('rien demandé sur l’écran de connexion',!await question());
 await c.seConnecter('lea');await until(()=>js(`/Bretagne/.test(appData.tripTitle)`),'vrai séjour ouvert');
 v('vrai séjour ouvert, sans question « deux versions »',await js(`document.getElementById('cloud-sync-choice').hidden`));
 await until(async()=>/ancienne démo/.test(await question()),'question');await c.pause(250);await c.shot('question');v('pas de débordement',await c.debord());
 await js(`document.querySelector('#app-dialog .cancel, #app-dialog [type="button"]').click()`);await c.pause(200);v('« Plus tard » : gardée de côté',!await question()&&!!await cote());
 await c.recharger();await until(async()=>/ancienne démo/.test(await question()),'question à la prochaine ouverture');
 await js(`window.fichier=null;URL.createObjectURL=b=>{window.fichier=b;return 'blob:essai'};HTMLAnchorElement.prototype.click=function(){window.nomFichier=this.download};document.querySelector('#app-dialog input[type="checkbox"]').click();document.querySelector('#app-dialog [type="submit"]').click()`);
 await until(async()=>!await cote(),'effacée');v('copie téléchargée avant, complète',await js(`window.fichier.text().then(t=>JSON.parse(t).data.billets.length===2)`)&&/lisbonne/.test(await js('window.nomFichier')));
 v('le vrai séjour n’a pas bougé, la démo n’est nulle part',await js(`/Bretagne/.test(appData.tripTitle)&&appData.programme.length===3`)&&!await enLigne());
 await c.recharger();await c.pause(1800);v('plus jamais proposée',!await question());
 // Compte sans aucun séjour : c'est là que l'appli proposait d'envoyer « celui de cet appareil ».
 await vieuxNavigateur();await until(()=>js(`!!localStorage.getItem('getready_fictif_base_v1')`),'base fictive créée');await js(`(()=>{const b=JSON.parse(localStorage.getItem('getready_fictif_base_v1'));for(const k of Object.keys(b.documents))if(/^(userTrips|tripInvites)\\//.test(k))delete b.documents[k];localStorage.setItem('getready_fictif_base_v1',JSON.stringify(b))})()`);
 await c.seConnecter('lea');await until(async()=>/ancienne démo/.test(await question()),'question, compte sans séjour');
 v('compte sans séjour : la démo n’est ni affichée ni envoyée',await js(`!/Lisbonne/.test(JSON.stringify(appData))&&!/Lisbonne entre copines/.test(localStorage.getItem('getready_fictif_base_v1'))`)&&!await enLigne());
 await js(`document.querySelector('#app-dialog [type="submit"]').click()`);await until(async()=>!await cote(),'effacée sans copie');await c.shot('sans-sejour');v('compte sans séjour : pas de débordement',await c.debord());
});
