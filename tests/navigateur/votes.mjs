import { lancer } from './lib.mjs';
// Votes du groupe, dans le Carnet : créer, voter, changer d'avis, égalité, terminer, rouvrir, supprimer ; rappel de l'accueil.
await lancer(import.meta.url,{tailles:[[320,640,false],[390,844,true],[820,1180,false],[1280,800,true]],ensemble:2,tag:'votes'},async c=>{const {js,v,until}=c;
 const net=s=>String(s).replace(/[\s\u00a0\u202f]+/g,' ').trim();
 const carte=async()=>net(await js(`document.querySelector('#votes-list .vote-card')?.innerText||''`));
 const ouvrirVotes=async()=>{await c.onglet('infos');await js(`document.querySelector('[data-notebook-choice="votes"]').click()`);await c.pause(120);};
 const tient=async n=>v(n+' : rien ne dépasse',await c.debord()&&await js(`(()=>{const p=document.querySelector('#page-infos .content-container').getBoundingClientRect();return [...document.querySelectorAll('#page-infos .notebook-tabs *, #votes-list *')].filter(e=>e.offsetParent).every(e=>e.getBoundingClientRect().right<=p.right+.5)})()`));
 await c.entrer('lea','Bretagne');
 await ouvrirVotes();
 v('onglet Votes : actif, vide expliqué',await js(`document.getElementById('page-infos').dataset.notebookTab==='votes'&&/Pas encore de vote/.test(document.getElementById('votes-list').innerText)`));
 v('quatre onglets, 44 px au doigt, tiennent',await js(`[...document.querySelectorAll('.notebook-tabs button')].length===4&&[...document.querySelectorAll('.notebook-tabs button')].every(b=>b.getBoundingClientRect().height>=(innerWidth<1024?43.5:35.5))`));await tient('vide');
 // Création : question manquante refusée, puis 3 choix.
 await js(`document.querySelector('[data-action="openAddVoteModal"]').click()`);await until(()=>c.active('modal-vote'),'fenêtre');
 v('fenêtre : 2 choix au départ',await js(`document.querySelectorAll('#vote-options-fields input').length===2`));
 await js(`document.querySelector('[data-action="saveVote"]').click()`);await c.pause(80);
 v('sans question : refusé, rien créé',await c.active('modal-vote')&&await js(`!(appData.votes||[]).length&&/question/.test(document.body.innerText)`));
 await c.clic('#vote-question');await c.touche('D');v('taper efface le message',await js(`!document.getElementById('vote-question-error')`));await js(`document.getElementById('vote-question').value='Dîner du samedi soir';document.getElementById('vote-option-0').value='Crêperie du port';document.getElementById('vote-option-1').value='Fruits de mer';document.getElementById('vote-option-add').click()`);await c.pause(60);
 await js(`document.getElementById('vote-option-2').value='Pique-nique sur la plage'`);
 v('fenêtre : rien ne dépasse',await js(`(()=>{const m=document.querySelector('#modal-vote .modal-content').getBoundingClientRect();return [...document.querySelectorAll('#modal-vote .modal-content *')].filter(e=>e.offsetParent).every(e=>e.getBoundingClientRect().right<=m.right+.5)})()`));
 await c.shot('fenetre');
 await js(`document.querySelector('[data-action="saveVote"]').click()`);await until(async()=>!await c.active('modal-vote'),'fermée');
 v('vote créé : 3 choix, ouvert, 0 réponse',/Dîner du samedi soir Ouvert · 0 réponse/.test(await carte())&&await js(`appData.votes.length===1&&appData.votes[0].options.length===3`),await carte());
 // Rappel sur l'accueil, puis vote.
 await c.onglet('accueil');await c.pause(100);v('accueil : « 1 vote du groupe attend ta réponse »',await js(`[...document.querySelectorAll('#dashboard-reminders-list .reminder-row')].some(b=>/^1 vote du groupe attend ta réponse$/.test(b.innerText.trim()))`));
 await js(`[...document.querySelectorAll('#dashboard-reminders-list .reminder-row')].find(b=>/vote du groupe/.test(b.innerText)).click()`);await c.pause(200);
 v('toucher le rappel : les votes du Carnet',await js(`document.getElementById('page-infos').classList.contains('active')&&document.getElementById('page-infos').dataset.notebookTab==='votes'`));
 const choix=t=>js(`[...document.querySelectorAll('#votes-list .vote-option')].find(b=>b.innerText.includes(${JSON.stringify(t)})).click()`);
 await choix('Fruits de mer');await c.pause(80);
 v('mon vote : marqué, compté, annoncé aux lecteurs d’écran',/Ouvert · 1 réponse/.test(await carte())&&await js(`(()=>{const b=[...document.querySelectorAll('.vote-option')].find(b=>b.innerText.includes('Fruits de mer'));return b.getAttribute('aria-pressed')==='true'&&/1 voix, ton choix/.test(b.getAttribute('aria-label'))})()`));
 await choix('Crêperie du port');await c.pause(80);
 v('changer d’avis : un seul bulletin',await js(`appData.voteBallots.length===1&&appData.voteBallots[0].option===appData.votes[0].options[0].id`));
 v('rappel disparu après mon vote',await js(`!(window.document.querySelectorAll('#dashboard-reminders-list .reminder-row').length&&[...document.querySelectorAll('#dashboard-reminders-list .reminder-row')].some(b=>/vote/.test(b.innerText)))`));
 await js(`document.querySelector('#votes-list .vote-card').scrollIntoView({block:'center'})`);await c.shot('ouvert');await tient('vote ouvert');
 // Égalité : un bulletin d'une autre personne posé dans la page (rien d'enregistré), terminer est refusé.
 await until(async()=>(await c.etat())==='success','synchronisé avant le bulletin posé dans la page');await c.pause(300);
 await js(`(()=>{const v=appData.votes[0];appData.voteBallots=[...appData.voteBallots,{id:v.id+':autre-personne',vote:v.id,voter:'autre-personne',option:v.options[1].id}];refreshAllUI()})()`);
 await js(`[...document.querySelectorAll('#votes-list .vote-action')].find(b=>/Terminer/.test(b.textContent)).click()`);await c.pause(200);
 v('égalité : « Pas encore possible », le vote reste ouvert',await js(`(()=>{const d=document.getElementById('app-dialog');return !!d?.open&&/Égalité entre « Crêperie du port » et « Fruits de mer »/.test(d.innerText)})()`)&&await js(`!appData.votes[0].closed`));
 await js(`document.querySelector('#app-dialog .app-dialog-confirm, #app-dialog button')?.click()`);await c.pause(150);
 await js(`(()=>{appData.voteBallots=appData.voteBallots.filter(b=>b.voter!=='autre-personne');refreshAllUI()})()`);
 await js(`[...document.querySelectorAll('#votes-list .vote-action')].find(b=>/Terminer/.test(b.textContent)).click()`);await c.pause(150);
 v('terminé : choix gardé, plus de vote possible',/Terminé · choisi : Crêperie du port/.test(await carte())&&await js(`[...document.querySelectorAll('.vote-option')].every(b=>b.disabled)&&!!document.querySelector('.vote-option.is-winner')`),await carte());
 await js(`document.querySelector('#votes-list .vote-card').scrollIntoView({block:'center'})`);await c.shot('termine');await tient('vote terminé');
 // Enregistré : rechargé, toujours là.
 await until(async()=>(await c.etat())==='success','enregistré');await c.recharger();await until(()=>js(`document.getElementById('auth-gate').hidden&&(appData.votes||[]).length===1`),'rouvert');
 v('gardé après un rechargement',await js(`!!appData.votes[0].closed&&appData.voteBallots.length===1`));
 await ouvrirVotes();await js(`[...document.querySelectorAll('#votes-list .vote-action')].find(b=>/Rouvrir/.test(b.textContent)).click()`);await c.pause(100);
 v('rouvert',/Ouvert · 1 réponse/.test(await carte()));
 // Supprimer : question, puis tout part (vote et bulletins).
 await js(`[...document.querySelectorAll('#votes-list .vote-action')].find(b=>/Supprimer/.test(b.textContent)).click()`);await c.pause(200);
 v('supprimer : question posée',await js(`/Supprimer ce vote/.test(document.getElementById('app-dialog')?.innerText||'')`));
 await js(`document.querySelector('#app-dialog .app-dialog-confirm').click()`);await c.pause(200);
 v('supprimé avec ses bulletins',await js(`!(appData.votes||[]).length&&!(appData.voteBallots||[]).length&&/Pas encore de vote/.test(document.getElementById('votes-list').innerText)`));
 // Démo : on peut essayer, sur cet appareil seulement.
 await c.demo();await ouvrirVotes();await js(`document.querySelector('[data-action="openAddVoteModal"]').click()`);await until(()=>c.active('modal-vote'),'fenêtre démo');
 await js(`document.getElementById('vote-question').value='Dernier soir à Tokyo';document.getElementById('vote-option-0').value='Izakaya';document.getElementById('vote-option-1').value='Sushi';document.querySelector('[data-action="saveVote"]').click()`);await c.pause(150);
 await choix('Sushi');await c.pause(80);v('démo : on vote',/Ouvert · 1 réponse/.test(await carte()));await tient('démo');
});
