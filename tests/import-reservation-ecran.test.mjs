// Fenêtre « Coller un e-mail de réservation » (22/12/2026) : entrée dans « Ajouter », fenêtre, formulaires préremplis,
// texte collé effacé, rien d'enregistré sans « Enregistrer », lecteurs exclus, page de confidentialité à jour.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const [app, html, vie] = await Promise.all(['js/app.js', 'index.html', 'confidentialite.html'].map(path => readFile(new URL(path, root), 'utf8')));
const fonction = nom => app.slice(app.indexOf(`function ${nom}(`), app.indexOf('\n}\n', app.indexOf(`function ${nom}(`)) + 2);

test('entrée dans « Que veux-tu ajouter ? » et fenêtre : texte, « Lire l’e-mail », résultat annoncé, type modifiable', () => {
    assert.match(html, /data-action="quickAdd" data-action-args='\["import"\]'[\s\S]*?<strong>Coller un e-mail de réservation<\/strong>/);
    assert.match(app, /import: \{ tab: null, open: \(\) => openImportReservation\(\) \}/);
    assert.match(html, /id="modal-import" role="dialog" aria-modal="true" aria-labelledby="import-heading" aria-describedby="import-hint"/);
    assert.match(html, /rien n’est envoyé ni gardé/);
    assert.match(html, /<textarea id="import-texte"[^>]*autocomplete="off"[^>]*spellcheck="false"/);
    assert.match(html, /id="import-result" role="status" aria-live="polite"/);
    assert.match(html, /<select id="import-type" data-action="choisirTypeImport" data-action-event="change" data-action-value>/);
    assert.match(html, /id="import-open" data-action="ouvrirImportReservation" disabled>Ouvrir le formulaire</);
});

test('ouverture : le bon formulaire, prérempli, texte collé effacé, rien enregistré, rappel en haut du formulaire', () => {
    const ouvrir = fonction('ouvrirImportReservation');
    assert.match(ouvrir, /document\.getElementById\('import-texte'\)\.value = '';/, 'le texte collé est effacé');
    assert.doesNotMatch(ouvrir, /save(?:Vol|Transport|Billet)\(|saveData|persist/, 'rien n’est enregistré sans « Enregistrer »');
    assert.match(ouvrir, /form\.open\(\)/);
    assert.match(ouvrir, /showImportNote\(modal, lecture\)/);
    for (const [type, modal] of [['vol', 'modal-vol'], ['train', 'modal-transport'], ['hebergement', 'modal-billet']]) {
        assert.match(app, new RegExp(`${type}: \\{ tab: 'infos', notebook: '\\w+', modal: '${modal}'`), type);
    }
    assert.match(app, /IMPORT_FORMS\.billet = IMPORT_FORMS\.hebergement;/);
    for (const nom of ['openAddVolModal', 'openAddTransportModal', 'openAddBilletModal', 'openEditVolModal', 'openEditTransportModal', 'openEditBilletModal']) {
        assert.match(fonction(nom), /hideImportNote\(document\.getElementById\('modal-\w+'\)\);/, `${nom} retire le rappel`);
    }
});

test('chaque champ prérempli existe dans la page ; lecteurs exclus ; confidentialité expliquée', () => {
    const bloc = app.slice(app.indexOf('const IMPORT_FORMS = {'), app.indexOf('IMPORT_FORMS.billet'));
    const ids = [...bloc.matchAll(/: '((?:vol|transport|billet)-[a-z0-9-]+)'/g)].map(m => m[1]);
    assert.ok(ids.length >= 30, `${ids.length} champs`);
    for (const id of ids) assert.match(html, new RegExp(`id="${id}"`), id);
    const lecture = app.slice(app.indexOf('const READ_ONLY_ACTIONS'), app.indexOf(']);', app.indexOf('const READ_ONLY_ACTIONS')));
    for (const action of ['lireEmailReservation', 'choisirTypeImport', 'ouvrirImportReservation', 'quickAdd']) assert.doesNotMatch(lecture, new RegExp(`'${action}'`));
    assert.match(vie, /<h3>Les e-mails de réservation collés<\/h3>\s*<p>[^<]*lu sur ton appareil : rien n’est envoyé/);
});
