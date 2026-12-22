import { lancer } from './lib.mjs';
// Dates complètes de l'itinéraire (lot 1c), interrupteur allumé seulement ici : convertir un séjour inventé ne change rien à
// l'écran ; tout reste modifiable ; l'autre personne le voit ; « Revenir à cette version » annule. Interrupteur éteint : rien.
await lancer(import.meta.url,{tailles:[[320,720,true],[390,844,false],[1280,800,false]],ensemble:3,tag:'annees'},async c=>{const {js,v,until,dit}=c;
 const cache=()=>js(`document.getElementById('trip-full-dates').hidden`),interrupteur=n=>js(`localStorage.setItem('getready_essai_dates','${n}')`);
 const BRUT=/\d{4}-\d\d-\d\d/;
 // Tout le texte de l'itinéraire, étape par étape, jour par jour, avec les noms lus par les lecteurs d'écran.
 const ecran=async()=>{await c.onglet('programme');await c.pause(150);return js(`(()=>{const lu=e=>[e.innerText,...[...e.querySelectorAll('[aria-label]')].map(x=>x.getAttribute('aria-label'))].join('\\n'),t=[];
  for(let i=0;i<appData.programme.length;i++){document.querySelectorAll('.itinerary-city-card')[i].click();const n=document.querySelectorAll('.itinerary-date-card').length;for(let j=0;j<n;j++){document.querySelectorAll('.itinerary-date-card')[j].click();t.push(lu(document.getElementById('page-programme')));}}return t.join('\\n=====\\n')})()`);};
 const pages=async()=>{const t=[];for(const p of ['accueil','infos','checklist','budget']){await c.onglet(p);await c.pause(150);t.push(await js(`document.getElementById('page-${p}').innerText`));}return t.join('\n');};
 const jours=()=>js(`JSON.stringify(appData.programme.map(p=>[p.dateStart,p.dateEnd,...p.jours,...p.activites.map(a=>a.date)]))`);
 // L'envoi part un court instant après la modification : on le laisse commencer.
 const enLigne=async()=>{await c.pause(900);await until(async()=>await c.etat()==='success','enregistré en ligne');};
 await c.entrer('lea','Bretagne');
 await c.onglet('settings');v('interrupteur éteint : rien de proposé',await cache());
 await interrupteur(1);await js('refreshAllUI()');await c.onglet('settings');v('interrupteur allumé : proposé',!await cache());
 await js(`document.getElementById('trip-full-dates').closest('details').open=true;document.getElementById('trip-full-dates').scrollIntoView({block:'center'})`);await c.shot('bouton');v('pas de débordement (réglages)',await c.debord());
 const avant=await ecran(),pagesAvant=await pages(),courts=await jours();
 await js(`document.querySelector('[data-action="convertTripDates"]').click()`);await until(()=>js(`!!document.querySelector('dialog[open]')`),'question');await c.pause(250);await c.shot('question');
 await js(`[...document.querySelectorAll('dialog[open] button')].find(b=>/Enregistrer l’année/.test(b.textContent)).click()`);await until(()=>js(`appData.schemaVersion===2`),'converti');
 v('toutes les dates sont complètes',JSON.parse(await jours()).flat().every(d=>/^\d{4}-\d\d-\d\d$/.test(d)),await jours());
 const apres=await ecran();v('itinéraire : mêmes mots à l’écran',apres===avant,apres.split('\n').filter((l,i)=>l!==avant.split('\n')[i]).slice(0,4));
 await enLigne();const pagesApres=await pages();v('autres pages : mêmes mots',pagesApres===pagesAvant,pagesApres.split('\n').filter((l,i)=>l!==pagesAvant.split('\n')[i]).slice(0,4));v('autres pages : aucune date brute',!BRUT.test(pagesApres)&&!BRUT.test(apres),(pagesApres+apres).match(/.*\d{4}-\d\d-\d\d.*/)?.[0]);
 await c.onglet('settings');v('plus proposé une fois fait, retour possible',await cache()&&await js(`!document.getElementById('trip-before-import').hidden`));await enLigne();
 // Gérer l'itinéraire : ajouter une journée, une activité, changer la date, supprimer puis annuler.
 await c.onglet('programme');const id=await js(`appData.programme.at(-1).id`),debut=await js(`appData.programme.at(-1).dateStart`);
 const plus=n=>{const d=new Date(debut+'T12:00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10);};
 await c.act('selectItineraryDestination',[id]);await c.act('openItineraryEditor');await until(()=>c.active('modal-itinerary-editor'),'éditeur');await c.pause(150);
 v('éditeur : aucune date brute',!await js(`/\\d{4}-\\d\\d-\\d\\d/.test(document.getElementById('modal-itinerary-editor').innerText)`));
 const choisir=(champ,jour)=>js(`(()=>{const i=document.getElementById('${champ}'),p=document.getElementById(i.dataset.datePicker);p.value='${jour}';p.dispatchEvent(new Event('change',{bubbles:true}));return i.value})()`);
 const lointain=`${Number(debut.slice(0,4))+2}${debut.slice(4)}`;
 const ecrit=await choisir(`managed-new-day-${id}`,lointain);await c.act('addManagedDay',[id]);
 v('journée deux ans plus tard : année gardée et montrée',ecrit.includes(lointain.slice(0,4))&&await js(`appData.programme.at(-1).jours.includes('${lointain}')&&document.getElementById('modal-itinerary-editor').innerText.includes('${ecrit}')`),ecrit);
 await c.shot('editeur');v('pas de débordement (éditeur)',await c.debord());
 await c.act('deleteManagedDay',[id,lointain]);await c.pause(150);v('supprimée, message lisible',await js(`!appData.programme.at(-1).jours.includes('${lointain}')`)&&!BRUT.test(await js(`document.getElementById('undo-toast')?.innerText||''`)));
 await js(`document.querySelector('#undo-toast button').click()`);await c.pause(150);v('« Annuler » la remet',await js(`appData.programme.at(-1).jours.includes('${lointain}')`));await c.act('deleteManagedDay',[id,lointain]);
 await c.fermer('modal-itinerary-editor');
 await c.act('selectItineraryDay',[id,debut]);const nb=await js(`appData.programme.at(-1).activites.filter(a=>a.date==='${debut}').length`);
 await c.act('startEditDay',[id,debut]);await c.pause(100);const champ=`edit-day-date-${id}_${debut.replaceAll('-','_')}`;
 v('changer la date : champ court et calendrier juste',!BRUT.test(await js(`document.getElementById('${champ}').value`))&&await js(`document.getElementById('${champ}-picker').value`)===debut);
 await choisir(champ,plus(3));await c.act('saveEditDay',[id,debut]);await c.pause(150);
 v('la journée et ses activités changent ensemble',nb>0&&await js(`appData.programme.at(-1).activites.filter(a=>a.date==='${plus(3)}').length`)===nb&&await js(`document.querySelectorAll('.itinerary-activity').length`)===nb);
 // L'étape : ouverte puis enregistrée sans rien changer, aucune question et rien ne bouge.
 const fige=await jours();await c.act('openEditProgrammeModal',[id]);await until(()=>c.active('modal-programme'),'étape');await c.pause(150);
 v('étape : dates courtes dans le formulaire',!BRUT.test(await js(`document.getElementById('prog-date-start').value+document.getElementById('prog-date-end').value`)));
 await js(`document.querySelector('#modal-programme [data-action="saveProgramme"]').click()`);await until(async()=>!await c.active('modal-programme'),'étape enregistrée');v('étape rouverte et enregistrée : rien ne bouge',await jours()===fige,await jours());
 // Carnet, carte, copie pour l'autre personne.
 await c.act('openAddProgrammeModal');await until(()=>c.active('modal-programme'),'nouvelle étape');await c.pause(150);
 await js(`document.getElementById('prog-ville').value='Ville Exemple';document.getElementById('prog-hotel').value='Hôtel fictif'`);await choisir('prog-date-start',plus(5));await choisir('prog-date-end',plus(6));
 await js(`document.querySelector('#modal-programme [data-action="saveProgramme"]').click()`);await until(async()=>!await c.active('modal-programme'),'étape ajoutée');v('nouvelle étape : journées complètes',await js(`appData.programme.at(-1).jours.join()`)===[plus(5),plus(6)].join(),await jours());
 await enLigne();const complet=await jours();await c.recharger();await until(()=>js(`appData.programme.length>3`),'relu');v('relu après rechargement',await jours()===complet);
 // Retour à la version d'avant.
 await c.onglet('settings');await until(()=>js(`!document.getElementById('trip-before-import').hidden`),'retour proposé après rechargement',15000);await js(`document.querySelector('[data-action="restoreTripBeforeImport"]').click()`);await until(()=>js(`!!document.querySelector('dialog[open]')`),'question retour');await c.pause(200);
 await js(`[...document.querySelectorAll('dialog[open] button')].find(b=>/Revenir/.test(b.textContent)).click()`);await until(()=>js(`appData.schemaVersion!==2`),'revenu');v('version d’avant retrouvée à l’identique',await jours()===courts&&await ecran()===avant);
 await enLigne();dit(courts.slice(0,120));
});
