// Carnet en PDF (js/carnet-pdf.js) : contenu du document.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import { budgetReportHtml, tripBookHtml } from '../js/carnet-pdf.js';

const toDate = value => (/^\d{4}-\d\d-\d\d$/.test(value || '') ? new Date(`${value}T12:00:00`) : null);
const helpers = {
    esc: value => String(value ?? '').replace(/[&<>"']/g, sign => `&#${sign.charCodeAt(0)};`), safeUrl: url => (/^https:/.test(url || '') ? url : ''),
    toDate, sameDay: (a, b) => a.toDateString() === b.toDateString(), fullDate: value => `Jour ${value}`, clock: value => value || '', sortKey: value => value || '99:99',
    days: stage => stage.jours || [], step: () => 'environ 10 min à pied', category: value => value, total: list => ({ amount: list.reduce((sum, item) => sum + item.amount, 0), currency: 'EUR' })
};
const trip = {
    tripTitle: 'Essai <b>', tripStart: '2027-05-01', tripEnd: '2027-05-03', budgetPeople: ['Léa', 'Nora'],
    programme: [
        { id: 1, ville: 'Lisbonne', hotel: 'Hôtel Alfama', jours: ['2027-05-01', '2027-05-02'], activites: [
            { id: 1, date: '2027-05-01', heure: '15:00', texte: 'Tram', lien: 'https://maps.test/a' }, { id: 2, date: '2027-05-01', heure: '10:00', heureFin: '11:30', texte: 'Musée', lien: 'javascript:alert(1)' },
            { id: 3, date: '2027-05-09', heure: '', texte: 'Oubliée' }] },
        { id: 2, ville: 'Porto', jours: ['2027-05-02', '2027-05-03'], activites: [] }],
    vols: [{ type: 'Aller', date: '2027-05-01', depTime: '07:00', depCity: 'Paris', dep: 'CDG', arrCity: 'Lisbonne', arr: 'LIS', num1: 'ZZ1', pnr: 'SECRET-VOL', seats: '24A' }],
    transports: [{ type: 'Train', date: '2027-05-02', depTime: '09:00', train: 'Location SECRET-LOC', depPlatform: '—', depStation: 'Santa Apolónia', arrStation: 'Campanhã', seat: 'SECRET-PLACE', notes: 'SECRET-NOTE' }],
    billets: [{ nom: 'Dîner', date: '2027-05-01', heure: '20:00', statut: 'a-reserver', reference: 'SECRET-REF', notes: 'SECRET-TABLE', lien: 'https://billet.test/SECRET-LIEN' }, { nom: 'Annulé', date: '2027-05-01', statut: 'annule' }],
    infos: [{ titre: 'Wi-Fi', desc: 'SECRET-CODE' }], checklist: [{ texte: 'Passeport', categorie: 'Papiers', checked: true }], checklistsJour: { 1: [{ texte: 'Carte de tram', checked: false }] },
    budget: [{ nom: 'Hôtel', amount: 80, currency: 'EUR', paid: true }]
};
const all = { travel: true, bookings: true, infos: true, checklist: true, budget: true };
const book = (show = all, options = {}) => tripBookHtml(trip, { show, today: new Date(2027, 3, 1), ...options }, helpers);
const texts = html => html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');

test('une journée : activités, vol et réservation dans l’ordre des heures, rien de perdu ni de répété', () => {
    const planning = texts(book()).split('Vols et trajets')[0];
    const order = ['07:00', 'Paris (CDG) → Lisbonne (LIS) · ZZ1', '10:00', 'Musée', 'environ 10 min à pied', '15:00', 'Tram', '20:00', 'Dîner · à réserver'].map(text => planning.indexOf(text));
    assert.ok(order.every((place, index) => place > 0 && (!index || place > order[index - 1])), String(order));
    assert.equal(planning.split('Santa Apolónia').length, 2, 'jour partagé par deux étapes : le train une seule fois');
    assert.match(planning, /Sans journée\|.*Oubliée/, 'activité sans journée : montrée quand même');
    assert.doesNotMatch(book(), /Annulé/);
    assert.match(planning, /Musée \(jusqu’à 11:30\)/);
});

test('souvenirs : chacun une seule fois, dans sa journée ou à part ; jamais sans le demander, jamais avec les informations masquées', () => {
    const withMemories = { ...trip, souvenirs: [{ id: 1, date: '2027-05-02', texte: 'SOUVENIR-A <i>' }, { id: 2, date: '2027-05-20', texte: 'SOUVENIR-B' }] };
    const html = (show, options = {}) => tripBookHtml(withMemories, { show: { ...all, ...show }, today: new Date(2027, 3, 1), ...options }, helpers);
    const shown = html({ memories: true });
    assert.deepEqual(['SOUVENIR-A', 'SOUVENIR-B'].map(text => shown.split(text).length), [2, 2], 'journée partagée par deux étapes : une seule fois');
    assert.ok(!shown.includes('<i>') && /Autres souvenirs[\s\S]*SOUVENIR-B/.test(shown));
    assert.doesNotMatch(html({}) + html({ memories: true }, { isPrivate: true }), /SOUVENIR/);
});

test('informations privées masquées : aucune ne reste, nulle part', () => {
    assert.equal(new Set(book().match(/SECRET-\w+/g)).size, 7);
    assert.doesNotMatch(book(), /quai/, '« — » : quai inconnu, rien d’écrit');
    const shared = book(all, { isPrivate: true });
    assert.doesNotMatch(shared, /SECRET|24A|Wi-Fi/);
    assert.match(shared, /Hôtel Alfama/);
});

test('le lien d’un billet n’est jamais écrit : il peut ouvrir le billet', () => {
    assert.doesNotMatch(book(), /SECRET-LIEN/);
});

// Bilan du budget (20/12/2026) : chiffres de la page Budget, passés tels quels ; un taux manquant est dit, pas caché.
const summary = (extra = {}) => ({
    baseCurrency: 'EUR', total: 80, paid: 80, converted: [80], totalsByCategory: { Hébergement: 80 }, paidByPerson: { Léa: 80 }, sharedByPerson: { Léa: 40, Nora: 40 },
    settlements: [{ from: 'Nora', to: 'Léa', amount: 40 }], partialNote: '', splitNote: '', unpaidNote: '', isForeign: false, ...extra
});
const flat = html => texts(html).replace(/[\u00a0\u202f]/g, ' ');

test('carnet, rubrique Budget : résumé, catégories, soldes, qui doit quoi, détail', () => {
    const text = flat(tripBookHtml(trip, { show: all, summary: summary() }, helpers)).split('|Budget|')[1];
    for (const part of ['Total prévu|80,00 €', 'Reste à payer|0,00 €', 'Hébergement|80,00 €|100 %', 'Léa|80,00 €|40,00 €|+40,00 €', 'Nora|0,00 €|40,00 €|-40,00 €', 'Nora| doit |40,00 €| à |Léa', 'Hôtel|Autre · payé|80,00 €'])
        assert.ok(text.includes(part), part);
    assert.doesNotMatch(tripBookHtml(trip, { show: { ...all, budget: false }, summary: summary() }, helpers), /Total prévu/);
    assert.doesNotMatch(tripBookHtml(trip, { show: all }, helpers), /Total prévu/, 'sans chiffres de la page : rien d’inventé');
});

test('taux manquant : total partiel et remboursements à recalculer, jamais une dette affirmée', () => {
    const html = tripBookHtml({ ...trip, budget: [...trip.budget, { nom: 'Musée', amount: 4000, currency: 'JPY', paid: true }] }, { show: all, summary: summary({ converted: [80, null],
        partialNote: '1 dépense en ¥ n’est pas comptée (taux indisponible)', splitNote: '1 dépense payée en ¥ n’est pas convertie (taux indisponible)' }) }, helpers);
    assert.match(html, /class="book-warning">Total partiel : 1 dépense en ¥/);
    assert.match(html, /class="book-warning">Remboursements à recalculer/);
    assert.doesNotMatch(html, /book-debts|Solde/);
    assert.match(flat(html), /Musée\|Autre · payé\|4 000 JPY \(taux indisponible\)|Musée\|Autre · payé\|4 000 ¥ \(taux indisponible\)/);
});

test('« Bilan en PDF » : le budget seul, avec couverture et pied de page, texte échappé', () => {
    const html = budgetReportHtml({ ...trip, budget: [{ nom: '<img>', amount: 80, currency: 'EUR', paid: true, payeurs: ['Léa'] }] }, { summary: summary(), isExample: true, today: new Date(2027, 3, 1) }, helpers);
    assert.match(html, /GetReady · Bilan du budget/);
    assert.match(html, /Voyage d’exemple/);
    assert.doesNotMatch(html, /Planning|Vols et trajets|SECRET/);
    assert.match(html, /&#60;img&#62;/);
    assert.match(flat(html), /payé · par Léa/);
    assert.match(html, /ne se met pas à jour : refais-le après une nouvelle dépense/);
    const alone = flat(budgetReportHtml({ ...trip, budgetPeople: ['Léa'] }, { summary: summary({ settlements: [] }) }, helpers));
    assert.match(alone, /deux participants/);
});

test('rubriques décochées : absentes aussi du planning', () => {
    const html = book({});
    for (const word of ['ZZ1', 'Santa Apolónia', 'Dîner', 'Wi-Fi', 'Passeport', '80,00', 'Réservations']) assert.ok(!html.includes(word), word);
    assert.match(html, /Tram/);
});

test('un titre reste avec la suite : jamais seul en bas de page', () => {
    const html = book();
    assert.equal(html.match(/<h2>/g).length, html.match(/<div class="book-keep"><h2>/g).length);
    assert.match(html, /<div class="book-keep"><h3>Porto<\/h3><div class="book-day">/);
    assert.doesNotMatch(html, /undefined|\[object/);
});

test('texte échappé, liens sûrs, exemple annoncé', () => {
    const html = book(all, { isExample: true });
    assert.ok(html.includes('Essai &#60;b&#62;') && !html.includes('javascript:'));
    assert.match(html, /<a href="https:\/\/maps\.test\/a">Tram<\/a>/);
    assert.match(html, /toutes les informations sont inventées/);
    assert.doesNotMatch(book(), /inventées/);
    assert.match(tripBookHtml({}, { show: all }, helpers), /Pas encore d’étape/);
});

test('branché : trois boutons, fenêtre, impression seule, hors connexion', async () => {
    const [app, page, worker, css] = await Promise.all(['js/app.js', 'index.html', 'sw.js', 'css/epure-force.css'].map(name => readFile(new URL(`../${name}`, import.meta.url), 'utf8')));
    assert.equal(page.match(/data-action="openTripBook"/g).length, 3, 'Itinéraire, Carnet et Bilan');
    assert.match(app, /if \(modalId === 'modal-book'\) clearTripBook\(\);/);
    assert.match(worker, /'\.\/js\/carnet-pdf\.js\?v=\d+'/);
    assert.match(css, /\.has-trip-book::before, \.has-trip-book::after \{ content: none !important;/, 'appli installée : rien par-dessus le titre');
    assert.match(css, /@media print \{[\s\S]*\.has-trip-book > :not\(#trip-book\) \{ display: none !important; \}/);
    // Bilan seul : page Budget et bilan du voyage, retiré après l'impression, titre = nom du fichier.
    assert.match(page, /data-action="createBudgetReport"><i class="fa-solid fa-file-pdf" aria-hidden="true"><\/i> Exporter le bilan en PDF/);
    assert.match(app, /actionAttrs\('createBudgetReport', \['review-export-status'\]\)/);
    assert.match(app, /addEventListener\('afterprint', \(\) => \{ if \(document\.getElementById\('trip-book'\) === book\) clearTripBook\(\); \}, \{ once: true \}\)/);
    assert.match(app, /document\.title = `Bilan - \$\{appData\.tripTitle/);
    assert.match(app, /\n    createBudgetReport,\n/);
});
