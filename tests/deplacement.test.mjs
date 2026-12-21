// Déplacer une activité d'un jour à l'autre (js/deplacement.js).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { moveActivityTo } from '../js/deplacement.js';

const read = name => readFile(new URL(`../${name}`, import.meta.url), 'utf8');
const programme = () => [
    { id: 1, ville: 'Osaka', jours: ['18 déc.', '19 déc.'], activites: [{ id: 'a', date: '18 déc.', heure: '9h', texte: 'Musée', lien: 'x', position: '1,2' }, { id: 'b', date: '19 déc.', texte: 'Parc' }] },
    { id: 2, ville: 'Kyoto', jours: ['20 déc.'] }
];

test('autre journée de la même étape : seule la date change', () => {
    const stages = programme();
    assert.equal(moveActivityTo(stages, { fromStageId: '1', activityId: 'a', toStageId: 1, date: '19 déc.' }), true);
    assert.deepEqual(stages[0].activites[0], { id: 'a', date: '19 déc.', heure: '9h', texte: 'Musée', lien: 'x', position: '1,2' });
    assert.equal(stages[0].activites.length, 2);
});

test('journée d’une autre étape : l’activité change d’étape, sans copie ni perte', () => {
    const stages = programme();
    assert.equal(moveActivityTo(stages, { fromStageId: 1, activityId: 'a', toStageId: 2, date: '20 déc.' }), true);
    assert.deepEqual(stages[0].activites.map(item => item.id), ['b']);
    assert.deepEqual(stages[1].activites, [{ id: 'a', date: '20 déc.', heure: '9h', texte: 'Musée', lien: 'x', position: '1,2' }]);
});

test('même journée, journée retirée, activité ou étape supprimée : rien ne bouge', () => {
    for (const change of [{ date: '18 déc.' }, { date: '25 déc.' }, { activityId: 'z', date: '19 déc.' }, { toStageId: 9, date: '19 déc.' }, { fromStageId: 9, date: '19 déc.' }]) {
        const stages = programme();
        assert.equal(moveActivityTo(stages, { fromStageId: 1, activityId: 'a', toStageId: 1, ...change }), false);
        assert.deepEqual(stages, programme());
    }
});

test('la poignée marche aussi sans glisser, et le déplacement peut être annulé', async () => {
    const [app, page, worker, css] = await Promise.all(['js/app.js', 'index.html', 'sw.js', 'css/epure.css'].map(read));
    assert.match(app, /class="itinerary-activity-move" \$\{actionAttrs\('openMoveActivity', \[progId, activity\.id\]\)\} aria-label=/);
    assert.match(app, /deleteWithUndo\(`Déplacé au /);
    assert.match(page, /id="modal-move" role="dialog" aria-modal="true" aria-labelledby="move-activity-title"/);
    assert.match(worker, /'\.\/js\/deplacement\.js\?v=\d+'/);
    assert.match(css, /\.itinerary-activity-move \{[^}]*touch-action: none;/, 'sinon le doigt fait défiler la page');
});

test('barre des journées en bas pendant un glisser (petits écrans) : mêmes journées que les cartes, lâcher dessus suffit', async () => {
    const [drag, app, css] = await Promise.all(['js/deplacement.js', 'js/app.js', 'css/epure.css'].map(name => readFile(new URL(`../${name}`, import.meta.url), 'utf8')));
    // La journée sous le doigt : d'abord la barre, sinon la carte de la page ; au lâcher, la même règle.
    assert.match(drag, /const pick = \(px, py\) => document\.elementFromPoint\(px, py\)\?\.closest\('\.drop-bar-day'\) \|\| findTarget\(px, py\);/);
    assert.match(drag, /const dropped = ghost && pick\(up\.clientX, up\.clientY\);/);
    assert.match(drag, /bar\?\.remove\(\);/);
    assert.match(drag, /bar\.setAttribute\('aria-hidden', 'true'\);/);
    // Envie : toutes les journées ; activité : toutes sauf celle affichée (comme les cartes visées).
    assert.match(app, /dropDays: \(\) => dropBarDays\('\.itinerary-date-card:not\(\.is-selected\)'\),/);
    assert.match(app, /dropDays: \(\) => dropBarDays\('\.itinerary-date-card'\),/);
    // Au-dessus du menu du bas, journées assez grandes pour le doigt.
    assert.match(css, /\.drop-bar \{ position: fixed;[^}]*bottom: var\(--drop-bar-bottom, 16px\)/);
    assert.match(css, /\.drop-bar-day \{[^}]*min-width: 56px; min-height: 56px;/);
});
