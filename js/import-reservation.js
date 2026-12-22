// Import d'une réservation en collant l'e-mail de confirmation (lot 5, demande de Mohamed du 22/12/2026).
// Tout se passe sur l'appareil : le texte collé n'est ni envoyé ni gardé. Ce module ne touche ni à la page ni aux
// données : il lit un texte et rend le type reconnu (vol, train, hébergement, billet) et les champs trouvés ; js/app.js
// ouvre ensuite le formulaire correspondant, prérempli, que la personne relit avant d'enregistrer.

const MOIS = {
    jan: 0, janv: 0, january: 0, janvier: 0,
    feb: 1, fev: 1, fevr: 1, february: 1, fevrier: 1,
    mar: 2, mars: 2, march: 2,
    apr: 3, avr: 3, april: 3, avril: 3,
    may: 4, mai: 4,
    jun: 5, juin: 5, june: 5,
    jul: 6, juil: 6, july: 6, juillet: 6,
    aug: 7, aou: 7, aout: 7, august: 7,
    sep: 8, sept: 8, september: 8, septembre: 8,
    oct: 9, october: 9, octobre: 9,
    nov: 10, november: 10, novembre: 10,
    dec: 11, december: 11, decembre: 11
};
const MOIS_AFFICHES = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export const COMPAGNIES = ['TAP Air Portugal', 'Air France', 'easyJet', 'Transavia', 'Vueling', 'Ryanair', 'Volotea', 'Qatar Airways', 'Emirates',
    'Turkish Airlines', 'Lufthansa', 'KLM', 'British Airways', 'Iberia', 'ITA Airways', 'Swiss', 'Brussels Airlines', 'Air Canada',
    'Air Transat', 'Corsair', 'Air Caraïbes', 'French bee', 'Royal Air Maroc', 'Tunisair', 'Air Algérie', 'Japan Airlines', 'ANA',
    'Singapore Airlines', 'Cathay Pacific', 'Delta', 'United', 'American Airlines', 'Wizz Air', 'Norwegian'];
const TRAINS = ['TGV INOUI', 'OUIGO', 'Eurostar', 'TER', 'Intercités', 'Lyria', 'Frecciarossa', 'Trenitalia', 'Renfe', 'AVE', 'ICE',
    'Deutsche Bahn', 'SNCF', 'Thalys', 'Shinkansen', 'Italo', 'iryo'];

// Sans accents, en minuscules : les comparaisons ne dépendent ni de la casse ni des accents.
const simple = texte => String(texte || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const propre = texte => String(texte || '').replace(/[ \t\u00a0\u202f]+/g, ' ').trim();
const lignes = texte => String(texte || '').split(/\r?\n/).map(propre).filter(Boolean);
// En-têtes de messagerie et d'impression (« Trip.com <…@…> 17 octobre 2027 à 12:52 », « 22/12/2027 10:54 Gmail - … »,
// « Envoyé : … ») retirés : leur date est celle de l'envoi, pas celle du voyage.
function sansEnTetes(texte) {
    const toutes = String(texte).split(/\r?\n/);
    const expediteur = toutes.map(ligne => /^\s*(?:de|from|[àa]|to)\s*:.*@/i.test(ligne));
    return toutes.filter((ligne, i) => {
        if (/@/.test(ligne) && datesDuTexte(ligne).length) return false;
        if (expediteur[i] || /^\s*(?:envoy[ée]|sent|cc)\s*:/i.test(ligne)) return false;
        if (/^\s*(?:date|objet|subject)\s*:/i.test(ligne) && expediteur.slice(Math.max(0, i - 3), i + 4).some(Boolean)) return false;
        return !/^\s*\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}\s+.*\b(?:gmail|mail|outlook|courrier)\b/i.test(ligne);
    }).join('\n');
}

// Ce qui suit une étiquette, où qu'elle soit dans la ligne (« Date d'utilisation :18 octobre 2027 »).
function suite(texte, etiquettes, longueur = 60) {
    const m = String(texte).match(new RegExp(`(?:${etiquettes})\\s*:?\\s*([\\s\\S]{0,${longueur}})`, 'i'));
    return m ? m[1] : '';
}

