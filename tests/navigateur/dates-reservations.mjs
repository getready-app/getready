import { lancer } from './lib.mjs';
// Une réservation garde sa vraie année (22/12/2026) : date choisie dans le calendrier, année écrite seulement si la date
// courte serait relue dans une autre année, carte lisible, rouvrir puis enregistrer ne change rien.
await lancer(import.meta.url,{tailles:[[320,720,false],[390,844,true],[1280,800,false]],ensemble:2,tag:'dates'},async c=>{const {js,v,until,dit}=c;
 await c.entrer('lea','Bretagne');
 const debut=await js(`appData.tripStart`),an=Number(debut.slice(0,4));dit(debut);
 const choisir=(id,jour)=>js(`(()=>{const i=document.getElementById('${id}'),p=document.getElementById(i.dataset.datePicker);p.value='${jour}';p.dispatchEvent(new Event('input',{bubbles:true}));p.dispatchEvent(new Event('change',{bubbles:true}));return i.value})()`);
 // Rouvre le dernier trajet : le calendrier du formulaire montre la date telle que l'appli la relit.
 const relire=async()=>{await c.act('openEditTransportModal',[await js(`appData.transports.length-1`)]);await until(()=>c.active('modal-transport'),'trajet rouvert');await c.pause(150);
  const jour=await js(`document.getElementById(document.getElementById('transport-date').dataset.datePicker).value`);await js(`document.querySelector('#modal-transport [data-action="saveTransport"]').click()`);await until(async()=>!await c.active('modal-transport'),'réenregistré');return jour;};
 await c.onglet('infos');await c.act('switchNotebookTab',['vols']);await c.pause(300);
 const trajet=async jour=>{await c.act('openAddTransportModal');await until(()=>c.active('modal-transport'),'trajet');await c.pause(150);const texte=await choisir('transport-date',jour);
  await js(`document.getElementById('transport-dep-gare').value='Gare Exemple';document.getElementById('transport-arr-gare').value='Gare Test';document.querySelector('#modal-transport [data-action="saveTransport"]').click()`);
  await until(async()=>!await c.active('modal-transport'),'trajet enregistré');return {texte,garde:await js(`appData.transports.at(-1).date`)};};
 let r=await trajet(debut);dit(r);v('pendant le séjour : date courte',!/\d{4}/.test(r.garde)&&await relire()===debut,r);
 const loin=`${an+1}-11-28`;r=await trajet(loin);dit(r);v('autre année : écrite dans le champ et enregistrée',r.texte===`28 nov. ${an+1}`&&r.garde===r.texte,r);
 v('relue à la bonne date',await relire()===loin);
 await c.pause(300);
 const carte=await js(`(()=>{const m=[...document.querySelectorAll('.date-badge-month')].filter(e=>e.offsetParent&&/${an+1}/.test(e.textContent))[0];if(!m)return null;const b=m.closest('.date-badge').getBoundingClientRect(),k=m.closest('.date-badge').parentElement.getBoundingClientRect();m.scrollIntoView({block:'center'});return {texte:m.textContent,l:Math.round(b.width),h:Math.round(b.height),dedans:b.right<=k.right+1&&b.left>=k.left-1,coupe:m.scrollWidth>m.clientWidth+1}})()`);dit(carte);
 v('carte : année affichée, sans rien couper',!!carte&&carte.dedans&&!carte.coupe,carte);v('pas de débordement (cartes)',await c.debord());await c.pause(150);await c.shot('carte');
 const n=await js(`appData.transports.length`);await relire();
 v('rouvert puis enregistré : même date',await js(`appData.transports.length===${n}&&appData.transports.at(-1).date==='28 nov. ${an+1}'`));
});
