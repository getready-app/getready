// T21 (tour complet du 18/12/2026) : les cartes de vol et de trajet étaient des <div> cliquables. Au clavier, on pouvait
// supprimer un vol mais ni l'ouvrir ni le modifier. Attendu : un vrai bouton, avec aria-expanded.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';
import * as fuseaux from '../js/fuseaux.js';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const travelHelpers = appSource.slice(appSource.indexOf('// --- FUSEAUX DES VOLS'), appSource.indexOf('function buildVolDetailHtml('));
function body(name) {
    const start = appSource.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    return appSource.slice(start, appSource.indexOf('\n}\n', start) + 3);
}

test('la suppression se fait dans la fenêtre de modification, comme pour une réservation (choix de Mohamed, 19/12/2026)', async () => {
    const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    assert.match(html, /id="vol-delete" data-action="deleteFromEditModal" data-action-args='\["vols"\]' hidden/);
    assert.match(html, /id="transport-delete" data-action="deleteFromEditModal" data-action-args='\["transports"\]' hidden/);
    for (const [add, edit, category] of [['openAddVolModal', 'openEditVolModal', 'vols'], ['openAddTransportModal', 'openEditTransportModal', 'transports']]) {
        assert.match(body(add), new RegExp(`setEditModalDeleteVisible\\('${category}', false\\)`), 'caché pour un ajout');
        assert.match(body(edit), new RegExp(`setEditModalDeleteVisible\\('${category}', true, `));
    }
});

test('cartes ouvertes : supprimer la première n’ouvre pas la suivante, « Annuler » les remet', () => {
    const context = vm.createContext({});
    const run = code => JSON.parse(JSON.stringify(vm.runInContext(code, context)));
    vm.runInContext(`${body('openCardsAfterDelete')}; const open = { 0: true, 1: false, 2: true }; const sync = openCardsAfterDelete(open, 0, 3);`, context);
    assert.deepEqual(run('sync(2); open'), { 0: false, 1: true });
    assert.deepEqual(run('sync(3); open'), { 0: true, 1: false, 2: true });
});

test('séjour partagé modifié entre-temps : jamais le vol d’à côté', () => {
    const [a, b, c] = ['ZZ1', 'ZZ2', 'ZZ3'].map(num1 => ({ num1 }));
    const index = (vols, value) => vm.runInNewContext(`${body('openedTravelIndex')} openedTravelIndex('vols', '${value}')`, { appData: { vols }, openedTravel: JSON.stringify(b) });
    assert.equal(index([a, b, c], 1), 1);
    assert.equal(index([b, c], 1), 0, 'il a changé de place');
    assert.equal(index([a, c], 1), -1, 'il n’existe plus');
    const source = body('deleteFromEditModal');
    assert.match(source, /if \(!item\) \{\s*if \(config\.removeAt\) reportTravelChanged/);
});

const KINDS = [
    ['vol', 'renderVols', 'toggleVolExpand', 'vols-list', 'Aller — Compagnie &lt;fictive&gt;, Paris vers Montréal', 'openEditVolModal'],
    ['trajet', 'renderTransports', 'toggleTransportExpand', 'transports-list', 'Train fictif, Paris Montparnasse vers Saint-Malo', 'openEditTransportModal']
];

function setup(expanded) {
    const lists = { 'vols-list': { innerHTML: '' }, 'transports-list': { innerHTML: '' } };
    const attributes = {};
    const parts = {
        '.travel-card-details': { style: {}, innerHTML: '', classList: { toggle() {} } },
        '.travel-card-chevron': {},
        '.travel-card-toggle': { setAttribute(name, value) { attributes[name] = value; } }
    };
    const card = { querySelector: selector => parts[selector], classList: { toggle() {} } };
    const context = vm.createContext({
        appData: {
            vols: [{ type: 'Aller', compagnie: 'Compagnie <fictive>', dep: 'CDG', depCity: 'Paris', arr: 'YUL', arrCity: 'Montréal', num1: 'ZZ1' }],
            transports: [{ type: 'Train', train: 'Train fictif', depStation: 'Paris Montparnasse', arrStation: 'Saint-Malo' }]
        },
        expandedVols: { 0: expanded }, expandedTransports: { 0: expanded }, transportIcons: {}, FLIGHT_STATUS_LABELS: {},
        ...fuseaux, resolveTripDate: () => null, dateToPickerValue: () => '', timeToPickerValue: value => value || '',
        piecesHtml: () => '', pieceMarkHtml: () => '', dateBadgeHtml: () => '', safeUrl: () => '',
        document: { getElementById: id => lists[id], querySelector: () => card }
    });
    vm.runInContext(['esc', 'actionAttrs', 'travelCardToggleHtml', 'terminalLabel', 'buildVolDetailHtml', 'buildTransportDetailHtml', 'renderVols', 'renderTransports', 'toggleVolExpand', 'toggleTransportExpand'].map(body).concat(travelHelpers).join('\n'), context);
    return { lists, attributes, run: code => vm.runInContext(code, context) };
}

for (const [kind, render, toggle, listId, label, edit] of KINDS) {
    test(`carte de ${kind} : le titre est un bouton nommé, relié au détail, qui dit s’il est ouvert`, () => {
        for (const expanded of [false, true]) {
            const app = setup(expanded);
            app.run(`${render}()`);
            const html = app.lists[listId].innerHTML;
            const button = html.match(/<button[^>]*class="card-title travel-card-toggle"[^>]*>/)?.[0] || '';
            assert.match(button, new RegExp(`data-action="${toggle}"`));
            assert.match(button, new RegExp(`aria-expanded="${expanded}"`));
            assert.ok(button.includes(`aria-label="${label}"`), button);
            const details = button.match(/aria-controls="([^"]+)"/)[1];
            assert.equal(html.split(`id="${details}"`).length, 2, 'le détail existe, une seule fois');
            assert.equal(html.includes(`data-action="${edit}"`), expanded, '« Modifier » est dans le détail ouvert');
            assert.doesNotMatch(html, /fa-trash-can|deleteVol|deleteTransport/, 'plus de corbeille sur la carte');
        }
    });

    test(`carte de ${kind} : ouvrir puis fermer met aria-expanded à jour`, () => {
        const app = setup(false);
        app.run(`${toggle}(0)`);
        assert.equal(app.attributes['aria-expanded'], 'true');
        app.run(`${toggle}(0)`);
        assert.equal(app.attributes['aria-expanded'], 'false');
    });
}
