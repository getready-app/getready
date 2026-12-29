// Liste d’envies : idées sans date, à placer dans une journée ou à mettre au vote.
// Les règles (doublons, placement) sont dans js/envies.js.
import { askText, showMessage } from '../dialogs.js?v=317';
import { retarget, withoutTarget } from '../commentaires.js?v=317';
import { cleanWish, placeWish, WISH_MAX, wishesForVote } from '../envies.js?v=317';
import { VOTE_LIMITS } from '../votes.js?v=317';
import { startActivityDrag } from '../deplacement.js?v=317';
import { actionAttrs, esc, shortText } from '../appli/textes.js?v=317';
import { appData, newItemId } from '../appli/etat.js?v=317';
import { itineraryFullDate, shortDayLabel, sortedItineraryDays } from '../appli/dates.js?v=317';
import { clearFieldError, reportFieldErrors } from '../appli/champs.js?v=317';
import { dropBarDays, pluralActivities, selectedItineraryProgrammeId, setMovingWish, showItineraryDay } from './itineraire.js?v=317';
import { commentBadgeHtml } from './fil-commentaires.js?v=317';
import { openAddVoteModal, voteOptionFieldHtml } from './votes-groupe.js?v=317';
import { deleteWithUndo, isTripReadOnly, openModal, refreshItineraryViews, requireEditor, saveToLocalStorage } from '../appli/appels.js?v=317';

// --- LISTE D'ENVIES (js/envies.js) ---
// Idées sans date, puis placées dans une journée (bouton « Placer », ou glissées sur une date de l'itinéraire).
export function renderWishlist() {
    const list = document.getElementById('wishlist-items');
    if (!list) return;
    const wishes = (appData.envies || []).filter(wish => wish && wish.texte);
    const vote = document.getElementById('wishlist-vote');
    if (vote) vote.hidden = wishes.length < 2;
    list.innerHTML = wishes.length ? wishes.map(wish => `<li class="wish-item">
        <span class="wish-drag" data-wish-id="${esc(wish.id)}" aria-hidden="true" title="Glisser sur une journée"><i class="fa-solid fa-grip-vertical"></i></span>
        <button type="button" class="wish-text" ${actionAttrs('editWish', [wish.id])} aria-label="${esc(`${wish.texte} · modifier`)}">${esc(wish.texte)}</button>
        ${commentBadgeHtml('envie', wish.id, wish.texte, true)}
        <button type="button" class="wish-place" ${actionAttrs('openPlaceWish', [wish.id])} aria-label="${esc(`Placer « ${wish.texte} » dans une journée`)}"><i class="fa-solid fa-calendar-plus" aria-hidden="true"></i><span class="wish-place-label"> Placer</span></button>
        <button type="button" class="wish-delete" ${actionAttrs('deleteWish', [wish.id])} aria-label="${esc(`Supprimer « ${wish.texte} »`)}"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
    </li>`).join('') : '<li class="wishlist-empty">Aucune envie pour l’instant.</li>';
}

function handleWishEnter(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        addWish();
    } else clearFieldError(event.target);
}

function addWish() {
    if (!requireEditor()) return;
    const input = document.getElementById('wish-input');
    const wish = cleanWish(input.value, appData.envies);
    if (wish.error) {
        reportFieldErrors([[input, wish.error]]);
        return;
    }
    appData.envies = [...(appData.envies || []), { id: newItemId(), texte: wish.texte, at: new Date().toISOString() }];
    input.value = '';
    clearFieldError(input);
    saveToLocalStorage();
    renderWishlist();
    input.focus();
}

const findWish = wishId => (appData.envies || []).find(wish => String(wish?.id) === String(wishId));

async function editWish(wishId) {
    const wish = findWish(wishId);
    if (!wish || !requireEditor()) return;
    const text = await askText({ title: 'Modifier l’envie', label: 'Envie', value: wish.texte, confirmLabel: 'Enregistrer', maxLength: WISH_MAX });
    if (text === null || !findWish(wishId)) return;
    const cleaned = cleanWish(text, appData.envies, wishId);
    if (cleaned.error) {
        await showMessage({ title: 'Pas enregistré', message: cleaned.error });
        return;
    }
    appData.envies = appData.envies.map(item => (String(item?.id) === String(wishId) ? { ...item, texte: cleaned.texte } : item));
    saveToLocalStorage();
    renderWishlist();
}

