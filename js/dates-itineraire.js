// Dates complètes de l'itinéraire (lot 1c). Format 1 : « 5 janv. », l'année est devinée avec les dates du séjour.
// Format 2 : « 2028-01-05 », l'année est enregistrée. Voir docs/decisions/0007-dates-itineraire.md.
// L'appli lit et modifie les deux formats. Passer du 1 au 2 est une action voulue, séjour par séjour, jamais automatique.
export const FULL_DATES = 2;

// Interrupteur : éteint. Sur l'ordinateur de développement seulement, localStorage « getready_essai_dates » = 1 l'allume.
const IS_OPEN = false;
export function fullDatesOpen(place = globalThis.location, store = globalThis.localStorage) {
    if (IS_OPEN) return true;
    try { return ['127.0.0.1', 'localhost'].includes(place?.hostname) && store?.getItem('getready_essai_dates') === '1'; } catch { return false; }
}

const list = value => (Array.isArray(value) ? value : []);
const clone = value => JSON.parse(JSON.stringify(value));
const isIso = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ''));
const hasYear = value => /\d{4}/.test(String(value ?? ''));
const toIso = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const isFull = data => data?.schemaVersion >= FULL_DATES;

// Convertit une copie du séjour. read(texte, séjour) : la lecture de l'appli (resolveTripDate), donc l'année affichée
// aujourd'hui. reason : '' (converti), 'done' (déjà fait), 'no-dates' (année devinée sans dates de séjour : elle
// changerait avec le temps, on ne la fige pas), 'changed' (la relecture diffère : rien n'est proposé).
// unread : dates illisibles, gardées telles quelles.
export function convertItinerary(source, read) {
    if (isFull(source)) return { data: source, reason: 'done', unread: [] };
    const stages = list(source.programme);
    const texts = stages.flatMap(stage => [stage.dateStart, stage.dateEnd, ...list(stage.jours), ...list(stage.activites).map(item => item.date)]);
    if (!source.tripStart && !source.tripEnd && texts.some(text => !hasYear(text) && read(text, source))) return { data: source, reason: 'no-dates', unread: [] };

    const unread = new Set();
    const full = text => {
        const date = read(text, source);
        if (!date && String(text ?? '').trim()) unread.add(String(text));
        return date ? toIso(date) : text;
    };
    const data = clone(source);
    for (const stage of list(data.programme)) {
        const [start, end] = [stage.dateStart, stage.dateEnd];
        if (start !== undefined) stage.dateStart = full(start);
        if (end !== undefined) stage.dateEnd = endAfterStart(stage.dateStart, full(end));
        // Deux écritures du même jour (« 5 janv. » et « 05/01 ») deviennent une seule journée.
        if (Array.isArray(stage.jours)) stage.jours = [...new Set(stage.jours.map(full))];
        for (const activity of list(stage.activites)) if (activity.date !== undefined) activity.date = full(activity.date);
    }
    data.schemaVersion = FULL_DATES;
    return sameReading(source, data, read) ? { data, reason: '', unread: [...unread] } : { data: source, reason: 'changed', unread: [] };
}

// « 30 déc. – 2 janv. » : la fin lue avant le début passe à l'année suivante (même règle que itineraryDatesBetween).
export function endAfterStart(start, end) {
    if (!isIso(start) || !isIso(end) || end >= start) return end;
    const next = `${Number(end.slice(0, 4)) + 1}${end.slice(4)}`;
    return (Date.parse(next) - Date.parse(start)) / 86400000 <= 60 ? next : end;
}

// Contrôle avant d'enregistrer : mêmes étapes, mêmes jours, mêmes activités au même jour, et tout le reste identique.
export function sameReading(before, after, read) {
    const day = (text, data) => { const date = read(text, data); return date ? toIso(date) : String(text ?? ''); };
    const picture = data => {
        const { programme, schemaVersion: _version, ...others } = data;
        return JSON.stringify([others, list(programme).map(({ dateStart: _start, dateEnd: _end, jours, activites, ...stage }) => [
            stage, [...new Set(list(jours).map(text => day(text, data)))], list(activites).map(item => ({ ...item, date: day(item.date, data) }))
        ])]);
    };
    return picture(before) === picture(after);
}

// Réunion des changements de deux personnes (js/firebase-sync.js) : les journées sont comparées par leur texte, donc les
// trois versions doivent être au même format. null : impossible, la personne choisit entre les deux versions.
export function alignVersions(versions, read) {
    if (!versions.some(isFull)) return versions;
    const aligned = versions.map(data => (isFull(data) ? { data, reason: '' } : convertItinerary(data, read)));
    return aligned.every(item => !item.reason) ? aligned.map(item => item.data) : null;
}

// Séjour déplacé d'une année sur l'autre : au format 1, « 5 janv. » suivait tout seul. Au format 2, une journée sortie des
// dates du séjour suit de la même façon si le même jour du mois y tombe ; sinon elle ne bouge pas (et elle est signalée).
export function followTripDates(data, read) {
    if (!isFull(data) || !isIso(data.tripStart) || !isIso(data.tripEnd)) return false;
    const inside = iso => iso >= data.tripStart && iso <= data.tripEnd;
    let moved = false;
    const follow = text => {
        if (!isIso(text) || inside(text)) return text;
        const date = read(`${Number(text.slice(8))}/${Number(text.slice(5, 7))}`, data);
        const next = date ? toIso(date) : text;
        if (!inside(next)) return text;
        moved = true;
        return next;
    };
    for (const stage of list(data.programme)) {
        if (stage.dateStart) stage.dateStart = follow(stage.dateStart);
        if (stage.dateEnd) stage.dateEnd = follow(stage.dateEnd);
        if (Array.isArray(stage.jours)) stage.jours = [...new Set(stage.jours.map(follow))];
        for (const activity of list(stage.activites)) if (activity.date) activity.date = follow(activity.date);
    }
    return moved;
}
