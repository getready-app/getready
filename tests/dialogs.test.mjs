// Fenêtres de l'appli (js/dialogs.js, M9) : réponses, Échap, toucher le fond, champ obligatoire, file d'attente, focus,
// et absence de fenêtres du navigateur dans le code de l'appli. Faux DOM minimal : il imite ce que le module utilise
// (createElement, <dialog> avec showModal/close, événements, focus).
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('../js/dialogs.js', import.meta.url), 'utf8');

function makeDom() {
    const doc = { activeElement: null, created: [] };
    class FakeElement {
        constructor(tag) {
            this.tagName = tag.toUpperCase();
            this.children = [];
            this.attributes = new Map();
            this.listeners = [];
            this.className = '';
            this.hidden = false;
            this.textContent = '';
            this.value = '';
            this.placeholder = '';
            this.isConnected = true;
            this.style = {};
            doc.created.push(this);
        }
        get classList() {
            const element = this;
            const names = () => new Set(element.className.split(/\s+/).filter(Boolean));
            return {
                toggle(name, force) {
                    const set = names();
                    const on = force ?? !set.has(name);
                    if (on) set.add(name); else set.delete(name);
                    element.className = [...set].join(' ');
                },
                contains(name) { return names().has(name); }
            };
        }
        setAttribute(name, value) { this.attributes.set(name, String(value)); }
        getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
        removeAttribute(name) { this.attributes.delete(name); }
        append(...nodes) { this.children.push(...nodes); }
        addEventListener(type, listener, options = {}) {
            const entry = { type, listener };
            this.listeners.push(entry);
            options.signal?.addEventListener('abort', () => { this.listeners = this.listeners.filter(item => item !== entry); });
        }
        dispatch(type, target = this, extra = {}) {
            const event = { type, target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra };
            for (const { listener } of this.listeners.filter(item => item.type === type)) listener(event);
            return event;
        }
        focus() { doc.activeElement = this; }
        select() { this.selected = true; }
    }
    class FakeDialog extends FakeElement {
        constructor() { super('dialog'); this.open = false; }
        showModal() { if (this.open) throw new Error('InvalidStateError'); this.open = true; }
        close() { this.open = false; }
    }
    doc.body = new FakeElement('body');
    doc.createElement = tag => (tag === 'dialog' ? new FakeDialog() : new FakeElement(tag));
    return { document: doc, FakeDialog, FakeElement };
}

function loadDialogs({ dialogSupported = true, native = {} } = {}) {
    const dom = makeDom();
    const window = { ...native };
    if (dialogSupported) window.HTMLDialogElement = dom.FakeDialog;
    const warnings = [];
    vm.runInNewContext(source.replace(/^export /gm, ''), { window, document: dom.document, AbortController, console: { warn: (...args) => warnings.push(args) } });
    const byClass = name => dom.document.created.find(element => element.className.split(/\s+/).includes(name));
    return {
        api: window.getReadyDialogs,
        dom,
        warnings,
        dialog: () => dom.document.created.find(element => element.tagName === 'DIALOG'),
        part: byClass
    };
}

const settle = () => new Promise(resolve => setImmediate(resolve));

test('question oui / non : titre, message et bouton viennent de l’appel ; « Confirmer » répond oui et rend le focus', async () => {
    const d = loadDialogs();
    const trigger = d.dom.document.createElement('button');
    trigger.focus();
    const answer = d.api.askConfirm({ title: 'Remplacer ?', message: 'Ligne 1\nLigne 2', confirmLabel: 'Remplacer' });
    assert.equal(d.dialog().open, true);
    assert.equal(d.part('app-dialog-title').textContent, 'Remplacer ?');
    assert.equal(d.part('app-dialog-message').textContent, 'Ligne 1\nLigne 2');
    assert.equal(d.dialog().getAttribute('aria-labelledby'), 'app-dialog-title');
    assert.equal(d.dialog().getAttribute('aria-describedby'), 'app-dialog-message');
    assert.equal(d.part('app-dialog-confirm').textContent, 'Remplacer');
    assert.equal(d.part('app-dialog-cancel').textContent, 'Annuler');
    assert.equal(d.dom.document.activeElement, d.part('app-dialog-confirm'), 'focus sur l’action proposée');
    d.part('app-dialog-card').dispatch('submit');
    assert.equal(await answer, true);
    assert.equal(d.dialog().open, false);
    assert.equal(d.dom.document.activeElement, trigger, 'le focus revient au bouton d’origine');
});

