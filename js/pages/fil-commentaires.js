// Commentaires et 👍 du groupe : bulle, fenêtre des messages, envoi, suppression.
// Le tri et le compte des messages sont dans js/commentaires.js.
import { addComment, cleanComment, commentCount, commentsOf, removeComment, timeLabel, toggleThumb } from '../commentaires.js?v=317';
import { actionAttrs, esc, shortText } from '../appli/textes.js?v=317';
import { appData, DEMO_PREVIEW, newItemId } from '../appli/etat.js?v=317';
import { clearFieldError, reportFieldErrors } from '../appli/champs.js?v=317';
import { renderProgramme } from './itineraire.js?v=317';
import { commentAuthor, currentVoter, deleteWithUndo, isTripReadOnly, openModal, renderVotes, renderWishlist, requireEditor, saveToLocalStorage } from '../appli/appels.js?v=317';

// --- COMMENTAIRES ET 👍 (js/commentaires.js) ---
// Sur les envies et les votes (toujours), et sur l'activité née d'une envie placée (seulement s'il y a déjà des messages).
let openCommentTarget = '';

function commentTargetLabel(cible) {
    const [kind, id] = String(cible).split(':');
    const same = item => String(item?.id) === id;
    if (kind === 'envie') return (appData.envies || []).find(same)?.texte || '';
    if (kind === 'vote') return (appData.votes || []).find(same)?.question || '';
    return (appData.programme || []).flatMap(stage => stage.activites || []).find(same)?.texte || '';
}

// always : bulle même sans message. className : pour l'aligner sur les boutons voisins (votes).
export function commentBadgeHtml(kind, id, label, always, className = '') {
    const { textes, pouces } = commentCount(appData.commentaires, `${kind}:${id}`);
    if (!always && !textes && !pouces) return '';
    const count = [textes && `${textes} message${textes > 1 ? 's' : ''}`, pouces && `${pouces} 👍`].filter(Boolean).join(', ') || 'aucun message';
    const inside = className ? `<i class="fa-regular fa-comment" aria-hidden="true"></i> Commentaires${textes || pouces ? ` (${textes + pouces})` : ''}`
        : `<i class="fa-regular fa-comment" aria-hidden="true"></i>${textes || pouces ? `<span>${textes + pouces}</span>` : ''}`;
    return `<button type="button" class="${className || 'comment-badge'}" ${actionAttrs('openComments', [kind, id])} aria-label="${esc(`Commentaires sur « ${label} » : ${count}`)}">${inside}</button>`;
}

function openComments(kind, id) {
    openCommentTarget = `${kind}:${id}`;
    const input = document.getElementById('comment-input');
    input.value = '';
    clearFieldError(input);
    renderComments();
    openModal('modal-comments');
}

export function renderComments() {
    if (!openCommentTarget) return;
    const voter = currentVoter();
    const { textes, pouces, mine, names } = commentsOf(appData.commentaires, openCommentTarget, voter);
    document.getElementById('comments-target').textContent = commentTargetLabel(openCommentTarget) || 'Idée supprimée entre-temps';
    const thumb = document.getElementById('comments-thumb');
    thumb.setAttribute('aria-pressed', String(mine));
    thumb.disabled = !voter;
    thumb.textContent = `👍 ${mine ? 'Partant·e' : 'Je suis partant·e'}${pouces.length ? ` · ${pouces.length}` : ''}`;
    thumb.title = names.join(', ');
    const now = new Date();
    document.getElementById('comments-list').innerHTML = textes.length ? textes.map(item => `<li class="comment-item${item.isMine ? ' is-mine' : ''}">
        <div class="comment-body"><div class="comment-meta"><strong>${esc(item.auteur)}</strong>${timeLabel(item.at, now) ? ` · ${esc(timeLabel(item.at, now))}` : ''}</div><div class="comment-text">${esc(item.texte)}</div></div>
        ${item.isMine ? `<button type="button" class="comment-delete" ${actionAttrs('deleteComment', [item.id])} aria-label="Supprimer mon message"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>` : ''}
    </li>`).join('') : '<li class="comments-empty">Pas encore de message. Écris le premier.</li>';
    // Sans prénom (un compte créé avec une adresse e-mail n'a pas de nom) : « Un membre », jamais l'adresse.
    const unnamed = !DEMO_PREVIEW && commentAuthor() === 'Un membre';
    document.getElementById('comments-who').textContent = isTripReadOnly() ? 'Lecture seule : tu peux lire les messages, sans en écrire.' : voter
        ? `Signé « ${commentAuthor()} »${DEMO_PREVIEW ? ' (démo)' : ''}.${unnamed ? ' Ajoute ton prénom dans Réglages, « Profil », pour signer de ton prénom.' : ''}${names.length ? ` 👍 : ${names.join(', ')}.` : ''}`
        : 'Connecte-toi pour écrire un message.';
}

function refreshCommentViews() {
    renderComments();
    renderWishlist();
    renderVotes();
    renderProgramme();
}

function handleCommentEnter(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        sendComment();
    } else clearFieldError(event.target);
}

function sendComment() {
    const voter = currentVoter();
    if (!openCommentTarget || !voter || !requireEditor()) return;
    const input = document.getElementById('comment-input');
    const cleaned = cleanComment(input.value);
    if (cleaned.error) {
        reportFieldErrors([[input, cleaned.error]]);
        return;
    }
    appData.commentaires = addComment(appData.commentaires, { id: newItemId(), cible: openCommentTarget, texte: cleaned.texte, auteur: commentAuthor(), voter, at: new Date().toISOString() });
    input.value = '';
    clearFieldError(input);
    saveToLocalStorage();
    refreshCommentViews();
    input.focus();
}

function toggleCommentThumb() {
    const voter = currentVoter();
    if (!openCommentTarget || !voter || !requireEditor()) return;
    appData.commentaires = toggleThumb(appData.commentaires, { cible: openCommentTarget, auteur: commentAuthor(), voter, at: new Date().toISOString() });
    saveToLocalStorage();
    refreshCommentViews();
}

function deleteComment(commentId) {
    const voter = currentVoter();
    const item = (appData.commentaires || []).find(entry => String(entry?.id) === String(commentId) && entry.voter === voter);
    if (!item || !requireEditor()) return;
    deleteWithUndo(`Supprimé : « ${shortText(item.texte)} »`, ['commentaires'], () => {
        appData.commentaires = removeComment(appData.commentaires, commentId, voter);
    }, refreshCommentViews);
}

export const COMMENTAIRES_ACTIONS = {
    openComments,
    handleCommentEnter,
    sendComment,
    toggleCommentThumb,
    deleteComment
};
