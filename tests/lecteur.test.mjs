// Rôle lecteur (règles n° 3) : l'appli ne laisse rien modifier, n'envoie rien, et l'organisateur choisit le rôle.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const lire = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8');
const [app, sync, html, css] = await Promise.all(['js/app.js', 'js/firebase-sync.js', 'index.html', 'css/epure.css'].map(lire));
const allowed = [...app.match(/const READ_ONLY_ACTIONS = new Set\(\[([\s\S]*?)\]\);/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
const actions = [...app.slice(app.indexOf('const ACTIONS = {'), app.indexOf('\n};', app.indexOf('const ACTIONS = {'))).matchAll(/^ {4}(\w+),/gm)].map(m => m[1]);

test('liste des actions permises : seulement des actions qui existent, aucune qui modifie le séjour', () => {
    assert.ok(allowed.length > 40);
    for (const name of allowed) assert.ok(actions.includes(name), `action inconnue : ${name}`);
    const modifying = ['saveVote', 'castVote', 'removeMyVote', 'deleteVote', 'sendComment', 'toggleCommentThumb', 'deleteComment', 'addWish',
        'deleteWish', 'openPlaceWish', 'toggleCheck', 'toggleCheckJour', 'deleteItem', 'saveBudget', 'toggleBudgetPaid', 'saveProgramme',
        'saveChecklist', 'saveTripDates', 'openEditTripModal', 'importTripBackup', 'restoreTripBeforeImport', 'undoLastDelete', 'quickAdd',
        'addPieces', 'removePiece', 'saveTravelDocument', 'saveMemory', 'addTripIdeas', 'saveBudgetLimits', 'saveCountryChoice', 'openMoveActivity',
        'chooseActivityDay', 'addActivityForDay', 'addChecklistInline', 'addBudgetPerson', 'setTravelBackground', 'setBudgetBaseCurrency', 'saveVol',
        'saveBillet', 'saveInfo', 'saveTransport', 'choosePlace', 'placeByHand'];
    for (const name of modifying) {
        assert.ok(actions.includes(name), `action attendue : ${name}`);
        assert.ok(!allowed.includes(name), `ne doit pas être permise : ${name}`);
    }
});

test('le contrôle est central : toute action hors liste est refusée, même une case à cocher', () => {
    const start = app.indexOf('function dispatchAction(event, control) {');
    const body = app.slice(start, app.indexOf('\n}\n', start));
    assert.match(body, /if \(isReadOnlyTrip && !READ_ONLY_ACTIONS\.has\(control\.dataset\.action\)\) \{[\s\S]*?control\.checked = !control\.checked;[\s\S]*?return;\n {4}\}/);
    assert.ok(body.indexOf('READ_ONLY_ACTIONS.has') < body.indexOf('handler(...args)'), 'avant d’appeler l’action');
    assert.match(app, /function requireEditor\(\) \{\n {4}if \(!isReadOnlyTrip\) return true;\n {4}showReadOnlyMessage\(\);\n {4}return false;\n\}/);
    // Glisser une activité ou une envie : jamais en lecture seule.
    assert.match(app, /function isTripReadOnly\(\) \{\n {4}return isReadOnlyTrip;\n\}/);
    assert.equal(app.match(/if \(!handle \|\| isTripReadOnly\(\)\) return;/g).length, 2);
    // La démo n'est jamais en lecture seule.
    assert.match(app, /const next = \(typeof READ_LINK_VIEW !== 'undefined' && READ_LINK_VIEW\) \|\| \(Boolean\(value\) && !DEMO_PREVIEW\);/);
});

test('ce qui sert à modifier est caché ; la bande « Lecture seule » existe', () => {
    assert.match(app, /body\.is-read-only :is\(\$\{blocked\}\):not\(input, select, textarea\) \{ display: none !important; \}/);
    assert.match(html, /<div class="read-only-note" id="read-only-note" role="status" hidden>/);
    assert.match(css, /body\.is-read-only :is\(\.wishlist-add, \.comments-add, \.budget-people-add-row, \.prep-day-add-row/);
});

test('un lecteur n’envoie jamais rien en ligne', () => {
    const start = sync.indexOf('window.saveToCloud = function (data) {');
    assert.match(sync.slice(start, start + 600), /if \(!context\) return;\n {4}if \(tripRole\(context\.ownerUid, context\.tripId\) === 'viewer'\) return;/);
});

test('rôle d’une fiche : « viewer » seulement s’il est écrit, sinon éditeur (anciennes fiches), organisateur pour soi', () => {
    const roleOf = vm.runInNewContext(`${sync.match(/const roleOf = [^\n]+/)[0]}; roleOf`);
    assert.equal(roleOf({ role: 'viewer' }, false), 'viewer');
    assert.equal(roleOf({ role: 'editor' }, false), 'editor');
    assert.equal(roleOf({}, false), 'editor');
    assert.equal(roleOf({ role: 'admin' }, false), 'editor');
    assert.equal(roleOf({ role: 'viewer' }, true), 'owner');
});

test('invitation : « lecteur » écrit seulement s’il est choisi (sinon accepté par les règles n° 2), et repris en rejoignant', () => {
    assert.match(sync, /\.\.\.\(isViewer \? \{ role: 'viewer' \} : \{\}\),/);
    assert.match(sync, /const role = invite\.role === 'viewer' \? 'viewer' : 'editor';/);
    assert.match(sync, /tripId,\n {16}role,\n {16}email: user\.email\.toLowerCase\(\),/);
    assert.match(sync, /id="cloud-invite-role-editor" value="editor" checked/);
});

test('changer un rôle : l’organisateur seulement, la fiche réécrite à l’identique sauf le rôle', () => {
    const start = sync.indexOf('async function changeMemberRole(');
    const body = sync.slice(start, sync.indexOf('\n}\n', start));
    assert.match(body, /context\.userUid !== context\.ownerUid \|\| memberUid === context\.ownerUid/);
    assert.match(body, /\['editor', 'viewer'\]\.includes\(nextRole\)/);
    assert.match(body, /firestoreSdk\.setDoc\(roleRef, \{ \.\.\.snapshot\.data\(\), role: nextRole \}\)/);
});

test('ranger un séjour : seule la marque et la date changent (ce qu’un lecteur a le droit d’écrire)', () => {
    assert.match(sync, /transaction\.set\(ref, \{\n {20}\.\.\.saved,\n {20}data: Object\.keys\(marks\)\.length \? \{ \.\.\.data, archivedBy: marks \} : data,\n {20}updatedAt: firestoreSdk\.serverTimestamp\(\)\n {16}\}\);/);
});

test('rôle gardé sur l’appareil pour le hors ligne, effacé avec le compte', () => {
    assert.match(sync, /const SIGN_OUT_KEYS = \[[^\]]*'getready_trip_role_'\];/);
    assert.match(sync, /const roleStorageKey = \(user, trip\) => `getready_trip_role_\$\{encodeURIComponent\(user\.uid\)\}_\$\{tripSuffix\(trip\)\}`;/);
    assert.match(sync, /\[\.\.\.SIGN_OUT_KEYS\.slice\(0, 3\), SIGN_OUT_KEYS\[4\]\]\.some/);
});
