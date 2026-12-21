// Commentaires et 👍 (js/commentaires.js) : saisie, ordre, ses propres messages seulement, 👍 sans doublon, suivre l'idée.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { addComment, cleanComment, commentCount, commentsOf, COMMENT_MAX, removeComment, retarget, thumbId, timeLabel, toggleThumb, withoutTarget } from '../js/commentaires.js';

const lea = { auteur: 'Léa', voter: 'cle-lea' };
const yanis = { auteur: 'Yanis', voter: 'cle-yanis' };

test('saisie : espaces nettoyés, vide et trop long refusés', () => {
    assert.deepEqual(cleanComment('  Il   faut réserver '), { texte: 'Il faut réserver' });
    assert.equal(cleanComment(' ').error, 'Écris ton message.');
    assert.equal(cleanComment('x'.repeat(COMMENT_MAX + 1)).error, '300 caractères au plus.');
});

test('messages : de l’idée seulement, du plus ancien au plus récent, « à moi » marqué', () => {
    let items = addComment([], { id: 2, cible: 'envie:1', texte: 'Trop cher ?', ...yanis, at: '2027-01-02T10:00:00Z' });
    items = addComment(items, { id: 1, cible: 'envie:1', texte: 'Il faut réserver', ...lea, at: '2027-01-01T10:00:00Z' });
    items = addComment(items, { id: 3, cible: 'envie:9', texte: 'Autre idée', ...lea, at: '2027-01-01T09:00:00Z' });
    const { textes } = commentsOf(items, 'envie:1', 'cle-lea');
    assert.deepEqual(textes.map(item => [item.auteur, item.texte, item.isMine]), [['Léa', 'Il faut réserver', true], ['Yanis', 'Trop cher ?', false]]);
    assert.deepEqual(commentCount(items, 'envie:1'), { textes: 2, pouces: 0 });
    assert.equal(addComment([], { id: 4, cible: 'envie:1', texte: 'Sans nom', auteur: ' ', voter: 'x', at: '' })[0].auteur, 'Un membre');
});

test('supprimer : seulement ses propres messages', () => {
    const items = [addComment([], { id: 1, cible: 'envie:1', texte: 'A', ...lea, at: '' })[0], addComment([], { id: 2, cible: 'envie:1', texte: 'B', ...yanis, at: '' })[0]];
    assert.deepEqual(removeComment(items, 2, 'cle-lea').map(item => item.id), [1, 2], 'pas celui de Yanis');
    assert.deepEqual(removeComment(items, 1, 'cle-lea').map(item => item.id), [2]);
});

test('👍 : un par personne, l’enlever le retire, identifiant fixe (jamais de doublon en fusionnant)', () => {
    let items = toggleThumb([], { cible: 'vote:7', ...lea, at: 'T' });
    items = toggleThumb(items, { cible: 'vote:7', ...yanis, at: 'T' });
    const thumbs = commentsOf(items, 'vote:7', 'cle-lea');
    assert.equal(thumbs.pouces.length, 2);
    assert.equal(thumbs.mine, true);
    assert.deepEqual(thumbs.names, ['Léa', 'Yanis']);
    assert.equal(items[0].id, thumbId('vote:7', 'cle-lea'));
    items = toggleThumb(items, { cible: 'vote:7', ...lea, at: 'T' });
    assert.deepEqual(commentsOf(items, 'vote:7').names, ['Yanis']);
    assert.deepEqual(toggleThumb(items, { cible: 'vote:7', auteur: 'X', voter: '', at: 'T' }), items, 'sans compte : rien');
});

test('envie placée : messages et 👍 suivent l’activité ; idée supprimée : ses messages partent', () => {
    let items = addComment([], { id: 1, cible: 'envie:5', texte: 'Oui !', ...lea, at: '' });
    items = toggleThumb(items, { cible: 'envie:5', ...yanis, at: '' });
    const moved = retarget(items, 'envie:5', 'activite:99');
    assert.deepEqual(commentCount(moved, 'activite:99'), { textes: 1, pouces: 1 });
    assert.equal(moved[1].id, thumbId('activite:99', 'cle-yanis'));
    assert.deepEqual(withoutTarget(moved, 'activite:99'), []);
});

test('heure du message : récent en clair, ancien en date', () => {
    const now = new Date('2027-01-10T12:00:00Z');
    assert.equal(timeLabel('2027-01-10T11:59:40Z', now), 'à l’instant');
    assert.equal(timeLabel('2027-01-10T11:55:00Z', now), 'il y a 5 min');
    assert.equal(timeLabel('2027-01-10T09:00:00Z', now), 'il y a 3 h');
    assert.match(timeLabel('2027-01-02T09:00:00Z', now), /^2 janv/);
    assert.equal(timeLabel('', now), '');
});

test('deux personnes commentent en même temps : les deux messages sont gardés, sans question (fusion du séjour)', async () => {
    const source = await readFile(new URL('../js/firebase-sync.js', import.meta.url), 'utf8');
    assert.match(source, /const TRIP_LISTS = \[[^\]]*'commentaires'[^\]]*\]/);
    const start = source.indexOf('// ---------- Réunir deux versions d\'un séjour (C1) ----------');
    const merge = vm.runInNewContext(`${source.slice(start, source.indexOf('\nfunction isUntouchedLocalTrip(', start))}\nmergeTripVersions`, {});
    const base = { tripTitle: 'Bretagne', commentaires: [] };
    const merged = merge(base, { ...base, commentaires: addComment([], { id: 1, cible: 'envie:1', texte: 'A', ...lea, at: '1' }) },
        { ...base, commentaires: toggleThumb(addComment([], { id: 2, cible: 'envie:1', texte: 'B', ...yanis, at: '2' }), { cible: 'envie:1', ...yanis, at: '2' }) });
    assert.ok(merged);
    assert.deepEqual(commentCount(merged.commentaires, 'envie:1'), { textes: 2, pouces: 1 });
});

test('branché : fenêtre, actions, hors connexion, confidentialité', async () => {
    const [app, html, worker, privacy] = await Promise.all(['js/app.js', 'index.html', 'sw.js', 'confidentialite.html'].map(name => readFile(new URL(`../${name}`, import.meta.url), 'utf8')));
    assert.match(html, /<div class="modal" id="modal-comments" role="dialog" aria-modal="true" aria-labelledby="comments-title">/);
    assert.match(html, /<input type="text" id="comment-input"[^>]*maxlength="300"/);
    for (const action of ['openComments', 'sendComment', 'handleCommentEnter', 'deleteComment', 'toggleCommentThumb']) assert.match(app.slice(app.indexOf('const ACTIONS = {')), new RegExp(`\\n {4}${action},`), action);
    assert.match(worker, /'\.\/js\/commentaires\.js\?v=\d+'/);
    assert.match(privacy, /les commentaires/);
});
