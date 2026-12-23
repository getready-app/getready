// Réservations (Carnet) : liste, filtres et tri, formulaire, partage.
// Statuts et texte partagé : js/appli/reservations-statut.js. Export CSV : js/appli/exports.js.
import { pieceMarkHtml, piecesHtml, savePieceDraft } from '../pieces.js?v=313';
import { actionAttrs, completeLink, esc, safeUrl, stripAccents } from '../appli/textes.js?v=313';
import { appData, newItemId } from '../appli/etat.js?v=313';
import { dateToBookingValue, timeToPickerValue } from '../appli/dates.js?v=313';
import { reportFieldErrors } from '../appli/champs.js?v=313';
import { billetDateForSort, formatBilletShareText, getBilletStatus, getBilletStatusLabel } from '../appli/reservations-statut.js?v=313';
import { exportBilletsCsv } from '../appli/exports.js?v=313';
import { closeModal, hideImportNote, openModal, renderDashboardSummary, requireEditor, saveToLocalStorage, setEditModalDeleteVisible, syncFilterToggle } from '../appli/appels.js?v=313';

let currentBilletFilters = { query: '', status: 'all', sort: 'date' };

function billetMatchesFilters(billet, filters) {
    const status = getBilletStatus(billet);
    if (filters.status !== 'all' && status !== filters.status) return false;
    const searchable = [billet.nom, billet.date, timeToPickerValue(billet.heure), billet.lieu, billet.reference, billet.notes]
        .filter(Boolean).join(' ');
    return !filters.query || stripAccents(searchable).toLowerCase().includes(stripAccents(filters.query).trim().toLowerCase());
}

function updateBilletFilter(control) {
    const key = control.dataset.billetFilter;
    if (!['query', 'status', 'sort'].includes(key)) return;
    currentBilletFilters = { ...currentBilletFilters, [key]: control.value };
    renderBillets();
}

export function clearBilletFilters() {
    currentBilletFilters = { query: '', status: 'all', sort: 'date' };
    const search = document.getElementById('billet-search');
    const status = document.getElementById('billet-status-filter');
    const sort = document.getElementById('billet-sort-filter');
    if (search) search.value = '';
    if (status) status.value = 'all';
    if (sort) sort.value = 'date';
}

export function resetBilletFilters() {
    clearBilletFilters();
    renderBillets();
}

export function showBilletsToBook() {
    currentBilletFilters = { query: '', status: 'a-reserver', sort: 'date' };
    const search = document.getElementById('billet-search');
    const status = document.getElementById('billet-status-filter');
    const sort = document.getElementById('billet-sort-filter');
    if (search) search.value = '';
    if (status) status.value = 'a-reserver';
    if (sort) sort.value = 'date';
    renderBillets();
}

export function sortBillets(billets, sort = 'date') {
    const collator = new Intl.Collator('fr', { sensitivity: 'base', numeric: true });
    return billets.map((billet, index) => ({ billet, index })).sort((a, b) => {
        if (sort === 'name') {
            return collator.compare(a.billet.nom || '', b.billet.nom || '') || a.index - b.index;
        }
        const dateA = billetDateForSort(a.billet.date)?.getTime() ?? Number.POSITIVE_INFINITY;
        const dateB = billetDateForSort(b.billet.date)?.getTime() ?? Number.POSITIVE_INFINITY;
        const timeA = timeToPickerValue(a.billet.heure);
        const timeB = timeToPickerValue(b.billet.heure);
        const minutesA = timeA ? Number(timeA.slice(0, 2)) * 60 + Number(timeA.slice(3, 5)) : Number.POSITIVE_INFINITY;
        const minutesB = timeB ? Number(timeB.slice(0, 2)) * 60 + Number(timeB.slice(3, 5)) : Number.POSITIVE_INFINITY;
        return dateA - dateB || minutesA - minutesB || collator.compare(a.billet.nom || '', b.billet.nom || '') || a.index - b.index;
    }).map(entry => entry.billet);
}

