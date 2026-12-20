// T16 (tour complet du 18/12/2026) : les réponses de « Créer un lien », « Copier le lien » et « Retirer » s'écrivaient
// dans le panneau Compte, hors de l'écran, et le focus retombait sur la page. Attendu : message près du bouton.
// Vraies fonctions de js/firebase-sync.js, faux DOM et faux Firestore minimaux.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('../js/firebase-sync.js', import.meta.url), 'utf8');
function slice(startMarker, endMarker) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start + startMarker.length);
    assert.ok(start >= 0 && end > start, `${startMarker} introuvable`);
    return source.slice(start, end);
}
const code = [
    slice('function setStatus(', '\nfunction setAuthGate('),
    slice('async function removeTripMember(', '\n}\n') + '\n}',
    slice('async function createInvite(', '\n}\n') + '\n}',
    slice('async function copyInviteLink(', '\n}\n') + '\n}'
].join('\n');

function setup({ email = '', fail = null, clipboard = true, onWrite = () => {}, members = [], memberExists = true } = {}) {
    const body = { id: 'body' };
    const doc = { body, activeElement: body };
    const shown = [], writes = [], timers = [];
    const elements = new Map(['cloud-sync-status', 'cloud-invite-email', 'cloud-invite-status', 'cloud-invite-link', 'cloud-invite-result', 'cloud-create-invite', 'cloud-copy-invite', 'cloud-members-list', 'cloud-members-feedback', 'remove-button'].map(id => {
        let disabled = false;
        return [id, {
            id, value: '', textContent: '', dataset: {}, attributes: {}, hidden: false,
            get disabled() { return disabled; },
            set disabled(value) { disabled = value; if (value && doc.activeElement === this) doc.activeElement = body; },
            setAttribute(name, value) { this.attributes[name] = value; },
            removeAttribute(name) { delete this.attributes[name]; },
            checkValidity() { return /^\S+@\S+\.\S+$/.test(this.value) || !this.value; },
            focus() { if (!disabled) doc.activeElement = this; },
            select() {}, scrollIntoView() { shown.push(id); }
        }];
    }));
    const get = id => elements.get(id);
    doc.getElementById = id => elements.get(id) ?? null;
    get('cloud-invite-email').value = email;
    const write = async (kind, ref) => { if (fail) throw { code: fail }; writes.push([kind, ref]); onWrite(context); };
    const trip = { key: 'lea/bretagne', userUid: 'lea', ownerUid: 'lea', tripId: 'bretagne' };
    const context = vm.createContext({
        document: doc, window: { location: { href: 'https://exemple.test/' }, appData: {} }, URL, Date,
        crypto: { randomUUID: () => 'jeton' }, console: { error() {} }, setTimeout(callback) { timers.push(callback); },
        navigator: { clipboard: { async writeText() { if (!clipboard) throw new Error('refusé'); } } },
        db: {}, activeUser: { uid: 'lea', email: 'lea@exemple.test' }, activeOwnerUid: 'lea', activeTripId: 'bretagne', activeSyncContext: trip,
        isCurrentSyncContext: () => true, askConfirmDialog: async () => true, async readTripMembers() { if (!members) throw new Error('hors connexion'); return members; }, async loadTripMembers() {}, tripMemberRef: () => 'fiche',
        firestoreSdk: {
            doc: (_db, ...path) => path.join('/'), serverTimestamp: () => 0, Timestamp: { fromDate: date => date },
            setDoc: ref => write('set', ref), deleteDoc: ref => write('delete', ref),
            getDoc: async () => ({ exists: () => memberExists, data: () => ({ inviteId: 'ancien' }) })
        }
    });
    vm.runInContext(code, context);
    const click = async (id, call) => { get(id).focus(); context.button = get(id); await vm.runInContext(call, context); };
    return { get, shown, writes, timers, focused: () => doc.activeElement.id, click, run: text => vm.runInContext(text, context) };
}

for (const [name, email, message] of [
    ['champ vide', '', 'Saisis une adresse e-mail valide pour l’invitation.'],
    ['adresse invalide', 'nora', 'Saisis une adresse e-mail valide pour l’invitation.'],
    ['sa propre adresse', 'lea@exemple.test', 'Tu es déjà membre de ton séjour.']
]) {
    test(`créer un lien, ${name} : message près du champ, champ en erreur, focus dessus, rien d’envoyé`, async () => {
        const app = setup({ email });
        await app.click('cloud-create-invite', 'createInvite()');
        assert.equal(app.get('cloud-invite-status').textContent, message);
        assert.equal(app.get('cloud-invite-status').dataset.state, 'error');
        assert.deepEqual(app.get('cloud-invite-email').attributes, { 'aria-invalid': 'true', 'aria-describedby': 'cloud-invite-status' });
        assert.equal(app.focused(), 'cloud-invite-email');
        assert.deepEqual(app.shown, ['cloud-invite-status']);
        assert.equal(app.get('cloud-sync-status').textContent, '', 'plus rien dans le panneau Compte');
        assert.deepEqual(app.writes, []);
        app.run(`setInviteStatus('')`); // dès la frappe suivante
        assert.deepEqual([app.get('cloud-invite-status').textContent, app.get('cloud-invite-email').attributes], ['', {}]);
    });
}