const uniques = liste => liste.filter((valeur, index) => valeur && liste.indexOf(valeur) === index);

// « 16 avril 2027 », « 16 avr. », « April 16, 2027 », « 16/04/2027 », « 2027-04-16 » → { jour, mois, annee, position } (annee 0 si absente).
export function datesDuTexte(texte) {
    const trouvees = [];
    const ajouter = (jour, mois, position, annee) => {
        if (mois >= 0 && mois <= 11 && jour >= 1 && jour <= 31) trouvees.push({ jour, mois, annee: annee < 100 && annee > 0 ? 2000 + annee : annee || 0, position });
    };
    for (const m of String(texte).matchAll(/\b(\d{1,2})(?:er)?\s+([A-Za-zÀ-ÿ]{3,9})\.?(?:\s+(\d{4}))?/g)) {
        const mois = MOIS[simple(m[2])];
        if (mois !== undefined) ajouter(Number(m[1]), mois, m.index, Number(m[3]));
    }
    for (const m of String(texte).matchAll(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/g)) {
        const mois = MOIS[simple(m[1])];
        if (mois !== undefined) ajouter(Number(m[2]), mois, m.index, Number(m[3]));
    }
    for (const m of String(texte).matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) ajouter(Number(m[3]), Number(m[2]) - 1, m.index, Number(m[1]));
    for (const m of String(texte).matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/g)) ajouter(Number(m[1]), Number(m[2]) - 1, m.index, Number(m[3]));
    return trouvees.sort((a, b) => a.position - b.position);
}

export const dateAffichee = date => (date ? `${date.jour} ${MOIS_AFFICHES[date.mois]}` : '');

// « 14:30 », « 14h30 », « 14 h 30 », « 9h », « 4:00 PM » → « 14:30 », « 09:00 », « 16:00 », dans l'ordre du texte.
export function heuresDuTexte(texte) {
    return [...String(texte).matchAll(/\b([01]?\d|2[0-3])\s?(?::|h)\s?([0-5]\d)?\b(?!\s?(?:min|mn|nuit|night))(\s?[AaPp]\.?[Mm]\b\.?)?/g)]
        .filter(m => m[2] !== undefined || /h/i.test(m[0]))
        .map(m => {
            let heure = Number(m[1]);
            const apm = (m[3] || '').replace(/[\s.]/g, '').toLowerCase();
            if (apm === 'pm' && heure < 12) heure += 12;
            if (apm === 'am' && heure === 12) heure = 0;
            return { heure: `${String(heure).padStart(2, '0')}:${m[2] || '00'}`, position: m.index };
        });
}

