// Photos et fichiers joints (demande de Mohamed, 19/12/2026) : billet papier photographié, capture d'écran, PDF. Gardés
// dans l'appareil, jamais dans les données du séjour. Le parcours réel est vérifié dans Chrome et dans Safari.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';
import { configurePieces, pieceMarkHtml, pieceName, piecesHtml, preparePiece, refreshPieces, sortOrphans } from '../js/pieces.js';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [app, html, source, sync] = await Promise.all(['js/app.js', 'index.html', 'js/pieces.js', 'js/firebase-sync.js'].map(read));
function body(name) {
    const start = app.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    return app.slice(start, app.indexOf('\n}\n', start) + 3);
}
const DAY = 24 * 60 * 60 * 1000;

test('rien ne part en ligne : ni réseau, ni Firebase, ni trace dans les données du séjour', () => {
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|sendBeacon|https?:\/\/|firebase|localStorage/i);
    assert.doesNotMatch(source, /appData|saveToCloud|saveToLocalStorage/);
    assert.doesNotMatch(sync, /pieces\.js|getready-pieces/);
});

test('rangement par compte et par séjour ; aucun fichier montré pendant un changement de séjour', () => {
    const scope = (select, context, demo = false) => vm.runInNewContext(`${body('pieceScope')} pieceScope()`, {
        DEMO_PREVIEW: demo, DEMO_SCENARIO: 'japon', currentTripMark: () => select, localStorage: { getItem: () => context }
    });
    assert.equal(scope('["lea","t1"]', 'lea:lea:t1'), 'lea:lea:t1');
    assert.equal(scope('["lea","t1"]', 'yanis:lea:t1'), 'yanis:lea:t1', 'même séjour, autre compte : autre rangement');
    assert.equal(scope('["lea","legacy"]', 'lea:lea'), 'lea:lea');
    assert.equal(scope('["lea","t2"]', 'lea:lea:t1'), null, 'changement en cours');
    assert.equal(scope(null, 'lea:lea:t1'), null);
    assert.equal(scope('["lea","t1"]', null), null);
    assert.equal(scope('abîmé', 'lea:lea:t1'), null);
    assert.equal(scope(null, null, true), 'demo:japon');
});

test('fichier d’une réservation supprimée : gardé 30 jours, et retrouvé si elle revient', () => {
    const now = 100 * DAY;
    const piece = (id, orphanSince = null) => ({ id, item: `billets:${id}`, orphanSince });
    const known = key => key === 'billets:1' || key === 'billets:2';
    const { changed, expired } = sortOrphans([piece(1), piece(2, now - DAY), piece(3), piece(4, now - 29 * DAY), piece(5, now - 31 * DAY)], known, now);
    assert.deepEqual(changed.map(item => [item.id, item.orphanSince]), [[2, null], [3, now]]);
    assert.deepEqual(expired, [5]);
});

test('nom affiché : celui du fichier, sauf les noms d’appareil photo', () => {
    assert.equal(pieceName('Carte embarquement AF123.pdf', 'application/pdf'), 'Carte embarquement AF123');
    for (const name of ['image.jpg', 'IMG_0412.HEIC', 'photo 2.png', '20261219_101500.jpg', 'Screenshot_2026-12-19.png', '']) assert.equal(pieceName(name, 'image/jpeg'), 'Photo', name);
    assert.equal(pieceName('', 'application/pdf'), 'Document');
    assert.ok(pieceName(`${'a'.repeat(200)}.png`, 'image/png').length <= 60);
});

