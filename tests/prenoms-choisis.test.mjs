// T22 (tour complet du 18/12/2026) : « Payé par » et « Partagé entre » montraient les prénoms choisis par la couleur
// seulement. Attendu : aria-pressed et un nom clair hors contexte. T76 : « Retirer Léa » sur chaque croix du budget.
import assert from 'node:assert/strict';
import { readFile } from './aides/lire-site.mjs';
import test from 'node:test';
import vm from 'node:vm';

const appSource = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
function body(name) {
    const start = appSource.indexOf(`function ${name}(`);
    assert.ok(start >= 0, name);
    return appSource.slice(start, appSource.indexOf('\n}\n', start) + 3);
}

function setup() {
    const elements = Object.fromEntries(['bud-payeurs-picker', 'bud-payeurs-hint', 'bud-beneficiaires-picker', 'bud-beneficiaires-hint'].map(id => [id, { innerHTML: '', style: {} }]));
    const context = vm.createContext({
        appData: { budgetPeople: ['Léa', 'Yanis "Y" <b>'] }, selectedPayeurs: ['Léa'], selectedBeneficiaires: ['Léa', 'Yanis "Y" <b>'],
        selectedShareParts: {}, getValidBudgetShare: () => 1, document: { getElementById: id => elements[id] }
    });
    vm.runInContext(['esc', 'actionAttrs', 'renderBudgetPeoplePicker', 'toggleBudPayeurAt', 'toggleBudBeneficiaryAt'].map(body).join('\n'), context);
    const chips = id => [...elements[id].innerHTML.matchAll(/<button[^>]*aria-pressed="(true|false)" aria-label="([^"]*)"/g)].map(match => [match[2], match[1]]);
    return { chips, run: code => vm.runInContext(code, context) };
}

test('chaque prénom dit son rôle et s’il est choisi ; l’état suit chaque appui', () => {
    const app = setup();
    app.run('renderBudgetPeoplePicker()');
    const yanis = 'Yanis &quot;Y&quot; &lt;b&gt;';
    assert.deepEqual(app.chips('bud-payeurs-picker'), [['Payé par Léa', 'true'], [`Payé par ${yanis}`, 'false']]);
    assert.deepEqual(app.chips('bud-beneficiaires-picker'), [['Partagé avec Léa', 'true'], [`Partagé avec ${yanis}`, 'true']]);

    app.run('toggleBudPayeurAt(1)');
    app.run('toggleBudBeneficiaryAt(0)');
    assert.deepEqual(app.chips('bud-payeurs-picker').map(chip => chip[1]), ['true', 'true']);
    assert.deepEqual(app.chips('bud-beneficiaires-picker').map(chip => chip[1]), ['false', 'true']);
    app.run('toggleBudBeneficiaryAt(1)');
    assert.deepEqual(app.chips('bud-beneficiaires-picker').map(chip => chip[1]), ['false', 'true'], 'il reste toujours une personne');
});

test('« Qui participe ? » : chaque croix nomme la personne à retirer', () => {
    assert.match(appSource, /aria-label="Retirer \$\{esc\(name\)\}">✕/);
    assert.doesNotMatch(appSource, /Retirer ce participant/);
});