export function renderBillets() {
    const list = document.getElementById('billets-list');
    if (!list) return;
    list.innerHTML = '';
    const count = document.getElementById('billet-filter-count');
    const billets = appData.billets || [];
    if (typeof syncFilterToggle === 'function') syncFilterToggle('billet-filter-toggle', currentBilletFilters.status && currentBilletFilters.status !== 'all' ? 1 : 0);

    if (billets.length === 0) {
        if (count) count.textContent = '0 réservation';
        list.innerHTML = `<p class="notebook-empty">Aucune réservation pour le moment.</p>`;
        return;
    }

    const visibleBillets = sortBillets(
        billets.filter(billet => billetMatchesFilters(billet, currentBilletFilters)),
        currentBilletFilters.sort
    );
    if (count) count.textContent = `${visibleBillets.length} sur ${billets.length} réservation${billets.length > 1 ? 's' : ''}`;
    if (visibleBillets.length === 0) {
        list.innerHTML = `<div class="billet-filter-empty" role="status" aria-live="polite"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><span>Aucune réservation ne correspond à ces critères.</span><button type="button" data-action="resetBilletFilters">Effacer les filtres</button></div>`;
        return;
    }

    let html = '';
    visibleBillets.forEach(billet => {
        const lienUrl = safeUrl(billet.lien);
        const lienHtml = lienUrl ? `<a href="${lienUrl}" target="_blank" rel="noopener" class="billet-link">Ouvrir le billet</a>` : '';
        const billetDateTime = [billet.date, timeToPickerValue(billet.heure)].filter(Boolean).join(' · ');
        const status = getBilletStatus(billet);
        // Une ligne par réservation : nom, date et lieu, statut. Le détail
        // (référence, notes, lien, partage, modification) s'ouvre en touchant.
        const meta = [billetDateTime, billet.lieu].filter(Boolean).join(' · ');
        html += `
            <details class="notebook-row billet-row">
                <summary>
                    <span class="notebook-row-icon is-lavender" aria-hidden="true"><i class="fa-solid fa-ticket"></i></span>
                    <span class="notebook-row-copy"><strong>${esc(billet.nom)}</strong>${meta ? `<small>${esc(meta)}</small>` : ''}</span>
                    ${pieceMarkHtml('billets', billet.id)}
                    <span class="billet-status-badge is-${status}">${esc(getBilletStatusLabel(status))}</span>
                    <i class="fa-solid fa-chevron-down notebook-row-chevron" aria-hidden="true"></i>
                </summary>
                <div class="notebook-row-body">
                    ${billet.reference ? `<p class="notebook-row-ref">Réf. ${esc(billet.reference)}</p>` : ''}
                    ${billet.notes ? `<p class="notebook-text">${esc(billet.notes)}</p>` : ''}
                    ${piecesHtml('billets', billet.id)}
                    <div class="notebook-row-actions">
                        ${lienHtml}
                        <button type="button" class="billet-share-button" ${actionAttrs('shareBillet', [billet.id])}><i class="fa-solid fa-share-nodes" aria-hidden="true"></i><span>Partager</span></button>
                        <button type="button" class="notebook-row-edit" ${actionAttrs('openEditBilletModal', [billet.id])}><i class="fa-solid fa-pen" aria-hidden="true"></i> Modifier</button>
                    </div>
                </div>
            </details>
        `;
    });
    list.innerHTML = html;
}

export function openAddBilletModal() {
    hideImportNote(document.getElementById('modal-billet'));
    document.getElementById('billet-modal-title').innerText = "Ajouter une réservation";
    setEditModalDeleteVisible('billets', false);
    document.getElementById('billet-edit-id').value = '';
    document.getElementById('billet-nom').value = '';
    document.getElementById('billet-lieu').value = '';
    document.getElementById('billet-date').value = '';
    document.getElementById('billet-heure').value = '';
    document.getElementById('billet-statut').value = 'confirme';
    document.getElementById('billet-reference').value = '';
    document.getElementById('billet-lien').value = '';
    document.getElementById('billet-notes').value = '';
    openModal('modal-billet');
}