test('« Annuler », Échap et un toucher sur le fond répondent non ; un toucher dans la carte ne ferme rien', async () => {
    for (const close of ['annuler', 'echap', 'fond']) {
        const d = loadDialogs();
        const answer = d.api.askConfirm({ title: 'Retirer ?' });
        d.dialog().dispatch('pointerdown', d.part('app-dialog-card'));
        d.dialog().dispatch('click', d.part('app-dialog-card'), { detail: 1 });
        assert.equal(d.dialog().open, true, 'toucher la carte ne ferme pas');
        if (close === 'annuler') d.part('app-dialog-cancel').dispatch('click');
        if (close === 'echap') assert.equal(d.dialog().dispatch('cancel').defaultPrevented, true, 'Échap passe par la même fermeture');
        if (close === 'fond') {
            d.dialog().dispatch('pointerdown', d.dialog());
            d.dialog().dispatch('click', d.dialog(), { detail: 1 });
        }
        assert.equal(await answer, false, close);
        assert.equal(d.dialog().open, false, close);
    }
});

// Option dismissValue (reprise après relecture, interface-R1) : quand « Annuler » est un vrai choix (« Garder les
// journées »), Échap et le fond doivent pouvoir dire « revenir en arrière » sans choisir. Sans l'option : inchangé.
test('dismissValue : Échap et le fond répondent cette valeur, « Annuler » répond toujours non, « Confirmer » oui', async () => {
    for (const [close, expected] of [['echap', null], ['fond', null], ['annuler', false], ['confirmer', true]]) {
        const d = loadDialogs();
        const answer = d.api.askConfirm({ title: 'Décaler aussi les 2 journées ?', confirmLabel: 'Décaler', cancelLabel: 'Garder les journées', dismissValue: null });
        if (close === 'echap') assert.equal(d.dialog().dispatch('cancel').defaultPrevented, true);
        if (close === 'fond') {
            d.dialog().dispatch('pointerdown', d.dialog());
            d.dialog().dispatch('click', d.dialog(), { detail: 1 });
        }
        if (close === 'annuler') d.part('app-dialog-cancel').dispatch('click');
        if (close === 'confirmer') d.part('app-dialog-card').dispatch('submit');
        assert.equal(await answer, expected, close);
        assert.equal(d.dialog().open, false, close);
    }
    // La question suivante, sans l'option, répond de nouveau non à Échap.
    const d = loadDialogs();
    const first = d.api.askConfirm({ title: 'Avec', dismissValue: 'retour' });
    d.dialog().dispatch('cancel');
    assert.equal(await first, 'retour');
    const second = d.api.askConfirm({ title: 'Sans' });
    d.dialog().dispatch('cancel');
    assert.equal(await second, false);
});

test('action qui efface : bouton rouge et focus sur « Annuler », pour qu’un Entrée par réflexe n’efface rien', async () => {
    const d = loadDialogs();
    const answer = d.api.askConfirm({ title: 'Retirer cette personne\u00a0?', confirmLabel: 'Retirer', danger: true });
    assert.equal(d.part('app-dialog-confirm').classList.contains('danger'), true);
    assert.equal(d.part('app-dialog-confirm').classList.contains('save'), false);
    assert.equal(d.dom.document.activeElement, d.part('app-dialog-cancel'));
    d.part('app-dialog-cancel').dispatch('click');
    assert.equal(await answer, false);
    // La question suivante, sans danger, retrouve un bouton normal.
    const next = d.api.askConfirm({ title: 'Restaurer ?' });
    assert.equal(d.part('app-dialog-confirm').classList.contains('save'), true);
    assert.equal(d.part('app-dialog-confirm').classList.contains('danger'), false);
    d.part('app-dialog-card').dispatch('submit');
    assert.equal(await next, true);
});

