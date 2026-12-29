// Votes du groupe : cartes, nouveau vote, voter, terminer, supprimer.
// Le compte des voix est dans js/votes.js.
import { askConfirm, showMessage } from '../dialogs.js?v=317';
import { withoutTarget } from '../commentaires.js?v=317';
import { castBallot, cleanVoteDraft, closeVote, removeBallot, VOTE_LIMITS, voteResults } from '../votes.js?v=317';
import { actionAttrs, esc } from '../appli/textes.js?v=317';
import { appData, DEMO_PREVIEW, newItemId } from '../appli/etat.js?v=317';
import { clearFieldError, reportFieldErrors } from '../appli/champs.js?v=317';
import { commentBadgeHtml } from './fil-commentaires.js?v=317';
import { closeModal, openModal, renderDashboardSummary, requireEditor, saveToLocalStorage } from '../appli/appels.js?v=317';

// --- VOTES DU GROUPE (js/votes.js) ---
// Chaque compte vote pour lui-même : son empreinte (jamais son nom ni son adresse). Démo : un seul votant, sur cet appareil.
export function currentVoter() {
    return DEMO_PREVIEW ? 'demo' : (window.getReadyTrips?.archiveKey?.() || '');
}

function voteCardHtml(vote, voter) {
    const result = voteResults(vote, appData.voteBallots, voter);
    const canVote = Boolean(voter) && !result.isClosed;
    const winner = result.rows.find(row => String(row.id) === String(result.winner));
    const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;
    const state = result.isClosed ? `Terminé · choisi : ${winner?.texte || '—'}` : `Ouvert · ${plural(result.total, 'réponse')}`;
    const options = result.rows.map(row => {
        const isWinner = result.isClosed && String(row.id) === String(result.winner);
        const label = `${row.texte} : ${plural(row.count, 'voix')}${row.isMine ? ', ton choix' : ''}${isWinner ? ', choix gardé' : ''}`;
        return `<li><button type="button" class="vote-option${row.isMine ? ' is-mine' : ''}${isWinner ? ' is-winner' : ''}" ${canVote ? actionAttrs('castVote', [vote.id, row.id]) : 'disabled'} aria-pressed="${row.isMine}" aria-label="${esc(label)}">
            <span class="vote-bar" style="width: ${row.percent}%" aria-hidden="true"></span>
            <span class="vote-option-text">${isWinner ? '<i class="fa-solid fa-trophy" aria-hidden="true"></i> ' : row.isMine ? '<i class="fa-solid fa-check" aria-hidden="true"></i> ' : ''}${esc(row.texte)}</span>
            <span class="vote-option-count" aria-hidden="true">${row.count} · ${row.percent} %</span></button></li>`;
    }).join('');
    const actions = [
        result.mine !== null && !result.isClosed ? `<button type="button" class="vote-action" ${actionAttrs('removeMyVote', [vote.id])}>Retirer mon vote</button>` : '',
        `<button type="button" class="vote-action" ${actionAttrs('toggleVoteClosed', [vote.id])}>${result.isClosed ? 'Rouvrir le vote' : 'Terminer le vote'}</button>`,
        commentBadgeHtml('vote', vote.id, vote.question, true, 'vote-action'),
        `<button type="button" class="vote-action is-danger" ${actionAttrs('deleteVote', [vote.id])}>Supprimer</button>`
    ].join('');
    return `<article class="vote-card${result.isClosed ? ' is-closed' : ''}" data-vote-id="${esc(vote.id)}">
        <div class="vote-head"><h3>${esc(vote.question)}</h3><span class="vote-state">${esc(state)}</span></div>
        ${voter ? '' : '<div class="vote-note">Connecte-toi pour voter.</div>'}
        <ul class="vote-options">${options}</ul>
        <div class="vote-actions">${actions}</div>
    </article>`;
}

export function renderVotes() {
    const list = document.getElementById('votes-list');
    if (!list) return;
    const votes = (appData.votes || []).filter(vote => vote && Array.isArray(vote.options));
    const voter = currentVoter();
    // Ouverts d'abord, puis les plus récents.
    const sorted = votes.slice().sort((a, b) => Number(Boolean(a.closed)) - Number(Boolean(b.closed)) || String(b.at || '').localeCompare(String(a.at || '')));
    list.innerHTML = sorted.length ? sorted.map(vote => voteCardHtml(vote, voter)).join('')
        : '<div class="empty-state votes-empty"><span class="empty-state-icon"><i class="fa-solid fa-square-poll-vertical" aria-hidden="true"></i></span><h3>Pas encore de vote</h3><div>Propose un choix au groupe : un restaurant, une activité, une date.</div></div>';
}

