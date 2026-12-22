import { lancer } from './lib.mjs';
// Fenêtres <dialog> (lot 1e) : les 28 s'ouvrent au-dessus de tout, plein écran, sans débordement, page inatteignable ; Échap,
// touche dehors et croix les ferment ; focus rendu ; enchaînement de deux fenêtres ; question par-dessus ; « Annuler » atteignable.
await lancer(import.meta.url,{tailles:[[390,844,false],[320,640,true],[1280,800,true]],ensemble:3,tag:'fenetres'},async c=>{const {js,v,until,dit}=c;
 await c.entrer('lea','Bretagne');
 const ids=await js(`[...document.querySelectorAll('dialog.modal')].map(d=>d.id)`);v('28 fenêtres <dialog>',ids.length===28,ids.length);
 const ratees=[];for(const id of ids){await js(`document.querySelector('.app-topbar-add').focus()`);await c.ouvrir(id);await c.pause(60);
  const x=await js(`(()=>{const d=document.getElementById('${id}'),r=d.getBoundingClientRect(),q=d.querySelector('.modal-content').getBoundingClientRect(),h=document.elementFromPoint(q.left+q.width/2,q.top+24);return {ouverte:d.open&&d.matches(':modal'),plein:Math.round(r.width)===innerWidth&&Math.round(r.height)===innerHeight&&r.left===0&&r.top===0,dedans:q.left>=0&&q.right<=innerWidth+1&&q.top>=0&&q.bottom<=innerHeight+1,dessus:!!h?.closest('#${id}'),focus:d.contains(document.activeElement),debord:document.documentElement.scrollWidth<=innerWidth,nom:!!document.getElementById(d.getAttribute('aria-labelledby'))?.textContent.trim()}})()`);
  if(Object.values(x).some(b=>!b))ratees.push([id,x]);
  await c.touche('Escape');await until(async()=>!await c.active(id),'fermée '+id);
  const y=await js(`({fermee:!document.getElementById('${id}').open,focus:document.activeElement===document.querySelector('.app-topbar-add'),libre:!document.getElementById('main-content').inert})`);if(Object.values(y).some(b=>!b))ratees.push([id,y]);}
 v('les 28 : au-dessus, plein écran, contenu visible, focus dedans, nommées ; Échap ferme et rend le focus',!ratees.length,ratees);
 // Clic dehors et croix
 await c.ouvrir('modal-budget');await js(`(d=>d.dispatchEvent(new MouseEvent('click',{bubbles:true})))(document.getElementById('modal-budget'))`);await until(async()=>!await c.active('modal-budget'),'dehors');v('toucher dehors : fermée',await js(`!document.getElementById('modal-budget').open`));
 await c.ouvrir('modal-budget');await js(`document.querySelector('#modal-budget .modal-close').click()`);await until(async()=>!await c.active('modal-budget'),'croix');v('croix : fermée',await js(`!document.getElementById('modal-budget').open`));
 // Tab reste dans la fenêtre
 await c.ouvrir('modal-infos');let sorti=false;for(let i=0;i<14;i++){await c.touche('Tab');if(!await js(`document.getElementById('modal-infos').contains(document.activeElement)`))sorti=true;}v('Tab : reste dans la fenêtre',!sorti);
 await c.fermer('modal-infos');
 // Deux fenêtres à la suite : « Ajouter » puis une dépense ; le focus revient au bouton d'origine.
 await js(`(b=>{b.focus();b.click()})(document.querySelector('.app-topbar-add'))`);await until(()=>c.active('modal-quick-add'),'ajouter');
 await js(`document.querySelector('[data-action="quickAdd"][data-action-args*="depense"]').click()`);await until(()=>c.active('modal-budget'),'dépense');await c.pause(350);
 v('enchaînement : la première est fermée, la seconde garde le focus',await js(`!document.getElementById('modal-quick-add').open&&document.getElementById('modal-budget').matches(':modal')&&document.getElementById('modal-budget').contains(document.activeElement)`));
 await js(`document.getElementById('bud-name').focus()`);await c.shot('depense');await c.touche('Escape');await until(async()=>!await c.active('modal-budget'),'fermée');await c.pause(100);
 v('puis le focus revient à « Ajouter »',await js(`document.activeElement===document.querySelector('.app-topbar-add')`),await js(`document.activeElement.outerHTML.slice(0,120)`));
 // Question de l'appli par-dessus : Échap ne ferme qu'elle.
 await c.ouvrir('modal-infos');await js(`void window.getReadyDialogs.askConfirm({title:'Essai',message:'Par-dessus'})`);await until(()=>js(`document.getElementById('app-dialog')?.open`),'question');
 v('question au-dessus de la fenêtre',await js(`(r=>!!document.elementFromPoint(r.left+r.width/2,r.top+20)?.closest('#app-dialog'))(document.getElementById('app-dialog').getBoundingClientRect())`));
 await c.touche('Escape');await c.pause(200);v('Échap : seule la question se ferme',await js(`!document.getElementById('app-dialog').open&&document.getElementById('modal-infos').open`));await c.fermer('modal-infos');
 // Choix de fichier abandonné : la fenêtre reste.
 await c.ouvrir('modal-billet');await js(`document.querySelector('#modal-billet input')?.dispatchEvent(new Event('cancel',{bubbles:true,cancelable:true}))`);await c.pause(80);v('choix de fichier abandonné : la fenêtre reste ouverte',await c.active('modal-billet'));await c.fermer('modal-billet');
 // « Supprimé · Annuler » pendant qu'une fenêtre est ouverte : visible au-dessus, touchable, puis de retour dans la page.
 const nb=()=>js(`(appData.infos||[]).length`);const avant=await nb();
 await js(`(()=>{document.getElementById('info-edit-id').value='';})()`);await c.act('openAddInfoModal');await until(()=>c.active('modal-infos'),'info');await js(`document.getElementById('info-title').value='Fenêtre essai';document.querySelector('[data-action="saveInfo"]').click()`);await until(async()=>!await c.active('modal-infos'),'enregistrée');
 const id=await js(`String(appData.infos.find(x=>x.titre==='Fenêtre essai'||x.title==='Fenêtre essai'||Object.values(x).includes('Fenêtre essai')).id)`);
 await js(`deleteWithUndoEssai=0`);await c.act('deleteItem',['infos',Number.isNaN(Number(id))?id:Number(id)]);await c.pause(150);
 const parti=await nb()===avant;dit({avant,apres:await nb()});
 await c.ouvrir('modal-billet');await c.pause(80);
 const t=await js(`(()=>{const x=document.getElementById('undo-toast'),b=x.querySelector('button').getBoundingClientRect();return {visible:!x.hidden,dans:x.parentElement.id,dessus:document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)?.closest('#undo-toast')!=null}})()`);
 v('« Annuler » : dans la fenêtre, visible et touchable',parti&&t.visible&&t.dans==='modal-billet'&&t.dessus,t);await c.shot('annuler');
 await c.clic('#undo-toast .undo-toast-button');await c.pause(150);v('« Annuler » touché : la suppression est annulée, la fenêtre reste',await nb()===avant+1&&await c.active('modal-billet'));
 await c.fermer('modal-billet');v('bandeau de retour dans la page',await js(`document.getElementById('undo-toast').parentElement===document.body`));
});
