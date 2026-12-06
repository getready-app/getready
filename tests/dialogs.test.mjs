// Fenêtres de l'appli (js/dialogs.js, M9) : réponses, Échap, toucher le fond, champ obligatoire, file d'attente, focus,
// et absence de fenêtres du navigateur dans le code de l'appli. Faux DOM minimal : il imite ce que le module utilise
// (createElement, <dialog> avec showModal/close, événements, focus).
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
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
        dispatch(type, target = this) {
            const event = { type, target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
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
        d.dialog().dispatch('click', d.part('app-dialog-card'));
        assert.equal(d.dialog().open, true, 'toucher la carte ne ferme pas');
        if (close === 'annuler') d.part('app-dialog-cancel').dispatch('click');
        if (close === 'echap') assert.equal(d.dialog().dispatch('cancel').defaultPrevented, true, 'Échap passe par la même fermeture');
        if (close === 'fond') d.dialog().dispatch('click', d.dialog());
        assert.equal(await answer, false, close);
        assert.equal(d.dialog().open, false, close);
    }
});

test('action qui efface : bouton rouge et focus sur « Annuler », pour qu’un Entrée par réflexe n’efface rien', async () => {
    const d = loadDialogs();
    const answer = d.api.askConfirm({ title: 'Retirer cette personne ?', confirmLabel: 'Retirer', danger: true });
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

test('simple message : un seul bouton « Compris »', async () => {
    const d = loadDialogs();
    const done = d.api.showMessage({ title: 'Date déjà utilisée', message: 'Cette date existe déjà pour cette destination.' });
    assert.equal(d.part('app-dialog-cancel').hidden, true);
    assert.equal(d.part('app-dialog-field').hidden, true);
    assert.equal(d.part('app-dialog-confirm').textContent, 'Compris');
    d.part('app-dialog-card').dispatch('submit');
    assert.equal(await done, undefined);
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
    const files = (await readdir(new URL('../js/', import.meta.url))).filter(name => name.endsWith('.js'));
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
