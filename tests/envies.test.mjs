// Liste d'envies (js/envies.js) : saisie, doublons, placement dans une journée, préparation d'un vote ; branchement.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import { cleanWish, placeWish, wishesForVote, WISH_MAX } from '../js/envies.js';

const wishes = [{ id: 1, texte: 'Goûter un kouign-amann' }, { id: 2, texte: 'Voir le Mont-Saint-Michel' }];

test('saisie : espaces nettoyés, vide, trop long, doublon refusés (sauf pour elle-même)', () => {
    assert.deepEqual(cleanWish('  Balade   au phare ', wishes), { texte: 'Balade au phare' });
    assert.equal(cleanWish('   ', wishes).error, 'Écris ton envie.');
    assert.equal(cleanWish('x'.repeat(WISH_MAX + 1)).error, '120 caractères au plus.');
    assert.equal(cleanWish('goûter un KOUIGN-AMANN', wishes).error, 'Cette envie est déjà dans la liste.');
    assert.deepEqual(cleanWish('Goûter un kouign-amann !', wishes, 1), { texte: 'Goûter un kouign-amann !' }, 'renommer la même');
    assert.equal(cleanWish('Voir le Mont-Saint-Michel', wishes, 1).error, 'Cette envie est déjà dans la liste.');
});

test('placer : devient une activité sans heure de la journée choisie, et quitte la liste', () => {
    const trip = { programme: [{ id: 10, ville: 'Saint-Malo', jours: ['2027-01-19', '2027-01-20'], activites: [{ id: 5, date: '2027-01-19', heure: '09:00', texte: 'Remparts' }] }], envies: structuredClone(wishes) };
    assert.equal(placeWish(trip, { wishId: 2, stageId: 10, date: '2027-01-20' }, () => 99), true);
    assert.deepEqual(trip.programme[0].activites.at(-1), { id: 99, date: '2027-01-20', heure: '', texte: 'Voir le Mont-Saint-Michel', lien: '' });
    assert.deepEqual(trip.envies.map(wish => wish.id), [1]);
    assert.equal(trip.programme[0].activites[0].texte, 'Remparts', 'le reste ne bouge pas');
});

test('placer : envie, étape ou journée introuvable : rien ne change', () => {
    const trip = { programme: [{ id: 10, jours: ['2027-01-19'], activites: [] }], envies: structuredClone(wishes) };
    const before = structuredClone(trip);
    for (const place of [{ wishId: 9, stageId: 10, date: '2027-01-19' }, { wishId: 1, stageId: 11, date: '2027-01-19' }, { wishId: 1, stageId: 10, date: '2027-02-01' }]) {
        assert.equal(placeWish(trip, place, () => 99), false);
        assert.deepEqual(trip, before);
    }
});

test('mettre au vote : 6 choix au plus, textes nettoyés, vides ignorés', () => {
    assert.deepEqual(wishesForVote([...wishes, { id: 3, texte: '  ' }, ...Array.from({ length: 6 }, (_, i) => ({ id: 10 + i, texte: `Idée ${i}` }))]), ['Goûter un kouign-amann', 'Voir le Mont-Saint-Michel', 'Idée 0', 'Idée 1', 'Idée 2', 'Idée 3']);
});

test('branché : section de l’itinéraire, fusion, hors connexion, confidentialité, glisser et bouton', async () => {
    const [app, html, worker, sync, privacy] = await Promise.all(['js/app.js', 'index.html', 'sw.js', 'js/firebase-sync.js', 'confidentialite.html'].map(name => readFile(new URL(`../${name}`, import.meta.url), 'utf8')));
    assert.match(html, /<div class="timeline" id="programme-list"><\/div>\s*<section class="wishlist" id="wishlist" aria-labelledby="wishlist-title">/);
    assert.match(html, /<input type="text" id="wish-input"[^>]*maxlength="120"[^>]*aria-label="Nouvelle envie"/);
    assert.match(sync, /const TRIP_LISTS = \[[^\]]*'envies'[^\]]*\]/);
    assert.match(worker, /'\.\/js\/envies\.js\?v=\d+'/);
    assert.match(privacy, /les votes du groupe, les envies/);
    for (const action of ['addWish', 'handleWishEnter', 'editWish', 'deleteWish', 'openPlaceWish', 'openVoteFromWishes']) assert.match(app.slice(app.indexOf('const ACTIONS = {')), new RegExp(`\\n {4}${action},`), action);
    assert.match(app, /closest\?\.\('\.wish-drag'\)/, 'glisser une envie');
    assert.match(app, /findTarget: \(x, y\) => document\.elementFromPoint\(x, y\)\?\.closest\('\.itinerary-date-card'\)/);
});
