import { lancer } from './lib.mjs';
// Séjour à Montréal, appareil resté à l'heure de Paris : « Aujourd'hui » compte le vrai temps restant, et l'agenda reçoit des
// heures sans ambiguïté. L'écart (5 ou 6 h selon la saison) est recalculé ici, sans passer par le code de l'appli.
const HORLOGE=`(()=>{const R=Date;let d=0;const regler=(h,m)=>{const n=new R(R.now());d=new R(n.getFullYear(),n.getMonth(),n.getDate(),h,m,5).getTime()-R.now()};regler(12,0);class F extends R{constructor(...a){a.length?super(...a):super(R.now()+d)}static now(){return R.now()+d}}window.Date=F;window.__heure=(h,m)=>{regler(h,m);document.dispatchEvent(new Event('visibilitychange'))}})()`;
const LIRE=`(()=>{const s=document.getElementById('today-mode'),t=q=>s.querySelector(q)?.textContent.replace(/\\s+/g,' ').trim()??'';return {heure:t('.today-mode-when strong'),quand:t('[data-today-when]'),quoi:t('.today-mode-next h3'),note:t('.today-mode-next .today-mode-detail'),suite:[...s.querySelectorAll('.today-mode-list .today-item-time small')].length,passe:t('.today-mode-past summary')}})()`;
await lancer(import.meta.url,{tailles:[[320,720,true],[390,844,false],[1280,800,false]],ensemble:3,tag:'fuseaux'},async c=>{const {js,v,send}=c;
 await send('Emulation.setTimezoneOverride',{timezoneId:'Europe/Paris'});await send('Page.addScriptToEvaluateOnNewDocument',{source:HORLOGE});await c.entrer('lea','Montréal');await c.onglet('accueil');
 const ecart=await js(`(()=>{const h=z=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:z,hour:'2-digit',hourCycle:'h23'}).format(new Date()));return (h('Europe/Paris')-h('America/Toronto')+24)%24})()`);
 await js(`__heure(${13+ecart},0)`);let x=await js(LIRE);
 v('13 h à Montréal : visite de 14 h dans une heure',x.heure==='14:00'&&x.quand==='Dans 1 h'&&/belvédère/.test(x.quoi),x);v('heure du téléphone écrite',x.note===`Heure locale · ${14+ecart}:00 sur cet appareil`,x.note);
 v('le patin de 9 h 30 est passé, le dîner reste à venir',x.passe==='Déjà passé (1)'&&x.suite>=2,x);v('pas de débordement',await c.debord());await js('scrollTo(0,0)');await c.shot('paris');
 await js(`__heure(${8+ecart},30)`);x=await js(LIRE);v('8 h 30 à Montréal : le patin dans une heure',x.heure==='09:30'&&x.quand==='Dans 1 h',x);
 // Agenda : le fichier est lu au moment du téléchargement.
 await c.onglet('programme');await js(`window.fichier=null;URL.createObjectURL=b=>{window.fichier=b;return 'blob:essai'};HTMLAnchorElement.prototype.click=function(){};document.querySelector('[data-action="exportItineraryCalendar"]').click()`);
 const ics=(await js('window.fichier.text()')).replace(/\r\n /g,''),fiche=t=>ics.split('BEGIN:VEVENT').find(e=>e.includes(t))||'',heure=t=>fiche(t).match(/DTSTART:\d{8}T(\d{4})00Z/)?.[1];
 const utc=(h,m='00')=>String((h+(ecart-await0))%24).padStart(2,'0')+m,await0=await js(`(()=>{const h=z=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:z,hour:'2-digit',hourCycle:'h23'}).format(new Date()));return (h('Europe/Paris')-h('UTC')+24)%24})()`);
 v('agenda : la visite à la bonne heure',heure('belvédère')===utc(14),fiche('belvédère'));v('agenda : réservation sans ville, celle de l’étape',heure('beaux-arts')===utc(10),fiche('beaux-arts'));
 v('agenda : vol du départ à l’heure de Paris',heure('Paris → Montréal')===String((10-await0+24)%24).padStart(2,'0')+'15',fiche('Paris → Montréal'));v('agenda : arrivée du vol écrite',/Arrivée 12:05\\?, heure locale/.test(fiche('Paris → Montréal')),fiche('Paris → Montréal'));
 v('agenda : heure locale écrite à Montréal, pas à Paris',/Heure locale : 14:00/.test(fiche('belvédère'))&&!/Heure locale :/.test(fiche('Paris → Montréal')));v('séjour enregistré : rien d’ajouté',await js(`!/timeZone|America|shift/.test(JSON.stringify(appData))`));
 // Séjour en France, appareil en France : rien ne change à l'écran.
 await c.choisir('Bretagne');await c.onglet('accueil');v('Bretagne : aucune « heure locale »',!await js(`/heure locale/i.test(document.getElementById('page-accueil').textContent)`));
});