function deleteWish(wishId) {
    const wish = findWish(wishId);
    if (!wish || !requireEditor()) return;
    deleteWithUndo(`Supprimé : « ${shortText(wish.texte)} »`, ['envies', 'commentaires'], () => {
        appData.envies = (appData.envies || []).filter(item => String(item?.id) !== String(wishId));
        if (appData.commentaires) appData.commentaires = withoutTarget(appData.commentaires, `envie:${wishId}`);
    }, renderWishlist);
}

// Même fenêtre que « Déplacer l'activité » : la liste des journées de chaque étape.
function openPlaceWish(wishId) {
    const wish = findWish(wishId);
    if (!wish || !requireEditor()) return;
    setMovingWish(wish.id);
    document.getElementById('move-activity-title').textContent = 'Placer l’envie';
    document.getElementById('move-activity-name').textContent = wish.texte;
    const stages = (appData.programme || []).filter(item => item.jours?.length);
    document.getElementById('move-activity-hint').textContent = stages.length
        ? 'Choisis la journée. Tu pourras ajouter l’heure ensuite.'
        : 'Ajoute d’abord une étape et ses journées dans l’itinéraire.';
    document.getElementById('move-activity-days').innerHTML = stages.map(item => `
        <div class="move-stage" role="group" aria-label="${esc(item.ville || 'Étape')}">${stages.length > 1 ? `<h4>${esc(item.ville || 'Étape')}</h4>` : ''}<div class="move-days">${sortedItineraryDays(item).map(date => {
            const count = (item.activites || []).filter(entry => entry.date === date).length;
            return `<button type="button" class="move-day" ${actionAttrs('chooseActivityDay', [item.id, date])} aria-label="${esc(`${itineraryFullDate(date)}, ${pluralActivities(count)}`)}">${esc(shortDayLabel(date))}</button>`;
        }).join('')}</div></div>`).join('');
    openModal('modal-move');
}

// L'envie devient une activité sans heure de cette journée ; la journée s'affiche dans l'itinéraire. « Annuler » remet tout.
export function placeWishOn(wishId, stageId, date) {
    setMovingWish(null);
    const wish = findWish(wishId);
    if (!wish || !requireEditor()) return;
    const trial = { programme: JSON.parse(JSON.stringify(appData.programme || [])), envies: JSON.parse(JSON.stringify(appData.envies || [])) };
    if (!placeWish(trial, { wishId, stageId, date }, () => 0)) return;
    deleteWithUndo(`Placée au ${shortDayLabel(date)} : « ${shortText(wish.texte)} »`, ['programme', 'envies', 'commentaires'], () => {
        let activityId = null;
        placeWish(appData, { wishId, stageId, date }, () => (activityId = newItemId()));
        if (appData.commentaires && activityId !== null) appData.commentaires = retarget(appData.commentaires, `envie:${wishId}`, `activite:${activityId}`);
        showItineraryDay((appData.programme || []).find(item => String(item.id) === String(stageId))?.id ?? selectedItineraryProgrammeId, date);
    }, refreshItineraryViews);
}

// Mettre au vote : la fenêtre « Nouveau vote », avec les envies comme choix (6 au plus).
function openVoteFromWishes() {
    const options = wishesForVote(appData.envies);
    if (options.length < 2) return;
    openAddVoteModal();
    document.getElementById('vote-question').value = 'Quelle envie choisir ?';
    document.getElementById('vote-options-fields').innerHTML = options.map((text, index) => voteOptionFieldHtml(index, text)).join('');
    document.getElementById('vote-option-add').hidden = options.length >= VOTE_LIMITS.maxOptions;
}

document.addEventListener('pointerdown', event => {
    const handle = event.target.closest?.('.wish-drag');
    if (!handle || isTripReadOnly()) return;
    const wish = findWish(handle.dataset.wishId);
    const row = handle.closest('.wish-item');
    if (!wish || !row) return;
    startActivityDrag(event, {
        label: wish.texte,
        findTarget: (x, y) => document.elementFromPoint(x, y)?.closest('.itinerary-date-card') || null,
        dropDays: () => dropBarDays('.itinerary-date-card'),
        onStart: () => row.classList.add('is-moving'),
        onDrop: card => placeWishOn(wish.id, ...JSON.parse(card.dataset.actionArgs))
    });
    window.addEventListener('pointerup', () => row.classList.remove('is-moving'), { once: true });
    window.addEventListener('pointercancel', () => row.classList.remove('is-moving'), { once: true });
});

export const ENVIES_ACTIONS = {
    handleWishEnter,
    addWish,
    editWish,
    deleteWish,
    openPlaceWish,
    openVoteFromWishes
};