test('question avec champ : focus dans le champ, champ vide refusé avec un message, texte rendu sans espaces autour', async () => {
    const d = loadDialogs();
    const answer = d.api.askText({ title: 'Nouveau séjour', label: 'Nom du séjour', placeholder: 'Ex. : Printemps au Japon', confirmLabel: 'Créer le séjour', maxLength: 80 });
    const input = d.part('app-dialog-input');
    assert.equal(d.part('app-dialog-field').hidden, false);
    assert.equal(d.part('app-dialog-label').textContent, 'Nom du séjour');
    assert.equal(d.dom.document.activeElement, input);
    assert.equal(input.getAttribute('maxlength'), '80');
    assert.equal(d.part('app-dialog-message').hidden, true, 'pas de message vide affiché');
    assert.equal(d.dialog().getAttribute('aria-describedby'), null);

    input.value = '   ';
    d.part('app-dialog-card').dispatch('submit');
    assert.equal(d.dialog().open, true, 'un nom vide ne crée rien');
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    assert.equal(input.getAttribute('aria-describedby'), 'app-dialog-error');
    assert.equal(d.part('app-dialog-error').hidden, false);
    assert.match(d.part('app-dialog-error').textContent, /vide/);

    input.value = '  Kyoto en avril  ';
    d.part('app-dialog-card').dispatch('submit');
    assert.equal(await answer, 'Kyoto en avril');

    const cancelled = d.api.askText({ title: 'Nouveau séjour', label: 'Nom du séjour' });
    assert.equal(d.part('app-dialog-input').getAttribute('aria-invalid'), null, 'l’erreur précédente est effacée');
    assert.equal(d.part('app-dialog-error').hidden, true);
    d.part('app-dialog-cancel').dispatch('click');
    assert.equal(await cancelled, null);
});

test('case à cocher facultative : « Confirmer » dit si elle est cochée ; absente et décochée à la question suivante (T102)', async () => {
    const d = loadDialogs();
    const box = () => d.dom.document.created.find(element => element.className === 'app-dialog-checkbox');
    const first = d.api.askConfirm({ title: 'Se déconnecter ?', checkbox: 'Effacer aussi', checkboxHint: 'Aide' });
    assert.deepEqual([d.part('app-dialog-check').hidden, box().checked, box().getAttribute('aria-describedby')], [false, false, 'app-dialog-check-hint']);
    box().checked = true;
    d.part('app-dialog-card').dispatch('submit');
    assert.equal((await first).checked, true);
    const second = d.api.askConfirm({ title: 'Se déconnecter ?', checkbox: 'Effacer aussi' });
    assert.equal(box().checked, false, 'jamais cochée d’avance');
    d.part('app-dialog-cancel').dispatch('click');
    assert.equal(await second, false);
    const third = d.api.askConfirm({ title: 'Autre question' });
    assert.equal(d.part('app-dialog-check').hidden, true);
    d.part('app-dialog-card').dispatch('submit');
    assert.equal(await third, true);
});

test('simple message : un seul bouton « Compris »', async () => {
    const d = loadDialogs();
    const done = d.api.showMessage({ title: 'Date déjà utilisée', message: 'Cette date existe déjà pour cette destination.' });
    assert.equal(d.part('app-dialog-cancel').hidden, true);
    assert.equal(d.part('app-dialog-cancel').style.display, 'none', 'caché même si l’ancien CSS est encore en cache');
    assert.equal(d.part('app-dialog-field').hidden, true);
    assert.equal(d.part('app-dialog-confirm').textContent, 'Compris');
    d.part('app-dialog-card').dispatch('submit');
    assert.equal(await done, undefined);
    const next = d.api.askConfirm({ title: 'Question suivante' });
    assert.equal(d.part('app-dialog-cancel').hidden, false);
    assert.equal(d.part('app-dialog-cancel').style.display, '', '« Annuler » revient pour une question');
    d.part('app-dialog-cancel').dispatch('click');
    assert.equal(await next, false);
});

