// T12 (tour complet du 18/12/2026) : le panneau « Partager » ne disait pas quel séjour on partage ; on pouvait inviter
// quelqu'un au mauvais voyage. (L'ancien lien, lui, est effacé depuis T16 : tests/firebase-sync.test.mjs.)
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [appSource, syncSource] = await Promise.all(['js/app.js', 'js/firebase-sync.js'].map(read));
function body(name) {
    const start = appSource.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    return appSource.slice(start, appSource.indexOf('\n}\n', start) + 3);
}
function title(tripTitle, heading = { textContent: '' }) {
    vm.runInNewContext(`${body('renderShareTitle')}\nrenderShareTitle();`, { appData: { tripTitle }, document: { getElementById: () => heading } });
    return heading?.textContent.replaceAll('«\u00a0', '« ').replaceAll('\u00a0»', ' »');
}

test('le titre du partage nomme le séjour ouvert', () => {
    assert.equal(title('Hiver à Montréal'), 'Partager « Hiver à Montréal »');
    assert.equal(title('  Bretagne '), 'Partager « Bretagne »');
    assert.equal(title('<b>Rome</b>'), 'Partager « <b>Rome</b> »', 'texte brut, jamais du HTML');
});

test('le guillemet fermant ne reste jamais seul à la ligne : espaces insécables', () => {
    assert.ok(body('renderShareTitle').includes('«\\u00a0${name}\\u00a0»'));
});

test('séjour sans nom : titre général ; panneau pas encore créé : aucune erreur', () => {
    for (const name of ['Mon séjour', '', undefined]) assert.equal(title(name), 'Partager le séjour');
    assert.doesNotThrow(() => title('Rome', null));
});

test('le titre suit chaque enregistrement et chaque changement de séjour', () => {
    assert.match(body('renderNoTripState'), /renderShareTitle\(\);/);
    for (const name of ['saveToLocalStorage', 'refreshAllUI']) assert.match(body(name), /renderNoTripState\(\);/, name);
    assert.match(syncSource, /aria-labelledby', 'firebase-share-title'/);
});
