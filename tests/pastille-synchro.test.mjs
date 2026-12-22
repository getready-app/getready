// Pastille d'état de la synchronisation (lot 1f, demande de Mohamed du 21/12/2026) : toujours visible dans la barre
// d'outils ; un toucher ouvre la phrase complète. Le parcours Chrome (essai « pastille ») vérifie l'écran.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const [app, sync, html, css] = await Promise.all(['js/app.js', 'js/firebase-sync.js', 'index.html', 'css/epure.css'].map(path => readFile(new URL(path, root), 'utf8')));

function etat(demo = false, enLigne = true) {
    const debut = app.indexOf('function syncPillState(');
    const fin = app.indexOf('\nfunction renderSyncPill(', debut);
    assert.ok(debut > 0 && fin > debut);
    return vm.runInNewContext(`${app.slice(debut, fin)}\nsyncPillState`, { DEMO_PREVIEW: demo, window: { navigator: { onLine: enLigne } } });
}

test('états : envoi, mise à jour, hors ligne (avec ou sans modifications en attente), à vérifier, enregistré, démo', () => {
    const f = etat();
    assert.equal(f('saving', 'Synchronisation des modifications…', true), 'sending');
    assert.equal(f('loading', 'Vérification du séjour en ligne…', false), 'checking');
    assert.equal(f('checking', '', false), 'checking');
    assert.equal(f('offline', 'Hors connexion : tes modifications partiront au retour du réseau.', true), 'waiting');
    assert.equal(f('offline', 'Hors connexion · séjour affiché depuis cet appareil.', false), 'offline');
    assert.equal(f('pending', 'Hors connexion : impossible de vérifier ce séjour en ligne. Rien n’est envoyé pour l’instant.', false), 'offline');
    assert.equal(f('pending', 'Deux versions du séjour : choisis celle à garder.', false), 'attention');
    assert.equal(f('error', 'Tes modifications ont été refusées en ligne. Elles sont gardées sur cet appareil.', true), 'attention');
    assert.equal(f('success', 'Séjour à jour.', false), 'ready');
    assert.equal(f('', '', false), 'ready');
    assert.equal(etat(false, false)('success', '', true), 'waiting', 'réseau coupé sans message : hors ligne');
    assert.equal(etat(true)('error', 'x', true), 'demo', 'la démo ne prétend jamais enregistrer');
});

test('chaque état a un mot court, une icône présente dans les icônes réduites, un titre et une phrase', async () => {
    const icones = JSON.parse(await readFile(new URL('vendor/icones-getready/icones.json', root), 'utf8')).icones;
    const bloc = app.slice(app.indexOf('const SYNC_PILL = {'), app.indexOf('};', app.indexOf('const SYNC_PILL = {')) + 2);
    const pastille = vm.runInNewContext(`${bloc.replace('const SYNC_PILL =', 'SYNC_PILL =')}\nSYNC_PILL`, {});
    assert.deepEqual(Object.keys(pastille).sort(), ['attention', 'checking', 'current', 'demo', 'offline', 'ready', 'sending', 'waiting']);
    for (const [nom, p] of Object.entries(pastille)) {
        assert.ok(p.label.length <= 12 && p.title && p.text, nom);
        assert.ok(icones.includes(p.icon), `${nom} : ${p.icon}`);
    }
    assert.match(pastille.demo.text, /rien n’est envoyé/);
});

test('barre d’outils, fenêtre et relais : bouton nommé par son mot, annonce discrète, réessayer, permis en lecture seule', () => {
    assert.match(html, /<button type="button" class="app-sync-pill" id="app-sync-pill" data-state="ready" data-action="openSyncStatus" aria-haspopup="dialog" aria-label="Enregistré · état de l’enregistrement">/);
    assert.match(html, /<span class="visually-hidden" id="app-sync-live" role="status" aria-live="polite"><\/span>/);
    assert.match(app, /button\.setAttribute\('aria-label', `\$\{pill\.label\} · état de l’enregistrement`\)/, 'le nom lu commence par le mot affiché');
    assert.match(app, /confirmLabel: 'Réessayer maintenant'/);
    assert.match(app, /window\.dispatchEvent\(new CustomEvent\('getready:sync-retry'\)\)/);
    assert.match(sync, /window\.addEventListener\('getready:sync-retry', retryPendingSaveOnReconnect\);/);
    assert.match(sync, /detail: \{ state, message, pending \}/);
    assert.match(app, /'openTripSwitcherOrEdit', 'openSyncStatus',/, 'permis aussi à un lecteur');
    assert.match(css, /@media \(max-width: 1079px\) \{\n    \.app-topbar \.app-sync-pill \{[\s\S]*?width: 44px;/, 'rond de 44 px au téléphone');
    assert.match(css, /\.app-topbar \.app-sync-pill:not\(:is\(\[data-state="offline"\], \[data-state="waiting"\], \[data-state="attention"\]\)\) \{ display: none; \}/,
        'téléphone : seulement quand quelque chose n’est pas enregistré, les titres restent sur une ligne (19/12)');
    assert.match(css, /padding-right: 136px;/, 'les titres laissent alors la place aux trois ronds');
});
