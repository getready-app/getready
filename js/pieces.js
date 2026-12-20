// Photos et fichiers joints (billet papier, capture d'écran, PDF) : demande de Mohamed du 19/12/2026.
// Ils restent dans l'appareil (IndexedDB), lisibles sans réseau : gratuit, et rien ne part en ligne. Chaque fichier est
// rangé par compte et par séjour, puis relié à une réservation, un vol, un trajet ou une info par son identifiant.
// Les données du séjour ne contiennent donc ni fichier, ni nom de fichier.

const DB_NAME = 'getready-pieces';
const MAX_FILES = 5;
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_SIDE = 2400;
const ORPHAN_DELAY = 30 * 24 * 60 * 60 * 1000;

let options = {
    getScope: () => null, isTripShown: () => false, hasItem: () => true, getItemId: () => null,
    openModal() {}, showMessage() {}
};
let database = null;
let loadedScope = null;
let loadTurn = 0;
let piecesByItem = new Map();
let draft = null;
let viewed = null;

export function configurePieces(dependencies) {
    options = { ...options, ...dependencies };
}

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, sign => `&#${sign.charCodeAt(0)};`);
const itemKey = (category, id) => `${category}:${id}`;

// ---------- Rangement dans l'appareil ----------

function openDatabase() {
    database ||= new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
            request.result.createObjectStore('pieces', { keyPath: 'id' }).createIndex('scope', 'scope');
            // Le contenu est à part : la liste se lit sans charger les images en mémoire.
            request.result.createObjectStore('contents', { keyPath: 'id' });
        };
        request.onsuccess = () => {
            request.result.onversionchange = () => { request.result.close(); database = null; };
            resolve(request.result);
        };
        request.onerror = () => reject(request.error);
    }).catch(error => { database = null; throw error; });
    return database;
}

// Tout réussit ou rien n'est écrit : jamais un nom sans son fichier.
async function transaction(mode, work) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
        const current = db.transaction(['pieces', 'contents'], mode);
        let request;
        current.oncomplete = () => resolve(request?.result);
        current.onabort = current.onerror = () => reject(current.error || new Error('Rangement impossible'));
        request = work(current.objectStore('pieces'), current.objectStore('contents'));
    });
}

// Une réservation supprimée peut revenir (« Annuler », version d'avant un import, autre appareil) : son fichier n'est
// effacé que 30 jours après.
export function sortOrphans(pieces, hasItem, now) {
    const changed = [];
    const expired = [];
    for (const piece of pieces) {
        if (hasItem(piece.item)) {
            if (piece.orphanSince) changed.push({ ...piece, orphanSince: null });
        } else if (!piece.orphanSince) changed.push({ ...piece, orphanSince: now });
        else if (now - piece.orphanSince > ORPHAN_DELAY) expired.push(piece.id);
    }
    return { changed, expired };
}

export async function refreshPieces({ onlyIfTripChanged = false } = {}) {
    // L'appli note le compte et le séjour affichés juste après avoir redessiné l'écran.
    await Promise.resolve();
    const scope = options.getScope();
    // Rien de neuf : on laisse finir la lecture déjà commencée.
    if (onlyIfTripChanged && scope === loadedScope) return;
    const turn = ++loadTurn;
    if (scope !== loadedScope) {
        piecesByItem = new Map();
        loadedScope = scope;
        fillPieces();
    }
    if (!scope) return;
    try {
        const pieces = await transaction('readonly', store => store.index('scope').getAll(scope));
        if (turn !== loadTurn || scope !== options.getScope()) return;
        piecesByItem = new Map();
        for (const piece of pieces.sort((a, b) => a.addedAt - b.addedAt)) {
            if (!piecesByItem.has(piece.item)) piecesByItem.set(piece.item, []);
            piecesByItem.get(piece.item).push(piece);
        }
        fillPieces();
        if (!options.isTripShown()) return;
        const { changed, expired } = sortOrphans(pieces, options.hasItem, Date.now());
        if (changed.length || expired.length) {
            await transaction('readwrite', (store, contents) => {
                changed.forEach(piece => store.put(piece));
                expired.forEach(id => { store.delete(id); contents.delete(id); });
            });
        }
    } catch (error) {
        loadedScope = undefined;
        console.warn('Fichiers joints indisponibles sur cet appareil :', error);
    }
}

