// Démo publique unique « Printemps au Japon » (demande de Mohamed, 06/12/2026) : choix du scénario d'après l'URL,
// anciens liens des démos retirées, nettoyage de leurs données, et contenu fictif.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const htmlSource = await readFile(new URL('../index.html', import.meta.url), 'utf8');

const setupStart = appSource.indexOf('const demoUrl = new URL(window.location.href);');
const setupEnd = appSource.indexOf('\nconst japanDemoData = {', setupStart);
assert.ok(setupStart >= 0 && setupEnd > setupStart, 'réglage de la démo introuvable dans js/app.js');
const demoSetup = appSource.slice(setupStart, setupEnd);

const dataEnd = appSource.indexOf('\n};\n', setupEnd) + 3;
// Copie JSON : les objets créés dans un autre contexte vm ne sont pas comparables avec deepEqual.
const japanDemoData = JSON.parse(JSON.stringify(vm.runInNewContext(`${appSource.slice(setupEnd, dataEnd)}\njapanDemoData`)));

// Exécute le réglage de la démo comme au chargement de la page, avec un faux navigateur.
function openPage(href, storedEntries = []) {
    const storage = new Map(storedEntries);
    const history = [];
    const window = {
        location: { href },
        history: { state: null, replaceState(_state, _title, url) { history.push(String(url)); } }
    };
    const localStorage = { removeItem(key) { storage.delete(key); } };
    const result = vm.runInNewContext(`${demoSetup}\n({ DEMO_SCENARIO, DEMO_PREVIEW, DEMO_STORAGE_KEYS })`, { URL, window, localStorage });
    return { ...JSON.parse(JSON.stringify(result)), storage, history };
}

test('?demo=japon ouvre la démo Japon, avec son propre espace de stockage', () => {
    const page = openPage('https://getready.example/?demo=japon');
    assert.equal(page.DEMO_SCENARIO, 'japon');
    assert.equal(page.DEMO_PREVIEW, true);
    assert.equal(page.DEMO_STORAGE_KEYS.japon, 'getready_demo_japon_v1');
    assert.deepEqual(page.history, [], 'l’adresse n’est pas modifiée');
});

test('les anciens liens ?demo=lisbonne et ?demo=newyork mènent à la démo Japon', () => {
    for (const old of ['lisbonne', 'newyork']) {
        const page = openPage(`https://getready.example/?demo=${old}`);
        assert.equal(page.DEMO_SCENARIO, 'japon', old);
        assert.equal(page.DEMO_PREVIEW, true, old);
        assert.deepEqual(page.history, ['https://getready.example/?demo=japon'], `${old} : l’adresse affichée devient ?demo=japon`);
    }
});

test('sans démo (ou avec une démo inconnue), l’appli normale s’ouvre', () => {
    for (const href of ['https://getready.example/', 'https://getready.example/?demo=paris']) {
        const page = openPage(href);
        assert.equal(page.DEMO_SCENARIO, null, href);
        assert.equal(page.DEMO_PREVIEW, false, href);
        assert.deepEqual(page.history, [], href);
    }
});

test('les données fictives des démos retirées sont effacées, jamais les vraies données', () => {
    const page = openPage('https://getready.example/', [
        ['cap_commun_demo_lisbonne', '{}'],
        ['cap_commun_demo_lisbonne_v2', '{}'],
        ['cap_commun_demo_newyork_v1', '{}'],
        ['voyage_data', '{"tripTitle":"Mon vrai séjour"}'],
        ['getready_demo_japon_v1', '{"tripTitle":"Printemps au Japon 🌸"}']
    ]);
    assert.deepEqual([...page.storage.keys()], ['voyage_data', 'getready_demo_japon_v1']);
});

test('&reset=1 remet la démo Japon à zéro et retire le paramètre de l’adresse', () => {
    const page = openPage('https://getready.example/?demo=japon&reset=1', [['getready_demo_japon_v1', '{}'], ['voyage_data', '{}']]);
    assert.equal(page.storage.has('getready_demo_japon_v1'), false);
    assert.equal(page.storage.has('voyage_data'), true, 'les vraies données ne sont pas touchées');
    assert.deepEqual(page.history, ['https://getready.example/?demo=japon']);
});

test('la démo Japon est un séjour fictif complet, sans donnée personnelle', () => {
    assert.equal(japanDemoData.tripTitle, 'Printemps au Japon 🌸');
    assert.ok(japanDemoData.tripStart < japanDemoData.tripEnd);
    assert.deepEqual(japanDemoData.programme.map(step => step.ville), ['Osaka', 'Kyoto', 'Tokyo']);
    for (const key of ['programme', 'checklist', 'budget', 'infos', 'transports', 'billets']) {
        assert.ok(japanDemoData[key].length > 0, `${key} est rempli`);
    }
    const text = JSON.stringify(japanDemoData);
    assert.doesNotMatch(text, /Mohamed|Camille|@/, 'aucun nom réel ni adresse e-mail');
    assert.ok(japanDemoData.billets.every(ticket => ticket.statut === 'a-reserver'), 'rien n’est présenté comme réservé');
    assert.ok(japanDemoData.budget.every(expense => expense.paid === false), 'aucune dépense n’est présentée comme payée');
});

test('la démo est annoncée comme fictive sur la page', () => {
    assert.match(htmlSource, /<strong>Démo · Printemps au Japon<\/strong><span>Données fictives, rien n’est réservé\.<\/span>/);
    assert.match(htmlSource, /<a class="auth-demo-link" href="\?demo=japon">/);
});

test('en démo, Réglages ne prétend pas que le séjour est enregistré en ligne', () => {
    assert.match(appSource, /if \(backupSummary\) backupSummary\.textContent = 'Démo : rien n’est enregistré en ligne, tes essais restent dans ce navigateur\.';/);
    assert.match(htmlSource, /<span class="trip-backup-summary">Facultatif : ton séjour est déjà enregistré en ligne\.<\/span>/, 'texte par défaut pour un compte');
});

