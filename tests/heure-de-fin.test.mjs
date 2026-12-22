// Heure de fin facultative d'une activité : saisie, affichage, calendrier (js/app.js).
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const app = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const body = name => { const start = app.indexOf(`function ${name}(`); return app.slice(start, app.indexOf('\n}\n', start) + 2); };
const context = vm.createContext({ ITINERARY_TIME_ERROR: 'format' });
vm.runInContext(['timeToPickerValue', 'activityEndError', 'activityTimeLabel', 'setActivityEnd', 'calendarDurationBetween'].map(body).join('\n'), context);
const run = code => vm.runInContext(code, context);

test('fin vide acceptée, fin avant le début refusée, soirée après minuit acceptée', () => {
    for (const [start, end] of [['14:00', ''], ['14:00', '15:30'], ['9h', '10h30'], ['22:00', '01:00'], ['18:00', '06:00']]) assert.equal(run(`activityEndError('${start}', '${end}')`), '', `${start} ${end}`);
    for (const [start, end] of [['14:00', '13:00'], ['14:00', '14:00'], ['17:59', '01:00'], ['22:00', '07:00']]) assert.match(run(`activityEndError('${start}', '${end}')`), /après l’heure de début/, `${start} ${end}`);
    assert.equal(run(`activityEndError('14:00', 'demain')`), 'format');
});

test('sans heure de fin, aucun champ n’est ajouté au séjour', () => {
    assert.deepEqual(JSON.parse(run(`(() => { const a = { heure: '9h' }; setActivityEnd(a, ''); const b = { heure: '9h', heureFin: '10h' }; setActivityEnd(b, ''); const c = {}; setActivityEnd(c, '11h'); return JSON.stringify([a, b, c]); })()`)), [{ heure: '9h' }, { heure: '9h' }, { heureFin: '11h' }]);
    assert.equal(run(`activityTimeLabel({ heure: '09:30', heureFin: '11:00' })`), '09:30 – 11:00');
    assert.equal(run(`activityTimeLabel({ heure: '09:30' })`), '09:30');
});

test('calendrier : la vraie durée si la fin est connue, une heure sinon', () => {
    assert.equal(run(`calendarDurationBetween('22:00', '01:00')`), 'PT3H');
    assert.match(app, /duration: calendarDurationBetween\(timeToPickerValue\(activity\.heure\), timeToPickerValue\(activity\.heureFin\)\) \|\| 'PT1H'/);
});
