// Profil (js/profil.js) : sur l'appareil, un par compte, propre, et utilisé dans les nouveaux séjours.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { cleanProfile, profileKey, readProfile, writeProfile } from '../js/profil.js';
import { buildNewTrip } from '../js/nouveau-sejour.js';

const EMPTY = { prenom: '', ville: '', devise: 'EUR' };
function withStorage(work, overrides = {}) {
    const items = new Map();
    const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, value), removeItem: key => items.delete(key), ...overrides } });
    try { work(items); } finally {
        if (before) Object.defineProperty(globalThis, 'localStorage', before);
        else delete globalThis.localStorage;
    }
}

test('enregistré par compte, relu, et effacé quand tout est vide', () => withStorage(items => {
    assert.equal(writeProfile('a', { prenom: '  Marie   Anne ', devise: 'CHF', ville: ' Lyon ' }), true);
    assert.deepEqual(readProfile('a'), { prenom: 'Marie Anne', ville: 'Lyon', devise: 'CHF' });
    assert.deepEqual(readProfile('b'), EMPTY, 'jamais le profil d’un autre compte');
    writeProfile('a', EMPTY);
    assert.equal(items.size, 0);
    assert.equal(writeProfile('', { prenom: 'Léa' }), false, 'sans compte : rien');
}));

test('valeurs abîmées ou stockage refusé : profil vide, sans plantage', () => {
    for (const value of [null, undefined, 'x', { devise: 'euro', prenom: 5 }, { devise: '<b>' }]) assert.equal(cleanProfile(value).devise, 'EUR');
    assert.equal(cleanProfile({ prenom: 'x'.repeat(99), ville: 'y'.repeat(99) }).prenom.length, 40);
    withStorage(items => { items.set(profileKey('a'), '{abîmé'); assert.deepEqual(readProfile('a'), EMPTY); });
    const refuse = () => { throw new Error('refusé'); };
    withStorage(() => { assert.deepEqual(readProfile('a'), EMPTY); assert.equal(writeProfile('a', { prenom: 'Léa' }), false); }, { getItem: refuse, setItem: refuse });
});

test('nouveau séjour : devise du profil, aussi pour les dépenses d’un modèle ; en euros, rien ne change', () => {
    let id = 0;
    const helpers = { newId: () => ++id, storedDate: value => value, datesBetween: () => [] };
    const base = { title: 'Essai', start: '', end: '', stops: [], type: 'Vacances', group: 'Amis', people: [], tasks: [], expenses: [{ nom: 'Trajet', categorie: 'Transport' }] };
    const swiss = buildNewTrip({ ...base, currency: 'CHF' }, helpers);
    assert.deepEqual([swiss.budgetCurrency, swiss.budget[0].currency], ['CHF', 'CHF']);
    const euro = buildNewTrip(base, helpers);
    assert.ok(!('budgetCurrency' in euro) && euro.budget[0].currency === 'EUR');
});

test('effacé avec le compte et à la déconnexion demandée ; jamais envoyé ; dit dans la page de confidentialité', async () => {
    const [sync, html, worker, privacy, source] = await Promise.all(['js/firebase-sync.js', 'index.html', 'sw.js', 'confidentialite.html', 'js/profil.js'].map(path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')));
    const owner = encodeURIComponent('iF4abc');
    assert.ok(profileKey('iF4abc').startsWith('getready_') && profileKey('iF4abc').split('_').includes(owner), 'règle de « Supprimer mon compte »');
    assert.match(sync, /key\?\.startsWith\('getready_'\) && key\.split\('_'\)\.includes\(owner\)/);
    const signOut = sync.slice(sync.indexOf("title: 'Se déconnecter ?'"));
    assert.ok(signOut.indexOf('if (!answer.checked) return;') < signOut.indexOf('getready_profile_'), 'seulement si la case est cochée');
    assert.doesNotMatch(source, /fetch\(|setDoc|firestore/i);
    for (const name of ['prenom', 'ville', 'devise']) assert.ok(html.includes(`id="profile-${name}"`) && html.includes(`for="profile-${name}"`), name);
    assert.match(worker, /'\.\/js\/profil\.js\?v=\d+'/);
    assert.match(privacy, /ton profil \(prénom, devise, ville de départ\)/);
});
