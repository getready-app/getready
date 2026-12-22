// Écran « État du service » des Réglages (lot 1f, 22/12/2026) : enregistrement, connexion, services en ligne, hors
// connexion et version. Ce module ne lit ni la page ni le stockage : js/app.js lui donne les faits, il rend les lignes à
// afficher et le texte à copier pour demander de l'aide (sans adresse e-mail, sans nom, sans identifiant de compte ni de séjour).

const deux = nombre => String(nombre).padStart(2, '0');

// « à l'instant », « aujourd'hui à 14:02 », « hier à 09:30 », « le 20/12 à 18:05 ».
export function quand(instant, maintenant = new Date()) {
    if (!instant) return '';
    const date = new Date(instant);
    if (maintenant - date < 60000) return 'à l’instant';
    const heure = `${deux(date.getHours())}:${deux(date.getMinutes())}`;
    const minuit = jour => new Date(jour.getFullYear(), jour.getMonth(), jour.getDate()).getTime();
    const jours = Math.round((minuit(maintenant) - minuit(date)) / 86400000);
    if (jours === 0) return `aujourd’hui à ${heure}`;
    if (jours === 1) return `hier à ${heure}`;
    return `le ${deux(date.getDate())}/${deux(date.getMonth() + 1)} à ${heure}`;
}

const NIVEAUX = { ready: 'ok', current: 'ok', sending: 'attente', checking: 'attente', offline: 'alerte', waiting: 'alerte', attention: 'alerte', demo: 'info' };

// services : null (pas encore vérifiés), 'encours', ou { base, connexion, relais } (true : répond, false : ne répond pas).
function ligneServices({ demo, enLigne, services }) {
    if (demo) return { niveau: 'info', valeur: 'Pas utilisés dans la démo' };
    if (!enLigne) return { niveau: 'alerte', valeur: 'Pas joignables sans réseau' };
    if (!services) return { niveau: 'info', valeur: 'Pas encore vérifiés' };
    if (services === 'encours') return { niveau: 'attente', valeur: 'Vérification…' };
    const absents = [[services.base, 'enregistrement des séjours'], [services.connexion, 'connexion au compte'], [services.relais, 'recherche de vols et rappels']]
        .filter(([repond]) => !repond).map(([, nom]) => nom);
    if (!absents.length) return { niveau: 'ok', valeur: 'Tous répondent' };
    return { niveau: 'alerte', valeur: `${absents.length === 3 ? 'Aucun ne répond' : 'Ne répond pas'} : ${absents.join(', ')}`, detail: 'Ça vient peut-être de ta connexion ou d’un bloqueur de publicité. Réessaie dans quelques minutes.' };
}

export function lignesEtat({ demo = false, enLigne = true, pastille, confirme = 0, sejours = 0, horsLigne = false, version = '', nouvelle = false, services = null }, maintenant = new Date()) {
    const confirmation = !demo && confirme ? `Dernière confirmation en ligne : ${quand(confirme, maintenant)}.` : '';
    const gardes = sejours ? `${sejours} séjour${sejours > 1 ? 's' : ''} gardé${sejours > 1 ? 's' : ''} sur cet appareil.` : '';
    return [
        { cle: 'enregistrement', nom: 'Enregistrement', niveau: NIVEAUX[pastille.etat] || 'info', valeur: pastille.titre, detail: [pastille.phrase, confirmation].filter(Boolean).join(' ') },
        { cle: 'reseau', nom: 'Connexion Internet', niveau: enLigne ? 'ok' : 'alerte', valeur: enLigne ? 'En ligne' : 'Hors ligne' },
        { cle: 'services', nom: 'Services en ligne', ...ligneServices({ demo, enLigne, services }) },
        { cle: 'horsligne', nom: 'Sans réseau', niveau: horsLigne ? 'ok' : 'info', valeur: horsLigne ? 'L’appli s’ouvre sans réseau' : 'Pas encore prêt sur cet appareil', detail: horsLigne ? (demo ? '' : gardes) : 'L’appli se garde à sa première ouverture : recharge la page une fois avec du réseau.' },
        { cle: 'version', nom: 'Version de l’appli', niveau: nouvelle ? 'alerte' : 'ok', valeur: nouvelle ? 'Une nouvelle version est prête' : version ? `Version ${version}` : 'Inconnue', detail: nouvelle ? `Recharge la page pour l’utiliser${version ? ` (tu as la version ${version})` : ''}.` : '' }
    ];
}

export function texteAide(lignes, { navigateur = '', maintenant = new Date() } = {}) {
    const date = `${deux(maintenant.getDate())}/${deux(maintenant.getMonth() + 1)}/${maintenant.getFullYear()} ${deux(maintenant.getHours())}:${deux(maintenant.getMinutes())}`;
    return [`GetReady · état du service · ${date}`, ...lignes.map(({ nom, valeur }) => `${nom} : ${valeur}`), navigateur && `Navigateur : ${navigateur}`].filter(Boolean).join('\n');
}

// Un service répond-il ? Requête vide, sans compte, sans adresse de la page ; seule compte l'arrivée d'une réponse.
export async function repond(adresse, demander, limite = 8000) {
    const arret = new AbortController();
    const minuteur = setTimeout(() => arret.abort(), limite);
    try {
        await demander(adresse, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: arret.signal });
        return true;
    } catch {
        return false;
    } finally {
        clearTimeout(minuteur);
    }
}
