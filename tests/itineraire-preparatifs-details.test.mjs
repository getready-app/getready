// Petits défauts de l'itinéraire et des préparatifs (tour complet du 18/12/2026).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [app, html] = await Promise.all(['js/app.js', 'index.html'].map(read));
function body(name) {
    const start = app.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    return app.slice(start, app.indexOf('\n}\n', start) + 3);
}

test('heures écrites de plusieurs façons : triées comme des heures (T107)', () => {
    const key = vm.runInNewContext(`${body('timeSortKey')}timeSortKey`);
    const hours = ['17:30', '9h', '', '8:05', '12h15', '9h30', '930', '18', '7.45'];
    assert.deepEqual([...hours].sort((a, b) => key(a).localeCompare(key(b))), ['7.45', '8:05', '9h', '9h30', '930', '12h15', '17:30', '18', '']);
    assert.doesNotMatch(app, /String\(a\.heure \|\| ''\)\.localeCompare/);
});

test('supprimer la dernière journée d’une étape ne la fait pas revenir (T69), et l’étape propose d’en ajouter une (T44)', () => {
    const render = body('renderDestinationDayBar');
    assert.match(render, /if \(!Array\.isArray\(prog\.jours\) && prog\.dateStart && prog\.dateEnd\)/);
    assert.match(render, /Aucune journée pour cette étape[\s\S]*Ajouter une journée/);
});

test('toucher le jour déjà affiché ne redessine rien ; la carte change de titre avec l’activité (T72, T73)', () => {
    const drawn = [];
    const context = vm.createContext({ selectedItineraryProgrammeId: 1, selectedItineraryDayByProgramme: { 1: '18 janv.' }, editingDay: null, renderDestinationDayBar: id => drawn.push(id) });
    vm.runInContext(body('selectItineraryDay'), context);
    vm.runInContext("selectItineraryDay(1, '18 janv.')", context);
    assert.deepEqual(drawn, []);
    vm.runInContext("selectItineraryDay(1, '19 janv.')", context);
    assert.deepEqual(drawn, [1]);
    vm.runInContext("editingDay = '1|19 janv.'; selectItineraryDay(1, '19 janv.')", context);
    assert.deepEqual(drawn, [1, 1], 'pendant une modification, on peut revenir à la journée');
    assert.match(body('focusItineraryMap'), /map\.title = `Carte : /);
});

test('anciennes catégories rapprochées à l’écran, sans changer ce qui est enregistré (T78)', () => {
    const start = app.indexOf('const CHECKLIST_CATEGORY_GROUPS');
    const context = vm.createContext({});
    vm.runInContext(app.slice(start, app.indexOf('function checklistTaskHtml(', start)), context);
    const group = value => vm.runInContext(`checklistCategoryGroup(${JSON.stringify(value)})`, context);
    assert.deepEqual(['ADMINISTRATIF', 'Vêtements', 'PAPIERS & RÉSERVATIONS', undefined, 'Photo'].map(group), ['PAPIERS & RÉSERVATIONS', 'BAGAGES & VÊTEMENTS', 'PAPIERS & RÉSERVATIONS', 'AUTRE', 'Photo']);
    assert.equal(vm.runInContext("checklistCategoryLabel('PAPIERS & RÉSERVATIONS')", context), 'Papiers & réservations');
    assert.doesNotMatch(body('renderGeneralChecklist'), /item\.categorie\s*=[^=]/);
});

test('un seul mot par chose : étape, préparatif ; exemples tous écrits « Ex. : » (T71, T79)', () => {
    assert.doesNotMatch(html, /Ajouter un itinéraire|Ajouter une destination|Nom de l'élément|Checklist du voyage|placeholder="Ex ?:/);
    assert.doesNotMatch(app, /Ajouter une destination|première ville|Checklist du voyage|éléments terminés|⚠️/);
});
