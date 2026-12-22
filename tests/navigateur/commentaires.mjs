import { lancer } from './lib.mjs';
// Commentaires et 👍 : sur une envie, sur un vote, puis sur l'activité née de l'envie placée. Rien ne dépasse.
await lancer(import.meta.url,{tailles:[[320,640,false],[390,844,true],[820,1180,false],[1280,800,true]],ensemble:2,tag:'commentaires'},async c=>{const {js,v,until}=c;
 const net=s=>String(s).replace(/[\s\u00a0\u202f]+/g,' ').trim();
 const ajouterEnvie=async t=>{await js(`document.getElementById('wish-input').value=${JSON.stringify(t)}`);await c.clic('#wish-input');await c.touche('Enter');await c.pause(80);};
 const ecrire=async t=>{await js(`document.getElementById('comment-input').value=${JSON.stringify(t)}`);await c.clic('#comment-input');await c.touche('Enter');await c.pause(100);};
 const messages=()=>js(`[...document.querySelectorAll('#comments-list .comment-item')].map(li=>li.innerText.replace(/[\\s\\u00a0\\u202f]+/g,' ').trim())`);
 const tient=async n=>v(n+' : rien ne dépasse, boutons de 44 px',await c.debord()&&await js(`(()=>{const m=document.querySelector('#modal-comments .modal-content');if(!m||!m.offsetParent)return true;const r=m.getBoundingClientRect();return [...m.querySelectorAll('*')].filter(e=>e.offsetParent).every(e=>e.getBoundingClientRect().right<=r.right+.5)&&[...m.querySelectorAll('button:not(.modal-close)')].filter(b=>b.offsetParent).every(b=>b.getBoundingClientRect().height>=43.5)})()`),await js(`(()=>{const m=document.querySelector('#modal-comments .modal-content');if(!m||!m.offsetParent)return '';const r=m.getBoundingClientRect();return JSON.stringify({w:innerWidth,sw:document.documentElement.scrollWidth,mr:r.right,d:[...m.querySelectorAll('*')].filter(e=>e.offsetParent&&e.getBoundingClientRect().right>r.right+.5).map(e=>e.id||e.className),b:[...m.querySelectorAll('button')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<43.5).map(b=>(b.id||b.className)+':'+b.getBoundingClientRect().height)})})()`));
 await c.entrer('lea','Bretagne');await c.onglet('programme');await c.pause(150);
 await ajouterEnvie('Goûter un kouign-amann');
 const bulle=`[...document.querySelectorAll('#wishlist-items .wish-item')].find(r=>/kouign/.test(r.innerText)).querySelector('.comment-badge')`;
 v('envie : bulle visible, 44 px, nommée',await js(`(()=>{const b=${bulle};return !!b&&b.getBoundingClientRect().height>=43.5&&/Commentaires sur « Goûter un kouign-amann » : aucun message/.test(b.getAttribute('aria-label'))})()`));
 v('ligne de l’envie : rien ne dépasse',await js(`(()=>{const r=[...document.querySelectorAll('#wishlist-items .wish-item')][0],k=r.getBoundingClientRect();return [...r.children].every(e=>e.getBoundingClientRect().right<=k.right+.5)&&r.querySelector('.wish-text').getBoundingClientRect().width>=60})()`));
 await js(`(${bulle}).click()`);await until(()=>c.active('modal-comments'),'fenêtre');
 v('sans prénom : « Un membre », invitation à l’ajouter, jamais l’adresse',await js(`/^Signé « Un membre »\. Ajoute ton prénom dans Réglages/.test(document.getElementById('comments-who').textContent)&&!/@/.test(document.getElementById('modal-comments').innerText)`),await js(`document.getElementById('comments-who').textContent`));
 await c.fermer('modal-comments');await js(`const f=document.getElementById('profile-prenom');f.value='Léa';f.dispatchEvent(new Event('change',{bubbles:true}))`);await js(`(${bulle}).click()`);await until(()=>c.active('modal-comments'),'fenêtre');
 v('fenêtre : idée nommée, vide expliqué, signé « Léa »',await js(`document.getElementById('comments-target').textContent==='Goûter un kouign-amann'&&/Pas encore de message/.test(document.getElementById('comments-list').innerText)&&document.getElementById('comments-who').textContent==='Signé « Léa ».'`),await js(`document.getElementById('comments-who').textContent`));
 await js(`document.getElementById('comment-input').value='   '`);await c.clic('#comment-input');await c.touche('Enter');await c.pause(60);
 v('message vide refusé',await js(`/Écris ton message/.test(document.getElementById('comment-input-error')?.textContent||'')&&!(appData.commentaires||[]).length`));
 await ecrire('Il faut réserver la veille');
 v('après l’envoi : plus d’erreur affichée',await js(`!document.getElementById('comment-input-error')?.textContent&&document.getElementById('comment-input').getAttribute('aria-invalid')!=='true'`));
 v('message envoyé avec Entrée : Léa, à l’instant, champ vidé',(await messages()).length===1&&/^Léa · à l’instant Il faut réserver la veille/.test((await messages())[0])&&await js(`document.getElementById('comment-input').value===''`),await messages());
 await js(`document.getElementById('comments-thumb').click()`);await c.pause(80);
 // Attendu jusqu'à 3 s : les machines de GitHub sont plus lentes que le Mac.
 v('👍 mis : bouton pressé, compté, plein (couleur différente)',await c.until(()=>js(`(()=>{const t=document.getElementById('comments-thumb');return t.getAttribute('aria-pressed')==='true'&&/· 1$/.test(t.textContent)&&getComputedStyle(t).backgroundColor===getComputedStyle(document.querySelector('.comment-send')).backgroundColor===false})()`),'pouce',3000).catch(()=>false));
 await js(`document.getElementById('comments-thumb').click()`);await c.pause(80);v('👍 retiré',await js(`document.getElementById('comments-thumb').getAttribute('aria-pressed')==='false'&&!(appData.commentaires||[]).some(x=>x.type==='pouce')`));
 await js(`document.getElementById('comments-thumb').click()`);await c.pause(80);
 await c.shot('fenetre');await tient('fenêtre');
 // Supprimer son message, puis Annuler.
 await js(`document.querySelector('#comments-list .comment-delete').click()`);await c.pause(120);
 v('supprimé : « Supprimé : … » et liste vide',/Supprimé : « Il faut réserver la veille »/.test(await js('document.body.innerText'))&&/Pas encore de message/.test(await js(`document.getElementById('comments-list').innerText`)));
 await js(`[...document.querySelectorAll('button')].find(b=>/^Annuler$/.test(b.textContent.trim())&&b.closest('[class*=undo]'))?.click()`);await c.pause(150);
 v('annuler : le message revient',(await messages()).length===1);
 // Message d'une autre personne : pas de corbeille. Posé dans la page après la synchronisation (rien d'enregistré).
 await until(async()=>(await c.etat())==='success','synchronisé');await c.pause(300);
 // « Annuler » vient d'être enregistré : sa réponse peut arriver après et remplacer la page. On repose le message tant qu'il n'y reste pas.
 for(let essai=0;essai<4;essai++){if(await js(`(appData.commentaires||[]).some(x=>x.id===777)`))break;
  await js(`(()=>{const w=appData.envies[0];appData.commentaires=[...appData.commentaires,{id:777,cible:'envie:'+w.id,type:'texte',texte:'Trop cher ?',auteur:'Yanis',voter:'autre-personne',at:new Date(Date.now()-3*3600e3).toISOString()}];refreshAllUI();document.querySelector('[data-action="toggleCommentThumb"]').blur()})()`);
  await c.pause(1200);await until(async()=>(await c.etat())==='success','synchronisé 2');}
 await js(`(()=>{const w=appData.envies[0];document.querySelector('#comments-list')&&0})()`);
 await c.fermer('modal-comments');await js(`(${bulle}).click()`);await until(()=>c.active('modal-comments'),'fenêtre 2');
 const m=await messages();v('message de Yanis : affiché, sans corbeille',m.some(x=>/^Yanis · il y a 3 h Trop cher \?$/.test(x))&&await js(`[...document.querySelectorAll('#comments-list .comment-item')].filter(li=>li.querySelector('.comment-delete')).length===1`),m);
 await c.fermer('modal-comments');
 v('bulle de l’envie : compte « 3 » (2 messages, 1 👍)',await js(`(${bulle}).textContent.trim()==='3'`),await js(`(${bulle}).textContent`));
 // Placer l'envie : ses messages suivent l'activité, qui affiche alors sa bulle.
 await js(`[...document.querySelectorAll('#wishlist-items .wish-place')][0].click()`);await until(()=>c.active('modal-move'),'journées');
 await js(`document.querySelectorAll('#move-activity-days .move-day')[1].click()`);await until(async()=>!await c.active('modal-move'),'placée');await c.pause(150);
 v('activité : bulle avec les messages de l’envie',await js(`(()=>{const r=[...document.querySelectorAll('.itinerary-activity')].find(a=>/kouign/.test(a.innerText));const b=r?.querySelector('.comment-badge');return !!b&&b.textContent.trim()==='3'})()`));
 v('autres activités : pas de bulle (ligne déjà pleine)',await js(`[...document.querySelectorAll('.itinerary-activity')].filter(a=>!/kouign/.test(a.innerText)).every(a=>!a.querySelector('.comment-badge'))`));
 v('ligne de l’activité : rien ne dépasse',await js(`[...document.querySelectorAll('.itinerary-activity')].every(a=>{const k=a.getBoundingClientRect();return [...a.children].every(e=>e.getBoundingClientRect().right<=k.right+.5)})`));
 await js(`[...document.querySelectorAll('.itinerary-activity')].find(a=>/kouign/.test(a.innerText)).scrollIntoView({block:'center'})`);await c.shot('activite');
 await js(`[...document.querySelectorAll('.itinerary-activity')].find(a=>/kouign/.test(a.innerText)).querySelector('.comment-badge').click()`);await until(()=>c.active('modal-comments'),'fenêtre activité');
 v('depuis l’activité : mêmes messages',(await messages()).length===2);await c.fermer('modal-comments');
 // Vote : bouton Commentaires.
 await c.onglet('infos');await js(`document.querySelector('[data-notebook-choice="votes"]').click()`);await c.pause(80);
 await js(`document.querySelector('[data-action="openAddVoteModal"]').click()`);await until(()=>c.active('modal-vote'),'vote');
 await js(`document.getElementById('vote-question').value='Soir';document.getElementById('vote-option-0').value='Port';document.getElementById('vote-option-1').value='Plage';document.querySelector('[data-action="saveVote"]').click()`);await c.pause(150);
 await js(`[...document.querySelectorAll('#votes-list .vote-action')].find(b=>/Commentaires/.test(b.textContent)).click()`);await until(()=>c.active('modal-comments'),'fenêtre vote');
 v('vote : fenêtre nommée par la question',await js(`document.getElementById('comments-target').textContent==='Soir'`));
 await ecrire('Plage, il fera beau');await c.fermer('modal-comments');
 v('vote : « Commentaires (1) »',await js(`[...document.querySelectorAll('#votes-list .vote-action')].some(b=>b.textContent.trim()==='Commentaires (1)')`));
 // Enregistré : rechargé, toujours là (le message de Yanis posé dans la page n'a pas été enregistré).
 await until(async()=>(await c.etat())==='success','enregistré');await c.recharger();await until(()=>js(`document.getElementById('auth-gate').hidden&&(appData.commentaires||[]).length>0`),'rouvert');
 v('gardé après un rechargement (le message posé pour Yanis aussi : il était dans la page)',await js(`appData.commentaires.filter(x=>x.type==='texte').length===3&&appData.commentaires.some(x=>x.type==='pouce')&&appData.commentaires.some(x=>x.cible.startsWith('vote:'))`),await js('JSON.stringify(appData.commentaires.map(x=>[x.type,x.cible.split(":")[0],x.texte||""]))'));
 await c.demo();await c.onglet('programme');await ajouterEnvie('Onsen');await js(`document.querySelector('#wishlist-items .comment-badge').click()`);await until(()=>c.active('modal-comments'),'démo');
 v('démo : signé « Toi »',/Signé « Toi » \(démo\)/.test(await js(`document.getElementById('comments-who').textContent`)));await tient('démo');
});
