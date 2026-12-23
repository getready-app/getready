// Documents de voyage (Carnet) : passeport, visa, assurance et leur date de fin.
// Les règles de validité sont dans js/documents-voyage.js.
import { DOCUMENT_TYPES, documentRows, isExpiryDay, looksLikeNumber } from '../documents-voyage.js?v=315';
import { actionAttrs, esc } from '../appli/textes.js?v=315';
import { appData, newItemId } from '../appli/etat.js?v=315';
import { dateToPickerValue, parsePickerDate } from '../appli/dates.js?v=315';
import { clearFieldError, reportFieldErrors } from '../appli/champs.js?v=315';
import { closeModal, openModal, refreshAfterCategoryChange, requireEditor, saveToLocalStorage, setEditModalDeleteVisible } from '../appli/appels.js?v=315';

// --- DOCUMENTS DE VOYAGE (js/documents-voyage.js) ---
// Type, personne et date de fin de validité. Jamais le numéro : le formulaire le refuse.
export function travelDocumentRows() {
    const day = value => dateToPickerValue(parsePickerDate(value));
    return documentRows(appData.travelDocuments, { start: day(appData.tripStart), end: day(appData.tripEnd) }, dateToPickerValue(new Date()));
}

export function renderTravelDocuments() {
    const list = document.getElementById('documents-list');
    if (!list) return;
    const rows = travelDocumentRows();
    const marks = { alert: 'fa-triangle-exclamation', warn: 'fa-triangle-exclamation', ok: 'fa-circle-check' };
    list.innerHTML = rows.map(({ doc, title, icon, level, text }) => {
        const until = isExpiryDay(doc.expire) ? `Jusqu’au ${parsePickerDate(doc.expire).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}` : '';
        return `
        <button type="button" class="notebook-row document-row is-${level}" ${actionAttrs('openEditDocument', [doc.id])} aria-haspopup="dialog">
            <span class="notebook-row-icon is-blue" aria-hidden="true"><i class="fa-solid ${icon}"></i></span>
            <span class="notebook-row-copy"><strong>${esc(title)}</strong>${until ? `<small>${esc(until)}</small>` : ''}${text ? `<span class="document-state">${marks[level] ? `<i class="fa-solid ${marks[level]}" aria-hidden="true"></i> ` : ''}${esc(text)}</span>` : ''}</span>
            <i class="fa-solid fa-chevron-right notebook-row-chevron" aria-hidden="true"></i>
        </button>`;
    }).join('') || '<div class="documents-empty">Note la date de fin de ton passeport ou de ton visa : GetReady te prévient s’il expire avant la fin du voyage.</div>';
    document.getElementById('documents-margin').hidden = !rows.some(row => row.isMargin);
}

function openDocumentForm(doc = null) {
    document.getElementById('document-modal-title').textContent = doc ? 'Modifier le document' : 'Ajouter un document';
    document.getElementById('document-edit-id').value = doc?.id ?? '';
    const type = document.getElementById('document-type');
    type.innerHTML = DOCUMENT_TYPES.map(([key, label]) => `<option value="${key}">${esc(label)}</option>`).join('');
    type.value = DOCUMENT_TYPES.some(([key]) => key === doc?.type) ? doc.type : doc ? 'autre' : 'passeport';
    for (const [field, value] of [['name', doc?.nom], ['who', doc?.qui], ['expiry', doc?.expire]]) {
        const input = document.getElementById(`document-${field}`);
        input.value = value || '';
        clearFieldError(input);
    }
    document.getElementById('document-people').innerHTML = (appData.budgetPeople || []).map(name => `<option value="${esc(name)}"></option>`).join('');
    setEditModalDeleteVisible('travelDocuments', Boolean(doc));
    updateDocumentForm();
    openModal('modal-document');
}

function openAddDocument() {
    if (requireEditor()) openDocumentForm();
}

function openEditDocument(id) {
    const doc = (appData.travelDocuments || []).find(item => item.id === id);
    if (doc) openDocumentForm(doc);
}

function updateDocumentForm() {
    document.getElementById('document-name-group').hidden = document.getElementById('document-type').value !== 'autre';
    const expiry = document.getElementById('document-expiry');
    expiry.classList.toggle('is-empty', !expiry.value);
}

function saveTravelDocument() {
    if (!requireEditor()) return;
    const [typeInput, nameInput, whoInput, expiryInput] = ['type', 'name', 'who', 'expiry'].map(field => document.getElementById(`document-${field}`));
    const type = typeInput.value;
    const nom = type === 'autre' ? nameInput.value.trim() : '';
    const qui = whoInput.value.trim();
    const expire = expiryInput.value;
    const noNumber = value => (looksLikeNumber(value) ? 'N’écris pas le numéro du document ici.' : '');
    if (reportFieldErrors([
        [nameInput, type === 'autre' && !nom ? 'Indique le nom du document.' : noNumber(nom)],
        [whoInput, noNumber(qui)],
        [expiryInput, !expire ? 'Indique la date de fin de validité.' : isExpiryDay(expire) ? '' : 'Vérifie l’année.']
    ])) return;
    const editId = document.getElementById('document-edit-id').value;
    const documents = Array.isArray(appData.travelDocuments) ? appData.travelDocuments : (appData.travelDocuments = []);
    const index = editId ? documents.findIndex(item => String(item.id) === editId) : -1;
    const doc = { id: editId ? Number(editId) : newItemId(), type, ...(nom ? { nom } : {}), ...(qui ? { qui } : {}), expire };
    // Supprimé par quelqu'un d'autre pendant la modification : ce qui vient d'être saisi est gardé.
    if (index < 0) documents.push(doc);
    else documents[index] = doc;
    saveToLocalStorage();
    refreshAfterCategoryChange('travelDocuments');
    closeModal('modal-document');
}

// Boutons et champs de cette partie (data-action), ajoutés à la liste ACTIONS d'app.js.
export const DOCUMENTS_ACTIONS = {
    openAddDocument,
    openEditDocument,
    updateDocumentForm,
    saveTravelDocument
};
