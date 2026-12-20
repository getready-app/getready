// Page « Mes séjours » (js/mes-sejours.js) : groupes, prochaine chose à faire, copie.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { copyTitle, copyTrip, groupTrips, nextThing, tripMoment } from '../js/mes-sejours.js';

const TODAY = '2026-12-20';
const trip = (title, tripStart = '', tripEnd = '', more = {}) => ({ title, tripStart, tripEnd, ...more });

test('en cours, à venir, passé : premier et dernier jour compris', () => {
    const at = (start, end) => { const { group, when } = tripMoment(trip('', start, end), TODAY); return [group, when]; };
    assert.deepEqual(at('2026-12-20', '2026-12-22'), ['current', 'Jour 1 sur 3']);
    assert.deepEqual(at('2026-12-18', '2026-12-20'), ['current', 'Jour 3 sur 3']);
    assert.deepEqual(at('2026-12-21', '2026-12-22'), ['upcoming', 'Demain']);
    assert.deepEqual(at('2027-01-19', '2027-01-25'), ['upcoming', 'Dans 30 jours']);
    assert.deepEqual(at('2026-08-31', '2026-12-19'), ['past', 'Terminé']);
    for (const dates of [['', ''], ['2027-01-01', ''], ['bientôt', 'plus tard']]) assert.deepEqual(at(...dates), ['upcoming', 'Dates à définir']);
});

test('ordre : le plus proche d’abord, sans dates à la fin, le passé le plus récent d’abord, archivés à part', () => {
    const groups = groupTrips([trip('Sans dates'), trip('Loin', '2027-06-01', '2027-06-02'), trip('Vieux', '2020-01-01', '2020-01-02'), trip('Rangé', '2027-01-01', '2027-01-02', { isArchived: true }),
        trip('Bientôt', '2026-12-25', '2026-12-26'), trip('Récent', '2026-10-01', '2026-10-02')], TODAY);
    assert.deepEqual(groups.map(group => [group.key, group.items.map(item => item.trip.title)]), [['upcoming', ['Bientôt', 'Loin', 'Sans dates']], ['past', ['Récent', 'Vieux']], ['archived', ['Rangé']]]);
    assert.deepEqual(groupTrips([], TODAY), []);
});

const source = {
    tripTitle: 'Japon', tripStart: '2026-08-31', tripEnd: '2026-09-14', tripType: 'Vacances', tripGroup: 'Amis', budgetCurrency: 'JPY', budgetPeople: ['Léa'], archivedBy: { x: true },
    programme: [{ id: 1, ville: 'Osaka', hotel: 'SECRET hôtel', maps: 'lien', position: '1,2', dateStart: '31 août', dateEnd: '2 sept.', jours: ['31 août'], activites: [{ id: 9, texte: 'SECRET activité' }] }, { id: 2, ville: '' }],
    checklist: [{ id: 3, categorie: 'AUTRE', texte: 'Passeport', checked: true }], checklistsJour: { 1: [{ id: 4, texte: 'Carte de métro', checked: true }] },
    vols: [{ pnr: 'SECRET' }], billets: [{ nom: 'SECRET musée', statut: 'a-reserver' }], budget: [{ nom: 'SECRET' }], infos: [{ desc: 'SECRET' }], transports: [{ notes: 'SECRET' }],
    preferences: { background: 'tokyo', autre: 1 }, budgetLimits: { currency: 'JPY', total: 5 }
};
const copy = choices => { let id = 100; return copyTrip(source, { title: 'Nouveau', ...choices }, () => ++id); };

test('copie : seulement ce qui est demandé, jamais de date, de réservation ni d’information privée', () => {
    const before = JSON.stringify(source);
    const all = copy({ withTasks: true, withStages: true, withPeople: true, withLimits: true });
    assert.doesNotMatch(JSON.stringify(all), /SECRET|août|sept|archivedBy/);
    assert.deepEqual([all.tripTitle, all.tripStart, all.tripEnd, all.budgetPeople, all.budgetCurrency], ['Nouveau', '', '', ['Léa'], 'JPY']);
    assert.deepEqual(all.programme, [{ id: all.programme[0].id, ville: 'Osaka', hotel: '', maps: 'lien', position: '1,2', dateStart: '', dateEnd: '', jours: [], activites: [] }]);
    assert.ok([...all.checklist, ...all.checklistsJour[all.programme[0].id]].every(item => item.checked === false && item.id > 100), 'tout est à refaire, avec de nouveaux identifiants');
    assert.deepEqual(all.preferences, { background: 'tokyo' });
    all.budgetLimits.total = 9;
    assert.equal(JSON.stringify(source), before, 'l’original ne change pas');
});

test('copie sans les villes : leurs préparatifs rejoignent la liste ; copie minimale', () => {
    assert.deepEqual(copy({ withTasks: true }).checklist.map(item => item.texte), ['Passeport', 'Carte de métro']);
    const bare = copy({});
    assert.deepEqual([bare.programme, bare.checklist, bare.checklistsJour, bare.budgetPeople, 'budgetLimits' in bare], [[], [], {}, [], false]);
    assert.equal(copyTrip({}, { title: ' ' }, () => 1).tripTitle, 'Copie de Mon séjour');
    assert.ok(copyTitle('x'.repeat(200)).length <= 80);
});

test('prochaine chose à faire : réservation, puis préparatif, puis rien', () => {
    assert.equal(nextThing(source), 'Réserver : SECRET musée');
    assert.equal(nextThing({ checklist: [{ texte: 'A', checked: true }, { texte: 'B' }] }), 'B');
    assert.equal(nextThing({}), '');
});

test('branché : menu, Réglages, fenêtre « Changer de séjour », hors connexion', async () => {
    const [page, worker] = await Promise.all(['index.html', 'sw.js'].map(name => readFile(new URL(`../${name}`, import.meta.url), 'utf8')));
    assert.match(page, /class="nav-item" data-tab="sejours"/);
    assert.equal(page.match(/data-action="showTripsPage"/g).length, 2);
    assert.match(worker, /'\.\/js\/mes-sejours\.js\?v=\d+'/);
});

test('archiver : relu et réécrit en une opération ; une relecture périmée de la liste ne l’annule pas à l’écran', async () => {
    const sync = await readFile(new URL('../js/firebase-sync.js', import.meta.url), 'utf8');
    const actions = sync.slice(sync.indexOf('window.getReadyTrips = {'), sync.indexOf('async function loadMemberships('));
    const part = (from, to) => actions.slice(actions.indexOf(from), actions.indexOf(to));
    assert.match(part('async setArchived(', '// opened :'), /runTransaction\([\s\S]*transaction\.get\(ref\)[\s\S]*if \(!saved\?\.data\) return false;[\s\S]*transaction\.set\(ref,/);
    assert.match(part('async refresh(', '// Séjour qui n'), /const changesBefore = tripListChanges;[\s\S]*tripListChanges !== changesBefore/);
    assert.doesNotMatch(part('async duplicate(', 'return writeNewTrip('), /\.set\(|runTransaction|setDoc/, 'l’original n’est jamais écrit');
});
