// Parcours dans Chrome (21/12/2026) : chaque parcours ouvre le site avec les données inventées
// (outils/donnees-fictives/serveur.mjs), le pilote par le protocole de Chrome et vérifie l'écran.
// lancer(import.meta.url, {tailles:[[largeur, hauteur, sombre]]}, async ctx => {...}) ; voir tests/navigateur/LISEZMOI.md.
// CONSTRUIT=1 : la version construite (dist/, npm run build avant) ; CHROME : chemin de Chrome ; CAPTURES : dossier des captures.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const libre=()=>new Promise(r=>{const s=createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p))})});
export const REPO=fileURLToPath(new URL('../../',import.meta.url)).replace(/\/$/,'');
const CHROME=process.env.CHROME||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'google-chrome');
const CAPTURES=process.env.CAPTURES||path.join(tmpdir(),'getready-captures');
// Sur les machines de GitHub (Linux) : pas de bac à sable utilisable, et pas de carte graphique : la carte (WebGL)
// est dessinée par le processeur (SwiftShader).
// Les largeurs de texte dépendent des polices : la police du Mac et de l'iPhone (SF Pro) n'existe pas ailleurs (sa
// licence interdit de l'installer sur Linux). Les contrôles « tient sur une ligne » ne comptent que sur un Mac.
export const POLICES_DU_MAC=process.platform==='darwin';
const SANS_BAC=process.env.CI?['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[];
export const until=async(f,what,ms=45000)=>{const t=Date.now();for(;;){try{const v=await f();if(v)return v;}catch{} if(Date.now()-t>ms)throw Error('délai : '+what);await new Promise(r=>setTimeout(r,60));}};
export async function lancer(url,{tailles=[[375,812,true],[1280,800,false]],repo=REPO,tag='apres',options=['--sans-externe'],ensemble=2}={},travail){
  if(process.env.CONSTRUIT&&!options.includes('--construit'))options=[...options,'--construit'];
  const D=mkdtempSync(path.join(tmpdir(),'getready-parcours-')),P=await libre(),BASE=`http://127.0.0.1:${P}`;mkdirSync(CAPTURES,{recursive:true});
  const { MOT_DE_PASSE_FICTIF } = await import(repo+'/outils/donnees-fictives/donnees.mjs');
  const srv=spawn('node',['outils/donnees-fictives/serveur.mjs','--port',String(P),...options],{cwd:repo,stdio:'ignore'});let total=0,rates=0;
  const session=async([w,h,dark])=>{
    const prof=mkdtempSync(path.join(D,'profil-')),port=await libre(),name=`${w}-${dark?'sombre':'clair'}`,out=[],pbs=[];let ok=0;
    const ch=spawn(CHROME,['--headless=new',...SANS_BAC,`--remote-debugging-port=${port}`,`--user-data-dir=${prof}`,'--no-first-run','--hide-scrollbars','about:blank'],{stdio:'ignore'});
    try{
      const t=await until(async()=>(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page'),'chrome');
      const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let n=0;const wait=new Map(),errs=[];
      ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.bindingCalled'&&m.params.name==='__cspVu')bloques.push(m.params.payload);if(m.id){wait.get(m.id)(m);wait.delete(m.id);}else if(m.method==='Runtime.exceptionThrown')errs.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
      const send=(method,params={})=>new Promise(r=>{wait.set(++n,r);ws.send(JSON.stringify({id:n,method,params}));});
      const js=async x=>{const r=(await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true,userGesture:true})).result;if(r.exceptionDetails)throw Error((r.exceptionDetails.exception?.description||r.exceptionDetails.text)+' << '+x.slice(0,160));return r.result.value;};
      const pause=ms=>js(`new Promise(r=>setTimeout(r,${ms}))`);
      const shot=async f=>{await pause(300);writeFileSync(path.join(CAPTURES,`${tag}-${f}-${name}.png`),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).result.data,'base64'));};
      const taille=async(x,y=h)=>{await send('Emulation.setDeviceMetricsOverride',{width:x,height:y,deviceScaleFactor:1,mobile:x<768});await js('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');};
      const bloques=[];await send('Page.enable');await send('Runtime.addBinding',{name:'__cspVu'});await send('Page.addScriptToEvaluateOnNewDocument',{source:`addEventListener('securitypolicyviolation',e=>{if(/sha256-/.test(e.originalPolicy))__cspVu(e.effectiveDirective+' '+e.blockedURI)})`});await send('Emulation.setFocusEmulationEnabled',{enabled:true});await send('Browser.grantPermissions',{origin:BASE,permissions:['clipboardReadWrite','clipboardSanitizedWrite']});await send('Runtime.enable');await taille(w);
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:dark?'dark':'light'},{name:'prefers-reduced-motion',value:'reduce'}]});
      const act=(a,args=[])=>js(`(()=>{const b=document.createElement('button');b.dataset.action='${a}';b.dataset.actionArgs=${JSON.stringify(JSON.stringify(args))};document.body.append(b);b.click();b.remove()})()`);
      const onglet=async t=>{await js(`document.querySelector('.nav-item[data-tab="${t}"]').click()`);await pause(60);};
      const etat=()=>js(`document.getElementById('cloud-sync-status').dataset.state`);
      const ecranConnexion=async(q='')=>{await js('window.ancienne=1');await send('Page.navigate',{url:BASE+'/?fictif-reset=1'+q});await until(()=>js(`!window.ancienne&&!location.search.includes('reset')&&document.readyState==='complete'&&!!document.getElementById('cloud-auth-email')&&!document.getElementById('cloud-auth-form').hidden&&document.getElementById('cloud-auth-email').getClientRects().length>0`),'connexion');};
      // Avec « animations réduites », la page n'est lisible qu'à l'image suivante quand l'écran de connexion s'enlève
      // (transition de 0,01 ms sur « visibility ») : on laisse passer deux images avant de mesurer (raté sur GitHub, 22/12/2026).
      const deuxImages=()=>js('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
      const seConnecter=async mail=>{await js(`document.getElementById('cloud-auth-email').value=${JSON.stringify(mail+'@exemple.test')};document.getElementById('cloud-auth-password').value=${JSON.stringify(MOT_DE_PASSE_FICTIF)};document.getElementById('cloud-auth-submit').click()`);await until(()=>js(`document.getElementById('auth-gate').hidden&&['success','pending','error'].includes(document.getElementById('cloud-sync-status').dataset.state)`),'connecté '+mail);await deuxImages();};
      const choisir=async nom=>{await js(`(()=>{const s=document.getElementById('cloud-trip-select'),o=[...s.options].find(o=>o.textContent.includes(${JSON.stringify(nom)}));if(s.value!==o.value){s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}))}})()`);await until(()=>js(`appData.tripTitle.includes(${JSON.stringify(nom)})&&!document.getElementById('page-accueil').inert`),nom);await pause(150);};
      const entrer=async(mail='lea',sejour='Bretagne',q='')=>{await ecranConnexion(q);await seConnecter(mail);if(!sejour)return;await js(`(()=>{const c=document.getElementById('cloud-sync-choice'),b=document.getElementById('cloud-load-remote');if(!c.hidden&&!b.hidden)b.click()})()`);await pause(250);await js(`(()=>{const d=document.getElementById('app-dialog');if(d?.open)d.querySelector('.app-dialog-confirm').click()})()`);await until(()=>js(`document.getElementById('cloud-trip-select').options.length>0&&document.getElementById('cloud-sync-status').dataset.state==='success'`),'séjour chargé');await choisir(sejour);};
      const demo=async()=>{await js('window.ancienne=1');await send('Page.navigate',{url:BASE+'/?demo=japon'});await until(()=>js(`!window.ancienne&&document.readyState==='complete'&&!document.getElementById('demo-banner').hidden&&appData.programme.length>0`),'démo');await pause(200);};
      const recharger=async()=>{await js('window.ancienne=1');await send('Page.reload');await until(()=>js(`!window.ancienne&&document.readyState==='complete'&&!!window.appData`),'rechargé');await pause(400);};
      const active=m=>js(`document.getElementById('${m}').classList.contains('active')`);
      const ouvrir=async(m,a)=>{a?await act(a.name||a,a.args||[]):await act('openModal',[m]);await until(()=>active(m),'fenêtre '+m);await pause(120);};
      const fermer=async m=>{await act('closeModal',[m]);await until(async()=>!await active(m),'fermée '+m);};
      const CODES={Escape:27,Tab:9,Enter:13,' ':32,ArrowDown:40,ArrowUp:38};
      const touche=async(key,mod=0)=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code:key===' '?'Space':key,modifiers:mod,windowsVirtualKeyCode:CODES[key]||key.toUpperCase().charCodeAt(0),...(type==='keyDown'&&key==='Enter'?{text:'\r'}:type==='keyDown'&&key.length===1?{text:key}:{})});await pause(60);};
      // Comme une personne : on attend que Chrome ait dessiné la page, puis deux images après le défilement, avant de mesurer la
      // place de l'élément. (Les clics perdus sur GitHub le 23/12/2026 venaient de la page encore cachée : css/base.css, « réduire les animations ».)
      const clic=async sel=>{await until(()=>js(`performance.getEntriesByName('first-contentful-paint').length>0`),'première image');await js(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({block:'center'})`);await deuxImages();const p=await js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`);for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x:p[0],y:p[1],button:'left',clickCount:1});await pause(80);};
      const v=(t,bon,i)=>{if(bon)ok++;else pbs.push('RATÉ '+t+(i===undefined?'':' -> '+(typeof i==='string'?i:JSON.stringify(i))));return bon;};
      const debord=()=>js('document.documentElement.scrollWidth<=innerWidth');
      const dit=x=>out.push('     '+(typeof x==='string'?x:JSON.stringify(x)));
      await travail({w,h,dark,name,BASE,js,send,until,pause,shot,taille,act,onglet,etat,ecranConnexion,seConnecter,choisir,entrer,demo,recharger,ouvrir,fermer,active,touche,clic,v,debord,dit,tag});
      v('aucune exception',!errs.length,errs.slice(0,3));v('protection du site : rien d’utile n’est bloqué',!bloques.length,[...new Set(bloques)].slice(0,5));
    }catch(e){pbs.push('ERREUR '+e.stack.split('\n').slice(0,4).join(' | '));}
    finally{ch.kill();await new Promise(r=>ch.on('exit',r));rmSync(prof,{recursive:true,force:true,maxRetries:5});}
    total+=ok;rates+=pbs.length;return `=== ${name} : ${ok} bons, ${pbs.length} ratés\n${[...pbs,...out].join('\n')}`;
  };
  try{await until(async()=>(await fetch(BASE)).ok,'serveur');for(let i=0;i<tailles.length;i+=ensemble)console.log((await Promise.all(tailles.slice(i,i+ensemble).map(session))).join('\n'));console.log(`TOTAL ${total} bons, ${rates} ratés`);if(rates||!total)process.exitCode=1;}
  finally{srv.kill();rmSync(D,{recursive:true,force:true,maxRetries:5});}
}
