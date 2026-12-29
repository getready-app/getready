// Infos utiles du Carnet : adresses, codes, numéros, liens et sources officielles.
import { pieceMarkHtml, piecesHtml, savePieceDraft } from '../pieces.js?v=317';
import { actionAttrs, completeLink, esc, safeUrl } from '../appli/textes.js?v=317';
import { appData, newItemId } from '../appli/etat.js?v=317';
import { reportFieldErrors } from '../appli/champs.js?v=317';
import { populateHotelMapSelect, populateItineraryMapSelect } from './adresses.js?v=317';
import { closeModal, openModal, requireEditor, saveToLocalStorage, setEditModalDeleteVisible } from '../appli/appels.js?v=317';

// --- INFOS ---
export function renderInfos() {
    const list = document.getElementById('infos-list');
    list.innerHTML = '';

    const iconsMap = {
        "urgence": '<i class="fa-solid fa-phone"></i>',
        "hôtel": '<i class="fa-solid fa-bed"></i>',
        "pass": '<i class="fa-solid fa-train"></i>',
        "wifi": '<i class="fa-solid fa-wifi"></i>'
    };

    let html = '';
    appData.infos.forEach(info => {
        let currentIcon = '<i class="fa-solid fa-circle-info"></i>';
        const lowerTitle = info.titre.toLowerCase();
        const link = safeUrl(info.lien);
        const sourcesHtml = (Array.isArray(info.sources) ? info.sources : []).map(source => {
            const href = safeUrl(source?.url);
            if (!href) return '';
            const label = esc(source?.label || 'Source officielle');
            return `<a class="info-source-link" href="${href}" target="_blank" rel="noopener noreferrer">${label}<i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a>`;
        }).filter(Boolean).join('');

        for (const [key, icon] of Object.entries(iconsMap)) {
            if (lowerTitle.includes(key)) {
                currentIcon = icon;
                break;
            }
        }

        html += `
            <details class="notebook-row info-row">
                <summary>
                    <span class="notebook-row-icon is-blue" aria-hidden="true">${currentIcon}</span>
                    <span class="notebook-row-copy"><strong>${esc(info.titre)}</strong>${info.desc ? `<small>${esc(info.desc)}</small>` : ''}</span>
                    ${pieceMarkHtml('infos', info.id)}
                    <i class="fa-solid fa-chevron-down notebook-row-chevron" aria-hidden="true"></i>
                </summary>
                <div class="notebook-row-body">
                    ${info.desc ? `<p class="notebook-text">${esc(info.desc)}</p>` : ''}
                    ${sourcesHtml ? `<div class="info-source-list" role="group" aria-label="Sources officielles">${sourcesHtml}</div>` : ''}
                    ${piecesHtml('infos', info.id)}
                    <div class="notebook-row-actions">
                        ${link ? `<a href="${link}" target="_blank" rel="noopener noreferrer" class="billet-link">Ouvrir le lien</a>` : ''}
                        <button type="button" class="notebook-row-edit" ${actionAttrs('openEditInfoModal', [info.id])}><i class="fa-solid fa-pen" aria-hidden="true"></i> Modifier</button>
                    </div>
                </div>
            </details>
        `;
    });
    list.innerHTML = html || '<p>Aucune info pour le moment. Garde ici une adresse, un code ou un numéro utile.</p>';

    populateHotelMapSelect();
    populateItineraryMapSelect();
}

export function openAddInfoModal() {
    document.getElementById('info-modal-title').innerText = "Ajouter une info utile";
    setEditModalDeleteVisible('infos', false);
    document.getElementById('info-edit-id').value = '';
    document.getElementById('info-title').value = '';
    document.getElementById('info-desc').value = '';
    document.getElementById('info-lien').value = '';
    openModal('modal-infos');
}

function openEditInfoModal(id) {
    const info = appData.infos.find(i => i.id === id);
    if (!info) return;
    document.getElementById('info-modal-title').innerText = "Modifier l'info";
    setEditModalDeleteVisible('infos', true);
    document.getElementById('info-edit-id').value = info.id;
    document.getElementById('info-title').value = info.titre || '';
    document.getElementById('info-desc').value = info.desc || '';
    document.getElementById('info-lien').value = info.lien || '';
    openModal('modal-infos');
}

function saveInfo() {
    if (!requireEditor()) return;
    const editId = document.getElementById('info-edit-id').value;
    const titre = document.getElementById('info-title').value.trim();
    const desc = document.getElementById('info-desc').value.trim();
    const lien = completeLink(document.getElementById('info-lien').value);
    if (!titre || lien === null) {
        reportFieldErrors([
            [document.getElementById('info-title'), titre ? '' : 'Indique un titre.'],
            [document.getElementById('info-lien'), lien === null ? 'Lien non valide. Ex. : https://exemple.fr' : '']
        ]);
        return;
    }

    const id = editId ? parseInt(editId) : newItemId();
    if (editId) {
        const info = appData.infos.find(i => i.id === parseInt(editId));
        if (info) {
            info.titre = titre;
            info.desc = desc;
            info.lien = lien;
        }
    } else {
        appData.infos.push({ id, titre: titre, desc: desc, lien });
    }
    saveToLocalStorage();
    renderInfos();
    void savePieceDraft('infos', id);
    closeModal('modal-infos');
}

// All UI actions are routed through one delegated listener. No HTML expression
// is evaluated; each action is looked up in this explicit allowlist.
export const INFOS_ACTIONS = {
    openAddInfoModal,
    openEditInfoModal,
    saveInfo
};