// Référence de réservation : après « Référence », « PNR », « Booking reference », « Confirmation number », « Dossier »…
export function referenceDuTexte(texte) {
    const motif = /(?:PNR|code de r[ée]servation|r[ée]f[ée]rence(?: (?:de )?(?:r[ée]servation|dossier))?|num[ée]ro de (?:r[ée]servation|confirmation|dossier)|n[°º](?: de)? (?:r[ée]servation|confirmation|dossier)|r[ée]servation(?= n[°º])|booking (?:reference|number|code)|confirmation (?:number|code)|reservation (?:number|code)|record locator|dossier(?: voyage)?)\s*(?:n[°º]|no\.?|#)?\s*[:-]?\s*#?([A-Z0-9][A-Z0-9.-]{3,18}[A-Z0-9])/gi;
    // Une vraie référence est écrite en majuscules ou en chiffres : « dossier » ou « merci » n'en sont pas.
    for (const m of String(texte).matchAll(motif)) {
        if (m[1] === m[1].toUpperCase() && /\d|^[A-Z]{5,8}$/.test(m[1])) return m[1];
    }
    return '';
}

// Valeur écrite après une étiquette (« Adresse : … », « Address: … ») sur la même ligne, ou sur la ligne suivante.
function apres(liste, etiquettes) {
    for (let i = 0; i < liste.length; i++) {
        for (const etiquette of etiquettes) {
            // L'étiquette seule sur sa ligne (valeur dessous), ou suivie de « : », « - » ou « – ».
            const m = liste[i].match(new RegExp(`^(?:${etiquette})\\s*(?:[:\\-–]\\s*(.*))?$`, 'i'));
            if (m) return propre(m[1]) || liste[i + 1] || '';
        }
    }
    return '';
}

function score(texte) {
    const t = simple(texte);
    const compte = motifs => motifs.reduce((total, motif) => total + (motif.test(t) ? 1 : 0), 0);
    return {
        vol: compte([/\bvol\b|\bflight\b/, /embarquement|boarding/, /\(([a-z]{3})\)/, /\baeroport\b|\bairport\b/, /\bterminal\b/, /\b[a-z]{2}\s?\d{2,4}\b.*\b(?:vol|flight)\b|\b(?:vol|flight)\b.*\b[a-z]{2}\s?\d{2,4}\b/,
            new RegExp(COMPAGNIES.map(c => simple(c).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'))]),
        train: compte([/\btrain\b/, /\bgare\b|\bstation\b/, /\bvoiture\b|\bcoach\b/, /\bvoie\b|\bplatform\b/,
            new RegExp(`\\b(?:${TRAINS.map(nom => simple(nom)).join('|')})\\b`), /\bplace\s*\d+/]),
        hebergement: compte([/\bhotel\b|\bhôtel\b|auberge|appartement|logement|airbnb|booking\.com|chambre d'hote|ryokan/, /arrivee|check-in|check in/, /depart|check-out|check out/, /\bnuits?\b|\bnights?\b/, /\bchambre\b|\broom\b/]),
        billet: compte([/\bbillets?\b|\btickets?\b|e-ticket|entree|admission/, /musee|museum|concert|spectacle|visite|exposition|match|parc|excursion|show|tour\b|\bentry\b/, /\bseance\b|\bportes?\b|ouverture/, /qr code|guest name|\badulte?s?\b/])
    };
}

// Vol : compagnie, numéros, aéroports « Ville (CDG) », horaires, terminaux, sièges, date.
function lireVol(texte) {
    const champs = {};
    const compagnie = COMPAGNIES.find(nom => simple(texte).includes(simple(nom)));
    if (compagnie) champs.compagnie = compagnie;
    const numeros = uniques([...texte.matchAll(/\b([A-Z][A-Z0-9])\s?(\d{2,4})\b/g)]
        .filter(m => !/^\d+$/.test(m[1]) && !/^[A-Z]\d$/.test(m[1]) || /^(?:U2|W6|V7|A3|B6|G3|H2|I2|J2|S7|U6|W2|X3|Y4|2W|3K|5O|6E|8U|9C)$/.test(m[1]))
        .map(m => m[1] + m[2]));
    if (numeros[0]) champs.num1 = numeros[0];
    const codes = [];
    const villes = {};
    for (const m of texte.matchAll(/([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ.'\- ]{1,35}?)\s*\(([A-Z]{3})\)/g)) {
        if (!codes.includes(m[2])) { codes.push(m[2]); villes[m[2]] = propre(m[1]).replace(/^(?:de|from|à|to|vers|depart|départ|arrivee|arrivée)\s+/i, ''); }
    }
    if (codes.length >= 2) {
        champs.dep = codes[0]; champs.depCity = villes[codes[0]];
        const arrivee = codes[codes.length - 1];
        champs.arr = arrivee; champs.arrCity = villes[arrivee];
        if (codes.length >= 3) {
            champs.layoverCode = codes[1];
            if (numeros[1]) champs.num2 = numeros[1];
        }
    }
    const heures = heuresDuTexte(texte).map(h => h.heure);
    if (heures.length) {
        champs.depTime = heures[0];
        if (champs.layoverCode && heures.length >= 4) { champs.layoverArrTime = heures[1]; champs.layoverDepTime = heures[2]; champs.arrTime = heures[3]; }
        else if (heures.length >= 2) champs.arrTime = heures[heures.length - 1];
    }
    const terminaux = [...texte.matchAll(/Terminal\s*([A-Za-z0-9]{1,3})\b/gi)].map(m => m[1].toUpperCase());
    if (terminaux[0]) champs.depTerminal = terminaux[0];
    if (terminaux.length >= 2) champs.arrTerminal = terminaux[terminaux.length - 1];
    const sieges = texte.match(/(?:si[eè]ges?|seats?)\s*(?:n°)?\s*[:-]?\s*(\d{1,3}[A-K](?:\s*(?:,|et|and)\s*\d{1,3}[A-K])*)/i);
    if (sieges) champs.seats = propre(sieges[1]).replace(/\s*(?:et|and)\s*/gi, ', ');
    const reference = referenceDuTexte(texte);
    if (reference) champs.pnr = reference;
    const dates = datesDuTexte(texte);
    if (dates[0]) champs.date = dateAffichee(dates[0]);
    return {
        champs,
        resume: [champs.compagnie, champs.num1, champs.dep && champs.arr ? `${champs.dep} → ${champs.arr}` : '', champs.date].filter(Boolean).join(' · '),
        trouves: [['compagnie', 'compagnie'], ['num1', 'numéro de vol'], ['dep', 'aéroports'], ['depTime', 'horaires'], ['date', 'date'], ['pnr', 'référence'], ['seats', 'sièges']]
            .filter(([cle]) => champs[cle]).map(([, nom]) => nom),
        aVerifier: [['num1', 'numéro de vol'], ['dep', 'aéroports (codes à 3 lettres)'], ['depTime', 'horaires'], ['date', 'date']]
            .filter(([cle]) => !champs[cle]).map(([, nom]) => nom)
    };
}

// Train : opérateur et numéro, gares de départ et d'arrivée, horaires, voiture et place, date.
function lireTrain(texte, liste) {
    const champs = { type: 'Train' };
    const operateur = TRAINS.find(nom => new RegExp(`\\b${simple(nom)}\\b`).test(simple(texte)));
    const numero = texte.match(/\b(?:TGV INOUI|OUIGO|TGV|TER|Intercit[ée]s|Eurostar|Lyria|ICE|Frecciarossa|AVE|train)\s*(?:n°|no\.?|num[ée]ro)?\s*(\d{3,5})\b/i);
    champs.train = [operateur, numero?.[1]].filter(Boolean).join(' ');
    const sansHeure = valeur => propre(String(valeur).replace(/\b\d{1,2}\s?(?::|h)\s?\d{0,2}\b(?:\s?[AaPp]\.?[Mm]\.?)?/g, '').replace(/[,;·(]+\s*$/, '').replace(/\s+(?:le|à|a|at|on)\s*$/i, '').replace(/[,;·(]+\s*$/, ''));
    const gare = valeur => sansHeure(datesRetirees(valeur || ''));
    let depart = gare(apres(liste, ['d[ée]part', 'departure', 'from', 'de']));
    let arrivee = gare(apres(liste, ['arriv[ée]e', 'arrival', 'to', '[àa]']));
    // « from London St Pancras to Paris Gare du Nord », « de Paris Gare de Lyon à Lyon Part-Dieu », « A → B ».
    const deA = texte.match(/\b(?:from|de)\s+([A-ZÀ-Ý][A-Za-zÀ-ÿ.'\- ]{2,45}?)\s+(?:to|à)\s+([A-ZÀ-Ý][A-Za-zÀ-ÿ.'\- ]{2,45}?)\s*(?=$|\n|[,.;(]| le | on | at | à \d)/m);
    const fleche = texte.match(/([A-ZÀ-Ý][A-Za-zÀ-ÿ.'\- ]{2,40}?)\s*(?:→|->|—|–)\s*([A-ZÀ-Ý][A-Za-zÀ-ÿ.'\- ]{2,40})/);
    for (const paire of [deA, fleche]) {
        if ((!depart || !arrivee) && paire) { depart = depart || gare(paire[1]); arrivee = arrivee || gare(paire[2]); }
    }
    if (depart) champs.depStation = depart;
    if (arrivee) champs.arrStation = arrivee;
    const heures = heuresDuTexte(texte).map(h => h.heure);
    if (heures[0]) champs.depTime = heures[0];
    if (heures.length >= 2) champs.arrTime = heures[1];
    const voiture = texte.match(/(?:voiture|coach|car)\s*(?:n°)?\s*(\d{1,3})/i);
    const place = texte.match(/(?:place|si[eè]ge|seat)\s*(?:n°)?\s*(\d{1,3}[A-Z]?)/i);
    if (voiture || place) champs.seat = [voiture && `Voiture ${voiture[1]}`, place && `place ${place[1]}`].filter(Boolean).join(', ');
    const voie = texte.match(/(?:voie|platform|quai)\s*[:-]?\s*([A-Z0-9]{1,3})\b/i);
    if (voie) champs.depPlatform = voie[1];
    const reference = referenceDuTexte(texte);
    if (reference) champs.notes = `Référence : ${reference}`;
    const dates = datesDuTexte(texte);
    if (dates[0]) champs.date = dateAffichee(dates[0]);
    return {
        champs,
        resume: [champs.train, champs.depStation && champs.arrStation ? `${champs.depStation} → ${champs.arrStation}` : '', champs.date].filter(Boolean).join(' · '),
        trouves: [['train', 'train'], ['depStation', 'gares'], ['depTime', 'horaires'], ['date', 'date'], ['seat', 'place'], ['notes', 'référence']]
            .filter(([cle]) => champs[cle]).map(([, nom]) => nom),
        aVerifier: [['depStation', 'gare de départ'], ['arrStation', 'gare d’arrivée'], ['depTime', 'horaires'], ['date', 'date']]
            .filter(([cle]) => !champs[cle]).map(([, nom]) => nom)
    };
}

function datesRetirees(valeur) {
    return String(valeur)
        .replace(/\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|monday|tuesday|wednesday|thursday|friday|saturday|sunday|(?:lun|mar|mer|jeu|ven|sam|dim|mon|tue|wed|thu|fri|sat|sun)\.)\s*/gi, '')
        .replace(/\b\d{1,2}(?:er)?\s+[A-Za-zÀ-ÿ]{3,9}\.?(?:\s+\d{4})?/g, '')
        .replace(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/g, '');
}

// Hébergement (hôtel, appartement…) → une réservation du carnet : nom, adresse, arrivée (date et heure), départ.
function lireHebergement(texte, liste) {
    const champs = { statut: 'confirme' };
    const nom = apres(liste, ['h[ôo]tel', 'h[ée]bergement', '[ée]tablissement', 'property', 'logement', 'accommodation'])
        || liste.find(ligne => /\b(?:h[ôo]tel|hostel|auberge|ryokan|apartments?|appartements?|r[ée]sidence|suites?)\b/i.test(ligne) && ligne.length <= 70 && !/r[ée]servation|confirm|booking/i.test(ligne)) || '';
    if (nom) champs.nom = nom;
    const adresse = apres(liste, ['adresse', 'address', 'emplacement', 'location']);
    if (adresse) champs.lieu = adresse;
    const ligneArrivee = liste.find(ligne => /arriv[ée]e|check-?in/i.test(ligne)) || '';
    const ligneDepart = liste.find(ligne => /d[ée]part|check-?out/i.test(ligne)) || '';
    const arrivee = datesDuTexte(ligneArrivee)[0] || datesDuTexte(texte)[0];
    const departDate = datesDuTexte(ligneDepart)[0] || datesDuTexte(texte)[1];
    if (arrivee) champs.date = dateAffichee(arrivee);
    const heureArrivee = heuresDuTexte(ligneArrivee)[0]?.heure;
    if (heureArrivee) champs.heure = heureArrivee;
    const reference = referenceDuTexte(texte);
    if (reference) champs.reference = reference;
    const nuits = texte.match(/\b(\d{1,2})\s*(?:nuits?|nights?)\b/i);
    const notes = [departDate && `Départ : ${dateAffichee(departDate)}${heuresDuTexte(ligneDepart)[0] ? ` (avant ${heuresDuTexte(ligneDepart)[0].heure})` : ''}`, nuits && `${nuits[1]} nuit${nuits[1] === '1' ? '' : 's'}`]
        .filter(Boolean);
    if (notes.length) champs.notes = notes.join(' · ');
    return {
        champs,
        resume: [champs.nom, champs.date && `arrivée le ${champs.date}`, departDate && `départ le ${dateAffichee(departDate)}`].filter(Boolean).join(' · '),
        trouves: [['nom', 'nom'], ['lieu', 'adresse'], ['date', 'arrivée'], ['notes', 'départ'], ['reference', 'référence']]
            .filter(([cle]) => champs[cle]).map(([, nom]) => nom),
        aVerifier: [['nom', 'nom de l’hébergement'], ['lieu', 'adresse'], ['date', 'date d’arrivée']]
            .filter(([cle]) => !champs[cle]).map(([, nom]) => nom)
    };
}

// Billets asiatiques bilingues (Trip.com, Klook…) : « 京都塔成人票/Kyoto Tower » → « Kyoto Tower ».
const IDEOGRAMMES = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
function titreBilingue(liste) {
    for (const ligne of liste) {
        const m = ligne.match(/\/\s*([A-Z][A-Za-zÀ-ÿ0-9'’&.\- ]{3,60})$/);
        if (m && IDEOGRAMMES.test(ligne.slice(0, m.index)) && !/\b(?:number|name|date|price|time|order|guest|address)\b/i.test(m[1])) return propre(m[1]);
    }
    return '';
}

// Titre répété au début de la ligne suivante : « Tour de Kyoto » puis « Tour de Kyoto Billet d'entrée adulte… ».
function titreRepete(liste) {
    return liste.find((ligne, i) => ligne.length >= 4 && ligne.length <= 60 && !/[@:]/.test(ligne)
        && (liste[i + 1] || '').startsWith(`${ligne} `) && /billet|ticket|entr[ée]e|pass|visite|tour/i.test(liste[i + 1])) || '';
}

// « … to gain entry.Address: 1-2-3 » puis « Quartier inventé, Kyoto » : adresse en milieu de ligne, coupée en deux.
function adresseEnLigne(liste) {
    for (let i = 0; i < liste.length; i++) {
        const m = liste[i].match(/\b(?:address|adresse)(?: d[’'][a-zà-ÿ]+| d[eu] [a-zà-ÿ’' ]{3,25})?\s*:\s*(.+)$/i);
        if (!m || /@/.test(m[1])) continue;
        // Ligne pleine coupée par l'impression, ou début de numéro seul : la suite est dessous.
        const coupee = !/[A-Za-zÀ-ÿ]{3}/.test(m[1]) || (liste[i].length >= 70 && !/:/.test(liste[i + 1] || ':'));
        return propre(coupee ? `${m[1]} ${liste[i + 1] || ''}` : m[1]);
    }
    return '';
}

// Billet (musée, concert, visite…) → une réservation du carnet : nom, lieu, date, heure, référence.
function lireBillet(texte, liste) {
    const champs = { statut: 'confirme' };
    const nom = apres(liste, ['[ée]v[ée]nement', 'event', 'spectacle', 'activit[ée]', 'visite', 'billet pour', 'tickets? for'])
        || titreBilingue(liste) || titreRepete(liste)
        || liste.find(ligne => /(?:mus[ée]e|museum|concert|spectacle|visite|exposition|tour|match|parc|excursion)/i.test(ligne) && ligne.length <= 80 && !/^(?:merci|thank)/i.test(ligne)) || '';
    if (nom) champs.nom = nom;
    const lieu = apres(liste, ['lieu', 'adresse', 'address', 'venue', 'location', 'rendez-vous', 'point de rendez-vous']) || adresseEnLigne(liste);
    if (lieu) champs.lieu = lieu;
    // La date et l'heure dites « d'utilisation », « de visite » ou « d'entrée » passent avant toutes les autres.
    const date = datesDuTexte(suite(texte, "date (?:d[’'](?:utilisation|entr[ée]e|activit[ée])|de (?:la )?visite)|(?:visit|entry|use|usage|travel) date|date of (?:visit|use)"))[0] || datesDuTexte(texte)[0];
    if (date) champs.date = dateAffichee(date);
    const heure = (heuresDuTexte(suite(texte, "(?:heure|horaire|cr[ée]neau) (?:d[’']entr[ée]e|de (?:la )?visite)|(?:entry|visit) time"))[0] || heuresDuTexte(texte)[0])?.heure;
    if (heure) champs.heure = heure;
    const reference = referenceDuTexte(texte);
    if (reference) champs.reference = reference;
    const nombre = texte.match(/\b(\d{1,2})\s*(?:billets?|tickets?|personnes?|adultes?|adults?)\b/i)
        || texte.match(/(?:billets?|tickets?|voyageurs?|personnes?|quantit[ée])\s*[×x]\s?(\d{1,2})\b/i);
    const creneau = texte.match(/\b([0-2]?\d)[:h]([0-5]\d)\s*[-–~]\s*([0-2]?\d)[:h]([0-5]\d)\b/);
    const notes = [nombre && `${nombre[1]} ${/adult/i.test(nombre[0]) ? 'adulte(s)' : 'billet(s)'}`, creneau && `Entrée entre ${creneau[1]}:${creneau[2]} et ${creneau[3]}:${creneau[4]}`].filter(Boolean);
    if (notes.length) champs.notes = notes.join(' · ');
    return {
        champs,
        resume: [champs.nom, champs.date, champs.heure].filter(Boolean).join(' · '),
        trouves: [['nom', 'nom'], ['lieu', 'lieu'], ['date', 'date'], ['heure', 'heure'], ['reference', 'référence']]
            .filter(([cle]) => champs[cle]).map(([, nom]) => nom),
        aVerifier: [['nom', 'nom de l’activité'], ['date', 'date']]
            .filter(([cle]) => !champs[cle]).map(([, nom]) => nom)
    };
}

const LECTEURS = { vol: lireVol, train: lireTrain, hebergement: lireHebergement, billet: lireBillet };
// Date lue hors du séjour (dates ISO ; vide si le séjour n'en a pas) : la phrase à montrer, sinon ''.
export function alerteDate(jour, debut, fin) {
    if (!jour || !debut || !fin || (jour >= debut && jour <= fin)) return '';
    const [annee, mois, numero] = jour.split('-').map(Number);
    return `Attention : la date lue, le ${numero} ${MOIS_AFFICHES[mois - 1]} ${annee}, est en dehors de ton séjour.`;
}
export const TYPES = { vol: 'Vol', train: 'Train', hebergement: 'Hébergement', billet: 'Billet ou activité' };

// Le texte collé → { type, ...lecture } ; type null si rien n'est reconnu. forceType : choisi par la personne.
export function lireConfirmation(texte, forceType = '') {
    const brut = sansEnTetes(String(texte || '').slice(0, 20000));
    if (!brut.trim()) return { type: null, champs: {}, resume: '', trouves: [], aVerifier: [] };
    const points = score(brut);
    let type = LECTEURS[forceType] ? forceType : null;
    if (!type) {
        // À égalité, l'ordre décide : un e-mail d'hôtel parle aussi d'« arrivée », un billet de train d'un « billet ».
        const [meilleur, valeur] = ['vol', 'train', 'hebergement', 'billet'].map(cle => [cle, points[cle]]).sort((a, b) => b[1] - a[1])[0];
        type = valeur >= 2 ? meilleur : null;
    }
    if (!type) return { type: null, champs: {}, resume: '', trouves: [], aVerifier: [], points };
    const lecture = LECTEURS[type](brut, lignes(brut));
    // La date complète : l'année est gardée dans le formulaire si besoin, et prévient quand la date tombe hors du séjour.
    const date = datesDuTexte(brut).find(d => d.annee && dateAffichee(d) === lecture.champs.date);
    const jour = date ? `${date.annee}-${String(date.mois + 1).padStart(2, '0')}-${String(date.jour).padStart(2, '0')}` : '';
    return { type, ...lecture, jour, points };
}
