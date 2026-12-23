import { lancer } from './lib.mjs';
// Page Préparatifs, sur la démo : cocher, filtrer, chercher, ajouter, supprimer puis annuler, liste d'une étape, arrivée depuis l'accueil.
await lancer(import.meta.url,{tailles:[[390,844,true],[1280,800,false]],tag:'preparatifs'},async c=>{const {js,v,act,clic,debord}=c;await c.demo();await c.onglet('checklist');
 const lignes=()=>js(`document.querySelectorAll('#checklist-categories .prep-task').length`);
 const texte=id=>js(`document.getElementById('${id}').textContent`);
 const compte=cat=>js(`[...document.querySelectorAll('#checklist-categories .prep-category')].find(s=>s.dataset.categoryLabel===${JSON.stringify(cat)})?.querySelector('.prep-category-name small').textContent`);
 v('toute la liste',await lignes()===12,await lignes());v('avancement',await texte('checklist-progress')==='3 sur 12 préparatifs terminés',await texte('checklist-progress'));
 await clic('[data-checklist-item-id="2"] input');
 v('case cochée : enregistrée',await js(`appData.checklist.find(i=>i.id===2).checked&&JSON.parse(localStorage.getItem('getready_demo_japon_v1')).checklist.find(i=>i.id===2).checked`));
 v('case cochée : avancement et catégorie à jour',await texte('checklist-progress')==='4 sur 12 préparatifs terminés'&&/^2 \/ 5/.test(await compte('PAPIERS & RÉSERVATIONS')),[await texte('checklist-progress'),await compte('PAPIERS & RÉSERVATIONS')]);
 // Ancienne catégorie, regroupée à l'écran avec « Papiers & réservations » : son compteur suit aussi, tout de suite.
 await js(`appData.checklist.push({id:99,categorie:'ADMINISTRATIF',texte:'Ancien préparatif fictif',checked:false})`);await act('switchChecklistScope',['voyage']);const avant=await compte('PAPIERS & RÉSERVATIONS');await clic('[data-checklist-item-id="99"] input');
 v('ancienne catégorie : compteur à jour',/^2 \/ 6/.test(avant)&&/^3 \/ 6/.test(await compte('PAPIERS & RÉSERVATIONS')),[avant,await compte('PAPIERS & RÉSERVATIONS')]);
 await js(`appData.checklist.pop()`);await act('switchChecklistScope',['voyage']);
 await clic('[data-filter="done"]');v('filtre « Terminés »',await lignes()===4,await lignes());
 await clic('[data-filter="todo"]');v('filtre « À faire »',await lignes()===8,await lignes());
 await clic('[data-filter="all"]');await js(`(()=>{const s=document.getElementById('checklist-search');s.focus();s.value='réservér';s.dispatchEvent(new Event('input',{bubbles:true}))})()`);
 v('recherche sans tenir compte des accents',await lignes()>=2&&await lignes()<12&&await js(`document.activeElement.id==='checklist-search'`),await lignes());
 await act('resetChecklistFilters');v('recherche effacée',await lignes()===12&&await js(`document.getElementById('checklist-search').value===''`));
 await act('toggleChecklistCategory',['SUR PLACE']);v('catégorie repliée',await js(`[...document.querySelectorAll('.prep-category')].find(s=>s.dataset.categoryLabel==='SUR PLACE').classList.contains('is-collapsed')`));await act('toggleChecklistCategory',['SUR PLACE']);
 // Ajout par la fenêtre, puis suppression et « Annuler ».
 await c.ouvrir('modal-checklist');v('la fenêtre propose le séjour et ses étapes',await js(`document.getElementById('check-scope').options.length===appData.programme.length+1&&document.getElementById('check-cat').options.length>3`));
 await js(`document.getElementById('check-text').value='Essai fictif'`);await clic('#modal-checklist [data-action="saveChecklist"]');v('préparatif ajouté',await lignes()===13,await lignes());
 const id=await js(`appData.checklist.at(-1).id`);await clic(`[data-checklist-item-id="${id}"] .prep-task-delete`);v('supprimé, « Annuler » proposé',await lignes()===12&&await js(`!document.getElementById('undo-toast').hidden`));
 await act('undoLastDelete');v('annulé : le préparatif revient',await lignes()===13,await lignes());
 // Liste d'une étape.
 const etape=await js(`appData.programme[1].id`);await clic(`.checklist-selector-btn[data-checklist-scope="${etape}"]`);v('liste d’une étape',await lignes()===1&&await js(`!!document.getElementById('jour-checklist-add-input')&&document.getElementById('trip-ideas-open').hidden`),await lignes());
 await js(`(()=>{const e=document.getElementById('jour-checklist-add-input');e.value='Essai étape';e.focus()})()`);await c.touche('Enter');v('ajout avec Entrée',await lignes()===2,await lignes());
 await act('toggleCheckJour',[etape,await js(`appData.checklistsJour[${etape}].at(-1).id`)]);v('coché dans l’étape',await texte('checklist-progress')==='1 sur 2 préparatifs terminés',await texte('checklist-progress'));
 // Arrivée depuis l'accueil : la bonne liste, avec ce qui reste à faire. Puis étape supprimée : on revient à la liste du séjour.
 await act('switchChecklistScope',['voyage']);await c.onglet('accueil');await act('openDashboardChecklist',[etape]);v('depuis l’accueil : l’étape, ce qui reste à faire',await lignes()===1&&await js(`document.querySelector('.checklist-selector-btn.active').dataset.checklistScope==='${etape}'&&document.querySelector('[data-filter="todo"]').classList.contains('is-active')`),await lignes());
 v('rien ne dépasse',await debord());
 await act('deleteItem',['programme',etape]);v('étape supprimée : liste du séjour, sans filtre',await lignes()===13&&await js(`document.querySelector('[data-filter="all"]').classList.contains('is-active')`),await lignes());
 await act('undoLastDelete');v('étape et sa liste remises',await js(`appData.checklistsJour[${etape}].length===2`));
});