test('lien créé puis copié : messages près des boutons, focus sur « Copier le lien », « Copié » pendant 2,5 s', async () => {
    const app = setup({ email: 'nora@exemple.test' });
    await app.click('cloud-create-invite', 'createInvite()');
    assert.deepEqual(app.writes, [['set', 'tripInvites/jeton']]);
    assert.equal(app.get('cloud-invite-status').textContent, 'Invitation créée pour nora@exemple.test. Envoie le lien en privé.');
    assert.equal(app.focused(), 'cloud-copy-invite');
    await app.click('cloud-copy-invite', 'copyInviteLink()');
    assert.equal(app.get('cloud-invite-status').textContent, 'Lien copié. Tu peux l’envoyer à la personne invitée.');
    assert.equal(app.get('cloud-copy-invite').textContent, 'Copié');
    app.timers.forEach(callback => callback());
    assert.equal(app.get('cloud-copy-invite').textContent, 'Copier le lien');
});

test('création refusée : message d’erreur près du bouton, qui garde le focus', async () => {
    const app = setup({ email: 'nora@exemple.test', fail: 'permission-denied' });
    await app.click('cloud-create-invite', 'createInvite()');
    assert.equal(app.get('cloud-invite-status').dataset.state, 'error');
    assert.deepEqual([app.focused(), app.get('cloud-create-invite').disabled], ['cloud-create-invite', false]);
});

test('séjour changé pendant la création : le lien n’est pas affiché sous l’autre séjour', async () => {
    const app = setup({ email: 'nora@exemple.test', onWrite(context) { context.activeSyncContext = { key: 'lea/montreal' }; } });
    app.get('cloud-invite-result').hidden = true;
    await app.click('cloud-create-invite', 'createInvite()');
    assert.deepEqual([app.get('cloud-invite-result').hidden, app.get('cloud-invite-link').value, app.get('cloud-invite-status').textContent], [true, '', '']);
});

test('copie automatique impossible : le lien est sélectionné et le message le dit', async () => {
    const app = setup({ clipboard: false });
    app.get('cloud-invite-link').value = 'https://exemple.test/?invite=jeton';
    await app.click('cloud-copy-invite', 'copyInviteLink()');
    assert.equal(app.get('cloud-invite-status').textContent, 'Lien sélectionné : copie-le puis envoie-le en privé.');
    assert.equal(app.focused(), 'cloud-invite-link');
});

test('retirer une personne : message sous la liste, focus sur la liste ; en cas d’échec, sur le bouton', async () => {
    const app = setup();
    await app.click('remove-button', `removeTripMember('yanis', button)`);
    assert.equal(app.get('cloud-members-feedback').textContent, 'Accès au séjour retiré et lien utilisé invalidé.');
    assert.equal(app.focused(), 'cloud-members-list');
    const refused = setup({ fail: 'permission-denied' });
    await refused.click('remove-button', `removeTripMember('yanis', button)`);
    assert.equal(refused.get('cloud-members-feedback').textContent, 'Tu n’as pas l’autorisation de retirer cette personne.');
    assert.deepEqual([refused.get('cloud-members-feedback').dataset.state, refused.focused()], ['error', 'remove-button']);
});

test('T106 — personne déjà membre : pas de nouveau lien, le message le dit ; liste illisible : l’invitation reste possible', async () => {
    const app = setup({ email: 'Yanis@exemple.test', members: [{ uid: 'lea', email: 'lea@exemple.test' }, { uid: 'ancien', email: '' }, { uid: 'yanis', email: 'yanis@exemple.test' }] });
    await app.click('cloud-create-invite', 'createInvite()');
    assert.equal(app.get('cloud-invite-status').textContent, 'yanis@exemple.test a déjà accès à ce séjour.');
    assert.deepEqual([app.writes, app.focused(), app.get('cloud-create-invite').disabled], [[], 'cloud-invite-email', false]);
    const unreadable = setup({ email: 'yanis@exemple.test', members: null });
    await unreadable.click('cloud-create-invite', 'createInvite()');
    assert.equal(unreadable.writes.length, 1);
});

test('T105 — personne déjà retirée ailleurs : on ne prétend pas l’avoir fait, rien n’est supprimé', async () => {
    const app = setup({ memberExists: false });
    await app.click('remove-button', `removeTripMember('yanis', button)`);
    assert.equal(app.get('cloud-members-feedback').textContent, 'Cette personne n’avait déjà plus accès à ce séjour.');
    assert.deepEqual([app.writes, app.focused()], [[], 'cloud-members-list']);
});
