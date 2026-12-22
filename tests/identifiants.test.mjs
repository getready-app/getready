// F5 : deux ajouts à la même milliseconde (deux personnes, ou un double appui) recevaient le même identifiant.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const app = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const start = app.indexOf('let lastItemId = 0;');
const code = app.slice(start, app.indexOf('\n}\n', start) + 3);
// const et let ne sortent pas du contexte : la fonction est rendue par l'évaluation.
const device = (now, random = Math.random) => vm.runInNewContext(`${code}; newItemId`, { Date: { now }, Math: Object.assign(Object.create(Math), { random, max: Math.max, floor: Math.floor }) });
const NOW = Date.UTC(2026, 11, 20);

test('même milliseconde, même appareil : identifiants toujours différents et croissants, même si l’horloge recule', () => {
    let now = NOW;
    const newItemId = device(() => now);
    const ids = Array.from({ length: 5000 }, (_, index) => { if (index === 2500) now -= 3600000; return newItemId(); });
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.every((id, index) => index === 0 || id > ids[index - 1]));
});

test('nombre exact, relu tel quel par les formulaires, et plus grand que tous les anciens identifiants', () => {
    for (const now of [NOW, Date.UTC(2200, 0, 1)]) {
        const id = device(() => now, () => 0.999)();
        assert.ok(Number.isSafeInteger(id) && id > now + 1000);
        assert.equal(parseInt(String(id)), id);
        assert.equal(JSON.parse(JSON.stringify({ id })).id, id);
    }
});

test('deux appareils à la même milliseconde : le hasard les distingue', () => {
    assert.notEqual(device(() => NOW, () => 0.1)(), device(() => NOW, () => 0.7)());
});

test('tout nouvel élément passe par newItemId', () => {
    assert.doesNotMatch(app, /\bid(?::| =)[^;\n]*Date\.now\(\)/);
    assert.ok((app.match(/newItemId\(\)/g) || []).length >= 12);
});
