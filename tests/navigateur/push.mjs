import { lancer } from './lib.mjs';
// Rappels sur cet appareil : Léa les active (accord), ils partent au relais (simulé) sans compte ni séjour en clair ;
// une modification les met à jour ; rien n'est renvoyé s'ils n'ont pas changé ; autre séjour : rappels séparés ;
// « Arrêter » les oublie ; changement de compte : oubliés aussi. Le navigateur de test n'a pas de service d'envoi :
// l'abonnement du navigateur et le relais sont simulés, l'appli tourne pour de vrai.
const SIMU = `(() => {
  window.__push = { posts: [], unsubscribed: 0 };
  Object.defineProperty(window, 'GETREADY_PUSH_PUBLIC_KEY', { configurable: true, get: () => 'BHvV_bjXe32M9xd7RxS0CdgsFtooaZf0wuOLB0zLJSW9kywnpF8tYVxEcP4yFAt5CbcZtuBYhey7C6TvsZkGZ8s', set() {} });
  class FakeNotification { static async requestPermission() { FakeNotification.permission = 'granted'; return 'granted'; } }
  FakeNotification.permission = 'default';
  Object.defineProperty(window, 'Notification', { configurable: true, value: FakeNotification });
  const sub = { active: false, endpoint: 'https://fcm.googleapis.com/fcm/send/essai-getready', keys: { p256dh: 'BHvV_bjXe32M9xd7RxS0CdgsFtooaZf0wuOLB0zLJSW9kywnpF8tYVxEcP4yFAt5CbcZtuBYhey7C6TvsZkGZ8s', auth: 'BwcHBwcHBwcHBwcHBwcHBw' },
    toJSON() { return { endpoint: this.endpoint, keys: this.keys }; }, async unsubscribe() { sub.active = false; window.__push.unsubscribed += 1; return true; } };
  const pushManager = { async getSubscription() { return sub.active ? sub : null; }, async subscribe(options) { window.__push.keyLength = new Uint8Array(options.applicationServerKey).length; window.__push.userVisibleOnly = options.userVisibleOnly; sub.active = true; return sub; } };
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: Promise.resolve({ pushManager }), register: async () => ({}), addEventListener() {}, controller: null } });
  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, options) => {
    if (String(url).endsWith('/api/reminders')) {
      const body = JSON.parse(options.body);
      window.__push.posts.push(body);
      return new Response(JSON.stringify(body.action === 'forget' ? { forgotten: true } : { saved: body.reminders.length }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return realFetch(url, options);
  };
})();`;

