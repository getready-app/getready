// Documents de voyage : type, personne et date de fin de validité, jamais le numéro. Seulement les calculs.
// Enregistrés dans le séjour : travelDocuments = [{ id, type, nom?, qui?, expire: « 2031-03-12 » }]. Absent : aucun.
export const DOCUMENT_TYPES = [
    ['passeport', 'Passeport', 'fa-passport'], ['identite', 'Carte d’identité', 'fa-id-card'], ['visa', 'Visa', 'fa-stamp'],
    ['autorisation', 'Autorisation de voyage', 'fa-circle-check'], ['permis', 'Permis de conduire', 'fa-car'],
    ['assurance', 'Assurance', 'fa-shield-halved'], ['sante', 'Carte de santé', 'fa-heart-pulse'], ['autre', 'Autre document', 'fa-file-lines']
];
const PASSPORT_MARGIN = 6; // mois après le retour, demandés par certains pays

// Une vraie date, entre 2000 et 2100 : « 2031-02-30 » et « 0031-03-12 » sont refusées.
export function isExpiryDay(value) {
    if (!/^2[01]\d\d-\d\d-\d\d$/.test(value || '') || value > '2100-12-31') return false;
    const day = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

// Même jour, quelques mois plus tard ; 31 août + 6 mois : dernier jour de février.
export function addMonths(iso, months) {
    const [year, month, day] = iso.split('-').map(Number);
    const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
    return new Date(Date.UTC(year, month - 1 + months, Math.min(day, last))).toISOString().slice(0, 10);
}

// Ressemble à un numéro de document : un mot de 7 signes ou plus avec au moins 2 chiffres, ou 7 chiffres à la suite.
export const looksLikeNumber = text => /(?:\d ?){7}/.test(text || '') || String(text || '').split(/[\s\-–—/.,:()]+/).some(word => word.length >= 7 && (word.match(/\d/g) || []).length >= 2);

const typeOf = doc => DOCUMENT_TYPES.find(([key]) => key === doc?.type) || DOCUMENT_TYPES.at(-1);
export const documentIcon = doc => typeOf(doc)[2];
export function documentTitle(doc) {
    const name = (typeOf(doc)[0] === 'autre' && String(doc?.nom || '').trim()) || typeOf(doc)[1];
    const who = String(doc?.qui || '').trim();
    return who ? `${name} · ${who}` : name;
}

// trip : { start, end } en « 2027-03-12 » ou vide. level : alert (à refaire), warn (à vérifier), ok, none (rien à dire).
export function documentState(doc, trip, today) {
    const { start, end } = trip;
    const expires = doc?.expire;
    if (end && end < today) return { level: 'none', text: '' };
    if (!isExpiryDay(expires)) return { level: 'warn', text: 'Date à compléter' };
    if (expires < today) return { level: 'alert', text: 'Expiré' };
    if (start && expires < start) return { level: 'alert', text: 'Expire avant le départ' };
    if (end && expires < end) return { level: 'alert', text: 'Expire pendant le séjour' };
    if (!start || !end) return { level: 'none', text: 'Ajoute les dates du séjour pour vérifier' };
    if (typeOf(doc)[0] === 'passeport' && expires < addMonths(end, PASSPORT_MARGIN)) return { level: 'warn', text: 'Expire moins de 6 mois après le retour', isMargin: true };
    return { level: 'ok', text: 'Valable jusqu’au retour' };
}

const ORDER = { alert: 0, warn: 1, ok: 2, none: 2 };

// Tous les documents avec leur état : ceux à regarder d'abord, puis la date la plus proche.
export function documentRows(documents, trip, today) {
    return (Array.isArray(documents) ? documents : []).filter(doc => doc && typeof doc === 'object')
        .map(doc => ({ doc, title: documentTitle(doc), icon: documentIcon(doc), ...documentState(doc, trip, today) }))
        .sort((a, b) => ORDER[a.level] - ORDER[b.level] || String(a.doc.expire || '').localeCompare(String(b.doc.expire || '')) || a.title.localeCompare(b.title, 'fr'));
}

export const rowsToCheck = rows => rows.filter(row => row.level === 'alert' || row.level === 'warn');
