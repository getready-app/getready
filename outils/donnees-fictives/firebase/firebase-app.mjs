// Faux module « firebase-app » (mode données fictives). Il remplace le vrai fichier firebase-app.js du SDK 10.12.2
// grâce à l'import map ajoutée par outils/donnees-fictives/serveur.mjs. Voir magasin.mjs pour le principe.
//
// js/firebase-sync.js n'appelle qu'une fonction de ce module : initializeApp(firebaseConfig).
// La configuration du vrai projet est ignorée : rien ne part vers Firebase.

import { magasinDuNavigateur } from './magasin.mjs';

export const SDK_VERSION = '10.12.2-fictif';

// options : la configuration Firebase de l'appli (gardée telle quelle, jamais utilisée).
// reglagesFictifs : réservé aux tests Node, pour donner le magasin à utiliser ({ magasin }).
// Dans le navigateur, le magasin de la page est pris (et sa garde vérifiée : sinon une erreur est lancée).
export function initializeApp(options = {}, reglagesFictifs = {}) {
    const magasin = (reglagesFictifs && typeof reglagesFictifs === 'object' && reglagesFictifs.magasin) || magasinDuNavigateur();
    const app = {
        name: typeof reglagesFictifs === 'string' ? reglagesFictifs : '[DEFAULT]',
        options: { ...options },
        automaticDataCollectionEnabled: false
    };
    // Lien vers le magasin, non énuméré (il n'apparaît pas si l'on affiche l'objet).
    Object.defineProperty(app, '_magasin', { value: magasin });
    return app;
}
