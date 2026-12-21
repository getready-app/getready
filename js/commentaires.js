// Commentaires et 👍 sur les idées du groupe (envies, votes, et l'activité née d'une envie placée). Seulement les calculs.
// Rangés dans le séjour en une liste, réunie élément par élément quand deux personnes écrivent en même temps
// (mergeTripVersions de js/firebase-sync.js, TRIP_LISTS) :
//   commentaires = [{ id, cible: « envie:12 » | « vote:7 » | « activite:31 », type: texte | pouce, texte?, auteur, voter, at }]
// auteur : le prénom affiché (profil ou compte) ; voter : empreinte du compte, pour ne laisser supprimer que ses messages.
// Un 👍 a un identifiant fixe par personne et par idée : le remettre ou l'enlever ne crée jamais de doublon.

export const COMMENT_MAX = 300;
const clean = text => String(text ?? '').replace(/\s+/g, ' ').trim();
const list = items => (Array.isArray(items) ? items.filter(item => item && typeof item === 'object') : []);

export function cleanComment(text) {
    const texte = clean(text);
    if (!texte) return { error: 'Écris ton message.' };
    if (texte.length > COMMENT_MAX) return { error: `${COMMENT_MAX} caractères au plus.` };
    return { texte };
}

export const thumbId = (cible, voter) => `pouce:${cible}:${voter}`;

// Messages d'une idée (du plus ancien au plus récent) et ses 👍.
export function commentsOf(items, cible, voter = '') {
    const own = list(items).filter(item => item.cible === cible);
    const textes = own.filter(item => item.type === 'texte' && clean(item.texte)).sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')))
        .map(item => ({ ...item, isMine: Boolean(voter) && item.voter === voter }));
    const pouces = own.filter(item => item.type === 'pouce');
    return { textes, pouces, mine: Boolean(voter) && pouces.some(item => item.voter === voter), names: [...new Set(pouces.map(item => clean(item.auteur)).filter(Boolean))] };
}

export const addComment = (items, { id, cible, texte, auteur, voter, at }) => [...list(items), { id, cible, type: 'texte', texte: clean(texte), auteur: clean(auteur) || 'Un membre', voter, at }];

// Seulement ses propres messages.
export const removeComment = (items, id, voter) => list(items).filter(item => !(String(item.id) === String(id) && item.voter === voter));

export function toggleThumb(items, { cible, auteur, voter, at }) {
    if (!voter) return list(items);
    const id = thumbId(cible, voter);
    return list(items).some(item => item.id === id) ? list(items).filter(item => item.id !== id)
        : [...list(items), { id, cible, type: 'pouce', auteur: clean(auteur) || 'Un membre', voter, at }];
}

// L'idée change de forme (envie placée dans une journée) : ses messages la suivent.
export const retarget = (items, from, to) => list(items).map(item => (item.cible === from ? { ...item, cible: to, id: item.type === 'pouce' ? thumbId(to, item.voter) : item.id } : item));
export const withoutTarget = (items, cible) => list(items).filter(item => item.cible !== cible);

export function commentCount(items, cible) {
    const { textes, pouces } = commentsOf(items, cible);
    return { textes: textes.length, pouces: pouces.length };
}

// « à l'instant », « il y a 5 min », « il y a 3 h », puis la date courte.
export function timeLabel(at, now = new Date()) {
    const time = Date.parse(at || '');
    if (!Number.isFinite(time)) return '';
    const minutes = Math.round((now.getTime() - time) / 60000);
    if (minutes < 1) return 'à l’instant';
    if (minutes < 60) return `il y a ${minutes} min`;
    if (minutes < 24 * 60) return `il y a ${Math.round(minutes / 60)} h`;
    return new Date(time).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
