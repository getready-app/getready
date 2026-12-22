// Serveur local du mode « données fictives » (phase 1, décision docs/decisions/0002-donnees-fictives.md).
//
// À quoi il sert : faire tourner le VRAI site (index.html, js/app.js, js/firebase-sync.js) sur
// http://127.0.0.1:8010, mais branché sur une fausse base Firebase gardée dans le navigateur.
// Lancement : npm run fictif   (mode d'emploi : outils/donnees-fictives/LISEZMOI.md)
//
// Comment : js/firebase-sync.js charge le SDK Firebase avec import(), depuis le dossier du site
// vendor/firebase-<version>/. Dans la page qu'il sert, et SEULEMENT là,
// ce serveur ajoute une « import map » : une petite table qui dit au navigateur « quand le code demande
// telle adresse, charge plutôt tel fichier ». Les 3 adresses du SDK mènent ainsi aux faux modules de
// outils/donnees-fictives/firebase/. Aucun fichier du site n'est modifié.
//
// Les verrous de sécurité (tous testés dans tests/donnees-fictives-*.test.mjs) :
// - il écoute seulement sur 127.0.0.1 (l'ordinateur lui-même, jamais le réseau Wi-Fi), sauf avec --telephone :
//   mode d'essai éteint par défaut, sur l'adresse Wi-Fi privée, avec un lien à code secret et un arrêt au bout de 2 h ;
// - il refuse les ports du vrai mode : 8000, 5500 et ceux autorisés par le Worker de vols ;
// - il ne sert jamais le vrai SDK (vendor/firebase-…) : à la place, un module qui s'arrête avec une erreur. Si
//   l'import map ne marchait pas, l'appli afficherait « Connexion impossible pour le moment » (elle échoue « fermée ») ;
// - il ajoute une règle de sécurité du navigateur (CSP) : scripts de ce site seulement, aucun appel vers Firebase ;
// - il ne sert que les fichiers du dépôt : jamais « .. », un fichier caché (.git, .env…), node_modules,
//   ni un fichier rangé à côté du dépôt (comme la vraie copie de sauvegarde du voyage) ;
// - le vrai sw.js et la vraie configuration du Worker ne sont jamais servis, quelle que soit la façon d'écrire
//   l'adresse (le choix se fait sur le vrai fichier visé, après realpath) ;
// - la recherche de vol répond avec des vols inventés (vols.mjs), sans appeler le vrai service.
//
// Aucune dépendance : seulement des modules intégrés à Node.

import { randomBytes, timingSafeEqual } from 'node:crypto';
import http from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { normaliserNumero, rechercherVolFictif } from './vols.mjs';

// ---------- Réglages ----------