test('mot de passe : masqué, rendu tel quel, effacé de la page ensuite ; la question suivante redevient ordinaire', async () => {
    const d = loadDialogs();
    const answer = d.api.askText({ title: 'Confirme', label: 'Mot de passe', inputType: 'password', danger: true });
    const input = d.part('app-dialog-input');
    assert.deepEqual([input.getAttribute('type'), input.getAttribute('autocomplete')], ['password', 'current-password']);
    input.value = ' avec espaces ';
    d.part('app-dialog-card').dispatch('submit');
    assert.equal(await answer, ' avec espaces ');
    assert.equal(input.value, '');
    const next = d.api.askText({ title: 'Nouveau séjour', label: 'Nom du séjour' });
    assert.deepEqual([input.getAttribute('type'), input.getAttribute('autocomplete')], ['text', 'off']);
    d.part('app-dialog-cancel').dispatch('click');
    await next;
});

test('toucher le fond n’annule pas un glisser commencé dans la carte, ni le 2e clic d’un double-clic', async () => {
    const d = loadDialogs();
    const answer = d.api.askText({ title: 'Nouveau séjour', label: 'Nom du séjour' });
    // Sélection du texte du champ à la souris, relâchée sur le fond : le navigateur envoie le clic au <dialog>.
    d.dialog().dispatch('pointerdown', d.part('app-dialog-input'));
    d.dialog().dispatch('click', d.dialog(), { detail: 1 });
    assert.equal(d.dialog().open, true, 'le glisser ne ferme pas la fenêtre');
    // Double-clic sur le bouton qui ouvre la fenêtre : le 2e clic tombe sur le fond.
    d.dialog().dispatch('pointerdown', d.dialog());
    d.dialog().dispatch('click', d.dialog(), { detail: 2 });
    assert.equal(d.dialog().open, true, 'le 2e clic d’un double-clic ne ferme pas');
    // Clavier (detail 0) ou vrai toucher sur le fond : annuler.
    d.dialog().dispatch('pointerdown', d.dialog());
    d.dialog().dispatch('click', d.dialog(), { detail: 1 });
    assert.equal(await answer, null);
});

test('champ obligatoire annoncé ; erreur lue par les lecteurs d’écran ; réglages d’une question effacés à la suivante', async () => {
    const d = loadDialogs();
    assert.equal(d.part('app-dialog-error'), undefined, 'rien n’est créé avant la première question');
    const first = d.api.askText({ title: 'Nom', label: 'Nom', maxLength: 80, requiredMessage: 'Donne un nom au séjour.' });
    const input = d.part('app-dialog-input');
    assert.equal(d.part('app-dialog-error').getAttribute('role'), 'alert');
    assert.equal(input.getAttribute('aria-required'), 'true');
    d.part('app-dialog-card').dispatch('submit');
    assert.equal(d.part('app-dialog-error').textContent, 'Donne un nom au séjour.');
    d.part('app-dialog-cancel').dispatch('click');
    assert.equal(await first, null);

    const optional = d.api.askText({ title: 'Note', label: 'Note', required: false });
    assert.equal(input.getAttribute('maxlength'), null, 'la longueur maximale de la question précédente est retirée');
    assert.equal(input.getAttribute('aria-required'), null);
    d.part('app-dialog-card').dispatch('submit');
    assert.equal(await optional, null, 'un champ facultatif laissé vide répond null');

    const yesNo = d.api.askConfirm({ title: 'Oui ou non ?' });
    assert.equal(input.getAttribute('aria-required'), null, 'pas de champ obligatoire pour une question oui / non');
    d.part('app-dialog-cancel').dispatch('click');
    assert.equal(await yesNo, false);
});