await lancer(import.meta.url,{tailles:[[320,640,false],[390,844,true],[820,1180,false],[1280,800,true]],ensemble:2,tag:'push'},async c=>{const {js,v,until,pause,send}=c;
 await send('Page.addScriptToEvaluateOnNewDocument',{source:SIMU});
 const posts=()=>js('window.__push.posts');
 const etat=()=>js(`(()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('getready_push_'));return k?JSON.parse(localStorage.getItem(k)):null})()`);
 await c.entrer('lea','Bretagne');
 await c.onglet('settings');await pause(200);
 v('bloc « Rappels sur cet appareil » : désactivés, bouton pour les recevoir',await js(`!!document.getElementById('push-panel').offsetParent&&document.getElementById('push-status').textContent==='Désactivés sur cet appareil.'&&/Recevoir les rappels sur cet appareil/.test(document.getElementById('push-toggle').textContent)`),await js(`document.getElementById('push-status').textContent`));
 v('bouton de 44 px, rien ne dépasse',await js(`document.getElementById('push-toggle').getBoundingClientRect().height>=43.5`)&&await c.debord());
 await js(`document.getElementById('push-toggle').click()`);
 await until(async()=>(await posts()).length>=1,'premier envoi');await pause(200);
 const [premier]=await posts();
 v('accord demandé, abonnement avec la clé du relais, notifications visibles',await js(`Notification.permission==='granted'&&window.__push.keyLength===65&&window.__push.userVisibleOnly===true`));
 v('envoyé au relais : appareil et séjour en empreintes, adresse d’envoi, rappels',premier.action==='save'&&/^[0-9a-f]{32}$/.test(premier.deviceId)&&/^[0-9a-f]{32}$/.test(premier.tripKey)&&premier.subscription.endpoint.startsWith('https://fcm.googleapis.com/')&&premier.reminders.length>0,premier.reminders?.map(r=>r.title));
 const texte=JSON.stringify(premier);
 v('ni compte, ni adresse e-mail, ni identifiant de séjour envoyés',!/fictif-lea|@|legacy|lea@/.test(texte),texte.slice(0,200));
 v('rappels du séjour : départ dans 3 jours et veille, à 9 h',premier.reminders.some(r=>/départ dans 3 jours/.test(r.title))&&premier.reminders.some(r=>/départ demain/.test(r.title))&&premier.reminders.every(r=>new Date(r.at).getHours()===9),premier.reminders.map(r=>r.title));
 v('activés : message, liste des 3 prochains, bouton « Arrêter »',await js(`document.getElementById('push-status').textContent==='Activés sur cet appareil.'&&/Rappels activés sur cet appareil/.test(document.getElementById('push-feedback').textContent)&&document.querySelectorAll('#push-next li').length===3&&/Arrêter les rappels/.test(document.getElementById('push-toggle').textContent)`));
 v('liste des prochains rappels : rien ne dépasse',await c.debord()&&await js(`[...document.querySelectorAll('#push-next li')].every(li=>li.getBoundingClientRect().right<=document.getElementById('push-panel').getBoundingClientRect().right+.5)`));
 await js(`document.getElementById('push-panel').scrollIntoView({block:'center'})`);await c.shot('active');
 // Modification du séjour : les rappels suivent ; sans changement, rien n'est renvoyé.
 await js(`(()=>{const d=JSON.parse(JSON.stringify(window.appData));d.checklist=[...(d.checklist||[]),{id:Date.now(),texte:'Lampe frontale',fait:false,categorie:'AUTRE'}];window.appData=d;window.saveTripFromSync()})()`);
 await until(async()=>(await posts()).length>=2,'mise à jour',15000).catch(()=>0);
 const [,second]=await posts();
 v('modification : rappels renvoyés pour le même séjour, à jour',!!second&&second.tripKey===premier.tripKey&&second.deviceId===premier.deviceId&&JSON.stringify(second.reminders)!==JSON.stringify(premier.reminders),second?.reminders?.map(r=>r.body));
 await js(`window.saveTripFromSync()`);await pause(5500);
 v('sans changement : rien n’est renvoyé',(await posts()).length===2,(await posts()).length);
 // Autre séjour : rappels séparés (autre empreinte).
 await c.choisir('Montréal');await pause(5500);
 const apres=await posts();
 v('autre séjour : autre empreinte, même appareil',apres.length>=3&&apres.at(-1).tripKey!==premier.tripKey&&apres.at(-1).deviceId===premier.deviceId,apres.map(p=>p.tripKey.slice(0,6)));
 // Arrêter.
 await c.onglet('settings');await pause(150);
 await js(`document.getElementById('push-toggle').click()`);
 await until(async()=>(await posts()).some(p=>p.action==='forget'),'oubli');await pause(200);
 v('arrêter : le relais oublie l’appareil, désabonné, plus rien sur l’appareil',(await posts()).at(-1).deviceId===premier.deviceId&&await js(`window.__push.unsubscribed===1`)&&!await etat()&&await js(`document.getElementById('push-status').textContent==='Désactivés sur cet appareil.'`));
 // Réactiver, puis changer de compte : oubliés.
 await js(`document.getElementById('push-toggle').click()`);
 await until(async()=>(await posts()).filter(p=>p.action==='save').length>=4,'réactivé');await pause(300);
 const appareil=(await etat())?.deviceId;
 await js(`document.getElementById('cloud-sign-out').click()`);
 for(let i=0;i<3;i++){await pause(300);await js(`(()=>{const d=document.getElementById('app-dialog');if(!d||!(d.open||d.offsetParent))return;const b=[...d.querySelectorAll('button')].find(x=>x.offsetParent&&/déconnecter/i.test(x.textContent))||[...d.querySelectorAll('button')].filter(x=>x.offsetParent).pop();b&&b.click()})()`);}
 await until(async()=>(await posts()).filter(p=>p.action==='forget').length>=2,'oubli à la déconnexion',10000).catch(()=>0);
 v('déconnexion : les rappels de Léa sont oubliés sur cet appareil',(await posts()).filter(p=>p.action==='forget').at(-1)?.deviceId===appareil&&!await etat());
 // Démo : pas de rappels.
 await c.demo();await c.onglet('settings');await pause(150);
 v('démo : pas de bloc des rappels',await js(`!document.getElementById('push-panel').offsetParent`));
});