test('PDF reconnu à son contenu ; faux PDF, SVG et trop gros fichier refusés avec un message', async () => {
    const pdf = await preparePiece(new File(['%PDF-1.7 contenu'], 'billet.pdf', { type: '' }));
    assert.deepEqual([pdf.type, pdf.name], ['application/pdf', 'billet']);
    await assert.rejects(preparePiece(new File(['<script>'], 'billet.pdf', { type: 'application/pdf' })), /Choisis une image ou un PDF/);
    await assert.rejects(preparePiece(new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' })), /Choisis une image ou un PDF/);
    await assert.rejects(preparePiece(new File(['%PDF-', new Uint8Array(10 * 1024 * 1024)], 'gros.pdf', { type: 'application/pdf' })), /10 Mo/);
});

test('cartes : emplacement caché tant qu’il n’y a pas de fichier, identifiant échappé', () => {
    configurePieces({});
    assert.match(piecesHtml('billets', 7), /data-pieces="billets:7" hidden/);
    assert.match(pieceMarkHtml('billets', 7), /data-piece-mark="billets:7" hidden/);
    assert.doesNotMatch(piecesHtml('billets', '"><img onerror=x>'), /<img/);
    assert.equal(piecesHtml('vols', undefined), '', 'ancien vol sans identifiant');
});

test('réservations, vols, trajets et infos : ajout dans la fenêtre, gardé seulement avec « Enregistrer »', () => {
    for (const category of ['billets', 'vols', 'transports', 'infos']) {
        assert.equal(html.split(`data-piece-editor="${category}"`).length, 2, category);
        assert.ok(app.includes(`savePieceDraft('${category}', `) && app.includes(`piecesHtml('${category}', `) && app.includes(`pieceMarkHtml('${category}', `), category);
    }
    assert.match(body('openModal'), /preparePieceEditor\(modal\)/);
    assert.doesNotMatch(body('closeModal'), /savePieceDraft/);
    assert.match(source, /accept="image\/\*" capture="environment"/, 'appareil photo');
    assert.match(source, /accept="image\/\*,application\/pdf,\.pdf"/);
    for (const action of ['pickPiece', 'addPieces', 'removePiece', 'openPiece', 'sharePiece']) assert.match(app, new RegExp(`\\n    ${action},`), action);
});

test('vol : son identifiant est gardé à la modification, sinon son billet serait perdu', () => {
    assert.match(body('saveVol'), /volData\.id = \(index !== "" && appData\.vols\[parseInt\(index\)\]\?\.id\) \|\| newItemId\(\);/);
    assert.match(body('saveTransport'), /const id = \(editIndex !== "" && appData\.transports\[parseInt\(editIndex\)\]\?\.id\) \|\| newItemId\(\);/);
});

test('on prévient : sur cet appareil seulement, pas dans la copie de secours', () => {
    assert.match(source, /Reste seulement sur cet appareil, lisible sans réseau : garde aussi l’original/);
    assert.match(html, /Les photos et PDF joints n’y sont pas/);
});

test('infos utiles : un champ lien, vérifié comme pour une réservation, avec un bouton pour l’ouvrir', () => {
    assert.match(html, /<label for="info-lien">Lien \(facultatif\)<\/label>/);
    assert.match(body('saveInfo'), /completeLink\(document\.getElementById\('info-lien'\)\.value\)/);
    assert.match(body('renderInfos'), /rel="noopener noreferrer" class="billet-link">Ouvrir le lien</);
    assert.match(body('openEditInfoModal'), /'info-lien'\)\.value = info\.lien \|\| ''/);
});

test('au démarrage, « rien de neuf » ne coupe pas la lecture en cours : les fichiers réapparaissent', async () => {
    const saved = [{ id: 'a', scope: 'lea:lea', item: 'billets:7', name: 'Billet papier', type: 'image/png', addedAt: 1, orphanSince: null }];
    const before = { indexedDB: globalThis.indexedDB, document: globalThis.document };
    const later = (target, event, result) => setTimeout(() => { if (result !== undefined) target.result = result; target[event]?.(); }, 5);
    const store = { index: () => ({ getAll: () => ({ result: saved }) }) };
    const db = { transaction() { const current = { objectStore: () => store }; later(current, 'oncomplete'); return current; } };
    globalThis.indexedDB = { open() { const request = {}; later(request, 'onsuccess', db); return request; } };
    globalThis.document = { querySelectorAll: () => [] };
    try {
        configurePieces({ getScope: () => 'lea:lea', isTripShown: () => true, hasItem: () => true });
        const reading = refreshPieces();
        await refreshPieces({ onlyIfTripChanged: true });
        await reading;
        assert.match(piecesHtml('billets', 7), /Billet papier/);
        assert.doesNotMatch(pieceMarkHtml('billets', 7), / hidden/);
    } finally {
        Object.assign(globalThis, before);
    }
});

test('séjour ou compte supprimé : ses fichiers quittent l’appareil, ceux des autres restent ; un échec est signalé', async () => {
    const saved = ['lea:lea', 'lea:lea:t1', 'lea:yanis', 'leandre:leandre'].map((scope, index) => ({ id: `p${index}`, scope, item: 'billets:1' }));
    const before = { indexedDB: globalThis.indexedDB, document: globalThis.document, warn: console.warn };
    const { forgetPieces } = await import('../js/pieces.js?effacer');
    const gone = [];
    const later = (target, event, result) => setTimeout(() => { if (result !== undefined) target.result = result; target[event]?.(); }, 1);
    const stores = { pieces: { getAll: () => ({ result: saved }), delete: id => gone.push(`fiche ${id}`) }, contents: { delete: id => gone.push(`contenu ${id}`) } };
    const db = { transaction() { const current = { objectStore: name => stores[name] }; later(current, 'oncomplete'); return current; } };
    globalThis.indexedDB = { open() { const request = {}; later(request, 'onsuccess', db); return request; } };
    globalThis.document = { querySelectorAll: () => [] };
    try {
        assert.equal(await forgetPieces('lea:lea'), true);
        assert.deepEqual(gone.splice(0), ['fiche p0', 'contenu p0'], 'le séjour principal, pas le séjour t1');
        assert.equal(await forgetPieces('lea', { wholeAccount: true }), true);
        assert.deepEqual(gone.filter(line => line.startsWith('fiche')), ['fiche p0', 'fiche p1', 'fiche p2'], 'tout le compte, pas « leandre »');
        console.warn = () => {};
        db.transaction = () => { throw new Error('refusé'); };
        assert.equal(await forgetPieces('lea:lea'), false);
    } finally {
        console.warn = before.warn;
        Object.assign(globalThis, { indexedDB: before.indexedDB, document: before.document });
    }
});
