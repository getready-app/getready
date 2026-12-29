// Textes : protéger ce qui est affiché (rien de saisi ne devient du code), liens sûrs, boutons.

/**
 * Cap Commun — client application module.
 * State, rendering and actions live here. UI interactions use delegated events.
 */
// Échappe les caractères HTML pour éviter l'injection de scripts (XSS) via les données saisies
export function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// N'autorise que les liens http(s) — bloque javascript: et autres schémas dangereux dans les href
// Lien tapé sans « https:// » : complété ; autre chose qu'une adresse web : null, à signaler (T97).
export function completeLink(value) {
    const link = String(value || '').trim();
    if (!link || /^https?:\/\/[^\s]+$/i.test(link)) return link;
    return /^[\p{L}\d-]+(\.[\p{L}\d-]+)+([:/?#]\S*)?$/u.test(link) ? `https://${link}` : null;
}

export function safeUrl(url) {
    if (!url) return '';
    const trimmed = String(url).trim();
    if (/^https?:\/\//i.test(trimmed)) return esc(trimmed);
    return '';
}

// --- CARTE "AUJOURD'HUI" (Accueil) : convertit les dates en texte libre
// ("31 août", "1er sept.") en vraies dates pour trouver ce qui se passe
// aujourd'hui (ou le prochain événement) parmi vols/trains/activités.
export function stripAccents(str) {
    return String(str).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function safeId(str) {
    return String(str).replace(/[^a-zA-Z0-9]/g, '_');
}

export function actionAttrs(action, args = [], options = {}) {
    const attributes = [
        `data-action="${esc(action)}"`,
        `data-action-args="${esc(JSON.stringify(args))}"`
    ];
    if (options.event) attributes.push(`data-action-event="${esc(options.event)}"`);
    if (options.target) attributes.push('data-action-target');
    if (options.value) attributes.push('data-action-value');
    if (options.eventObject) attributes.push('data-action-event-object');
    if (options.preventDefault) attributes.push('data-action-prevent-default');
    return attributes.join(' ');
}

// Début d’un texte (envie, message), pour le message « Supprimé : … ».
export const shortText = text => (String(text).length > 40 ? `${String(text).slice(0, 39)}…` : String(text));
