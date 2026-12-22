// Infos pratiques par pays (js/pays.js). Les numéros d'urgence sont figés ici : en changer un oblige à revérifier deux sources officielles.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import { CHECKED, COUNTRIES, countriesOf, countryNames, countrySources, countryTimes, isOutdated, offsetLabel, plugText, tripCountries, zoneOffset } from '../js/pays.js';

// Relevé du 20/12/2026, chaque numéro trouvé chez au moins deux gouvernements (Royaume-Uni, Canada, France).
const NUMBERS = { DE: '110 112', BE: '112 101', CA: '911', KR: '112 119', EG: '122 123 180 126', AE: '999 998 997', ES: '112', US: '911', FR: '112 17', GR: '112', ID: '110', IE: '112 999', IS: '112', IT: '112', JP: '110 119',
    MA: '190 150', MX: '911', NL: '112', PT: '112', GB: '999', CH: '112 117 144 118', TH: '191 1669 199 1155', TN: '197 190 198', TR: '112', VN: '113 115 114' };

test('numéros d’urgence : exactement ceux relevés et recoupés', () => {
    assert.deepEqual(Object.fromEntries(Object.entries(COUNTRIES).map(([code, { emergency }]) => [code, emergency.map(([, number]) => number).join(' ')])), NUMBERS);
    assert.match(COUNTRIES.ID.note, /pas d’accord/, 'numéro non confirmé : dit, jamais inventé');
});

test('chaque fiche : deux sources officielles au moins, fuseaux et monnaie connus, adresses sûres', () => {
    const names = new Intl.DisplayNames('fr', { type: 'currency' });
    for (const [code, country] of Object.entries(COUNTRIES)) {
        const official = countrySources(country).filter(([, url]) => /^https:\/\/(?:www\.gov\.uk|voyage\.gc\.ca|www\.diplomatie\.gouv\.fr)\//.test(url));
        assert.ok(official.length >= 2, code);
        assert.ok(countrySources(country).every(([label, url]) => label && url.startsWith('https://')), code);
        assert.notEqual(names.of(country.currency), country.currency, code);
        assert.doesNotThrow(() => countryTimes(code, new Date(), new Date(), 0), code);
        assert.match(country.plugs, /^[A-O](?: [A-O])*$/, code);
        assert.ok(country.emergency.every(([label, number]) => label && /^\d{2,4}$/.test(number)), code);
    }
});

test('pays reconnus dans les étapes : ordre du voyage, sans piège', () => {
    assert.deepEqual(countriesOf(['Tōkyō', 'New York', 'La Haye', 'Kyoto, Japon', 'Fès', 'Abu Dhabi']), ['JP', 'US', 'NL', 'MA', 'AE']);
    assert.deepEqual(countriesOf(['Porto-Vecchio', 'Valence', 'Romerée', 'Saint-Malo', '', undefined, 'Baliros']), [], 'un nom voisin ne suffit pas');
    assert.deepEqual(tripCountries(undefined, ['Porto']), ['PT']);
    assert.deepEqual(tripCountries([], ['Porto']), [], 'un choix vide est gardé');
    assert.deepEqual(tripCountries(['XX', 'JP', 'JP', 'toString'], []), ['JP']);
    assert.equal(countryNames()[0].name, 'Allemagne');
});

test('décalage horaire : heure d’été comprise, demi-heures, plusieurs fuseaux', () => {
    const [winter, summer] = [new Date('2027-01-15T12:00:00Z'), new Date('2027-07-15T12:00:00Z')];
    assert.deepEqual([zoneOffset('Asia/Tokyo', winter), zoneOffset('Europe/Paris', winter), zoneOffset('Europe/Paris', summer), zoneOffset('America/New_York', winter)], [540, 60, 120, -300]);
    assert.deepEqual([offsetLabel(0), offsetLabel(480), offsetLabel(-330), offsetLabel(45)], ['même heure', '+8 h', '−5 h 30', '+45 min']);
    assert.deepEqual(countryTimes('JP', winter, summer, 120), [{ place: '', clock: '21:00', offset: '+7 h' }], 'heure affichée maintenant, décalage au départ');
    assert.ok(countryTimes('US', winter, winter, 60).length === 5 && countryTimes('US', winter, winter, 60).every(time => time.place));
});

test('prises, pourboire et date de vérification', () => {
    assert.match(plugText(COUNTRIES.JP), /^Types A et B, 100 V\. Prévois un adaptateur.*100-240 V/);
    assert.equal(plugText(COUNTRIES.ES), 'Types C et F, 230 V. Une fiche française convient.');
    assert.equal(plugText(COUNTRIES.GB), 'Type G, 230 V. Prévois un adaptateur pour une fiche française.');
    assert.match(plugText(COUNTRIES.IT), /ne va pas partout/);
    assert.match(plugText(COUNTRIES.CH), /Prévois un adaptateur/);
    assert.ok(Object.values(COUNTRIES).every(({ tip }) => !tip || (tip.length === 3 && tip[2].startsWith('https://'))));
    const year = 365 * 86400000;
    assert.deepEqual([isOutdated(new Date(`${CHECKED}T12:00:00`)), isOutdated(new Date(new Date(`${CHECKED}T12:00:00`).getTime() + year))], [false, true]);
});

test('branché : page, fenêtre, hors connexion, rien d’envoyé, appel seulement pendant le voyage', async () => {
    const [html, worker, source, app, icons] = await Promise.all(['index.html', 'sw.js', 'js/pays.js', 'js/app.js', 'vendor/fontawesome-free-6.4.0/css/all.min.css'].map(path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')));
    for (const id of ['countries-list', 'countries-open', 'modal-countries', 'countries-choice']) assert.ok(html.includes(`id="${id}"`), id);
    assert.match(worker, /'\.\/js\/pays\.js\?v=\d+'/);
    assert.doesNotMatch(source, /fetch\(/);
    assert.match(app, /const canCall = reviewNow\(\) === 'during';/);
    for (const icon of ['fa-earth-europe', 'fa-phone', 'fa-clock', 'fa-plug', 'fa-coins', 'fa-hand-holding-dollar']) assert.match(icons, new RegExp(`\\.${icon}\\b`), icon);
});
