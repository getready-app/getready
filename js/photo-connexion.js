// Photo de l'écran de connexion, au choix de la personne (demande de Mohamed, 19/12/2026). Sans choix, c'est le mont
// Fuji d'origine. La photo reste dans l'appareil (IndexedDB) : gratuit, et rien ne part en ligne. Elle vaut pour
// l'appareil, pas pour un compte : l'écran de connexion s'affiche avant de savoir qui se connecte.
// Le repère de localStorage est lu par index.html avant le premier affichage : le Fuji n'apparaît pas une seconde avant
// la photo choisie.
import { showMessage } from './dialogs.js?v=268';
import { preparePhoto } from './pieces.js?v=268';

const DB_NAME = 'getready-apparence';
const MARK = 'getready_login_photo';
const MAX_SIDE = 1600;

let shownUrl = null;
let turn = 0;

async function inStore(mode, work) {
    const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => request.result.createObjectStore('photos');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
    try {
        return await new Promise((resolve, reject) => {
            const current = db.transaction('photos', mode);
            const request = work(current.objectStore('photos'));
            current.oncomplete = () => resolve(request.result);
            current.onabort = current.onerror = () => reject(current.error || new Error('Rangement impossible'));
        });
    } finally {
        db.close();
    }
}

// blob absent : la photo d'origine.
function show(blob) {
    if (shownUrl) URL.revokeObjectURL(shownUrl);
    shownUrl = blob ? URL.createObjectURL(blob) : null;
    const root = document.documentElement;
    root.classList.toggle('has-login-photo', Boolean(blob));
    if (blob) root.style.setProperty('--login-photo', `url("${shownUrl}")`);
    else root.style.removeProperty('--login-photo');
    document.querySelectorAll('[data-login-photo-reset]').forEach(button => { button.hidden = !blob; });
}

function setBusy(busy) {
    document.querySelectorAll('[data-login-photo-pick]').forEach(button => {
        button.disabled = busy;
        button.setAttribute('aria-busy', String(busy));
    });
}

export function pickLoginPhoto() {
    document.getElementById('login-photo-input')?.click();
}

export async function setLoginPhoto(input) {
    const [file] = input.files || [];
    input.value = ''; // la même photo peut être choisie deux fois de suite
    if (!file) return;
    const mine = turn += 1;
    setBusy(true);
    try {
        const blob = await preparePhoto(file, MAX_SIDE);
        const data = await blob.arrayBuffer(); // Safari garde mieux des octets qu'un Blob
        await inStore('readwrite', store => store.put({ type: blob.type, data }, 'connexion'));
        if (mine !== turn) return; // photo d'origine remise pendant l'enregistrement
        localStorage.setItem(MARK, '1');
        show(blob);
    } catch (error) {
        showMessage({
            title: 'Photo non changée',
            message: error?.refusal ? error.message : 'Cet appareil n’a pas pu garder la photo : place insuffisante ou navigation privée.'
        });
    } finally {
        if (mine === turn) setBusy(false);
    }
}

export async function resetLoginPhoto(button) {
    turn += 1;
    // Le bouton disparaît : le focus va sur son voisin au lieu de se perdre.
    button?.parentElement?.querySelector('[data-login-photo-pick]')?.focus();
    show(null);
    setBusy(false);
    try { localStorage.removeItem(MARK); } catch { /* stockage refusé : rien n'y était gardé */ }
    try { await inStore('readwrite', store => store.delete('connexion')); } catch { /* remplacée au prochain choix */ }
}

export async function restoreLoginPhoto() {
    const mine = turn;
    let photo;
    try {
        if (!localStorage.getItem(MARK)) return;
        photo = await inStore('readonly', store => store.get('connexion'));
        // Le navigateur a fait de la place et effacé la photo : on revient au Fuji pour de bon.
        if (!photo) localStorage.removeItem(MARK);
    } catch { /* lecture impossible cette fois : le Fuji, sans rien effacer */ }
    if (mine === turn) show(photo ? new Blob([photo.data], { type: photo.type }) : null);
}