// Séjour ou compte supprimé : ses fichiers quittent l'appareil tout de suite. scope : « compte:organisateur:séjour », ou le
// compte seul avec wholeAccount. Rend false si l'appareil n'a pas pu les effacer.
export async function forgetPieces(scope, { wholeAccount = false } = {}) {
    const isGone = value => value === scope || (wholeAccount && String(value).startsWith(`${scope}:`));
    try {
        const pieces = (await transaction('readonly', store => store.getAll())).filter(piece => isGone(piece.scope));
        if (pieces.length) {
            await transaction('readwrite', (store, contents) => { pieces.forEach(({ id }) => { store.delete(id); contents.delete(id); }); });
        }
        if (loadedScope && isGone(loadedScope)) {
            loadTurn += 1;
            loadedScope = null;
            piecesByItem = new Map();
            fillPieces();
        }
        return true;
    } catch (error) {
        console.warn('Fichiers joints pas effacés :', error);
        return false;
    }
}

// ---------- Affichage dans les cartes ----------

const pieceIcon = type => (type === 'application/pdf' ? 'fa-file-pdf' : 'fa-image');
const piecesOf = key => piecesByItem.get(key) || [];

function pieceButtons(key) {
    return piecesOf(key).map(piece => `<button type="button" class="piece-open" data-action="openPiece" data-action-args="${escapeHtml(JSON.stringify([piece.id]))}" aria-label="${escapeHtml(`Voir ${piece.name}`)}"><i class="fa-solid ${pieceIcon(piece.type)}" aria-hidden="true"></i><span>${escapeHtml(piece.name)}</span></button>`).join('');
}

export function piecesHtml(category, id) {
    if (id === undefined || id === null) return '';
    const key = itemKey(category, id);
    return `<div class="piece-list" data-pieces="${escapeHtml(key)}"${piecesOf(key).length ? '' : ' hidden'}>${pieceButtons(key)}</div>`;
}

// Trombone sur la ligne fermée : on voit qu'un fichier est joint sans ouvrir.
export function pieceMarkHtml(category, id) {
    if (id === undefined || id === null) return '';
    const key = itemKey(category, id);
    return `<span class="piece-mark" data-piece-mark="${escapeHtml(key)}"${piecesOf(key).length ? '' : ' hidden'}><i class="fa-solid fa-paperclip" aria-hidden="true"></i><span class="visually-hidden">Fichier joint</span></span>`;
}

function fillPieces() {
    document.querySelectorAll('[data-pieces]').forEach(list => {
        list.innerHTML = pieceButtons(list.dataset.pieces);
        list.hidden = !piecesOf(list.dataset.pieces).length;
    });
    document.querySelectorAll('[data-piece-mark]').forEach(mark => { mark.hidden = !piecesOf(mark.dataset.pieceMark).length; });
}

// ---------- Préparation d'un fichier choisi ----------

const refusal = message => Object.assign(new Error(message), { refusal: true });

export function pieceName(fileName, type) {
    const name = String(fileName || '').split(/[\\/]/).pop().trim();
    const base = name.replace(/\.[a-z0-9]{2,5}$/i, '').trim();
    const pdf = type === 'application/pdf';
    // « image.jpg », « IMG_0412.HEIC » : un nom d'appareil photo n'aide pas à retrouver son billet.
    const generic = !base || /^(image|photo|img|dsc|pxl|capture|screenshot)?[\s_\-\d]*$/i.test(base);
    return generic ? (pdf ? 'Document' : 'Photo') : base.slice(0, 60);
}

async function loadImage(file) {
    const url = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        return image;
    } catch {
        throw refusal('Cette image ne s’ouvre pas. Essaie avec une capture d’écran.');
    } finally {
        URL.revokeObjectURL(url);
    }
}

// Photo réduite à 2400 px : le code-barres reste lisible, et le lieu enregistré par l'appareil photo disparaît.
async function reduceImage(file, maxSide = MAX_SIDE) {
    const image = await loadImage(file);
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    if (scale === 1 && /^image\/(png|webp)$/.test(file.type) && file.size < MAX_BYTES / 4) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .88));
    if (!blob) throw refusal('Cette image est trop grande pour cet appareil. Essaie une capture d’écran.');
    return blob;
}