test('le focus ne revient pas à un élément retiré de la page pendant la question', async () => {
    const d = loadDialogs();
    const trigger = d.dom.document.createElement('button');
    trigger.focus();
    const answer = d.api.askConfirm({ title: 'Retirer ?' });
    trigger.isConnected = false;
    d.part('app-dialog-card').dispatch('submit');
    assert.equal(await answer, true);
    assert.notEqual(d.dom.document.activeElement, trigger);
});

test('une seule question à la fois : la suivante attend la réponse à la première', async () => {
    const d = loadDialogs();
    const first = d.api.askConfirm({ title: 'Première question' });
    const second = d.api.askConfirm({ title: 'Deuxième question' });
    assert.equal(d.part('app-dialog-title').textContent, 'Première question');
    d.part('app-dialog-cancel').dispatch('click');
    assert.equal(await first, false);
    assert.equal(d.dialog().open, true, 'la deuxième s’ouvre ensuite');
    assert.equal(d.part('app-dialog-title').textContent, 'Deuxième question');
    d.part('app-dialog-card').dispatch('submit');
    assert.equal(await second, true);
    assert.equal(d.dom.document.created.filter(element => element.tagName === 'DIALOG').length, 1, 'une seule fenêtre réutilisée');
});

test('les textes sont posés comme du texte : un titre de séjour ne peut pas injecter de HTML', async () => {
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
    assert.doesNotMatch(code, /innerHTML|insertAdjacentHTML|outerHTML/);
    const d = loadDialogs();
    const title = '<img src=x onerror="alert(1)">';
    const answer = d.api.askConfirm({ title: 'Rejoindre ce séjour ?', message: `Tu vas rejoindre « ${title} ».` });
    assert.equal(d.part('app-dialog-message').textContent, `Tu vas rejoindre « ${title} ».`);
    d.part('app-dialog-cancel').dispatch('click');
    await answer;
});

test('navigateur sans <dialog>, ou fenêtre impossible à ouvrir : la question passe par la fenêtre du navigateur', async () => {
    const asked = [];
    const native = {
        confirm(text) { asked.push(['confirm', text]); return true; },
        prompt(text, value) { asked.push(['prompt', text, value]); return '  Lisbonne  '; },
        alert(text) { asked.push(['alert', text]); }
    };
    const old = loadDialogs({ dialogSupported: false, native });
    assert.equal(await old.api.askConfirm({ title: 'Remplacer ?', message: 'Détails.' }), true);
    assert.equal(await old.api.askText({ title: 'Nouveau séjour', label: 'Nom', value: 'Mon séjour' }), 'Lisbonne');
    assert.equal(await old.api.showMessage({ title: 'Date déjà utilisée' }), undefined);
    assert.deepEqual(asked, [['confirm', 'Remplacer ?\n\nDétails.'], ['prompt', 'Nouveau séjour', 'Mon séjour'], ['alert', 'Date déjà utilisée']]);

    const broken = loadDialogs({ native });
    const first = broken.api.askConfirm({ title: 'Ouverte normalement' });
    broken.part('app-dialog-cancel').dispatch('click');
    assert.equal(await first, false);
    broken.dialog().showModal = () => { throw new Error('InvalidStateError'); };
    assert.equal(await broken.api.askConfirm({ title: 'Repli' }), true, 'réponse de la fenêtre du navigateur');
    assert.equal(broken.warnings.length, 1);
    await settle();
});

test('l’appli n’appelle plus jamais confirm(), prompt() ou alert() du navigateur, sauf dans les replis', async () => {
    const files = (await readdir(new URL('../js/', import.meta.url), { recursive: true })).filter(name => name.endsWith('.js'));
    const calls = {};
    for (const name of files) {
        const code = (await readFile(new URL(`../js/${name}`, import.meta.url), 'utf8'))
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/(^|\s)\/\/.*$/gm, '$1');
        const found = [...code.matchAll(/(?<![\w.])(?:window\.)?(confirm|prompt|alert)\s*\(/g)].map(match => match[1]);
        if (found.length) calls[name] = found;
    }
    assert.deepEqual(calls, {
        'dialogs.js': ['confirm', 'prompt', 'alert'],
        'firebase-sync.js': ['confirm', 'prompt']
    }, 'seuls le repli de js/dialogs.js et celui de js/firebase-sync.js (pages de test) peuvent les appeler');
});

