// Rappels du séjour sur le téléphone, même appli fermée (choix de Mohamed, 21/12/2026). Seulement les calculs.
// L'appareil calcule les rappels du séjour ouvert et les confie au relais Cloudflare (flight-api/src/rappels.js), qui les
// envoie à leur heure puis les efface. Avec l'accord de la personne, appareil par appareil. Textes courts : le relais ne
// garde que l'heure, un titre et une phrase.
// Mêmes règles que « À ne pas oublier » (js/rappels.js) : ne rien affirmer qu'on ne sait pas.

const HOUR = 9; // les rappels partent à 9 h, heure de l'appareil
const MAX = 20; // le relais en accepte 20 par séjour
const isDay = value => /^\d{4}-\d\d-\d\d$/.test(value || '');
const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;
const cut = (value, max) => {
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

// Jour « 2027-01-20 » moins `before` jours, à 9 h, heure de l'appareil.
export function reminderTime(day, before) {
    const [year, month, date] = day.split('-').map(Number);
    return new Date(year, month - 1, date - before, HOUR, 0, 0, 0);
}

// title : nom du séjour. start : premier jour. checklist : { total, completed }. flights : [{ name, day, time }].
// bookings : [{ name, day }] encore à réserver. label(jour) : « jeu. 21 janv. ». now : Date.
// Retour : [{ at (ISO), title, body, tag }], du plus proche au plus lointain, seulement ceux à venir.
export function pushReminders({ title = '', start = '', checklist = { total: 0, completed: 0 }, flights = [], bookings = [] }, now = new Date(), label = day => day) {
    if (!isDay(start)) return [];
    const trip = cut(title, 40) || 'Ton séjour';
    const left = Math.max((checklist.total || 0) - (checklist.completed || 0), 0);
    const ready = left ? `${plural(left, 'préparatif')} encore à cocher.` : 'Tous les préparatifs sont cochés.';
    const list = [];
    const add = (at, titleText, body, tag) => {
        if (at > now) list.push({ at: at.toISOString(), title: cut(titleText, 80), body: cut(body, 200), tag });
    };

    add(reminderTime(start, 3), `${trip} : départ dans 3 jours`, ready, 'depart-3');
    add(reminderTime(start, 1), `${trip} : départ demain`, ready, 'depart-1');

    flights.filter(item => isDay(item.day)).forEach((item, index) => {
        add(reminderTime(item.day, 1), `${cut(item.name, 50) || 'Vol'} demain${item.time ? ` à ${item.time}` : ''}`,
            'Vérifie l’enregistrement en ligne auprès de la compagnie.', `vol-${index}`);
    });

    // Réservation datée : une semaine avant ; sans date : deux semaines avant le départ, toutes ensemble.
    const dated = bookings.filter(item => isDay(item.day));
    dated.forEach((item, index) => {
        add(reminderTime(item.day, 7), `Réservation à faire : ${cut(item.name, 50) || 'réservation'}`,
            `Prévue le ${label(item.day)}, encore « à réserver » dans ${trip}.`, `resa-${index}`);
    });
    const undated = bookings.length - dated.length;
    if (undated) add(reminderTime(start, 14), `${trip} : ${plural(undated, 'réservation')} à faire`, 'Elles sont encore « à réserver » dans le carnet.', 'resa-sans-date');

    return list.sort((a, b) => a.at.localeCompare(b.at)).slice(0, MAX);
}

// ---------- Activité du groupe (choix de Mohamed : vote, commentaire, envie, activité au planning) ----------
// Repères de tout ce qui existe dans le séjour : ce qui n'y était pas est un ajout. Un commentaire n'est jamais cité.
export function groupItemKeys(data) {
    const keys = new Set();
    const each = (list, kind) => (Array.isArray(list) ? list : []).forEach(item => { if (item?.id !== undefined && item?.id !== null) keys.add(`${kind}:${item.id}`); });
    each(data?.votes, 'vote');
    each(data?.envies, 'envie');
    each((data?.commentaires || []).filter(item => item?.type === 'texte'), 'commentaire');
    (Array.isArray(data?.programme) ? data.programme : []).forEach(stage => each(stage?.activites, 'activite'));
    return keys;
}

// me : prénom de la personne ; voter : son empreinte (ses commentaires seulement) ; label(jour) : « jeu. 21 janv. ».
export function groupEvents(data, seen, { me = 'Un membre', voter = '', label = day => day } = {}) {
    const who = cut(me, 30) || 'Un membre';
    const events = [];
    const fresh = (kind, item) => item?.id !== undefined && item?.id !== null && !seen.has(`${kind}:${item.id}`);
    (data?.votes || []).filter(item => fresh('vote', item)).forEach(item => events.push(`${who} a lancé un vote : ${cut(item.question, 80)}`));
    (data?.envies || []).filter(item => fresh('envie', item)).forEach(item => events.push(`${who} a ajouté une envie : ${cut(item.texte, 80)}`));
    (data?.programme || []).forEach(stage => (stage?.activites || []).filter(item => fresh('activite', item)).forEach(item => {
        events.push(`${who} a ajouté « ${cut(item.texte, 70)} » au planning${/^\d{4}-\d\d-\d\d$/.test(item.date || '') ? ` (${label(item.date)})` : ''}`);
    }));
    // Commentaire : seulement « a commenté », jamais le message (choix de Mohamed).
    const named = cible => {
        const [kind, id] = String(cible || '').split(':');
        const same = item => String(item?.id) === id;
        if (kind === 'envie') return (data?.envies || []).find(same)?.texte;
        if (kind === 'vote') return (data?.votes || []).find(same)?.question;
        return (data?.programme || []).flatMap(stage => stage?.activites || []).find(same)?.texte;
    };
    (data?.commentaires || []).filter(item => item?.type === 'texte' && item.voter === voter && fresh('commentaire', item)).forEach(item => {
        const target = named(item.cible);
        events.push(`${who} a commenté${target ? ` « ${cut(target, 70)} »` : ''}`);
    });
    return events.map(text => cut(text, 200));
}

// Plus de 3 ajouts d'un coup (importation, séjour créé d'un modèle) : personne n'est prévenu.
export const GROUP_EVENTS_MAX = 3;
export const isChannelToken = value => /^[0-9a-f]{32}$/.test(String(value || ''));

// Ce que l'appareil sait faire. standalone : appli ouverte depuis l'écran d'accueil (exigé sur iPhone).
export function pushSupport({ hasServiceWorker, hasPushManager, hasNotification, isIos, isStandalone, permission }) {
    if (isIos && !isStandalone) return 'ios-home';
    if (!hasServiceWorker || !hasPushManager || !hasNotification) return 'unsupported';
    if (permission === 'denied') return 'denied';
    return 'ok';
}

// Clé publique du relais (texte base64url) vers les octets attendus par PushManager.subscribe.
export function keyBytes(base64url) {
    const text = atob(String(base64url).replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(String(base64url).length / 4) * 4, '='));
    return Uint8Array.from(text, char => char.charCodeAt(0));
}

export const newDeviceId = (random = globalThis.crypto) => [...random.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, '0')).join('');
