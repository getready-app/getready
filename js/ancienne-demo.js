// Ancienne démo « Lisbonne entre copines » (M14). Du 4 au 17 novembre 2026, tout navigateur sans séjour la recevait et la
// gardait comme un vrai séjour (« voyage_data »). À la première connexion, elle pouvait être envoyée en ligne, ou même
// remplacer un vrai séjour. Elle est mise de côté avant toute synchronisation ; js/app.js propose ensuite de l'effacer.
export const OLD_DEMO_KEY = 'getready_ancienne_demo';

const list = value => (Array.isArray(value) ? value : []);

// Reconnue à ses exemples, jamais à son titre ni à ses dates : l'ancienne version les donnait aussi à un vrai séjour qui
// n'en avait pas. Il faut deux exemples encore marqués fictifs : un séjour refait à partir de la démo reste un vrai séjour.
export function isOldDemo(data) {
    const has = (key, id, field, text) => list(data?.[key]).some(item => item?.id === id && String(item[field] ?? '').includes(text));
    return [
        has('vols', 501, 'type', 'EXEMPLE FICTIF'), has('vols', 502, 'type', 'EXEMPLE FICTIF'),
        has('billets', 1101, 'reference', 'EXEMPLE · NON RÉSERVÉ'), has('billets', 1102, 'reference', 'EXEMPLES FICTIFS'),
        has('infos', 901, 'desc', 'Scénario de démonstration')
    ].filter(Boolean).length >= 2;
}

// Éléments ajoutés par la personne : la démo n'a que de petits numéros, un ajout porte l'heure en millisecondes.
export function countAdditions(data) {
    const groups = [...Object.values(data || {}), ...list(data?.programme).map(stage => stage?.activites), ...Object.values(data?.checklistsJour || {})];
    return groups.flatMap(list).filter(item => Number(item?.id) > 1e12).length;
}

function read(store, key) {
    try { return JSON.parse(store.getItem(key) || 'null'); } catch { return null; }
}

// À appeler avant de lire « voyage_data ». Seulement si ce navigateur n'a jamais relié ses données à un compte : sinon c'est
// un séjour déjà en ligne, que la personne supprime elle-même. Copiée d'abord, retirée ensuite : rien n'est perdu.
export function setAsideOldDemo(store) {
    try {
        if (store.getItem('getready_local_data_context')) return false;
        const keys = ['voyage_data', 'voyage_japon_data'].filter(key => isOldDemo(read(store, key)));
        if (!keys.length) return false;
        store.setItem(OLD_DEMO_KEY, store.getItem(keys[0]));
        keys.forEach(key => store.removeItem(key));
        return true;
    } catch {
        return false; // stockage refusé ou plein : rien n'a été retiré
    }
}

export const readOldDemo = store => read(store, OLD_DEMO_KEY);
