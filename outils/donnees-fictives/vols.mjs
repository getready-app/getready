// Vols fictifs du mode « données fictives » (décision 0002).
//
// Sur le vrai site, « Rechercher le vol » envoie le numéro et la date au relais Cloudflare
// (flight-api/src/index.js), qui interroge AeroDataBox avec une clé secrète.
// En mode fictif, le serveur local (serveur.mjs) répond à sa place avec ce fichier :
// aucun appel ne sort de la machine et le quota gratuit n'est jamais consommé.
//
// Les réponses ont EXACTEMENT la forme de celles du Worker (fonction mapFlight) :
// l'écran de résultats et le bouton « Choisir » de js/app.js fonctionnent donc sans changement.
//
// Numéros prévus (tous inventés, code de compagnie « ZZ ») :
//   ZZ1234 : 1 résultat, aller Paris → Montréal (déjà dans le séjour « Hiver à Montréal (fictif) ») ;
//   ZZ1235 : 1 résultat, retour Montréal → Paris ;
//   ZZ0000 : aucun résultat (message du Worker) ;
//   ZZ4290 : limite de recherches atteinte (message du Worker) ;
//   ZZ9999 : erreur 503 « Service de vol fictif indisponible » ;
//   tout autre numéro : aucun résultat.

// Message du Worker quand une personne a atteint sa limite du jour (repris mot pour mot).
export const MESSAGE_LIMITE = 'Tu as fait beaucoup de recherches de vol aujourd’hui. Réessaie demain, ou remplis le vol à la main.';
export const MESSAGE_PANNE = 'Service de vol fictif indisponible';

// Message du Worker quand le fournisseur ne trouve aucun vol (repris mot pour mot).
const MESSAGE_AUCUN_VOL = 'Aucun vol trouvé pour cette date.';
// Pour un numéro inconnu, on rappelle en plus quels numéros existent en mode fictif.
const MESSAGE_NUMERO_INCONNU = 'Aucun vol trouvé pour cette date. En mode données fictives, seuls ZZ1234 et ZZ1235 existent.';

// Un côté du vol (départ ou arrivée), avec les mêmes champs que airport() dans le Worker.
function aeroport({ code, ville, nom, terminal = '', heure }) {
    return {
        code,
        city: ville,
        name: nom,
        terminal,
        gate: '',
        checkInDesk: '',
        baggageBelt: '',
        time: heure,
        scheduledTime: heure,
        revisedTime: '',
        runwayTime: '',
        quality: ['Basic']
    };
}

// Les deux vols inventés, avec les mêmes horaires que dans le séjour « Hiver à Montréal (fictif) »
// (donnees.mjs). « Basic » = horaires programmés (pas de suivi en direct).
const VOLS = {
    ZZ1234: {
        depart: { code: 'CDG', ville: 'Paris', nom: 'Paris-Charles-de-Gaulle', terminal: '2', heure: '10:15' },
        arrivee: { code: 'YUL', ville: 'Montréal', nom: 'Montréal-Trudeau', heure: '12:05' }
    },
    ZZ1235: {
        depart: { code: 'YUL', ville: 'Montréal', nom: 'Montréal-Trudeau', heure: '18:40' },
        arrivee: { code: 'CDG', ville: 'Paris', nom: 'Paris-Charles-de-Gaulle', terminal: '2', heure: '07:30' }
    }
};

// Même nettoyage que le Worker et app.js : majuscules, sans espace ni tiret (« zz-1234 » → « ZZ1234 »).
export function normaliserNumero(numero) {
    return String(numero ?? '').toUpperCase().replace(/[\s-]+/g, '');
}

// Construit un résultat au format de mapFlight() du Worker.
function resultat(numero, modele) {
    return {
        number: numero,
        airline: 'Compagnie fictive',
        airlineCode: 'ZZ', // app.js affiche « Compagnie fictive (ZZ) »
        status: 'Expected', // « Programmé » dans l'appli
        lastUpdatedUtc: '',
        callSign: '',
        codeshareStatus: 'IsOperator',
        aircraft: 'Avion fictif',
        aircraftRegistration: '',
        departure: aeroport(modele.depart),
        arrival: aeroport(modele.arrivee),
        quality: ['Basic']
    };
}

// Point d'entrée utilisé par serveur.mjs.
// Renvoie { statut, corps } : statut HTTP (200 ou 503) et objet JSON à renvoyer tel quel.
// La date n'est pas utilisée : un vol fictif existe tous les jours.
export function rechercherVolFictif({ numero, date } = {}) {
    void date;
    const propre = normaliserNumero(numero);
    if (propre === 'ZZ9999') {
        return { statut: 503, corps: { error: MESSAGE_PANNE } };
    }
    if (propre === 'ZZ4290') {
        return { statut: 429, corps: { error: MESSAGE_LIMITE } };
    }
    if (propre === 'ZZ0000') {
        return { statut: 200, corps: { results: [], message: MESSAGE_AUCUN_VOL } };
    }
    const modele = VOLS[propre];
    if (!modele) {
        return { statut: 200, corps: { results: [], message: MESSAGE_NUMERO_INCONNU } };
    }
    // Comme le Worker : quand un vol est trouvé, la réponse ne contient que « results ».
    return { statut: 200, corps: { results: [resultat(propre, modele)] } };
}
