// Profil : prénom, devise et ville de départ, pour remplir d'avance un nouveau séjour. Gardé sur cet appareil, un par compte.
// Effacé avec le compte (js/firebase-sync.js efface les clés « getready_…_<compte> »), ou à la déconnexion si on le demande.
export const profileKey = uid => `getready_profile_${encodeURIComponent(uid)}`;

const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export const cleanProfile = value => ({
    prenom: text(value?.prenom, 40), ville: text(value?.ville, 80), devise: /^[A-Z]{3}$/.test(value?.devise || '') ? value.devise : 'EUR'
});

export function readProfile(uid) {
    try { return cleanProfile(uid ? JSON.parse(localStorage.getItem(profileKey(uid))) : null); }
    catch { return cleanProfile(null); }
}

// Rend false si l'appareil refuse l'enregistrement. Profil vide : plus rien n'est gardé.
export function writeProfile(uid, value) {
    if (!uid) return false;
    const profile = cleanProfile(value);
    try {
        if (!profile.prenom && !profile.ville && profile.devise === 'EUR') localStorage.removeItem(profileKey(uid));
        else localStorage.setItem(profileKey(uid), JSON.stringify(profile));
        return true;
    } catch { return false; }
}
