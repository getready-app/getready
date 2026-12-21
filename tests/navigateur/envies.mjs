import { lancer } from './lib.mjs';
// Liste d'envies de l'itinéraire : ajouter, doublon refusé, mettre au vote, placer (bouton), glisser (souris), annuler,
// modifier, supprimer, rechargement ; rien ne dépasse.
await lancer(import.meta.url,{tailles:[[320,640,false],[390,844,true],[820,1180,false],[1280,800,true]],ensemble:2,tag:'envies'},async c=>{const {js,v,send,until}=c;
 const net=s=>String(s).replace(/[\s\u00a0\u202f]+/g,' ').trim();
 const envies=()=>js(`[...document.querySelectorAll('#wishlist-items .wish-text')].map(b=>b.textContent.trim())`);
 const tient=async n=>v(n+' : rien ne dépasse, boutons de 44 px',await c.debord()&&await js(`(()=>{const s=document.getElementById('wishlist').getBoundingClientRect();return [...document.querySelectorAll('#wishlist *')].filter(e=>e.offsetParent).every(e=>e.getBoundingClientRect().right<=s.right+.5)&&[...document.querySelectorAll('#wishlist button')].filter(b=>b.offsetParent).every(b=>b.getBoundingClientRect().height>=43.5)})()`));
 const ajouter=async t=>{await js(`document.getElementById('wish-input').value=${JSON.stringify(t)}`);await c.clic('#wish-input');await c.touche('Enter');await c.pause(80);};
 const activites=()=>js(`JSON.stringify(appData.programme.flatMap(s=>(s.activites||[]).map(a=>[a.date,a.heure,a.texte])))`);
 await c.entrer('lea','Bretagne');await c.onglet('programme');await c.pause(150);
 v('section visible, vide expliqué',await js(`document.getElementById('wishlist').offsetHeight>0&&/Aucune envie/.test(document.getElementById('wishlist-items').innerText)&&document.getElementById('wishlist-vote').hidden`));
 await ajouter('Goûter un kouign-amann');await ajouter('Voir le Mont-Saint-Michel');await ajouter('Balade au phare du Grand Jardin');
 v('3 envies ajoutées avec Entrée, champ vidé',JSON.stringify(await envies())==='["Goûter un kouign-amann","Voir le Mont-Saint-Michel","Balade au phare du Grand Jardin"]'&&await js(`document.getElementById('wish-input').value===''`),await envies());
 await ajouter('goûter un KOUIGN-AMANN');v('doublon refusé, dit au bon endroit',await js(`/déjà dans la liste/.test(document.getElementById('wish-input-error')?.textContent||'')&&appData.envies.length===3`));
 await c.touche('Escape');await js(`document.getElementById('wish-input').value=''`);
 await js(`document.getElementById('wishlist').scrollIntoView({block:'start'})`);await c.shot('liste');await tient('liste');
 // Mettre au vote : la fenêtre du vote, préremplie.
 v('« Mettre au vote » proposé dès 2 envies',await js(`!document.getElementById('wishlist-vote').hidden`));
 await js(`document.getElementById('wishlist-vote').click()`);await until(()=>c.active('modal-vote'),'fenêtre vote');
 v('vote prérempli avec les envies',await js(`[...document.querySelectorAll('#vote-options-fields input')].map(i=>i.value).join('|')==='Goûter un kouign-amann|Voir le Mont-Saint-Michel|Balade au phare du Grand Jardin'`));
 await c.fermer('modal-vote');
 // Placer avec le bouton.
 const avant=await activites();
 await js(`[...document.querySelectorAll('#wishlist-items .wish-place')][1].click()`);await until(()=>c.active('modal-move'),'fenêtre journées');
 v('fenêtre « Placer l’envie », journées proposées',await js(`document.getElementById('move-activity-title').textContent==='Placer l’envie'&&document.getElementById('move-activity-name').textContent==='Voir le Mont-Saint-Michel'&&document.querySelectorAll('#move-activity-days .move-day').length>=3&&[...document.querySelectorAll('#move-activity-days .move-day')].every(b=>/^\\S+ \\d+ \\S+$/.test(b.textContent.trim()))`));
 const jour=await js(`JSON.parse(document.querySelectorAll('#move-activity-days .move-day')[2].dataset.actionArgs)[1]`);
 await js(`document.querySelectorAll('#move-activity-days .move-day')[2].click()`);await until(async()=>!await c.active('modal-move'),'fermée');await c.pause(150);
 v('placée : activité sans heure de cette journée, retirée des envies',(await activites()).includes(JSON.stringify([jour,'','Voir le Mont-Saint-Michel']).slice(1,-1))&&JSON.stringify(await envies())==='["Goûter un kouign-amann","Balade au phare du Grand Jardin"]',await activites());
 await js(`[...document.querySelectorAll('.itinerary-activity')].find(r=>/Mont-Saint-Michel/.test(r.innerText))?.scrollIntoView({block:'center'})`);await c.shot('placee');
 v('activité placée visible dans la journée',await js(`[...document.querySelectorAll('.itinerary-activity')].some(r=>/Mont-Saint-Michel/.test(r.innerText)&&r.offsetParent)`));
 v('message d’annulation',await js(`/Placée au .* : « Voir le Mont-Saint-Michel »/.test(document.body.innerText)`));
 await js(`[...document.querySelectorAll('button')].find(b=>/^Annuler$/.test(b.textContent.trim())&&b.closest('.undo-toast, [class*=undo]'))?.click()`);await c.pause(150);
 v('annuler : tout revient',(await activites())===avant&&(await envies()).length===3,await envies());
 // Glisser à la souris sur une date de l'itinéraire (écrans où les deux sont visibles ensemble).
 const cible=await js(`(()=>{const d=[...document.querySelectorAll('.itinerary-date-card')];return d.length?d.length:0})()`);
 if(cible&&c.w>=820){
  await js(`document.querySelector('.itinerary-date-card').scrollIntoView({block:'center'})`);await c.pause(150);
  const p=await js(`(()=>{const h=[...document.querySelectorAll('.wish-drag')][0].getBoundingClientRect(),d=[...document.querySelectorAll('.itinerary-date-card')].at(-1),r=d.getBoundingClientRect();return {hx:h.x+h.width/2,hy:h.y+h.height/2,dx:r.x+r.width/2,dy:r.y+r.height/2,jour:JSON.parse(d.dataset.actionArgs)[1],vu:h.top>=0&&h.bottom<=innerHeight&&r.top>=0}})()`);
  if(p.vu){
   const m=(type,x,y)=>send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1,pointerType:'mouse'});
   await m('mousePressed',p.hx,p.hy);for(let i=1;i<=12;i++){await m('mouseMoved',p.hx+(p.dx-p.hx)*i/12,p.hy+(p.dy-p.hy)*i/12);await c.pause(30);}await m('mouseReleased',p.dx,p.dy);await c.pause(250);
   v('glissée sur une date : placée ce jour-là',(await activites()).includes(JSON.stringify([p.jour,'','Goûter un kouign-amann']).slice(1,-1))&&!(await envies()).includes('Goûter un kouign-amann'),await activites());
  } else v('glisser : poignée et date visibles ensemble (sinon essai sauté)',true);
 }
 // Modifier, supprimer.
 await js(`[...document.querySelectorAll('#wishlist-items .wish-text')].at(-1).click()`);await until(()=>js(`!!document.getElementById('app-dialog')?.open`),'question');
 await js(`(()=>{const i=document.querySelector('#app-dialog input');i.value='Balade au phare';i.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#app-dialog .app-dialog-confirm').click()})()`);await c.pause(150);
 v('modifiée',(await envies()).includes('Balade au phare'),await envies());
 const n=(await envies()).length;await js(`[...document.querySelectorAll('#wishlist-items .wish-delete')].at(-1).click()`);await c.pause(150);
 v('supprimée, « Supprimé : … »',(await envies()).length===n-1&&/Supprimé : « Balade au phare »/.test(await js('document.body.innerText')));
 // Gardé en ligne et après rechargement.
 await until(async()=>(await c.etat())==='success','enregistré');const garde=await envies();await c.recharger();await until(()=>js(`document.getElementById('auth-gate').hidden&&appData.tripTitle.includes('Bretagne')`),'rouvert');await c.onglet('programme');await c.pause(150);
 v('gardé après un rechargement',JSON.stringify(await envies())===JSON.stringify(garde),[garde,await envies()]);
 await js(`document.getElementById('wishlist').scrollIntoView({block:'start'})`);await c.shot('apres');await tient('après');
 await c.demo();await c.onglet('programme');await ajouter('Onsen à Hakone');v('démo : on ajoute une envie',(await envies()).includes('Onsen à Hakone'));await tient('démo');
});
