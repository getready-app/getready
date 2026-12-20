// Documents de voyage (js/documents-voyage.js) : date de fin, alertes, et jamais de numéro.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { addMonths, DOCUMENT_TYPES, documentRows, documentState, documentTitle, isExpiryDay, looksLikeNumber, rowsToCheck } from '../js/documents-voyage.js';

const TODAY = '2026-12-20';
const TRIP = { start: '2027-01-19', end: '2027-01-25' };
const state = (expire, type = 'visa', trip = TRIP) => { const { level, text } = documentState({ type, expire }, trip, TODAY); return [level, text]; };

test('expiré, avant le départ, pendant le séjour, valable : les jours limites comptent', () => {
    assert.deepEqual(state('2026-12-19'), ['alert', 'Expiré']);
    assert.deepEqual(state('2026-12-20'), ['alert', 'Expire avant le départ'], 'encore valable aujourd’hui');
    assert.deepEqual(state('2027-01-18'), ['alert', 'Expire avant le départ']);
    assert.deepEqual(state('2027-01-19'), ['alert', 'Expire pendant le séjour']);
    assert.deepEqual(state('2027-01-24'), ['alert', 'Expire pendant le séjour']);
    assert.deepEqual(state('2027-01-25'), ['ok', 'Valable jusqu’au retour'], 'dernier jour compris');
});

test('passeport : 6 mois après le retour, seulement pour lui', () => {
    assert.deepEqual(state('2027-07-24', 'passeport'), ['warn', 'Expire moins de 6 mois après le retour']);
    assert.deepEqual(state('2027-07-25', 'passeport'), ['ok', 'Valable jusqu’au retour']);
    assert.deepEqual(state('2027-02-01', 'identite'), ['ok', 'Valable jusqu’au retour']);
    assert.deepEqual([addMonths('2026-08-31', 6), addMonths('2027-08-31', 6), addMonths('2026-12-15', 1)], ['2027-02-28', '2028-02-29', '2027-01-15']);
});

test('voyage terminé : aucune alerte ; dates du séjour absentes : dit ce qui manque', () => {
    assert.deepEqual(state('2020-01-01', 'passeport', { start: '2026-08-31', end: '2026-09-14' }), ['none', '']);
    assert.deepEqual(state('2031-01-01', 'passeport', { start: '', end: '' }), ['none', 'Ajoute les dates du séjour pour vérifier']);
    assert.deepEqual(state('2026-01-01', 'passeport', { start: '', end: '' }), ['alert', 'Expiré']);
    assert.deepEqual(state('2027-01-01', 'visa', { start: '2027-01-19', end: '' }), ['alert', 'Expire avant le départ']);
});

test('date : vraie date entre 2000 et 2100', () => {
    for (const good of ['2031-03-12', '2028-02-29', '2100-12-31']) assert.ok(isExpiryDay(good), good);
    for (const bad of ['', null, undefined, '2031-02-30', '2027-02-29', '0031-03-12', '2101-01-01', '1999-12-31', '12/03/2031', '20310-03-12']) assert.equal(isExpiryDay(bad), false, String(bad));
    assert.deepEqual(state('', 'visa'), ['warn', 'Date à compléter']);
});

test('numéro de document reconnu et refusé ; un nom ou une année passent', () => {
    for (const number of ['12AB34567', 'X4RTBPFW4', '123456789', '12 34 56 789', 'Passeport 12AB34567', 'n°12AB34567']) assert.ok(looksLikeNumber(number), number);
    for (const name of ['', 'Léa', 'Jean-Christophe', 'Permis international', 'Visa 2026-2027', 'ESTA 2027', 'Carte 12-25 ans', undefined]) assert.equal(looksLikeNumber(name), false, String(name));
});

test('liste : à regarder d’abord, puis la date la plus proche ; données abîmées sans plantage', () => {
    const rows = documentRows([{ id: 1, type: 'assurance', expire: '2030-01-01' }, { id: 2, type: 'passeport', qui: ' Léa ', expire: '2027-03-01' }, { id: 3, type: 'visa', expire: '2027-01-20' }, null, 'x', { id: 4, type: 'inconnu', nom: 'Vignette', expire: '2029-01-01' }], TRIP, TODAY);
    assert.deepEqual(rows.map(row => [row.title, row.level]), [['Visa', 'alert'], ['Passeport · Léa', 'warn'], ['Vignette', 'ok'], ['Assurance', 'ok']]);
    assert.deepEqual(rowsToCheck(rows).map(row => row.doc.id), [3, 2]);
    for (const broken of [undefined, null, {}, 'x']) assert.deepEqual(documentRows(broken, TRIP, TODAY), []);
    assert.equal(documentTitle({ type: 'autre', nom: ' ' }), 'Autre document');
});

test('branché : icônes présentes, page, fenêtre, hors connexion, confidentialité', async () => {
    const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
    const [html, worker, icons, privacy] = await Promise.all(['index.html', 'sw.js', 'vendor/fontawesome-free-6.4.0/css/all.min.css', 'confidentialite.html'].map(read));
    for (const [, , icon] of DOCUMENT_TYPES) assert.match(icons, new RegExp(`\\.${icon}\\b`), icon);
    for (const id of ['documents-list', 'documents-margin', 'modal-document', 'document-type', 'document-expiry']) assert.ok(html.includes(`id="${id}"`), id);
    assert.match(worker, /'\.\/js\/documents-voyage\.js\?v=\d+'/);
    assert.match(html, /N’écris jamais le numéro du document/);
    assert.match(privacy, /date de fin de validité de tes documents de voyage/);
});
