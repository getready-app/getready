import { lancer } from './lib.mjs';
// Double clic sur « Enregistrer » : un seul élément ajouté, dans chaque formulaire.
await lancer(import.meta.url,{tailles:[[390,844,false]],ensemble:1,tag:'double'},async c=>{const {js,v,until}=c;await c.entrer('lea','Bretagne');await c.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 const essai=async(nom,ouvre,modal,champs,save,liste)=>{const n=await js(`(appData.${liste}||[]).length`);await js(`document.querySelector('.nav-item[data-tab="accueil"]').click()`);await c.ouvrir(modal,ouvre);await js(`(()=>{for(const [k,x] of Object.entries(${JSON.stringify(champs)})){const e=document.getElementById(k);if(!e)throw Error('champ '+k);e.value=x;e.dispatchEvent(new Event('input',{bubbles:true}))}const b=document.querySelector('#${modal} [data-action="${save}"]');b.click();b.click()})()`);await until(async()=>!await c.active(modal),'fermée '+modal,4000).catch(async e=>{throw Error(e.message+' '+await js(`JSON.stringify([...document.querySelectorAll('.modal.active .field-error, #app-dialog[open]')].map(x=>x.textContent.trim().slice(0,200)))`))});const m=await js(`(appData.${liste}||[]).length`);v(nom+' : un seul ajouté',m===n+1,m-n);};
 await essai('info','openAddInfoModal','modal-infos',{'info-title':'Essai'},'saveInfo','infos');
 await essai('réservation','openAddBilletModal','modal-billet',{'billet-nom':'Essai'},'saveBillet','billets');
 await essai('étape','openAddProgrammeModal','modal-programme',{'prog-ville':'Essai','prog-hotel':'Essai','prog-date-start':'20 janv.','prog-date-end':'21 janv.'},'saveProgramme','programme');
 await essai('préparatif',{name:'openModal',args:['modal-checklist']},'modal-checklist',{'check-text':'Essai'},'saveChecklist','checklist');
 await essai('dépense','openAddBudgetModal','modal-budget',{'bud-name':'Essai','bud-amount':'12'},'saveBudget','budget');
 if(await js(`!!document.getElementById('modal-document')`))await essai('document','openAddDocument','modal-document',{'document-expiry':'2031-01-01'},'saveTravelDocument','travelDocuments');
});
