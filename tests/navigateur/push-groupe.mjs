import { readFileSync } from 'node:fs';
import { lancer } from './lib.mjs';
// Activité du groupe : Léa (prénom au profil) active les notifications avec l'activité du groupe ; ses ajouts (envie, vote,
// commentaire, activité au planning) préviennent le groupe par le relais (simulé, comme dans push.mjs) ; une version reçue
// d'ailleurs ne prévient personne ; un gros ajout d'un coup non plus ; décocher la case retire l'appareil du groupe.
const SIMU = readFileSync(new URL('./push.mjs', import.meta.url), 'utf8').match(/const SIMU = `([\s\S]*?)`;/)[1];

await lancer(import.meta.url,{tailles:[[390,844,true],[1280,800,false]],ensemble:2,tag:'push-groupe'},async c=>{const {js,v,until,pause,send}=c;
 await send('Page.addScriptToEvaluateOnNewDocument',{source:SIMU});
 const posts=()=>js('window.__push.posts');
 const notes=async()=>(await posts()).filter(p=>p.action==='notify');
 const sauver=modif=>js(`(()=>{const d=JSON.parse(JSON.stringify(window.appData));(${modif})(d);window.appData=d;window.saveTripFromSync()})()`);
 await c.entrer('lea','Bretagne');
 await c.onglet('settings');await pause(150);
 await js(`const f=document.getElementById('profile-prenom');f.value='Léa';f.dispatchEvent(new Event('change',{bubbles:true}))`);
 await js(`document.getElementById('push-toggle').click()`);
 await until(async()=>(await posts()).some(p=>p.action==='save'&&p.channelToken),'inscription au groupe',15000);
 const inscription=(await posts()).find(p=>p.action==='save'&&p.channelToken);
 const canal=inscription.channelToken;
 v('activées : case « activité du groupe » cochée, inscription avec le code du canal',/^[0-9a-f]{32}$/.test(canal)&&await js(`document.getElementById('push-group').checked&&!!document.getElementById('push-group').offsetParent`));
 await until(async()=>JSON.parse(await js(`localStorage.getItem('getready_fictif_base_v1')`)).documents['userTrips/fictif-lea'].data.canalNotif===canal,'code rangé dans le séjour',15000).catch(()=>0);
 v('code du canal rangé dans le séjour (pour les autres membres)',JSON.parse(await js(`localStorage.getItem('getready_fictif_base_v1')`)).documents['userTrips/fictif-lea'].data.canalNotif===canal);
 await js(`document.getElementById('push-panel').scrollIntoView({block:'center'})`);await c.shot('reglages');
 // Une envie.
 await sauver(`d=>{d.envies=[...(d.envies||[]),{id:900001,texte:'Phare'}]}`);
 await until(async()=>(await notes()).length>=1,'envie annoncée',8000).catch(()=>0);
 const [n1]=await notes();
 v('envie : « Léa a ajouté une envie : Phare », au groupe du séjour, sans cet appareil',n1?.body==='Léa a ajouté une envie : Phare'&&n1.channelToken===canal&&n1.deviceId===inscription.deviceId&&n1.title===await js('appData.tripTitle'),n1);
 // Un vote.
 await sauver(`d=>{d.votes=[...(d.votes||[]),{id:900002,question:'Soir',options:[{id:1,texte:'Port'},{id:2,texte:'Plage'}]}]}`);
 await until(async()=>(await notes()).length>=2,'vote annoncé',8000).catch(()=>0);
 v('vote : « Léa a lancé un vote : Soir »',(await notes())[1]?.body==='Léa a lancé un vote : Soir',(await notes())[1]);
 // Un commentaire : jamais le message.
 await sauver(`d=>{d.commentaires=[...(d.commentaires||[]),{id:900003,cible:'envie:900001',type:'texte',texte:'Code du portail 4321',auteur:'Léa',voter:window.getReadyTrips.archiveKey(),at:new Date().toISOString()}]}`);
 await until(async()=>(await notes()).length>=3,'commentaire annoncé',8000).catch(()=>0);
 const n3=(await notes())[2];
 v('commentaire : « Léa a commenté « Phare » », jamais le message',n3?.body==='Léa a commenté « Phare »'&&!JSON.stringify(await posts()).includes('4321'),n3);
 // Une activité au planning.
 await sauver(`d=>{const s=d.programme[0];s.activites=[...(s.activites||[]),{id:900004,texte:'Plage du Sillon',date:s.jours?.[0]?'' :'',heure:''}]}`);
 await until(async()=>(await notes()).length>=4,'activité annoncée',8000).catch(()=>0);
 v('activité : « Léa a ajouté « Plage du Sillon » au planning »',/^Léa a ajouté « Plage du Sillon » au planning/.test((await notes())[3]?.body||''),(await notes())[3]);
 // Version reçue d'ailleurs : rien.
 await js(`(()=>{const d=JSON.parse(JSON.stringify(window.appData));d.envies=[...d.envies,{id:900005,texte:'Venue d’ailleurs'}];window.appData=d;window.refreshAllUI()})()`);
 await sauver(`d=>{d.tripType=d.tripType}`);await pause(500);
 v('version reçue d’ailleurs : personne n’est prévenu par cet appareil',(await notes()).length===4&&!(await notes()).some(n=>/ailleurs/.test(n.body)));
 // Gros ajout d'un coup (4 envies) : rien.
 await sauver(`d=>{d.envies=[...d.envies,...[1,2,3,4].map(i=>({id:900100+i,texte:'Lot '+i}))]}`);await pause(500);
 v('plus de 3 ajouts d’un coup : personne n’est prévenu',(await notes()).length===4);
 // Modifier une envie existante : rien.
 await sauver(`d=>{d.envies=d.envies.map(e=>e.id===900001?{...e,texte:'Phare (modifié)'}:e)}`);await pause(500);
 v('modification (pas un ajout) : rien',(await notes()).length===4);
 // Décocher : l'appareil quitte le groupe.
 await c.onglet('settings');await pause(150);
 const avant=(await posts()).length;
 await c.clic('#push-group');
 await until(async()=>(await posts()).slice(avant).some(p=>p.action==='save'&&p.channelToken===null),'retiré du groupe',10000).catch(()=>0);
 v('case décochée : l’appareil quitte le groupe, les rappels restent',(await posts()).slice(avant).some(p=>p.action==='save'&&p.channelToken===null&&p.reminders.length>0)&&/plus prévenu de l’activité du groupe/.test(await js(`document.getElementById('push-feedback').textContent`)));
 v('rien ne dépasse, case de 44 px',await c.debord()&&await js(`document.querySelector('.push-group').getBoundingClientRect().height>=43.5`));
});
