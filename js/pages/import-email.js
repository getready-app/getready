// Fenêtre « Importer une réservation » : l’e-mail collé est lu sur l’appareil, puis le bon formulaire s’ouvre prérempli.
// La lecture du texte est dans js/import-reservation.js.
import { alerteDate, lireConfirmation, TYPES as IMPORT_TYPES } from '../import-reservation.js?v=317';
import { esc } from '../appli/textes.js?v=317';
import { appData } from '../appli/etat.js?v=317';
import { dateToBookingValue } from '../appli/dates.js?v=317';
import { clearFilledFieldErrors, syncPickerControls } from '../appli/champs.js?v=317';
import { openAddBilletModal } from './reservations.js?v=317';
import { openAddTransportModal, openAddVolModal } from './vols-trajets.js?v=317';
import { openModal, replaceModal, switchDashboardTab, switchNotebookTab } from '../appli/appels.js?v=317';

// Import d'une réservation en collant l'e-mail de confirmation (lot 5, demande de Mohamed du 22/12/2026) : le texte
// est lu sur l'appareil (js/import-reservation.js) ; le formulaire du vol, du trajet ou de la réservation s'ouvre
// prérempli, et rien n'est enregistré avant « Enregistrer ». Le texte collé est effacé dès qu'il a servi.
const IMPORT_FORMS = {
    vol: { tab: 'infos', notebook: 'vols', modal: 'modal-vol', open: () => openAddVolModal(), fields: {
        compagnie: 'vol-compagnie', num1: 'vol-num-1', dep: 'vol-dep', depCity: 'vol-dep-city', arr: 'vol-arr', arrCity: 'vol-arr-city',
        depTime: 'vol-dep-time', arrTime: 'vol-arr-time', depTerminal: 'vol-dep-terminal', arrTerminal: 'vol-arr-terminal', layoverCode: 'vol-layover-code',
        num2: 'vol-num-2', layoverArrTime: 'vol-layover-arr-time', layoverDepTime: 'vol-layover-dep-time', seats: 'vol-seats', pnr: 'vol-pnr', date: 'vol-date' } },
    train: { tab: 'infos', notebook: 'vols', modal: 'modal-transport', open: () => openAddTransportModal(), fields: {
        type: 'transport-type', train: 'transport-nom', date: 'transport-date', depStation: 'transport-dep-gare', depTime: 'transport-dep-heure',
        depPlatform: 'transport-dep-voie', arrStation: 'transport-arr-gare', arrTime: 'transport-arr-heure', seat: 'transport-siege', notes: 'transport-notes' } },
    hebergement: { tab: 'infos', notebook: 'reservations', modal: 'modal-billet', open: () => openAddBilletModal(), fields: {
        nom: 'billet-nom', lieu: 'billet-lieu', date: 'billet-date', heure: 'billet-heure', statut: 'billet-statut', reference: 'billet-reference', notes: 'billet-notes' } }
};
IMPORT_FORMS.billet = IMPORT_FORMS.hebergement;

export function openImportReservation() {
    document.getElementById('import-texte').value = '';
    document.getElementById('import-result').textContent = '';
    document.getElementById('import-type-group').hidden = true;
    document.getElementById('import-type').value = '';
    document.getElementById('import-open').disabled = true;
    openModal('modal-import');
}

// Un billet d'un autre voyage (ou d'une autre année) se voit avant d'être enregistré.
function importDateWarning(lecture, show) {
    const alerte = alerteDate(lecture.jour, appData.tripStart, appData.tripEnd);
    return alerte ? show(alerte) : '';
}

function renderImportResult(lecture) {
    const result = document.getElementById('import-result');
    const typeGroup = document.getElementById('import-type-group');
    typeGroup.hidden = false;
    document.getElementById('import-type').value = lecture.type || '';
    document.getElementById('import-open').disabled = !lecture.type;
    if (!lecture.type) {
        result.dataset.state = 'none';
        result.textContent = 'Je n’ai reconnu ni vol, ni train, ni hébergement, ni billet. Choisis le type ci-dessous pour essayer quand même, ou remplis le formulaire à la main.';
        return;
    }
    result.dataset.state = 'found';
    result.innerHTML = `<strong>${esc(IMPORT_TYPES[lecture.type])}${lecture.resume ? ` : ${esc(lecture.resume)}` : ''}</strong>`
        + `<span>Trouvé : ${lecture.trouves.length ? esc(lecture.trouves.join(', ')) : 'presque rien'}.</span>`
        + (lecture.aVerifier.length ? `<span>À compléter : ${esc(lecture.aVerifier.join(', '))}.</span>` : '')
        + importDateWarning(lecture, alerte => `<span class="import-warning">${esc(alerte)}</span>`)
        + '<span>Le formulaire s’ouvre prérempli : relis-le avant d’enregistrer.</span>';
}

function lireEmailReservation() {
    const texte = document.getElementById('import-texte').value;
    if (!texte.trim()) {
        const result = document.getElementById('import-result');
        result.dataset.state = 'none';
        result.textContent = 'Colle d’abord le texte de l’e-mail de confirmation.';
        document.getElementById('import-texte').focus();
        return;
    }
    renderImportResult(lireConfirmation(texte));
}

function choisirTypeImport(type) {
    const texte = document.getElementById('import-texte').value;
    if (!type) { document.getElementById('import-open').disabled = true; return; }
    renderImportResult(lireConfirmation(texte, type));
}

function ouvrirImportReservation() {
    const type = document.getElementById('import-type').value;
    const form = IMPORT_FORMS[type];
    if (!form) return;
    const lecture = lireConfirmation(document.getElementById('import-texte').value, type);
    document.getElementById('import-texte').value = '';
    replaceModal('modal-import', () => {
        switchDashboardTab(form.tab);
        switchNotebookTab(form.notebook);
        form.open();
        const modal = document.getElementById(form.modal);
        for (const [key, id] of Object.entries(form.fields)) {
            const input = document.getElementById(id);
            if (input && lecture.champs[key]) input.value = lecture.champs[key];
        }
        // L'année lue dans l'e-mail est gardée quand la date courte serait relue dans une autre année.
        if (lecture.jour && form.fields.date) document.getElementById(form.fields.date).value = dateToBookingValue(lecture.jour);
        syncPickerControls(modal);
        clearFilledFieldErrors(modal);
        showImportNote(modal, lecture);
    });
}

// Rappel en haut du formulaire prérempli ; retiré à la prochaine ouverture du formulaire.
function showImportNote(modal, lecture) {
    hideImportNote(modal);
    const note = document.createElement('p');
    note.className = 'import-note';
    note.setAttribute('role', 'status');
    note.textContent = `Prérempli depuis l’e-mail${lecture.aVerifier.length ? ` (à compléter : ${lecture.aVerifier.join(', ')})` : ''}. ${importDateWarning(lecture, alerte => `${alerte} `)}Relis avant d’enregistrer.`;
    modal.querySelector('h3')?.after(note);
}

export function hideImportNote(modal) {
    modal?.querySelectorAll('.import-note').forEach(note => note.remove());
}

// Boutons et champs de cette page (data-action), ajoutés à la liste ACTIONS d'app.js.
export const IMPORT_EMAIL_ACTIONS = {
    lireEmailReservation,
    choisirTypeImport,
    ouvrirImportReservation
};
