// Lien de lecture sans compte (règles n° 4) : seulement les calculs. Copie du séjour rangée dans readLinks/{jeton},
// lisible par toute personne qui a le lien, jusqu'à son expiration. Choix de Mohamed (21/12/2026) : itinéraire et carte,
// vols et trajets, préparatifs, budget ; valable jusqu'à 30 jours après la fin du séjour ; mise à jour à chaque
// enregistrement. Jamais : pièces jointes (elles restent sur l'appareil), codes de réservation, places, notes des trajets,
// réservations du carnet, infos utiles, documents, souvenirs, votes, commentaires, envies, adresses e-mail.

// Parties gardées, et dans chacune ce qui est retiré. Une partie absente de la liste n'est jamais copiée.
export const LINK_PARTS = Object.freeze(['tripTitle', 'tripStart', 'tripEnd', 'tripType', 'tripGroup', 'budgetCurrency',
    'budgetPeople', 'budgetLimits', 'budget', 'programme', 'vols', 'transports', 'checklist', 'checklistsJour', 'preferences']);
const REMOVED = Object.freeze({ vols: ['pnr', 'seats'], transports: ['seat', 'notes'] });
export const LINK_DAYS_AFTER_TRIP = 30;
export const LINK_DAYS_WITHOUT_END = 90;
const DAY_MS = 24 * 60 * 60 * 1000;
// Les règles refusent une date de fin à plus de 800 jours.
const MAX_DAYS = 790;

const without = (item, keys) => (item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).filter(([key]) => !keys.includes(key))) : item);

export function linkCopy(data) {
    const copy = {};
    for (const part of LINK_PARTS) {
        const value = data?.[part];
        if (value === undefined || value === null) continue;
        if (REMOVED[part]) copy[part] = Array.isArray(value) ? value.map(item => without(item, REMOVED[part])) : [];
        // Réglages du séjour : seulement le fond choisi (l'affichage), rien d'autre.
        else if (part === 'preferences') {
            if (typeof value?.background === 'string') copy.preferences = { background: value.background };
        } else copy[part] = JSON.parse(JSON.stringify(value));
    }
    return copy;
}

// Fin du séjour + 30 jours (fin de journée), sinon 90 jours après aujourd'hui ; jamais plus de 790 jours.
export function linkExpiry(tripEnd, now = new Date()) {
    const end = /^\d{4}-\d{2}-\d{2}$/.test(String(tripEnd || '')) ? Date.parse(`${tripEnd}T23:59:59Z`) : NaN;
    const wanted = Number.isFinite(end) ? end + LINK_DAYS_AFTER_TRIP * DAY_MS : now.getTime() + LINK_DAYS_WITHOUT_END * DAY_MS;
    return new Date(Math.max(now.getTime() + DAY_MS, Math.min(wanted, now.getTime() + MAX_DAYS * DAY_MS)));
}

// Jeton de l'adresse : 32 caractères hexadécimaux (128 bits), impossible à deviner.
export const isLinkToken = value => /^[0-9a-f]{32}$/.test(String(value || ''));
export const newLinkToken = (random = globalThis.crypto) => [...random.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, '0')).join('');

// Pour js/firebase-sync.js, qui ne fait pas d'import (il est aussi lancé tel quel par les tests).
if (typeof window !== 'undefined') window.getReadyReadLinks = { linkCopy, linkExpiry, linkUrl, newLinkToken, isLinkToken };

export function linkUrl(baseHref, token) {
    const url = new URL(baseHref);
    url.search = '';
    url.hash = '';
    url.searchParams.set('lien', token);
    return url.toString();
}