// --- Appels des fenêtres dans js/app.js et règle CSS de l'écran de connexion (relecture de M9, 17/12/2026) ---

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const sliceApp = (start, end) => {
    const from = appSource.indexOf(start);
    const to = appSource.indexOf(end, from);
    assert.ok(from >= 0 && to > from, `fonction introuvable : ${start}`);
    return appSource.slice(from, to);
};

function runImport({ answer, changeDuringQuestion = false, storageFull = false }) {
    const stored = new Map();
    const backup = { format: 'cap-commun-backup', version: 1, data: { tripTitle: 'Copie (fictif)', vols: [], programme: [], checklist: [], budget: [], transports: [], billets: [], infos: [] } };
    const shown = { tripTitle: 'Séjour affiché (fictif)' };
    const arrived = { tripTitle: 'Version arrivée pendant la question (fictif)' };
    const calls = [];
    let finished;
    const done = new Promise(resolve => { finished = resolve; });
    const fileInput = {
        files: [{ size: 200, async text() { return JSON.stringify(backup); } }],
        set value(v) { if (v === '') finished(); },
        get value() { return ''; }
    };
    const context = {
        appData: shown,
        async askConfirm(options) {
            calls.push(['question', options.title, options.danger]);
            if (changeDuringQuestion) context.appData = arrived;
            return answer;
        },
        setTripBackupFeedback(text, tone) { calls.push(['message', text, tone]); },
        STORAGE_KEY: 'voyage_data', currentTripMark: () => 'sejour-a',
        document: { getElementById: () => null },
        localStorage: { getItem: key => stored.get(key) ?? null, setItem(key, value) { if (storageFull) throw new Error('plein'); stored.set(key, value); } },
        setAppData(data) { context.appData = data; }, showChecklist() {},
        ensureDataShape() {}, migrateLegacyProgramme() {},
        saveToLocalStorage() { calls.push(['enregistré', context.appData.tripTitle]); },
        refreshAllUI() { calls.push(['affichage']); },
        selectedItineraryDayByProgramme: {}, selectedItineraryRouteModeByDay: {},
        collapsedChecklistCategories: new Set(), expandedVols: {}, expandedTransports: {}
    };
    vm.runInNewContext(`${sliceApp('function importTripBackup(', "\n// Recalcule tout l'affichage")}\nimportTripBackup(fileInput);`, { ...context, fileInput, get appData() { return context.appData; }, set appData(v) { context.appData = v; } });
    return done.then(async () => { await settle(); return { calls, context, shown, arrived, kept: JSON.parse(stored.get('voyage_data_before_import:sejour-a') ?? 'null') }; });
}

test('import d’une copie : question rouge, « non » ne change rien, « oui » importe le séjour affiché', async () => {
    const no = await runImport({ answer: false });
    assert.deepEqual(no.calls[0], ['question', 'Importer cette copie ?', true]);
    assert.equal(no.calls.some(call => call[0] === 'enregistré'), false);
    assert.equal(no.context.appData, no.shown);

    const yes = await runImport({ answer: true });
    assert.ok(yes.calls.some(call => call[0] === 'enregistré' && call[1] === 'Copie (fictif)'));
    assert.match(yes.calls.at(-1)[1], /a été importé/);
    assert.deepEqual([yes.kept.trip, yes.kept.data.tripTitle], ['sejour-a', 'Séjour affiché (fictif)'], 'la version d’avant est gardée');
    assert.equal(no.kept, null);

    const full = await runImport({ answer: true, storageFull: true });
    assert.equal(full.calls.some(call => call[0] === 'enregistré'), false, 'sans copie gardée, rien n’est importé');
    assert.match(full.calls.at(-1)[1], /Pas assez de place/);
});

