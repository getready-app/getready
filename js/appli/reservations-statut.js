// Réservations : statut (à réserver, confirmée, annulée), tri et texte à partager.
import { resolveTripDate, timeToPickerValue } from './dates.js?v=312';

// --- BILLETS & TICKETS ---
const BILLET_STATUS_LABELS = Object.freeze({
    'a-reserver': 'À réserver',
    confirme: 'Confirmée',
    annule: 'Annulée'
});

export function getBilletStatus(billet) {
    return Object.prototype.hasOwnProperty.call(BILLET_STATUS_LABELS, billet?.statut) ? billet.statut : 'confirme';
}

export function getBilletStatusLabel(status) {
    return BILLET_STATUS_LABELS[status] || BILLET_STATUS_LABELS.confirme;
}

export function formatBilletShareText(billet) {
    const fields = [
        `Statut : ${getBilletStatusLabel(getBilletStatus(billet))}`,
        [billet.date, timeToPickerValue(billet.heure)].filter(Boolean).length
            ? `Date : ${[billet.date, timeToPickerValue(billet.heure)].filter(Boolean).join(' à ')}` : '',
        billet.lieu ? `Lieu : ${billet.lieu}` : '',
        billet.reference ? `Référence : ${billet.reference}` : '',
        billet.notes ? `Notes : ${billet.notes}` : ''
    ].filter(Boolean);
    let safeLink = '';
    try {
        const parsed = new URL(String(billet.lien || '').trim());
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') safeLink = parsed.href;
    } catch { /* Un lien invalide est simplement omis du partage. */ }
    if (safeLink) fields.push(`Lien : ${safeLink}`);
    return [billet.nom || 'Réservation', ...fields].join('\n');
}

export function billetDateForSort(value) {
    return resolveTripDate(value);
}