function openEditBilletModal(id) {
    hideImportNote(document.getElementById('modal-billet'));
    const billet = appData.billets.find(b => b.id === id);
    if (!billet) return;
    document.getElementById('billet-modal-title').innerText = "Modifier la réservation";
    setEditModalDeleteVisible('billets', true);
    document.getElementById('billet-edit-id').value = billet.id;
    document.getElementById('billet-nom').value = billet.nom || '';
    document.getElementById('billet-lieu').value = billet.lieu || '';
    document.getElementById('billet-date').value = billet.date || '';
    document.getElementById('billet-heure').value = timeToPickerValue(billet.heure);
    document.getElementById('billet-statut').value = getBilletStatus(billet);
    document.getElementById('billet-reference').value = billet.reference || '';
    document.getElementById('billet-lien').value = billet.lien || '';
    document.getElementById('billet-notes').value = billet.notes || '';
    openModal('modal-billet');
}

function saveBillet() {
    if (!requireEditor()) return;
    const editId = document.getElementById('billet-edit-id').value;
    const nom = document.getElementById('billet-nom').value.trim();
    const lieu = document.getElementById('billet-lieu').value.trim();
    const date = dateToBookingValue(document.getElementById('billet-date').value, editId ? appData.billets?.find(b => b.id === parseInt(editId))?.date : '');
    const heure = timeToPickerValue(document.getElementById('billet-heure').value);
    const statut = getBilletStatus({ statut: document.getElementById('billet-statut').value });
    const reference = document.getElementById('billet-reference').value.trim();
    const lien = completeLink(document.getElementById('billet-lien').value);
    const notes = document.getElementById('billet-notes').value.trim();
    if (!nom || lien === null) {
        reportFieldErrors([
            [document.getElementById('billet-nom'), nom ? '' : 'Indique le lieu ou l’activité.'],
            [document.getElementById('billet-lien'), lien === null ? 'Lien non valide. Ex. : https://exemple.fr/billet' : '']
        ]);
        return;
    }
    if (!appData.billets) appData.billets = [];

    const id = editId ? parseInt(editId) : newItemId();
    if (editId) {
        const billet = appData.billets.find(b => b.id === parseInt(editId));
        if (billet) {
            billet.nom = nom;
            billet.lieu = lieu;
            billet.date = date;
            billet.heure = heure;
            billet.statut = statut;
            billet.reference = reference;
            billet.lien = lien;
            billet.notes = notes;
        }
    } else {
        appData.billets.push({ id, nom: nom, lieu, date, heure, statut, reference, lien, notes });
    }

    saveToLocalStorage();
    renderBillets();
    renderDashboardSummary();
    void savePieceDraft('billets', id);
    closeModal('modal-billet');
}

async function shareBillet(id) {
    const billet = (appData.billets || []).find(item => String(item.id) === String(id));
    if (!billet) return;
    const text = formatBilletShareText(billet);
    const status = document.getElementById('billet-share-status');
    try {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            await navigator.share({ title: billet.nom || 'Réservation GetReady', text });
            if (status) status.textContent = 'La réservation a été partagée.';
            return;
        }
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
        } else {
            const field = document.createElement('textarea');
            field.value = text;
            field.setAttribute('readonly', '');
            field.style.position = 'fixed';
            field.style.opacity = '0';
            document.body.appendChild(field);
            field.select();
            const copied = document.execCommand('copy');
            field.remove();
            if (!copied) throw new Error('Copie indisponible');
        }
        if (status) status.textContent = 'Les détails de la réservation ont été copiés.';
    } catch (error) {
        if (error?.name === 'AbortError') return;
        if (status) status.textContent = 'Le partage a échoué. Réessaie ou copie les détails manuellement.';
    }
}

// Boutons et champs de cette page (data-action), ajoutés à la liste ACTIONS d'app.js.
export const RESERVATIONS_ACTIONS = {
    openAddBilletModal,
    openEditBilletModal,
    saveBillet,
    updateBilletFilter,
    resetBilletFilters,
    shareBillet,
    sortBillets,
    exportBilletsCsv
};
