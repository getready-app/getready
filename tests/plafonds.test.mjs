// Plafonds du budget (js/plafonds.js).
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import { alertText, categoriesOverTotal, cleanLimits, convertLimits, LIMIT_CATEGORIES, limitAlerts, limitRows, limitText } from '../js/plafonds.js';

const read = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8');
const money = value => `${value} €`;
const row = (spent, limit) => limitRows({ total: limit }, spent, {})[0];

test('trois états : tranquille, bientôt atteint, dépassé ; le pourcentage ne ment jamais', () => {
    assert.deepEqual([row(0, 100), row(79.99, 100), row(80, 100), row(99.99, 100), row(100, 100), row(100.01, 100), row(250, 100)].map(item => [item.state, item.percent]),
        [['ok', 0], ['ok', 79], ['near', 80], ['near', 99], ['near', 100], ['over', 101], ['over', 250]]);
    assert.equal(limitText(row(60, 100), money), 'reste 40 €');
    assert.equal(limitText(row(100, 100), money), 'plafond atteint');
    assert.equal(limitText(row(120.5, 100), money), 'dépassé de 20.5 €');
    assert.equal(row(0.1 + 0.2, 0.3).left, 0, 'sans erreur d’arrondi');
});

test('séjour entier puis catégories ; les dépassements d’abord dans les alertes', () => {
    const rows = limitRows({ total: 1000, categories: { Nourriture: 300, Transport: 200, Shopping: 50 } }, 850, { Nourriture: 320, Transport: 100 });
    assert.deepEqual(rows.map(item => [item.name, item.state]), [['', 'near'], ['Transport', 'ok'], ['Nourriture', 'over'], ['Shopping', 'ok']]);
    assert.deepEqual(limitAlerts(rows).map(item => alertText(item, money)), ['Nourriture : dépassé de 20 €', 'Tout le séjour : reste 150 €']);
    assert.deepEqual(limitRows(null, 10, {}), []);
});

test('rien de rempli : rien d’enregistré ; valeurs fausses écartées', () => {
    assert.equal(cleanLimits({ total: null, categories: { Nourriture: null } }, 'EUR'), null);
    assert.equal(cleanLimits({ total: 0, categories: { Nourriture: -5, Transport: NaN, Pirate: 10 } }, 'EUR'), null);
    assert.deepEqual(cleanLimits({ total: 1500.005, categories: { Nourriture: 300 } }, 'EUR'), { currency: 'EUR', total: 1500.01, categories: { Nourriture: 300 } });
    assert.deepEqual(cleanLimits({ total: 10 }, 'JPY'), { currency: 'JPY', total: 10 });
});

test('autre devise : convertis ensemble, ou pas du tout si le taux manque', () => {
    const convert = (amount, from, to) => (from === to ? amount : from === 'EUR' && to === 'USD' ? amount * 2 : null);
    const limits = { currency: 'EUR', total: 100, categories: { Nourriture: 30 } };
    assert.deepEqual(convertLimits(limits, 'USD', convert), { currency: 'USD', total: 200, categories: { Nourriture: 60 } });
    assert.equal(convertLimits(limits, 'JPY', convert), null);
    assert.equal(convertLimits(undefined, 'EUR', convert), null);
    assert.deepEqual(limits, { currency: 'EUR', total: 100, categories: { Nourriture: 30 } }, 'l’original ne change pas');
});

test('catégories au-dessus du séjour entier : signalé', () => {
    assert.equal(categoriesOverTotal({ total: 100, categories: { Nourriture: 80, Transport: 40 } }), 120);
    assert.equal(categoriesOverTotal({ total: 120, categories: { Nourriture: 80, Transport: 40 } }), 0);
    assert.equal(categoriesOverTotal({ total: null, categories: { Nourriture: 80 } }), 0);
});

test('mêmes catégories que les dépenses ; un séjour avec un plafond n’est pas vide', async () => {
    const [app, page, worker] = await Promise.all(['js/app.js', 'index.html', 'sw.js'].map(read));
    const select = page.slice(page.indexOf('<select id="bud-cat">')).split('</select>')[0];
    assert.deepEqual([...select.matchAll(/value="([^"]+)"/g)].map(match => match[1].replace('&amp;', '&')), LIMIT_CATEGORIES);
    assert.match(app.slice(app.indexOf('function isBlankTrip(')).split('\n}\n')[0], /!data\?\.budgetLimits/);
    assert.match(worker, /'\.\/js\/plafonds\.js\?v=\d+'/);
});
