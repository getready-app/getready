// Carnet et formulaires : T41, T91, T93 à T97 (tour complet du 18/12/2026).
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';
import * as fuseaux from '../js/fuseaux.js';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [app, html, css] = await Promise.all(['js/app.js', 'index.html', 'css/epure.css'].map(read));
const travelHelpers = app.slice(app.indexOf('// --- FUSEAUX DES VOLS'), app.indexOf('function buildVolDetailHtml('));
function body(name) {
    const start = app.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    return app.slice(start, app.indexOf('\n}\n', start) + 3);
}

test('lien : « https:// » ajouté s’il manque, texte qui n’est pas une adresse refusé (T97)', () => {
    const complete = vm.runInNewContext(`${body('completeLink')}completeLink`);
    assert.equal(complete(' exemple.fr/billet?id=1 '), 'https://exemple.fr/billet?id=1');
    assert.equal(complete('www.exemple.fr'), 'https://www.exemple.fr');
    assert.equal(complete('http://exemple.fr'), 'http://exemple.fr');
    assert.equal(complete(''), '');
    for (const bad of ['mon billet', 'javascript:alert(1)', 'mail de Léa', 'data:text/html,x', 'https://']) assert.equal(complete(bad), null, bad);
});

test('terminal : jamais « Terminal Terminal 2E », même pour un ancien vol (T93)', () => {
    const label = vm.runInNewContext(`${body('terminalLabel')}terminalLabel`);
    assert.deepEqual(['2E', 'Terminal 2E', 'terminal 1', '', undefined].map(label), ['Terminal 2E', 'Terminal 2E', 'Terminal 1', '', '']);
    assert.match(body('parseVolPasteText'), /map\(m => m\[1\]\.toUpperCase\(\)\)/);
});

test('vol incomplet : pas de séparateur seul, pas de « Vol » sans numéro (T94)', () => {
    const detail = vm.runInNewContext(`${body('terminalLabel')}${travelHelpers}${body('buildVolDetailHtml')}buildVolDetailHtml`, { ...fuseaux, resolveTripDate: () => null, dateToPickerValue: () => '', timeToPickerValue: value => value || '', piecesHtml: () => '', pieceMarkHtml: () => '', esc: value => String(value ?? ''), safeUrl: () => '', FLIGHT_STATUS_LABELS: {}, actionAttrs: () => '' });
    const text = detail({ dep: 'CDG', depCity: 'Paris', arr: 'YUL', arrCity: 'Montréal', arrAirportName: 'Montréal-Trudeau', layoverCode: 'KEF' }, 0).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    assert.doesNotMatch(text, /•|· Vol(?! [A-Z])|\(\)/);
    assert.match(text, /Montréal-Trudeau/);
});

test('Entrée choisit le bon bouton : recherche de vol, ligne d’ajout, fenêtre ouverte, sinon rien (T41)', () => {
    const buttons = { 'vol-flight-search': 'recherche', 'cloud-create-invite': 'inviter' };
    const choose = vm.runInNewContext(`${body('enterButtonFor')}enterButtonFor`, { document: { getElementById: id => buttons[id] } });
    const input = (id, places = {}) => ({ id, closest: selector => Object.entries(places).find(([key]) => selector.includes(key))?.[1] || null });
    assert.equal(choose(input('vol-lookup-number', { '.modal.active': {} })), 'recherche');
    assert.equal(choose(input('cloud-invite-email')), 'inviter');
    assert.equal(choose(input('jour', { '.itinerary-day-edit': { querySelector: () => 'enregistrer la date' }, '.modal.active': {} })), 'enregistrer la date');
    assert.equal(choose(input('bud-name', { '.modal.active': { querySelector: () => 'enregistrer' } })), 'enregistrer');
    assert.equal(choose(input('recherche')), null);
});

test('carte du carnet : ni lien vide ni carte vide sans lieu choisi (T96) ; boutons collés en bas des fenêtres (T91)', () => {
    assert.match(html, /<a id="map-directions-link" hidden target/);
    assert.doesNotMatch(body('refreshMapEmbed'), /href = '#'/);
    // Cachée, elle n'envoie rien à Google ; déjà affichée, elle n'est pas rechargée.
    const charger = (visible, src = null) => {
        const ecrits = [];
        const iframe = { getClientRects: () => (visible ? [{}] : []), getAttribute: () => src, removeAttribute() {}, set src(value) { ecrits.push(value); } };
        vm.runInNewContext(`${body('refreshMapEmbed')}refreshMapEmbed()`, {
            mapOrigin: '', mapDestination: 'Lyon', mapDestinationLink: '', mapOriginLink: '', document: { getElementById: id => (id === 'map-embed-iframe' ? iframe : null) },
            buildMapEmbedUrl: lieu => `carte:${lieu}`, buildDirectionsUrl: String, buildRouteEmbedUrl: String
        });
        return ecrits;
    };
    assert.deepEqual(charger(false), []);
    assert.deepEqual(charger(true), ['carte:Lyon']);
    assert.deepEqual(charger(true, 'carte:Lyon'), []);
    assert.match(css, /> \.modal-content > \.modal-buttons:last-of-type \{\s*position: sticky; bottom: -20px;/);
});

test('formulaires du carnet : casse de phrase et un seul mot, « réservation » (T95)', () => {
    assert.doesNotMatch(html, /Num Vol|Compagnie Aérienne|Ville Arrivée|Billet Électronique|Siège\(s\)|Ajouter un billet/);
    assert.doesNotMatch(app, /"Ajouter un billet"|"Modifier le billet"|Aucun billet enregistré/);
});
