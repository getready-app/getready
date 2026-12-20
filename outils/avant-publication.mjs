// À lancer avant de mettre le site en ligne : npm run avant-publication
// Refuse (code 1) tant qu'une information de la page de confidentialité reste à compléter.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const informationsManquantes = html => [...new Set([...html.matchAll(/data-a-completer="([^"]+)"/g)].map(trouvee => trouvee[1]))];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const manquantes = informationsManquantes(await readFile(new URL('../confidentialite.html', import.meta.url), 'utf8'));
    if (manquantes.length) {
        console.error(`Pas prêt pour la mise en ligne. À compléter dans confidentialite.html : ${manquantes.join(', ')}.`);
        process.exitCode = 1;
    } else console.log('Page de confidentialité complète.');
}
