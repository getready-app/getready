// T26 et T59 (tour complet du 18/12/2026) : menu réduit, le logo était coupé, « GetReady » passait sous le bouton, et après
// un rechargement le bouton s'appelait encore « Réduire le menu ».
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [appSource, css, force] = await Promise.all(['js/app.js', 'css/epure.css', 'css/epure-force.css'].map(read));
function body(name) {
    const start = appSource.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    return appSource.slice(start, appSource.indexOf('\n}\n', start) + 3);
}

test('menu réduit : la marque seule, centrée, et le bouton dessous', () => {
    assert.match(css, /body\.sidebar-collapsed \.nav-brand \{ justify-content: center;/);
    assert.match(css, /body\.sidebar-collapsed \.nav-brand \.brand-type \{ display: none; \}/);
    assert.match(force, /body\.sidebar-collapsed \.nav-brand \{ margin: 8px 0 46px !important; \}/, 'place du bouton');
    assert.match(force, /body\.sidebar-collapsed \.nav-collapse-button \{ top: 70px !important; right: 0 !important; left: 0 !important;/);
});

test('le bouton porte le bon nom au clic et après un rechargement', () => {
    const classes = new Set(), attributes = {}, store = {};
    const context = vm.createContext({
        localStorage: { setItem(key, value) { store[key] = value; } },
        document: {
            body: { classList: { contains: name => classes.has(name), toggle(name) { if (classes.delete(name)) return false; classes.add(name); return true; } } },
            querySelector: () => ({ setAttribute(name, value) { attributes[name] = value; } })
        }
    });
    vm.runInContext(`${body('labelSidebarButton')}\n${body('toggleSidebar')}`, context);
    vm.runInContext('toggleSidebar()', context);
    assert.deepEqual({ ...attributes }, { 'aria-expanded': 'false', 'aria-label': 'Développer le menu' });
    assert.equal(store.getready_sidebar_collapsed, 'true');
    vm.runInContext('toggleSidebar()', context);
    assert.deepEqual({ ...attributes }, { 'aria-expanded': 'true', 'aria-label': 'Réduire le menu' });
    classes.add('sidebar-collapsed');
    vm.runInContext('labelSidebarButton()', context);
    assert.equal(attributes['aria-label'], 'Développer le menu');
    assert.match(appSource, /'getready_sidebar_collapsed'\) === 'true'\); \} catch \{\}\s*labelSidebarButton\(\);/, 'au démarrage aussi');
});
