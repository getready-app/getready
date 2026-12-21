import { lancer } from './lib.mjs';
// Le choix Planning / Carte est là dès l'ouverture (démo) et dès la première étape d'un séjour vide.
await lancer(import.meta.url,{tailles:[[390,844,false],[1280,800,true]],ensemble:2,tag:'choix'},async c=>{const {js,v,send,until,BASE}=c;const cache=()=>js(`document.getElementById('itinerary-view-switch').hidden`);
 await send('Page.navigate',{url:BASE+'/?demo=japon'});await until(()=>js(`location.search.includes('demo')&&document.readyState==='complete'&&window.appData?.programme?.length>0`),'démo');await c.onglet('programme');v('démo : choix visible',!await cache());
 await c.entrer('lea','Idées');await c.onglet('programme');v('séjour sans étape : choix caché',await js(`appData.programme.length===0`)&&await cache());
 await js(`(()=>{const b=document.createElement('button');b.dataset.action='openModal';b.dataset.actionArgs='["modal-programme"]';document.body.append(b);b.click();b.remove()})()`);
 await js(`(()=>{const p=(i,x)=>{document.getElementById(i).value=x};p('prog-ville','Lisbonne');p('prog-hotel','Hôtel fictif');p('prog-date-start','01/07/2027');p('prog-date-end','04/07/2027');document.querySelector('[data-action="saveProgramme"]').click()})()`);
 await until(()=>js(`appData.programme.length===1`),'étape ajoutée');await c.pause(60);v('première étape : choix visible',!await cache());});
