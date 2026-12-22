// Écran « État du service » (js/etat-service.js, 22/12/2026) : lignes, dates, texte d'aide sans donnée personnelle, services.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import { lignesEtat, quand, repond, texteAide } from '../js/etat-service.js';

const root = new URL('../', import.meta.url);
const [app, html, sync] = await Promise.all(['js/app.js', 'index.html', 'js/firebase-sync.js'].map(path => readFile(new URL(path, root), 'utf8')));
const maintenant = new Date(2027, 0, 15, 14, 30);
const PRET = { etat: 'ready', titre: 'Tout est enregistré', phrase: 'Tes modifications sont enregistrées.' };
const lire = faits => Object.fromEntries(lignesEtat({ pastille: PRET, ...faits }, maintenant).map(ligne => [ligne.cle, ligne]));

test('quand : à l’instant, aujourd’hui, hier (même à moins de 24 h), une date', () => {
    assert.equal(quand(maintenant - 20000, maintenant), 'à l’instant');
    assert.equal(quand(new Date(2027, 0, 15, 9, 5), maintenant), 'aujourd’hui à 09:05');
    assert.equal(quand(new Date(2027, 0, 14, 23, 50), maintenant), 'hier à 23:50');
    assert.equal(quand(new Date(2027, 0, 2, 18, 0), maintenant), 'le 02/01 à 18:00');
    assert.equal(quand(0, maintenant), '');
});

test('tout va bien : cinq lignes, dernière confirmation, séjours gardés, version', () => {
    const l = lire({ confirme: new Date(2027, 0, 15, 14, 2).getTime(), sejours: 3, horsLigne: true, version: '295', services: { base: true, connexion: true, relais: true } });
    assert.deepEqual(Object.values(l).map(x => x.niveau), ['ok', 'ok', 'ok', 'ok', 'ok']);
    assert.match(l.enregistrement.detail, /Dernière confirmation en ligne : aujourd’hui à 14:02\./);
    assert.equal(l.horsligne.detail, '3 séjours gardés sur cet appareil.');
    assert.equal(l.version.valeur, 'Version 295');
    assert.equal(lire({ sejours: 1, horsLigne: true }).horsligne.detail, '1 séjour gardé sur cet appareil.');
});

test('services : rien affirmé avant la vérification ; panne nommée ; hors ligne ; démo', () => {
    assert.deepEqual([lire({}).services.niveau, lire({}).services.valeur], ['info', 'Pas encore vérifiés']);
    assert.equal(lire({ services: 'encours' }).services.valeur, 'Vérification…');
    const panne = lire({ services: { base: true, connexion: true, relais: false } }).services;
    assert.deepEqual([panne.niveau, panne.valeur], ['alerte', 'Ne répond pas : recherche de vols et rappels']);
    assert.match(lire({ services: { base: false, connexion: false, relais: false } }).services.valeur, /^Aucun ne répond/);
    assert.equal(lire({ enLigne: false, services: { base: true, connexion: true, relais: true } }).services.valeur, 'Pas joignables sans réseau');
    const demo = lire({ demo: true, confirme: 1, sejours: 2, horsLigne: true, pastille: { etat: 'demo', titre: 'Démo', phrase: 'Données fictives.' } });
    assert.equal(demo.services.valeur, 'Pas utilisés dans la démo');
    assert.equal(demo.enregistrement.detail, 'Données fictives.', 'jamais de confirmation en ligne dans la démo');
    assert.equal(demo.horsligne.detail, '');
});

test('nouvelle version : dite en alerte, avec quoi faire', () => {
    const l = lire({ nouvelle: true, version: '295' }).version;
    assert.deepEqual([l.niveau, l.valeur], ['alerte', 'Une nouvelle version est prête']);
    assert.match(l.detail, /Recharge la page.*version 295/);
});

test('texte d’aide : lignes et navigateur seulement ; les phrases détaillées (titres de séjours possibles) n’y sont pas', () => {
    const lignes = lignesEtat({ version: '295', pastille: { etat: 'attention', titre: 'À vérifier', phrase: 'Le séjour « Secret » de lea@exemple.test est refusé.' } }, maintenant);
    const texte = texteAide(lignes, { navigateur: 'Chrome', maintenant });
    assert.match(texte, /^GetReady · état du service · 15\/01\/2027 14:30\nEnregistrement : À vérifier\n/);
    assert.match(texte, /Version de l’appli : Version 295\nNavigateur : Chrome$/);
    assert.doesNotMatch(texte, /Secret|@/);
});

test('un service répond : réponse vide acceptée, erreur ou délai = ne répond pas ; ni compte ni adresse de la page envoyés', async () => {
    let options;
    assert.equal(await repond('https://x.test/', async (adresse, o) => { options = o; return {}; }), true);
    assert.deepEqual([options.mode, options.credentials, options.referrerPolicy, options.cache], ['no-cors', 'omit', 'no-referrer', 'no-store']);
    assert.equal(await repond('https://x.test/', async () => { throw new TypeError('réseau'); }), false);
    assert.equal(await repond('https://x.test/', (a, { signal }) => new Promise((ok, non) => signal.addEventListener('abort', () => non(signal.reason))), 20), false);
});

test('page : section nommée, annonces, actions permises en lecture seule ; rien demandé dans la démo ni sans « Vérifier »', () => {
    assert.match(html, /id="service-panel" aria-labelledby="service-title" tabindex="-1"/);
    assert.match(html, /id="service-feedback" role="status" aria-live="polite"/);
    assert.match(app, /'checkService', 'copyServiceInfo', 'reloadForUpdate',/);
    assert.match(app, /async function checkService\(\) \{\n    if \(DEMO_PREVIEW \|\| serviceChecks === 'encours'\) return;/);
    assert.equal(app.split('checkService(').length - 1, 1, 'jamais lancée toute seule');
    assert.match(sync, /getready_local_trip_data_/, 'même clé que les copies de js/firebase-sync.js');
});