export function voteOptionFieldHtml(index, value = '') {
    return `<div class="input-group vote-option-field"><label for="vote-option-${index}">Choix ${index + 1}</label><input type="text" id="vote-option-${index}" maxlength="${VOTE_LIMITS.option}" value="${esc(value)}" placeholder="${index ? 'Ex. : fruits de mer' : 'Ex. : crêperie du port'}"></div>`;
}

function voteOptionInputs() {
    return [...document.querySelectorAll('#vote-options-fields input')];
}

export function openAddVoteModal() {
    if (!requireEditor()) return;
    const question = document.getElementById('vote-question');
    question.value = '';
    clearFieldError(question); // message d'un essai précédent
    document.getElementById('vote-options-fields').innerHTML = [0, 1].map(index => voteOptionFieldHtml(index)).join('');
    document.getElementById('vote-option-add').hidden = false;
    openModal('modal-vote');
}

function addVoteOptionField() {
    const inputs = voteOptionInputs();
    if (inputs.length >= VOTE_LIMITS.maxOptions) return;
    document.getElementById('vote-options-fields').insertAdjacentHTML('beforeend', voteOptionFieldHtml(inputs.length));
    document.getElementById('vote-option-add').hidden = inputs.length + 1 >= VOTE_LIMITS.maxOptions;
    document.getElementById(`vote-option-${inputs.length}`)?.focus();
}

function saveVote() {
    if (!requireEditor()) return;
    const question = document.getElementById('vote-question');
    const inputs = voteOptionInputs();
    const draft = cleanVoteDraft({ question: question.value, options: inputs.map(input => input.value) });
    if (draft.error) {
        const target = draft.field === 'question' ? question : (inputs.find(input => !input.value.trim()) || inputs[0]);
        reportFieldErrors([[target, draft.error]]);
        return;
    }
    appData.votes = [...(appData.votes || []), { id: newItemId(), question: draft.question, options: draft.options.map(texte => ({ id: newItemId(), texte })), at: new Date().toISOString() }];
    saveToLocalStorage();
    renderVotes();
    renderDashboardSummary();
    closeModal('modal-vote');
}

function findVote(voteId) {
    return (appData.votes || []).find(vote => String(vote?.id) === String(voteId));
}

function castVote(voteId, optionId) {
    const vote = findVote(voteId);
    const voter = currentVoter();
    if (!vote || !voter || vote.closed || !requireEditor()) return;
    appData.voteBallots = castBallot(appData.voteBallots, vote, voter, optionId);
    saveToLocalStorage();
    renderVotes();
    renderDashboardSummary();
}

function removeMyVote(voteId) {
    const vote = findVote(voteId);
    const voter = currentVoter();
    if (!vote || !voter || vote.closed || !requireEditor()) return;
    appData.voteBallots = removeBallot(appData.voteBallots, vote, voter);
    saveToLocalStorage();
    renderVotes();
    renderDashboardSummary();
}

async function toggleVoteClosed(voteId) {
    const vote = findVote(voteId);
    if (!vote || !requireEditor()) return;
    let next;
    if (vote.closed) {
        const { closed, ...open } = vote;
        next = open;
    } else {
        const done = closeVote(vote, appData.voteBallots, new Date().toISOString());
        if (done.error) {
            await showMessage({ title: 'Pas encore possible', message: done.error });
            return;
        }
        next = done.vote;
    }
    appData.votes = (appData.votes || []).map(item => (String(item?.id) === String(voteId) ? next : item));
    saveToLocalStorage();
    renderVotes();
    renderDashboardSummary();
}

async function deleteVote(voteId) {
    const vote = findVote(voteId);
    if (!vote || !requireEditor()) return;
    const isSure = await askConfirm({ title: 'Supprimer ce vote ?', message: `« ${vote.question} » et les réponses de tout le groupe seront effacés.`, confirmLabel: 'Supprimer', cancelLabel: 'Garder' });
    if (!isSure || !findVote(voteId)) return;
    appData.votes = (appData.votes || []).filter(item => String(item?.id) !== String(voteId));
    appData.voteBallots = (appData.voteBallots || []).filter(ballot => String(ballot?.vote) !== String(voteId));
    if (appData.commentaires) appData.commentaires = withoutTarget(appData.commentaires, `vote:${voteId}`);
    saveToLocalStorage();
    renderVotes();
    renderDashboardSummary();
}

export const VOTES_ACTIONS = {
    openAddVoteModal,
    addVoteOptionField,
    saveVote,
    castVote,
    removeMyVote,
    toggleVoteClosed,
    deleteVote
};
