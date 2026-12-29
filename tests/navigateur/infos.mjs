import { lancer } from './lib.mjs';
// Infos utiles du Carnet, sur la démo : ajouter, lien complété ou refusé, modifier sans perdre les sources, supprimer puis
// annuler ; puis un vote : ajouter des choix jusqu'à la limite, retirer son vote. Tout est inventé.
await lancer(import.meta.url,{tailles:[[390,844,true],[1280,800,false]],tag:'infos'},async c=>{const {js,v,act,until,debord}=c;await c.demo();await c.onglet('infos');
 const remplir=o=>js(`(()=>{for(const [k,x] of Object.entries(${JSON.stringify(o)})){const e=document.getElementById(k);if(!e)throw Error('champ '+k);e.value=x;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}})()`);
 const bouton=(m,a)=>js(`(()=>{const b=[...document.querySelectorAll('${m} [data-action="${a}"]')].find(b=>b.getClientRects().length);if(!b)throw Error('bouton ${a}');b.click()})()`),ferme=m=>until(async()=>!await c.active(m),'fermée '+m);
 const erreurs=m=>js(`[...document.querySelectorAll('#${m} [aria-invalid="true"]')].map(e=>e.id).join()`),titres=()=>js(`[...document.querySelectorAll('#infos-list .info-row strong')].map(e=>e.textContent).join('|')`);
 // Infos.
 await act('switchNotebookTab',['infos']);const n=await js('appData.infos.length'),depart=await titres();v('infos de la démo affichées',n>1&&depart.split('|').length===n,depart);
 await c.ouvrir('modal-infos','openAddInfoModal');await bouton('#modal-infos','saveInfo');v('sans titre : refusé',await erreurs('modal-infos')==='info-title'&&await js(`appData.infos.length===${n}`),await erreurs('modal-infos'));
 await remplir({'info-title':'Wifi <b>inventé</b>','info-desc':'Code : 1234','info-lien':'pas un lien'});await bouton('#modal-infos','saveInfo');v('lien non valide : refusé',await erreurs('modal-infos')==='info-lien',await erreurs('modal-infos'));
 await remplir({'info-lien':'exemple.fr/wifi'});await bouton('#modal-infos','saveInfo');await ferme('modal-infos');
 v('ajoutée : lien complété, texte jamais lu comme du code',await js(`appData.infos.at(-1).lien==='https://exemple.fr/wifi'&&!document.querySelector('#infos-list strong b')`)&&(await titres()).endsWith('|Wifi <b>inventé</b>')&&await js(`localStorage.getItem('getready_demo_japon_v1').includes('exemple.fr/wifi')`),await titres());
 v('icône selon le titre',await js(`!!document.querySelector('#infos-list .info-row:last-child .fa-wifi')`));
 await js(`document.querySelector('#infos-list .info-row summary').click()`);await c.pause(100);await bouton('#infos-list','openEditInfoModal');await until(()=>c.active('modal-infos'),'modifier');
 const sources=await js('appData.infos[0].sources.length');v('modifier : la bonne info, bouton « Supprimer »',await js(`document.getElementById('info-title').value===appData.infos[0].titre&&document.getElementById('info-delete').getClientRects().length>0`));
 await remplir({'info-desc':'Texte changé'});await bouton('#modal-infos','saveInfo');await ferme('modal-infos');v('modifiée : texte changé, sources gardées',await js(`appData.infos[0].desc==='Texte changé'&&appData.infos[0].sources.length===${sources}&&document.querySelectorAll('#infos-list .info-row:first-child .info-source-link').length===${sources}`)&&sources>0);
 await act('openEditInfoModal',[await js('appData.infos.at(-1).id')]);await until(()=>c.active('modal-infos'),'modifier');await act('deleteFromEditModal',['infos']);await until(()=>js(`appData.infos.length===${n}`),'supprimée');v('supprimée : liste du départ',await titres()===depart,await titres());
 await act('undoLastDelete');v('annulé : elle revient à sa place',(await titres()).endsWith('|Wifi <b>inventé</b>'),await titres());v('infos : rien ne dépasse',await debord());
 // Votes.
 await act('switchNotebookTab',['votes']);await c.ouvrir('modal-vote','openAddVoteModal');for(let i=0;i<4;i++)await act('addVoteOptionField');
 v('six choix au plus, bouton « ajouter » retiré',await js(`document.querySelectorAll('#vote-options-fields input').length===6&&document.getElementById('vote-option-add').hidden&&document.activeElement.id==='vote-option-5'`));
 await remplir({'vote-question':'Quel soir ?','vote-option-0':'Lundi','vote-option-1':'Mardi'});await bouton('#modal-vote','saveVote');await ferme('modal-vote');v('choix vides ignorés',await js('appData.votes.at(-1).options.length===2'));
 await js(`document.querySelector('#votes-list .vote-option').click()`);await until(()=>js('(appData.voteBallots||[]).length===1'),'voté');await bouton('#votes-list','removeMyVote');v('vote retiré',await js(`appData.voteBallots.length===0&&!document.querySelector('#votes-list .vote-option.is-mine')`)&&await js(`!document.querySelector('#votes-list [data-action="removeMyVote"]')`));v('votes : rien ne dépasse',await debord());
});
