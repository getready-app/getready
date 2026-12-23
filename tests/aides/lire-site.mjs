// Lecture des fichiers du site pour les tests. L'appli est découpée en plusieurs fichiers (js/app.js, js/appli/ et js/pages/), mais
// beaucoup de tests lisent son code « de telle fonction jusqu'à la suivante ». Demander js/app.js donne donc tout le code, remis
// dans l'ordre d'avant le découpage (ordre-appli.txt). Un test n'a pas à savoir dans quel fichier se trouve une fonction, et rien
// n'échappe aux contrôles du code. Un élément absent de la liste (code récent) ou écrit deux fois reste à la suite de celui qui le précède.
// Les boutons de chaque page (BUDGET_ACTIONS…) sont remis dans la liste ACTIONS. js/appli/appels.js, qui ne fait que transmettre des
// appels, est laissé de côté : ses noms sont ceux des vraies fonctions.
import { readFile as lireFichier, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parse } from 'espree';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const APPLI = `${RACINE}js/app.js`;
const DOSSIERS = ['appli', 'pages'].map(nom => `${RACINE}js/${nom}/`);
const BOUTONS = /^\s*const (\w+_ACTIONS) = \{\n([\s\S]*?),?\n\};/m;

// Éléments de premier niveau d'un fichier, chacun avec les commentaires qui le précèdent. nom : ce qu'il déclare, sinon sa
// première ligne.
export function elements(code) {
    let depuis = 0;
    const liste = [], imports = [];
    for (const noeud of parse(code, { ecmaVersion: 'latest', sourceType: 'module', range: true }).body) {
        const saut = code.indexOf('\n', noeud.range[1]), fin = saut < 0 ? code.length : saut; // avec le commentaire en bout de ligne
        const texte = code.slice(depuis, fin);
        const contenu = noeud.type === 'ExportNamedDeclaration' ? noeud.declaration : noeud;
        const debut = noeud.range[0] - depuis;
        depuis = fin;
        if (noeud.type === 'ImportDeclaration') { imports.push(texte); continue; }
        liste.push({
            nom: contenu.id?.name || contenu.declarations?.[0].id.name || code.slice(...contenu.range).split('\n')[0],
            texte: texte.slice(0, debut) + code.slice(contenu.range[0], fin)
        });
    }
    if (liste.length) liste.at(-1).texte += code.slice(depuis); // fin de la dernière ligne
    return { liste, imports };
}

let code;
export function codeAppli() {
    code ??= (async () => {
        const noms = (await Promise.all(DOSSIERS.map(async dossier => (await readdir(dossier)).filter(nom => nom.endsWith('.js') && nom !== 'appels.js').sort().map(nom => dossier + nom)))).flat();
        const [ordre, principal, ...autres] = await Promise.all([new URL('./ordre-appli.txt', import.meta.url), APPLI, ...noms].map(chemin => lireFichier(chemin, 'utf8')));
        const rangs = ordre.trimEnd().split('\n');
        const rang = new Map(rangs.map((nom, index) => [nom, index]).filter(([nom]) => rangs.indexOf(nom) === rangs.lastIndexOf(nom)));
        const fichiers = [principal, ...autres].map(elements);
        const tout = fichiers.flatMap(({ liste }) => {
            let place = -1;
            return liste.map(element => ({ ...element, place: place = rang.get(element.nom) ?? place }));
        });
        const boutons = new Map(tout.filter(({ nom }) => nom.endsWith('_ACTIONS') && nom !== 'READ_ONLY_ACTIONS').map(({ texte }) => BOUTONS.exec(texte).slice(1)));
        const reste = tout.filter(({ nom }) => !boutons.has(nom));
        return [...fichiers[0].imports, ...reste.sort((a, b) => a.place - b.place).map(({ texte }) => `\n${texte.replace(/^\n+/, '\n')}`)].join('').replace(/^ {4}\.\.\.(\w+_ACTIONS),$/gm, (ligne, nom) => `${boutons.get(nom)},`);
    })();
    return code;
}

export async function readFile(chemin, ...options) {
    const adresse = chemin instanceof URL ? fileURLToPath(chemin) : String(chemin);
    return adresse === APPLI ? codeAppli() : lireFichier(chemin, ...options);
}