const isImage = file => (/^image\//.test(file.type) && !/svg/.test(file.type)) || /\.(heic|heif)$/i.test(file.name);

// Pour la photo de l'écran de connexion (js/photo-connexion.js).
export async function preparePhoto(file, maxSide) {
    if (!isImage(file)) throw refusal('Choisis une image, par exemple une photo de ton téléphone.');
    return reduceImage(file, maxSide);
}

export async function preparePiece(file) {
    // On lit le début du fichier : le nom et le type annoncé peuvent mentir.
    const start = String.fromCharCode(...new Uint8Array(await file.slice(0, 5).arrayBuffer()));
    if (start === '%PDF-') {
        if (file.size > MAX_BYTES) throw refusal('Ce PDF dépasse 10 Mo. Garde seulement la page du billet, ou prends-la en photo.');
        return { type: 'application/pdf', name: pieceName(file.name, 'application/pdf'), blob: file };
    }
    if (!isImage(file)) throw refusal('Choisis une image ou un PDF.');
    const blob = await reduceImage(file);
    return { type: blob.type, name: pieceName(file.name, blob.type), blob };
}

// ---------- Dans les fenêtres d'ajout et de modification ----------

function endDraft() {
    draft?.urls.forEach(url => URL.revokeObjectURL(url));
    draft = null;
}

// Rien n'est gardé ni retiré avant « Enregistrer » : « Annuler » laisse tout comme avant.
export function preparePieceEditor(modal) {
    const editor = modal.querySelector('[data-piece-editor]');
    if (!editor) return;
    endDraft();
    const category = editor.dataset.pieceEditor;
    const id = options.getItemId(category);
    const entries = id === null || id === undefined ? [] : piecesOf(itemKey(category, id)).map(piece => ({ ...piece, saved: true }));
    draft = { category, editor, scope: options.getScope(), entries, removed: [], work: [], urls: [], next: 0 };
    editor.innerHTML = `
        <p class="piece-editor-title" id="piece-title-${category}">Photo ou fichier du billet</p>
        <ul class="piece-editor-list" aria-labelledby="piece-title-${category}"></ul>
        <div class="piece-editor-actions">
            <button type="button" class="piece-pick is-camera" data-action="pickPiece" data-action-args='["camera"]'><i class="fa-solid fa-camera" aria-hidden="true"></i> Prendre en photo</button>
            <button type="button" class="piece-pick" data-action="pickPiece" data-action-args='["file"]'><i class="fa-solid fa-paperclip" aria-hidden="true"></i> Choisir un fichier</button>
        </div>
        <input type="file" hidden accept="image/*" capture="environment" data-piece-input="camera" data-action="addPieces" data-action-event="change" data-action-target>
        <input type="file" hidden multiple accept="image/*,application/pdf,.pdf" data-piece-input="file" data-action="addPieces" data-action-event="change" data-action-target>
        <p class="piece-editor-error" role="alert"></p>
        <p class="piece-editor-help">Image ou PDF. Reste seulement sur cet appareil, lisible sans réseau : garde aussi l’original.</p>`;
    if (['infos', 'souvenirs'].includes(category)) editor.querySelector('.piece-editor-title').textContent = 'Photo ou fichier';
    drawDraft();
}

function drawDraft() {
    const current = draft;
    const list = current?.editor.querySelector('.piece-editor-list');
    if (!list) return;
    list.hidden = !current.entries.length;
    list.innerHTML = current.entries.map(entry => `
        <li class="piece-editor-item">
            <span class="piece-thumb" data-thumb="${escapeHtml(entry.id)}" aria-hidden="true"><i class="fa-solid ${pieceIcon(entry.type)}"></i></span>
            <span class="piece-editor-name">${escapeHtml(entry.name)}${entry.working ? '<small>Préparation…</small>' : ''}</span>
            <button type="button" class="piece-remove" data-action="removePiece" data-action-args="${escapeHtml(JSON.stringify([entry.id]))}" aria-label="${escapeHtml(`Retirer ${entry.name}`)}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </li>`).join('');
    current.editor.querySelectorAll('.piece-pick').forEach(button => { button.disabled = current.entries.length >= MAX_FILES; });
    current.entries.filter(entry => !entry.working && entry.type !== 'application/pdf').forEach(entry => { void showThumb(current, entry); });
}

async function showThumb(current, entry) {
    try {
        if (!entry.url) {
            const blob = entry.blob || await readBlob(entry);
            if (current !== draft || entry.url) return;
            entry.url = URL.createObjectURL(blob);
            current.urls.push(entry.url);
        }
        const place = [...current.editor.querySelectorAll('[data-thumb]')].find(node => node.dataset.thumb === String(entry.id));
        if (!place) return;
        const image = document.createElement('img');
        image.alt = '';
        image.src = entry.url;
        place.replaceChildren(image);
    } catch { /* L'icône reste à la place de la miniature. */ }
}

function draftError(current, message) {
    const error = current.editor.querySelector('.piece-editor-error');
    if (current === draft && error) error.textContent = message;
}

export function pickPiece(kind) {
    draft?.editor.querySelector(`[data-piece-input="${kind}"]`)?.click();
}

const freeName = (entries, name) => {
    const taken = new Set(entries.map(entry => entry.name));
    let candidate = name;
    for (let number = 2; taken.has(candidate); number += 1) candidate = `${name} ${number}`;
    return candidate;
};

export function addPieces(input) {
    const current = draft;
    const files = [...(input.files || [])];
    input.value = '';
    if (!current || !files.length) return;
    current.scope ||= options.getScope();
    draftError(current, '');
    if (!current.scope) {
        draftError(current, 'Le séjour n’est pas encore prêt. Réessaie dans un instant.');
        return;
    }
    if (current.entries.length + files.length > MAX_FILES) draftError(current, `${MAX_FILES} fichiers au maximum.`);
    for (const file of files.slice(0, MAX_FILES - current.entries.length)) {
        const entry = { id: `nouveau-${current.next += 1}`, name: freeName(current.entries, pieceName(file.name, file.type)), type: file.type, working: true };
        current.entries.push(entry);
        current.work.push(preparePiece(file).then(piece => {
            Object.assign(entry, { type: piece.type, blob: piece.blob, working: false });
        }, error => {
            current.entries = current.entries.filter(item => item !== entry);
            draftError(current, error?.refusal ? error.message : 'Ce fichier ne s’ouvre pas. Essaie une capture d’écran ou un PDF.');
            if (current !== draft) options.showMessage({ title: 'Fichier non ajouté', message: error?.refusal ? error.message : 'Ce fichier ne s’ouvre pas.' });
        }).then(() => { if (current === draft) drawDraft(); }));
    }
    drawDraft();
}

export function removePiece(id) {
    if (!draft) return;
    const entry = draft.entries.find(item => item.id === id);
    if (!entry) return;
    if (entry.saved) draft.removed.push(id);
    draft.entries = draft.entries.filter(item => item !== entry);
    draftError(draft, '');
    drawDraft();
}

// Appelé par « Enregistrer », une fois la réservation, le vol, le trajet ou l'info gardé.
export async function savePieceDraft(category, itemId) {
    const current = draft;
    if (!current || current.category !== category) return;
    endDraft();
    if (!current.work.length && !current.removed.length) return;
    await Promise.all(current.work);
    const added = current.entries.filter(entry => entry.blob);
    if (!added.length && !current.removed.length) return;
    try {
        const contents = await Promise.all(added.map(entry => entry.blob.arrayBuffer()));
        const now = Date.now();
        await transaction('readwrite', (store, contentStore) => {
            current.removed.forEach(id => { store.delete(id); contentStore.delete(id); });
            added.forEach((entry, index) => {
                const id = crypto.randomUUID?.() || `${now}-${index}-${Math.random().toString(36).slice(2)}`;
                store.put({ id, scope: current.scope, item: itemKey(category, itemId), name: entry.name, type: entry.type, size: contents[index].byteLength, addedAt: now + index, orphanSince: null });
                contentStore.put({ id, data: contents[index] });
            });
        });
        // Demande au navigateur de ne pas faire de ménage dans ces fichiers quand la place manque.
        void navigator.storage?.persist?.().catch?.(() => {});
    } catch (error) {
        console.warn('Fichier joint non gardé :', error);
        options.showMessage({ title: 'Le fichier n’a pas été gardé', message: 'Le reste est bien enregistré. Cet appareil manque peut-être de place, ou Safari est en navigation privée.' });
    }
    await refreshPieces();
}

// ---------- Voir un fichier ----------

async function readBlob(piece) {
    const content = await transaction('readonly', (store, contents) => contents.get(piece.id));
    if (!content) throw new Error('Fichier absent');
    return new Blob([content.data], { type: piece.type });
}

export async function openPiece(id) {
    const piece = [...piecesByItem.values()].flat().find(item => item.id === id);
    if (!piece) return;
    let blob;
    try {
        blob = await readBlob(piece);
    } catch {
        options.showMessage({ title: 'Fichier introuvable', message: 'Le navigateur l’a peut-être effacé pour faire de la place. Ajoute-le de nouveau depuis l’original.' });
        return;
    }
    if (viewed) URL.revokeObjectURL(viewed.url);
    viewed = { piece, blob, url: URL.createObjectURL(blob) };
    const pdf = piece.type === 'application/pdf';
    const image = document.getElementById('piece-view-image');
    const link = document.getElementById('piece-view-pdf');
    document.getElementById('piece-view-title').textContent = piece.name;
    image.hidden = pdf;
    image.alt = pdf ? '' : piece.name;
    if (pdf) image.removeAttribute('src');
    else image.src = viewed.url;
    link.hidden = !pdf;
    if (pdf) link.href = viewed.url;
    else link.removeAttribute('href');
    options.openModal('modal-piece');
}

export async function sharePiece() {
    if (!viewed) return;
    const { piece, blob, url } = viewed;
    const extension = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/webp': 'webp' }[piece.type] || 'jpg';
    const name = `${piece.name}.${extension}`;
    const file = typeof File === 'function' ? new File([blob], name, { type: piece.type }) : null;
    if (file && navigator.canShare?.({ files: [file] })) {
        try {
            await navigator.share({ files: [file] });
            return;
        } catch (error) {
            if (error?.name === 'AbortError') return;
        }
    }
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
}
