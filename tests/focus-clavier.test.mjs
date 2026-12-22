// T18 (tour complet du 18/12/2026) : après presque chaque action, le focus clavier retombait sur la page, et
// « Annuler » était le dernier arrêt de Tab. js/focus.js est testé avec un faux DOM ; le parcours complet au
// clavier se vérifie dans le navigateur.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [appSource, htmlSource, swSource] = await Promise.all(['js/app.js', 'index.html', 'sw.js'].map(read));

// Faux DOM : un arbre de nœuds { tag, id, classes, data }, juste ce que js/focus.js utilise.
class Node {
    constructor(tag, { id = '', classes = '', hidden = false, open = true, ...data } = {}, children = []) {
        Object.assign(this, { tag, id, classes: classes.split(' '), hidden, open, dataset: data, children, attributes: {} });
        children.forEach(child => { child.parentElement = this; });
    }
    get isConnected() { let node = this; while (node.parentElement) node = node.parentElement; return node === document.body; }
    getClientRects() {
        // Comme Chrome : le contenu d'un <details> replié garde une taille.
        for (let node = this; node; node = node.parentElement) if (node.hidden) return [];
        return [{}];
    }
    matches(selector) {
        return selector.split(',').some(part => {
            const text = part.trim().replace(/:not\([^)]*\)/g, '');
            if (text === '[inert]') return false;
            if (part.trim() === 'details:not([open])') return this.tag === 'details' && !this.open;
            if (text === '[tabindex]') return 'tabindex' in this.attributes;
            if (text.startsWith('.')) return text.slice(1).split('.').every(name => this.classes.includes(name)) && !(part.includes(':not(.is-closing)') && this.classes.includes('is-closing'));
            return text.replace('[href]', '') === this.tag;
        });
    }
    closest(selector) { for (let node = this; node; node = node.parentElement) if (node.matches(selector)) return node; return null; }
    get all() { return this.children.flatMap(child => [child, ...child.all]); }
    querySelectorAll(selector) { return this.all.filter(node => node.matches(selector)); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    hasAttribute(name) { return name in this.attributes; }
    setAttribute(name, value) { this.attributes[name] = value; }
    focus() { document.activeElement = this; }
    replaceChildren(...children) {
        const lost = this.all.includes(document.activeElement);
        this.children.forEach(child => { child.parentElement = null; });
        this.children = children;
        children.forEach(child => { child.parentElement = this; });
        if (lost) document.activeElement = document.body; // comme innerHTML dans un navigateur
    }
}
const document = { getElementById: id => document.body.all.find(node => node.id === id) || null, querySelector: selector => document.body.querySelector(selector) };
globalThis.document = document;
globalThis.getComputedStyle = () => ({ visibility: 'visible' });
const { describeFocus, findFocus, isFocusLost, keepFocus } = await import('../js/focus.js');

const row = id => new Node('button', { action: 'deleteRow', actionArgs: `[${id}]` });
function page(rows) {
    const list = new Node('div', { id: 'liste' }, rows);
    const heading = new Node('h1');
    document.body = new Node('body', {}, [new Node('div', { id: 'page-budget', classes: 'page active' }, [heading, new Node('button', { action: 'add' }), list])]);
    document.activeElement = document.body;
    return { list, heading };
}

test('liste redessinée : le focus revient sur le même bouton', () => {
    const { list } = page([row(1), row(2), row(3)]);
    list.children[1].focus();
    keepFocus(() => list.replaceChildren(row(1), row(2), row(3)));
    assert.equal(document.activeElement, list.children[1]);
});

test('ligne supprimée : le focus va sur la suivante, ou sur la dernière', () => {
    const { list } = page([row(1), row(2), row(3)]);
    list.children[1].focus();
    const place = keepFocus(() => list.replaceChildren(row(1), row(3)));
    assert.equal(document.activeElement.dataset.actionArgs, '[3]');
    list.replaceChildren(row(1), row(2), row(3)); // « Annuler »
    assert.equal(findFocus(place).dataset.actionArgs, '[2]', 'la description d’origine retrouve la ligne remise');

    list.children[2].focus();
    keepFocus(() => list.replaceChildren(row(1), row(2)));
    assert.equal(document.activeElement.dataset.actionArgs, '[2]');
});

test('liste vidée : le focus va sur le titre de la page, jamais sur la page entière', () => {
    const { list, heading } = page([row(1)]);
    list.children[0].focus();
    keepFocus(() => list.replaceChildren());
    assert.equal(document.activeElement, heading);
    assert.equal(heading.attributes.tabindex, '-1');
});

test('bouton dans une ligne repliée : le titre de la ligne reçoit le focus', () => {
    const details = open => new Node('details', { open }, [new Node('summary'), row(1)]);
    const { list } = page([details(true)]);
    list.children[0].children[1].focus();
    keepFocus(() => list.replaceChildren(details(false)));
    assert.equal(document.activeElement.tag, 'summary');
});

test('autre page affichée : le focus va sur son titre ; focus déjà ailleurs ou absent : rien ne bouge', () => {
    const { list } = page([row(1), row(2)]);
    const other = new Node('div', { id: 'page-infos', classes: 'page' }, [new Node('h1', { id: 'titre-carnet' })]);
    other.parentElement = document.body;
    document.body.children.push(other);
    list.children[0].focus();
    const place = describeFocus(document.activeElement);
    document.getElementById('page-budget').hidden = true;
    document.getElementById('page-budget').classes = ['page'];
    other.classes.push('active');
    assert.equal(isFocusLost(), true);
    assert.equal(findFocus(place).id, 'titre-carnet');

    document.activeElement = document.body;
    assert.equal(keepFocus(() => {}), null);
    assert.equal(document.activeElement, document.body, 'une personne qui n’utilise pas le clavier n’est pas déplacée');
});

test('le mécanisme est branché : actions, fenêtres, mises à jour reçues, bandeau, calendrier', () => {
    const body = name => appSource.slice(appSource.indexOf(`function ${name}(`), appSource.indexOf('\n}\n', appSource.indexOf(`function ${name}(`)));
    assert.match(body('dispatchAction'), /describeFocus\(document\.activeElement\)[\s\S]*settleFocus\(/);
    assert.match(body('settleFocus'), /if \(keyboard && !undoToastHasFocus\(\)\) focusUndoToast\(\)/, 'seulement au clavier : au doigt, le focus ne saute pas');
    assert.match(body('closeModal'), /findFocus\(modal\.returnFocusPlace\)/);
    assert.match(appSource, /window\.refreshAllUI = \(\) => \{ keepFocus\(\(\) => \{ refreshAllUI\(\);/);
    assert.match(body('renderDashboardMiniCalendar'), /tabindex="\$\{sameDay\(date, tabStop\) \? 0 : -1\}"/);
    assert.match(htmlSource, /data-action="undoLastDelete" aria-describedby="undo-toast-message"/);
    assert.match(swSource, /'\.\/js\/focus\.js\?v=\d+'/, 'disponible hors connexion');
});