test('import d’une copie : si le séjour affiché change pendant la question, rien n’est importé ni envoyé', async () => {
    const r = await runImport({ answer: true, changeDuringQuestion: true });
    assert.equal(r.calls.some(call => call[0] === 'enregistré'), false, 'aucune écriture : saveToLocalStorage enverrait au séjour actif');
    assert.equal(r.context.appData, r.arrived, 'la version arrivée reste affichée');
    const last = r.calls.at(-1);
    assert.equal(last[0], 'message');
    assert.equal(last[2], 'error');
    assert.match(last[1], /a changé pendant la question/);
});

test('« Restaurer la démo » : question rouge (elle efface les essais) ; « non » ne recharge pas, « oui » recharge avec reset=1', async () => {
    const helper = sliceApp('async function resetDemoScenario(', '\nfunction openDashboardReservations');
    for (const answer of [false, true]) {
        const asked = [];
        const location = { href: 'http://localhost:8000/?demo=japon', assigned: null, assign(url) { this.assigned = url; } };
        await vm.runInNewContext(`${helper}\nresetDemoScenario();`, {
            DEMO_PREVIEW: true, URL,
            async askConfirm(options) { asked.push(options); return answer; },
            window: { location }
        });
        assert.equal(asked.length, 1);
        assert.equal(asked[0].danger, true);
        assert.equal(asked[0].title, 'Restaurer la démo ?');
        assert.equal(location.assigned, answer ? 'http://localhost:8000/?demo=japon&reset=1' : null);
    }
});

test('date déjà utilisée pour une étape : message de l’appli, rien n’est enregistré', () => {
    const helper = sliceApp('function saveEditDay(', '\nfunction addInlineDayActivite');
    const calls = [];
    const prog = { id: 'p1', jours: ['2027-04-01', '2027-04-02'], activites: [] };
    vm.runInNewContext(`${helper}\nsaveEditDay('p1', '2027-04-01');`, {
        requireEditor: () => true, safeId: value => value, dateToItineraryValue: value => value, itineraryDayText: value => value,
        itineraryFieldError: () => '', reportFieldErrors: () => false, // la date est lisible (vérification de T4 et T5)
        document: { getElementById: () => ({ value: '2027-04-02' }) },
        appData: { programme: [prog] },
        showMessage(options) { calls.push(['message', options.title]); },
        saveToLocalStorage() { calls.push(['enregistré']); },
        renderDestinationDayBar() { calls.push(['affichage']); },
        selectedItineraryDayByProgramme: {}, editingDay: null
    });
    assert.deepEqual(calls, [['message', 'Date déjà utilisée']]);
    assert.deepEqual(prog.jours, ['2027-04-01', '2027-04-02']);
});

test('écran de connexion : la règle qui cache le reste de la page laisse visible la fenêtre de l’appli', async () => {
    // Sinon « Rejoindre ce séjour ? », posée pendant le chargement de la connexion, serait invisible et intouchable.
    const css = (await readFile(new URL('../css/base.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
    const hiding = [...css.matchAll(/([^{}]*html\.auth-required[^{}]*)\{([^}]*visibility\s*:\s*hidden[^}]*)\}/g)].map(match => match[1].trim());
    assert.ok(hiding.length >= 1, 'règle de l’écran de connexion trouvée');
    for (const selector of hiding) assert.match(selector, /:not\(#app-dialog\)/, selector);
    for (const name of ['epure.css', 'epure-force.css']) {
        const other = await readFile(new URL(`../css/${name}`, import.meta.url), 'utf8');
        assert.doesNotMatch(other, /auth-required[^{]*\{[^}]*visibility\s*:\s*hidden/, `${name} ne doit pas recacher la fenêtre`);
    }
    assert.match(source, /element\('dialog', 'app-dialog', \{ id: 'app-dialog'/, 'la fenêtre garde l’id visé par la règle');
});
