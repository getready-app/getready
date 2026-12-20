// Liste d'envies du groupe : des idées notées sans date (« goûter un kouign-amann »), puis placées dans une journée de
// l'itinéraire, où elles deviennent une activité. Ici, seulement les calculs : rien n'est enregistré ni envoyé.
// Rangée dans le séjour : envies = [{ id, texte, at: date ISO }], réunie élément par élément quand deux personnes
// écrivent en même temps (mergeTripVersions de js/firebase-sync.js, TRIP_LISTS).

export const WISH_MAX = 120;
const clean = text => String(text ?? '').replace(/\s+/g, ' ').trim();

// Nouvelle envie, ou envie renommée (except : son identifiant, pour ne pas la compter comme un doublon d'elle-même).
export function cleanWish(text, wishes = [], except = null) {
    const texte = clean(text);
    if (!texte) return { error: 'Écris ton envie.' };
    if (texte.length > WISH_MAX) return { error: `${WISH_MAX} caractères au plus.` };
    const twin = (Array.isArray(wishes) ? wishes : []).find(wish => wish && String(wish.id) !== String(except)
        && clean(wish.texte).localeCompare(texte, 'fr', { sensitivity: 'base' }) === 0);
    if (twin) return { error: 'Cette envie est déjà dans la liste.' };
    return { texte };
}

// Placer une envie dans une journée : elle devient une activité sans heure (à compléter), et quitte la liste.
// trip : { programme, envies }, modifié sur place. false : envie, étape ou journée introuvable (rien n'a changé).
export function placeWish(trip, { wishId, stageId, date }, newId) {
    const same = (a, b) => String(a) === String(b);
    const wish = (trip.envies || []).find(item => same(item?.id, wishId));
    const stage = (trip.programme || []).find(item => same(item?.id, stageId));
    if (!wish || !stage || !(stage.jours || []).includes(date)) return false;
    stage.activites = [...(stage.activites || []), { id: newId(), date, heure: '', texte: clean(wish.texte), lien: '' }];
    trip.envies = trip.envies.filter(item => item !== wish);
    return true;
}

// Préparer un vote à partir des envies : 6 choix au plus, les plus anciennes d'abord (l'ordre de la liste).
export const wishesForVote = (wishes, max = 6) => (Array.isArray(wishes) ? wishes : []).map(wish => clean(wish?.texte)).filter(Boolean).slice(0, max);