export const HOTE = '127.0.0.1';
export const PORT_PAR_DEFAUT = 8010;
// Mode téléphone (--telephone) : durée maximale, nom du cookie, et seuls fichiers servis (ceux de l'appli).
export const DUREE_TELEPHONE_MS = 2 * 60 * 60 * 1000;
const COOKIE_TELEPHONE = 'getready_telephone';
const SERVIS_AU_TELEPHONE = [/^\/(css|js|images|vendor)\//, /^\/outils\/donnees-fictives\/(firebase\/)?[\w-]+\.mjs$/, /^\/(manifest\.json|sw\.js|confidentialite\.html)$/];
// Ports du vrai mode, toujours refusés (en plus de ceux lus dans flight-api/wrangler.toml).
export const PORTS_TOUJOURS_REFUSES = Object.freeze([8000, 5500]);
// Racine du dépôt : deux dossiers au-dessus de ce fichier.
export const RACINE_DEPOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const TEXTE_BANDEAU = "Données fictives — rien n'est enregistré en ligne";
export const PREFIXE_TITRE = '[Données fictives]';
// Adresse donnée à la recherche de vol (window.CAP_COMMUN_FLIGHT_API_URL) : même site, jamais le Worker.
export const URL_VOLS_FICTIFS = '/__fictif/vols';
export const CHEMIN_REINITIALISER = '/__fictif/reinitialiser';

// Dossier du vrai SDK, hébergé avec le site. Le numéro de version vient après.
const BASE_SDK = '/vendor/firebase-';
// Pour chaque fichier du SDK demandé par js/firebase-sync.js : le faux module qui le remplace.
export const FAUX_MODULES = Object.freeze({
    'firebase-app.js': '/outils/donnees-fictives/firebase/firebase-app.mjs',
    'firebase-auth.js': '/outils/donnees-fictives/firebase/firebase-auth.mjs',
    'firebase-firestore.js': '/outils/donnees-fictives/firebase/firebase-firestore.mjs'
});

// Types de fichiers servis (les autres sont refusés, par exemple .log, .toml ou .html).
// Le HTML n'est jamais servi tel quel : seule la page d'accueil, préparée, l'est (voir plus bas). Une exception : la page de
// confidentialité, qui ne contient aucun script.
const TYPES = Object.freeze({
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/plain; charset=utf-8'
});
const TYPE_HTML = 'text/html; charset=utf-8';
const TYPE_TEXTE = 'text/plain; charset=utf-8';
const TYPE_JSON = 'application/json; charset=utf-8';
const TAILLE_MAX_RECHERCHE = 10_000; // octets : une recherche de vol fait moins de 100 octets

// ---------- Préparation de la page ----------

// Lit FIREBASE_VERSION dans le texte de js/firebase-sync.js, et vérifie que le SDK est toujours chargé
// comme on le pense. Sinon, le serveur refuse de démarrer : mieux vaut une erreur claire qu'une
// import map qui ne remplacerait rien.
export function lireVersionFirebase(source) {
    const texte = String(source ?? '');
    const version = texte.match(/^const FIREBASE_VERSION = ['"](\d+\.\d+\.\d+)['"];/m)?.[1];
    if (!version) {
        throw new Error('FIREBASE_VERSION introuvable dans js/firebase-sync.js : impossible de savoir quelles adresses du SDK remplacer.');
    }
    if (!/^const FIREBASE_BASE = `\.\.\/vendor\/firebase-\$\{FIREBASE_VERSION\}`;/m.test(texte)) {
        throw new Error('FIREBASE_BASE ne vaut plus ../vendor/firebase-${FIREBASE_VERSION} dans js/firebase-sync.js : le mode fictif doit être revu.');
    }
    for (const fichier of Object.keys(FAUX_MODULES)) {
        if (!texte.includes('import(`${FIREBASE_BASE}/' + fichier + '`)')) {
            throw new Error(`Chargement de ${fichier} introuvable dans js/firebase-sync.js : le mode fictif doit être revu.`);
        }
    }
    return version;
}

// L'import map : adresse du vrai SDK (vendor/) -> faux module servi par ce serveur.
export function construireImportMap(versionFirebase) {
    if (!/^\d+\.\d+\.\d+$/.test(String(versionFirebase ?? ''))) {
        throw new Error('FIREBASE_VERSION manquante ou mal écrite : impossible de construire l’import map.');
    }
    const imports = {};
    for (const [fichier, fauxModule] of Object.entries(FAUX_MODULES)) {
        imports[`${BASE_SDK}${versionFirebase}/${fichier}`] = fauxModule;
    }
    return { imports };
}

// La règle de sécurité du navigateur (Content Security Policy). Elle s'ajoute à celle du site (index.html) : le
// navigateur applique les deux, donc la plus sévère l'emporte. L'import map est placée avant les deux.
// - script-src 'self' : seulement les scripts de ce site (le vrai SDK en fait partie : c'est servirFichier qui ne le donne jamais) ;
// - connect-src : appels autorisés = ce site + météo (Open-Meteo) + carte (OpenFreeMap, Photon) + taux de change (open.er-api.com).
//   Firebase et le Worker (vols, liens courts) ne sont PAS dans la liste : ils sont bloqués ;
// - frame-src : cartes Google intégrées (iframes construites par js/app.js).
// Avec sansExterne : tout ce qui sort du site est bloqué (pour voir les messages « hors ligne »).
export function construireCsp({ sansExterne = false } = {}) {
    return [
        "script-src 'self'",
        sansExterne ? "connect-src 'self'" : "connect-src 'self' https://api.open-meteo.com https://tiles.openfreemap.org https://photon.komoot.io https://open.er-api.com",
        sansExterne ? "frame-src 'self'" : 'frame-src https://www.google.com https://maps.google.com',
        "object-src 'none'",
        "base-uri 'self'"
    ].join('; ');
}

// Style du bandeau. Tout est dans la couche « epure-force » (voir css/app.css) : ses !important passent
// avant ceux de l'ancien CSS, en particulier css/base.css qui cache tout sauf l'écran de connexion
// (« html.auth-required body > :not(#auth-gate) { visibility:hidden!important } »).
// Place : le bandeau est le premier élément de la page et colle en haut (sticky) en gardant sa place ;
// la barre du haut et l'écran de connexion commencent juste en dessous ; la barre de navigation du bas
// n'est pas touchée. Sur ordinateur, il se décale à droite de la barre latérale.
// Hauteur : 26 px (38 px sur 2 lignes pour les écrans de 420 px et moins), plus l'encoche éventuelle.
const CSS_BANDEAU = `@layer epure-force {
    :root { --getready-fictif-hauteur: calc(26px + env(safe-area-inset-top, 0px)) !important; }
    .getready-fictif-bandeau { position: sticky !important; top: 0 !important; z-index: 10001 !important; display: block !important; visibility: visible !important; pointer-events: none !important; box-sizing: border-box !important; height: var(--getready-fictif-hauteur) !important; margin: 0 !important; padding: env(safe-area-inset-top, 0px) max(12px, env(safe-area-inset-right, 0px)) 0 max(12px, env(safe-area-inset-left, 0px)) !important; overflow: hidden !important; white-space: nowrap !important; text-overflow: ellipsis !important; text-align: center !important; font-family: system-ui, -apple-system, "Segoe UI", sans-serif !important; font-size: 12px !important; font-weight: 600 !important; font-style: normal !important; line-height: 26px !important; letter-spacing: 0 !important; color: #3a2a00 !important; background: #ffe7a0 !important; box-shadow: inset 0 -1px 0 #d9b44a !important; }
    html:not(.auth-required) .getready-fictif-bandeau { z-index: 990 !important; }
    .auth-gate { top: var(--getready-fictif-hauteur) !important; }
    .app-topbar { top: var(--getready-fictif-hauteur) !important; }
    @media (max-width: 420px) {
        :root { --getready-fictif-hauteur: calc(38px + env(safe-area-inset-top, 0px)) !important; }
        .getready-fictif-bandeau { display: flex !important; align-items: center !important; justify-content: center !important; white-space: normal !important; font-size: 11.5px !important; line-height: 15px !important; }
    }
    @media (min-width: 1080px) {
        html:not(.auth-required) .getready-fictif-bandeau { margin-left: var(--ep-sidebar, 0px) !important; }
        html:not(.auth-required) body.sidebar-collapsed .getready-fictif-bandeau { margin-left: var(--ep-sidebar-collapsed, 0px) !important; }
    }
    /* Téléphone et tablette : les boutons du haut sont posés dans la page, qui commence déjà sous le bandeau. */
    @media (max-width: 1079px) { .app-topbar { top: 0 !important; } }
    /* Site ajouté à l'écran d'accueil : petite pastille au-dessus des onglets, pour voir le vrai haut de l'écran. */
    @media (display-mode: standalone) and (max-width: 1079px) {
        :root { --getready-fictif-hauteur: 0px !important; }
        .getready-fictif-bandeau { position: fixed !important; top: auto !important; bottom: calc(68px + env(safe-area-inset-bottom, 0px)) !important; left: 50% !important; width: max-content !important; height: 18px !important; padding: 0 10px !important; border-radius: 999px !important; transform: translateX(-50%) !important; font-size: 10px !important; line-height: 18px !important; opacity: .9 !important; box-shadow: none !important; }
    }
}`;
// Notes sur les z-index : 10001 passe au-dessus de l'écran de connexion (10000) ; une fois connecté,
// 990 laisse les fenêtres (.modal, 1000) et le bandeau « Annuler » (1200) passer devant.

// JSON sans « < », pour qu'il ne puisse jamais fermer la balise <script> qui le contient.
function jsonPourHtml(valeur) {
    return JSON.stringify(valeur).replace(/</g, '\\u003c');
}

// Prépare index.html pour le mode fictif. Fonction « pure » : elle reçoit le texte de la page et
// renvoie un nouveau texte, sans lire de fichier (facile à tester).
// options : { versionFirebase, sansExterne, sansImportmap }
// Ajouts, dans cet ordre dans la page :
//   1. dans <head>, juste après <meta charset> : la balise du mode fictif, l'import map et le style
//      du bandeau (l'import map doit être lue avant le premier <script type="module">) ;
//   2. le titre devient « [Données fictives] … » ;
//   3. juste avant </head>, donc APRÈS l'import map et après le petit script en ligne d'index.html :
//      la CSP. Placée plus haut, elle bloquerait ces deux scripts en ligne ;
//   4. juste après <body> : le bandeau.
// Le reste de la page ne change pas, et aucun JavaScript n'est ajouté (l'import map est du JSON).
export function preparerPage(html, options = {}) {
    const { versionFirebase, sansExterne = false, sansImportmap = false, telephone = '' } = options;
    const page = String(html ?? '');

    const head = page.match(/<head(\s[^>]*)?>/i);
    const finHead = page.search(/<\/head>/i);
    if (!head || finHead < head.index) throw new Error('La page n’a pas de <head> … </head> : impossible d’y ajouter le mode fictif.');
    const body = page.match(/<body(\s[^>]*)?>/i);
    if (!body || body.index < finHead) throw new Error('La page n’a pas de <body> : impossible d’y ajouter le bandeau.');
    if (/<script\b[^>]*type\s*=\s*["']?importmap/i.test(page)) {
        throw new Error('La page contient déjà une import map : le navigateur n’en lit qu’une, le mode fictif doit être revu.');
    }
    const titre = page.match(/<title>([\s\S]*?)<\/title>/i);
    if (!titre || titre.index > finHead) throw new Error('La page n’a pas de <title> dans <head>.');

    // Point d'insertion dans <head> : après <meta charset> s'il est là, sinon juste après <head>.
    const finBaliseHead = head.index + head[0].length;
    const charset = page.slice(finBaliseHead, finHead).match(/<meta\s+charset\s*=\s*["']?[\w-]+["']?\s*\/?>/i);
    const insertionHead = charset ? finBaliseHead + charset.index + charset[0].length : finBaliseHead;
    const premierModule = page.search(/<script\b[^>]*type\s*=\s*["']?module/i);
    if (premierModule >= 0 && premierModule < insertionHead) {
        throw new Error('Un module est chargé avant <meta charset> : l’import map arriverait trop tard.');
    }

    const debutHead = [
        '',
        '    <!-- Mode données fictives : ajouté par outils/donnees-fictives/serveur.mjs, absent du site publié. -->',
        '    <meta name="getready-donnees-fictives" content="1">',
        // L'adresse exacte du mode téléphone : le faux Firebase refuse toute autre adresse que celle-ci ou le Mac.
        ...(telephone ? [`    <meta name="getready-telephone" content="${telephone}">`] : []),
        ...(sansImportmap ? [] : [`    <script type="importmap">${jsonPourHtml(construireImportMap(versionFirebase))}</script>`]),
        `    <style>${CSS_BANDEAU}</style>`
    ].join('\n');
    const titreActuel = titre[1].trim();
    const nouveauTitre = titreActuel.startsWith(PREFIXE_TITRE) ? titreActuel : `${PREFIXE_TITRE} ${titreActuel}`;
    const csp = `    <meta http-equiv="Content-Security-Policy" content="${construireCsp({ sansExterne })}">\n`;
    const bandeau = `\n    <aside class="getready-fictif-bandeau" aria-label="Mode données fictives">${TEXTE_BANDEAU}</aside>`;

    // Modifications appliquées de la fin vers le début : les positions déjà calculées restent justes.
    const modifications = [
        { debut: insertionHead, fin: insertionHead, texte: debutHead },
        { debut: titre.index, fin: titre.index + titre[0].length, texte: `<title>${nouveauTitre}</title>` },
        { debut: finHead, fin: finHead, texte: csp },
        { debut: body.index + body[0].length, fin: body.index + body[0].length, texte: bandeau }
    ].sort((a, b) => b.debut - a.debut);
    let resultat = page;
    for (const { debut, fin, texte } of modifications) {
        resultat = resultat.slice(0, debut) + texte + resultat.slice(fin);
    }
    return resultat;
}

// ---------- Fichiers de remplacement ----------

// Remplace js/flight-api-config.js : la recherche de vol appelle ce serveur, jamais le vrai Worker.
const CONFIG_VOLS_FICTIFS = `// Fichier de remplacement servi par outils/donnees-fictives/serveur.mjs (mode données fictives).
// La recherche de vol appelle le serveur local (vols inventés), jamais le vrai relais de vols.
window.CAP_COMMUN_FLIGHT_API_URL = '${URL_VOLS_FICTIFS}';
`;

// Remplace sw.js (sauf avec --avec-sw) : pendant le travail de design, on veut toujours la dernière
// version des fichiers. Ce service worker vide les caches de cette adresse, se désinscrit et recharge
// les onglets qu'un ancien service worker contrôlait encore.
// Le vrai SDK Firebase n'est jamais servi : ce module s'arrête tout de suite avec une erreur.
const SDK_REFUSE = `// Servi par outils/donnees-fictives/serveur.mjs à la place du vrai SDK (mode données fictives).
throw new Error('Mode données fictives : le vrai SDK est refusé.');
`;

const SW_NEUTRE = `// Service worker neutre du mode données fictives (servi par outils/donnees-fictives/serveur.mjs).
// Il vide les caches de cette adresse, se désinscrit et recharge les onglets qu'un ancien service
// worker contrôlait. Pour essayer le vrai sw.js : npm run fictif -- --avec-sw
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const noms = await caches.keys();
        await Promise.all(noms.map(nom => caches.delete(nom)));
        await self.registration.unregister();
        const onglets = await self.clients.matchAll({ type: 'window' });
        for (const onglet of onglets) onglet.navigate(onglet.url).catch(() => {});
    })());
});
`;

// ---------- Ports ----------

// Ports interdits : 8000, 5500 et le port de chaque adresse de ALLOWED_ORIGINS (flight-api/wrangler.toml).
// Sur ces adresses, le vrai site parle au vrai Firebase : les données fictives ne doivent jamais s'y mélanger.
export function lirePortsInterdits(texteWrangler) {
    const liste = String(texteWrangler ?? '').match(/^\s*ALLOWED_ORIGINS\s*=\s*"([^"]*)"/m)?.[1];
    if (liste === undefined) {
        throw new Error('ALLOWED_ORIGINS introuvable dans flight-api/wrangler.toml : impossible de vérifier les ports interdits.');
    }
    const ports = new Set(PORTS_TOUJOURS_REFUSES);
    for (const origine of liste.split(',').map(texte => texte.trim()).filter(Boolean)) {
        const adresse = new URL(origine);
        ports.add(Number(adresse.port || (adresse.protocol === 'https:' ? 443 : 80)));
    }
    return ports;
}

function verifierPort(port, portsInterdits) {
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
        throw new Error(`Numéro de port invalide : ${port}.`);
    }
    if (portsInterdits.has(port)) {
        throw new Error(`Le port ${port} est réservé au vrai mode (vrai Firebase, ou adresse autorisée par le Worker de vols). Prends par exemple le port ${PORT_PAR_DEFAUT}.`);
    }
}

// ---------- Lecture des adresses demandées ----------

const refus = (statut, message) => ({ erreur: { statut, message } });

// Vérifie l'adresse demandée AVANT tout accès au disque.
// Renvoie { chemin, segments, finitParBarre } (chemin décodé, découpé en morceaux ; finitParBarre : l'adresse se
// termine par « / ») ou { erreur: { statut, message } }.
export function analyserChemin(cible) {
    const brut = String(cible ?? '');
    // Seulement « /quelque-chose » : pas d'adresse complète (http://…), pas de « //… ».
    if (!brut.startsWith('/') || brut.startsWith('//')) return refus(400, 'Adresse invalide.');
    const chemin = brut.split(/[?#]/, 1)[0];
    // « .. » sert à remonter d'un dossier : toujours refusé, même encodé (%2e = « . », %2f = « / »,
    // %5c = « \ », %00 = caractère nul).
    if (chemin.includes('..') || /%(2e|2f|5c|00)/i.test(chemin)) return refus(403, 'Chemin refusé.');
    let decode;
    try {
        decode = decodeURIComponent(chemin);
    } catch {
        return refus(400, 'Adresse invalide.');
    }
    if (decode.includes('..') || decode.includes('\\') || decode.includes('\0') || decode.includes('//')) {
        return refus(403, 'Chemin refusé.');
    }
    const segments = decode.split('/').slice(1);
    const finitParBarre = segments.at(-1) === '';
    if (finitParBarre) segments.pop(); // « /dossier/ » -> [« dossier »]
    for (const segment of segments) {
        // Fichiers et dossiers cachés (.git, .env, .claude, .wrangler, .dev.vars…) et paquets npm : jamais.
        if (segment.startsWith('.') || segment === 'node_modules') return refus(403, 'Chemin refusé.');
    }
    return { chemin: decode, segments, finitParBarre };
}

// Vrai si « chemin » est un fichier situé DANS « racine » (pas la racine elle-même, pas à côté).
function estDansLeDepot(racine, chemin) {
    const relatif = path.relative(racine, chemin);
    if (relatif === '' || relatif.startsWith('..') || path.isAbsolute(relatif)) return false;
    return !relatif.split(path.sep).some(morceau => morceau.startsWith('.') || morceau === 'node_modules');
}

// ---------- Réponses ----------

function envoyer(res, statut, type, contenu) {
    res.statusCode = statut;
    res.setHeader('Content-Type', type);
    res.setHeader('Content-Length', Buffer.byteLength(contenu));
    res.end(contenu); // pour une requête HEAD, Node n'envoie pas le contenu
}
const envoyerTexte = (res, statut, message) => envoyer(res, statut, TYPE_TEXTE, message);
const envoyerJson = (res, statut, objet) => envoyer(res, statut, TYPE_JSON, JSON.stringify(objet));

// Lit le corps d'une requête POST, en refusant au-delà de « limite » octets (renvoie alors null).
function lireCorps(req, limite) {
    return new Promise((resolve, reject) => {
        const morceaux = [];
        let taille = 0;
        req.on('data', morceau => {
            taille += morceau.length;
            if (taille > 1_000_000) req.destroy(); // abus manifeste : on coupe
            else if (taille <= limite) morceaux.push(morceau);
        });
        req.on('end', () => resolve(taille > limite ? null : Buffer.concat(morceaux).toString('utf8')));
        req.on('error', reject);
    });
}

// Recherche de vol : mêmes chemin, méthode, contrôles et format de réponse que le vrai Worker
// (flight-api/src/index.js), mais avec les vols inventés de vols.mjs.
async function repondreRechercheDeVol(req, res) {
    if (req.method !== 'POST') return envoyerJson(res, 404, { error: 'Adresse introuvable.' });
    const texte = await lireCorps(req, TAILLE_MAX_RECHERCHE);
    if (texte === null) return envoyerJson(res, 413, { error: 'Requête trop grosse.' });
    let entree;
    try {
        entree = JSON.parse(texte);
    } catch {
        return envoyerJson(res, 400, { error: 'Requête invalide.' });
    }
    const numero = normaliserNumero(entree?.flightNumber);
    const date = String(entree?.date ?? '');
    if (!/^[A-Z0-9]{3,10}$/.test(numero) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return envoyerJson(res, 400, { error: 'Indique un numéro de vol et une date valides.' });
    }
    const { statut, corps } = rechercherVolFictif({ numero, date });
    return envoyerJson(res, statut, corps);
}

// Lien Google Maps court : mêmes réponses que le vrai relais, sans contacter Google. « …/fictif-point » donne des coordonnées,
// « …/fictif-adresse » une adresse, tout autre lien court rien.
async function repondreLienCourt(req, res) {
    if (req.method !== 'POST') return envoyerJson(res, 404, { error: 'Adresse introuvable.' });
    let lien = '';
    try { lien = String(JSON.parse(await lireCorps(req, TAILLE_MAX_RECHERCHE))?.link ?? ''); } catch { /* refusé plus bas */ }
    if (!/^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\/[\w-]{6,40}/.test(lien)) return envoyerJson(res, 400, { error: 'Ce n’est pas un lien court de Google Maps.' });
    const place = lien.includes('/fictif-point') ? '48.636,-1.5115' : lien.includes('/fictif-adresse') ? 'Grande Rue, Le Mont-Saint-Michel' : null;
    return envoyerJson(res, 200, { place });
}

// Relit index.html et js/firebase-sync.js à chaque fois : une modification du design se voit tout de suite.
async function lirePagePreparee(contexte) {
    const { racine, reglages } = contexte;
    const html = await readFile(path.join(racine, 'index.html'), 'utf8');
    let versionFirebase;
    if (!reglages.sansImportmap) {
        // Version construite : js/firebase-sync.js est fondu dans dist/assets/ ; la version se lit dans le code source.
        const source = await readFile(path.join(racine, 'js', 'firebase-sync.js'), 'utf8').catch(() => readFile(path.join(RACINE_DEPOT, 'js', 'firebase-sync.js'), 'utf8'));
        versionFirebase = lireVersionFirebase(source);
    }
    return preparerPage(html, { versionFirebase, sansExterne: reglages.sansExterne, sansImportmap: reglages.sansImportmap, telephone: contexte.telephone?.hote });
}

// Sert un fichier ordinaire du dépôt, après toutes les vérifications.
async function servirFichier(res, contexte, segments, finitParBarre) {
    const type = TYPES[path.extname(segments.at(-1) ?? '').toLowerCase()];
    if (!type) return envoyerTexte(res, 404, 'Fichier introuvable.');
    // « /sw.js/ » : une barre finale désigne un dossier. Comme un serveur ordinaire, on ne sert pas le fichier
    // (sinon path.resolve retirerait la barre et servirait le fichier sous un autre nom).
    if (finitParBarre) return envoyerTexte(res, 404, 'Fichier introuvable.');
    // Version construite (--construit) : le faux Firebase et les données inventées (outils/donnees-fictives/) restent
    // dans le dépôt ; servis de là, comme en mode normal.
    const fictif = contexte.construit && segments[0] === 'outils' && segments[1] === 'donnees-fictives';
    const base = fictif ? path.join(contexte.depot, 'outils', 'donnees-fictives') : contexte.racine;
    const demande = path.resolve(base, ...(fictif ? segments.slice(2) : segments));
    if (!estDansLeDepot(base, demande)) return envoyerTexte(res, 403, 'Chemin refusé.');
    // Panne simulée : cette icône n'est demandée que par l'installation du mode hors connexion.
    if (contexte.pannes.reste > 0 && path.basename(demande) === 'icon-512-maskable.png') {
        contexte.pannes.reste -= 1;
        return envoyerTexte(res, 503, 'Panne simulée.');
    }
    let reel;
    try {
        // realpath suit les liens symboliques : un lien qui sortirait du dépôt est refusé juste après.
        reel = await realpath(demande);
    } catch {
        return envoyerTexte(res, 404, 'Fichier introuvable.');
    }
    if (!estDansLeDepot(base, reel)) return envoyerTexte(res, 403, 'Chemin refusé.');
    // Remplacements décidés sur le VRAI fichier visé (chemin rendu par realpath), et pas sur le texte de l'adresse.
    // Le disque du Mac ignore les majuscules et ramène certains caractères spéciaux à des lettres simples
    // (« ſw.js » ou « ﬂight-api-config.js » désignent sw.js et flight-api-config.js) ; un lien peut aussi pointer
    // vers ces fichiers. Quelle que soit l'adresse, le vrai sw.js et la vraie configuration du Worker ne sortent pas.
    if (reel === path.join(contexte.racine, 'js', 'flight-api-config.js')) {
        return envoyer(res, 200, TYPES['.js'], CONFIG_VOLS_FICTIFS);
    }
    if (reel === path.join(contexte.racine, 'sw.js') && !contexte.reglages.avecSw) {
        return envoyer(res, 200, TYPES['.js'], SW_NEUTRE);
    }
    // Le vrai SDK (vendor/firebase-…) ne sort jamais, quelle que soit la façon d'écrire l'adresse. Réponse 200, pour
    // que le vrai sw.js (--avec-sw) puisse quand même s'installer.
    const [dossier, sousDossier = ''] = path.relative(contexte.racine, reel).toLowerCase().split(path.sep);
    if (dossier === 'vendor' && sousDossier.startsWith('firebase-')) return envoyer(res, 200, TYPES['.js'], SDK_REFUSE);
    const infos = await stat(reel);
    if (!infos.isFile()) return envoyerTexte(res, 404, 'Fichier introuvable.');
    return envoyer(res, 200, type, await readFile(reel));
}

// ---------- Mode téléphone ----------

// Adresses d'un réseau privé (maison), ou de cette machine. Une adresse publique est toujours refusée.
export function estAdressePrivee(adresse) {
    const texte = String(adresse ?? '').replace(/^::ffff:/i, '');
    const parties = texte.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)?.slice(1).map(Number);
    if (!parties || parties.some(partie => partie > 255)) return false;
    const [a, b] = parties;
    return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

// L'adresse Wi-Fi ou câble du Mac. en0 d'abord : c'est le Wi-Fi sur un Mac portable.
export function trouverAdresseWifi(interfaces = networkInterfaces()) {
    return Object.entries(interfaces)
        .filter(([nom]) => /^en\d+$/.test(nom))
        .sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
        .flatMap(([, adresses]) => adresses ?? [])
        .find(({ family, internal, address }) => family === 'IPv4' && !internal && estAdressePrivee(address))?.address ?? null;
}

function memeCode(recu, attendu) {
    const a = Buffer.from(String(recu ?? ''));
    const b = Buffer.from(attendu);
    return a.length === b.length && timingSafeEqual(a, b);
}

// Le lien contient le code une seule fois : il devient un cookie, puis disparaît de l'adresse. Sans lui, rien n'est servi.
function laisserEntrerTelephone(req, res, telephone) {
    if (!estAdressePrivee(req.socket.remoteAddress)) {
        envoyerTexte(res, 403, 'Accès refusé.');
        return false;
    }
    const cookie = String(req.headers.cookie ?? '').split(/;\s*/).find(morceau => morceau.startsWith(`${COOKIE_TELEPHONE}=`));
    if (cookie && memeCode(cookie.slice(COOKIE_TELEPHONE.length + 1), telephone.code)) return true;
    let code = null;
    try { code = new URL(req.url, 'http://telephone').searchParams.get('code'); } catch { /* adresse illisible : refusée */ }
    if (req.method === 'GET' && code !== null && memeCode(code, telephone.code)) {
        res.setHeader('Set-Cookie', `${COOKIE_TELEPHONE}=${telephone.code}; Path=/; Max-Age=${DUREE_TELEPHONE_MS / 1000}; HttpOnly; SameSite=Lax`);
        res.setHeader('Location', '/?fictif-compte=lea');
        envoyerTexte(res, 302, 'Bienvenue.');
        return false;
    }
    envoyerTexte(res, 403, 'Accès refusé : ouvre le lien complet donné pour l’essai sur téléphone.');
    return false;
}

async function traiterRequete(req, res, contexte) {
    // En-têtes communs à toutes les réponses :
    // - no-store : le navigateur ne garde aucune copie (toujours la dernière version pendant le design) ;
    // - nosniff : le navigateur respecte le type annoncé ;
    // - no-referrer : l'adresse de la page (avec un éventuel ?invite=…) n'est envoyée à personne.
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');

    // Seulement les noms de cette machine (protection contre le « DNS rebinding » : un site pirate
    // qui ferait pointer son propre nom vers 127.0.0.1).
    if (!contexte.hotesAutorises.has(String(req.headers.host ?? '').toLowerCase())) {
        return envoyerTexte(res, 403, 'Hôte refusé : ouvre l’adresse affichée au démarrage du serveur.');
    }

    if (contexte.telephone && !laisserEntrerTelephone(req, res, contexte.telephone)) return;

    const analyse = analyserChemin(req.url);
    if (analyse.erreur) return envoyerTexte(res, analyse.erreur.statut, analyse.erreur.message);
    const { chemin, segments, finitParBarre } = analyse;
    const cheminMinuscule = chemin.toLowerCase(); // le disque du Mac ne distingue pas majuscules et minuscules

    if (contexte.telephone && !['/', '/index.html', CHEMIN_REINITIALISER, `${URL_VOLS_FICTIFS}/api/flight-search`, `${URL_VOLS_FICTIFS}/api/map-link`].includes(chemin)
        && !SERVIS_AU_TELEPHONE.some(motif => motif.test(chemin))) return envoyerTexte(res, 404, 'Fichier introuvable.');

    if (chemin === `${URL_VOLS_FICTIFS}/api/flight-search`) return repondreRechercheDeVol(req, res);
    if (chemin === `${URL_VOLS_FICTIFS}/api/map-link`) return repondreLienCourt(req, res);

    if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.setHeader('Allow', 'GET, HEAD');
        return envoyerTexte(res, 405, 'Méthode non autorisée.');
    }
    if (chemin === '/' || cheminMinuscule === '/index.html') {
        return envoyer(res, 200, TYPE_HTML, await lirePagePreparee(contexte));
    }
    // Raccourcis pour les adresses demandées par la page. Les autres façons d'écrire ces deux chemins sont
    // rattrapées dans servirFichier, sur le vrai fichier visé.
    if (cheminMinuscule === '/js/flight-api-config.js') {
        return envoyer(res, 200, TYPES['.js'], CONFIG_VOLS_FICTIFS);
    }
    // Site ajouté à l'écran d'accueil : l'appli installée a sa propre mémoire, séparée de Safari. Elle s'ouvre donc
    // directement avec le compte fictif de Léa, au lieu de l'écran de connexion.
    if (chemin === '/manifest.json') {
        const manifeste = JSON.parse(await readFile(path.join(contexte.racine, 'manifest.json'), 'utf8'));
        return envoyer(res, 200, TYPES['.json'], JSON.stringify({ ...manifeste, start_url: './index.html?fictif-compte=lea' }));
    }
    if (chemin === '/confidentialite.html') {
        return envoyer(res, 200, TYPE_HTML, await readFile(path.join(contexte.racine, 'confidentialite.html'), 'utf8'));
    }
    if (cheminMinuscule === '/sw.js' && !contexte.reglages.avecSw) {
        return envoyer(res, 200, TYPES['.js'], SW_NEUTRE);
    }
    if (chemin === CHEMIN_REINITIALISER) {
        // La remise à zéro est faite par la fausse base elle-même (paramètre ?fictif-reset=1).
        res.setHeader('Location', '/?fictif-reset=1');
        return envoyerTexte(res, 302, 'Remise à zéro : /?fictif-reset=1');
    }
    if (cheminMinuscule.startsWith('/__fictif/')) return envoyerTexte(res, 404, 'Adresse introuvable.');
    return servirFichier(res, contexte, segments, finitParBarre);
}

// ---------- Démarrage ----------

// Crée le serveur et le démarre sur 127.0.0.1.
// options : { sansExterne, sansImportmap, avecSw }. port : 0 = un port libre choisi par le système (tests).
// Renvoie { serveur, port, url, fermer() }. Refuse de démarrer (promesse rejetée) si le port est interdit,
// ou si FIREBASE_VERSION est introuvable.
export async function creerServeur({ port = PORT_PAR_DEFAUT, racine = RACINE_DEPOT, options = {} } = {}) {
    // --construit : la version construite (« npm run build » → dist/), avec les mêmes données fictives.
    const racineReelle = await realpath(options.construit && racine === RACINE_DEPOT ? path.join(RACINE_DEPOT, 'dist') : racine);
    let wrangler;
    try {
        // dist/ n'a pas flight-api/ : la configuration du relais se lit alors dans le dépôt.
        wrangler = await readFile(path.join(racineReelle, 'flight-api', 'wrangler.toml'), 'utf8')
            .catch(() => readFile(path.join(RACINE_DEPOT, 'flight-api', 'wrangler.toml'), 'utf8'));
    } catch {
        throw new Error('flight-api/wrangler.toml introuvable : impossible de vérifier les ports interdits.');
    }
    const portsInterdits = lirePortsInterdits(wrangler);
    verifierPort(port, portsInterdits);

    const contexte = {
        racine: racineReelle,
        construit: Boolean(options.construit),
        depot: await realpath(RACINE_DEPOT),
        reglages: {
            sansExterne: Boolean(options.sansExterne),
            sansImportmap: Boolean(options.sansImportmap),
            avecSw: Boolean(options.avecSw)
        },
        // Pannes à simuler (--pannes-hors-ligne N) : un fichier du mode hors connexion échoue les N premières fois.
        pannes: {
            reste: Number(options.pannesHorsLigne) || 0
        },
        hotesAutorises: new Set(),
        telephone: null
    };
    if (options.telephone) {
        const hote = options.hoteTelephone ?? trouverAdresseWifi();
        if (!estAdressePrivee(hote)) throw new Error('aucune adresse Wi-Fi privée trouvée. Connecte le Mac au Wi-Fi de la maison, puis recommence.');
        contexte.telephone = { hote, code: randomBytes(16).toString('base64url') };
    }
    const hoteEcoute = contexte.telephone?.hote ?? HOTE;
    // Vérification avant de démarrer : la page se prépare (FIREBASE_VERSION trouvée, import map possible).
    await lirePagePreparee(contexte);

    const serveur = http.createServer((req, res) => {
        traiterRequete(req, res, contexte).catch(erreur => {
            console.error('Erreur du serveur fictif :', erreur);
            if (res.headersSent) res.destroy();
            else envoyerTexte(res, 500, `Erreur du serveur fictif : ${erreur.message}`);
        });
    });
    const fermer = () => new Promise(resolve => {
        serveur.close(() => resolve());
        serveur.closeAllConnections();
    });

    await new Promise((resolve, reject) => {
        serveur.once('error', reject);
        serveur.listen({ port, host: hoteEcoute, exclusive: true }, () => {
            serveur.off('error', reject);
            const portReel = serveur.address().port;
            for (const nom of contexte.telephone ? [hoteEcoute] : [HOTE, 'localhost', '[::1]']) contexte.hotesAutorises.add(`${nom}:${portReel}`);
            resolve();
        });
    });
    const portReel = serveur.address().port;
    if (portsInterdits.has(portReel)) {
        await fermer();
        throw new Error(`Le port ${portReel} est réservé au vrai mode.`);
    }
    const url = `http://${hoteEcoute}:${portReel}`;
    return { serveur, port: portReel, url, fermer, lienTelephone: contexte.telephone ? `${url}/?code=${contexte.telephone.code}` : null };
}

const AIDE = `Serveur du mode données fictives de GetReady (mode d'emploi : outils/donnees-fictives/LISEZMOI.md)

Utilisation : npm run fictif [-- options]

Options :
  --port N           port à utiliser (${PORT_PAR_DEFAUT} par défaut ; 8000, 5500 et les ports du Worker sont refusés)
  --sans-externe     bloque aussi la météo, les taux de change et les cartes (pour voir les messages « hors ligne »)
  --sans-importmap   n'ajoute pas l'import map : sert seulement à vérifier que l'appli échoue « fermée »
                     (« Connexion impossible pour le moment », aucune requête vers le vrai Firebase)
  --telephone        essai sur un téléphone du même Wi-Fi (chez soi) : lien à code secret, arrêt après 2 heures
  --avec-sw          sert le vrai sw.js (par défaut, un service worker neutre vide les caches)
  --construit        sert la version construite (dist/, après « npm run build »)
  --pannes-hors-ligne N   fait échouer N fois un fichier du mode hors connexion (avec --avec-sw)
  --aide             affiche cette aide`;

// Lit les options de la ligne de commande (« npm run fictif -- --port 8011 --sans-externe »).
export function lireArguments(argv = []) {
    const options = { port: PORT_PAR_DEFAUT, sansExterne: false, sansImportmap: false, avecSw: false, telephone: false, aide: false };
    for (let i = 0; i < argv.length; i += 1) {
        const argument = argv[i];
        if (argument === '--sans-externe') options.sansExterne = true;
        else if (argument === '--sans-importmap') options.sansImportmap = true;
        else if (argument === '--avec-sw') options.avecSw = true;
        else if (argument === '--construit') options.construit = true;
        else if (argument === '--pannes-hors-ligne') options.pannesHorsLigne = Number(argv[(i += 1)]) || 0;
        else if (argument === '--telephone') options.telephone = true;
        else if (argument === '--aide' || argument === '--help' || argument === '-h') options.aide = true;
        else if (argument === '--port' || argument.startsWith('--port=')) {
            const valeur = argument === '--port' ? argv[(i += 1)] : argument.slice('--port='.length);
            if (!/^\d{1,5}$/.test(valeur ?? '')) throw new Error('--port attend un numéro de port, par exemple --port 8011.');
            options.port = Number(valeur);
        } else {
            throw new Error(`Option inconnue : ${argument}. Tape « npm run fictif -- --aide » pour la liste.`);
        }
    }
    return options;
}

async function lancer(argv) {
    let options;
    try {
        options = lireArguments(argv);
    } catch (erreur) {
        console.error(erreur.message);
        process.exitCode = 1;
        return;
    }
    if (options.aide) {
        console.log(AIDE);
        return;
    }
    try {
        const { url, fermer, lienTelephone } = await creerServeur({ port: options.port, options });
        const reglages = [
            options.sansExterne ? 'météo, taux et cartes BLOQUÉS (--sans-externe)' : 'météo, taux et cartes : vrais services gratuits',
            options.sansImportmap ? 'SANS import map : l’appli doit afficher « Connexion impossible pour le moment »' : 'faux Firebase branché',
            options.avecSw ? 'vrai sw.js (--avec-sw)' : 'service worker neutre (caches vidés)'
        ];
        console.log([
            '',
            'GetReady — mode données fictives',
            lienTelephone ? `  Lien pour le téléphone (même Wi-Fi, ne le partage pas) : ${lienTelephone}` : `  Adresse : ${url}`,
            ...(lienTelephone ? ['  - ouvert sur ton Wi-Fi, données fictives seulement ; arrêt automatique dans 2 heures'] : []),
            ...reglages.map(texte => `  - ${texte}`),
            '  Mode d’emploi : outils/donnees-fictives/LISEZMOI.md',
            '  Rappel : ne te connecte jamais ici avec un vrai compte, et n’importe jamais ta vraie copie de sauvegarde.',
            '  Arrêter : Ctrl + C',
            ''
        ].join('\n'));
        const arreter = () => { fermer().then(() => process.exit(0)); };
        process.once('SIGINT', arreter);
        process.once('SIGTERM', arreter);
        if (lienTelephone) setTimeout(() => { console.log('Essai sur téléphone terminé (2 heures) : le serveur s’arrête.'); arreter(); }, DUREE_TELEPHONE_MS);
    } catch (erreur) {
        if (erreur.code === 'EADDRINUSE') {
            console.error(`Le port ${options.port} est déjà utilisé. Arrête l’autre serveur ou choisis un autre port : npm run fictif -- --port 8011`);
        } else {
            console.error(`Le serveur fictif refuse de démarrer : ${erreur.message}`);
        }
        process.exitCode = 1;
    }
}

// Démarre seulement quand le fichier est lancé directement (npm run fictif), pas quand un test l'importe.
if (import.meta.main) await lancer(process.argv.slice(2));
