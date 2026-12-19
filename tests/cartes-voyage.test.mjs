// T21 (tour complet du 18/12/2026) : les cartes de vol et de trajet étaient des <div> cliquables. Au clavier, on pouvait
// supprimer un vol mais ni l'ouvrir ni le modifier. Attendu : un vrai bouton, avec aria-expanded.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
function body(name) {
    const start = appSource.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    return appSource.slice(start, appSource.indexOf('\n}\n', start) + 3);
}

test('la corbeille de 44 px a sa place à côté de la date sur téléphone et tablette (T29)', async () => {
    const force = await readFile(new URL('../css/epure-force.css', import.meta.url), 'utf8');
    assert.match(force, /@media \(max-width: 1079px\) \{ \.card:has\(\.delete-btn-round\) \.card-header-row \{ padding-right: 50px !important; \} \}/);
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
        dateBadgeHtml: () => '', safeUrl: () => '',
        document: { getElementById: id => lists[id], querySelector: () => card }
    });
    vm.runInContext(['esc', 'actionAttrs', 'travelCardToggleHtml', 'terminalLabel', 'buildVolDetailHtml', 'buildTransportDetailHtml', 'renderVols', 'renderTransports', 'toggleVolExpand', 'toggleTransportExpand'].map(body).join('\n'), context);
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
            assert.ok(html.indexOf('travel-card-toggle') < html.indexOf('delete-btn-round'), 'ouvrir vient avant supprimer');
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
