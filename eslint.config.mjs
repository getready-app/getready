// Relecture automatique du code (lot 1a, 22/12/2026) : npm run lint, et à chaque demande de fusion sur GitHub.
// But : les erreurs probables (nom inconnu, variable jamais utilisée, code jamais atteint…), pas la mise en forme.
import js from '@eslint/js';
import globals from 'globals';

const regles = {
    ...js.configs.recommended.rules,
    'no-unused-vars': ['error', { args: 'after-used', argsIgnorePattern: '^_', caughtErrors: 'none', ignoreRestSiblings: true }],
    'no-empty': ['error', { allowEmptyCatch: true }],
    'no-var': 'error',
    'no-eval': 'error',
    'no-implied-eval': 'error',
    eqeqeq: ['error', 'always', { null: 'ignore' }]
};

export default [
    { ignores: ['dist/', 'vendor/', 'node_modules/', 'flight-api/node_modules/', 'flight-api/.wrangler/'] },
    { linterOptions: { reportUnusedDisableDirectives: 'error' } },
    { files: ['js/**/*.js'], languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.browser }, rules: regles },
    { files: ['js/pwa.js', 'js/flight-api-config.js'], languageOptions: { sourceType: 'script' } },
    { files: ['sw.js'], languageOptions: { ecmaVersion: 'latest', sourceType: 'script', globals: globals.serviceworker }, rules: regles },
    { files: ['flight-api/src/**/*.js'], languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.serviceworker }, rules: regles },
    { files: ['**/*.mjs'], languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.node, WebSocket: 'readonly' } }, rules: regles },
    // Les tests relisent le code tel qu'il est écrit, retraits compris : ces espaces sont voulus.
    { files: ['tests/**/*.mjs'], rules: { 'no-regex-spaces': 'off' } },
    { files: ['outils/donnees-fictives/**/*.mjs'], languageOptions: { globals: { ...globals.node, ...globals.browser } } }
];
