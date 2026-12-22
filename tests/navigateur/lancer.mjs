// Lance des parcours dans Chrome, l'un après l'autre : node tests/navigateur/lancer.mjs [nom…] (tous par défaut).
// CONSTRUIT=1 : sur la version construite (npm run build avant). Code de sortie 1 si un contrôle rate.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';

const DOSSIER = new URL('./', import.meta.url);
const TOUS = readdirSync(DOSSIER).filter(nom => nom.endsWith('.mjs') && !['lib.mjs', 'lancer.mjs'].includes(nom)).map(nom => nom.slice(0, -4)).sort();
const demandes = process.argv.slice(2);
const inconnus = demandes.filter(nom => !TOUS.includes(nom));
if (inconnus.length) {
    console.error(`Parcours inconnus : ${inconnus.join(', ')}. Connus : ${TOUS.join(', ')}`);
    process.exit(2);
}
const parcours = demandes.length ? demandes : TOUS;
const LIMITE_MS = 7 * 60 * 1000;

let rates = 0;
for (const nom of parcours) {
    const debut = Date.now();
    const sortie = await new Promise(resolve => {
        const enfant = spawn(process.execPath, [new URL(`./${nom}.mjs`, DOSSIER).pathname], { stdio: ['ignore', 'pipe', 'pipe'] });
        let texte = '';
        enfant.stdout.on('data', morceau => { texte += morceau; });
        enfant.stderr.on('data', morceau => { texte += morceau; });
        const minuteur = setTimeout(() => { texte += '\nERREUR délai dépassé'; enfant.kill('SIGKILL'); }, LIMITE_MS);
        enfant.on('close', code => { clearTimeout(minuteur); resolve({ code, texte }); });
    });
    const total = sortie.texte.match(/^TOTAL .*$/m)?.[0] || 'PAS DE TOTAL';
    const problemes = sortie.texte.split('\n').filter(ligne => /RATÉ|ERREUR/.test(ligne));
    const bon = sortie.code === 0 && !problemes.length && total !== 'PAS DE TOTAL';
    if (!bon) rates++;
    console.log(`${bon ? '✔' : '✖'} ${nom} : ${total} (${Math.round((Date.now() - debut) / 1000)} s)`);
    for (const ligne of problemes.slice(0, 6)) console.log(`    ${ligne.trim().slice(0, 300)}`);
    // Parcours arrêté sans résultat : ses dernières lignes disent pourquoi.
    if (total === 'PAS DE TOTAL') for (const ligne of sortie.texte.trim().split('\n').slice(-12)) console.log(`    ${ligne.slice(0, 300)}`);
}
console.log(`\n${parcours.length - rates} parcours sur ${parcours.length} sans écart${process.env.CONSTRUIT ? ' (version construite)' : ''}.`);
process.exitCode = rates ? 1 : 0;
