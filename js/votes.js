// Votes du groupe : une question, de 2 à 6 choix. Chaque compte vote pour lui-même ; seuls les totaux sont montrés.
// Rangés dans le séjour en deux listes, réunies élément par élément quand deux personnes écrivent en même temps
// (mergeTripVersions de js/firebase-sync.js, TRIP_LISTS) :
//   votes       = [{ id, question, options: [{ id, texte }], at: date ISO, closed?: { option, at } }]
//   voteBallots = [{ id: « vote:votant », vote, voter, option }] : un bulletin par personne et par vote, à part du vote,
//                 pour que deux bulletins posés en même temps ne soient jamais un conflit.
// voter : empreinte du compte (window.getReadyTrips.archiveKey()), jamais le nom ni l'adresse e-mail.
// Ici, seulement des calculs : rien n'est enregistré ni envoyé.

export const VOTE_LIMITS = Object.freeze({ question: 120, option: 80, minOptions: 2, maxOptions: 6 });

const clean = text => String(text ?? '').replace(/\s+/g, ' ').trim();
const sameText = (a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }) === 0;

// Saisie de la fenêtre « Nouveau vote ». Retourne { question, options } prêts, ou { field, error } à montrer.
export function cleanVoteDraft({ question, options }) {
    const asked = clean(question);
    if (!asked) return { field: 'question', error: 'Écris la question du vote.' };
    if (asked.length > VOTE_LIMITS.question) return { field: 'question', error: `Question trop longue : ${VOTE_LIMITS.question} caractères au plus.` };
    const texts = (Array.isArray(options) ? options : []).map(clean).filter(Boolean);
    const tooLong = texts.findIndex(text => text.length > VOTE_LIMITS.option);
    if (tooLong >= 0) return { field: 'options', error: `Choix trop long : ${VOTE_LIMITS.option} caractères au plus.` };
    if (texts.some((text, index) => texts.findIndex(other => sameText(other, text)) !== index)) return { field: 'options', error: 'Deux choix sont identiques.' };
    if (texts.length < VOTE_LIMITS.minOptions) return { field: 'options', error: 'Indique au moins deux choix.' };
    if (texts.length > VOTE_LIMITS.maxOptions) return { field: 'options', error: `${VOTE_LIMITS.maxOptions} choix au plus.` };
    return { question: asked, options: texts };
}

export const ballotId = (voteId, voter) => `${voteId}:${voter}`;
const ballotsOf = (vote, ballots) => (Array.isArray(ballots) ? ballots : [])
    .filter(ballot => ballot && String(ballot.vote) === String(vote.id) && (vote.options || []).some(option => String(option.id) === String(ballot.option)));

// Totaux d'un vote. leaders : choix en tête (plusieurs en cas d'égalité, aucun sans bulletin). winner : choix gardé une fois terminé.
export function voteResults(vote, ballots, voter = '') {
    const counted = ballotsOf(vote, ballots);
    const total = counted.length;
    const mine = voter ? counted.find(ballot => ballot.voter === voter)?.option ?? null : null;
    const rows = (vote.options || []).map(option => {
        const count = counted.filter(ballot => String(ballot.option) === String(option.id)).length;
        return { id: option.id, texte: option.texte, count, percent: total ? Math.round(count / total * 100) : 0, isMine: mine !== null && String(mine) === String(option.id) };
    });
    const best = Math.max(0, ...rows.map(row => row.count));
    const leaders = best ? rows.filter(row => row.count === best).map(row => row.id) : [];
    const winner = vote.closed && rows.some(row => String(row.id) === String(vote.closed.option)) ? vote.closed.option : null;
    return { total, mine, rows, leaders, winner, isClosed: Boolean(vote.closed) };
}

// Poser ou changer son bulletin : remplace le sien, jamais celui d'un autre. Un vote terminé ne change plus.
export function castBallot(ballots, vote, voter, optionId) {
    const list = Array.isArray(ballots) ? ballots : [];
    if (!voter || vote.closed || !(vote.options || []).some(option => String(option.id) === String(optionId))) return list;
    const id = ballotId(vote.id, voter);
    const ballot = { id, vote: vote.id, voter, option: optionId };
    return list.some(item => item?.id === id) ? list.map(item => (item?.id === id ? ballot : item)) : [...list, ballot];
}

export const removeBallot = (ballots, vote, voter) => (Array.isArray(ballots) ? ballots : []).filter(item => item?.id !== ballotId(vote.id, voter));

// Terminer : le choix en tête est gardé. Égalité ou aucun bulletin : on ne choisit pas à la place du groupe.
export function closeVote(vote, ballots, at) {
    const { leaders, rows } = voteResults(vote, ballots);
    if (!leaders.length) return { error: 'Personne n’a encore voté.' };
    if (leaders.length > 1) {
        const names = rows.filter(row => leaders.includes(row.id)).map(row => `« ${row.texte} »`);
        return { error: `Égalité entre ${names.slice(0, -1).join(', ')} et ${names.at(-1)}. Attends un autre vote avant de terminer.` };
    }
    return { vote: { ...vote, closed: { option: leaders[0], at } } };
}

// Votes encore ouverts où cette personne n'a pas répondu (rappel de l'accueil).
export function waitingVotes(votes, ballots, voter) {
    if (!voter) return 0;
    return (Array.isArray(votes) ? votes : []).filter(vote => vote && !vote.closed && voteResults(vote, ballots, voter).mine === null).length;
}
