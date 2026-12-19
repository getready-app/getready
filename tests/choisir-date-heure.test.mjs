// T28 et T109 (tour complet du 18/12/2026) : le champ « Choisir » était trop étroit pour sa date ou son heure (« 18, »).
// La valeur se lit dans le champ texte ; le sélecteur est un bouton de 44 px qui garde son nom.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [css, html, app] = await Promise.all(['css/epure.css', 'index.html', 'js/app.js'].map(read));

test('le sélecteur est un bouton de 44 px ; le vrai champ le couvre en entier', () => {
    assert.match(css, /\.picker-pair \.picker-companion \{[^}]*flex: 0 0 44px; width: 44px; height: 44px;/);
    assert.match(css, /\.picker-pair \.picker-companion > input \{ position: absolute; inset: 0;[^}]*opacity: 0;/);
    assert.match(css, /\.picker-pair \.picker-companion:focus-within \{ box-shadow: var\(--ep-ring\); \}/, 'le focus reste visible');
});

test('le calendrier s’ouvre au clic à la souris, avec Entrée et Espace, pas avec une autre touche ; un refus ne casse rien', () => {
    const start = app.indexOf('function openNativePicker('), end = app.indexOf("document.addEventListener('focusout', restartUndoTimer)", start);
    const listeners = {};
    let opened = 0, prevented = 0, coarse = false, refused = false;
    const input = { showPicker() { if (refused) throw new Error('refus'); opened += 1; }, closest: selector => (selector === '.picker-companion > input' ? input : null) };
    vm.runInNewContext(app.slice(start, end), {
        document: { addEventListener: (type, listener) => { listeners[type] = listener; } },
        window: { matchMedia: () => ({ matches: coarse }) }
    });
    const key = name => listeners.keydown({ target: input, key: name, preventDefault() { prevented += 1; } });
    listeners.click({ target: input });
    key('Enter'); key(' '); key('Tab'); key('a');
    assert.deepEqual([opened, prevented], [3, 2]);
    listeners.click({ target: { closest: () => null } });
    coarse = true;
    listeners.click({ target: input });
    assert.equal(opened, 3, 'au doigt, le téléphone ouvre déjà son sélecteur');
    coarse = false; refused = true;
    assert.doesNotThrow(() => listeners.click({ target: input }));
});

test('chaque sélecteur a un nom, car son icône n’a pas de texte visible', () => {
    const pickers = [...`${html}\n${app}`.matchAll(/<label class="picker-companion">.*?<\/label>/g)].map(match => match[0]);
    assert.ok(pickers.length >= 14, `${pickers.length} sélecteurs`);
    for (const picker of pickers) {
        assert.match(picker, /<input type="(date|time)"/);
        assert.match(picker, /aria-label="Choisir (une|la|l['’])[^"]+"/, picker);
    }
});
